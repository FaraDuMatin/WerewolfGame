"use client";

import { useCallback, useEffect, useState } from "react";
import Background from "../components/Background";
import GameScreen from "../components/GameScreen";
import JoinScreen from "../components/JoinScreen";
import type { Avatar } from "../lib/game/types";
import {
  clearToken,
  loadToken,
  saveToken,
  useGameStream,
} from "../lib/useGameStream";

export default function Home() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    // One-time read of the saved seat token on mount (client-only value).
    setToken(loadToken());
    setReady(true);
  }, []);

  const handleKicked = useCallback(() => {
    clearToken();
    setToken(null);
    setJoinError("The host reset the lobby — rejoin to play.");
  }, []);

  const { view, connected, send } = useGameStream(token, handleKicked);

  const handleJoin = async (name: string, avatar: Avatar) => {
    setJoinError(null);
    const res = await fetch("/api/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, avatar }),
    });
    const data = await res.json();
    if (!res.ok) {
      setJoinError(data.error ?? "Could not join");
      return;
    }
    saveToken(data.token);
    setToken(data.token);
  };

  if (!ready) {
    return <Background phase="lobby" />;
  }

  if (!token) {
    return (
      <>
        <Background phase="lobby" />
        <JoinScreen onJoined={handleJoin} error={joinError} />
      </>
    );
  }

  if (!view) {
    return (
      <>
        <Background phase="lobby" />
        <div className="flex min-h-dvh items-center justify-center text-white/70">
          {connected ? "Loading…" : "Connecting…"}
        </div>
      </>
    );
  }

  // Lobby waiting room (game not started yet).
  if (view.phase === "lobby") {
    return (
      <>
        <Background phase="lobby" />
        <Lobby view={view} />
      </>
    );
  }

  return (
    <>
      <Background phase={view.phase} />
      <GameScreen view={view} send={send} />
    </>
  );
}

function Lobby({ view }: { view: NonNullable<ReturnType<typeof useGameStream>["view"]> }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-6">
      <h1 className="text-center text-2xl font-bold text-amber-300">
        Waiting room
      </h1>
      <p className="text-center text-white/70">
        You&apos;re in, <b>{view.you.name}</b>! The host will start the game once
        everyone has joined.
      </p>
      <div className="rounded-3xl bg-black/40 p-4">
        <p className="mb-2 text-sm text-white/60">
          {view.players.length} player{view.players.length === 1 ? "" : "s"} in
          the lobby
        </p>
        <ul className="space-y-1">
          {view.players.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-2 text-white/90"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  p.connected ? "bg-green-400" : "bg-red-400"
                }`}
              />
              {p.name}
              {p.id === view.you.id && (
                <span className="text-xs text-amber-200">(you)</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
