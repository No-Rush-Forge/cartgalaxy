
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";

import { Card } from "@/components/ui/card";
import AuthShell from "@/components/auth/AuthShell";
import CardHeader from "@/components/auth/CardHeader";

const backendUrl = import.meta.env.VITE_BACKEND_URL;

const CustomerForgotPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const authNavigationState = {
    from: location.state?.from || "/",
    storeName: location.state?.storeName || "",
    pendingCartItem: location.state?.pendingCartItem || null,
  };

  // STEP 1: Request OTP
  const handleRequestOtp = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!email.trim()) {
      const msg = "Please enter your email address.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      const msg = "Please enter a valid email address.";
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${backendUrl}/api/customer-auth/forgot-password`,
        { email: email.trim() }
      );

      setMessage(
        response.data.message ||
          "If an account exists, an OTP will be sent to your email."
      );

      setStep(2);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to send OTP. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      const msg = "Please enter a valid 6-digit OTP.";
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${backendUrl}/api/customer-auth/verify-reset-otp`,
        {
          email: email.trim(),
          otp: otp.trim(),
        }
      );

      if (!response.data.resetToken) {
        throw new Error("Reset token was not received.");
      }

      setResetToken(response.data.resetToken);
      setMessage("OTP verified successfully.");
      setStep(3);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "OTP verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (newPassword.length < 8) {
      const msg = "Password must contain at least 8 characters.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = "Passwords do not match.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (!resetToken) {
      const msg = "Your password reset session is invalid. Please start again.";
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);

      await axios.post(
        `${backendUrl}/api/customer-auth/reset-password`,
        {
          resetToken,
          newPassword,
        }
      );

      setResetToken("");

      navigate("/customer/login", {
        state: {
          ...authNavigationState,
          passwordResetSuccess: true,
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to reset your password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setResetToken("");

    navigate("/customer/login", {
      state: authNavigationState,
    });
  };

  return (
    <AuthShell
      topLinkLabel="Back to login"
      topLinkAction={handleBackToLogin}
    >
      <Card className="p-5 sm:p-8">
        <CardHeader
          eyebrow="Customer account recovery"
          title="Forgot Password?"
          subtitle="Reset your CartGalaxy customer account password."
        />

        {/* STEP INDICATOR */}
        <div className="my-6 flex items-center justify-center gap-2">
          {[1, 2, 3].map((number) => (
            <div
              key={number}
              className={`h-2 w-10 rounded-full ${
                step >= number ? "bg-teal-600" : "bg-gray-300"
              }`}
            />
          ))}
        </div>

        {/* SUCCESS / ERROR MESSAGES */}
        {message && (
          <div className="mb-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-700 dark:bg-teal-900/30 dark:text-teal-200">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}

        {/* STEP 1: EMAIL */}
        {step === 1 && (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Registered Email Address <span className="text-teal-500">*</span>
              </label>

              <input
                type="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                autoComplete="email"
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 outline-none focus:border-teal-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>
        )}

        {/* STEP 2: OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
            <p className="text-sm text-muted-foreground">
              Enter the 6-digit OTP sent to your registered email address.
            </p>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Enter OTP <span className="text-teal-500">*</span>
              </label>

              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 text-center text-lg tracking-[0.35em] outline-none focus:border-teal-600 sm:text-xl sm:tracking-[0.5em]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

            <button
              type="button"
              onClick={() => {
                setError("");
                setMessage("");
                setStep(1);
              }}
              className="w-full text-sm font-semibold text-teal-600 hover:underline"
            >
              Change Email Address
            </button>
          </form>
        )}

        {/* STEP 3: NEW PASSWORD */}
        {step === 3 && (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                New Password <span className="text-teal-500">*</span>
              </label>

              <input
                type="password"
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                autoComplete="new-password"
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Confirm New Password <span className="text-teal-500">*</span>
              </label>

              <input
                type="password"
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                autoComplete="new-password"
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-3 outline-none focus:border-teal-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Resetting Password..." : "Reset Password"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Step {step} of 3
        </p>
      </Card>
    </AuthShell>
  );
};

export default CustomerForgotPassword;
