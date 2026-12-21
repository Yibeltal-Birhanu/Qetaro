import "server-only";

import { getSessionUser, type SessionUser } from "@/lib/session";
import { unauthenticated } from "@/lib/errors";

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
