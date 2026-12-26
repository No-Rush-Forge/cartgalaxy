export const COUNTRY_PHONE_CODES = [
  { code: "IN", name: "India", dialCode: "+91", groups: [5, 5], maxDigits: 10, placeholder: "00000 00000" },
  { code: "AE", name: "UAE", dialCode: "+971", groups: [2, 3, 4], maxDigits: 9, placeholder: "50 000 0000" },
  { code: "US", name: "USA / Canada", dialCode: "+1", groups: [3, 3, 4], maxDigits: 10, placeholder: "000 000 0000" },
  { code: "GB", name: "UK", dialCode: "+44", groups: [4, 6], maxDigits: 10, placeholder: "0000 000000" },
  { code: "SG", name: "Singapore", dialCode: "+65", groups: [4, 4], maxDigits: 8, placeholder: "0000 0000" },
  { code: "AU", name: "Australia", dialCode: "+61", groups: [3, 3, 3], maxDigits: 9, placeholder: "000 000 000" },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966", groups: [2, 3, 4], maxDigits: 9, placeholder: "50 000 0000" },
  { code: "QA", name: "Qatar", dialCode: "+974", groups: [4, 4], maxDigits: 8, placeholder: "0000 0000" },
  { code: "OM", name: "Oman", dialCode: "+968", groups: [4, 4], maxDigits: 8, placeholder: "0000 0000" },
  { code: "KW", name: "Kuwait", dialCode: "+965", groups: [4, 4], maxDigits: 8, placeholder: "0000 0000" },
  { code: "BH", name: "Bahrain", dialCode: "+973", groups: [4, 4], maxDigits: 8, placeholder: "0000 0000" },
  { code: "MY", name: "Malaysia", dialCode: "+60", groups: [2, 4, 4], maxDigits: 10, placeholder: "12 0000 0000" },
  { code: "LK", name: "Sri Lanka", dialCode: "+94", groups: [2, 3, 4], maxDigits: 9, placeholder: "71 000 0000" },
  { code: "NP", name: "Nepal", dialCode: "+977", groups: [3, 3, 4], maxDigits: 10, placeholder: "980 000 0000" },
  { code: "BD", name: "Bangladesh", dialCode: "+880", groups: [4, 6], maxDigits: 10, placeholder: "1700 000000" },
  { code: "DE", name: "Germany", dialCode: "+49", groups: [3, 4, 4], maxDigits: 11, placeholder: "151 0000 0000" },
  { code: "FR", name: "France", dialCode: "+33", groups: [1, 2, 2, 2, 2], maxDigits: 9, placeholder: "6 00 00 00 00" },
];

export const DEFAULT_COUNTRY_DIAL_CODE = "+91";

export function getCountryPhoneConfig(dialCode) {
  return (
    COUNTRY_PHONE_CODES.find((c) => c.dialCode === dialCode) ||
    COUNTRY_PHONE_CODES[0]
  );
}

export function formatLocalPhoneByCountry(rawInput, dialCode = DEFAULT_COUNTRY_DIAL_CODE) {
  const config = getCountryPhoneConfig(dialCode);
  const dialDigits = config.dialCode.replace(/\D/g, "");
  let digits = String(rawInput || "").replace(/\D/g, "");

  // If user pasted a full international number with the same dial code, strip the prefix
  if (
    digits.length > config.maxDigits &&
    digits.startsWith(dialDigits)
  ) {
    digits = digits.slice(dialDigits.length);
  }

  digits = digits.slice(0, config.maxDigits);
  if (!digits) return "";

  const parts = [];
  let cursor = 0;
  for (const size of config.groups) {
    if (cursor >= digits.length) break;
    parts.push(digits.slice(cursor, cursor + size));
    cursor += size;
  }
  if (cursor < digits.length) {
    parts.push(digits.slice(cursor));
  }

  return parts.join(" ");
}

export function parsePhoneWithCountryCode(fullValue) {
  const raw = String(fullValue || "").trim();
  if (!raw) {
    return { dialCode: DEFAULT_COUNTRY_DIAL_CODE, localFormatted: "" };
  }

  // Sort longest dialCode first so +971 matches before +9, etc.
  const sortedByLength = [...COUNTRY_PHONE_CODES].sort(
    (a, b) => b.dialCode.length - a.dialCode.length
  );

  const compact = raw.replace(/[\s()-]/g, "");
  for (const country of sortedByLength) {
    if (compact.startsWith(country.dialCode)) {
      const localRaw = compact.slice(country.dialCode.length);
      return {
        dialCode: country.dialCode,
        localFormatted: formatLocalPhoneByCountry(localRaw, country.dialCode),
      };
    }
  }

  return {
    dialCode: DEFAULT_COUNTRY_DIAL_CODE,
    localFormatted: formatLocalPhoneByCountry(raw, DEFAULT_COUNTRY_DIAL_CODE),
  };
}

export function combinePhoneWithCountryCode(dialCode, localInput) {
  const formattedLocal = formatLocalPhoneByCountry(localInput, dialCode);
  if (!formattedLocal) return "";
  return `${dialCode} ${formattedLocal}`;
}
