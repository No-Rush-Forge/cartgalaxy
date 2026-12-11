
import "dotenv/config";

import { sendPasswordResetOtp } from "./services/emailService.js";

const testEmail = async () => {
  try {
    const result = await sendPasswordResetOtp(
      "nrf.cartgalaxy@gmail.com",
      "789456"
    );

    console.log("Email test result:", result);
  } catch (error) {
    console.error("Email test failed:", error.message);
    process.exitCode = 1;
  }
};

testEmail();
