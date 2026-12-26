
import { Suspense, lazy, useState, useEffect, useContext } from "react";
import axios from "axios";
import toast from "react-hot-toast";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import { StoreTabs } from "@/components/store/StoreTabs";
import StoreInformation from "@/components/store/StoreInformation";
import Sidebar from "../components/SideBar";
import { MobileNavbar } from "../components/MobileNavbar";
import { AuthContext } from "@/context/AuthContext";
import { useSearchParams } from "react-router-dom";

const ProductsManager = lazy(() =>
  import("@/components/store/ProductsManager").then((m) => ({
    default: m.ProductsManager,
  }))
);
const StoreSettings = lazy(() =>
  import("@/components/store/StoreSettings").then((m) => ({
    default: m.StoreSettings,
  }))
);

const StoreManagementPage = () => {
  const { backendUrl, token, refreshMyStores } = useContext(AuthContext);

  const [searchParams] = useSearchParams();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [activeTab, setActiveTab] = useState(() => {
    const requestedTab = searchParams.get("tab");

    return ["information", "products", "settings"].includes(
      requestedTab
    )
      ? requestedTab
      : "information";
  });

  const [hasVisitedProducts, setHasVisitedProducts] = useState(
    () => searchParams.get("tab") === "products"
  );

  useEffect(() => {
    if (activeTab === "products") {
      setHasVisitedProducts(true);
    }
  }, [activeTab]);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (["information", "products", "settings"].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [searchParams]);

  const [store, setStore] = useState(null);
  const [storeId, setStoreId] = useState(null);
  const [storeStatus, setStoreStatus] = useState("Draft");

  const [storeSettings, setStoreSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(false);

  const [loading, setLoading] = useState(true);

  // Convert backend store fields to the frontend form format.
  const formatStoreData = (data) => ({
    logoInitials: data.business_name
      ? data.business_name
        .split(" ")
        .map((word) => word[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
      : "",
    logoUrl: data.logo_url || "",
    businessName: data.business_name || "",
    businessCategory: data.business_category || "",
    businessPhone: data.phone || "",
    businessEmail: data.email || "",
    shortDescription: data.short_description || "",
    aboutBusiness: data.about || "",
    country: data.country || "",
    state: data.state || "",
    city: data.city || "",
    address: data.address || "",
    postalCode: data.postal_code || "",
    customUrl: data.store_slug || "",
  });

  // Fetch the logged-in owner's stores (uses cached stores on initial load).
  const fetchMyStore = async (force = false) => {
    try {
      setLoading(true);

      const stores = await refreshMyStores({ force });

      if (stores.length > 0) {
        // Current Store Information UI displays one store.
        const currentStore = stores[0];

        setStoreId(currentStore.store_id);
        setStore(formatStoreData(currentStore));
        setStoreStatus(currentStore.status);
      } else {
        setStoreId(null);
        setStore(null);
        setStoreStatus("Draft");
      }
    } catch (error) {
      console.error("Fetch Store Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to load your store."
      );
    } finally {
      setLoading(false);
    }
  };

  // Fetch the logged-in owner's store settings.
  const fetchStoreSettings = async (
    currentStoreId = storeId,
    { silent = false } = {}
  ) => {
    if (!currentStoreId || !backendUrl || !token) {
      setStoreSettings(null);
      return;
    }

    try {
      if (!silent) {
        setSettingsLoading(true);
      }

      const response = await axios.get(
        `${backendUrl}/api/store/${currentStoreId}/settings`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setStoreSettings(response.data.settings);
    } catch (error) {
      console.error("Fetch Store Settings Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to load store settings."
      );
    } finally {
      if (!silent) {
        setSettingsLoading(false);
      }
    }
  };

  // Save store settings to the backend.
  const handleSaveStoreSettings = async (settings, customSuccessMessage) => {
    if (!storeId) {
      toast.error("Please save your store information first.");
      return false;
    }

    try {
      const paymentMethods = Object.entries(
        settings.paymentMethods || {}
      )
        .filter(([key, enabled]) => enabled)
        .map(([key]) => key);

      const payload = {
        status: settings.status,
        about: settings.about || "",
        isOpen: settings.isOpen,
        bannerTitle: settings.bannerTitle,
        bannerSubtitle: settings.bannerSubtitle,
        announcementEnabled: Boolean(settings.announcementEnabled),
        announcementText: settings.announcementText || "",
        hours: settings.hours,
        deliveryAvailable: settings.deliveryAvailable,
        pickupAvailable: settings.pickupAvailable,
        deliveryCharge: settings.deliveryCharge,
        freeDeliveryThreshold:
          settings.freeDeliveryThreshold === "" ||
            settings.freeDeliveryThreshold == null
            ? null
            : Number(settings.freeDeliveryThreshold),
        deliveryNotes: settings.deliveryNotes,
        currency: settings.currency,
        paymentMethods,
        contact: settings.contact,
        seoTitle: settings.seoTitle,
        seoDescription: settings.seoDescription,
      };

      const response = await axios.put(
        `${backendUrl}/api/store/${storeId}/settings`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setStoreStatus(settings.status);
      setStore((prev) =>
        prev ? { ...prev, aboutBusiness: settings.about || "" } : prev
      );
      refreshMyStores({ force: true });

      await fetchStoreSettings(storeId, { silent: true });

      toast.success(
        customSuccessMessage ||
          response.data.message ||
          "Store settings saved successfully."
      );
      return true;
    } catch (error) {
      console.error("Save Store Settings Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to save store settings."
      );
      return false;
    }
  };

  useEffect(() => {
    if (backendUrl && token) {
      fetchMyStore();
    }
  }, [backendUrl, token]);

  // Fetch store settings only when the Settings tab is opened (and not yet loaded).
  useEffect(() => {
    if (!storeId || !backendUrl || !token) {
      setStoreSettings(null);
      return;
    }
    if (activeTab === "settings" && storeSettings === null) {
      fetchStoreSettings(storeId);
    }
  }, [storeId, activeTab, storeSettings, backendUrl, token]);

  // Create a new store or update the existing store.
  const handleSaveStore = async (form) => {
    try {
      const payload = {
        business_name: form.businessName.trim(),
        business_category: form.businessCategory.trim(),
        phone: form.businessPhone.trim(),
        email: form.businessEmail.trim(),
        short_description: form.shortDescription.trim(),
        about: form.aboutBusiness.trim(),
        country: form.country.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
        postal_code: form.postalCode.trim(),
        store_slug: form.customUrl.trim().toLowerCase(),
      };

      let response;

      if (storeId) {
        // Update existing store.
        response = await axios.put(
          `${backendUrl}/api/store/${storeId}`,
          payload,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
      } else {
        // Create a new store.
        response = await axios.post(
          `${backendUrl}/api/store`,
          payload,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
      }

      const savedStore = response.data.store;

      setStoreId(savedStore.store_id);
      setStore((prev) => ({
        ...formatStoreData(savedStore),
        logoUrl: savedStore.logo_url || prev?.logoUrl || "",
      }));
      setStoreStatus(savedStore.status);
      setStoreSettings((prev) =>
        prev ? { ...prev, about: savedStore.about || "" } : prev
      );
      refreshMyStores({ force: true });

      toast.success(response.data.message);
    } catch (error) {
      console.error("Save Store Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to save your store."
      );
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="mx-auto flex max-w-[1400px]">

        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar />
        </aside>

        {/* Mobile / tablet sidebar */}
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent>
            <Sidebar onNavigate={() => setMobileNavOpen(false)} />
          </SheetContent>
        </Sheet>

        {/* Content */}
        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="sticky top-[63px] z-20 -mx-4 space-y-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:space-y-5 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <div className="flex items-start justify-between gap-3 sm:items-center">
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
                    Store Management
                  </h1>
                  <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
                    Manage your online store, products and customer orders.
                  </p>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider sm:px-4 sm:py-1.5 sm:text-xs ${storeStatus === "Published"
                    ? "border-teal-500/20 bg-teal-50 text-teal-600 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-100"
                    : "border-gold-500/20 bg-gold-100 text-gold-600 dark:border-gold-500/20 dark:bg-gold-500/10 dark:text-gold-400"
                    }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${storeStatus === "Published"
                      ? "bg-teal-500"
                      : "bg-gold-500"
                      }`}
                  />
                  {storeStatus}
                </span>
              </div>

              <StoreTabs
                activeTab={activeTab}
                onTabChange={setActiveTab}
              />
            </div>

            {activeTab === "information" && (
              loading ? (
                <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                  Loading store information...
                </div>
              ) : (
                <StoreInformation
                  store={store}
                  storeId={storeId}
                  storeStatus={storeStatus}
                  backendUrl={backendUrl}
                  token={token}
                  onSave={handleSaveStore}
                  onCancel={() => fetchMyStore(true)}
                  onLogoUploaded={(url) => {
                    setStore((prev) => (prev ? { ...prev, logoUrl: url } : prev));
                    refreshMyStores({ force: true });
                  }}
                />
              )
            )}

            {activeTab === "products" && (
              loading ? (
                <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                  Loading store information...
                </div>
              ) : !storeId ? (
                <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                  Please save your store information first to manage products.
                </div>
              ) : null
            )}

            {!loading && storeId && hasVisitedProducts && (
              <div className={activeTab === "products" ? "" : "hidden"}>
                <Suspense
                  fallback={
                    <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                      Loading products...
                    </div>
                  }
                >
                  <ProductsManager
                    storeId={storeId}
                    backendUrl={backendUrl}
                    token={token}
                  />
                </Suspense>
              </div>
            )}

            {activeTab === "settings" && (
              loading || settingsLoading ? (
                <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                  Loading store settings...
                </div>
              ) : !storeId ? (
                <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                  Please save your store information first to configure store settings.
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="py-10 text-center text-sm text-ink-light dark:text-paper/60">
                      Loading store settings...
                    </div>
                  }
                >
                  <StoreSettings
                    storeId={storeId}
                    backendUrl={backendUrl}
                    token={token}
                    initialSettings={storeSettings}
                    onSave={handleSaveStoreSettings}
                    onBannerUploaded={(url) =>
                      setStoreSettings((prev) =>
                        prev ? { ...prev, banner_image_url: url } : prev
                      )
                    }
                    onStatusChange={(nextSettings, nextStatus) =>
                      handleSaveStoreSettings(
                        nextSettings,
                        nextStatus === "Published"
                          ? "Store is now Published."
                          : "Store moved to Draft."
                      )
                    }
                  />
                </Suspense>
              )
            )}

          </div>
        </main>
      </div>
    </div>
  );
};

export default StoreManagementPage;
