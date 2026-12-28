
import { useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ShoppingBag,
  Clock,
  PackageCheck,
  XCircle,
  Eye,
  RefreshCw,
  MessageCircle,
  Download,
  Lock,
  FileText,
} from "lucide-react";
import {
  downloadCsv,
  formatCsvFullDate,
  slugifyFilenamePart,
} from "@/utils/csvExport";
import { downloadOrderInvoice } from "@/utils/invoiceDownload";
import { formatPaymentMethod } from "@/utils/formatPaymentMethod";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import Sidebar from "@/components/SideBar";
import { MobileNavbar } from "@/components/MobileNavbar";
import { SummaryCard } from "@/components/SummaryCard";
import { SearchToolbar } from "@/components/orders/SearchToolbar";
import { StatusBadge } from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { PaginationFooter } from "@/components/ui/PaginationFooter";
import { DetailDrawer } from "@/components/orders/DetailDrawer";
import { Card } from "@/components/ui/card";
import { AuthContext } from "@/context/AuthContext";

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "delivered",
  "cancelled",
];

const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "refunded",
];

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

const formatLabel = (value) => {
  if (!value) return "—";

  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getDateInputValue = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatAmount = (amount, currency = "INR") => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
};

export function Orders() {
  const { backendUrl, token, subscription, fetchSubscriptionData } =
    useContext(AuthContext);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    delivered: 0,
    cancelled: 0,
  });
  const [activeOrder, setActiveOrder] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [updatingOrder, setUpdatingOrder] = useState(false);
  const [updatingPayment, setUpdatingPayment] = useState(false);
  const hasCsvExport = Boolean(subscription?.hasCsvExport);

  useEffect(() => {
    if (!backendUrl || !token || subscription) return;
    fetchSubscriptionData?.();
  }, [backendUrl, token, subscription, fetchSubscriptionData]);

  const handleExportOrdersCsv = async () => {
    if (!hasCsvExport) {
      toast.error(
        "CSV Export is available on Free Trial and Paid Plans. Upgrade in Subscriptions."
      );
      return;
    }

    try {
      const response = await axios.get(`${backendUrl}/api/orders`, {
        params: {
          export: "true",
          search: debouncedSearch || undefined,
          status: statusFilter !== "All Status" ? statusFilter : undefined,
          date: dateFilter || undefined,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const exportRows = response.data.orders || [];
      if (exportRows.length === 0) {
        toast.error("No orders available to export.");
        return;
      }

      const storePart = slugifyFilenamePart(
        exportRows[0]?.store_name || orders[0]?.store_name || "store"
      );

      downloadCsv({
        filename: `${storePart}-orders-${new Date().toISOString().slice(0, 10)}.csv`,
        headers: [
          "Order Number",
          "Date",
          "Customer Name",
          "Customer Email",
          "Customer Phone",
          "Fulfillment",
          "Payment Method",
          "Status",
          "Subtotal",
          "Delivery Charge",
          "Total Amount",
          "Currency",
          "City",
          "Address",
        ],
        rows: exportRows.map((o) => [
          o.order_number || "",
          formatCsvFullDate(o.created_at),
          o.customer_name || "",
          o.customer_email || "",
          o.customer_phone || "",
          o.fulfillment_type || "",
          o.payment_method || "",
          o.status || o.order_status || "",
          o.subtotal ?? 0,
          o.delivery_charge ?? 0,
          o.total_amount ?? 0,
          o.currency || "INR",
          o.delivery_city || "",
          o.delivery_address || "",
        ]),
      });
      toast.success(`Exported ${exportRows.length} order(s) to CSV.`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to export orders.");
    }
  };

  const handleDownloadInvoice = () => {
    if (!hasCsvExport) {
      toast.error(
        "Invoice Download is available on Free Trial and Paid Plans. Upgrade in Subscriptions."
      );
      return;
    }
    if (!activeOrder) return;
    downloadOrderInvoice({
      order: activeOrder,
      items: activeOrder.items || [],
    });
  };

  const handleSearchChange = (val) => {
    setSearch(val);
    if (val === "" && debouncedSearch !== "") {
      setDebouncedSearch("");
      setPage(1);
    }
  };

  const handleSearchSubmit = () => {
    setDebouncedSearch(search.trim());
    setPage(1);
  };

  useEffect(() => {
    setPage(1);
  }, [statusFilter, dateFilter]);

  // Fetch paginated orders belonging to the logged-in store owner.
  const fetchOrders = async () => {
    if (!backendUrl || !token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.get(`${backendUrl}/api/orders`, {
        params: {
          page,
          limit: 10,
          search: debouncedSearch || undefined,
          status: statusFilter !== "All Status" ? statusFilter : undefined,
          date: dateFilter || undefined,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setOrders(response.data.orders || []);
      if (response.data.summary) {
        setSummary(response.data.summary);
      }
      if (response.data.pagination) {
        setPagination(response.data.pagination);
      }
    } catch (error) {
      console.error("Fetch Orders Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to load orders."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [backendUrl, token, page, debouncedSearch, statusFilter, dateFilter]);

  const filtered = orders;

  // Fetch full order details when the owner clicks View.
  const handleViewOrder = async (orderId) => {
    try {
      setDetailsLoading(true);
      setActiveOrder(null);

      const response = await axios.get(
        `${backendUrl}/api/orders/${orderId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setActiveOrder({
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

  // Update order status in the backend.
  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      setUpdatingOrder(true);

      const response = await axios.put(
        `${backendUrl}/api/orders/${orderId}/status`,
        {
          status: newStatus,
        },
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

      setActiveOrder((previousOrder) =>
        previousOrder?.order_id === orderId
          ? { ...previousOrder, status: newStatus }
          : previousOrder
      );

      toast.success(
        response.data.message ||
        "Order status updated successfully."
      );
    } catch (error) {
      console.error("Update Order Status Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to update order status."
      );
    } finally {
      setUpdatingOrder(false);
    }
  };

  // Update payment status in the backend.
  const updatePaymentStatus = async (orderId, newPaymentStatus) => {
    try {
      setUpdatingPayment(true);

      const response = await axios.put(
        `${backendUrl}/api/orders/${orderId}/payment-status`,
        {
          paymentStatus: newPaymentStatus,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.order_id === orderId
            ? { ...order, payment_status: newPaymentStatus }
            : order
        )
      );

      setActiveOrder((previousOrder) =>
        previousOrder?.order_id === orderId
          ? { ...previousOrder, payment_status: newPaymentStatus }
          : previousOrder
      );

      toast.success(
        response.data.message ||
        "Payment status updated successfully."
      );
    } catch (error) {
      console.error("Update Payment Status Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to update payment status."
      );
    } finally {
      setUpdatingPayment(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar activeHref="/orders" />
        </aside>

        <Sheet
          open={mobileNavOpen}
          onOpenChange={setMobileNavOpen}
        >
          <SheetContent>
            <Sidebar
              activeHref="/orders"
              onNavigate={() => setMobileNavOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <div className="flex items-start justify-between gap-3 sm:items-center">
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
                    Orders
                  </h1>
                  <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
                    Track and manage every order placed on your store.
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportOrdersCsv}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-medium text-ink transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10 sm:px-3.5 sm:py-2.5 sm:text-sm"
                    title={
                      hasCsvExport
                        ? "Export orders to CSV"
                        : "Available on Free Trial and Paid Plans"
                    }
                  >
                    {hasCsvExport ? (
                      <Download className="h-4 w-4" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-ink/50 dark:text-paper/50" />
                    )}
                    <span className="hidden sm:inline">Export CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={fetchOrders}
                    disabled={loading}
                    className="flex shrink-0 items-center gap-2 rounded-xl border border-ink/10 px-3 py-2 text-xs font-medium text-ink transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10 sm:px-4 sm:py-2.5 sm:text-sm"
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-teal-500/20 bg-teal-500/10 px-4 py-3 text-xs text-teal-800 dark:text-teal-200 sm:items-center sm:text-sm">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300 sm:mt-0" />
              <span>
                Order details can be received on <strong>WhatsApp</strong> separately, and all orders placed on your store are available right here.
              </span>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                icon={ShoppingBag}
                title="Total Orders"
                value={summary.total}
              />

              <SummaryCard
                icon={Clock}
                title="Pending Orders"
                value={summary.pending}
                tone="gold"
              />

              <SummaryCard
                icon={PackageCheck}
                title="Delivered"
                value={summary.delivered}
              />

              <SummaryCard
                icon={XCircle}
                title="Cancelled"
                value={summary.cancelled}
                tone="gold"
              />
            </div>

            <SearchToolbar
              searchValue={search}
              onSearchChange={handleSearchChange}
              onSearchSubmit={handleSearchSubmit}
              searchPlaceholder="Search Order ID or Customer"
              filters={[
                {
                  label: "Status",
                  type: "select",
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: [
                    "All Status",
                    ...ORDER_STATUSES,
                  ],
                },
                {
                  label: "Date Range",
                  type: "date",
                  value: dateFilter,
                  onChange: setDateFilter,
                },
              ]}
            />

            <Card className="overflow-hidden">
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full min-w-[1020px] table-fixed text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-white dark:bg-night-card">
                    <tr className="border-b border-ink/8 text-xs uppercase tracking-wide text-ink/45 dark:border-paper/10 dark:text-paper/45">
                      <th className="w-[155px] px-3.5 py-3.5 font-semibold">Order ID</th>
                      <th className="w-[130px] px-3.5 py-3.5 font-semibold">Customer</th>
                      <th className="w-[105px] px-3.5 py-3.5 font-semibold">Date</th>
                      <th className="w-[65px] px-3.5 py-3.5 font-semibold">Items</th>
                      <th className="w-[105px] px-3.5 py-3.5 font-semibold">Amount</th>
                      <th className="w-[100px] px-3.5 py-3.5 font-semibold">Fulfillment</th>
                      <th className="w-[170px] px-3.5 py-3.5 font-semibold">Payment</th>
                      <th className="w-[115px] px-3.5 py-3.5 font-semibold">Status</th>
                      <th className="w-[90px] px-3.5 py-3.5 font-semibold">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-dashed divide-ink/8 dark:divide-paper/10">
                    {loading ? (
                      Array.from({ length: 5 }).map((_, idx) => (
                        <tr key={idx}>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-28" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-24" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-20" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-8" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-16" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-16" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-4 w-24" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-6 w-20 rounded-full" /></td>
                          <td className="px-3.5 py-3.5"><Skeleton className="h-8 w-16 rounded-lg" /></td>
                        </tr>
                      ))
                    ) : filtered.length > 0 ? (
                      filtered.map((order) => (
                        <tr
                          key={order.order_id}
                          className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
                        >
                          <td
                            className="truncate whitespace-nowrap px-3.5 py-3.5 font-mono text-xs text-ink-light dark:text-paper/60"
                            title={order.order_number}
                          >
                            {order.order_number}
                          </td>

                          <td className="truncate whitespace-nowrap px-3.5 py-3.5 font-medium text-ink dark:text-paper" title={order.customer_name}>
                            {order.customer_name}
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5 text-ink-light dark:text-paper/60">
                            {formatDate(order.created_at)}
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5 text-ink-light dark:text-paper/60">
                            {order.item_count ?? "—"}
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5 font-mono text-ink dark:text-paper">
                            {formatAmount(
                              order.total_amount,
                              order.currency
                            )}
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5 text-ink-light dark:text-paper/60">
                            {formatLabel(order.fulfillment_type)}
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-medium text-ink dark:text-paper" title={formatPaymentMethod(order.payment_method)}>
                                {formatPaymentMethod(order.payment_method)}
                              </span>
                              <StatusBadge
                                status={formatLabel(order.payment_status)}
                              />
                            </div>
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5">
                            <StatusBadge
                              status={formatLabel(order.status)}
                            />
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-3.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleViewOrder(order.order_id)
                              }
                              className="flex items-center gap-1.5 rounded-full border border-ink/10 px-3 py-1.5 text-xs font-semibold text-ink/70 transition hover:border-teal-500/30 hover:bg-teal-50 hover:text-teal-600 dark:border-paper/15 dark:text-paper/70 dark:hover:bg-teal-500/10 dark:hover:text-teal-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-5 py-10 text-center text-sm text-ink-light dark:text-paper/55"
                        >
                          {debouncedSearch || statusFilter !== "All Status" || dateFilter || summary.total > 0
                            ? "No orders match your search or filters."
                            : "No orders have been received yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationFooter
                page={pagination.page || page}
                totalPages={pagination.totalPages || 1}
                total={pagination.total || 0}
                loading={loading}
                onPageChange={setPage}
              />
            </Card>
          </div>
        </main>
      </div>

      <DetailDrawer
        open={Boolean(activeOrder) || detailsLoading}
        onOpenChange={(open) => {
          if (!open) setActiveOrder(null);
        }}
        title={
          activeOrder
            ? `Order ${activeOrder.order_number}`
            : "Order details"
        }
      >
        {detailsLoading ? (
          <p className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
            Loading order details...
          </p>
        ) : (
          activeOrder && (
            <>
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Customer Information
                </h3>

                <div className="mt-2 space-y-1 text-sm text-ink dark:text-paper">
                  <p className="break-words font-medium">
                    {activeOrder.customer_name}
                  </p>
                  <p className="break-all text-ink-light dark:text-paper/65">
                    {activeOrder.customer_email || "No email provided"}
                  </p>
                  <p className="font-mono text-ink-light dark:text-paper/65">
                    {activeOrder.customer_phone}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Products
                </h3>

                <div className="mt-2 divide-y divide-dashed divide-ink/10 dark:divide-paper/10">
                  {(activeOrder.items || []).map((item) => (
                    <div
                      key={item.order_item_id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink dark:text-paper">
                          {item.product_name}
                        </p>
                        <p className="text-xs text-ink-light dark:text-paper/55">
                          Qty {item.quantity}
                        </p>
                      </div>

                      <p className="font-mono text-ink dark:text-paper">
                        {formatAmount(
                          item.line_total,
                          activeOrder.currency
                        )}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-2 space-y-2 border-t border-ink/10 pt-2.5 text-sm dark:border-paper/10">
                  <div className="flex items-center justify-between text-ink-light dark:text-paper/65">
                    <span>Subtotal</span>
                    <span>
                      {formatAmount(
                        activeOrder.subtotal,
                        activeOrder.currency
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-ink-light dark:text-paper/65">
                    <span>Delivery charge</span>

                    <span
                      className={
                        activeOrder.fulfillment_type === "delivery" &&
                          Number(activeOrder.delivery_charge) === 0
                          ? "font-semibold text-teal-600 dark:text-teal-400"
                          : ""
                      }
                    >
                      {activeOrder.fulfillment_type === "pickup"
                        ? "Not applicable"
                        : Number(activeOrder.delivery_charge) === 0
                          ? "FREE"
                          : formatAmount(
                            activeOrder.delivery_charge,
                            activeOrder.currency
                          )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-ink/10 pt-2.5 font-semibold text-ink dark:border-paper/10 dark:text-paper">
                    <span>Total</span>
                    <span>
                      {formatAmount(
                        activeOrder.total_amount,
                        activeOrder.currency
                      )}
                    </span>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Fulfillment
                </h3>

                <p className="mt-2 text-sm text-ink-light dark:text-paper/65">
                  {formatLabel(activeOrder.fulfillment_type)}
                </p>

                {activeOrder.fulfillment_type === "delivery" && (
                  <p className="mt-2 text-sm text-ink-light dark:text-paper/65">
                    {[
                      activeOrder.delivery_address,
                      activeOrder.delivery_city,
                      activeOrder.delivery_state,
                      activeOrder.delivery_postal_code,
                      activeOrder.delivery_country,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Payment
                </h3>

                <div className="mt-2 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-light dark:text-paper/65">
                      Method
                    </span>
                    <span className="text-ink dark:text-paper">
                      {formatLabel(activeOrder.payment_method)}
                    </span>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-ink-light dark:text-paper/65">
                        Payment status
                      </span>
                      <StatusBadge
                        status={formatLabel(activeOrder.payment_status)}
                      />
                    </div>

                    <select
                      className={inputClass}
                      value={activeOrder.payment_status || "pending"}
                      disabled={updatingPayment}
                      onChange={(event) =>
                        updatePaymentStatus(
                          activeOrder.order_id,
                          event.target.value
                        )
                      }
                    >
                      {PAYMENT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {formatLabel(status)}
                        </option>
                      ))}
                    </select>

                    {updatingPayment && (
                      <p className="text-xs text-ink-light dark:text-paper/55">
                        Updating payment status...
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {activeOrder.customer_notes && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                    Customer Notes
                  </h3>
                  <p className="mt-2 break-words text-sm text-ink-light dark:text-paper/65">
                    {activeOrder.customer_notes}
                  </p>
                </section>
              )}

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
                  Order Status
                </h3>

                <select
                  className={`${inputClass} mt-2`}
                  value={activeOrder.status}
                  disabled={updatingOrder}
                  onChange={(event) =>
                    updateOrderStatus(
                      activeOrder.order_id,
                      event.target.value
                    )
                  }
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {formatLabel(status)}
                    </option>
                  ))}
                </select>

                {updatingOrder && (
                  <p className="mt-2 text-xs text-ink-light dark:text-paper/55">
                    Updating order status...
                  </p>
                )}
              </section>

              <section className="border-t border-dashed border-ink/10 pt-4 dark:border-paper/10">
                <button
                  type="button"
                  onClick={handleDownloadInvoice}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink/15 px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10"
                >
                  {hasCsvExport ? (
                    <FileText className="h-4 w-4 text-teal-500" />
                  ) : (
                    <Lock className="h-4 w-4 text-ink/50 dark:text-paper/50" />
                  )}
                  Download Invoice
                </button>
              </section>
            </>
          )
        )}
      </DetailDrawer>
    </div>
  );
}
