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

export interface LatLng {
  lat: number;
  lng: number;
}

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

// When the answer is revealed, pan/zoom to fit both the guess and the answer.
function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length < 2) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [60, 60], maxZoom: 6 });
  }, [map, points]);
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
      center={[20, 0]}
      zoom={2}
      minZoom={2}
      worldCopyJump
      className="h-full w-full"
      style={{ background: "#aadaff" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler disabled={locked} onPick={onPick} />
      {guess && <Marker position={[guess.lat, guess.lng]} icon={GUESS_ICON} />}
      {answer && (
        <Marker position={[answer.lat, answer.lng]} icon={ANSWER_ICON} />
      )}
      {guess && answer && (
        <>
          <Polyline
            positions={[
              [guess.lat, guess.lng],
              [answer.lat, answer.lng],
            ]}
            pathOptions={{ color: "#111827", weight: 2, dashArray: "6 6" }}
          />
          <FitBounds points={[guess, answer]} />
        </>
      )}
    </MapContainer>
  );
}
