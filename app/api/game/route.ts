import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getNextCities } from "@/lib/db";
import { TOTAL_CITIES } from "@/lib/cities";

// Returns the player's next set of cities to guess (their lowest-rank unplayed
// cities). Includes coordinates because the client needs them to draw the
// reveal marker/line after a guess; the UI never shows them before the guess.
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  const cities = await getNextCities(session.uid);
  return NextResponse.json({
    cities: cities.map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      lat: c.lat,
      lng: c.lng,
      population: c.population, // used client-side for the difficulty multiplier
    })),
    finished: cities.length === 0,
    totalCities: TOTAL_CITIES,
  });
}
