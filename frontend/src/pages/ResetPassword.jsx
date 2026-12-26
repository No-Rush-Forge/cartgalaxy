
import { useContext, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";

import { AuthContext } from "@/context/AuthContext";
import { Card } from "@/components/ui/card";
import AuthShell from "@/components/auth/AuthShell";
import CardHeader from "@/components/auth/CardHeader";
import SubmitButton from "@/components/auth/SubmitButton";

export default function ResetPassword() {
  const { backendUrl } = useContext(AuthContext);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleResetPassword = async (e) => {
    e.preventDefault();

    setSubmitError("");

    if (!token) {
      const msg =
        "Invalid or missing password reset link. Please request a new link.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      const msg =
        "Password must be at least 8 characters and include a number.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = "Passwords do not match.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${backendUrl}/api/auth/reset-password`,
        {
          token,
          newPassword,
        }
      );

      if (!response.data.success) {
        setSubmitError(
          response.data.message || "Unable to reset password."
        );
        return;
      }

      toast.success(
        response.data.message || "Password reset successfully."
      );

      navigate("/login", { replace: true });

    } catch (error) {
      setSubmitError(
        error.response?.data?.message ||
        "Password reset failed. Please request a new reset link."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      topLinkLabel="Back to login"
      topLinkAction={() => navigate("/login")}
    >
      <Card className="p-5 sm:p-8">
        <CardHeader
          eyebrow="Account recovery"
          title="Create New Password"
          subtitle="Enter your new password to regain access to your CartGalaxy account."
        />

        <form
          onSubmit={handleResetPassword}
          className="mt-6 flex flex-col gap-5"
        >
          {!token && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
            >
              Invalid or missing reset link. Please request a new link.
            </div>
          )}

          <div>
            <label
              htmlFor="new-password"
              className="mb-2 block text-sm font-medium"
            >
              New Password <span className="text-teal-500">*</span>
            </label>

            <input
              id="new-password"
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
            <label
              htmlFor="confirm-password"
              className="mb-2 block text-sm font-medium"
            >
              Confirm New Password <span className="text-teal-500">*</span>
            </label>

            <input
              id="confirm-password"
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

          {submitError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
            >
              {submitError}
            </div>
          )}

          <SubmitButton
            loading={loading}
            loadingLabel="Updating Password..."
          >
            Reset Password
          </SubmitButton>
        </form>
      </Card>

      <p className="mt-5 text-center text-sm text-ink-light dark:text-paper/65">
        Remembered your password?{" "}
        <button
          type="button"
          className="font-semibold text-teal-600 hover:underline dark:text-teal-100"
          onClick={() => navigate("/login")}
        >
          Back to login
        </button>
      </p>
    </AuthShell>
  );
}
