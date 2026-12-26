# Review instructions

Failure in this repo means wrong scores, a game shown in the wrong state, or an error hidden from the user. That's always Important.

- Proxy routes pass the backend's status and body through on errors; reshaping or swallowing them is Important.
- `src/types/api.generated.ts` is regenerated, never edited by hand.
- Status checks use the helpers in `src/lib/gameStatus.ts`, and per-league behavior comes from `leagueConfig.ts`.
- Endpoints that depend on date boundaries forward the browser's timezone as `userTimeZone`.
- A claim about behavior needs a file and a line as evidence.
- If a bug is part of a pattern, say so, so every case gets fixed.
- Skip lockfiles, generated code, and anything `scripts/check.sh` or CI already checks.
- Style and naming are a Nit. Report five of those at most.
