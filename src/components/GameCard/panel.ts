// Everything below the score of an open game sits on soft panels, most with thin
// lines between their rows. The sections that open and close share one panel, so
// what's inside them has no panel of its own. teamColors.ts picks colors that stand out from
// this background, so change both together.
export const PANEL_BACKGROUND = "bg-white dark:bg-neutral-800";
export const PANEL = `overflow-hidden rounded-xl ${PANEL_BACKGROUND}`;
export const PANEL_ROWS = "divide-y divide-neutral-200 dark:divide-neutral-700";
export const MUTED_TEXT = "text-neutral-600 dark:text-neutral-400";
