import "server-only";

import { getSessionUser, type SessionUser } from "@/lib/session";
import { listMemberships } from "@/modules/identity/access";
import { forbidden, unauthenticated } from "@/lib/errors";

export interface Actor {
  userId: string;
  isPlatformAdmin: boolean;
}

export async function getActor(): Promise<Actor | null> {
  const user = await getSessionUser();
  if (!user) return null;
  return { userId: user.id, isPlatformAdmin: user.isPlatformAdmin };
}

export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw unauthenticated();
  return actor;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw unauthenticated();
  return user;
}

export async function requireCustomer(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.isPlatformAdmin || (await listMemberships(user.id)).length) {
    throw forbidden("Use a customer account to continue.");
  }
  return user;
}

export function requireBookingUser(request: Request) {
  return request.headers.get("x-qetaro-client") === "customer-app"
    ? requireCustomer()
    : requireUser();
}
