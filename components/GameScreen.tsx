"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import type { PlayerView } from "../lib/game/view";
import PhaseBanner from "./PhaseBanner";
import PlayerGrid from "./PlayerGrid";
import RoleCard from "./RoleCard";

type Send = (type: string, targetId?: string) => Promise<void>;

const ICON = {
  vote: "/assets/icon-vote.svg",
  peek: "/assets/icon-peek.svg",
  heal: "/assets/icon-heal.svg",
  poison: "/assets/icon-poison.svg",
  attack: "/assets/icon-attack.svg",
};

function ActionButton({
  icon,
  label,
  onClick,
  disabled,
  active,
  tone = "amber",
}: {
  icon?: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  tone?: "amber" | "red" | "slate";
}) {
  const tones = {
    amber: "bg-amber-400 text-black",
    red: "bg-red-500 text-white",
    slate: "bg-white/15 text-white ring-1 ring-white/30",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold transition active:scale-95 disabled:opacity-40 ${
        tones[tone]
      } ${active ? "ring-2 ring-white" : ""}`}
    >
      {icon && (
        <Image src={icon} alt="" width={22} height={22} className="h-5 w-5" />
      )}
      {label}
    </button>
  );
}

function Sleeping({ text }: { text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <div className="text-6xl">😴</div>
      <p className="max-w-xs text-lg text-white/80">{text}</p>
    </div>
  );
}

function Log({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="mt-3 max-h-32 space-y-1 overflow-y-auto rounded-2xl bg-black/40 p-3 text-sm text-white/70">
      {lines.map((l, i) => (
        <p key={i}>{l}</p>
      ))}
    </div>
  );
}

const PHASE_TITLE: Record<string, string> = {
  role_reveal: "Your Role",
  mayor_election: "Elect a Mayor",
  night_seer: "The Seer Awakes",
  night_werewolf: "The Werewolves Hunt",
  night_witch: "The Witch Awakes",
  dawn: "Dawn Breaks",
  hunter_shoot: "The Hunter's Last Shot",
  mayor_succession: "Passing the Badge",
  discussion: "Village Discussion",
  day_vote: "Village Vote",
  game_over: "Game Over",
};

export default function GameScreen({
  view,
  send,
}: {
  view: PlayerView;
  send: Send;
}) {
  const [poisonMode, setPoisonMode] = useState(false);
  const me = view.you;
  const aliveIds = view.players.filter((p) => p.alive).map((p) => p.id);
  const aliveExceptMe = aliveIds.filter((id) => id !== me.id);

  const title = PHASE_TITLE[view.phase] ?? "Loup-Garou";
  const subtitle = `Round ${view.round}${me.isMayor ? " · ★ You are Mayor" : ""}`;

  // ---- per-phase main content ----
  let content: ReactNode = null;

  if (view.phase === "role_reveal") {
    content = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <RoleCard role={me.role} />
        <p className="text-sm text-white/60">Waiting for the host to begin…</p>
      </div>
    );
  } else if (view.phase === "mayor_election") {
    content = (
      <Selector
        instruction="Tap a player to vote for Mayor. The Mayor's vote counts double."
        players={view.players}
        selectable={aliveIds}
        selected={view.yourSelection}
        selfId={me.id}
        onSelect={(id) => send("mayor_vote", id)}
      />
    );
  } else if (view.phase === "night_seer") {
    if (view.prompt === "seer_peek") {
      content = (
        <div className="flex flex-1 flex-col">
          <Selector
            instruction="Tap a player to peek at their true role."
            players={view.players}
            selectable={aliveExceptMe}
            selected={view.yourSelection}
            selfId={me.id}
            onSelect={(id) => send("seer_peek", id)}
          />
          {view.seerResult && (
            <div className="mt-3 rounded-2xl bg-indigo-500/30 p-4 text-center">
              <p className="text-lg text-white">
                <b>{view.seerResult.name}</b> is a{" "}
                <b className="uppercase text-amber-200">
                  {view.seerResult.role}
                </b>
              </p>
            </div>
          )}
          <div className="mt-3">
            <ActionButton
              label="Done"
              tone="slate"
              onClick={() => send("end_phase")}
            />
          </div>
        </div>
      );
    } else {
      content = <Sleeping text="The Seer is peering into someone's soul…" />;
    }
  } else if (view.phase === "night_werewolf") {
    if (view.prompt === "werewolf_target") {
      content = (
        <div className="flex flex-1 flex-col">
          <Selector
            instruction="Choose tonight's victim together. The most-voted player is devoured."
            players={view.players}
            selectable={aliveExceptMe.filter(
              (id) =>
                view.players.find((p) => p.id === id)?.role !== "werewolf",
            )}
            selected={view.yourSelection}
            selfId={me.id}
            onSelect={(id) => send("werewolf_target", id)}
          />
          <div className="mt-3">
            <ActionButton
              icon={ICON.attack}
              label="Confirm the kill"
              tone="red"
              disabled={!view.yourSelection}
              onClick={() => send("end_phase")}
            />
          </div>
        </div>
      );
    } else {
      content = <Sleeping text="The werewolves are prowling the village…" />;
    }
  } else if (view.phase === "night_witch") {
    if (view.prompt === "witch" && view.witchInfo) {
      const info = view.witchInfo;
      content = (
        <div className="flex flex-1 flex-col gap-3">
          <p className="rounded-2xl bg-black/40 p-3 text-center text-white/90">
            {info.victimName
              ? `The wolves attacked ${info.victimName}.`
              : "The wolves attacked no one tonight."}
          </p>
          {poisonMode ? (
            <Selector
              instruction="Tap a player to poison them."
              players={view.players}
              selectable={aliveExceptMe}
              selected={null}
              selfId={me.id}
              onSelect={(id) => {
                send("witch_poison", id);
                setPoisonMode(false);
              }}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <ActionButton
                icon={ICON.heal}
                label="Heal victim"
                disabled={info.healUsed || !info.victimName}
                onClick={() => send("witch_heal")}
              />
              <ActionButton
                icon={ICON.poison}
                label="Poison"
                tone="red"
                disabled={info.poisonUsed}
                onClick={() => setPoisonMode(true)}
              />
            </div>
          )}
          <ActionButton
            label="Done"
            tone="slate"
            onClick={() => send("end_phase")}
          />
        </div>
      );
    } else {
      content = <Sleeping text="The Witch is brewing her potions…" />;
    }
  } else if (view.phase === "dawn") {
    content = <DeathReveal deaths={view.recentDeaths} />;
  } else if (view.phase === "hunter_shoot") {
    if (view.prompt === "hunter_shoot") {
      content = (
        <Selector
          instruction="You have fallen — take one player down with you!"
          players={view.players}
          selectable={aliveExceptMe}
          selected={null}
          selfId={me.id}
          onSelect={(id) => send("hunter_shoot", id)}
        />
      );
    } else {
      content = <Sleeping text="The Hunter is taking aim…" />;
    }
  } else if (view.phase === "mayor_succession") {
    if (view.prompt === "mayor_succeed") {
      content = (
        <Selector
          instruction="You were the Mayor — choose who inherits the badge."
          players={view.players}
          selectable={aliveExceptMe}
          selected={null}
          selfId={me.id}
          onSelect={(id) => send("mayor_succeed", id)}
        />
      );
    } else {
      content = <Sleeping text="The Mayor is choosing a successor…" />;
    }
  } else if (view.phase === "discussion") {
    content = (
      <div className="flex flex-1 flex-col">
        <p className="mb-3 text-center text-white/80">
          Talk it out! Who looks suspicious? Voting starts when the timer ends.
        </p>
        <PlayerGrid players={view.players} selfId={me.id} />
        <Log lines={view.log} />
      </div>
    );
  } else if (view.phase === "day_vote") {
    content = me.alive ? (
      <Selector
        instruction="Tap a player to vote them out. Mayor's vote counts double."
        players={view.players}
        selectable={aliveIds}
        selected={view.yourSelection}
        selfId={me.id}
        onSelect={(id) => send("day_vote", id)}
        log={view.log}
      />
    ) : (
      <div className="flex flex-1 flex-col">
        <Sleeping text="You're out — watch the village decide." />
        <Log lines={view.log} />
      </div>
    );
  } else if (view.phase === "game_over") {
    content = (
      <div className="flex flex-1 flex-col items-center gap-4">
        <h2 className="text-3xl font-black text-amber-300">
          {view.winner === "village" ? "🏡 Village wins!" : "🐺 Werewolves win!"}
        </h2>
        <PlayerGrid players={view.players} selfId={me.id} />
        <Log lines={view.log} />
        <p className="text-sm text-white/60">
          Waiting for the host to start a new game…
        </p>
      </div>
    );
  }

  // Dead spectator during night phases (no pending action of their own).
  const nightish = ["night_seer", "night_werewolf", "night_witch"].includes(
    view.phase,
  );
  if (!me.alive && nightish && !view.prompt) {
    content = <Sleeping text="You are dead. Rest, and watch the night unfold." />;
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 p-4">
      <PhaseBanner title={title} subtitle={subtitle} endsAt={view.phaseEndsAt} />
      <div className="flex flex-1 flex-col">{content}</div>
    </div>
  );
}

function Selector({
  instruction,
  players,
  selectable,
  selected,
  selfId,
  onSelect,
  log,
}: {
  instruction: string;
  players: PlayerView["players"];
  selectable: string[];
  selected: string | null;
  selfId: string;
  onSelect: (id: string) => void;
  log?: string[];
}) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="mb-3 text-center text-white/80">{instruction}</p>
      <PlayerGrid
        players={players}
        selectableIds={selectable}
        selectedId={selected}
        onSelect={onSelect}
        selfId={selfId}
      />
      {log && <Log lines={log} />}
    </div>
  );
}

function DeathReveal({ deaths }: { deaths: PlayerView["recentDeaths"] }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <div className="text-6xl">🌅</div>
      {deaths.length === 0 ? (
        <p className="text-xl text-white">Everyone survived the night!</p>
      ) : (
        <div className="space-y-2">
          <p className="text-white/70">During the night…</p>
          {deaths.map((d) => (
            <p key={d.id} className="text-xl font-bold text-red-300">
              {d.name} died{" "}
              <span className="text-sm uppercase text-white/60">
                ({d.role})
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
