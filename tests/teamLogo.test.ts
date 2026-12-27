import assert from "node:assert/strict";
import { test } from "node:test";
import { getDarkLogoUrl } from "@/lib/teamLogo";

const ESPN = "https://a.espncdn.com/i/teamlogos";

test("every league's logo addresses lead to the dark version", () => {
  const paths = [
    // Games in the pro leagues, then their standings.
    ["nfl/500/scoreboard/nyj.png", "nfl/500-dark/scoreboard/nyj.png"],
    ["nhl/500/tor.png", "nhl/500-dark/tor.png"],
    ["mlb/500/scoreboard/nyy.png", "mlb/500-dark/scoreboard/nyy.png"],
    // College teams and MLS clubs go by id, which can be 500 too.
    ["ncaa/500/500.png", "ncaa/500-dark/500.png"],
    ["soccer/500/184.png", "soccer/500-dark/184.png"],
    // What the backend sends for a team without a logo in the standings.
    ["leagues/500/nhl.png", "leagues/500-dark/nhl.png"],
  ];
  for (const [normal, dark] of paths) {
    assert.equal(getDarkLogoUrl(`${ESPN}/${normal}`), `${ESPN}/${dark}`);
  }
});

test("an address in another layout has no dark version", () => {
  assert.equal(getDarkLogoUrl(""), null);
  assert.equal(getDarkLogoUrl(`${ESPN}/nfl/500-dark/nyj.png`), null);
  assert.equal(
    getDarkLogoUrl("https://a.espncdn.com/guid/abc/logos/default.png"),
    null,
  );
});
