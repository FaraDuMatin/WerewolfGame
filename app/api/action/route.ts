import { applyAction, findByToken } from "../../../lib/game/engine";
import { getState, mutate } from "../../../lib/game/store";

export async function POST(request: Request) {
  let body: { token?: string; type?: string; targetId?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }

  const { token, type, targetId } = body;
  if (!token || !type) {
    return Response.json({ error: "Missing token or type" }, { status: 400 });
  }

  const player = findByToken(getState(), token);
  if (!player) return Response.json({ error: "Unknown player" }, { status: 404 });

  const result = mutate((state) =>
    applyAction(state, player.id, type, { targetId }),
  );

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ ok: true });
}
