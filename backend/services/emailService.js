const EMAIL_SERVICE_URL = process.env.EMAIL_SERVICE_URL;
const EMAIL_SERVICE_SECRET = process.env.EMAIL_SERVICE_SECRET;
const EMAIL_SERVICE_ENV = process.env.EMAIL_SERVICE_ENV;

export const sendPasswordResetOtp = async (recipientEmail, otp) => {
  try {
    if (!EMAIL_SERVICE_URL || !EMAIL_SERVICE_SECRET || !EMAIL_SERVICE_ENV) {
      throw new Error("Email service environment variables are missing.");
    }

    if (!["development", "production"].includes(EMAIL_SERVICE_ENV)) {
      throw new Error("Invalid email service environment.");
    }

    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      throw new Error("Invalid recipient email address.");
    }

    if (!/^\d{6}$/.test(String(otp))) {
      throw new Error("Invalid OTP format.");
    }

    const response = await fetch(EMAIL_SERVICE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        environment: EMAIL_SERVICE_ENV,
        secret: EMAIL_SERVICE_SECRET,
        to: recipientEmail.trim().toLowerCase(),
        otp: String(otp),
      }),
      signal: AbortSignal.timeout(20000),
    });

    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message || "Google Apps Script email delivery failed.",
      );
    }

    return {
      success: true,
      message: "Password reset OTP email sent successfully.",
    };
  } catch (error) {
    console.error("CartGalaxy email service error:", error.message);
    throw new Error("Unable to send password reset email.");
  }
};

export const sendPasswordResetLink = async (recipientEmail, resetUrl) => {
  try {
    if (!EMAIL_SERVICE_URL || !EMAIL_SERVICE_SECRET || !EMAIL_SERVICE_ENV) {
      throw new Error("Email service environment variables are missing.");
    }

    if (!["development", "production"].includes(EMAIL_SERVICE_ENV)) {
      throw new Error("Invalid email service environment.");
    }

    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      throw new Error("Invalid recipient email address.");
    }

    const parsedUrl = new URL(resetUrl);

    if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost") {
      throw new Error("Invalid password reset URL.");
    }

    const response = await fetch(EMAIL_SERVICE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        environment: EMAIL_SERVICE_ENV,
        secret: EMAIL_SERVICE_SECRET,
        to: recipientEmail.trim().toLowerCase(),
        resetUrl,
      }),
      signal: AbortSignal.timeout(20000),
    });

    const result = await response.json();
    console.log("Password Reset Email Service Response:", {
  status: response.status,
  ok: response.ok,
  result,
});

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message || "Password reset email delivery failed.",
      );
    }

    return {
      success: true,
      message: "Password reset email sent successfully.",
    };
    // } catch (error) {
    //   console.error("CartGalaxy reset email error:", error.message);
    //   throw new Error("Unable to send password reset email.");
    // }
  } catch (error) {
    console.error("Password Reset Email Service Error:", {
      message: error.message,
      responseStatus: error.response?.status,
      responseData: error.response?.data,
    });

    throw error;
  }
};
