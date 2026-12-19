// Local fake used only with the stub login (AUTH_MODE=stub), for demos and tests.
// With real login and no Part 2 function connected, nobody's phone is shared.
export function getContactPhone(_userId: string): string | null {
  return process.env.AUTH_MODE === "stub" ? "+15550000000" : null;
}
