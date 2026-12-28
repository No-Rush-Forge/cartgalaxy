import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowLeft, MapPin, RefreshCw, ShoppingBag } from "lucide-react";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { sanitizeDigits } from "@/utils/inputSanitizers";

const backendUrl = import.meta.env.VITE_BACKEND_URL;

const CustomerAddress = () => {
  const navigate = useNavigate();
  const {
    customer,
    customerToken,
    isCustomerAuthenticated,
    updateCustomer,
  } = useCustomerAuth();

  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryState, setDeliveryState] = useState("");
  const [deliveryPostalCode, setDeliveryPostalCode] = useState("");
  const [deliveryCountry, setDeliveryCountry] = useState("India");
  const [addressSaving, setAddressSaving] = useState(false);

  useEffect(() => {
    if (!customer) return;

    setDeliveryAddress(customer.delivery_address || "");
    setDeliveryCity(customer.delivery_city || "");
    setDeliveryState(customer.delivery_state || "");
    setDeliveryPostalCode(customer.delivery_postal_code || "");
    setDeliveryCountry(customer.delivery_country || "India");
  }, [customer]);

  const handleSaveAddress = async (e) => {
    e.preventDefault();

    if (
      !deliveryAddress.trim() ||
      !deliveryCity.trim() ||
      !deliveryState.trim() ||
      !deliveryPostalCode.trim() ||
      !deliveryCountry.trim()
    ) {
      toast.error("Please complete all delivery address fields.");
      return;
    }

    try {
      setAddressSaving(true);

      const response = await axios.put(
        `${backendUrl}/api/customer-auth/address`,
        {
          deliveryAddress,
          deliveryCity,
          deliveryState,
          deliveryPostalCode,
          deliveryCountry,
        },
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      updateCustomer(response.data.customer);
      toast.success("Delivery address saved successfully.");
    } catch (error) {
      console.error("Save Delivery Address Error:", error);
      toast.error(
        error.response?.data?.message || "Unable to save delivery address."
      );
    } finally {
      setAddressSaving(false);
    }
  };

  if (!isCustomerAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6 dark:bg-night">
        <div className="w-full max-w-md rounded-2xl border border-ink/10 bg-white p-8 text-center dark:border-paper/10 dark:bg-night">
          <ShoppingBag className="mx-auto h-12 w-12 text-ink/40 dark:text-paper/40" />

          <h1 className="mt-4 text-xl font-semibold text-ink dark:text-paper">
            Customer login required
          </h1>

          <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
            Please log in to manage your delivery address.
          </p>

          <button
            onClick={() => navigate("/customer/login")}
            className="mt-6 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white dark:bg-paper dark:text-ink"
          >
            Customer Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper px-4 pb-8 pt-0 dark:bg-night sm:px-6">
      <div className="mx-auto max-w-5xl">
        {/* Sticky Top Bar */}
        <div className="sticky top-0 z-40 -mx-4 border-b border-ink/8 bg-paper px-4 py-4 dark:border-paper/10 dark:bg-night sm:-mx-6 sm:px-6">
          <button
            onClick={() => navigate("/customer/orders")}
            className="mb-3 flex items-center gap-2 text-sm text-ink-light hover:text-ink dark:text-paper/60 dark:hover:text-paper"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Orders
          </button>

          <div>
            <h1 className="text-2xl font-bold text-ink dark:text-paper sm:text-3xl">
              Saved Delivery Address
            </h1>
            <p className="mt-1 text-sm text-ink-light dark:text-paper/60">
              Manage your default delivery address for future orders.
            </p>
          </div>
        </div>

        {/* Address Form */}
        <section className="mt-8 rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-teal-100 p-3 dark:bg-teal-500/10">
              <MapPin className="h-6 w-6 text-teal-600 dark:text-teal-400" />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Delivery Address Details
              </h2>

              <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                This address will be pre-filled at checkout.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveAddress} className="mt-6 space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                Street Address <span className="text-teal-500">*</span>
              </label>

              <textarea
                maxLength={300}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Enter your house number, street and area"
                rows={3}
                className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                  City <span className="text-teal-500">*</span>
                </label>

                <input
                  type="text"
                  maxLength={100}
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Enter city"
                  className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                  State <span className="text-teal-500">*</span>
                </label>

                <input
                  type="text"
                  maxLength={100}
                  value={deliveryState}
                  onChange={(e) => setDeliveryState(e.target.value)}
                  placeholder="Enter state"
                  className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                  Postal Code <span className="text-teal-500">*</span>
                </label>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={deliveryPostalCode}
                  onChange={(e) =>
                    setDeliveryPostalCode(sanitizeDigits(e.target.value, 10))
                  }
                  placeholder="Enter postal code"
                  className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                  Country <span className="text-teal-500">*</span>
                </label>

                <input
                  type="text"
                  maxLength={100}
                  value={deliveryCountry}
                  onChange={(e) => setDeliveryCountry(e.target.value)}
                  placeholder="Enter country"
                  className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={addressSaving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-paper dark:text-ink dark:hover:bg-paper/90 sm:w-auto"
              >
                {addressSaving ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Saving Address...
                  </>
                ) : (
                  <>
                    <MapPin className="h-4 w-4" />
                    Save Address
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};

export default CustomerAddress;
