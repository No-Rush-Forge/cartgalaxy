import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowLeft, ShoppingBag, CheckCircle, FileText } from "lucide-react";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { createWhatsAppLink } from "@/utils/whatsapp";
import { downloadOrderInvoice } from "@/utils/invoiceDownload";
import { formatPaymentMethod } from "@/utils/formatPaymentMethod";

const backendUrl = import.meta.env.VITE_BACKEND_URL;

const Checkout = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { customer, customerToken, isCustomerAuthenticated } =
    useCustomerAuth();

  const { store, cartItems = [], cartPricing = null, storeName } = location.state || {};
  const [checkoutItems, setCheckoutItems] = useState(cartItems);
  const [pricing, setPricing] = useState(cartPricing);
  const [pricingLoading, setPricingLoading] = useState(!cartPricing);

  const initialDeliveryEnabled =
    store?.delivery_enabled ?? store?.deliveryAvailable ?? true;
  const initialPickupEnabled =
    store?.pickup_enabled ?? store?.pickupAvailable ?? true;

  const [fulfillmentType, setFulfillmentType] = useState(
    !initialDeliveryEnabled && initialPickupEnabled ? "pickup" : "delivery"
  );
  const [paymentMethod, setPaymentMethod] = useState("");
  const [phone, setPhone] = useState(customer?.phone || "");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("India");
  const [customerNotes, setCustomerNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const [whatsappOpening, setWhatsappOpening] = useState(false);
  const [whatsappConfirming, setWhatsappConfirming] = useState(false);
  const [whatsappConfirmed, setWhatsappConfirmed] = useState(false);

  // Load customer's previously saved delivery address
  useEffect(() => {
    if (!customer) return;

    setAddress(customer.delivery_address || "");
    setCity(customer.delivery_city || "");
    setState(customer.delivery_state || "");
    setPostalCode(customer.delivery_postal_code || "");
    setCountry(customer.delivery_country || "India");
    setPhone(customer.phone || "");
  }, [customer]);

  // Use passed/quoted pricing when available; otherwise fetch fresh cart pricing.
  useEffect(() => {
    const quoteKey =
      fulfillmentType === "pickup" ? "pickup_quote" : "delivery_quote";

    if (pricing && pricing[quoteKey]) {
      if (pricing.fulfillment !== fulfillmentType) {
        setPricing((prev) => ({
          ...prev,
          fulfillment: fulfillmentType,
          delivery_charge: prev[quoteKey].delivery_charge,
          is_free_delivery: prev[quoteKey].is_free_delivery,
          total: prev[quoteKey].total,
        }));
      }
      setPricingLoading(false);
      return;
    }

    const fetchCheckoutCart = async () => {
      if (!store?.store_id || !customerToken) {
        setPricingLoading(false);
        return;
      }

      try {
        setPricingLoading(true);

        const response = await axios.get(
          `${backendUrl}/api/cart/${store.store_id}`,
          {
            params: {
              fulfillment: fulfillmentType,
            },
            headers: {
              Authorization: `Bearer ${customerToken}`,
            },
          },
        );

        if (response.data.success) {
          setCheckoutItems(response.data.items || []);
          setPricing(response.data.pricing || null);
        } else {
          setPricing(null);
          toast.error("Unable to calculate your order total.");
        }
      } catch (error) {
        console.error("Checkout cart loading error:", error);

        setPricing(null);

        toast.error(
          error.response?.data?.message || "Unable to load checkout pricing.",
        );
      } finally {
        setPricingLoading(false);
      }
    };

    fetchCheckoutCart();
  }, [store?.store_id, customerToken, fulfillmentType]);

  if (!isCustomerAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6 dark:bg-night">
        <div className="w-full max-w-md rounded-2xl border border-ink/10 bg-white p-8 text-center dark:border-paper/10 dark:bg-night">
          <h1 className="text-xl font-semibold text-ink dark:text-paper">
            Customer login required
          </h1>
          <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
            Please log in to continue with your order.
          </p>
          <button
            onClick={() =>
              navigate("/customer/login", {
                state: {
                  from: store?.store_slug
                    ? `/store/${encodeURIComponent(store.store_slug)}`
                    : storeName
                      ? `/store/${encodeURIComponent(storeName)}`
                      : "/",
                  storeName: store?.business_name || storeName || "",
                },
              })
            }
            className="mt-6 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white dark:bg-paper dark:text-ink"
          >
            Customer Login
          </button>
        </div>
      </div>
    );
  }

  if (!store || checkoutItems.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-paper p-6 text-center dark:bg-night">
        <ShoppingBag className="mb-4 h-10 w-10 text-ink/40 dark:text-paper/40" />
        <h1 className="text-xl font-semibold text-ink dark:text-paper">
          Your checkout session is unavailable
        </h1>
        <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
          Please return to the store and add products to your cart.
        </p>
        <button
          onClick={() => navigate(-1)}
          className="mt-6 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white dark:bg-paper dark:text-ink"
        >
          Back to Store
        </button>
      </div>
    );
  }

  const deliveryEnabled =
    store.delivery_enabled ?? store.deliveryAvailable ?? true;

  const pickupEnabled = store.pickup_enabled ?? store.pickupAvailable ?? true;

  if (store.is_open === false || (!deliveryEnabled && !pickupEnabled)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-paper p-6 text-center dark:bg-night">
        <ShoppingBag className="mb-4 h-10 w-10 text-ink/40 dark:text-paper/40" />
        <h1 className="text-xl font-semibold text-ink dark:text-paper">
          {store.is_open === false ? "Store is currently closed" : "Store not accepting orders"}
        </h1>
        <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
          {store.is_open === false
            ? "This store is currently closed and not accepting orders."
            : "This store is currently not accepting delivery or pickup orders."}
        </p>
        <button
          onClick={() => navigate(-1)}
          className="mt-6 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white dark:bg-paper dark:text-ink"
        >
          Back to Store
        </button>
      </div>
    );
  }

  const paymentMethods = Array.isArray(store.payment_methods)
    ? store.payment_methods
    : [];

  const subtotal = Number(pricing?.subtotal || 0);
  const deliveryCharge = Number(pricing?.delivery_charge || 0);
  const total = Number(pricing?.total || 0);

  const freeDeliveryThreshold = Number(pricing?.free_delivery_threshold || 0);

  const amountToFreeDelivery = Math.max(freeDeliveryThreshold - subtotal, 0);

  const isFreeDelivery = Boolean(pricing?.is_free_delivery);

  const currency = pricing?.currency || store.currency || "INR";

  const formatPrice = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);

  const handleWhatsAppNotification = () => {
    if (!placedOrder?.order_id) {
      toast.error("Order information is unavailable.");
      return;
    }

    if (!store?.phone) {
      toast.error("The store has not provided a WhatsApp number.");
      return;
    }

    const itemsMessage = checkoutItems
      .map(
        (item) =>
          `- ${item.name} x ${item.quantity} = ${formatPrice(
            Number(item.line_total || 0),
          )}`,
      )
      .join("\n");

    const message = `
Hello ${store.business_name || storeName || "Store Owner"},

I have placed an order through CartGalaxy.

ORDER DETAILS
Order Number: ${placedOrder.order_number}

CUSTOMER DETAILS
Name: ${customer?.full_name || ""}
Phone: ${phone}

ORDER ITEMS
${itemsMessage}

FULFILLMENT: ${fulfillmentType}

${
  fulfillmentType === "delivery"
    ? `DELIVERY ADDRESS:
${address}, ${city}, ${state} - ${postalCode}, ${country}`
    : "Store Pickup"
}

PAYMENT METHOD: ${paymentMethod}

TOTAL AMOUNT: ${formatPrice(Number(placedOrder.total_amount || 0))}

CUSTOMER NOTES:
${customerNotes || "None"}

Please acknowledge my order. Thank you!
  `.trim();

    const whatsappUrl = createWhatsAppLink(store.phone, message);

    if (!whatsappUrl) {
      toast.error("The store's WhatsApp number is invalid.");
      return;
    }

    window.open(whatsappUrl, "_blank");

    setWhatsappOpening(true);
  };

  const handleConfirmWhatsApp = async () => {
    if (!placedOrder?.order_id) return;

    try {
      setWhatsappConfirming(true);

      const response = await axios.patch(
        `${backendUrl}/api/customer-orders/${placedOrder.order_id}/whatsapp-confirmation`,
        {},
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        },
      );

      setWhatsappConfirmed(true);

      toast.success(response.data.message || "Store notification confirmed.");
    } catch (error) {
      console.error("WhatsApp Confirmation Error:", error);

      toast.error(
        error.response?.data?.message ||
          "Unable to save WhatsApp confirmation.",
      );
    } finally {
      setWhatsappConfirming(false);
    }
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();

    if (!phone.trim()) {
      toast.error("Please enter your phone number.");
      return;
    }

    if (fulfillmentType === "delivery") {
      if (
        !address.trim() ||
        !city.trim() ||
        !state.trim() ||
        !postalCode.trim() ||
        !country.trim()
      ) {
        toast.error("Please complete your delivery address.");
        return;
      }
    }

    if (!paymentMethod) {
      toast.error("Please select a payment method.");
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        fulfillmentType,
        customerPhone: phone.trim(),
        deliveryAddress: fulfillmentType === "delivery" ? address.trim() : null,
        deliveryCity: fulfillmentType === "delivery" ? city.trim() : null,
        deliveryState: fulfillmentType === "delivery" ? state.trim() : null,
        deliveryPostalCode:
          fulfillmentType === "delivery" ? postalCode.trim() : null,
        deliveryCountry: fulfillmentType === "delivery" ? country.trim() : null,
        paymentMethod,
        customerNotes: customerNotes.trim(),
      };

      const response = await axios.post(
        `${backendUrl}/api/customer-orders/${store.store_id}`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        },
      );

      setPlacedOrder(response.data.order);
      toast.success(response.data.message || "Order placed successfully.");
    } catch (error) {
      console.error("Place Order Error:", error);

      toast.error(
        error.response?.data?.message || "Unable to place your order.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6 dark:bg-night">
        <div className="w-full max-w-lg rounded-2xl border border-ink/10 bg-white p-8 text-center dark:border-paper/10 dark:bg-night">
          <CheckCircle className="mx-auto h-16 w-16 text-teal-500" />

          <h1 className="mt-5 text-2xl font-bold text-ink dark:text-paper">
            Order placed successfully!
          </h1>

          <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
            Thank you for your order. Your order has been received.
          </p>

          
<div className="mt-6 rounded-xl bg-ink/5 p-5 text-left dark:bg-paper/5">
  <p className="text-xs text-ink-light dark:text-paper/50">
    Order number
  </p>
  <p className="mt-1 break-all font-semibold text-ink dark:text-paper">
    {placedOrder.order_number}
  </p>

  <div className="my-4 border-t border-ink/10 dark:border-paper/10" />

  <p className="text-sm font-semibold text-ink dark:text-paper">
    Order items
  </p>

  <div className="mt-3 space-y-3">
    {checkoutItems.map((item) => (
      <div
        key={item.id || item.product_id}
        className="flex justify-between gap-3 text-sm"
      >
        <span className="min-w-0 break-words text-ink-light dark:text-paper/60">
          {item.name} × {item.quantity}
        </span>
        <span className="shrink-0 whitespace-nowrap font-medium text-ink dark:text-paper">
          {formatPrice(Number(item.line_total || 0))}
        </span>
      </div>
    ))}
  </div>

  <div className="my-4 border-t border-ink/10 dark:border-paper/10" />

  <div className="space-y-3 text-sm">
    <div className="flex justify-between">
      <span className="text-ink-light dark:text-paper/60">
        Subtotal
      </span>
      <span className="text-ink dark:text-paper">
        {formatPrice(Number(placedOrder.subtotal ?? pricing?.subtotal ?? 0))}
      </span>
    </div>

    <div className="flex justify-between">
      <span className="text-ink-light dark:text-paper/60">
        Delivery charge
      </span>
      <span className="text-ink dark:text-paper">
        {Number(placedOrder.delivery_charge ?? pricing?.delivery_charge ?? 0) === 0
          ? "FREE"
          : formatPrice(
              Number(placedOrder.delivery_charge ?? pricing?.delivery_charge ?? 0)
            )}
      </span>
    </div>

    <div className="flex justify-between border-t border-ink/10 pt-3 font-bold dark:border-paper/10">
      <span className="text-ink dark:text-paper">
        Final total
      </span>
      <span className="text-ink dark:text-paper">
        {formatPrice(Number(placedOrder.total_amount || 0))}
      </span>
    </div>
  </div>

  <div className="my-4 border-t border-ink/10 dark:border-paper/10" />

  <p className="text-xs text-ink-light dark:text-paper/50">
    Fulfillment method
  </p>
  <p className="mt-1 font-semibold capitalize text-ink dark:text-paper">
    {placedOrder.fulfillment_type || fulfillmentType}
  </p>

  <p className="mt-4 text-xs text-ink-light dark:text-paper/50">
    Order status
  </p>
  <p className="mt-1 font-semibold capitalize text-ink dark:text-paper">
    {placedOrder.status}
  </p>

  {placedOrder.invoice_enabled && (
    <button
      type="button"
      onClick={() =>
        downloadOrderInvoice({
          order: placedOrder,
          items: checkoutItems,
          store,
        })
      }
      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:bg-night dark:text-paper dark:hover:bg-paper/10"
    >
      <FileText className="h-4 w-4 text-teal-500" />
      Download Invoice
    </button>
  )}
</div>


          <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/5 p-5 text-left">
            <h3 className="font-semibold text-ink dark:text-paper">
              Notify the Store on WhatsApp
            </h3>

            <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
              Send your order details directly to the store owner through
              WhatsApp. This helps the owner notice your order sooner and
              respond faster.
            </p>

            {!whatsappConfirmed ? (
              <>
                <button
                  type="button"
                  onClick={handleWhatsAppNotification}
                  className="mt-4 w-full rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
                >
                  Notify Store on WhatsApp
                </button>

                {whatsappOpening && (
                  <div className="mt-4">
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      After sending your message in WhatsApp, return here and
                      confirm below.
                    </p>

                    <button
                      type="button"
                      onClick={handleConfirmWhatsApp}
                      disabled={whatsappConfirming}
                      className="mt-3 w-full rounded-xl border border-green-600 px-5 py-3 text-sm font-semibold text-green-700 transition hover:bg-green-50 disabled:opacity-50 dark:text-green-400 dark:hover:bg-green-500/10"
                    >
                      {whatsappConfirming
                        ? "Saving confirmation..."
                        : "I've Sent the WhatsApp Message"}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-green-600">
                <CheckCircle className="h-5 w-5" />
                WhatsApp notification confirmed!
              </p>
            )}
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => navigate("/customer/orders")}
              className="rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              View My Orders
            </button>

            <button
              onClick={() =>
                navigate(
                  `/store/${encodeURIComponent(
                    store.store_slug || storeName || store.business_name || "",
                  )}`,
                )
              }
              className="rounded-xl border border-ink/15 px-6 py-3 text-sm font-semibold text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  
return (
  <div className="min-h-screen bg-paper dark:bg-night">
    {/* Sticky Checkout Header */}
    <div className="sticky top-0 z-50 border-b border-ink/10 bg-paper px-4 py-4 dark:border-paper/10 dark:bg-night sm:px-6">
      <div className="mx-auto max-w-5xl">
        <button
          onClick={() => navigate(-1)}
          className="mb-3 flex items-center gap-2 text-sm text-ink-light hover:text-ink dark:text-paper/60 dark:hover:text-paper"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Store
        </button>

        <h1 className="text-2xl font-bold text-ink dark:text-paper sm:text-3xl">
          Checkout
        </h1>

        <p className="mt-1 text-sm text-ink-light dark:text-paper/60">
          Complete your details to place your order at{" "}
          {store.business_name || storeName}.
        </p>
      </div>
    </div>

    <div className="px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl">


        <form
          onSubmit={handlePlaceOrder}
          className="mt-8 grid gap-6 lg:grid-cols-3"
        >
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Customer details
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                    Full name
                  </label>
                  <input
                    value={customer?.full_name || ""}
                    readOnly
                    className="w-full rounded-xl border border-ink/10 bg-ink/5 px-4 py-3 text-sm text-ink dark:border-paper/10 dark:bg-paper/5 dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                    Email
                  </label>
                  <input
                    value={customer?.email || ""}
                    readOnly
                    className="w-full rounded-xl border border-ink/10 bg-ink/5 px-4 py-3 text-sm text-ink dark:border-paper/10 dark:bg-paper/5 dark:text-paper"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                    Phone number <span className="text-teal-500">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                    placeholder="Enter your phone number"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Fulfillment method
              </h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {deliveryEnabled && (
                  <button
                    type="button"
                    onClick={() => setFulfillmentType("delivery")}
                    className={`rounded-xl border p-4 text-left ${
                      fulfillmentType === "delivery"
                        ? "border-teal-500 bg-teal-500/5"
                        : "border-ink/10 dark:border-paper/10"
                    }`}
                  >
                    <p className="font-semibold text-ink dark:text-paper">
                      Delivery
                    </p>
                    <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                      Get your order delivered
                    </p>
                  </button>
                )}

                {pickupEnabled && (
                  <button
                    type="button"
                    onClick={() => setFulfillmentType("pickup")}
                    className={`rounded-xl border p-4 text-left ${
                      fulfillmentType === "pickup"
                        ? "border-teal-500 bg-teal-500/5"
                        : "border-ink/10 dark:border-paper/10"
                    }`}
                  >
                    <p className="font-semibold text-ink dark:text-paper">
                      Store pickup
                    </p>
                    <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                      Collect your order from the store
                    </p>
                  </button>
                )}
              </div>

              {/* Delivery charge / free delivery information */}
              {fulfillmentType === "delivery" && (
                <div className="mt-4 rounded-xl border border-teal-500/20 bg-teal-500/5 p-4">
                  {pricingLoading ? (
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      Updating delivery charges...
                    </p>
                  ) : isFreeDelivery ? (
                    <div>
                      <p className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                        You've unlocked free delivery!
                      </p>
                      <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                        Great! No delivery charge will be added to your order.
                      </p>
                    </div>
                  ) : freeDeliveryThreshold > 0 ? (
                    <div>
                      <p className="text-sm font-semibold text-ink dark:text-paper">
                        You're close to free delivery!
                      </p>
                      <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                        Add {formatPrice(amountToFreeDelivery)} more to your
                        order to unlock free delivery.
                      </p>
                    </div>
                  ) : deliveryCharge > 0 ? (
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      A delivery charge of {formatPrice(deliveryCharge)} applies
                      to this order.
                    </p>
                  ) : (
                    <p className="text-sm text-teal-700 dark:text-teal-400">
                      Free delivery is available for this order!
                    </p>
                  )}
                </div>
              )}

              {fulfillmentType === "delivery" && (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                      Address <span className="text-teal-500">*</span>
                    </label>
                    <textarea
                      maxLength={300}
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                      placeholder="House number, street, area"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                      City <span className="text-teal-500">*</span>
                    </label>
                    <input
                      maxLength={100}
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                      State <span className="text-teal-500">*</span>
                    </label>
                    <input
                      maxLength={100}
                      value={state}
                      onChange={(event) => setState(event.target.value)}
                      className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                      Postal code <span className="text-teal-500">*</span>
                    </label>
                    <input
                      inputMode="numeric"
                      maxLength={12}
                      value={postalCode}
                      onChange={(event) => setPostalCode(event.target.value)}
                      className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm text-ink dark:text-paper">
                      Country <span className="text-teal-500">*</span>
                    </label>
                    <input
                      maxLength={100}
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      className="w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                    />
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Payment method <span className="text-teal-500">*</span>
              </h2>

              {paymentMethods.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {paymentMethods.map((method) => (
                    <label
                      key={method}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink/10 p-4 dark:border-paper/10"
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method}
                        checked={paymentMethod === method}
                        onChange={(event) =>
                          setPaymentMethod(event.target.value)
                        }
                      />
                      <span className="text-sm font-medium text-ink dark:text-paper">
                        {formatPaymentMethod(method)}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-red-500">
                  This store has not configured any payment methods. Please
                  contact the store owner.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <label className="block text-sm font-semibold text-ink dark:text-paper">
                Order notes (optional)
              </label>
              <textarea
                maxLength={500}
                value={customerNotes}
                onChange={(event) => setCustomerNotes(event.target.value)}
                rows={3}
                className="mt-3 w-full rounded-xl border border-ink/10 bg-transparent px-4 py-3 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:text-paper"
                placeholder="Any special instructions for your order?"
              />
            </section>
          </div>

          <aside className="h-fit rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
            <h2 className="text-lg font-semibold text-ink dark:text-paper">
              Order summary
            </h2>

            <div className="mt-5 space-y-4">
              {checkoutItems.map((item) => (
                <div
                  key={item.id || item.product_id}
                  className="flex justify-between gap-3 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium text-ink dark:text-paper">
                      {item.name}
                    </p>
                    <p className="mt-1 text-xs text-ink-light dark:text-paper/55">
                      Qty: {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 whitespace-nowrap text-ink dark:text-paper">
                    {formatPrice(Number(item.line_total || 0))}
                  </p>
                </div>
              ))}
            </div>

            <div className="my-5 border-t border-ink/10 dark:border-paper/10" />

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-ink-light dark:text-paper/60">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <div className="flex justify-between text-ink-light dark:text-paper/60">
                <span>Delivery charge</span>

                <span
                  className={
                    fulfillmentType === "delivery" && isFreeDelivery
                      ? "font-semibold text-teal-600 dark:text-teal-400"
                      : ""
                  }
                >
                  {fulfillmentType === "pickup"
                    ? "Not applicable"
                    : isFreeDelivery
                      ? "FREE"
                      : formatPrice(deliveryCharge)}
                </span>
              </div>

              <div className="flex justify-between border-t border-ink/10 pt-4 text-base font-bold text-ink dark:border-paper/10 dark:text-paper">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                pricingLoading ||
                !pricing ||
                paymentMethods.length === 0
              }
              className="mt-6 w-full rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-paper dark:text-ink"
            >
              {submitting ? "Placing order..." : "Place Order"}
            </button>

            <p className="mt-3 text-center text-xs text-ink-light dark:text-paper/50">
              Your final order total will be calculated and verified by the
              server.
            </p>
          </aside>
        </form>
      </div>
      </div>
    </div>
  );
};

export default Checkout;
