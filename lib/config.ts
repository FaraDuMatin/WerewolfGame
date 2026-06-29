import type { Role, RoleConfig, Timers } from "./game/types";

/**
 * Admin PIN for the /admin host panel.
 * CHANGE THIS before your game night. Anyone with the PIN can control the lobby.
 */
export const ADMIN_PIN = "1234";

/** Default night/day phase durations in seconds. 0 = no timer (host advances manually). */
export const DEFAULT_TIMERS: Timers = {
  roleReveal: 12,
  mayorElection: 30,
  seer: 25,
  werewolves: 30,
  witch: 25,
  dawn: 6,
  hunterShoot: 20,
  mayorSuccession: 20,
  discussion: 120,
  dayVote: 45,
};

/** Default role counts; remaining players are filled in as villagers. */
export const DEFAULT_ROLE_CONFIG: RoleConfig = {
  werewolf: 2,
  seer: 1,
  witch: 1,
  hunter: 1,
};

export interface RoleMeta {
  id: Role;
  name: string;
  side: "village" | "werewolf";
  art: string; // path under /public
  blurb: string;
}

export const ROLE_META: Record<Role, RoleMeta> = {
  villager: {
    id: "villager",
    name: "Villager",
    side: "village",
    art: "/assets/role-villager.png",
    blurb: "No special power. Find the wolves and vote them out.",
  },
  werewolf: {
    id: "werewolf",
    name: "Werewolf",
    side: "werewolf",
    art: "/assets/role-werewolf.png",
    blurb: "Each night, agree with the pack on one victim to devour.",
  },
  seer: {
    id: "seer",
    name: "Seer",
    side: "village",
    art: "/assets/role-seer.png",
    blurb: "Each night, peek at one player to learn their true role.",
  },
  witch: {
    id: "witch",
    name: "Witch",
    side: "village",
    art: "/assets/role-witch.png",
    blurb: "One healing potion and one poison potion — each used once.",
  },
  hunter: {
    id: "hunter",
    name: "Hunter",
    side: "village",
    art: "/assets/role-hunter.png",
    blurb: "When you die, take one player down with you.",
  },
};
