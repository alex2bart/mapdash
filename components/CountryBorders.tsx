"use client";

import { useEffect, useState } from "react";
import { GeoJSON } from "react-leaflet";
import type { GeoJsonObject } from "geojson";

// Loads the committed country-borders overlay (served from /public, so it's
// cached and stays out of the JS bundle) and draws it as thin lines on top of
// the satellite imagery. interactive=false so it never blocks map clicks.
export default function CountryBorders() {
  const [data, setData] = useState<GeoJsonObject | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/country-borders.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!data) return null;

  return (
    <GeoJSON
      data={data}
      interactive={false}
      style={() => ({
        color: "#ffffff",
        weight: 1,
        opacity: 0.5,
        fill: false,
      })}
    />
  );
}
