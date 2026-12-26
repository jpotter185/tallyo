// Seeded randomness, so a sample game has the same score, plays and box score
// on every request. Nothing is stored between requests.

export type Random = {
  /** A number from 0 up to, not including, 1. */
  next: () => number;
  /** A whole number from min to max, both included. */
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
};

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }
  return value >>> 0;
}

export function seededRandom(seed: string): Random {
  let state = hash(seed);
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) =>
    min + Math.floor(next() * (max - min + 1));
  return { next, int, pick: (items) => items[int(0, items.length - 1)] };
}

const FIRST_NAMES =
  "Alex Marcus Devin Tyler Jordan Luis Owen Caleb Mateo Isaiah Ryan Trevor Nico Elliott Darius Hugo Wes Andre Cole Felix Jonah Reggie Sam Theo".split(
    " ",
  );
const LAST_NAMES =
  "Abbott Barrera Callahan Dawes Ellison Fontaine Grady Holloway Ibarra Jessup Kowalski Lindqvist Marchetti Nakamura Okafor Pemberton Quinn Rutledge Santiago Thackeray Underwood Vandenberg Whitlock Yarbrough Zielinski Ashworth Beckett Cordero Donnelly Eastman".split(
    " ",
  );

export interface SamplePlayer {
  playerId: string;
  playerName: string;
  playerShortName: string;
}

// Made-up players: the same number on the same team is always the same person,
// and no two players on a team share a last name (up to 30 players).
export function samplePlayer(teamId: number, number: number): SamplePlayer {
  const first = FIRST_NAMES[(teamId * 5 + number * 7) % FIRST_NAMES.length];
  const last = LAST_NAMES[(teamId * 11 + number) % LAST_NAMES.length];
  return {
    playerId: `${teamId}${String(number).padStart(3, "0")}`,
    playerName: `${first} ${last}`,
    playerShortName: `${first[0]}. ${last}`,
  };
}
