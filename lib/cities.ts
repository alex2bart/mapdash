import citiesData from "@/data/cities.json";

export interface City {
  /** Stable, unique slug id (e.g. "lisbon-pt"). NOT the array index. */
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  population: number;
}

/**
 * All bundled cities, sorted by population DESCENDING (easiest first).
 * The committed data/cities.json is already sorted, but we re-sort defensively
 * so appended entries always slot into the correct difficulty order.
 */
export const CITIES: City[] = [...(citiesData as City[])].sort(
  (a, b) => b.population - a.population,
);

/** Difficulty rank (0 = easiest) for each city id, in population order. */
export const CITY_RANK: ReadonlyMap<string, number> = new Map(
  CITIES.map((c, i) => [c.id, i]),
);

const CITY_BY_ID: ReadonlyMap<string, City> = new Map(
  CITIES.map((c) => [c.id, c]),
);

export function getCityById(id: string): City | undefined {
  return CITY_BY_ID.get(id);
}

export const TOTAL_CITIES = CITIES.length;
