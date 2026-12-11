
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, Store } from "lucide-react";
import toast from "react-hot-toast";

import { Card } from "@/components/ui/card";
import AuthShell from "@/components/auth/AuthShell";
import CardHeader from "@/components/auth/CardHeader";
import FormField from "@/components/auth/FormField";
import PasswordField from "@/components/auth/PasswordField";
import SubmitButton from "@/components/auth/SubmitButton";

import { useCustomerAuth } from "@/context/CustomerAuthContext";

const CustomerLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const storeName = location.state?.storeName;
  const authNavigationState = {
    from: location.state?.from || "/",
    storeName: location.state?.storeName || "",
    pendingCartItem: location.state?.pendingCartItem || null,
  };

  const { loginCustomer } = useCustomerAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!identifier.trim() || !password) {
      toast.error("Please enter your email/mobile number and password.");
      return;
    }

    try {
      setLoading(true);

      await loginCustomer(identifier, password);

      toast.success("Login successful!");

      navigate(location.state?.from || "/", {
  replace: true,
  state: {
    pendingCartItem: location.state?.pendingCartItem || null,
  },
});
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Customer login failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      topLinkLabel="Sign up →"
      topLinkAction={() =>
        navigate("/customer/signup", {
          state: authNavigationState,
        })
      }
    >
      <Card className="p-5 sm:p-8">
        <CardHeader
          eyebrow="Customer sign in"
          title="Welcome back"
          subtitle="Sign in to continue shopping on CartGalaxy."
        />

        {storeName && (
          <div className="mt-5 overflow-hidden rounded-xl border border-teal-500/20 bg-gradient-to-br from-teal-500/10 via-teal-500/5 to-transparent">
            <div className="flex items-start gap-3 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-300">
                <Store size={20} />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  Current store
                </p>

                <p className="mt-1 break-words text-sm font-semibold text-foreground">
                  {storeName}
                </p>

                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  One CartGalaxy account is all you need. Use the same
                  account to shop at this store and other CartGalaxy stores.
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <FormField
            id="customer-login-identifier"
            label="Email or Mobile Number"
            icon={Mail}
            placeholder="Enter your email or mobile number"
            value={identifier}
            autoComplete="username"
            onChange={(e) => setIdentifier(e.target.value)}
          />

          <PasswordField
            id="customer-login-password"
            label="Password"
            icon={Lock}
            placeholder="Enter your password"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
          />

          <div className="-mt-3 flex justify-end">
  <button
    type="button"
    className="text-sm font-semibold text-teal-600 hover:underline dark:text-teal-100"
    onClick={() =>
      navigate("/customer/forgot-password", {
        state: authNavigationState,
      })
    }
  >
    Forgot Password?
  </button>
</div>

          <SubmitButton loading={loading} loadingLabel="Signing in...">
            Log in
          </SubmitButton>
        </form>
      </Card>

      <p className="mt-5 text-center text-sm text-ink-light dark:text-paper/65">
        Don't have an account?{" "}
        <button
          type="button"
          className="font-semibold text-teal-600 hover:underline dark:text-teal-100"
          onClick={() =>
            navigate("/customer/signup", {
              state: authNavigationState,
            })
          }
        >
          Sign up
        </button>
      </p>
    </AuthShell>
  );
};

export default CustomerLogin;
