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
  if (value.includes("\\") || /[\r\n\t]/.test(value)) return fallback;
  return value;
}

export function loginDestination(home: string, next?: string): string {
  const target = safeNext(next, home);
  const path = new URL(target, "https://qetaro.local").pathname.replace(/\/+$/, "");
  // Returning to an auth form creates a redirect loop. Keep deep links
  // within the signed-in account's workspace, including their query string.
  if (["/login", "/register", "/admin/login"].includes(path)) return home;
  const within = (root: string) => path === root || path.startsWith(root + "/");
  if (home === "/dashboard" || home === "/admin") return within(home) ? target : home;
  if (within("/dashboard") || within("/admin") || within("/api")) return home;
  return target;
}
