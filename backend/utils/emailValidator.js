import dns from "node:dns/promises";

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// Common disposable / temporary email domains to block fake signups.
const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "burnermail.io",
  "dispostable.com",
  "emailondeck.com",
  "fakeinbox.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.net",
  "guerrillamail.org",
  "inboxkitten.com",
  "maildrop.cc",
  "mailinator.com",
  "mailnesia.com",
  "mintemail.com",
  "mohmal.com",
  "mytemp.email",
  "sharklasers.com",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempmail.com",
  "tempmail.net",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

const TYPO_SUGGESTIONS = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "hotmal.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
};

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error("DNS timeout"), { code: "ETIMEOUT" })), ms)
    ),
  ]);
}

/**
 * Validates an email address using:
 * 1. RFC-style syntax check
 * 2. Common domain typo detection
 * 3. Disposable domain blocklist
 * 4. DNS MX record verification (via Node.js built-in dns/promises)
 */
export async function validateEmailAddress(rawEmail) {
  const email = String(rawEmail || "").trim().toLowerCase();

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return {
      valid: false,
      email,
      message: "Please enter a valid email address.",
    };
  }

  const domain = email.split("@")[1];

  if (TYPO_SUGGESTIONS[domain]) {
    return {
      valid: false,
      email,
      message: `Did you mean @${TYPO_SUGGESTIONS[domain]}? Please check your email domain.`,
    };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      valid: false,
      email,
      message: "Temporary or disposable email addresses are not allowed.",
    };
  }

  try {
    const mxRecords = await withTimeout(dns.resolveMx(domain), 4000);

    if (!Array.isArray(mxRecords) || mxRecords.length === 0) {
      return {
        valid: false,
        email,
        message: "This email domain cannot receive emails. Please use a valid email address.",
      };
    }
  } catch (error) {
    if (error.code === "ENOTFOUND" || error.code === "ENODATA" || error.code === "ENOTIMP") {
      return {
        valid: false,
        email,
        message: "This email domain does not exist or cannot receive emails.",
      };
    }
    // On transient DNS/network timeouts (ETIMEOUT/EAI_AGAIN), allow OTP verification to proceed.
  }

  return {
    valid: true,
    email,
    message: "",
  };
}
