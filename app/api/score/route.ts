import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getNextCities, recordGame } from "@/lib/db";
import { haversineKm, scoreForCity, wrapLongitude } from "@/lib/scoring";
import { GAME_SIZE, MAX_GAME_SCORE } from "@/lib/constants";

interface Guess {
  lat: number;
  lng: number;
}

function isValidGuess(g: unknown): g is Guess {
  if (!g || typeof g !== "object") return false;
  const { lat, lng } = g as Record<string, unknown>;
  // Latitude must be in range; longitude can be any finite value (it may come
  // from a wrapping map copy, e.g. -239) and is normalized before scoring.
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90
  );
}

// CHEAT GUARD: scores are only ever written here. We verify the session, check
// that the submitted city ids are EXACTLY the player's expected next unplayed
// set (same ids, same order), validate every guess coordinate, then RECOMPUTE
// the score on the server — the client's score is never trusted.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { cityIds, guesses } = (body ?? {}) as Record<string, unknown>;

  if (
    !Array.isArray(cityIds) ||
    cityIds.length !== GAME_SIZE ||
    !cityIds.every((id) => typeof id === "string")
  ) {
    return NextResponse.json(
      { error: `Expected exactly ${GAME_SIZE} city ids.` },
      { status: 400 },
    );
  }
  if (
    !Array.isArray(guesses) ||
    guesses.length !== GAME_SIZE ||
    !guesses.every(isValidGuess)
  ) {
    return NextResponse.json(
      { error: `Expected exactly ${GAME_SIZE} valid guesses.` },
      { status: 400 },
    );
  }

  // The submitted ids must match the player's expected next unplayed cities.
  const expected = await getNextCities(session.uid);
  if (
    expected.length !== GAME_SIZE ||
    expected.some((c, i) => c.id !== cityIds[i])
  ) {
    return NextResponse.json(
      { error: "Submitted cities don't match your current game." },
      { status: 409 },
    );
  }

  // Authoritative server-side scoring.
  const breakdown = expected.map((city, i) => {
    const guess = guesses[i] as Guess;
    const distanceKm = haversineKm(
      { lat: city.lat, lng: city.lng },
      { lat: guess.lat, lng: wrapLongitude(guess.lng) },
    );
    return {
      cityId: city.id,
      name: city.name,
      country: city.country,
      distanceKm,
      points: scoreForCity(distanceKm, city.population),
      maxPoints: scoreForCity(0, city.population), // this city's perfect score
    };
  });

  const score = breakdown.reduce((sum, b) => sum + b.points, 0);
  const maxScore = breakdown.reduce((sum, b) => sum + b.maxPoints, 0);
  if (!Number.isInteger(score) || score < 0 || score > MAX_GAME_SCORE) {
    return NextResponse.json({ error: "Invalid score." }, { status: 400 });
  }

  await recordGame(
    session.uid,
    score,
    maxScore,
    expected.map((c) => c.id),
  );

  return NextResponse.json({ score, breakdown });
}
