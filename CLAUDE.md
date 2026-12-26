# tallyo

Next.js UI for tallyo.us, deployed on Vercel. It has no database or backend logic of its own: the routes under `src/app/api/` proxy to the Spring Boot backend in the sibling repo `../tallyo-backend`, which owns the API contract (`../tallyo-backend/openapi.yaml`).

## Before calling it done
- Run `bash scripts/check.sh` before calling work done, and show the command and its output rather than only saying it passed. It runs lint (without `--fix`), `tsc --noEmit` and the API contract check, and ends with a list of what failed. CI (`contract-check.yml`) and the Vercel preview build run the same checks on every PR.
- `npm test` runs the unit tests in `tests/`, which `scripts/check.sh` doesn't. CI does.
- The contract check regenerates `src/types/api.generated.ts` from `../tallyo-backend/openapi.yaml`, so it needs the backend repo checked out next to this one (the script says when it skipped it). Regenerate that file with `npm run gen:api-types` rather than editing it by hand.
- For UI changes, use the `verify` skill to run against a local backend and check the pages.
- Before opening a PR, have a fresh subagent review the diff against `REVIEW.md` (for example with `/code-review`). Fix the findings that hold up, list the rest in the PR with the reason, and stop after one round.
- Cloud sessions also run the script through a Stop hook (`.claude/hooks/on-stop.sh`), and deny rules keep the script, hooks and settings from being edited. Project threads don't load `.claude/settings.json`, so run the script yourself there.

## Conventions
- Proxy routes pass the backend's status and body straight through on errors instead of reshaping them, so the UI always sees the backend's error envelope. `src/app/api/games/route.ts` shows the pattern.
- Per-league behavior goes in `src/lib/leagues/leagueConfig.ts`, not in `if (league === "nfl")` branches. The dynamic `[league]` route picks up any league that's in the config.
- Use the helpers in `src/lib/gameStatus.ts` for scheduled, live and final checks instead of comparing `gameStatus` strings.
- Any endpoint whose result depends on date boundaries takes the browser's `timezone` and forwards it to the backend as `userTimeZone`.
- Vercel previews show sample data (`src/lib/sampleData/`) instead of calling the backend, and only when `VERCEL_ENV` is exactly `preview`. The live site must show an error rather than sample scores, so don't fall back to it when a backend call fails. When a route starts calling a new backend path, add a sample response for it, or previews get a 404 there. CI checks both with `npm run check:sample-data`, which needs `npm run build` first.
- A new league also needs backend support, and if a request or response shape changes, an `openapi.yaml` update in the backend followed by `npm run gen:api-types` here.

## Dependencies
Dependabot opens weekly grouped npm and Actions PRs, gated by CI and the Vercel preview. It ignores two majors on purpose:
- `typescript`: TS 7 breaks lint until typescript-eslint supports it.
- `@types/node`: it stays on the Node runtime's major (20, as in CI), so bump both together.
