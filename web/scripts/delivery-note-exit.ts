import {
  customerNoteContainsKey,
  customerNoteContainsPassword,
  normalizeCustomerNote,
} from "../src/lib/customer-delivery-note";
import { emailDeliveryReady } from "../src/server/mail/templates";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const note = normalizeCustomerNote("  Kích hoạt trên đúng máy đã cài Windows.  ");
assert(note === "Kích hoạt trên đúng máy đã cài Windows.", "note trim");
assert(normalizeCustomerNote("   ") === null, "blank note");

let tooLong = false;
try {
  normalizeCustomerNote("a".repeat(2001));
} catch {
  tooLong = true;
}
assert(tooLong, "note length");

const sampleKey = "AAAAA-BBBBB-CCCCC-DDDDD-EEEEE";
assert(customerNoteContainsKey(`Dùng key ${sampleKey}`, sampleKey), "note must reject the key");
assert(!customerNoteContainsKey("Giữ key để cài lại Windows.", sampleKey), "ordinary note stays allowed");
assert(customerNoteContainsPassword("Mật khẩu là secret-pass", "secret-pass"), "vps note must reject password");

const mail = emailDeliveryReady({
  orderCode: "KO000044",
  orderId: "order_test",
  productTitle: "Windows 11 Home OEM",
  accountUrl: "https://keyon.vn",
  customerNote: note,
});
assert(mail.text.includes("Lưu ý khi sử dụng"), "email text includes note label");
assert(mail.text.includes(note!), "email text includes note");
assert(mail.text.includes("/account/orders/order_test"), "email links the order");
assert(!mail.text.includes(sampleKey), "email text must not include a key");
assert(mail.html.includes("Lưu ý khi sử dụng"), "email html includes note");
assert(!mail.html.includes(sampleKey), "email html must not include a key");
assert(mail.html.includes("không chứa mã kích hoạt"), "email says the key stays in the account");

const escaped = emailDeliveryReady({
  orderCode: "KO000044",
  productTitle: "Windows 11 Home OEM",
  customerNote: `<script>alert(1)</script>`,
});
assert(!escaped.html.includes("<script>alert(1)</script>"), "note html is escaped");

console.log("delivery-note-exit: PASS");
