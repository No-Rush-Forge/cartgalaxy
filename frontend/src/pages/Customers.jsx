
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
import { AuthContext } from "@/context/AuthContext";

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
  const { backendUrl, token } = useContext(AuthContext);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [hasCsvExport, setHasCsvExport] = useState(false);

  useEffect(() => {
    if (!backendUrl || !token) return;
    axios
      .get(`${backendUrl}/api/subscriptions/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        const sub = data?.data?.subscription || data?.subscription;
        if (data?.success && sub) {
          setHasCsvExport(Boolean(sub.hasCsvExport));
        }
      })
      .catch(() => {});
  }, [backendUrl, token]);

  const handleExportCustomersCsv = () => {
    if (!hasCsvExport) {
      toast.error(
        "CSV Export is available on Free Trial and Paid Plans. Upgrade in Subscriptions."
      );
      return;
    }
    if (filteredCustomers.length === 0) {
      toast.error("No customers available to export.");
      return;
    }

    const storePart = slugifyFilenamePart(
      customers[0]?.store_name || "store"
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
      rows: filteredCustomers.map((c) => [
        c.full_name || c.customer_name || "",
        c.email || c.customer_email || "",
        c.phone || c.customer_phone || "",
        Number(c.total_orders || 0),
        Number(c.total_spent || 0),
        formatCsvFullDate(c.last_order_at || c.last_order_date),
      ]),
    });
    toast.success(`Exported ${filteredCustomers.length} customer(s) to CSV.`);
  };

  const fetchCustomers = async () => {
    if (!backendUrl || !token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.get(`${backendUrl}/api/orders/customers`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setCustomers(response.data.customers || []);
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

  useEffect(() => {
    fetchCustomers();
  }, [backendUrl, token]);

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return customers;

    return customers.filter((customer) =>
      [
        customer.full_name,
        customer.customer_name,
        customer.email,
        customer.customer_email,
        customer.phone,
        customer.customer_phone,
      ].some((value) =>
        String(value || "").toLowerCase().includes(term)
      )
    );
  }, [customers, search]);

  const summary = useMemo(
    () => ({
      total: customers.length,
      orders: customers.reduce(
        (sum, customer) =>
          sum + Number(customer.total_orders || 0),
        0
      ),
      spending: customers.reduce(
        (sum, customer) =>
          sum + Number(customer.total_spent || 0),
        0
      ),
    }),
    [customers]
  );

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
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by customer name, email or phone..."
                  className="w-full rounded-xl border border-ink/10 bg-transparent py-3 pl-10 pr-4 text-sm outline-none focus:border-teal-500 dark:border-paper/15"
                />
              </div>
            </Card>

            {/* Customers Table */}
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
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
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center">
                          Loading customers...
                        </td>
                      </tr>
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
                          {customers.length === 0
                            ? "No customers have ordered from your stores yet."
                            : "No customers match your search."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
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
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-500/10 text-teal-600">
                                  <UserRound size={30} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <h3 className="text-xl font-semibold">
                                    {customer.full_name || "Unknown Customer"}
                                  </h3>

                                  <p className="mt-1 text-sm text-ink-light dark:text-paper/60">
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
                                          <div>
                                            <p className="font-semibold">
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
