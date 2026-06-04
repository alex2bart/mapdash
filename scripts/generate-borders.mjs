// Generates public/country-borders.json — a lightweight country-borders overlay
// for the satellite map (so players see borders but no labels/roads/cities).
//
// Source: Natural Earth (public domain), 1:50m admin-0 countries.
//   https://www.naturalearthdata.com/  (via the natural-earth-vector mirror)
//
// This is a ONE-TIME / OCCASIONAL build helper. The game loads the committed
// public/country-borders.json at runtime and never calls an external API.
//
// Usage:
//   curl -sL https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson -o /tmp/ne50.json
//   node scripts/generate-borders.mjs /tmp/ne50.json
//
// We strip ALL feature properties (we only want the border lines) and round
// coordinates to 2 decimal places (~1 km) to keep the file small.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const inFile = process.argv[2] || "/tmp/ne50.json";
const DECIMALS = 2;

const factor = 10 ** DECIMALS;
const round = (n) => Math.round(n * factor) / factor;
const roundCoords = (c) =>
  typeof c[0] === "number" ? [round(c[0]), round(c[1])] : c.map(roundCoords);

const fc = JSON.parse(readFileSync(inFile, "utf8"));
const out = {
  type: "FeatureCollection",
  features: fc.features.map((ft) => ({
    type: "Feature",
    properties: {}, // borders only — no names, no metadata
    geometry: {
      type: ft.geometry.type,
      coordinates: roundCoords(ft.geometry.coordinates),
    },
  })),
};

const outPath = resolve(process.cwd(), "public", "country-borders.json");
const json = JSON.stringify(out);
writeFileSync(outPath, json);
console.log(
  `Wrote ${out.features.length} country borders (${(json.length / 1024).toFixed(0)} KB) to ${outPath}`,
);
