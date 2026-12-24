import "server-only";

import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, forbidden, unauthenticated, validationError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { normalizeEthiopianPhone } from "@/lib/phone";
import { createSessionForUser, destroyCurrentSession } from "@/lib/session";
import {
  isPrismaUniqueViolation,
  listMemberships,
} from "@/modules/identity/access";
import { recordAudit } from "@/modules/audit/service";

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "12345678",
  "123456789",
  "qwerty12",
  "qwerty123",
  "iloveyou",
  "admin123",
]);

export const registerInputSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(160),
  phone: z.string().trim().min(7).max(24),
  email: z.string().trim().email("Enter a valid email address.").max(254).optional().or(z.literal("")),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  phone: z.string().trim().min(7).max(24).optional(),
  email: z.string().trim().email().max(254).toLowerCase().optional(),
  password: z.string().min(1).max(200),
}).refine(({ phone, email }) => Boolean(phone) !== Boolean(email), {
  message: "Enter either your phone number or your email.",
});

export type LoginInput = z.infer<typeof loginInputSchema>;

export function assertPasswordPolicy(password: string): void {
  if (password.length < 8) throw validationError("Use a password of at least 8 characters.");
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw validationError("Include at least one letter and one number in your password.");
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    throw validationError("That password is too common. Choose another one.");
  }
}

export interface AuthResult {
  userId: string;
  fullName: string;
  phone: string;
  isPlatformAdmin: boolean;
  /** Where this user lands right after signing in. */
  home: string;
}

/**
 * Role-based landing page: platform admins open platform control, business
 * members open their dashboard, customers open their appointments.
 */
export async function defaultHome(
  userId: string,
  isPlatformAdmin: boolean,
): Promise<string> {
  if (isPlatformAdmin) return "/admin";
  const access = await listMemberships(userId);
  return access.length > 0 ? "/dashboard" : "/appointments";
}

export async function registerCustomer(input: RegisterInput): Promise<AuthResult> {
  const phone = normalizeEthiopianPhone(input.phone);
  if (!phone) {
    throw validationError("Enter a valid Ethiopian mobile number, for example 0912 345 678.");
  }

  assertPasswordPolicy(input.password);
  const passwordHash = await hashPassword(input.password);
  const email = input.email && input.email.length > 0 ? input.email.toLowerCase() : null;

  let user: { id: string; fullName: string; phone: string; isPlatformAdmin: boolean };
  try {
    user = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: input.fullName.trim(),
          phone,
          email,
          passwordHash,
        },
        select: { id: true, fullName: true, phone: true, isPlatformAdmin: true },
      });
      await recordAudit(tx, {
        actorId: created.id,
        action: "user.registered",
        entityType: "user",
        entityId: created.id,
        metadata: { channel: "web" },
      });
      return created;
    });
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw conflict("An account already exists for this phone number or email.");
    }
    throw error;
  }

  await createSessionForUser(user.id);

  return {
    userId: user.id,
    fullName: user.fullName,
    phone: user.phone,
    isPlatformAdmin: user.isPlatformAdmin,
    home: await defaultHome(user.id, user.isPlatformAdmin),
  };
}

export async function login(
  input: LoginInput,
  audience: "web" | "visits" | "customer" | "admin" = "web",
): Promise<AuthResult> {
  const phone = normalizeEthiopianPhone(input.phone ?? "");
  //401 for every credential failure so the response never reveals whether the
  // account exists.
  const invalid = unauthenticated("Check your phone number or email and password.");
  if (!phone && !input.email) throw invalid;

  const user = await db.user.findFirst({
    where: phone ? { phone } : { email: input.email },
    select: {
      id: true,
      fullName: true,
      phone: true,
      passwordHash: true,
      status: true,
      isPlatformAdmin: true,
    },
  });

  if (!user) throw invalid;
  const valid = await verifyPassword(user.passwordHash, input.password);
  if (!valid) throw invalid;
  if (user.status !== "ACTIVE") {
    throw conflict("This account is suspended. Contact support.");
  }

  const home = await defaultHome(user.id, user.isPlatformAdmin);
  if (audience === "visits") {
    const owner = (await listMemberships(user.id))[0];
    if (user.isPlatformAdmin || owner?.role !== "OWNER" || !owner.homeVisits) {
      throw forbidden("Use the owner account for your home visit profile.");
    }
  }
  if (audience === "customer" && home !== "/appointments") {
    throw forbidden("Use a customer account to sign in to the TeraHub app.");
  }
  if (audience === "admin" && !user.isPlatformAdmin) {
    throw forbidden("Platform administrator access is required.");
  }
  await createSessionForUser(user.id);

  return {
    userId: user.id,
    fullName: user.fullName,
    phone: user.phone,
    isPlatformAdmin: user.isPlatformAdmin,
    home,
  };
}

export async function logout(): Promise<void> {
  await destroyCurrentSession();
}
