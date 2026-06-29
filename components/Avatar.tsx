import Image from "next/image";
import type { Avatar as AvatarChoice } from "../lib/game/types";

/** Maps the cosmetic avatar choice to its art file stem. */
const FILE: Record<AvatarChoice, string> = { a: "male", b: "female" };

export default function Avatar({
  avatar,
  alive,
  size = 64,
}: {
  avatar: AvatarChoice;
  alive: boolean;
  size?: number;
}) {
  const src = `/assets/avatar-${FILE[avatar]}${alive ? "" : "-dead"}.png`;
  return (
    <Image
      src={src}
      alt={alive ? "player" : "eliminated player"}
      width={size}
      height={size}
      className="rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export const AVATAR_FILE = FILE;
