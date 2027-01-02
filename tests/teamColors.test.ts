import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleTeams } from "@/lib/sampleData/teams";
import { getTeamColors } from "@/lib/teamColors";
import { Team } from "@/types/api-contract";

const team = (primaryColor?: string, alternateColor?: string) =>
  ({ primaryColor, alternateColor }) as Team;

test("a team's own colors are used when they can be read", () => {
  // Titans at Raiders: black can't be seen on the dark panel, silver can.
  const { left, right } = getTeamColors(
    team("4b92db", "002a5c"),
    team("000000", "a5acaf"),
  );
  assert.deepEqual(left, { light: "#4b92db", dark: "#4b92db" });
  assert.equal(right.light, "#000000");
  assert.equal(right.dark, "#a5acaf");
});

test("teams without usable colors get grays, never the same one", () => {
  const pairs = [
    [team(), team("c8102e", "c8102e")],
    [team("", "not a color"), team()],
    // A silver close to the gray for dark mode.
    [team("592d82", "b1b3b3"), team()],
  ];
  for (const [one, other] of pairs) {
    const { left, right } = getTeamColors(one, other);
    assert.notEqual(left.light, right.light);
    assert.notEqual(left.dark, right.dark);
    assert.match(left.light, /^#[0-9a-f]{6}$/);
    assert.match(right.dark, /^#[0-9a-f]{6}$/);
  }
});

const luminance = (css: string) => {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(css.slice(start, start + 2), 16) / 255)
    .map((part) =>
      part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test("every pair of sample teams stands out from the panel in both modes", () => {
  for (const league of ["nfl", "cfb", "nhl", "mls", "mlb", "cbb"]) {
    const teams = sampleTeams(league).map(({ primaryColor, alternateColor }) =>
      team(primaryColor, alternateColor),
    );
    for (const one of teams) {
      for (const other of teams.filter((candidate) => candidate !== one)) {
        const { left, right } = getTeamColors(one, other);
        for (const side of [left, right]) {
          assert.ok(contrast(side.light, "#ffffff") >= 3);
          assert.ok(contrast(side.dark, "#262626") >= 3);
        }
        assert.notEqual(left.light, right.light);
        assert.notEqual(left.dark, right.dark);
      }
    }
  }
});
