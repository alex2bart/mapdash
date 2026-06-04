"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import CountryBorders from "./CountryBorders";

export interface LatLng {
  lat: number;
  lng: number;
}

// Initial / per-round view: the whole inhabited world, fit to the screen (so a
// phone sees the entire map without having to zoom out).
const WORLD_VIEW_BOUNDS: L.LatLngBoundsLiteral = [
  [-56, -170],
  [72, 178],
];

// Hard limit on panning so the user can never scroll off into empty copies.
const MAX_BOUNDS: L.LatLngBoundsLiteral = [
  [-85, -180],
  [85, 180],
];

// Custom pin icons built from inline SVG so we don't depend on Leaflet's
// default image asset paths (which break under bundlers like Turbopack).
function pin(color: string): L.DivIcon {
  const svg = `
    <svg width="30" height="42" viewBox="0 0 30 42" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 0C6.7 0 0 6.7 0 15c0 10.5 15 27 15 27s15-16.5 15-27C30 6.7 23.3 0 15 0z" fill="${color}" stroke="#ffffff" stroke-width="2"/>
      <circle cx="15" cy="15" r="6" fill="#ffffff"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -38],
  });
}

const GUESS_ICON = pin("#2563eb"); // blue
const ANSWER_ICON = pin("#dc2626"); // red

function ClickHandler({
  disabled,
  onPick,
}: {
  disabled: boolean;
  onPick: (p: LatLng) => void;
}) {
  useMapEvents({
    click(e) {
      if (disabled) return;
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

// Controls the camera:
//  - when the answer is revealed, fit both guess and answer into view;
//  - when there's no answer (a new city begins), reset to the full-world view.
function ViewController({
  guess,
  answer,
}: {
  guess: LatLng | null;
  answer: LatLng | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (guess && answer) {
      map.fitBounds(
        [
          [guess.lat, guess.lng],
          [answer.lat, answer.lng],
        ],
        { padding: [50, 50], maxZoom: 6 },
      );
    }
  }, [map, guess, answer]);

  useEffect(() => {
    // New round (answer cleared): show the whole world again.
    if (!answer) map.fitBounds(WORLD_VIEW_BOUNDS);
  }, [map, answer]);

  return null;
}

export default function GuessMap({
  guess,
  answer,
  locked,
  onPick,
}: {
  guess: LatLng | null;
  answer: LatLng | null;
  locked: boolean;
  onPick: (p: LatLng) => void;
}) {
  return (
    <MapContainer
      bounds={WORLD_VIEW_BOUNDS}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1}
      minZoom={1}
      className="h-full w-full"
      style={{ background: "#0b1b2b" }}
    >
      {/* Esri "World Imagery": free, keyless satellite/aerial imagery with NO
          labels, roads, or borders — just the real Earth, so players can't read
          any place names and have to recognize geography. */}
      <TileLayer
        attribution='Imagery &copy; <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics'
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        maxZoom={18}
        noWrap
      />
      <CountryBorders />
      <ClickHandler disabled={locked} onPick={onPick} />
      <ViewController guess={guess} answer={answer} />
      {guess && <Marker position={[guess.lat, guess.lng]} icon={GUESS_ICON} />}
      {answer && (
        <Marker position={[answer.lat, answer.lng]} icon={ANSWER_ICON} />
      )}
      {guess && answer && (
        <Polyline
          positions={[
            [guess.lat, guess.lng],
            [answer.lat, answer.lng],
          ]}
          pathOptions={{ color: "#111827", weight: 2, dashArray: "6 6" }}
        />
      )}
    </MapContainer>
  );
}
