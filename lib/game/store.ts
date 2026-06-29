// Single in-memory lobby state + SSE pub/sub. Pinned to globalThis so the Next
// dev server's hot-reload doesn't wipe an in-progress game.

import { createInitialState, tickTimers } from "./engine";
import type { GameState } from "./types";
import { getAdminView, getPlayerView } from "./view";

interface Subscriber {
  /** player id, or "__admin__" for the host panel. */
  audience: string;
  send: (event: string, data: unknown) => void;
}

interface StoreShape {
  state: GameState;
  subscribers: Set<Subscriber>;
  ticker: ReturnType<typeof setInterval> | null;
}

const globalRef = globalThis as unknown as { __loupGarou?: StoreShape };

function getStore(): StoreShape {
  if (!globalRef.__loupGarou) {
    globalRef.__loupGarou = {
      state: createInitialState(),
      subscribers: new Set(),
      ticker: null,
    };
  }
  const store = globalRef.__loupGarou;
  if (!store.ticker) {
    // Drive phase timers server-side; broadcast whenever a phase auto-advances.
    store.ticker = setInterval(() => {
      if (tickTimers(store.state)) broadcast();
    }, 1000);
  }
  return store;
}

export function getState(): GameState {
  return getStore().state;
}

/** Mutate state then push fresh views to everyone. */
export function mutate<T>(fn: (state: GameState) => T): T {
  const result = fn(getStore().state);
  broadcast();
  return result;
}

export function subscribe(sub: Subscriber): () => void {
  const store = getStore();
  store.subscribers.add(sub);
  // send an immediate snapshot to the new subscriber
  pushTo(sub);
  return () => {
    store.subscribers.delete(sub);
  };
}

function pushTo(sub: Subscriber): void {
  const state = getStore().state;
  if (sub.audience === "__admin__") {
    sub.send("state", getAdminView(state));
  } else {
    const view = getPlayerView(state, sub.audience);
    if (view) sub.send("state", view);
    else sub.send("kicked", {}); // seat removed (reset/kick) -> client re-joins
  }
}

export function broadcast(): void {
  const store = getStore();
  for (const sub of store.subscribers) pushTo(sub);
}
