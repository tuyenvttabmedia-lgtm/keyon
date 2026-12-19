import type { DeliverableType, FulfillmentStrategy } from "@prisma/client";
import type { ReceiveKind } from "@/storefront/content/types";

/** Customer UI — never expose INSTANT/MANUAL enums */
export function receiveFromDeliverable(type: DeliverableType): {
  kind: ReceiveKind;
  label: string;
} {
  switch (type) {
    case "KEY":
      return { kind: "key", label: "Key" };
    case "ACCOUNT":
      return { kind: "account", label: "Tài khoản" };
    case "EXTERNAL_PORTAL":
    case "SUBSCRIPTION":
      return { kind: "activation", label: "Kích hoạt" };
    case "DIGITAL_FILE":
      return { kind: "activation", label: "Hồ sơ bàn giao" };
    default:
      return { kind: "key", label: "Key" };
  }
}

/**
 * Storefront receive label. Microsoft 365 retail keys are redeemed
 * on the customer's Microsoft account; the delivered secret stays a key.
 */
export function customerReceiveForProduct(
  type: DeliverableType,
  productName: string,
): { kind: ReceiveKind; label: string } {
  const base = receiveFromDeliverable(type);
  if (base.kind === "key" && /microsoft\s*365/i.test(productName)) {
    return { kind: "key", label: "Key · tài khoản Microsoft" };
  }
  return base;
}

export function receiveEmailLabel(kind: ReceiveKind): string {
  if (kind === "account") return "Email nhận tài khoản";
  if (kind === "activation") return "Email nhận kích hoạt";
  return "Email nhận license";
}

export function receiveHandoffTitle(kind: ReceiveKind): string {
  if (kind === "account") return "Nhận tài khoản rõ ràng";
  if (kind === "activation") return "Nhận kích hoạt rõ ràng";
  return "Nhận key rõ ràng";
}

export function deliveryPromiseLabel(strategy: FulfillmentStrategy): string {
  switch (strategy) {
    case "INSTANT":
      return "Giao ngay";
    case "SEMI_AUTOMATED":
    case "MANUAL":
      return "KEYON xử lý";
    case "MANAGED_SUBSCRIPTION":
      return "KEYON xử lý";
    default:
      return "KEYON xử lý";
  }
}
