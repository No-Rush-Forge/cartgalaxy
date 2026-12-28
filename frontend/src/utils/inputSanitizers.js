export function sanitizeDigits(value, maxLength = 10) {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, maxLength);
}

export function sanitizeDecimal(value, maxIntDigits = 8, maxDecimals = 2) {
  const cleaned = String(value ?? "").replace(/[^0-9.]/g, "");
  const dotIndex = cleaned.indexOf(".");
  if (dotIndex === -1) {
    return cleaned.slice(0, maxIntDigits);
  }
  const intPart = cleaned.slice(0, dotIndex).slice(0, maxIntDigits);
  const decPart = cleaned
    .slice(dotIndex + 1)
    .replace(/\./g, "")
    .slice(0, maxDecimals);
  return `${intPart}.${decPart}`;
}

export function sanitizePhoneInput(value, maxLength = 20) {
  const str = String(value ?? "");
  const hasLeadingPlus = str.startsWith("+");
  const body = str.replace(/[^\d\s-]/g, "");
  return `${hasLeadingPlus ? "+" : ""}${body}`.slice(0, maxLength);
}
