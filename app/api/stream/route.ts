import { ADMIN_PIN } from "../../../lib/config";
import { findByToken } from "../../../lib/game/engine";
import { broadcast, getState, subscribe } from "../../../lib/game/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const pin = url.searchParams.get("pin");

  let audience: string;
  if (pin && pin === ADMIN_PIN) {
    audience = "__admin__";
  } else if (token) {
    const player = findByToken(getState(), token);
    if (!player) {
      return Response.json({ error: "Unknown player" }, { status: 404 });
    }
    audience = player.id;
    // mark connected
    player.connected = true;
    broadcast();
  } else {
    return Response.json({ error: "Missing token or pin" }, { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          // controller already closed
        }
      };

      // heartbeat keeps the connection alive through proxies
      const heartbeat = setInterval(() => send("ping", Date.now()), 15000);

      const unsubscribe = subscribe({ audience, send });

      const close = () => {
        clearInterval(heartbeat);
        unsubscribe();
        if (audience !== "__admin__") {
          const p = getState().players.find((x) => x.id === audience);
          if (p) {
            p.connected = false;
            broadcast();
          }
        }
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
