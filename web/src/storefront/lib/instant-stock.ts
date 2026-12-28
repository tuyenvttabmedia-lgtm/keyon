export const INSTANT_OUT_OF_STOCK_MESSAGE =
  "Sản phẩm đang hết hàng. Vui lòng liên hệ KEYON để được hỗ trợ.";

export function instantCheckoutBlocked(
  variant: {
    fulfillmentInstant?: boolean;
    fulfillmentStrategy?: string | null;
    instantAvailable?: number | null;
  },
  quantity = 1,
): boolean {
  const instant =
    variant.fulfillmentInstant === true ||
    (variant.fulfillmentStrategy || "").trim() === "INSTANT";
  if (!instant) return false;
  if (typeof variant.instantAvailable !== "number") return false;
  return variant.instantAvailable < quantity;
}
