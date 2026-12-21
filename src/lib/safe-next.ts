/**
 * Limits post-login redirects to same-site paths so a crafted `next` query
 * parameter cannot send a user to another site (open redirect).
 *
 * Lives outside the client components because server pages need it too.
 */
export function safeNext(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  // Backslashes are treated as slashes by some browsers.
  if (value.includes("\\")) return fallback;
  return value;
}
