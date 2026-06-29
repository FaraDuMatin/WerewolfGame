// Pure game logic: phase machine, action handling, death resolution, win check.
// Functions mutate the passed GameState in place (the store owns the singleton).

import { DEFAULT_ROLE_CONFIG, DEFAULT_TIMERS, ROLE_META } from "../config";
import type {
  GameState,
  Phase,
  Player,
  Role,
  Side,
  Timers,
} from "./types";

let idCounter = 0;
function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function createInitialState(): GameState {
  return {
    phase: "lobby",
    round: 0,
    players: [],
    roleConfig: { ...DEFAULT_ROLE_CONFIG },
    timers: { ...DEFAULT_TIMERS },
    phaseEndsAt: null,
    votes: {},
    wolfVotes: {},
    seerPeek: null,
    pendingVictimId: null,
    witchHealUsed: false,
    witchPoisonUsed: false,
    witchHealedThisNight: false,
    witchPoisonTargetId: null,
    pendingActorId: null,
    sideEffectQueue: [],
    resumePhase: null,
    recentDeaths: [],
    winner: null,
    log: [],
  };
}

// ---------------------------------------------------------------------------
// Lobby / players
// ---------------------------------------------------------------------------

export function addPlayer(
  state: GameState,
  name: string,
  avatar: Player["avatar"],
): Player {
  const player: Player = {
    id: uid("p"),
    token: uid("t"),
    name: name.trim().slice(0, 20) || "Player",
    avatar,
    role: "villager",
    alive: true,
    connected: true,
    isMayor: false,
    joinedAt: Date.now(),
  };
  state.players.push(player);
  return player;
}

export function findByToken(state: GameState, token: string): Player | undefined {
  return state.players.find((p) => p.token === token);
}

export function alivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => p.alive);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------------------
// Timers
// ---------------------------------------------------------------------------

const TIMER_KEY: Partial<Record<Phase, keyof Timers>> = {
  role_reveal: "roleReveal",
  mayor_election: "mayorElection",
  night_seer: "seer",
  night_werewolf: "werewolves",
  night_witch: "witch",
  dawn: "dawn",
  hunter_shoot: "hunterShoot",
  mayor_succession: "mayorSuccession",
  discussion: "discussion",
  day_vote: "dayVote",
};

function setPhase(state: GameState, phase: Phase): void {
  state.phase = phase;
  const key = TIMER_KEY[phase];
  const seconds = key ? state.timers[key] : 0;
  state.phaseEndsAt = seconds > 0 ? Date.now() + seconds * 1000 : null;
}

// ---------------------------------------------------------------------------
// Game start & role dealing
// ---------------------------------------------------------------------------

export function startGame(state: GameState): void {
  const players = state.players;
  if (players.length < 3) return; // need a minimal table

  const roles: Role[] = [];
  const cfg = state.roleConfig;
  for (let i = 0; i < cfg.werewolf; i++) roles.push("werewolf");
  for (let i = 0; i < cfg.seer; i++) roles.push("seer");
  for (let i = 0; i < cfg.witch; i++) roles.push("witch");
  for (let i = 0; i < cfg.hunter; i++) roles.push("hunter");
  while (roles.length < players.length) roles.push("villager");
  // If misconfigured with too many specials, trim extras to villagers' slots.
  const dealt = shuffle(roles).slice(0, players.length);

  const order = shuffle(players);
  order.forEach((p, i) => {
    p.role = dealt[i];
    p.alive = true;
    p.isMayor = false;
  });

  state.round = 1;
  state.witchHealUsed = false;
  state.witchPoisonUsed = false;
  state.votes = {};
  state.wolfVotes = {};
  state.seerPeek = null;
  state.pendingVictimId = null;
  state.witchPoisonTargetId = null;
  state.sideEffectQueue = [];
  state.resumePhase = null;
  state.recentDeaths = [];
  state.winner = null;
  state.log = ["The game begins. Roles have been dealt."];
  setPhase(state, "role_reveal");
}

// ---------------------------------------------------------------------------
// Death resolution & side-effects (hunter shot, mayor succession)
// ---------------------------------------------------------------------------

/** Mark a player dead and queue any death-triggered side-effects. */
function killPlayer(state: GameState, id: string, reason: string): void {
  const p = state.players.find((x) => x.id === id);
  if (!p || !p.alive) return;
  p.alive = false;
  state.recentDeaths.push(p.id);
  state.log.push(`${p.name} ${reason}.`);

  if (p.role === "hunter") {
    state.sideEffectQueue.push({ type: "hunter", actorId: p.id });
  }
  if (p.isMayor && alivePlayers(state).length > 0) {
    state.sideEffectQueue.push({ type: "mayor", actorId: p.id });
  }
}

/**
 * Advance through queued side-effects. If one is pending, enter its phase and
 * wait for the actor. Otherwise check for a winner, else go to `resumePhase`.
 */
function pumpSideEffects(state: GameState): void {
  while (state.sideEffectQueue.length > 0) {
    const effect = state.sideEffectQueue[0];
    const actor = state.players.find((p) => p.id === effect.actorId);
    if (effect.type === "mayor") {
      // No eligible successors -> drop it.
      if (alivePlayers(state).length === 0) {
        state.sideEffectQueue.shift();
        continue;
      }
      state.pendingActorId = effect.actorId;
      setPhase(state, "mayor_succession");
      return;
    }
    // hunter
    if (!actor || alivePlayers(state).length === 0) {
      state.sideEffectQueue.shift();
      continue;
    }
    state.pendingActorId = effect.actorId;
    setPhase(state, "hunter_shoot");
    return;
  }

  state.pendingActorId = null;
  if (checkWin(state)) return;
  const resume = state.resumePhase ?? "discussion";
  state.resumePhase = null;
  enterPhase(state, resume);
}

// ---------------------------------------------------------------------------
// Win check
// ---------------------------------------------------------------------------

export function checkWin(state: GameState): boolean {
  const alive = alivePlayers(state);
  const wolves = alive.filter((p) => p.role === "werewolf").length;
  const others = alive.length - wolves;
  let winner: Side | null = null;
  if (wolves === 0) winner = "village";
  else if (wolves >= others) winner = "werewolf";

  if (winner) {
    state.winner = winner;
    state.log.push(
      winner === "village"
        ? "All werewolves are dead — the Village wins!"
        : "The werewolves overrun the village — the Werewolves win!",
    );
    setPhase(state, "game_over");
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Phase entry (resets per-phase working data)
// ---------------------------------------------------------------------------

function enterPhase(state: GameState, phase: Phase): void {
  switch (phase) {
    case "mayor_election":
      state.votes = {};
      break;
    case "night_seer":
      state.seerPeek = null;
      state.wolfVotes = {};
      state.pendingVictimId = null;
      state.witchHealedThisNight = false;
      state.witchPoisonTargetId = null;
      state.recentDeaths = [];
      break;
    case "discussion":
      state.votes = {};
      break;
    case "day_vote":
      state.votes = {};
      break;
  }
  setPhase(state, phase);
}

// ---------------------------------------------------------------------------
// Night resolution
// ---------------------------------------------------------------------------

function tallyVotes(votes: Record<string, string>): string | null {
  const counts: Record<string, number> = {};
  for (const target of Object.values(votes)) {
    counts[target] = (counts[target] ?? 0) + 1;
  }
  let best: string | null = null;
  let bestN = 0;
  for (const [target, n] of Object.entries(counts)) {
    if (n > bestN) {
      best = target;
      bestN = n;
    }
  }
  return best;
}

/** Resolve the werewolf vote into a pending victim (witch may still act). */
function resolveWolves(state: GameState): void {
  state.pendingVictimId = tallyVotes(state.wolfVotes);
}

/** Apply witch decisions + wolf victim, then move into dawn. */
function resolveNight(state: GameState): void {
  state.recentDeaths = [];
  const victimId = state.pendingVictimId;
  if (victimId && !state.witchHealedThisNight) {
    killPlayer(state, victimId, "was devoured in the night");
  }
  if (state.witchPoisonTargetId) {
    killPlayer(state, state.witchPoisonTargetId, "was found poisoned");
  }
  state.pendingVictimId = null;
  state.witchPoisonTargetId = null;
  setPhase(state, "dawn");
}

// ---------------------------------------------------------------------------
// Day vote resolution
// ---------------------------------------------------------------------------

function tallyDayVote(state: GameState): string | null {
  const counts: Record<string, number> = {};
  for (const [voterId, target] of Object.entries(state.votes)) {
    const voter = state.players.find((p) => p.id === voterId);
    if (!voter || !voter.alive) continue;
    const weight = voter.isMayor ? 2 : 1;
    counts[target] = (counts[target] ?? 0) + weight;
  }
  let best: string | null = null;
  let bestN = 0;
  let tie = false;
  for (const [target, n] of Object.entries(counts)) {
    if (n > bestN) {
      best = target;
      bestN = n;
      tie = false;
    } else if (n === bestN) {
      tie = true;
    }
  }
  // On a tie with no mayor weighting resolving it, nobody is eliminated.
  return tie ? null : best;
}

function resolveDayVote(state: GameState): void {
  state.recentDeaths = [];
  const targetId = tallyDayVote(state);
  if (targetId) {
    killPlayer(state, targetId, "was voted out by the village");
  } else {
    state.log.push("The vote was tied — nobody is eliminated.");
  }
  state.round += 1;
  state.resumePhase = "night_seer";
  pumpSideEffects(state);
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export function applyAction(
  state: GameState,
  playerId: string,
  type: string,
  payload: { targetId?: string } = {},
): ActionResult {
  const actor = state.players.find((p) => p.id === playerId);
  if (!actor) return { ok: false, error: "Unknown player" };
  const target = payload.targetId
    ? state.players.find((p) => p.id === payload.targetId)
    : undefined;

  switch (type) {
    case "mayor_vote": {
      if (state.phase !== "mayor_election") return badPhase();
      if (!actor.alive || !target || !target.alive) return invalid();
      state.votes[actor.id] = target.id;
      return ok();
    }
    case "day_vote": {
      if (state.phase !== "day_vote") return badPhase();
      if (!actor.alive || !target || !target.alive) return invalid();
      state.votes[actor.id] = target.id;
      return ok();
    }
    case "seer_peek": {
      if (state.phase !== "night_seer") return badPhase();
      if (actor.role !== "seer" || !actor.alive) return invalid();
      if (!target || !target.alive || target.id === actor.id) return invalid();
      state.seerPeek = { targetId: target.id, role: target.role };
      return ok();
    }
    case "werewolf_target": {
      if (state.phase !== "night_werewolf") return badPhase();
      if (actor.role !== "werewolf" || !actor.alive) return invalid();
      if (!target || !target.alive || target.role === "werewolf")
        return invalid();
      state.wolfVotes[actor.id] = target.id;
      return ok();
    }
    case "witch_heal": {
      if (state.phase !== "night_witch") return badPhase();
      if (actor.role !== "witch" || !actor.alive) return invalid();
      if (state.witchHealUsed || !state.pendingVictimId) return invalid();
      state.witchHealedThisNight = true;
      state.witchHealUsed = true;
      return ok();
    }
    case "witch_poison": {
      if (state.phase !== "night_witch") return badPhase();
      if (actor.role !== "witch" || !actor.alive) return invalid();
      if (state.witchPoisonUsed || !target || !target.alive) return invalid();
      if (target.id === actor.id) return invalid();
      state.witchPoisonTargetId = target.id;
      state.witchPoisonUsed = true;
      return ok();
    }
    case "hunter_shoot": {
      if (state.phase !== "hunter_shoot") return badPhase();
      if (state.pendingActorId !== actor.id) return invalid();
      if (!target || !target.alive || target.id === actor.id) return invalid();
      state.sideEffectQueue.shift(); // remove this hunter effect
      killPlayer(state, target.id, "was shot by the Hunter");
      pumpSideEffects(state);
      return ok();
    }
    case "end_phase": {
      // Lets the sole/active night actor finish their turn before the timer.
      const ok =
        (state.phase === "night_seer" && actor.role === "seer") ||
        (state.phase === "night_werewolf" && actor.role === "werewolf") ||
        (state.phase === "night_witch" && actor.role === "witch");
      if (!ok || !actor.alive) return invalid();
      advancePhase(state);
      return { ok: true };
    }
    case "mayor_succeed": {
      if (state.phase !== "mayor_succession") return badPhase();
      if (state.pendingActorId !== actor.id) return invalid();
      if (!target || !target.alive || target.id === actor.id) return invalid();
      actor.isMayor = false;
      target.isMayor = true;
      state.log.push(`${actor.name} passed the Mayor's badge to ${target.name}.`);
      state.sideEffectQueue.shift();
      pumpSideEffects(state);
      return ok();
    }
    default:
      return { ok: false, error: "Unknown action" };
  }

  function ok(): ActionResult {
    return { ok: true };
  }
  function badPhase(): ActionResult {
    return { ok: false, error: "Not the right time for that" };
  }
  function invalid(): ActionResult {
    return { ok: false, error: "Invalid action" };
  }
}

// ---------------------------------------------------------------------------
// Phase advance (host "Next/Resolve" button + auto-timeout)
// ---------------------------------------------------------------------------

/**
 * Force-resolve the current phase and move to the next one. Used by the host's
 * Next button and by the timer when a phase's countdown reaches zero.
 */
export function advancePhase(state: GameState): void {
  switch (state.phase) {
    case "role_reveal":
      enterPhase(state, "mayor_election");
      break;
    case "mayor_election": {
      const winnerId = tallyVotes(state.votes);
      state.players.forEach((p) => (p.isMayor = false));
      const mayor = winnerId
        ? state.players.find((p) => p.id === winnerId)
        : alivePlayers(state)[0];
      if (mayor) {
        mayor.isMayor = true;
        state.log.push(`${mayor.name} was elected Mayor.`);
      }
      enterPhase(state, "night_seer");
      break;
    }
    case "night_seer":
      // skip to wolves if no living seer
      enterPhase(state, "night_werewolf");
      break;
    case "night_werewolf":
      resolveWolves(state);
      if (alivePlayers(state).some((p) => p.role === "witch")) {
        enterPhase(state, "night_witch");
      } else {
        resolveNight(state);
      }
      break;
    case "night_witch":
      resolveNight(state);
      break;
    case "dawn":
      state.resumePhase = "discussion";
      pumpSideEffects(state);
      break;
    case "hunter_shoot": {
      // timed out without shooting: drop the effect and continue
      state.sideEffectQueue.shift();
      pumpSideEffects(state);
      break;
    }
    case "mayor_succession": {
      // timed out: host/random assigns a new mayor among the living
      const dying = state.players.find((p) => p.id === state.pendingActorId);
      if (dying) dying.isMayor = false;
      const candidates = alivePlayers(state);
      if (candidates.length > 0) {
        const next = candidates[Math.floor(Math.random() * candidates.length)];
        next.isMayor = true;
        state.log.push(`The badge passed to ${next.name}.`);
      }
      state.sideEffectQueue.shift();
      pumpSideEffects(state);
      break;
    }
    case "discussion":
      enterPhase(state, "day_vote");
      break;
    case "day_vote":
      resolveDayVote(state);
      break;
    default:
      break;
  }
}

/** Called periodically: auto-advance any phase whose timer has elapsed. */
export function tickTimers(state: GameState): boolean {
  if (state.phaseEndsAt !== null && Date.now() >= state.phaseEndsAt) {
    advancePhase(state);
    return true;
  }
  return false;
}

export function roleSide(role: Role): Side {
  return ROLE_META[role].side;
}
