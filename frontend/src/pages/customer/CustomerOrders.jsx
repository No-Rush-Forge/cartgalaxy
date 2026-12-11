
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Package,
  ShoppingBag,
  RefreshCw,
  MapPin,
  CreditCard,
  CalendarDays,
  ChevronRight,
  MessageCircle,
} from "lucide-react";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { createWhatsAppLink } from "@/utils/whatsapp";

const backendUrl = import.meta.env.VITE_BACKEND_URL;

const CustomerOrders = () => {
  const navigate = useNavigate();
  const {
    customer,
    customerToken,
    isCustomerAuthenticated,
    updateCustomer,
  } = useCustomerAuth();

  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [whatsappOpening, setWhatsappOpening] = useState(false);
  const [whatsappConfirming, setWhatsappConfirming] = useState(false);

  // Saved delivery address
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryState, setDeliveryState] = useState("");
  const [deliveryPostalCode, setDeliveryPostalCode] = useState("");
  const [deliveryCountry, setDeliveryCountry] = useState("India");

  const [addressSaving, setAddressSaving] = useState(false);

  const formatPrice = (amount, currency = "INR") => {
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "INR",
        maximumFractionDigits: 2,
      }).format(Number(amount || 0));
    } catch {
      return Number(amount || 0).toFixed(2);
    }
  };

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusStyle = (status) => {
    const styles = {
      pending: "bg-amber-100 text-amber-700",
      confirmed: "bg-blue-100 text-blue-700",
      delivered: "bg-green-100 text-green-700",
      cancelled: "bg-red-100 text-red-700",
    };

    return styles[String(status || "").toLowerCase()] ||
      "bg-gray-100 text-gray-700";
  };

  const getPaymentStyle = (status) => {
    const styles = {
      paid: "bg-green-100 text-green-700",
      pending: "bg-amber-100 text-amber-700",
      failed: "bg-red-100 text-red-700",
      refunded: "bg-purple-100 text-purple-700",
    };

    return styles[String(status || "").toLowerCase()] ||
      "bg-gray-100 text-gray-700";
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);

      const response = await axios.get(
        `${backendUrl}/api/customer-orders`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      setOrders(response.data.orders || []);
    } catch (error) {
      console.error("Fetch Customer Orders Error:", error);

      toast.error(
        error.response?.data?.message || "Unable to load your orders."
      );
    } finally {
      setLoading(false);
    }
  };

  // Save customer's delivery address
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

      // Update customer details in context and localStorage
      updateCustomer(response.data.customer);

      toast.success("Delivery address saved successfully.");
    } catch (error) {
      console.error("Save Delivery Address Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to save delivery address."
      );
    } finally {
      setAddressSaving(false);
    }
  };

  useEffect(() => {
    if (isCustomerAuthenticated && customerToken) {
      fetchOrders();
    } else {
      setLoading(false);
    }
  }, [isCustomerAuthenticated, customerToken]);

  // Load customer's saved delivery address
  useEffect(() => {
    if (!customer) return;

    setDeliveryAddress(customer.delivery_address || "");
    setDeliveryCity(customer.delivery_city || "");
    setDeliveryState(customer.delivery_state || "");
    setDeliveryPostalCode(customer.delivery_postal_code || "");
    setDeliveryCountry(customer.delivery_country || "India");
  }, [customer]);

  const handleViewOrder = async (orderId) => {
    try {
      setDetailsLoading(true);
      setSelectedOrder(null);
      setOrderItems([]);

      const response = await axios.get(
        `${backendUrl}/api/customer-orders/${orderId}`,
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      setSelectedOrder(response.data.order);
      setOrderItems(response.data.items || []);
    } catch (error) {
      console.error("Fetch Customer Order Details Error:", error);

      toast.error(
        error.response?.data?.message || "Unable to load order details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleWhatsAppNotification = () => {
    if (!selectedOrder?.order_id) {
      toast.error("Order information is unavailable.");
      return;
    }

    if (!selectedOrder.store_phone) {
      toast.error("The store has not provided a WhatsApp number.");
      return;
    }

    const itemsMessage = orderItems
      .map(
        (item) =>
          `- ${item.product_name} x ${item.quantity} = ${formatPrice(
            item.line_total,
            selectedOrder.currency
          )}`
      )
      .join("\n");

    const deliveryAddress = [
      selectedOrder.delivery_address,
      selectedOrder.delivery_city,
      selectedOrder.delivery_state,
      selectedOrder.delivery_postal_code,
      selectedOrder.delivery_country,
    ]
      .filter(Boolean)
      .join(", ");

    const message = `
Hello ${selectedOrder.store_name || "Store Owner"},

I have placed an order through CartGalaxy.

ORDER DETAILS
Order Number: ${selectedOrder.order_number}

CUSTOMER DETAILS
Name: ${selectedOrder.customer_name || ""}
Phone: ${selectedOrder.customer_phone || ""}

ORDER ITEMS
${itemsMessage}

FULFILLMENT: ${selectedOrder.fulfillment_type}

${selectedOrder.fulfillment_type === "delivery"
        ? `DELIVERY ADDRESS:
${deliveryAddress || "Not available"}`
        : "Store Pickup"}

PAYMENT METHOD: ${selectedOrder.payment_method || "Not specified"}

TOTAL AMOUNT: ${formatPrice(
          selectedOrder.total_amount,
          selectedOrder.currency
        )}

CUSTOMER NOTES:
${selectedOrder.customer_notes || "None"}

Please acknowledge my order. Thank you!
  `.trim();

    const whatsappUrl = createWhatsAppLink(
      selectedOrder.store_phone,
      message
    );

    if (!whatsappUrl) {
      toast.error("The store's WhatsApp number is invalid.");
      return;
    }

    window.open(whatsappUrl, "_blank");

    setWhatsappOpening(true);
  };

  const handleConfirmWhatsApp = async () => {
    if (!selectedOrder?.order_id) return;

    try {
      setWhatsappConfirming(true);

      const response = await axios.patch(
        `${backendUrl}/api/customer-orders/${selectedOrder.order_id}/whatsapp-confirmation`,
        {},
        {
          headers: {
            Authorization: `Bearer ${customerToken}`,
          },
        }
      );

      const confirmedAt =
        response.data.order.whatsapp_notification_confirmed_at ||
        new Date().toISOString();

      setSelectedOrder((previous) => ({
        ...previous,
        whatsapp_notification_confirmed_at: confirmedAt,
      }));

      setOrders((previous) =>
        previous.map((order) =>
          order.order_id === selectedOrder.order_id
            ? {
              ...order,
              whatsapp_notification_confirmed_at: confirmedAt,
            }
            : order
        )
      );

      toast.success("WhatsApp confirmation saved.");
    } catch (error) {
      console.error("WhatsApp Confirmation Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to save WhatsApp confirmation."
      );
    } finally {
      setWhatsappConfirming(false);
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
            Please log in to view your orders.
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

  const currency = selectedOrder?.currency || "INR";

  return (
    <div className="min-h-screen bg-paper px-4 py-8 dark:bg-night sm:px-6">
      <div className="mx-auto max-w-5xl">

        
{/* Sticky Top Bar */}
<div className="sticky top-0 z-40 -mx-4 bg-paper/95 px-4 py-4 backdrop-blur-md sm:-mx-6 sm:px-6 dark:bg-night/95">

  <button
    onClick={() => {
      if (selectedOrder) {
        setSelectedOrder(null);
        setOrderItems([]);
      } else {
        navigate(-1);
      }
    }}
    className="mb-4 flex items-center gap-2 text-sm text-ink-light hover:text-ink dark:text-paper/60 dark:hover:text-paper"
  >
    <ArrowLeft className="h-4 w-4" />
    {selectedOrder ? "Back to My Orders" : "Back"}
  </button>

  <div className="flex items-center justify-between gap-4">
    <div>
      <h1 className="text-2xl font-bold text-ink dark:text-paper sm:text-3xl">
        {selectedOrder ? "Order Details" : "My Orders"}
      </h1>

      <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
        {selectedOrder
          ? `Order ${selectedOrder.order_number}`
          : "View and track all your purchases."}
      </p>
    </div>

    {!selectedOrder && (
      <button
        onClick={fetchOrders}
        disabled={loading}
        className="flex shrink-0 items-center gap-2 rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm font-medium text-ink hover:bg-ink/5 disabled:opacity-50 dark:border-paper/10 dark:bg-night dark:text-paper"
      >
        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        Refresh
      </button>
    )}
  </div>

</div>



        {/* Saved Delivery Address */}
        {!selectedOrder && (
          <section className="mt-8 rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-teal-100 p-3 dark:bg-teal-500/10">
                <MapPin className="h-6 w-6 text-teal-600 dark:text-teal-400" />
              </div>

              <div>
                <h2 className="text-lg font-semibold text-ink dark:text-paper">
                  Saved Delivery Address
                </h2>

                <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                  Manage your default delivery address for future orders.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveAddress} className="mt-6 space-y-4">

              <div>
                <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                  Street Address
                </label>

                <textarea
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Enter your house number, street and area"
                  rows={3}
                  required
                  className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                    City
                  </label>

                  <input
                    type="text"
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    placeholder="Enter city"
                    required
                    className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                    State
                  </label>

                  <input
                    type="text"
                    value={deliveryState}
                    onChange={(e) => setDeliveryState(e.target.value)}
                    placeholder="Enter state"
                    required
                    className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                    Postal Code
                  </label>

                  <input
                    type="text"
                    value={deliveryPostalCode}
                    onChange={(e) => setDeliveryPostalCode(e.target.value)}
                    placeholder="Enter postal code"
                    required
                    className="w-full rounded-xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition focus:border-teal-500 dark:border-paper/10 dark:bg-night dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-ink dark:text-paper">
                    Country
                  </label>

                  <input
                    type="text"
                    value={deliveryCountry}
                    onChange={(e) => setDeliveryCountry(e.target.value)}
                    placeholder="Enter country"
                    required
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
        )}


        {/* Loading order details */}
        {detailsLoading && (
          <div className="mt-10 flex flex-col items-center py-16">
            <RefreshCw className="h-8 w-8 animate-spin text-teal-500" />
            <p className="mt-4 text-sm text-ink-light dark:text-paper/60">
              Loading order details...
            </p>
          </div>
        )}

        {/* Order details */}
        {selectedOrder && !detailsLoading && (
          <div className="mt-8 space-y-6">

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-ink-light dark:text-paper/50">
                    Order number
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-ink dark:text-paper">
                    {selectedOrder.order_number}
                  </h2>
                </div>

                <span className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${getStatusStyle(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-ink-light dark:text-paper/50">
                    Store
                  </p>
                  <p className="mt-1 font-medium text-ink dark:text-paper">
                    {selectedOrder.store_name || "Store"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-ink-light dark:text-paper/50">
                    Order date
                  </p>
                  <p className="mt-1 text-sm text-ink dark:text-paper">
                    {formatDate(selectedOrder.created_at)}
                  </p>
                </div>
              </div>
            </section>

            {/* WhatsApp Order Notification */}
            <section className="rounded-2xl border border-green-500/20 bg-white p-5 dark:border-green-500/20 dark:bg-night sm:p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-green-100 p-3 dark:bg-green-500/10">
                  <MessageCircle className="h-6 w-6 text-green-600" />
                </div>

                <div>
                  <h2 className="font-semibold text-ink dark:text-paper">
                    Notify Store on WhatsApp
                  </h2>

                  <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
                    Contact the store owner directly about your order.
                  </p>
                </div>
              </div>

              {selectedOrder.whatsapp_notification_confirmed_at ? (
                <div className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-700 dark:bg-green-500/10 dark:text-green-400">
                  <p className="font-semibold">
                    WhatsApp notification confirmed!
                  </p>

                  <p className="mt-1 text-xs">
                    You have confirmed that you sent the order message.
                  </p>
                </div>
              ) : (
                <>
                  <p className="mt-4 text-sm leading-6 text-ink-light dark:text-paper/60">
                    Send your order details directly to the store owner.
                    This can help the owner notice your order sooner and
                    respond faster.
                  </p>

                  <button
                    type="button"
                    onClick={handleWhatsAppNotification}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
                  >
                    <MessageCircle className="h-5 w-5" />
                    Notify Store on WhatsApp
                  </button>

                  {whatsappOpening && (
                    <div className="mt-4 rounded-xl border border-green-500/20 p-4">
                      <p className="text-sm text-ink-light dark:text-paper/60">
                        After sending the message in WhatsApp, return here
                        and confirm below.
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
              )}
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Ordered products
              </h2>

              {orderItems.length > 0 ? (
                <div className="mt-5 divide-y divide-ink/10 dark:divide-paper/10">
                  {orderItems.map((item) => (
                    <div
                      key={item.order_item_id}
                      className="flex items-center justify-between gap-4 py-4"
                    >
                      <div>
                        <p className="font-medium text-ink dark:text-paper">
                          {item.product_name}
                        </p>

                        <p className="mt-1 text-xs text-ink-light dark:text-paper/50">
                          {item.product_sku
                            ? `SKU: ${item.product_sku} · `
                            : ""}
                          Quantity: {item.quantity}
                        </p>

                        <p className="mt-1 text-xs text-ink-light dark:text-paper/50">
                          Unit price: {formatPrice(item.unit_price, currency)}
                        </p>
                      </div>

                      <p className="whitespace-nowrap font-semibold text-ink dark:text-paper">
                        {formatPrice(item.line_total, currency)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm text-ink-light dark:text-paper/60">
                  No product details available.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Order information
              </h2>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-ink dark:text-paper">
                    <Package className="h-4 w-4" />
                    Fulfillment
                  </div>
                  <p className="mt-2 text-sm capitalize text-ink-light dark:text-paper/60">
                    {selectedOrder.fulfillment_type}
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-ink dark:text-paper">
                    <CreditCard className="h-4 w-4" />
                    Payment
                  </div>
                  <p className="mt-2 text-sm capitalize text-ink-light dark:text-paper/60">
                    {selectedOrder.payment_method || "Not specified"}
                  </p>
                  <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold capitalize ${getPaymentStyle(selectedOrder.payment_status)}`}>
                    {selectedOrder.payment_status}
                  </span>
                </div>

                {selectedOrder.fulfillment_type === "delivery" && (
                  <div className="sm:col-span-2">
                    <div className="flex items-center gap-2 text-sm font-medium text-ink dark:text-paper">
                      <MapPin className="h-4 w-4" />
                      Delivery address
                    </div>

                    <p className="mt-2 text-sm leading-6 text-ink-light dark:text-paper/60">
                      {[
                        selectedOrder.delivery_address,
                        selectedOrder.delivery_city,
                        selectedOrder.delivery_state,
                        selectedOrder.delivery_postal_code,
                        selectedOrder.delivery_country,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Address not available"}
                    </p>
                  </div>
                )}

                {selectedOrder.customer_notes && (
                  <div className="sm:col-span-2">
                    <p className="text-sm font-medium text-ink dark:text-paper">
                      Order notes
                    </p>
                    <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
                      {selectedOrder.customer_notes}
                    </p>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-ink/10 bg-white p-5 dark:border-paper/10 dark:bg-night sm:p-6">
              <h2 className="text-lg font-semibold text-ink dark:text-paper">
                Payment summary
              </h2>

              <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between text-ink-light dark:text-paper/60">
                  <span>Subtotal</span>
                  <span>{formatPrice(selectedOrder.subtotal, currency)}</span>
                </div>

                
<div className="flex justify-between text-ink-light dark:text-paper/60">
  <span>Delivery charge</span>

  <span
    className={
      selectedOrder.fulfillment_type === "delivery" &&
      Number(selectedOrder.delivery_charge) === 0
        ? "font-semibold text-teal-600 dark:text-teal-400"
        : ""
    }
  >
    {selectedOrder.fulfillment_type === "pickup"
      ? "Not applicable"
      : Number(selectedOrder.delivery_charge) === 0
        ? "FREE"
        : formatPrice(selectedOrder.delivery_charge, currency)}
  </span>
</div>


                <div className="flex justify-between border-t border-ink/10 pt-4 text-base font-bold text-ink dark:border-paper/10 dark:text-paper">
                  <span>Total</span>
                  <span>{formatPrice(selectedOrder.total_amount, currency)}</span>
                </div>
              </div>
            </section>

          </div>
        )}

        {/* Order history */}
        {!selectedOrder && !detailsLoading && (
          <div className="mt-8">

            {loading ? (
              <div className="flex flex-col items-center py-20">
                <RefreshCw className="h-8 w-8 animate-spin text-teal-500" />
                <p className="mt-4 text-sm text-ink-light dark:text-paper/60">
                  Loading your orders...
                </p>
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-2xl border border-ink/10 bg-white px-6 py-16 text-center dark:border-paper/10 dark:bg-night">
                <ShoppingBag className="mx-auto h-14 w-14 text-ink/30 dark:text-paper/30" />

                <h2 className="mt-5 text-xl font-semibold text-ink dark:text-paper">
                  No orders yet
                </h2>

                <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
                  Your purchases will appear here once you place an order.
                </p>

                <button
                  onClick={() => navigate("/")}
                  className="mt-6 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white dark:bg-paper dark:text-ink"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <button
                    key={order.order_id}
                    onClick={() => handleViewOrder(order.order_id)}
                    className="w-full rounded-2xl border border-ink/10 bg-white p-5 text-left transition hover:border-teal-500/50 hover:shadow-sm dark:border-paper/10 dark:bg-night sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-ink-light dark:text-paper/50">
                          Order number
                        </p>

                        <h3 className="mt-1 font-bold text-ink dark:text-paper">
                          {order.order_number}
                        </h3>

                        <p className="mt-2 text-sm text-ink-light dark:text-paper/60">
                          {order.store_name}
                        </p>
                      </div>

                      <span className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${getStatusStyle(order.status)}`}>
                        {order.status}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-4 border-t border-ink/10 pt-4 dark:border-paper/10 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-ink-light dark:text-paper/50">
                          <CalendarDays className="mr-1 inline h-3.5 w-3.5" />
                          Date
                        </p>
                        <p className="mt-1 text-sm font-medium text-ink dark:text-paper">
                          {new Date(order.created_at).toLocaleDateString("en-IN")}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-ink-light dark:text-paper/50">
                          Products
                        </p>
                        <p className="mt-1 text-sm font-medium text-ink dark:text-paper">
                          {order.item_count} items
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-ink-light dark:text-paper/50">
                          Total amount
                        </p>
                        <p className="mt-1 text-sm font-bold text-ink dark:text-paper">
                          {formatPrice(order.total_amount, order.currency)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-ink/10 pt-4 dark:border-paper/10">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getPaymentStyle(order.payment_status)}`}>
                        Payment: {order.payment_status}
                      </span>

                      <span className="flex items-center gap-1 text-sm font-semibold text-teal-600">
                        View Details
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default CustomerOrders;
