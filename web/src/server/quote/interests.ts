import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  validateQuoteInterests,
  type QuoteCatalogProduct,
  type QuoteInterestInput,
  type QuoteInterestStored,
} from "@/lib/quote-variant";

export async function loadQuoteCatalog(): Promise<QuoteCatalogProduct[]> {
  const rows = await prisma.product.findMany({
    where: { active: true },
    orderBy: [{ name: "asc" }],
    take: 200,
    select: {
      slug: true,
      name: true,
      variants: {
        where: { active: true },
        select: { id: true, name: true, sku: true, active: true },
        orderBy: { priceVnd: "asc" },
      },
    },
  });
  return rows;
}

export async function resolveQuoteInterests(
  items: QuoteInterestInput[],
): Promise<
  | { ok: true; items: QuoteInterestStored[] }
  | { ok: false; error: string }
> {
  const needsCatalog = items.some((item) => Boolean(item.variantId?.trim()));
  if (!needsCatalog) {
    return validateQuoteInterests(items, []);
  }

  const slugs = [
    ...new Set(items.map((item) => item.slug?.trim()).filter(Boolean)),
  ] as string[];
  const variantIds = [
    ...new Set(items.map((item) => item.variantId?.trim()).filter(Boolean)),
  ] as string[];

  const or: Prisma.ProductWhereInput[] = [];
  if (slugs.length) or.push({ slug: { in: slugs } });
  if (variantIds.length) or.push({ variants: { some: { id: { in: variantIds } } } });

  const rows = await prisma.product.findMany({
    where: {
      active: true,
      OR: or.length ? or : [{ id: "__none__" }],
    },
    select: {
      slug: true,
      name: true,
      variants: {
        select: { id: true, name: true, sku: true, active: true },
      },
    },
  });

  return validateQuoteInterests(items, rows);
}
