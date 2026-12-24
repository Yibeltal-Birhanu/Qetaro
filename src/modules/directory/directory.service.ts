import "server-only";

import { visiblePhoto, photoFields } from "./photos";
import { demoPayments } from "@/modules/billing/mode";
import { publicAccess } from "@/modules/billing/plans";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { formatMoney } from "@/lib/datetime";

export interface BusinessListItem {
  homeVisits: boolean;
  coverId: string | null;
  id: string;
  name: string;
  slug: string;
  category: "CLINIC" | "SALON" | "BARBERSHOP" | "SPA";
  description: string | null;
  area: string | null;
  address: string;
  serviceCount: number;
  providerCount: number;
  fromPrice: string | null;
}

export interface BusinessSearchParams {
  q?: string;
  category?: "CLINIC" | "SALON" | "BARBERSHOP" | "SPA";
  homeVisits?: boolean;
  limit?: number;
}

export async function searchBusinesses(params: BusinessSearchParams): Promise<BusinessListItem[]> {
  const limit = Math.min(Math.max(params.limit ?? 24, 1), 50);
  const q = params.q?.trim();

  const businesses = await db.business.findMany({
    where: {
      AND: [publicAccess()],
      homeVisits: params.homeVisits,
      ...(params.category ? { category: params.category } : {}),
      branches: { some: { isActive: true } },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { branches: { some: { isActive: true, employees: { some: { active: true, displayName: { contains: q, mode: "insensitive" } } } } } },
              { description: { contains: q, mode: "insensitive" } },
              { branches: { some: { isActive: true, area: { contains: q, mode: "insensitive" } } } },
              {
                branches: {
                  some: {
                    isActive: true,
                    services: {
                      some: { active: true, name: { contains: q, mode: "insensitive" } },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    },
    select: {
      id: true, name: true, slug: true, category: true, description: true, homeVisits: true,
      photos: { where: visiblePhoto, orderBy: { createdAt: "desc" }, select: { id: true, kind: true } },
      branches: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        take: 1,
        include: {
          services: {
            where: { active: true },
            select: { price: true, currency: true },
          },
          employees: { where: { active: true }, select: { id: true } },
        },
      },
    },
    orderBy: [{ verifiedAt: { sort: "desc", nulls: "last" } }, { name: "asc" }],
    take: limit,
  });

  return businesses.flatMap((business) => {
    const branch = business.branches[0];
    if (!branch) return [];
    const prices = branch.services
      .map((s) => (s.price === null ? null : Number(s.price)))
      .filter((v): v is number => v !== null && !Number.isNaN(v));
    const minPrice = prices.length > 0 ? Math.min(...prices) : null;

    return [
      {
        id: business.id,
        homeVisits: business.homeVisits,
        coverId: (business.photos.find(p => p.kind === (business.homeVisits ? "PORTRAIT" : "SHOP")) ?? business.photos[0])?.id ?? null,
        name: business.name,
        slug: business.slug,
        category: business.category,
        description: business.description,
        area: branch.area,
        address: branch.address,
        serviceCount: branch.services.length,
        providerCount: branch.employees.length,
        fromPrice:
          minPrice === null
            ? null
            : `from ${formatMoney(minPrice, branch.services[0]?.currency ?? "ETB")}`,
      },
    ];
  });
}

export interface BusinessProfile {
  homeVisits: boolean;
  gallery: { id: string; employeeId: string | null; kind: string; caption: string }[];
  demoPayments: boolean;
  id: string;
  name: string;
  slug: string;
  category: "CLINIC" | "SALON" | "BARBERSHOP" | "SPA";
  description: string | null;
  phone: string | null;
  branches: {
    id: string;
    name: string;
    address: string;
    area: string | null;
    timezone: string;
    hours: { weekday: number; openMinute: number; closeMinute: number; isClosed: boolean }[];
    services: {
      id: string;
      name: string;
      description: string | null;
      durationMinutes: number;
      price: string | null;
      currency: string;
      providerIds: string[];
    }[];
    providers: {
      photoId: string | null;
      id: string;
      displayName: string;
      title: string | null;
      specialty: string | null;
      bio: string | null;
    }[];
  }[];
}

export async function getBusinessProfile(slug: string): Promise<BusinessProfile> {
  const business = await db.business.findFirst({
    where: { slug, ...publicAccess() },
    select: {
      id: true, name: true, slug: true, category: true, description: true, homeVisits: true, phone: true,
      photos: { where: visiblePhoto, orderBy: { createdAt: "desc" }, select: photoFields },
      branches: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        include: {
          hours: { orderBy: { weekday: "asc" } },
          services: {
            where: { active: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            include: { employeeServices: { where: { employee: { active: true } }, select: { employeeId: true } } },
          },
          employees: {
            where: { active: true },
            orderBy: { displayName: "asc" },
            select: {
              id: true,
              displayName: true,
              title: true,
              specialty: true,
              bio: true,
            },
          },
        },
      },
    },
  });

  if (!business) throw notFound("That business could not be found.");

  return {
    homeVisits: business.homeVisits,
    gallery: business.photos.filter(p => p.kind !== "PORTRAIT"),
    demoPayments: demoPayments(),
    id: business.id,
    name: business.name,
    slug: business.slug,
    category: business.category,
    description: business.description,
    phone: business.homeVisits ? null : business.phone,
    branches: business.branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      address: branch.address,
      area: branch.area,
      timezone: branch.timezone,
      hours: branch.hours.map((h) => ({
        weekday: h.weekday,
        openMinute: h.openMinute,
        closeMinute: h.closeMinute,
        isClosed: h.isClosed,
      })),
      services: branch.services.map((service) => ({
        id: service.id,
        name: service.name,
        description: service.description,
        durationMinutes: service.durationMinutes,
        price: service.price === null ? null : service.price.toString(),
        currency: service.currency,
        providerIds: service.employeeServices.map((es) => es.employeeId),
      })),
      providers: branch.employees.map(person => ({ ...person,
        photoId: business.photos.find(p => p.kind === "PORTRAIT" && p.employeeId === person.id)?.id ?? null,
      })),
    })),
  };
}

export async function listVerifiedBusinessSlugs(): Promise<{ slug: string }[]> {
  return db.business.findMany({
    where: { ...publicAccess(), branches: { some: { isActive: true } } },
    select: { slug: true },
    orderBy: { name: "asc" },
  });
}
