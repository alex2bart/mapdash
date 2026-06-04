"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  describeDistance,
  difficultyMultiplier,
  haversineKm,
  scoreForCity,
  wrapLongitude,
} from "@/lib/scoring";
import type { LatLng } from "./GuessMap";

const GuessMap = dynamic(() => import("./GuessMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-sky-100 text-slate-500">
      Loading map…
    </div>
  ),
});

interface ApiCity {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  population: number;
}

interface ServerBreakdown {
  cityId: string;
  name: string;
  country: string;
  distanceKm: number;
  points: number;
  maxPoints: number;
}

type Phase = "loading" | "playing" | "results" | "finished" | "error";

function fmtKm(km: number): string {
  return km >= 100 ? `${Math.round(km).toLocaleString()} km` : `${km.toFixed(1)} km`;
}

function fmtMiles(km: number): string {
  const mi = km * 0.621371;
  return mi >= 100 ? `${Math.round(mi).toLocaleString()} mi` : `${mi.toFixed(1)} mi`;
}

export default function GameClient() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [cities, setCities] = useState<ApiCity[]>([]);
  const [index, setIndex] = useState(0);
  const [guesses, setGuesses] = useState<(LatLng | null)[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<{
    score: number;
    breakdown: ServerBreakdown[];
  } | null>(null);

  // Fetch a fresh game. All state updates happen AFTER the first await, so this
  // is safe to call from an effect without triggering a synchronous re-render.
  const loadGame = useCallback(async () => {
    try {
      const res = await fetch("/api/game", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load the game.");
      const data = await res.json();
      if (data.finished || !data.cities?.length) {
        setPhase("finished");
        return;
      }
      setCities(data.cities);
      setGuesses(new Array(data.cities.length).fill(null));
      setIndex(0);
      setRevealed(false);
      setResults(null);
      setPhase("playing");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("error");
    }
  }, []);

  // Button-triggered restart: show the loading state immediately, then load.
  const restart = useCallback(() => {
    setPhase("loading");
    loadGame();
  }, [loadGame]);

  // Standard client-side data fetch on mount. loadGame only updates state after
  // an await, so it doesn't cause a synchronous cascading render; the lint rule
  // can't see through the async boundary, so we opt out for this one call.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGame();
  }, [loadGame]);

  const current = cities[index];
  const currentGuess = guesses[index] ?? null;

  // Per-city result for the revealed city (client-side, matches the server).
  const currentResult = useMemo(() => {
    if (!revealed || !current || !currentGuess) return null;
    const distanceKm = haversineKm(
      { lat: current.lat, lng: current.lng },
      currentGuess,
    );
    return {
      distanceKm,
      points: scoreForCity(distanceKm, current.population),
      maxPoints: scoreForCity(0, current.population),
      multiplier: difficultyMultiplier(current.population),
      flavor: describeDistance(distanceKm),
    };
  }, [revealed, current, currentGuess]);

  // Running total across already-revealed cities (indices < index are done;
  // the current one counts once revealed).
  const runningTotal = useMemo(() => {
    let total = 0;
    for (let i = 0; i <= index; i++) {
      const g = guesses[i];
      const c = cities[i];
      if (!g || !c) continue;
      if (i < index || (i === index && revealed)) {
        total += scoreForCity(
          haversineKm({ lat: c.lat, lng: c.lng }, g),
          c.population,
        );
      }
    }
    return total;
  }, [guesses, cities, index, revealed]);

  const handlePick = useCallback(
    (p: LatLng) => {
      if (revealed) return;
      // Collapse the click to a canonical longitude so it always lands in the
      // same world copy as the answer (and passes server validation).
      const canonical = { lat: p.lat, lng: wrapLongitude(p.lng) };
      setGuesses((prev) => {
        const next = [...prev];
        next[index] = canonical;
        return next;
      });
    },
    [revealed, index],
  );

  const submitGame = useCallback(async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cityIds: cities.map((c) => c.id),
          guesses: guesses.map((g) => ({ lat: g!.lat, lng: g!.lng })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          // Game drifted (e.g. played elsewhere) — reload a fresh set.
          await loadGame();
          return;
        }
        throw new Error(data.error || "Could not submit your score.");
      }
      setResults({ score: data.score, breakdown: data.breakdown });
      setPhase("results");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("error");
    } finally {
      setSubmitting(false);
    }
  }, [cities, guesses, loadGame]);

  const isLastCity = cities.length > 0 && index === cities.length - 1;

  const handleNext = useCallback(() => {
    setIndex((i) => i + 1);
    setRevealed(false);
  }, []);

  // After the final city is revealed, briefly show its result then auto-advance
  // to the results screen — no extra button click needed.
  useEffect(() => {
    if (!revealed || !isLastCity || submitting || results) return;
    const timer = setTimeout(() => submitGame(), 1400);
    return () => clearTimeout(timer);
  }, [revealed, isLastCity, submitting, results, submitGame]);

  // ---------- Render states ----------

  if (phase === "loading") {
    return <CenterCard>Loading…</CenterCard>;
  }

  if (phase === "error") {
    return (
      <CenterCard>
        <p className="mb-4 text-red-600">{errorMsg}</p>
        <button
          onClick={restart}
          className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
        >
          Try again
        </button>
      </CenterCard>
    );
  }

  if (phase === "finished") {
    return (
      <CenterCard>
        <h2 className="mb-2 text-2xl font-bold">All done! 🌍</h2>
        <p className="mb-6 text-slate-600">
          You&apos;ve finished all available cities! More coming soon.
        </p>
        <Link
          href="/leaderboard"
          className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
        >
          View leaderboard
        </Link>
      </CenterCard>
    );
  }

  if (phase === "results" && results) {
    // This game's max depends on the difficulty of its 5 cities.
    const gameMax = results.breakdown.reduce((sum, b) => sum + b.maxPoints, 0);
    return (
      <CenterCard wide>
        <h2 className="mb-1 text-center text-3xl font-bold">
          {results.score.toLocaleString()}
          <span className="text-lg font-normal text-slate-500">
            {" "}
            / {gameMax.toLocaleString()}
          </span>
        </h2>
        <p className="mb-5 text-center text-slate-600">Final score</p>
        <ul className="mb-6 divide-y divide-slate-200">
          {results.breakdown.map((b) => (
            <li
              key={b.cityId}
              className="flex items-center justify-between py-2"
            >
              <span className="font-medium">
                {b.name}, {b.country}
              </span>
              <span className="text-right text-sm text-slate-600">
                {fmtKm(b.distanceKm)} ·{" "}
                <span className="font-semibold text-slate-900">
                  {b.points} pts
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={restart}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700"
          >
            Play next 5
          </button>
          <Link
            href="/leaderboard"
            className="flex-1 rounded-lg border border-slate-300 px-4 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
          >
            View leaderboard
          </Link>
        </div>
      </CenterCard>
    );
  }

  // phase === "playing"
  return (
    <div className="flex flex-1 flex-col">
      {/* Prompt bar */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">
            City {index + 1} of {cities.length}
          </p>
          <p className="text-lg font-bold leading-tight sm:text-xl">
            Find: {current.name},{" "}
            <span className="text-slate-600">{current.country}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-slate-400">Total</p>
          <p className="text-lg font-bold tabular-nums">
            {runningTotal.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Map */}
      <div className="relative flex-1">
        <GuessMap
          guess={currentGuess}
          answer={revealed && current ? { lat: current.lat, lng: current.lng } : null}
          locked={revealed}
          onPick={handlePick}
        />
        {!currentGuess && !revealed && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-[1000] -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-sm text-white">
            Tap the map to drop your pin
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="z-10 border-t border-slate-200 bg-white px-4 py-3">
        {revealed && currentResult ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base sm:text-lg">
                <span className="font-bold text-blue-600">
                  {currentResult.points.toLocaleString()} pts
                </span>
                <span className="text-slate-400">
                  {" "}
                  / {currentResult.maxPoints.toLocaleString()}
                </span>
              </p>
              <p className="text-sm text-slate-700">
                {fmtKm(currentResult.distanceKm)} ({fmtMiles(currentResult.distanceKm)})
                — {currentResult.flavor}
              </p>
              {currentResult.multiplier > 1.005 && (
                <p className="text-xs text-slate-400">
                  Harder city · ×{currentResult.multiplier.toFixed(2)} points
                </p>
              )}
            </div>
            {isLastCity ? (
              <span className="shrink-0 text-sm font-medium text-slate-500">
                Tallying your results…
              </span>
            ) : (
              <button
                onClick={handleNext}
                className="shrink-0 rounded-lg bg-blue-600 px-6 py-2.5 font-semibold text-white hover:bg-blue-700"
              >
                Next
              </button>
            )}
          </div>
        ) : (
          <button
            onClick={() => setRevealed(true)}
            disabled={!currentGuess}
            className="w-full rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Confirm guess
          </button>
        )}
      </div>
    </div>
  );
}

function CenterCard({
  children,
  wide,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div
        className={`w-full ${wide ? "max-w-md" : "max-w-sm"} rounded-2xl bg-white p-6 text-center shadow-lg`}
      >
        {children}
      </div>
    </div>
  );
}
