import "server-only";
import { getSupabaseAdmin } from "./supabase";
import { CITIES, type City } from "./cities";
import { GAME_SIZE } from "./constants";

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

/**
 * The player's next GAME_SIZE lowest-difficulty-rank UNPLAYED cities.
 * Walks the population-sorted list, skipping any already-played id. No repeats,
 * no random sampling. Returns fewer than GAME_SIZE only when the player has
 * nearly exhausted the list (empty array = finished everything).
 */
export async function getNextCities(userId: string): Promise<City[]> {
  const played = await getPlayedCityIds(userId);
  const next: City[] = [];
  for (const city of CITIES) {
    if (played.has(city.id)) continue;
    next.push(city);
    if (next.length === GAME_SIZE) break;
  }
  return next;
}

/**
 * Record a finished game: insert the score row and mark the 5 cities played.
 * played_cities has PK (user_id, city_id); upsert with ignoreDuplicates keeps
 * this idempotent against accidental double submits.
 */
export async function recordGame(
  userId: string,
  score: number,
  cityIds: string[],
): Promise<void> {
  const db = getSupabaseAdmin();

  const { error: scoreError } = await db
    .from("scores")
    .insert({ user_id: userId, score, city_ids: cityIds });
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
  avg_score: number;
}

/** Read the aggregated leaderboard view. */
export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("leaderboard")
    .select("username, games_played, total_score, best_single_score, avg_score");

  if (error) throw error;
  return (data ?? []).map((r) => ({
    username: r.username as string,
    games_played: Number(r.games_played),
    total_score: Number(r.total_score),
    best_single_score: Number(r.best_single_score),
    avg_score: Number(r.avg_score),
  }));
}
