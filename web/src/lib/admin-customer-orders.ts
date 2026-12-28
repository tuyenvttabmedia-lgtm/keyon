import type { Prisma } from "@prisma/client";

/**
 * Guest checkout stores the order email before the buyer has an account.
 * Admin customer views must include those orders, matching the storefront account.
 */
export function customerOwnedOrderWhere(user: {
  id: string;
  email: string;
}): Prisma.OrderWhereInput {
  return {
    OR: [
      { userId: user.id },
      {
        userId: null,
        email: { equals: user.email, mode: "insensitive" },
      },
    ],
  };
}

export function normalizeCustomerEmail(email: string): string {
  return email.trim().toLowerCase();
}
