"use client";

import Image from "next/image";
import { useState } from "react";
import { ROLE_META } from "../lib/config";
import type { Role } from "../lib/game/types";

export default function RoleCard({ role }: { role: Role }) {
  const [revealed, setRevealed] = useState(false);
  const meta = ROLE_META[role];

  return (
    <div className="flex flex-col items-center gap-4">
      <button
        type="button"
        onClick={() => setRevealed(true)}
        className="relative h-72 w-52 [perspective:1000px]"
        aria-label="Reveal your role"
      >
        {revealed ? (
          <div className="animate-flip-in flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-900/80 to-black/80 p-4 ring-2 ring-amber-400/60">
            <Image
              src={meta.art}
              alt={meta.name}
              width={140}
              height={140}
              className="h-36 w-36 object-contain"
            />
            <span className="text-2xl font-bold text-amber-200">
              {meta.name}
            </span>
          </div>
        ) : (
          <Image
            src="/assets/card-back.png"
            alt="Tap to reveal your role"
            width={208}
            height={288}
            className="h-full w-full rounded-2xl object-cover ring-2 ring-white/20"
            priority
          />
        )}
      </button>
      {revealed ? (
        <p className="max-w-xs text-center text-sm text-white/80">
          {meta.blurb}
        </p>
      ) : (
        <p className="text-sm text-white/60">Tap the card to see your role</p>
      )}
    </div>
  );
}
