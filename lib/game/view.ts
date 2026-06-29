// Builds the redacted snapshot a single phone is allowed to see.
// Never leak other players' roles, votes, or pending night data.

import { ROLE_META } from "../config";
import type { Avatar, GameState, Phase, Role } from "./types";

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: Avatar;
  alive: boolean;
  connected: boolean;
  isMayor: boolean;
  /** Revealed role: only set for self, known allies, peeks, or game over. */
  role: Role | null;
}

export interface PlayerView {
  you: {
    id: string;
    name: string;
    role: Role;
    alive: boolean;
    isMayor: boolean;
  };
  phase: Phase;
  round: number;
  phaseEndsAt: number | null;
  players: PublicPlayer[];
  /** Whether it is currently this player's turn to act, and the action kind. */
  prompt:
    | null
    | "mayor_vote"
    | "day_vote"
    | "seer_peek"
    | "werewolf_target"
    | "witch"
    | "hunter_shoot"
    | "mayor_succeed";
  /** Seer's own peek result. */
  seerResult: { name: string; role: Role } | null;
  /** Witch's view of who the wolves targeted tonight. */
  witchInfo: {
    victimName: string | null;
    healUsed: boolean;
    poisonUsed: boolean;
  } | null;
  /** Who the player already selected this phase (for vote/target UIs). */
  yourSelection: string | null;
  recentDeaths: { id: string; name: string; role: Role }[];
  winner: "village" | "werewolf" | null;
  log: string[];
}

function isWolfPhase(phase: Phase): boolean {
  return phase === "night_werewolf";
}

export function getPlayerView(state: GameState, playerId: string): PlayerView | null {
  const me = state.players.find((p) => p.id === playerId);
  if (!me) return null;

  const gameOver = state.phase === "game_over";
  const iAmWolf = me.role === "werewolf";

  const players: PublicPlayer[] = state.players.map((p) => {
    let role: Role | null = null;
    if (gameOver) role = p.role;
    else if (p.id === me.id) role = p.role;
    // werewolves recognise each other at night
    else if (iAmWolf && p.role === "werewolf" && me.alive) role = "werewolf";
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      alive: p.alive,
      connected: p.connected,
      isMayor: p.isMayor,
      role,
    };
  });

  // Determine if it's this player's turn.
  let prompt: PlayerView["prompt"] = null;
  if (me.alive) {
    switch (state.phase) {
      case "mayor_election":
        prompt = "mayor_vote";
        break;
      case "day_vote":
        prompt = "day_vote";
        break;
      case "night_seer":
        if (me.role === "seer") prompt = "seer_peek";
        break;
      case "night_werewolf":
        if (me.role === "werewolf") prompt = "werewolf_target";
        break;
      case "night_witch":
        if (me.role === "witch") prompt = "witch";
        break;
      case "hunter_shoot":
        if (state.pendingActorId === me.id) prompt = "hunter_shoot";
        break;
      case "mayor_succession":
        if (state.pendingActorId === me.id) prompt = "mayor_succeed";
        break;
    }
  } else if (state.phase === "hunter_shoot" && state.pendingActorId === me.id) {
    // hunter shoots while already dead
    prompt = "hunter_shoot";
  } else if (
    state.phase === "mayor_succession" &&
    state.pendingActorId === me.id
  ) {
    prompt = "mayor_succeed";
  }

  const seerResult =
    me.role === "seer" && state.seerPeek
      ? {
          name:
            state.players.find((p) => p.id === state.seerPeek!.targetId)?.name ??
            "?",
          role: state.seerPeek.role,
        }
      : null;

  const witchInfo =
    me.role === "witch" && state.phase === "night_witch"
      ? {
          victimName: state.pendingVictimId
            ? (state.players.find((p) => p.id === state.pendingVictimId)?.name ??
              null)
            : null,
          healUsed: state.witchHealUsed,
          poisonUsed: state.witchPoisonUsed,
        }
      : null;

  let yourSelection: string | null = null;
  if (state.phase === "mayor_election" || state.phase === "day_vote") {
    yourSelection = state.votes[me.id] ?? null;
  } else if (isWolfPhase(state.phase) && iAmWolf) {
    yourSelection = state.wolfVotes[me.id] ?? null;
  } else if (state.phase === "night_seer" && state.seerPeek) {
    yourSelection = state.seerPeek.targetId;
  }

  const recentDeaths =
    state.phase === "dawn" || gameOver || state.phase === "day_vote"
      ? state.recentDeaths
          .map((id) => state.players.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => !!p)
          .map((p) => ({ id: p.id, name: p.name, role: p.role }))
      : [];

  return {
    you: {
      id: me.id,
      name: me.name,
      role: me.role,
      alive: me.alive,
      isMayor: me.isMayor,
    },
    phase: state.phase,
    round: state.round,
    phaseEndsAt: state.phaseEndsAt,
    players,
    prompt,
    seerResult,
    witchInfo,
    yourSelection,
    recentDeaths,
    winner: state.winner,
    log: state.log.slice(-12),
  };
}

export const ROLE_INFO = ROLE_META;

export interface AdminView {
  phase: Phase;
  round: number;
  phaseEndsAt: number | null;
  roleConfig: GameState["roleConfig"];
  timers: GameState["timers"];
  winner: "village" | "werewolf" | null;
  players: {
    id: string;
    name: string;
    role: Role;
    alive: boolean;
    connected: boolean;
    isMayor: boolean;
  }[];
  pendingActorId: string | null;
  log: string[];
}

/** Full, unredacted snapshot for the host control panel. */
export function getAdminView(state: GameState): AdminView {
  return {
    phase: state.phase,
    round: state.round,
    phaseEndsAt: state.phaseEndsAt,
    roleConfig: state.roleConfig,
    timers: state.timers,
    winner: state.winner,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      alive: p.alive,
      connected: p.connected,
      isMayor: p.isMayor,
    })),
    pendingActorId: state.pendingActorId,
    log: state.log.slice(-20),
  };
}
