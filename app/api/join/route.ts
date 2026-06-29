import { addPlayer } from "../../../lib/game/engine";
import { mutate } from "../../../lib/game/store";
import type { Avatar } from "../../../lib/game/types";

export async function POST(request: Request) {
  let body: { name?: string; avatar?: Avatar };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }

  const name = (body.name ?? "").trim();
  if (!name) return Response.json({ error: "Name required" }, { status: 400 });
  const avatar: Avatar = body.avatar === "b" ? "b" : "a";

  const player = mutate((state) => {
    if (state.phase !== "lobby") return null; // can't join a game in progress
    return addPlayer(state, name, avatar);
  });

  if (!player) {
    return Response.json(
      { error: "Game already started — ask the host to reset." },
      { status: 409 },
    );
  }

  return Response.json({ token: player.token, playerId: player.id });
}
