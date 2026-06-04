import {
  BASE_CITY_SCORE,
  DIFFICULTY_WEIGHT,
  POP_REF_LARGE,
  POP_REF_SMALL,
  SCORE_DECAY_KM,
} from "./constants";

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Normalize a longitude to the canonical [-180, 180] range.
 *
 * A wrapping world map can report click longitudes from any "copy" of the world
 * (e.g. China at lng 121 also appears at -239 and 481). Collapsing them to one
 * canonical value keeps markers, scoring, and the server in agreement.
 */
export function wrapLongitude(lng: number): number {
  return (((lng + 180) % 360) + 360) % 360 - 180;
}

/**
 * Great-circle (haversine) distance in kilometers between two coordinates.
 */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Difficulty multiplier for a city by population: 1.0x for the biggest cities,
 * rising on a log scale up to (1 + DIFFICULTY_WEIGHT) for the smallest. See the
 * scoring constants for the curve and how to tune it.
 */
export function difficultyMultiplier(population: number): number {
  const pop = Math.min(POP_REF_LARGE, Math.max(POP_REF_SMALL, population));
  const t =
    (Math.log10(POP_REF_LARGE) - Math.log10(pop)) /
    (Math.log10(POP_REF_LARGE) - Math.log10(POP_REF_SMALL));
  return 1 + DIFFICULTY_WEIGHT * t;
}

/**
 * A short, relatable description of how far a guess was — shown on the reveal
 * (e.g. "About a country away" or "Walking distance — basically the same spot").
 */
export function describeDistance(distanceKm: number): string {
  if (distanceKm < 1) return "Bullseye — dead on! 🎯";
  if (distanceKm < 15) return "Walking distance — basically the same spot.";
  if (distanceKm < 50) return "Same area — a short drive away.";
  if (distanceKm < 150) return "A day trip away.";
  if (distanceKm < 400) return "Same region — a few hours' drive.";
  if (distanceKm < 1000) return "About a country away.";
  if (distanceKm < 2500) return "A few countries off.";
  if (distanceKm < 6000) return "Wrong part of the world — a long flight away.";
  if (distanceKm < 12000) return "A whole different continent.";
  return "Almost the other side of the planet. 🌍";
}

/**
 * Per-city score: base distance score scaled by the city's difficulty.
 *   round(1000 * exp(-distance / 750) * difficultyMultiplier(population))
 * A perfect guess is worth 1000 for a huge city, up to ~1400 for a 300k city.
 */
export function scoreForCity(distanceKm: number, population: number): number {
  return Math.round(
    BASE_CITY_SCORE *
      Math.exp(-distanceKm / SCORE_DECAY_KM) *
      difficultyMultiplier(population),
  );
}
