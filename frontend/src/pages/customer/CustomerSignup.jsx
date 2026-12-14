import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { User, Mail, Phone, Lock, Store, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";

import { Card } from "@/components/ui/card";
import AuthShell from "@/components/auth/AuthShell";
import CardHeader from "@/components/auth/CardHeader";
import FormField from "@/components/auth/FormField";
import PasswordField from "@/components/auth/PasswordField";
import SubmitButton from "@/components/auth/SubmitButton";

import { useCustomerAuth } from "@/context/CustomerAuthContext";

const CustomerSignup = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const storeName = location.state?.storeName;
  const authNavigationState = {
    from: location.state?.from || "/",
    storeName: location.state?.storeName || "",
    pendingCartItem: location.state?.pendingCartItem || null,
  };

  const { sendCustomerRegisterOtp, registerCustomer } = useCustomerAuth();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });

  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [accountExists, setAccountExists] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.fullName.trim()) {
      toast.error("Please enter your full name.");
      return;
    }

    if (!formData.email.trim() && !formData.phone.trim()) {
      toast.error("Enter either email or mobile number.");
      return;
    }

    if (formData.password.length < 8) {
      toast.error("Password must contain at least 8 characters.");
      return;
    }

    if (formData.email.trim() && step === 1) {
      try {
        setLoading(true);
        const result = await sendCustomerRegisterOtp(formData);
        toast.success(result.message || "Verification OTP sent to your email.");
        setStep(2);
        setCooldown(60);
      } catch (error) {
        if (error.response?.status === 409) {
          setAccountExists(true);
          return;
        }
        toast.error(
          error.response?.data?.message || "Unable to send verification OTP."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (formData.email.trim() && step === 2 && !/^\d{6}$/.test(otp.trim())) {
      toast.error("Please enter a valid 6-digit verification code.");
      return;
    }

    try {
      setLoading(true);

      await registerCustomer(
        formData.email.trim() ? { ...formData, otp: otp.trim() } : formData
      );

      toast.success("Your account has been created!");

      navigate(location.state?.from || "/", {
        replace: true,
        state: {
          pendingCartItem: location.state?.pendingCartItem || null,
        },
      });
    } catch (error) {
      if (error.response?.status === 409) {
        setAccountExists(true);
        return;
      }

      toast.error(
        error.response?.data?.message || "Customer registration failed.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || loading) return;
    try {
      setLoading(true);
      const result = await sendCustomerRegisterOtp(formData);
      toast.success(result.message || "Verification OTP sent to your email.");
      setCooldown(60);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to resend verification OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      topLinkLabel="Log in →"
      topLinkAction={() =>
        navigate("/customer/login", {
          state: authNavigationState,
        })
      }
    >
      <Card className="p-5 sm:p-8">
        <CardHeader
          eyebrow="Create your customer account"
          title="Join CartGalaxy"
          subtitle="Create your account and start shopping."
        />

        {accountExists && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300">
                <Lock size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  You may already have a CartGalaxy account
                </p>

                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  CartGalaxy uses one account across all stores. If you've
                  already registered with this email or mobile number, please
                  log in using your existing credentials.
                </p>

                <button
                  type="button"
                  className="mt-3 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
                  onClick={() =>
                    navigate("/customer/login", {
                      state: authNavigationState,
                    })
                  }
                >
                  Go to Login →
                </button>
              </div>
            </div>
          </div>
        )}

        {storeName && (
          <div className="my-5 overflow-hidden rounded-xl border border-teal-500/20 bg-gradient-to-br from-teal-500/10 via-teal-500/5 to-transparent">
            <div className="flex items-start gap-3 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-300">
                <Store size={20} />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  Shopping at
                </p>

                <p className="mt-1 break-words text-sm font-semibold text-foreground">
                  {storeName}
                </p>

                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Create one CartGalaxy account and use it everywhere. You can
                  shop at this store and other CartGalaxy stores without
                  creating multiple accounts.
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {step === 1 ? (
            <>
              <FormField
                id="customer-signup-name"
                label="Full Name"
                icon={User}
                placeholder="Enter your full name"
                value={formData.fullName}
                autoComplete="name"
                onChange={(e) =>
                  setFormData((previous) => ({
                    ...previous,
                    fullName: e.target.value,
                  }))
                }
              />

              <FormField
                id="customer-signup-email"
                label="Email (Optional)"
                icon={Mail}
                placeholder="Enter your email"
                value={formData.email}
                autoComplete="email"
                onChange={(e) => {
                  setAccountExists(false);
                  setFormData((previous) => ({
                    ...previous,
                    email: e.target.value,
                  }));
                }}
              />

              <FormField
                id="customer-signup-phone"
                label="Mobile Number (Optional)"
                icon={Phone}
                placeholder="Enter your mobile number"
                value={formData.phone}
                autoComplete="tel"
                onChange={(e) => {
                  setAccountExists(false);
                  setFormData((previous) => ({
                    ...previous,
                    phone: e.target.value,
                  }));
                }}
              />

              <p className="-mt-3 text-xs text-ink-light dark:text-paper/65">
                Provide at least one: email address or mobile number.
              </p>

              <PasswordField
                id="customer-signup-password"
                label="Password"
                icon={Lock}
                placeholder="Create a password"
                value={formData.password}
                autoComplete="new-password"
                helperText="Use at least 8 characters."
                onChange={(e) =>
                  setFormData((previous) => ({
                    ...previous,
                    password: e.target.value,
                  }))
                }
              />

              <SubmitButton
                loading={loading}
                loadingLabel={
                  formData.email.trim() ? "Sending OTP..." : "Creating account..."
                }
              >
                {formData.email.trim() ? "Continue" : "Create account"}
              </SubmitButton>
            </>
          ) : (
            <>
              <p className="text-sm text-ink-light dark:text-paper/70">
                Enter the 6-digit verification code sent to{" "}
                <strong className="text-ink dark:text-paper">{formData.email}</strong>.
              </p>

              <div>
                <label
                  htmlFor="customer-signup-otp"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300" />
                  6-Digit Verification Code
                </label>

                <input
                  id="customer-signup-otp"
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

              <SubmitButton loading={loading} loadingLabel="Verifying...">
                Verify &amp; Create Account
              </SubmitButton>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setStep(1);
                    setOtp("");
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
            </>
          )}
        </form>
      </Card>

      <p className="mt-5 text-center text-sm text-ink-light dark:text-paper/65">
        Already have an account?{" "}
        <button
          type="button"
          className="font-semibold text-teal-600 hover:underline dark:text-teal-100"
          onClick={() =>
            navigate("/customer/login", {
              state: authNavigationState,
            })
          }
        >
          Log in
        </button>
      </p>
    </AuthShell>
  );
};

export default CustomerSignup;
