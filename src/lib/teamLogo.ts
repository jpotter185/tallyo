// ESPN keeps a version of each team logo for dark backgrounds in a "500-dark"
// folder beside the normal "500" one, with the same file name in both.
const LOGO_FOLDER = /(\/i\/teamlogos\/[^/]+)\/500\//;

// The dark background version of an ESPN logo, or null for an address that
// isn't laid out that way.
export const getDarkLogoUrl = (logo: string): string | null =>
  LOGO_FOLDER.test(logo) ? logo.replace(LOGO_FOLDER, "$1/500-dark/") : null;
