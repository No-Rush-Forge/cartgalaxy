export const normalizeWhatsAppNumber = (phone) => {
  if (!phone) return "";

  // Keep only digits.
  const digits = phone.replace(/\D/g, "");

  // Basic international number validation.
  if (digits.length < 8 || digits.length > 15) {
    return "";
  }

  return digits;
};

export const createWhatsAppLink = (phone, message) => {
  const number = normalizeWhatsAppNumber(phone);

  if (!number) return null;

  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
};