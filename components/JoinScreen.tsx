"use client";

import Image from "next/image";
import { useState } from "react";
import { AVATAR_FILE } from "./Avatar";
import type { Avatar } from "../lib/game/types";

export default function JoinScreen({
  onJoined,
  error,
}: {
  onJoined: (name: string, avatar: Avatar) => void;
  error?: string | null;
}) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<Avatar>("a");
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    onJoined(name.trim(), avatar);
    // re-enable shortly in case of error
    setTimeout(() => setBusy(false), 1500);
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <Image
        src="/assets/logo.png"
        alt="Loup-Garou"
        width={200}
        height={200}
        className="h-40 w-auto object-contain drop-shadow-2xl"
        priority
      />
      <div className="w-full max-w-xs rounded-3xl bg-black/50 p-5 backdrop-blur">
        <label className="mb-1 block text-sm text-white/70">Your name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          maxLength={20}
          placeholder="e.g. Alex"
          className="w-full rounded-xl bg-white/10 px-4 py-3 text-white outline-none ring-1 ring-white/20 focus:ring-amber-400"
        />

        <p className="mt-4 mb-1 text-sm text-white/70">Choose an avatar</p>
        <div className="grid grid-cols-2 gap-2">
          {(["a", "b"] as Avatar[]).map((choice) => (
            <button
              key={choice}
              type="button"
              onClick={() => setAvatar(choice)}
              aria-label={`Avatar ${choice === "a" ? "1" : "2"}`}
              aria-pressed={avatar === choice}
              className={`flex items-center justify-center rounded-xl p-3 ring-1 transition ${
                avatar === choice
                  ? "bg-amber-400/30 ring-amber-400"
                  : "bg-white/5 ring-white/20"
              }`}
            >
              <Image
                src={`/assets/avatar-${AVATAR_FILE[choice]}.png`}
                alt=""
                width={64}
                height={64}
                className="h-16 w-16 rounded-full object-cover"
              />
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

        <button
          type="button"
          onClick={submit}
          disabled={!name.trim() || busy}
          className="mt-4 w-full rounded-xl bg-amber-400 py-3 font-bold text-black transition active:scale-95 disabled:opacity-40"
        >
          Join the village
        </button>
      </div>
    </div>
  );
}
