import { useContext, useEffect, useState } from "react";
import { User, Mail, Lock, AlertCircle, ShieldCheck } from "lucide-react";
import { AuthContext } from "@/context/AuthContext";
import { Card } from "@/components/ui/card";
import AuthShell from "@/components/auth/AuthShell";
import CardHeader from "@/components/auth/CardHeader";
import FormField from "@/components/auth/FormField";
import PasswordField from "@/components/auth/PasswordField";
import SubmitButton from "@/components/auth/SubmitButton";

export function Signup() {
  const {
    signupData,
    setSignupData,
    submitError,
    setSubmitError,
    loading,
    sendSignupOtp,
    signup,
    navigate,
  } = useContext(AuthContext);

  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    setSignupData({ fullName: "", email: "", password: "" });
    setSubmitError("");
  }, [setSignupData, setSubmitError]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const sent = await sendSignupOtp();
    if (sent) {
      setStep(2);
      setCooldown(60);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || loading) return;
    const sent = await sendSignupOtp();
    if (sent) {
      setCooldown(60);
    }
  };

  const handleVerifyAndSignup = async (e) => {
    e.preventDefault();
    await signup(e, otp);
  };

  return (
    <AuthShell topLinkLabel="Log in →" topLinkAction={() => navigate("/login")}>
      <Card className="p-5 sm:p-8">
        <CardHeader
          eyebrow={step === 1 ? "Create your workspace" : "Email verification"}
          title={step === 1 ? "Get started with CartGalaxy" : "Verify your email"}
          subtitle={
            step === 1
              ? "Set up your account in under a minute."
              : `Enter the 6-digit code sent to ${signupData.email}`
          }
        />

        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="flex flex-col gap-5">
            <FormField
              id="signup-name"
              label="Full Name"
              maxLength={100}
              required
              icon={User}
              placeholder="Enter your full name"
              value={signupData.fullName}
              autoComplete="name"
              onChange={(e) =>
                setSignupData({ ...signupData, fullName: e.target.value })
              }
            />

            <FormField
              id="signup-email"
              label="Email"
              type="email"
              maxLength={254}
              required
              icon={Mail}
              placeholder="Enter your email"
              value={signupData.email}
              autoComplete="email"
              onChange={(e) =>
                setSignupData({ ...signupData, email: e.target.value })
              }
            />

            <PasswordField
              id="signup-password"
              label="Password"
              minLength={8}
              maxLength={128}
              required
              icon={Lock}
              placeholder="Create a password"
              value={signupData.password}
              autoComplete="new-password"
              helperText="Use at least 8 characters, including a number."
              onChange={(e) =>
                setSignupData({ ...signupData, password: e.target.value })
              }
            />

            {submitError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <SubmitButton loading={loading} loadingLabel="Sending OTP…">
              Continue
            </SubmitButton>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndSignup} className="flex flex-col gap-5">
            <div>
              <label
                htmlFor="signup-otp"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300" />
                6-Digit Verification Code <span className="text-teal-500">*</span>
              </label>

              <input
                id="signup-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="000000"
                className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-center font-mono text-lg tracking-[0.35em] text-ink outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper sm:text-xl sm:tracking-[0.5em]"
              />
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <SubmitButton loading={loading} loadingLabel="Verifying…">
              Verify &amp; Create Account
            </SubmitButton>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setStep(1);
                  setOtp("");
                  setSubmitError("");
                }}
                className="font-semibold text-ink-light hover:underline dark:text-paper/70"
              >
                ← Edit details
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleResendOtp}
                className="font-semibold text-teal-600 hover:underline disabled:opacity-50 dark:text-teal-300"
              >
                {cooldown > 0 ? `Resend OTP (${cooldown}s)` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}
      </Card>

      <p className="mt-4 text-center text-xs leading-relaxed text-ink-light dark:text-paper/55">
        By creating an account, you agree to our{" "}
        <a href="/terms" className="underline hover:text-ink dark:hover:text-paper">
          Terms of Service
        </a>
        ,{" "}
        <a href="/privacy" className="underline hover:text-ink dark:hover:text-paper">
          Privacy Policy
        </a>
        , and{" "}
        <a href="/prohibited-items" className="underline hover:text-ink dark:hover:text-paper">
          Prohibited Items Policy
        </a>
        .
      </p>

      <p className="mt-4 text-center text-sm text-ink-light dark:text-paper/65">
        Already have an account?{" "}
        <button
          className="font-semibold text-teal-600 hover:underline dark:text-teal-100"
          onClick={() => navigate("/login")}
        >
          Log in
        </button>
      </p>
    </AuthShell>
  );
}
