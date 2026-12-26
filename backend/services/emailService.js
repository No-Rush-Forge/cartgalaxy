const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

function isDevEnvironment() {
  if (process.env.EMAIL_SERVICE_ENV) {
    return process.env.EMAIL_SERVICE_ENV === "development";
  }
  return process.env.NODE_ENV !== "production";
}

async function sendViaBrevo({ to, subject, htmlContent, textContent }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || "CartGalaxy";

  if (!apiKey || !senderEmail) {
    throw new Error("Brevo email service is not configured.");
  }

  const finalSubject = isDevEnvironment() ? `[DEV] ${subject}` : subject;

  const response = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject: finalSubject,
      htmlContent,
      textContent,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || `Brevo API error (${response.status}).`
    );
  }

  return result;
}

function validateEmailAndEnv() {
  const url = process.env.EMAIL_SERVICE_URL;
  const secret = process.env.EMAIL_SERVICE_SECRET;
  const env = process.env.EMAIL_SERVICE_ENV;
  return { url, secret, env };
}

function isAppsScriptConfigured() {
  const { url, secret, env } = validateEmailAndEnv();
  return Boolean(url && secret && ["development", "production"].includes(env));
}

async function sendOtpViaAppsScript(cleanEmail, otpString) {
  const { url, secret, env } = validateEmailAndEnv();
  if (!url || !secret || !env) {
    throw new Error("Email service environment variables are missing.");
  }
  if (!["development", "production"].includes(env)) {
    throw new Error("Invalid email service environment.");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      environment: env,
      secret,
      to: cleanEmail,
      otp: otpString,
    }),
    signal: AbortSignal.timeout(20000),
  });

  const result = await response.json();
  if (!response.ok || result.success !== true) {
    throw new Error(
      result.message || "Google Apps Script email delivery failed."
    );
  }
}

async function sendResetLinkViaAppsScript(cleanEmail, resetUrl) {
  const { url, secret, env } = validateEmailAndEnv();
  if (!url || !secret || !env) {
    throw new Error("Email service environment variables are missing.");
  }
  if (!["development", "production"].includes(env)) {
    throw new Error("Invalid email service environment.");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      environment: env,
      secret,
      to: cleanEmail,
      resetUrl,
    }),
    signal: AbortSignal.timeout(20000),
  });

  const result = await response.json();
  if (!response.ok || result.success !== true) {
    throw new Error(
      result.message || "Google Apps Script reset link delivery failed."
    );
  }
}

async function deliverEmailWithFallback({
  to,
  subject,
  htmlContent,
  textContent,
  fallbackFn,
  label,
  successMessage,
  failureMessage,
}) {
  // 1. Try Brevo (with 1 automatic retry)
  if (process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await sendViaBrevo({ to, subject, htmlContent, textContent });
        return {
          success: true,
          provider: "brevo",
          message: successMessage,
        };
      } catch (brevoError) {
        console.error(
          `Brevo ${label} attempt ${attempt} failed:`,
          brevoError.message
        );
      }
    }
  }

  // 2. Fallback to Google Apps Script
  if (isAppsScriptConfigured()) {
    try {
      await fallbackFn();
      return {
        success: true,
        provider: "apps-script",
        message: successMessage,
      };
    } catch (fallbackError) {
      console.error(
        `Fallback Apps Script ${label} failed:`,
        fallbackError.message
      );
    }
  }

  throw new Error(failureMessage);
}

const OTP_EMAIL_TEMPLATES = {
  merchant: {
    subjectPrefix: "Your CartGalaxy Store Owner Verification Code",
    eyebrow: "CartGalaxy Verification",
    heading: "Verify your email address",
    description:
      "Use the 6-digit code below to complete your Store Owner registration on CartGalaxy:",
    ignoreNote: "If you didn&apos;t request this, you can safely ignore this email.",
    textPrefix: "Your CartGalaxy Store Owner verification code is",
    textSuffix: "If you did not request this, you can safely ignore this email.",
  },
  customer: {
    subjectPrefix: "Your CartGalaxy Customer Verification Code",
    eyebrow: "CartGalaxy Verification",
    heading: "Verify your email address",
    description:
      "Use the 6-digit code below to complete your Customer registration on CartGalaxy:",
    ignoreNote: "If you didn&apos;t request this, you can safely ignore this email.",
    textPrefix: "Your CartGalaxy Customer verification code is",
    textSuffix: "If you did not request this, you can safely ignore this email.",
  },
  password_change: {
    subjectPrefix: "Your CartGalaxy Password Change Code",
    eyebrow: "CartGalaxy Security",
    heading: "Confirm your password change",
    description:
      "Use the 6-digit code below to confirm changing your CartGalaxy account password:",
    ignoreNote:
      "If you didn&apos;t request a password change, please ignore this email and secure your account.",
    textPrefix: "Your CartGalaxy password change verification code is",
    textSuffix:
      "If you did not request a password change, please ignore this email.",
  },
  password_reset: {
    subjectPrefix: "Your CartGalaxy Password Reset Code",
    eyebrow: "CartGalaxy Security",
    heading: "Reset your password",
    description:
      "Use the 6-digit code below to reset your CartGalaxy password:",
    ignoreNote:
      "If you didn&apos;t request a password reset, you can safely ignore this email.",
    textPrefix: "Your CartGalaxy password reset code is",
    textSuffix:
      "If you did not request a password reset, you can safely ignore this email.",
  },
  default: {
    subjectPrefix: "Your CartGalaxy Verification Code",
    eyebrow: "CartGalaxy Verification",
    heading: "Verify your request",
    description:
      "Use the 6-digit code below to complete your verification on CartGalaxy:",
    ignoreNote: "If you didn&apos;t request this, you can safely ignore this email.",
    textPrefix: "Your CartGalaxy verification code is",
    textSuffix: "If you did not request this, you can safely ignore this email.",
  },
};

function buildOtpEmailContent(templateKey, otpString) {
  const tpl = OTP_EMAIL_TEMPLATES[templateKey] || OTP_EMAIL_TEMPLATES.default;
  const subject = `${tpl.subjectPrefix}: ${otpString}`;
  const textContent = `${tpl.textPrefix} ${otpString}. This code expires in 10 minutes. ${tpl.textSuffix}`;
  const htmlContent = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:16px;background:#ffffff;color:#16211d;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;">${tpl.eyebrow}</p>
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;">${tpl.heading}</h2>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3a4a44;">
        ${tpl.description}
      </p>
      <div style="margin:0 0 20px;padding:16px;border-radius:12px;background:#f6f1e4;text-align:center;">
        <code style="display:inline-block;padding:8px 16px;border-radius:10px;background:#ffffff;border:1px solid #e5e7eb;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#16211d;user-select:all;-webkit-user-select:all;-moz-user-select:all;cursor:pointer;">${otpString}</code>
        <p style="margin:10px 0 0;font-size:11px;color:#6b7280;">
          Click or tap the code above to select all digits and copy
        </p>
      </div>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
        This code expires in <strong>10 minutes</strong>. ${tpl.ignoreNote}
      </p>
    </div>
  `;
  return { subject, textContent, htmlContent };
}

/**
 * Sends a 6-digit verification OTP with content tailored to the OTP purpose.
 * Primary: Brevo REST API (with 1 automatic retry on transient failure).
 * Fallback: Google Apps Script email service.
 */
export const sendRegistrationOtp = async (
  recipientEmail,
  otp,
  { accountType = "account" } = {}
) => {
  const cleanEmail = String(recipientEmail || "").trim().toLowerCase();
  const otpString = String(otp || "");

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Invalid recipient email address.");
  }

  if (!/^\d{6}$/.test(otpString)) {
    throw new Error("Invalid OTP format.");
  }

  const { subject, textContent, htmlContent } = buildOtpEmailContent(
    accountType,
    otpString
  );

  return deliverEmailWithFallback({
    to: cleanEmail,
    subject,
    htmlContent,
    textContent,
    fallbackFn: () => sendOtpViaAppsScript(cleanEmail, otpString),
    label: `${accountType} OTP`,
    successMessage: "Verification OTP sent successfully.",
    failureMessage:
      "Unable to send verification OTP right now. Please try again in a moment.",
  });
};

export const sendPasswordResetOtp = async (recipientEmail, otp) => {
  const cleanEmail = String(recipientEmail || "").trim().toLowerCase();
  const otpString = String(otp || "");

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Invalid recipient email address.");
  }

  if (!/^\d{6}$/.test(otpString)) {
    throw new Error("Invalid OTP format.");
  }

  const { subject, textContent, htmlContent } = buildOtpEmailContent(
    "password_reset",
    otpString
  );

  return deliverEmailWithFallback({
    to: cleanEmail,
    subject,
    htmlContent,
    textContent,
    fallbackFn: () => sendOtpViaAppsScript(cleanEmail, otpString),
    label: "password reset OTP",
    successMessage: "Password reset OTP email sent successfully.",
    failureMessage: "Unable to send password reset email.",
  });
};

export const sendPasswordResetLink = async (recipientEmail, resetUrl) => {
  const cleanEmail = String(recipientEmail || "").trim().toLowerCase();

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Invalid recipient email address.");
  }

  const parsedUrl = new URL(resetUrl);
  if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost") {
    throw new Error("Invalid password reset URL.");
  }

  const subject = "Reset Your CartGalaxy Password";
  const textContent = `We received a request to reset your CartGalaxy password. Open the link below to set a new password:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
  const htmlContent = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:16px;background:#ffffff;color:#16211d;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;">CartGalaxy Security</p>
      <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;">Reset your password</h2>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3a4a44;">
        Click the button below to reset your CartGalaxy Store Owner password:
      </p>
      <div style="margin:0 0 20px;text-align:center;">
        <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#0f766e;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">
          Reset Password
        </a>
      </div>
      <p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#6b7280;">
        Or copy and paste this link into your browser:<br />
        <a href="${resetUrl}" style="color:#0f766e;word-break:break-all;">${resetUrl}</a>
      </p>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
        If you didn&apos;t request this, you can safely ignore this email.
      </p>
    </div>
  `;

  return deliverEmailWithFallback({
    to: cleanEmail,
    subject,
    htmlContent,
    textContent,
    fallbackFn: () => sendResetLinkViaAppsScript(cleanEmail, resetUrl),
    label: "password reset link",
    successMessage: "Password reset email sent successfully.",
    failureMessage: "Unable to send password reset email.",
  });
};
