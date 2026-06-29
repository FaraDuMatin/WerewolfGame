"use client";

import { useEffect, useState } from "react";

/** Shows seconds remaining until `endsAt` (epoch ms), or nothing if null. */
export default function Countdown({ endsAt }: { endsAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);

  if (endsAt === null) return null;
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return (
    <span
      className={`tabular-nums font-mono text-lg ${
        remaining <= 5 ? "text-red-400" : "text-amber-200"
      }`}
    >
      {remaining}s
    </span>
  );
}
