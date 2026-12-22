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

export function loginDestination(home: string, next?: string): string {
  const target = safeNext(next, home);
  if (home !== "/dashboard") return target;

  // Keep staff deep links, including the selected calendar date.
  const path = new URL(target, "https://qetaro.local").pathname;
  return path === home || path.startsWith("/dashboard/") ? target : home;
}
