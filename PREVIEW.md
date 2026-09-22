# Rebuild preview

Branch: `codex/ticktick-rebuild`.

Run `pnpm db:local`, then `pnpm dev --host 127.0.0.1 --port 3000`. Open [the local app](http://localhost:3000/). Google sign-in is restricted to the configured owner; live owner sign-in was explicitly deferred by the user during verification.

Synthetic browser walkthrough screenshots are in `docs/qa`. They cover 360, 390, 768, 1024 and 1440 px, task details, long titles, calendar layouts and session recovery. The reduced-height mobile test approximates keyboard space; it does not operate an actual phone OS keyboard.

See `docs/ACCEPTANCE.md` for completed checks and outstanding manual verification. Nothing has been deployed.
