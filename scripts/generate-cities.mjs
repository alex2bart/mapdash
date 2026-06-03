// Generates data/cities.json from the free GeoNames "cities15000" dataset.
//
// GeoNames data is licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
// and is freely redistributable. This script is a ONE-TIME / OCCASIONAL build helper:
// the game never calls any external API at runtime — it reads the committed
// data/cities.json only.
//
// Usage:
//   1. Download and unzip the two source files into ./.geonames/ :
//        curl -sL https://download.geonames.org/export/dump/cities15000.zip -o /tmp/c.zip
//        unzip -o /tmp/c.zip -d ./.geonames
//        curl -sL https://download.geonames.org/export/dump/countryInfo.txt -o ./.geonames/countryInfo.txt
//   2. node scripts/generate-cities.mjs
//
// Output: data/cities.json — an array of { id, name, country, lat, lng, population }
// sorted by population DESCENDING (largest/easiest first).

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC_DIR = process.env.GEONAMES_DIR || resolve(process.cwd(), ".geonames");
const MIN_POPULATION = 300_000;

// --- Build a country-code -> country-name map from countryInfo.txt ---
const countryNames = new Map();
for (const line of readFileSync(resolve(SRC_DIR, "countryInfo.txt"), "utf8").split("\n")) {
  if (!line || line.startsWith("#")) continue;
  const cols = line.split("\t");
  const iso = cols[0];
  const name = cols[4];
  if (iso && name) countryNames.set(iso, name);
}

// --- Slugify helper (ASCII, lowercase, hyphenated) ---
function slugify(str) {
  return str
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// --- Parse cities15000.txt ---
// Columns: 0 geonameid, 1 name, 2 asciiname, 4 lat, 5 lng, 8 country code, 14 population
const rows = [];
for (const line of readFileSync(resolve(SRC_DIR, "cities15000.txt"), "utf8").split("\n")) {
  if (!line) continue;
  const c = line.split("\t");
  const population = Number(c[14]);
  if (!Number.isFinite(population) || population < MIN_POPULATION) continue;
  const cc = c[8];
  const country = countryNames.get(cc);
  if (!country) continue;
  rows.push({
    geonameid: c[0],
    name: c[2] || c[1], // prefer ASCII name for readability
    country,
    cc,
    lat: Number(c[4]),
    lng: Number(c[5]),
    population,
  });
}

// --- Sort by population DESC (easiest first) ---
rows.sort((a, b) => b.population - a.population);

// --- Assign stable, unique slug ids; disambiguate collisions deterministically ---
const seen = new Set();
const cities = rows.map((r) => {
  let id = `${slugify(r.name)}-${r.cc.toLowerCase()}`;
  if (seen.has(id)) id = `${id}-${r.geonameid}`; // guaranteed unique + stable
  seen.add(id);
  return {
    id,
    name: r.name,
    country: r.country,
    lat: r.lat,
    lng: r.lng,
    population: r.population,
  };
});

const out = resolve(process.cwd(), "data", "cities.json");
writeFileSync(out, JSON.stringify(cities, null, 2) + "\n");
console.log(`Wrote ${cities.length} cities (pop > ${MIN_POPULATION.toLocaleString()}) to ${out}`);
