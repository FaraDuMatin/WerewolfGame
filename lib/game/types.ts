// Core game types for the Loup-Garou (Werewolf) game.

export type Role = "villager" | "werewolf" | "seer" | "witch" | "hunter";

/** Cosmetic avatar choice (two options, no semantics). */
export type Avatar = "a" | "b";

/**
 * High-level phases of a game. Night sub-steps (seer/werewolf/witch) and the
 * dawn side-effects (hunter shot / mayor succession) are modelled as their own
 * phases so only the relevant players are prompted at any time.
 */
export type Phase =
  | "lobby"
  | "role_reveal"
  | "mayor_election"
  | "night_seer"
  | "night_werewolf"
  | "night_witch"
  | "dawn" // brief reveal of overnight deaths before side-effects resolve
  | "hunter_shoot"
  | "mayor_succession"
  | "discussion"
  | "day_vote"
  | "game_over";

export type Side = "village" | "werewolf";

/** A death-triggered action that interrupts the flow until resolved. */
export interface SideEffect {
  type: "hunter" | "mayor";
  actorId: string;
}

export interface Player {
  id: string;
  token: string;
  name: string;
  avatar: Avatar;
  role: Role;
  alive: boolean;
  connected: boolean;
  isMayor: boolean;
  joinedAt: number;
}

/** Tunable durations (seconds) for every timed phase. 0 = manual advance. */
export interface Timers {
  roleReveal: number;
  mayorElection: number;
  seer: number;
  werewolves: number;
  witch: number;
  dawn: number;
  hunterShoot: number;
  mayorSuccession: number;
  discussion: number;
  dayVote: number;
}

/** How many of each non-villager role are dealt; the rest become villagers. */
export interface RoleConfig {
  werewolf: number;
  seer: number;
  witch: number;
  hunter: number;
}

export interface GameState {
  phase: Phase;
  round: number;
  players: Player[];
  roleConfig: RoleConfig;
  timers: Timers;

  /** Epoch ms when the current timed phase ends, or null for untimed phases. */
  phaseEndsAt: number | null;

  // --- transient per-phase working data ---
  /** votes: voterId -> targetId (mayor election & day vote share this map). */
  votes: Record<string, string>;
  /** werewolf target votes: werewolfId -> targetId. */
  wolfVotes: Record<string, string>;
  /** result of the seer's most recent peek, shown only to the seer. */
  seerPeek: { targetId: string; role: Role } | null;
  /** the player the wolves chose this night (before witch acts). */
  pendingVictimId: string | null;
  /** witch potion usage (persist across the whole game). */
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  witchHealedThisNight: boolean;
  witchPoisonTargetId: string | null;
  /** id of the player who must currently take a death-triggered action. */
  pendingActorId: string | null;
  /** queued death side-effects (hunter shot / mayor succession) to resolve. */
  sideEffectQueue: SideEffect[];
  /** phase to return to once all pending side-effects are resolved. */
  resumePhase: Phase | null;
  /** ids that died during the current night/day, for the dawn/result reveal. */
  recentDeaths: string[];

  // --- end-of-game ---
  winner: Side | null;
  /** human-readable log of notable events (deaths, results). */
  log: string[];
}
