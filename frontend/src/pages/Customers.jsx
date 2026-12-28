
import { useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Users,
  UserRound,
  ShoppingBag,
  IndianRupee,
  RefreshCw,
  Search,
  Mail,
  Phone,
  X,
  CalendarDays,
  CreditCard,
  MapPin,
  Download,
  Lock,
} from "lucide-react";
import {
  downloadCsv,
  formatCsvFullDate,
  slugifyFilenamePart,
} from "@/utils/csvExport";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import Sidebar from "@/components/SideBar";
import { MobileNavbar } from "@/components/MobileNavbar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuthContext } from "@/context/AuthContext";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { PaginationFooter } from "@/components/ui/PaginationFooter";

const formatAmount = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function Customers() {
  const { backendUrl, token, subscription, fetchSubscriptionData } =
    useContext(AuthContext);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ total: 0, orders: 0, spending: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const hasCsvExport = Boolean(subscription?.hasCsvExport);

  useEffect(() => {
    if (!backendUrl || !token || subscription) return;
    fetchSubscriptionData?.();
  }, [backendUrl, token, subscription, fetchSubscriptionData]);

  const handleExportCustomersCsv = async () => {
    if (!hasCsvExport) {
      toast.error(
        "CSV Export is available on Free Trial and Paid Plans. Upgrade in Subscriptions."
      );
      return;
    }

    try {
      const response = await axios.get(`${backendUrl}/api/orders/customers`, {
        params: {
          export: "true",
          search: debouncedSearch || undefined,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const exportRows = response.data.customers || [];
      if (exportRows.length === 0) {
        toast.error("No customers available to export.");
        return;
      }

      const storePart = slugifyFilenamePart(
        exportRows[0]?.store_name || customers[0]?.store_name || "store"
      );

      downloadCsv({
        filename: `${storePart}-customers-${new Date().toISOString().slice(0, 10)}.csv`,
        headers: [
          "Name",
          "Email",
          "Phone",
          "Total Orders",
          "Total Spent",
          "Last Order Date",
        ],
        rows: exportRows.map((c) => [
          c.full_name || c.customer_name || "",
          c.email || c.customer_email || "",
          c.phone || c.customer_phone || "",
          Number(c.total_orders || 0),
          Number(c.total_spent || 0),
          formatCsvFullDate(c.last_order_at || c.last_order_date),
        ]),
      });
      toast.success(`Exported ${exportRows.length} customer(s) to CSV.`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to export customers.");
    }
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

  const fetchCustomers = async () => {
    if (!backendUrl || !token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.get(`${backendUrl}/api/orders/customers`, {
        params: {
          page,
          limit: 10,
          search: debouncedSearch || undefined,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setCustomers(response.data.customers || []);
      if (response.data.summary) {
        setSummary(response.data.summary);
      }
      if (response.data.pagination) {
        setPagination(response.data.pagination);
      }
    } catch (error) {
      console.error("Fetch Customers Error:", error);
      toast.error(
        error.response?.data?.message ||
        "Unable to load customers."
      );
    } finally {
      setLoading(false);
    }
  };

const openCustomerDetails = async (customer) => {
  setSelectedCustomer(customer);
  setCustomerDetails(null);

  try {
    setDetailsLoading(true);

    const response = await axios.get(
      `${backendUrl}/api/orders/customers/${customer.customer_id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    setCustomerDetails(response.data);
  } catch (error) {
    console.error("Fetch Customer Details Error:", error);

    toast.error(
      error.response?.data?.message ||
      "Unable to load customer details."
    );
  } finally {
    setDetailsLoading(false);
  }
};

const closeCustomerDetails = () => {
  setSelectedCustomer(null);
  setCustomerDetails(null);
};

  useEscapeKey(Boolean(selectedCustomer), closeCustomerDetails);

  useEffect(() => {
    fetchCustomers();
  }, [backendUrl, token, page, debouncedSearch]);

  const filteredCustomers = customers;

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar activeHref="/customers" />
        </aside>

        <Sheet
          open={mobileNavOpen}
          onOpenChange={setMobileNavOpen}
        >
          <SheetContent>
            <Sidebar
              activeHref="/customers"
              onNavigate={() => setMobileNavOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">

            {/* Page Header */}
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <div className="flex items-start justify-between gap-3 sm:items-center">
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-semibold sm:text-3xl">
                    Customers
                  </h1>
                  <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
                    View and manage customers who ordered from your stores.
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCustomersCsv}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-medium hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:hover:bg-paper/10 sm:px-3.5 sm:py-2.5 sm:text-sm"
                    title={
                      hasCsvExport
                        ? "Export customers to CSV"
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
                    onClick={fetchCustomers}
                    disabled={loading}
                    className="flex shrink-0 items-center gap-2 rounded-xl border border-ink/10 px-3 py-2 text-xs font-medium hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:hover:bg-paper/10 sm:px-4 sm:py-2.5 sm:text-sm"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </button>
                </div>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-5 sm:grid-cols-3">
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      Total Customers
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold">
                      {summary.total}
                    </h2>
                  </div>
                  <Users className="h-8 w-8 text-teal-500" />
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      Total Orders
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold">
                      {summary.orders}
                    </h2>
                  </div>
                  <ShoppingBag className="h-8 w-8 text-teal-500" />
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      Total Customer Spending
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold">
                      {formatAmount(summary.spending)}
                    </h2>
                  </div>
                  <IndianRupee className="h-8 w-8 text-teal-500" />
                </div>
              </Card>
            </div>

            {/* Search */}
            <Card className="p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSearchSubmit();
                }}
                className="relative"
              >
                <input
                  type="search"
                  maxLength={100}
                  value={search}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Search by customer name, email or phone..."
                  className="w-full rounded-xl border border-ink/10 bg-transparent py-3 pl-4 pr-12 text-sm outline-none focus:border-teal-500 dark:border-paper/15"
                />
                <button
                  type="submit"
                  aria-label="Search customers"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm transition hover:bg-teal-600"
                >
                  <Search className="h-4 w-4" />
                </button>
              </form>
            </Card>

            {/* Customers Table */}
            <Card className="overflow-hidden">
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-white dark:bg-night-card">
                    <tr className="border-b border-ink/8 text-xs uppercase tracking-wide text-ink/45 dark:border-paper/10 dark:text-paper/45">
                      <th className="px-5 py-4">Customer</th>
                      <th className="px-5 py-4">Contact</th>
                      <th className="px-5 py-4">Total Orders</th>
                      <th className="px-5 py-4">Total Spent</th>
                      <th className="px-5 py-4">Last Order</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-dashed divide-ink/8 dark:divide-paper/10">
                    {loading ? (
                      Array.from({ length: 5 }).map((_, idx) => (
                        <tr key={idx}>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <Skeleton className="h-10 w-10 rounded-full" />
                              <div className="space-y-1.5">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="h-3 w-16" />
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="space-y-1.5">
                              <Skeleton className="h-3 w-36" />
                              <Skeleton className="h-3 w-24" />
                            </div>
                          </td>
                          <td className="px-5 py-4"><Skeleton className="h-4 w-8" /></td>
                          <td className="px-5 py-4"><Skeleton className="h-4 w-16" /></td>
                          <td className="px-5 py-4"><Skeleton className="h-4 w-20" /></td>
                        </tr>
                      ))
                    ) : filteredCustomers.length > 0 ? (
                      filteredCustomers.map((customer) => (
  <tr
    key={customer.customer_id}
    onClick={() => openCustomerDetails(customer)}
    className="cursor-pointer transition-colors hover:bg-teal-500/5 dark:hover:bg-paper/[0.03]"
    title="View customer details and order history"
  >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/10 text-teal-600">
                                <UserRound size={19} />
                              </div>
                              <div>
                                <p className="font-medium">
                                  {customer.full_name ||
                                    customer.customer_name ||
                                    "Unknown"}
                                </p>
                                <p className="text-xs text-ink-light dark:text-paper/50">
                                  Customer
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <div className="space-y-1">
                              <p className="flex items-center gap-2 text-xs">
                                <Mail size={13} />
                                {customer.email ||
                                  customer.customer_email ||
                                  "No email"}
                              </p>
                              <p className="flex items-center gap-2 text-xs text-ink-light dark:text-paper/60">
                                <Phone size={13} />
                                {customer.phone ||
                                  customer.customer_phone ||
                                  "No phone"}
                              </p>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            {customer.total_orders ?? 0}
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 font-medium">
                            {formatAmount(customer.total_spent)}
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-ink-light dark:text-paper/60">
                            {formatDate(customer.last_order_at)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-10 text-center text-sm text-ink-light dark:text-paper/55"
                        >
                          {debouncedSearch || summary.total > 0
                            ? "No customers match your search."
                            : "No customers have ordered from your stores yet."}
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
                        {/* Customer Details Panel */}
            {selectedCustomer && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
                onClick={closeCustomerDetails}
              >
                <div
                  className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-ink/10 bg-paper shadow-2xl dark:border-paper/10 dark:bg-night"
                  onClick={(event) => event.stopPropagation()}
                >
                  {/* Panel Header */}
                  <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4 dark:border-paper/10 sm:px-7">
                    <div>
                      <h2 className="text-xl font-semibold">
                        Customer Details
                      </h2>
                      <p className="mt-1 text-xs text-ink-light dark:text-paper/50">
                        Customer profile and order history
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={closeCustomerDetails}
                      className="rounded-full p-2 transition hover:bg-ink/5 dark:hover:bg-paper/10"
                      aria-label="Close customer details"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  {/* Panel Content */}
                  <div className="overflow-y-auto p-5 sm:p-7">
                    {detailsLoading ? (
                      <div className="flex min-h-60 items-center justify-center">
                        <div className="text-center">
                          <RefreshCw className="mx-auto h-7 w-7 animate-spin text-teal-500" />
                          <p className="mt-3 text-sm text-ink-light dark:text-paper/60">
                            Loading customer details...
                          </p>
                        </div>
                      </div>
                    ) : customerDetails?.customer ? (
                      <>
                        {(() => {
                          const customer = customerDetails.customer;
                          const orders = customerDetails.orders || [];

                          return (
                            <div className="space-y-7">
                              {/* Customer Profile */}
                              <div className="flex flex-wrap items-center gap-4">
                                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-teal-600">
                                  <UserRound size={30} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <h3 className="break-words text-xl font-semibold">
                                    {customer.full_name || "Unknown Customer"}
                                  </h3>

                                  <p className="mt-1 break-all text-sm text-ink-light dark:text-paper/60">
                                    {customer.email || "No email address"}
                                  </p>

                                  <p className="mt-1 text-sm text-ink-light dark:text-paper/60">
                                    {customer.phone || "No phone number"}
                                  </p>
                                </div>

                                <span
                                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                                    customer.is_active
                                      ? "bg-green-500/10 text-green-600"
                                      : "bg-red-500/10 text-red-500"
                                  }`}
                                >
                                  {customer.is_active ? "Active" : "Inactive"}
                                </span>
                              </div>

                              {/* Customer Summary */}
                              <div className="grid gap-4 sm:grid-cols-3">
                                <Card className="p-4">
                                  <div className="flex items-center gap-2 text-ink-light dark:text-paper/55">
                                    <ShoppingBag size={17} />
                                    <span className="text-xs">
                                      Total Orders
                                    </span>
                                  </div>

                                  <p className="mt-2 text-2xl font-semibold">
                                    {customer.total_orders ?? 0}
                                  </p>
                                </Card>

                                <Card className="p-4">
                                  <div className="flex items-center gap-2 text-ink-light dark:text-paper/55">
                                    <IndianRupee size={17} />
                                    <span className="text-xs">
                                      Total Spent
                                    </span>
                                  </div>

                                  <p className="mt-2 text-xl font-semibold">
                                    {formatAmount(customer.total_spent)}
                                  </p>
                                </Card>

                                <Card className="p-4">
                                  <div className="flex items-center gap-2 text-ink-light dark:text-paper/55">
                                    <CalendarDays size={17} />
                                    <span className="text-xs">
                                      Last Order
                                    </span>
                                  </div>

                                  <p className="mt-2 text-sm font-semibold">
                                    {formatDate(customer.last_order_at)}
                                  </p>
                                </Card>
                              </div>

                              {/* Customer Information */}
                              <div>
                                <h3 className="mb-4 font-semibold">
                                  Customer Information
                                </h3>

                                <div className="grid gap-4 rounded-xl border border-ink/10 p-4 dark:border-paper/10 sm:grid-cols-2">
                                  <div>
                                    <p className="text-xs text-ink-light dark:text-paper/50">
                                      Email Address
                                    </p>
                                    <p className="mt-1 break-all text-sm">
                                      {customer.email || "—"}
                                    </p>
                                  </div>

                                  <div>
                                    <p className="text-xs text-ink-light dark:text-paper/50">
                                      Phone Number
                                    </p>
                                    <p className="mt-1 text-sm">
                                      {customer.phone || "—"}
                                    </p>
                                  </div>

                                  <div>
                                    <p className="text-xs text-ink-light dark:text-paper/50">
                                      Customer Since
                                    </p>
                                    <p className="mt-1 text-sm">
                                      {formatDate(customer.created_at)}
                                    </p>
                                  </div>

                                  <div>
                                    <p className="text-xs text-ink-light dark:text-paper/50">
                                      Stores Ordered From
                                    </p>
                                    <p className="mt-1 text-sm">
                                      {customer.total_stores ?? 0}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Order History */}
                              <div>
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                  <h3 className="font-semibold">
                                    Order History
                                  </h3>

                                  <span className="text-xs text-ink-light dark:text-paper/50">
                                    {orders.length} order(s)
                                  </span>
                                </div>

                                {orders.length > 0 ? (
                                  <div className="space-y-3">
                                    {orders.map((order) => (
                                      <div
                                        key={order.order_id}
                                        className="rounded-xl border border-ink/10 p-4 dark:border-paper/10"
                                      >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                          <div className="min-w-0">
                                            <p className="break-all font-semibold">
                                              {order.order_number}
                                            </p>

                                            <p className="mt-1 text-xs text-ink-light dark:text-paper/55">
                                              {formatDate(order.created_at)}
                                            </p>
                                          </div>

                                          <span className="rounded-full bg-teal-500/10 px-3 py-1 text-xs font-medium capitalize text-teal-600">
                                            {order.status || "Unknown"}
                                          </span>
                                        </div>

                                        <div className="mt-4 grid gap-3 border-t border-ink/10 pt-3 dark:border-paper/10 sm:grid-cols-2">
                                          <div>
                                            <p className="text-xs text-ink-light dark:text-paper/50">
                                              Store
                                            </p>
                                            <p className="mt-1 text-sm">
                                              {order.store_name || "—"}
                                            </p>
                                          </div>

                                          <div>
                                            <p className="text-xs text-ink-light dark:text-paper/50">
                                              Order Amount
                                            </p>
                                            <p className="mt-1 text-sm font-semibold">
                                              {formatAmount(order.total_amount)}
                                            </p>
                                          </div>

                                          <div>
                                            <p className="flex items-center gap-1 text-xs text-ink-light dark:text-paper/50">
                                              <MapPin size={13} />
                                              Fulfilment
                                            </p>
                                            <p className="mt-1 text-sm capitalize">
                                              {order.fulfillment_type || "—"}
                                            </p>
                                          </div>

                                          <div>
                                            <p className="flex items-center gap-1 text-xs text-ink-light dark:text-paper/50">
                                              <CreditCard size={13} />
                                              Payment Method
                                            </p>
                                            <p className="mt-1 text-sm">
                                              {order.payment_method || "—"}
                                            </p>
                                          </div>

                                          <div>
                                            <p className="text-xs text-ink-light dark:text-paper/50">
                                              Items
                                            </p>
                                            <p className="mt-1 text-sm">
                                              {order.item_count ?? 0}
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="rounded-xl border border-dashed border-ink/15 py-10 text-center dark:border-paper/15">
                                    <ShoppingBag className="mx-auto h-8 w-8 text-ink/30 dark:text-paper/30" />

                                    <p className="mt-3 text-sm text-ink-light dark:text-paper/55">
                                      No orders found for this customer.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    ) : (
                      <div className="py-12 text-center">
                        <p className="text-sm text-ink-light dark:text-paper/60">
                          Unable to display customer details.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
