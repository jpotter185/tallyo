import { Team } from "@/types/api-contract";

type Rgb = [number, number, number];
type Mode = "light" | "dark";

/** A color for each mode, as CSS. */
export type ModeColors = Record<Mode, string>;

// What the colors go on: the panels in GameCard/panel.ts, bg-white and
// dark:bg-neutral-800.
const PANEL: Record<Mode, Rgb> = { light: [255, 255, 255], dark: [38, 38, 38] };
// Two each, so that two teams without colors still differ.
const GRAYS: Record<Mode, [Rgb, Rgb]> = {
  light: [
    [82, 82, 82],
    [23, 23, 23],
  ],
  dark: [
    [212, 212, 212],
    [143, 143, 143],
  ],
};
// What accessibility guidelines ask of a shape against its background.
const MIN_CONTRAST = 3;
// How far apart two colors are in OKLab, where black to white is 1. Navy and
// black are 0.2 apart.
const MIN_DIFFERENCE = 0.15;

function parseHex(color?: string): Rgb | null {
  const hex = /^#?([0-9a-f]{6})$/i.exec(color ?? "")?.[1];
  return hex
    ? ([0, 2, 4].map((start) =>
        parseInt(hex.slice(start, start + 2), 16),
      ) as Rgb)
    : null;
}

const toCss = (rgb: Rgb): string =>
  `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`;

function toLinear(rgb: Rgb): number[] {
  return rgb.map((part) => {
    const value = part / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [a, b]
    .map((color) => {
      const [red, green, blue] = toLinear(color);
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
    })
    .sort((one, other) => other - one);
  return light / dark;
}

function toOklab(color: Rgb): number[] {
  const [red, green, blue] = toLinear(color);
  const l = Math.cbrt(0.4122 * red + 0.5363 * green + 0.0515 * blue);
  const m = Math.cbrt(0.2119 * red + 0.6807 * green + 0.1074 * blue);
  const s = Math.cbrt(0.0883 * red + 0.2817 * green + 0.63 * blue);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ];
}

function difference(a: Rgb, b: Rgb): number {
  const other = toOklab(b);
  return Math.hypot(...toOklab(a).map((part, index) => part - other[index]));
}

// Darker on the light panel and lighter on the dark one, until it stands out.
function shade(color: Rgb, mode: Mode): Rgb {
  const target = mode === "light" ? 0 : 255;
  let shaded = color;
  for (let step = 1; contrast(shaded, PANEL[mode]) < MIN_CONTRAST; step++) {
    shaded = color.map((part) =>
      Math.round(part + ((target - part) * step) / 20),
    ) as Rgb;
  }
  return shaded;
}

// Best first: the team's own two colors where they stand out from the panel, a
// shade of the main one, and grays that always work.
function choicesFor(team: Team, mode: Mode): Rgb[] {
  const own = [team.primaryColor, team.alternateColor]
    .map(parseHex)
    .filter((color) => color !== null);
  return [
    ...own.filter((color) => contrast(color, PANEL[mode]) >= MIN_CONTRAST),
    ...own.slice(0, 1).map((color) => shade(color, mode)),
    ...GRAYS[mode],
  ];
}

function pickPair(left: Team, right: Team, mode: Mode): [Rgb, Rgb] {
  const leftChoices = choicesFor(left, mode);
  const rightChoices = choicesFor(right, mode);
  for (const one of leftChoices) {
    for (const other of rightChoices) {
      if (difference(one, other) >= MIN_DIFFERENCE) {
        return [one, other];
      }
    }
  }
  return GRAYS[mode];
}

/**
 * A color for each of two teams, readable on an open game's panels and next to each
 * other. Don't tell teams apart by these alone: some people can't.
 */
export function getTeamColors(
  left: Team,
  right: Team,
): { left: ModeColors; right: ModeColors } {
  const light = pickPair(left, right, "light");
  const dark = pickPair(left, right, "dark");
  return {
    left: { light: toCss(light[0]), dark: toCss(dark[0]) },
    right: { light: toCss(light[1]), dark: toCss(dark[1]) },
  };
}
