// Sample data is for Vercel previews only. Vercel sets VERCEL_ENV itself, to
// "production" on the live site and "preview" on pull request deployments.
// Anything other than exactly "preview", a missing value included, means real
// data, so a misconfigured live site shows an error and never made-up scores.
export function isSampleDataEnabled(): boolean {
  return process.env.VERCEL_ENV === "preview";
}
