/**
 * Compact mark for an order thumbnail when the product has no image.
 * KEYON cloud products must not fall back to the brand initials "KEY".
 */
export function orderThumbMark(brandName: string, productName: string): string {
  const brand = brandName.trim();
  const product = productName.trim();
  if (brand && !/^keyon$/i.test(brand)) return brand.slice(0, 3);

  const label = product.toLowerCase();
  if (label.includes("hosting")) return "WEB";
  if (label.includes("dedicated")) return "DS";
  if (/\bvps\b/.test(label) || label.includes("máy chủ")) return "VPS";

  const words = product.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
  }
  const mark = product.slice(0, 3).toUpperCase();
  return mark && mark !== "KEY" ? mark : "SP";
}
