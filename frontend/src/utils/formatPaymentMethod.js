/**
 * Formats a stored payment method key (e.g. "upi", "cod", "bankTransfer")
 * into a human-readable label with proper capitalization.
 */
export function formatPaymentMethod(value, fallback = "—") {
  if (!value) return fallback;

  const raw = String(value).trim();
  if (!raw) return fallback;

  const normalized = raw.toLowerCase().replace(/[\s_-]+/g, "");
  if (normalized === "upi") return "UPI";
  if (normalized === "cod") return "COD";
  if (normalized === "cash") return "Cash";
  if (normalized === "banktransfer") return "Bank Transfer";

  return raw
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
