import type { SampleState } from "./games";

export interface SampleBowl {
  name: string;
  /** Counted from today. */
  day: number;
  /** Set on today's games, so there's one in every state whatever time it is. */
  todayGame?: { state: SampleState; hoursFromNow: number };
  /** Its teams come from games that are still to be played. */
  undecided?: boolean;
}

const CFP = "College Football Playoff";

// A college postseason in the middle of its run, oldest game first. Headlines
// are worded like ESPN's, which is how the playoff's rounds are told apart.
export const SAMPLE_BOWLS: SampleBowl[] = [
  { name: "Salute to Veterans Bowl", day: -11 },
  { name: "Frisco Football Classic", day: -11 },
  { name: "Gasparilla Bowl", day: -8 },
  { name: `${CFP} First Round Game`, day: -8 },
  { name: `${CFP} First Round Game`, day: -7 },
  { name: `${CFP} First Round Game`, day: -7 },
  { name: `${CFP} First Round Game`, day: -7 },
  { name: "FCS Championship - Semifinals", day: -7 },
  { name: "Myrtle Beach Bowl", day: -5 },
  { name: "Famous Idaho Potato Bowl", day: -5 },
  { name: "New Orleans Bowl", day: -3 },
  { name: "Armed Forces Bowl", day: -3 },
  { name: "Poinsettia Bowl", day: -3 },
  { name: "Hawaii Bowl", day: -2 },
  {
    name: "Pinstripe Bowl",
    day: 0,
    todayGame: { state: "final", hoursFromNow: -5 },
  },
  {
    name: "Fenway Bowl",
    day: 0,
    todayGame: { state: "live", hoursFromNow: -2 },
  },
  {
    name: "Duke's Mayo Bowl",
    day: 0,
    todayGame: { state: "live", hoursFromNow: -1.5 },
  },
  {
    name: "68 Ventures Bowl",
    day: 0,
    todayGame: { state: "upcoming", hoursFromNow: 1 },
  },
  { name: "Military Bowl", day: 2 },
  { name: "Holiday Bowl", day: 2 },
  { name: "Birmingham Bowl", day: 3 },
  { name: "Pop-Tarts Bowl", day: 3 },
  { name: "Alamo Bowl", day: 3 },
  { name: "Gator Bowl", day: 4 },
  { name: `${CFP} Quarterfinal at the Fiesta Bowl`, day: 4 },
  { name: "Sun Bowl", day: 5 },
  { name: "Las Vegas Bowl", day: 5 },
  { name: "Texas Bowl", day: 5 },
  { name: `${CFP} Quarterfinal at the Cotton Bowl Classic`, day: 6 },
  { name: `${CFP} Quarterfinal at the Peach Bowl`, day: 6 },
  { name: `${CFP} Quarterfinal at the Rose Bowl`, day: 6 },
  { name: "Citrus Bowl", day: 7 },
  { name: "Liberty Bowl", day: 7 },
  { name: "FCS Championship", day: 16 },
  { name: `${CFP} Semifinal at the Orange Bowl`, day: 19, undecided: true },
  { name: `${CFP} Semifinal at the Sugar Bowl`, day: 20, undecided: true },
  { name: `${CFP} National Championship`, day: 30, undecided: true },
];
