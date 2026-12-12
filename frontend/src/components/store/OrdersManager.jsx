import { useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Search, Mail, MessageCircle, Eye, X } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

const STATUS_STYLES = {
  pending:
    "bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100",
  confirmed:
    "bg-gold-100 text-gold-600 dark:bg-gold-500/10 dark:text-gold-400",
  delivered:
    "bg-ink/5 text-ink/55 dark:bg-paper/10 dark:text-paper/55",
  cancelled:
    "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300",
};

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatAmount = (amount, currency = "INR") => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
};

export function OrdersManager({ backendUrl, token }) {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const fetchOrders = async () => {
    if (!backendUrl || !token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.get(`${backendUrl}/api/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setOrders(response.data.orders || []);
    } catch (error) {
      console.error("Fetch Orders Error:", error);

      toast.error(
        error.response?.data?.message || "Unable to load orders."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [backendUrl, token]);

  const handleViewOrder = async (orderId) => {
    try {
      setDetailsLoading(true);
      setSelectedOrder(null);

      const response = await axios.get(
        `${backendUrl}/api/orders/${orderId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setSelectedOrder({
        ...response.data.order,
        items: response.data.items || [],
      });
    } catch (error) {
      console.error("Fetch Order Details Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to load order details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      setUpdatingOrderId(orderId);

      const response = await axios.put(
        `${backendUrl}/api/orders/${orderId}/status`,
        { status: newStatus },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.order_id === orderId
            ? { ...order, status: newStatus }
            : order
        )
      );

      if (selectedOrder?.order_id === orderId) {
        setSelectedOrder((previous) => ({
          ...previous,
          status: newStatus,
        }));
      }

      toast.success(
        response.data.message || "Order status updated."
      );
    } catch (error) {
      console.error("Update Order Status Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to update order status."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      (order.order_number || "").toLowerCase().includes(searchText) ||
      (order.customer_name || "").toLowerCase().includes(searchText) ||
      (order.customer_phone || "").toLowerCase().includes(searchText);

    const matchesStatus =
      status === "all" || order.status === status;

    return matchesSearch && matchesStatus;
  });

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-paper/35" />

                <input
                  className={`${inputClass} pl-10`}
                  placeholder="Search by customer, phone or order number..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <select
                className={`${inputClass} w-full sm:w-auto`}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <button
                type="button"
                onClick={fetchOrders}
                className="w-full rounded-xl border border-ink/10 px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10 sm:w-auto"
              >
                Refresh
              </button>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-ink/8 text-xs uppercase tracking-wide text-ink/45 dark:border-paper/10 dark:text-paper/45">
                    <th className="px-5 py-3.5 font-semibold">
                      Order ID
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Customer
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Phone
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Date
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Items
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Total
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Status
                    </th>
                    <th className="px-5 py-3.5 font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-dashed divide-ink/8 dark:divide-paper/10">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-5 py-10 text-center text-sm text-ink-light dark:text-paper/55"
                      >
                        Loading orders...
                      </td>
                    </tr>
                  ) : filteredOrders.length > 0 ? (
                    filteredOrders.map((order) => (
                      <tr
                        key={order.order_id}
                        className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-ink-light dark:text-paper/60">
                          {order.order_number}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-ink dark:text-paper">
                          {order.customer_name}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-ink-light dark:text-paper/60">
                          {order.customer_phone}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-ink-light dark:text-paper/60">
                          {formatDate(order.created_at)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-ink-light dark:text-paper/60">
                          {order.item_count ?? "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-ink dark:text-paper">
                          {formatAmount(order.total_amount, order.currency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5">
                          <select
                            value={order.status}
                            disabled={updatingOrderId === order.order_id}
                            onChange={(event) =>
                              handleStatusChange(
                                order.order_id,
                                event.target.value
                              )
                            }
                            className={`rounded-full border-0 px-2.5 py-1 text-xs font-semibold capitalize outline-none disabled:opacity-50 ${STATUS_STYLES[order.status] ||
                              "bg-ink/5 text-ink dark:bg-paper/10 dark:text-paper"
                              }`}
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => handleViewOrder(order.order_id)}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink dark:text-paper/50 dark:hover:bg-paper/10 dark:hover:text-paper"
                            aria-label={`View order ${order.order_number}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-5 py-10 text-center text-sm text-ink-light dark:text-paper/55"
                      >
                        {orders.length === 0
                          ? "No orders have been received yet."
                          : "No orders match your filters."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Receiving Orders</CardTitle>
            <CardDescription>
              Orders placed by customers through your public store page
              appear here.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-ink/10 px-4 py-3 opacity-70 dark:border-paper/15">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-400">
                <MessageCircle className="h-4 w-4" strokeWidth={2.1} />
              </span>

              <div>
                <p className="text-sm font-semibold text-ink dark:text-paper">
                  WhatsApp
                </p>
                <p className="text-xs text-ink-light dark:text-paper/55">
                  WhatsApp notifications are handled separately.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-ink/10 px-4 py-3 dark:border-paper/15">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink/5 text-ink/40 dark:bg-paper/10 dark:text-paper/40">
                <Mail className="h-4 w-4" strokeWidth={2.1} />
              </span>

              <div>
                <p className="text-sm font-semibold text-ink dark:text-paper">
                  Email
                </p>
                <p className="text-xs text-ink-light dark:text-paper/55">
                  Coming Soon
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {(detailsLoading || selectedOrder) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl dark:bg-night sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-ink dark:text-paper">
                Order details
              </h2>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full p-2 text-ink/60 hover:bg-ink/5 dark:text-paper/60 dark:hover:bg-paper/10"
                aria-label="Close order details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailsLoading ? (
              <p className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                Loading order details...
              </p>
            ) : (
              selectedOrder && (
                <div className="mt-6 space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-ink-light dark:text-paper/50">
                        Order number
                      </p>
                      <p className="mt-1 font-semibold text-ink dark:text-paper">
                        {selectedOrder.order_number}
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

                    <div>
                      <p className="text-xs text-ink-light dark:text-paper/50">
                        Customer
                      </p>
                      <p className="mt-1 text-sm text-ink dark:text-paper">
                        {selectedOrder.customer_name}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-ink-light dark:text-paper/50">
                        Phone
                      </p>
                      <p className="mt-1 text-sm text-ink dark:text-paper">
                        {selectedOrder.customer_phone}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-ink-light dark:text-paper/50">
                        Fulfillment
                      </p>
                      <p className="mt-1 text-sm capitalize text-ink dark:text-paper">
                        {selectedOrder.fulfillment_type}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-ink-light dark:text-paper/50">
                        Payment method
                      </p>
                      <p className="mt-1 text-sm text-ink dark:text-paper">
                        {selectedOrder.payment_method}
                      </p>
                    </div>
                  </div>

                  {selectedOrder.fulfillment_type === "delivery" && (
                    <div className="rounded-xl bg-ink/5 p-4 dark:bg-paper/5">
                      <p className="text-xs font-semibold text-ink-light dark:text-paper/50">
                        Delivery address
                      </p>
                      <p className="mt-2 text-sm text-ink dark:text-paper">
                        {[
                          selectedOrder.delivery_address,
                          selectedOrder.delivery_city,
                          selectedOrder.delivery_state,
                          selectedOrder.delivery_postal_code,
                          selectedOrder.delivery_country,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                  )}

                  <div>
                    <h3 className="font-semibold text-ink dark:text-paper">
                      Ordered products
                    </h3>

                    <div className="mt-3 space-y-3">
                      {selectedOrder.items.map((item) => (
                        <div
                          key={item.order_item_id}
                          className="flex justify-between gap-4 border-b border-ink/10 pb-3 text-sm dark:border-paper/10"
                        >
                          <div>
                            <p className="font-medium text-ink dark:text-paper">
                              {item.product_name}
                            </p>
                            <p className="mt-1 text-xs text-ink-light dark:text-paper/55">
                              Quantity: {item.quantity}
                            </p>
                          </div>

                          <p className="whitespace-nowrap text-ink dark:text-paper">
                            {formatAmount(
                              item.line_total,
                              selectedOrder.currency
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-ink/10 pt-4 dark:border-paper/10">
                    <div className="flex justify-between text-sm text-ink-light dark:text-paper/60">
                      <span>Subtotal</span>
                      <span>
                        {formatAmount(
                          selectedOrder.subtotal,
                          selectedOrder.currency
                        )}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm text-ink-light dark:text-paper/60">
                      <span>Delivery charge</span>
                      <span>
                        {formatAmount(
                          selectedOrder.delivery_charge,
                          selectedOrder.currency
                        )}
                      </span>
                    </div>

                    <div className="flex justify-between pt-2 font-bold text-ink dark:text-paper">
                      <span>Total</span>
                      <span>
                        {formatAmount(
                          selectedOrder.total_amount,
                          selectedOrder.currency
                        )}
                      </span>
                    </div>
                  </div>

                  {selectedOrder.customer_notes && (
                    <div className="rounded-xl bg-ink/5 p-4 dark:bg-paper/5">
                      <p className="text-xs font-semibold text-ink-light dark:text-paper/50">
                        Customer notes
                      </p>
                      <p className="mt-2 text-sm text-ink dark:text-paper">
                        {selectedOrder.customer_notes}
                      </p>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </>
  );
}