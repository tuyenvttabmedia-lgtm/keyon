export const CUSTOMER_NOTE_MAX = 2000;

/** Normalize a staff-entered customer note. Empty input becomes null. */
export function normalizeCustomerNote(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw !== "string") {
    throw new Error("Lưu ý cho khách không hợp lệ");
  }
  const text = raw
    .replace(/\r\n/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text) return null;
  if (text.length > CUSTOMER_NOTE_MAX) {
    throw new Error(`Lưu ý cho khách tối đa ${CUSTOMER_NOTE_MAX} ký tự`);
  }
  return text;
}

function compactSecret(value: string): string {
  return value.replace(/[\s-]/g, "").toLowerCase();
}

/** True when a KEY note repeats the deliverable itself. */
export function customerNoteContainsKey(note: string, plainPayload: string): boolean {
  const secret = compactSecret(plainPayload);
  if (secret.length < 8) return false;
  return compactSecret(note).includes(secret);
}

export function customerNoteContainsPassword(note: string, password: string): boolean {
  const secret = password.trim();
  if (secret.length < 6) return false;
  return note.includes(secret);
}
