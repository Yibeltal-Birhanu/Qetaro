import "server-only";

import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, notFound, validationError } from "@/lib/errors";

export interface ServiceRow {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: string | null;
  currency: string;
  active: boolean;
  providerCount: number;
}

/** Services as returned by the business catalogue, including usage counts. */
export interface CatalogueServiceRow extends ServiceRow {
  appointmentCount: number;
}

export interface ProviderRow {
  id: string;
  displayName: string;
  title: string | null;
  specialty: string | null;
  bio: string | null;
  active: boolean;
}

export interface PublicProvider extends ProviderRow {
  serviceIds: string[];
}

export async function listBranchServices(branchId: string): Promise<ServiceRow[]> {
  const services = await db.service.findMany({
    where: { branchId, active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { employeeServices: true } } },
  });

  return services.map((service) => ({
    id: service.id,
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    price: service.price === null ? null : service.price.toString(),
    currency: service.currency,
    active: service.active,
    providerCount: service._count.employeeServices,
  }));
}

export async function listEligibleProviders(
  branchId: string,
  serviceId?: string,
): Promise<PublicProvider[]> {
  const providers = await db.employee.findMany({
    where: {
      branchId,
      active: true,
      ...(serviceId ? { services: { some: { serviceId } } } : {}),
    },
    orderBy: { displayName: "asc" },
    include: { services: { select: { serviceId: true } } },
  });

  return providers.map((provider) => ({
    id: provider.id,
    displayName: provider.displayName,
    title: provider.title,
    specialty: provider.specialty,
    bio: provider.bio,
    active: provider.active,
    serviceIds: provider.services.map((s) => s.serviceId),
  }));
}

export const serviceInputSchema = z.object({
  name: z.string().trim().min(2, "Name the service.").max(120),
  description: z.string().trim().max(600).optional().or(z.literal("")),
  durationMinutes: z.coerce.number().int().min(5).max(480),
  price: z.coerce.number().min(0).max(1_000_000).nullable().optional(),
  active: z.boolean().optional(),
  providerIds: z.array(z.string().uuid()).max(50).optional(),
});

export type ServiceInput = z.infer<typeof serviceInputSchema>;

async function listBusinessServices(businessId: string) {
  const branches = await db.branch.findMany({
    where: { businessId, isActive: true },
    select: { id: true, name: true },
    orderBy: { createdAt: "asc" },
  });
  return branches;
}

export async function getServiceCatalogue(businessId: string) {
  const branches = await listBusinessServices(businessId);
  const branchIds = branches.map((b) => b.id);
  if (branchIds.length === 0) return { branches, services: [] as CatalogueServiceRow[] };

  const services = await db.service.findMany({
    where: { branchId: { in: branchIds } },
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { employeeServices: true, appointments: true } } },
  });

  return {
    branches,
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      description: service.description,
      durationMinutes: service.durationMinutes,
      price: service.price === null ? null : service.price.toString(),
      currency: service.currency,
      active: service.active,
      providerCount: service._count.employeeServices,
      appointmentCount: service._count.appointments,
    })),
  };
}

async function assertBranchOfBusiness(branchId: string, businessId: string): Promise<void> {
  const branch = await db.branch.findFirst({ where: { id: branchId, businessId }, select: { id: true } });
  if (!branch) throw notFound("Branch not found.");
}

async function syncEligibility(serviceId: string, employeeIds: string[], branchId: string): Promise<void> {
  if (employeeIds.length === 0) return;
  const employees = await db.employee.findMany({
    where: { id: { in: employeeIds }, branchId, active: true },
    select: { id: true },
  });
  if (employees.length !== employeeIds.length) {
    throw validationError("One of the selected providers does not work at this branch.");
  }
  await db.$transaction([
    db.employeeService.deleteMany({ where: { serviceId } }),
    db.employeeService.createMany({
      data: employees.map((employee) => ({ employeeId: employee.id, serviceId })),
    }),
  ]);
}

export async function createService(
  businessId: string,
  branchId: string,
  input: ServiceInput,
): Promise<{ id: string }> {
  await assertBranchOfBusiness(branchId, businessId);

  const duplicate = await db.service.findFirst({
    where: { branchId, name: { equals: input.name, mode: "insensitive" } },
    select: { id: true },
  });
  if (duplicate) throw conflict("A service with that name already exists at this branch.");

  const service = await db.service.create({
    data: {
      branchId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      durationMinutes: input.durationMinutes,
      price: input.price === null || input.price === undefined ? null : input.price,
      active: input.active ?? true,
    },
    select: { id: true },
  });

  if (input.providerIds && input.providerIds.length > 0) {
    await syncEligibility(service.id, input.providerIds, branchId);
  }

  return service;
}

export async function updateService(
  businessId: string,
  serviceId: string,
  input: Partial<ServiceInput>,
): Promise<{ id: string }> {
  const service = await db.service.findFirst({
    where: { id: serviceId, branch: { businessId } },
    select: { id: true, branchId: true },
  });
  if (!service) throw notFound("Service not found.");

  await db.service.update({
    where: { id: service.id },
    data: {
      ...(input.name === undefined ? {} : { name: input.name.trim() }),
      ...(input.description === undefined
        ? {}
        : { description: input.description?.trim() || null }),
      ...(input.durationMinutes === undefined
        ? {}
        : { durationMinutes: input.durationMinutes }),
      ...(input.price === undefined
        ? {}
        : { price: input.price === null ? null : input.price }),
      ...(input.active === undefined ? {} : { active: input.active }),
    },
  });

  if (input.providerIds) {
    await syncEligibility(service.id, input.providerIds, service.branchId);
  }

  return { id: service.id };
}
