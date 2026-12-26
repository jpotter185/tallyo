# tallyo

Next.js UI for tallyo.us, deployed on Vercel. It has no database or backend logic of its own: the routes under `src/app/api/` proxy to the Spring Boot backend in the sibling repo `../tallyo-backend`, which owns the API contract (`../tallyo-backend/openapi.yaml`).

## Checking your work
- There's no test suite. Check with `npm run lint` (it runs `eslint --fix`), `npx tsc --noEmit` and `npm run build`.
- `npm run gen:api-types` regenerates `src/types/api.generated.ts` from `../tallyo-backend/openapi.yaml`, so it needs the backend repo checked out next to this one. Regenerate that file rather than editing it by hand: CI runs `npm run check:api-contract`, which fails when it's out of date.
- To run against a local backend and check pages end to end, use the `verify` skill.

## Conventions
- Proxy routes pass the backend's status and body straight through on errors instead of reshaping them, so the UI always sees the backend's error envelope. `src/app/api/games/route.ts` shows the pattern.
- Per-league behavior goes in `src/lib/leagues/leagueConfig.ts`, not in `if (league === "nfl")` branches. The dynamic `[league]` route picks up any league that's in the config.
- Use the helpers in `src/lib/gameStatus.ts` for scheduled, live and final checks instead of comparing `gameStatus` strings.
- Any endpoint whose result depends on date boundaries takes the browser's `timezone` and forwards it to the backend as `userTimeZone`.
- A new league also needs backend support, and if a request or response shape changes, an `openapi.yaml` update in the backend followed by `npm run gen:api-types` here.

## Dependencies
Dependabot opens weekly grouped npm and Actions PRs, gated by CI and the Vercel preview. It ignores two majors on purpose:
- `typescript`: TS 7 breaks lint until typescript-eslint supports it.
- `@types/node`: it stays on the Node runtime's major (20, as in CI), so bump both together.
