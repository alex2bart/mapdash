import { MAX_CITY_SCORE, SCORE_DECAY_KM } from "./constants";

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
 * Per-city score from a distance in km: round(1000 * exp(-d / 750)).
 * 0 km -> 1000 points, decaying with distance. See SCORE_DECAY_KM.
 */
export function scoreForDistanceKm(distanceKm: number): number {
  return Math.round(MAX_CITY_SCORE * Math.exp(-distanceKm / SCORE_DECAY_KM));
}
