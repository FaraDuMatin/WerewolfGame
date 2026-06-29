import { ADMIN_PIN } from "../../../lib/config";
import {
  advancePhase,
  createInitialState,
  startGame,
} from "../../../lib/game/engine";
import { mutate } from "../../../lib/game/store";
import type { RoleConfig, Timers } from "../../../lib/game/types";

interface AdminBody {
  pin?: string;
  type?: string;
  roleConfig?: Partial<RoleConfig>;
  timers?: Partial<Timers>;
  playerId?: string;
}

export async function POST(request: Request) {
  let body: AdminBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }

  if (body.pin !== ADMIN_PIN) {
    return Response.json({ error: "Wrong PIN" }, { status: 401 });
  }

  const { type } = body;

  const result = mutate((state) => {
    switch (type) {
      case "set_roles":
        if (body.roleConfig) {
          state.roleConfig = {
            werewolf: clamp(body.roleConfig.werewolf, state.roleConfig.werewolf),
            seer: clamp(body.roleConfig.seer, state.roleConfig.seer),
            witch: clamp(body.roleConfig.witch, state.roleConfig.witch),
            hunter: clamp(body.roleConfig.hunter, state.roleConfig.hunter),
          };
        }
        return { ok: true };
      case "set_timers":
        if (body.timers) {
          for (const [k, v] of Object.entries(body.timers)) {
            if (typeof v === "number" && v >= 0 && k in state.timers) {
              (state.timers as unknown as Record<string, number>)[k] =
                Math.floor(v);
            }
          }
        }
        return { ok: true };
      case "start":
        if (state.phase !== "lobby")
          return { ok: false, error: "Already started" };
        if (state.players.length < 3)
          return { ok: false, error: "Need at least 3 players" };
        startGame(state);
        return { ok: true };
      case "advance":
        advancePhase(state);
        return { ok: true };
      case "kick":
        if (state.phase === "lobby" && body.playerId) {
          state.players = state.players.filter((p) => p.id !== body.playerId);
        }
        return { ok: true };
      case "reset": {
        const fresh = createInitialState();
        // keep configured roles/timers across resets
        fresh.roleConfig = state.roleConfig;
        fresh.timers = state.timers;
        Object.assign(state, fresh);
        return { ok: true };
      }
      default:
        return { ok: false, error: "Unknown admin action" };
    }
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ ok: true });
}

function clamp(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(20, Math.floor(value)));
}
