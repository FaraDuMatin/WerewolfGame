"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminView } from "../../lib/game/view";
import type { RoleConfig, Timers } from "../../lib/game/types";

const PIN_KEY = "lg_admin_pin";

export default function AdminPage() {
  const [pin, setPin] = useState("");
  const [authed, setAuthed] = useState(false);
  const [view, setView] = useState<AdminView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(PIN_KEY) : null;
    if (saved) {
      setPin(saved);
      tryConnect(saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tryConnect = (p: string) => {
    esRef.current?.close();
    const es = new EventSource(`/api/stream?pin=${encodeURIComponent(p)}`);
    esRef.current = es;
    es.addEventListener("state", (e) => {
      setAuthed(true);
      setError(null);
      localStorage.setItem(PIN_KEY, p);
      setView(JSON.parse((e as MessageEvent).data) as AdminView);
    });
    es.onerror = () => {
      if (!authed) setError("Wrong PIN or connection failed.");
    };
  };

  const admin = async (type: string, extra: Record<string, unknown> = {}) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, type, ...extra }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Action failed");
    }
  };

  if (!authed) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
        <h1 className="text-2xl font-bold text-amber-300">Host Panel</h1>
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && tryConnect(pin)}
          placeholder="Enter PIN"
          type="password"
          className="w-48 rounded-xl bg-white/10 px-4 py-3 text-center text-white outline-none ring-1 ring-white/20 focus:ring-amber-400"
        />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button
          type="button"
          onClick={() => tryConnect(pin)}
          className="rounded-xl bg-amber-400 px-6 py-3 font-bold text-black"
        >
          Unlock
        </button>
      </div>
    );
  }

  if (!view) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-white/70">
        Loading…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-amber-300">Host Panel</h1>
        <span className="rounded-full bg-white/10 px-3 py-1 text-sm text-white/80">
          {view.phase} · round {view.round}
        </span>
      </header>

      {error && <p className="text-sm text-red-300">{error}</p>}

      {view.winner && (
        <div className="rounded-2xl bg-amber-400/20 p-3 text-center font-bold text-amber-200">
          {view.winner === "village" ? "Village wins!" : "Werewolves win!"}
        </div>
      )}

      {/* Controls */}
      <div className="grid grid-cols-2 gap-2">
        {view.phase === "lobby" ? (
          <button
            type="button"
            onClick={() => admin("start")}
            className="col-span-2 rounded-xl bg-green-500 py-3 font-bold text-white active:scale-95"
          >
            ▶ Start game ({view.players.length} players)
          </button>
        ) : (
          <button
            type="button"
            onClick={() => admin("advance")}
            className="rounded-xl bg-amber-400 py-3 font-bold text-black active:scale-95"
          >
            ⏭ Next / Resolve
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (confirm("Reset the lobby? Everyone returns to the join screen."))
              admin("reset");
          }}
          className={`rounded-xl bg-red-500/80 py-3 font-bold text-white active:scale-95 ${
            view.phase === "lobby" ? "" : ""
          }`}
        >
          ⟲ Reset
        </button>
      </div>

      {view.phase === "lobby" && (
        <>
          <RoleEditor
            roleConfig={view.roleConfig}
            playerCount={view.players.length}
            onChange={(rc) => admin("set_roles", { roleConfig: rc })}
          />
          <TimerEditor
            timers={view.timers}
            onChange={(t) => admin("set_timers", { timers: t })}
          />
        </>
      )}

      {/* Players */}
      <div className="rounded-2xl bg-black/40 p-3">
        <h2 className="mb-2 text-sm font-semibold text-white/70">
          Players ({view.players.length})
        </h2>
        <ul className="space-y-1">
          {view.players.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between rounded-lg px-2 py-1 text-sm"
            >
              <span className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    p.connected ? "bg-green-400" : "bg-red-400"
                  }`}
                />
                <span className={p.alive ? "text-white" : "text-white/40 line-through"}>
                  {p.name}
                </span>
                {p.isMayor && <span className="text-amber-300">★</span>}
                {view.phase !== "lobby" && (
                  <span className="text-xs uppercase text-amber-200/80">
                    {p.role}
                  </span>
                )}
                {view.pendingActorId === p.id && (
                  <span className="text-xs text-cyan-300">acting…</span>
                )}
              </span>
              {view.phase === "lobby" && (
                <button
                  type="button"
                  onClick={() => admin("kick", { playerId: p.id })}
                  className="text-xs text-red-300"
                >
                  kick
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Log */}
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-2xl bg-black/40 p-3 text-sm text-white/70">
        {view.log.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
    </div>
  );
}

function RoleEditor({
  roleConfig,
  playerCount,
  onChange,
}: {
  roleConfig: RoleConfig;
  playerCount: number;
  onChange: (rc: RoleConfig) => void;
}) {
  const specials = roleConfig.werewolf + roleConfig.seer + roleConfig.witch + roleConfig.hunter;
  const villagers = Math.max(0, playerCount - specials);
  const keys: (keyof RoleConfig)[] = ["werewolf", "seer", "witch", "hunter"];

  return (
    <div className="rounded-2xl bg-black/40 p-3">
      <h2 className="mb-2 text-sm font-semibold text-white/70">Roles in play</h2>
      <div className="grid grid-cols-2 gap-2">
        {keys.map((k) => (
          <div key={k} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
            <span className="capitalize text-white/90">{k}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="h-7 w-7 rounded-full bg-white/15 text-white"
                onClick={() =>
                  onChange({ ...roleConfig, [k]: Math.max(0, roleConfig[k] - 1) })
                }
              >
                −
              </button>
              <span className="w-5 text-center text-white">{roleConfig[k]}</span>
              <button
                type="button"
                className="h-7 w-7 rounded-full bg-white/15 text-white"
                onClick={() => onChange({ ...roleConfig, [k]: roleConfig[k] + 1 })}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-white/60">
        + {villagers} villager{villagers === 1 ? "" : "s"} (fills remaining seats).
        {specials > playerCount && (
          <span className="text-red-300"> Too many special roles for the table!</span>
        )}
      </p>
    </div>
  );
}

function TimerEditor({
  timers,
  onChange,
}: {
  timers: Timers;
  onChange: (t: Timers) => void;
}) {
  const labels: Record<keyof Timers, string> = {
    roleReveal: "Role reveal",
    mayorElection: "Mayor election",
    seer: "Seer",
    werewolves: "Werewolves",
    witch: "Witch",
    dawn: "Dawn reveal",
    hunterShoot: "Hunter shot",
    mayorSuccession: "Mayor succession",
    discussion: "Discussion",
    dayVote: "Day vote",
  };
  return (
    <details className="rounded-2xl bg-black/40 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-white/70">
        Phase timers (seconds, 0 = manual)
      </summary>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(Object.keys(labels) as (keyof Timers)[]).map((k) => (
          <label key={k} className="flex items-center justify-between gap-2 text-sm text-white/80">
            <span>{labels[k]}</span>
            <input
              type="number"
              min={0}
              value={timers[k]}
              onChange={(e) =>
                onChange({ ...timers, [k]: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-16 rounded-lg bg-white/10 px-2 py-1 text-right text-white outline-none ring-1 ring-white/20"
            />
          </label>
        ))}
      </div>
    </details>
  );
}
