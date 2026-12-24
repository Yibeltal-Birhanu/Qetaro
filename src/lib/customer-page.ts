import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { defaultHome } from "@/modules/identity/auth.service";

// Guests can browse. Signed-in staff and admins belong in their workspace.
export async function customerPageUser() {
  const user = await getSessionUser();
  if (user) {
    const home = await defaultHome(user.id, user.isPlatformAdmin);
    if (home !== "/appointments") redirect(home);
  }
  return user;
}
