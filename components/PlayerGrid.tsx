"use client";

import Avatar from "./Avatar";
import type { PublicPlayer } from "../lib/game/view";

export default function PlayerGrid({
  players,
  selectableIds,
  selectedId,
  onSelect,
  selfId,
}: {
  players: PublicPlayer[];
  /** ids that can be tapped; if undefined, none are selectable. */
  selectableIds?: string[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  selfId?: string;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {players.map((p) => {
        const selectable = selectableIds?.includes(p.id) ?? false;
        const selected = selectedId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            disabled={!selectable}
            onClick={() => selectable && onSelect?.(p.id)}
            className={[
              "relative flex flex-col items-center gap-1 rounded-2xl p-2 transition",
              selected
                ? "bg-amber-400/30 ring-2 ring-amber-400"
                : selectable
                  ? "bg-white/10 ring-1 ring-white/20 hover:bg-white/20 active:scale-95"
                  : "bg-white/5 ring-1 ring-white/10",
              !p.alive ? "opacity-50 grayscale" : "",
            ].join(" ")}
          >
            {p.isMayor && (
              <span className="absolute -top-1 -right-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black shadow">
                ★
              </span>
            )}
            <Avatar avatar={p.avatar} alive={p.alive} size={56} />
            <span className="max-w-full truncate text-xs font-medium text-white">
              {p.name}
              {p.id === selfId ? " (you)" : ""}
            </span>
            {p.role && (
              <span className="text-[10px] uppercase tracking-wide text-amber-200">
                {p.role}
              </span>
            )}
            {!p.connected && p.alive && (
              <span className="text-[9px] text-red-300">offline</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
