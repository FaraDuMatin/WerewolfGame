"use client";

import { useCallback, useEffect, useState } from "react";
import type { PlayerView } from "./game/view";

const TOKEN_KEY = "lg_token";

export function loadToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

interface StreamState {
  view: PlayerView | null;
  connected: boolean;
}

/** Opens an SSE connection for the player token and exposes their live view. */
export function useGameStream(
  token: string | null,
  onKicked?: () => void,
): StreamState & {
  send: (type: string, targetId?: string) => Promise<void>;
} {
  const [view, setView] = useState<PlayerView | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) return;
    const es = new EventSource(`/api/stream?token=${encodeURIComponent(token)}`);

    es.addEventListener("state", (e) => {
      setConnected(true);
      setView(JSON.parse((e as MessageEvent).data) as PlayerView);
    });
    es.addEventListener("kicked", () => {
      setView(null);
      onKicked?.();
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    return () => es.close();
  }, [token, onKicked]);

  const send = useCallback(
    async (type: string, targetId?: string) => {
      if (!token) return;
      await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, type, targetId }),
      });
    },
    [token],
  );

  return { view, connected, send };
}
