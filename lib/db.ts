import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { CITIES, type City } from "./cities";
import { DISPERSION_MIN_KM, GAME_SIZE, GUARANTEED_COUNTRY } from "./constants";
import { haversineKm } from "./scoring";

// All database access lives here. Every function runs server-side with the
// service role key (RLS bypassed). The browser never reaches Supabase directly.

export interface DbUser {
  id: string;
  username: string;
  created_at: string;
}

/**
 * Create a new user. Returns the created user, or { duplicate: true } if the
 * username is already taken (unique-constraint violation 23505).
 */
export async function createUser(
  username: string,
  pin: string,
): Promise<{ user?: DbUser; duplicate?: boolean }> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("users")
    .insert({ username, pin })
    .select("id, username, created_at")
    .single();

  if (error) {
    if (error.code === "23505") return { duplicate: true };
    throw error;
  }
  return { user: data as DbUser };
}

/**
 * Verify username + PIN. Returns the user on success, null on failure.
 * (PIN is stored in plain text intentionally; see README.)
 */
export async function verifyUser(
  username: string,
  pin: string,
): Promise<DbUser | null> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("users")
    .select("id, username, created_at, pin")
    .eq("username", username)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data || data.pin !== pin) return null;
  return { id: data.id, username: data.username, created_at: data.created_at };
}

/** Set of city ids this user has already played. */
export async function getPlayedCityIds(userId: string): Promise<Set<string>> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("played_cities")
    .select("city_id")
    .eq("user_id", userId);

  if (error) throw error;
  return new Set((data ?? []).map((r) => r.city_id as string));
}

interface BatchRules {
  /** Include one GUARANTEED_COUNTRY city if any remain unplayed. */
  guaranteeCountry: boolean;
  /** Every city in the game must be from a different country. */
  distinctCountries: boolean;
  /** Every pair of cities must be at least DISPERSION_MIN_KM apart. */
  disperse: boolean;
}

function farEnough(candidate: City, chosen: City[]): boolean {
  return chosen.every(
    (c) =>
      haversineKm(
        { lat: candidate.lat, lng: candidate.lng },
        { lat: c.lat, lng: c.lng },
      ) >= DISPERSION_MIN_KM,
  );
}

/**
 * Try to assemble a full game of GAME_SIZE cities from the (population-sorted)
 * unplayed list under a given set of rules. Returns null if the rules can't be
 * satisfied with the cities available.
 */
function buildBatch(unplayed: City[], rules: BatchRules): City[] | null {
  const picked: City[] = [];
  const usedCountries = new Set<string>();

  if (rules.guaranteeCountry && GUARANTEED_COUNTRY) {
    const seed = unplayed.find((c) => c.country === GUARANTEED_COUNTRY);
    if (!seed) return null; // no such city left -> these rules can't hold
    picked.push(seed);
    usedCountries.add(seed.country);
  }

  for (const city of unplayed) {
    if (picked.length >= GAME_SIZE) break;
    if (picked.includes(city)) continue; // skip the guaranteed seed
    if (rules.distinctCountries && usedCountries.has(city.country)) continue;
    if (rules.disperse && !farEnough(city, picked)) continue;
    picked.push(city);
    usedCountries.add(city.country);
  }

  return picked.length === GAME_SIZE ? picked : null;
}

/**
 * The player's next game of GAME_SIZE UNPLAYED cities.
 *
 * Walks the population-sorted list (easiest first), skipping already-played ids,
 * and assembles a batch that ideally (1) includes one GUARANTEED_COUNTRY city,
 * (2) is all distinct countries, and (3) is geographically dispersed
 * (DISPERSION_MIN_KM apart). These rules are progressively relaxed only when the
 * remaining pool can't satisfy them (e.g. late in the list), so a full game
 * still forms. Deterministic; no repeats, no random sampling. The returned game
 * is ordered easiest-first (population descending). Empty array = finished.
 */
export async function getNextCities(userId: string): Promise<City[]> {
  const played = await getPlayedCityIds(userId);
  const unplayed = CITIES.filter((c) => !played.has(c.id));

  // Final partial game (or none) when the pool is nearly/fully exhausted.
  if (unplayed.length <= GAME_SIZE) return unplayed;

  // Strict -> relaxed. The last tier (all false) always fills when >=5 remain.
  const tiers: BatchRules[] = [
    { guaranteeCountry: true, distinctCountries: true, disperse: true },
    { guaranteeCountry: true, distinctCountries: true, disperse: false },
    { guaranteeCountry: true, distinctCountries: false, disperse: false },
    { guaranteeCountry: false, distinctCountries: true, disperse: true },
    { guaranteeCountry: false, distinctCountries: true, disperse: false },
    { guaranteeCountry: false, distinctCountries: false, disperse: false },
  ];

  for (const rules of tiers) {
    const batch = buildBatch(unplayed, rules);
    if (batch) {
      return [...batch].sort((a, b) => b.population - a.population);
    }
  }

  // Unreachable in practice (last tier always succeeds), but stay safe.
  return unplayed.slice(0, GAME_SIZE);
}

/**
 * Record a finished game: insert the score row and mark the 5 cities played.
 * played_cities has PK (user_id, city_id); upsert with ignoreDuplicates keeps
 * this idempotent against accidental double submits.
 */
export async function recordGame(
  userId: string,
  score: number,
  maxScore: number,
  cityIds: string[],
): Promise<void> {
  const db = getSupabaseAdmin();

  const { error: scoreError } = await db
    .from("scores")
    .insert({ user_id: userId, score, max_score: maxScore, city_ids: cityIds });
  if (scoreError) throw scoreError;

  const rows = cityIds.map((city_id) => ({ user_id: userId, city_id }));
  const { error: playedError } = await db
    .from("played_cities")
    .upsert(rows, { onConflict: "user_id,city_id", ignoreDuplicates: true });
  if (playedError) throw playedError;
}

export interface LeaderboardRow {
  username: string;
  games_played: number;
  total_score: number;
  best_single_score: number;
  /** Accuracy % (total / max possible). Null until at least one scored game. */
  accuracy: number | null;
}

/** Read the aggregated leaderboard view. */
export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("leaderboard")
    .select("username, games_played, total_score, best_single_score, accuracy");

  if (error) throw error;
  return (data ?? []).map((r) => ({
    username: r.username as string,
    games_played: Number(r.games_played),
    total_score: Number(r.total_score),
    best_single_score: Number(r.best_single_score),
    accuracy: r.accuracy == null ? null : Number(r.accuracy),
  }));
}
