/**
 * Quote URL / payload variant context.
 * Client IDs are never trusted: callers must validate against catalog rows.
 */

export type QuoteCatalogVariant = {
  id: string;
  name: string;
  sku: string;
  active: boolean;
};

export type QuoteCatalogProduct = {
  slug: string;
  name: string;
  variants: QuoteCatalogVariant[];
};

export type QuoteInterestInput = {
  slug?: string;
  name: string;
  variantId?: string;
  variantName?: string;
  variantSku?: string;
};

export type QuoteInterestStored = {
  slug?: string;
  name: string;
  variantId?: string;
  variantName?: string;
  variantSku?: string;
};

export type QuoteUrlBindStatus =
  | "legacy"
  | "product_only"
  | "bound"
  | "missing_product"
  | "invalid_variant"
  | "variant_mismatch";

export type QuoteUrlBindResult = {
  status: QuoteUrlBindStatus;
  product: { slug: string; name: string } | null;
  variant: { id: string; name: string; sku: string } | null;
};

function clean(raw: string | undefined | null): string {
  return (raw ?? "").trim();
}

export function bindQuoteSearchParams(input: {
  productSlug?: string | null;
  variantId?: string | null;
  catalog: QuoteCatalogProduct[];
}): QuoteUrlBindResult {
  const productSlug = clean(input.productSlug);
  const variantId = clean(input.variantId);

  if (!productSlug && !variantId) {
    return { status: "legacy", product: null, variant: null };
  }

  if (!productSlug) {
    return { status: "missing_product", product: null, variant: null };
  }

  const product = input.catalog.find((p) => p.slug === productSlug) ?? null;
  if (!product) {
    return { status: "missing_product", product: null, variant: null };
  }

  const boundProduct = { slug: product.slug, name: product.name };
  if (!variantId) {
    return { status: "product_only", product: boundProduct, variant: null };
  }

  const own = product.variants.find((v) => v.id === variantId && v.active);
  if (own) {
    return {
      status: "bound",
      product: boundProduct,
      variant: { id: own.id, name: own.name, sku: own.sku },
    };
  }

  const foreign = input.catalog.some((p) =>
    p.slug !== product.slug && p.variants.some((v) => v.id === variantId),
  );
  return {
    status: foreign ? "variant_mismatch" : "invalid_variant",
    product: boundProduct,
    variant: null,
  };
}

export function validateQuoteInterests(
  items: QuoteInterestInput[],
  catalog: QuoteCatalogProduct[],
):
  | { ok: true; items: QuoteInterestStored[] }
  | { ok: false; error: string } {
  const stored: QuoteInterestStored[] = [];

  for (const item of items) {
    const name = clean(item.name);
    const slug = clean(item.slug) || undefined;
    const variantId = clean(item.variantId) || undefined;
    if (!name) {
      return { ok: false, error: "Sản phẩm quan tâm chưa hợp lệ." };
    }

    if (!variantId) {
      stored.push({ slug, name });
      continue;
    }

    if (!slug) {
      return { ok: false, error: "Gói đã chọn cần gắn với sản phẩm." };
    }

    const product = catalog.find((p) => p.slug === slug);
    if (!product) {
      return { ok: false, error: "Sản phẩm đã chọn không còn khả dụng." };
    }

    const variant = product.variants.find((v) => v.id === variantId && v.active);
    if (!variant) {
      const foreign = catalog.some(
        (p) => p.slug !== slug && p.variants.some((v) => v.id === variantId),
      );
      return {
        ok: false,
        error: foreign
          ? "Gói đã chọn không thuộc sản phẩm này."
          : "Gói đã chọn không hợp lệ.",
      };
    }

    stored.push({
      slug: product.slug,
      name: product.name,
      variantId: variant.id,
      variantName: variant.name,
      variantSku: variant.sku,
    });
  }

  return { ok: true, items: stored };
}

export function quoteInterestLabel(item: {
  name: string;
  variantName?: string;
}): string {
  const variant = clean(item.variantName);
  return variant ? `${item.name} — ${variant}` : item.name;
}
