# Loup-Garou 🐺

A simple, in-person Werewolf party game. Everyone plays on their own phone via the
browser, all connected to the same Wi-Fi. The app deals secret roles, runs the
night actions privately on each phone, handles voting, and detects the winner.
You all talk out loud in the room — there's no in-app chat.

Roles: **Seer, Werewolf, Witch, Hunter, Villager** + an elected **Mayor** (double vote).

## Quick start

```bash
cd loup-garou
npm install          # first time only
npm run dev:lan      # serves on your LAN (0.0.0.0:3000)
```

Find your PC's local IP (`ipconfig` on Windows → "IPv4 Address", e.g. `192.168.1.42`).

- **Players** open `http://<your-IP>:3000` on their phones, pick a name + avatar, and join.
- **You (host)** open `http://<your-IP>:3000/admin`, enter the PIN, pick the roles
  and timers, then **Start**. You can also join as a normal player from another tab/phone.

> Plain `npm run dev` only serves `localhost` (just your PC). Use `npm run dev:lan`
> so phones can reach it.

## Host controls (`/admin`)

- **Roles in play** — set how many werewolves / seers / witches / hunters; the rest
  of the table fills in as villagers.
- **Phase timers** — every phase duration in seconds. Set any to `0` to advance it
  manually with the **Next / Resolve** button. A phase auto-advances when its timer hits 0.
- **Start / Next-Resolve / Reset / Kick** — Next/Resolve is a safety valve that always
  works if a player disconnects or stalls.

## How a round flows

1. **Role reveal** — each phone flips its secret card.
2. **Mayor election** — everyone votes; the Mayor's vote counts double afterward.
3. **Night** — Seer peeks → Werewolves pick a victim → Witch may heal and/or poison.
4. **Dawn** — overnight deaths are revealed. Death powers resolve *first*:
   a dying **Hunter** shoots someone; a dying **Mayor** names their successor.
5. **Discussion** (timed, verbal) → **Day vote** (Mayor double vote) → repeat.
6. **Game over** when one side is wiped out.

## Configuration

Edit [`lib/config.ts`](lib/config.ts):

- `ADMIN_PIN` — **change this** from the default `"1234"` before game night.
- `DEFAULT_TIMERS` / `DEFAULT_ROLE_CONFIG` — starting values (also editable live in `/admin`).

If phones get blocked reaching the dev server, add your subnet to `allowedDevOrigins`
in [`next.config.ts`](next.config.ts) (your IP must match one of the listed `192.168.x.*`
/ `10.0.x.*` patterns — add it if not).

## Architecture (no extra dependencies)

- Single in-memory lobby pinned to `globalThis` ([`lib/game/store.ts`](lib/game/store.ts)),
  pushed to phones over **Server-Sent Events** ([`app/api/stream/route.ts`](app/api/stream/route.ts)).
- Game logic is a phase machine in [`lib/game/engine.ts`](lib/game/engine.ts); each phone
  receives only a **redacted view** ([`lib/game/view.ts`](lib/game/view.ts)) so secrets stay secret.
- Players reconnect across refreshes via a token in `localStorage`.

Because state lives in memory in one process, run a **single** dev server. Restarting it
ends any game in progress.
