"use client";

import Countdown from "./Countdown";

export default function PhaseBanner({
  title,
  subtitle,
  endsAt,
}: {
  title: string;
  subtitle?: string;
  endsAt: number | null;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-black/40 px-4 py-3 backdrop-blur">
      <div>
        <h1 className="text-xl font-bold text-white">{title}</h1>
        {subtitle && <p className="text-sm text-white/70">{subtitle}</p>}
      </div>
      <Countdown endsAt={endsAt} />
    </div>
  );
}
