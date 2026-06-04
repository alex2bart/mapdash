"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Mode = "login" | "register";

export default function AuthForms() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("register");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showEgg, setShowEgg] = useState(false);

  function goToGame() {
    router.push("/play");
    router.refresh();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return;
      }
      // Easter egg: any casing of "bk" gets a full-screen welcome.
      const name = (data.username ?? username).trim().toLowerCase();
      if (name === "bk") {
        setShowEgg(true);
        return;
      }
      goToGame();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (showEgg) {
    return (
      <button
        type="button"
        onClick={goToGame}
        className="fixed inset-0 z-[2000] flex flex-col items-center justify-center bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-600 px-6 text-center"
      >
        <span className="text-5xl font-black uppercase tracking-tight text-white drop-shadow-lg sm:text-7xl">
          gay ass boi
        </span>
        <span className="mt-8 text-sm font-medium text-white/80">
          (tap anywhere to continue)
        </span>
      </button>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
      <div className="mb-5 flex rounded-lg bg-slate-100 p-1">
        {(["register", "login"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError("");
            }}
            className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
              mode === m
                ? "bg-white text-blue-600 shadow"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {m === "register" ? "Create account" : "Log in"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Username
          </label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoCapitalize="none"
            autoComplete="username"
            maxLength={20}
            placeholder="2–20 letters, numbers, _"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            4-digit PIN
          </label>
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            maxLength={4}
            placeholder="••••"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 tracking-[0.5em] text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {mode === "register" ? (
            <p className="mt-1 text-xs text-slate-400">
              ⚠️ This PIN is <strong>not secure</strong> — use a throwaway
              4-digit number you don&apos;t reuse anywhere else. If you forget
              it, contact the person hosting this game and they can look it up
              for you.
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-400">
              Forgot your PIN? Contact the person hosting this game — they can
              look it up for you.
            </p>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy
            ? "Please wait…"
            : mode === "register"
              ? "Create account & play"
              : "Log in"}
        </button>
      </form>
    </div>
  );
}
