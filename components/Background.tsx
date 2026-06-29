"use client";

import { useEffect, useState } from "react";
import type { Phase } from "../lib/game/types";

const NIGHT_PHASES: Phase[] = [
  "lobby",
  "role_reveal",
  "night_seer",
  "night_werewolf",
  "night_witch",
];

function useOrientation(): "portrait" | "landscape" {
  const [o, setO] = useState<"portrait" | "landscape">("portrait");
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait)");
    const update = () => setO(mq.matches ? "portrait" : "landscape");
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return o;
}

export default function Background({ phase }: { phase: Phase }) {
  const orientation = useOrientation();
  const time = NIGHT_PHASES.includes(phase) ? "night" : "day";
  const url = `/assets/bg-${time}-${orientation}.png`;

  return (
    <div
      className="fixed inset-0 -z-10 bg-cover bg-center transition-[background-image] duration-700"
      style={{ backgroundImage: `url('${url}')` }}
    >
      <div className="absolute inset-0 bg-black/40" />
    </div>
  );
}
