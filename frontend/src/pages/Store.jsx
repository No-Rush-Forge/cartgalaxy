
import { useContext, useEffect, useState, lazy, Suspense } from "react";
import { Tags } from "lucide-react";
import { showConfirmToast } from "@/utils/confirmLogoutToast";
import axios from "axios";
import toast from "react-hot-toast";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/Skeleton";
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
  const [savingStore, setSavingStore] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [openCategoriesTrigger, setOpenCategoriesTrigger] = useState(0);
  const [hasUnsavedCreateDraft, setHasUnsavedCreateDraft] = useState(false);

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

  useEffect(() => {
    if (storeId || !hasUnsavedCreateDraft) return;
    let allowReload = false;

    const handleBeforeUnload = (e) => {
      if (allowReload) return;
      e.preventDefault();
      e.returnValue = "";
    };

    const handleKeyDown = (e) => {
      const isReloadKey =
        e.key === "F5" ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r");
      if (!isReloadKey) return;

      e.preventDefault();
      showConfirmToast({
        id: "confirm-reload-store-create",
        title: "Reload page?",
        warning:
          "You have unsaved entries or uploaded images. Reloading will discard them.",
        confirmLabel: "Reload Page",
        confirmVariant: "danger",
        onConfirm: () => {
          allowReload = true;
          if (typeof window !== "undefined") window.__cgUnsavedStoreCreate = false;
          window.location.reload();
        },
      });
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [storeId, hasUnsavedCreateDraft]);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;
    if (!storeId && hasUnsavedCreateDraft) {
      showConfirmToast({
        id: "confirm-discard-store-create-tab",
        title: "Discard unsaved store details?",
        warning:
          "You have unsaved entries or uploaded images. Switching tabs will discard them.",
        confirmLabel: "Discard & Switch",
        confirmVariant: "danger",
        onConfirm: () => {
          setHasUnsavedCreateDraft(false);
          if (typeof window !== "undefined") window.__cgUnsavedStoreCreate = false;
          setActiveTab(nextTab);
        },
      });
      return;
    }
    setActiveTab(nextTab);
  };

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
      setSavingSettings(true);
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
    } finally {
      setSavingSettings(false);
    }
  };

  useEffect(() => {
    if (backendUrl && token) {
      fetchMyStore();
    }
  }, [backendUrl, token]);

  // Fetch store settings when storeId is available and not yet loaded.
  useEffect(() => {
    if (!storeId || !backendUrl || !token) {
      setStoreSettings(null);
      return;
    }
    if (storeSettings === null) {
      fetchStoreSettings(storeId);
    }
  }, [storeId, storeSettings, backendUrl, token]);

  // Create a new store or update the existing store.
  const handleSaveStore = async (
    form,
    initialSettingsPayload = null,
    pendingMedia = null
  ) => {
    try {
      setSavingStore(true);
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

      if (!storeId && savedStore?.store_id) {
        if (pendingMedia?.logoFile) {
          try {
            const logoFd = new FormData();
            logoFd.append("file", pendingMedia.logoFile);
            const { data: logoRes } = await axios.post(
              `${backendUrl}/api/upload/stores/${savedStore.store_id}/logo`,
              logoFd,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            if (logoRes?.success && logoRes.data?.url) {
              setStore((prev) =>
                prev ? { ...prev, logoUrl: logoRes.data.url } : prev
              );
            }
          } catch (logoErr) {
            console.error("Initial Store Logo Upload Error:", logoErr);
            toast.error("Store created, but logo upload failed. Please try uploading again.");
          }
        }

        if (pendingMedia?.bannerFile) {
          try {
            const bannerFd = new FormData();
            bannerFd.append("file", pendingMedia.bannerFile);
            const { data: bannerRes } = await axios.post(
              `${backendUrl}/api/upload/stores/${savedStore.store_id}/banner`,
              bannerFd,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            if (bannerRes?.success && bannerRes.data?.url) {
              setStoreSettings((prev) =>
                prev ? { ...prev, banner_image_url: bannerRes.data.url } : prev
              );
            }
          } catch (bannerErr) {
            console.error("Initial Store Banner Upload Error:", bannerErr);
            toast.error("Store created, but banner upload failed. Please try uploading again.");
          }
        }
      }

      if (!storeId && savedStore?.store_id && initialSettingsPayload) {
        try {
          const paymentMethods = Object.entries(
            initialSettingsPayload.paymentMethods || {}
          )
            .filter(([, enabled]) => enabled)
            .map(([key]) => key);

          await axios.put(
            `${backendUrl}/api/store/${savedStore.store_id}/settings`,
            {
              status: initialSettingsPayload.status || "Draft",
              isOpen: initialSettingsPayload.isOpen ?? true,
              bannerTitle: initialSettingsPayload.bannerTitle ?? "",
              bannerSubtitle: initialSettingsPayload.bannerSubtitle ?? "",
              announcementEnabled: Boolean(initialSettingsPayload.announcementEnabled),
              announcementText: initialSettingsPayload.announcementText ?? "",
              about: savedStore.about || "",
              openingHours: initialSettingsPayload.hours || {},
              deliveryAvailable: initialSettingsPayload.deliveryAvailable ?? true,
              pickupAvailable: initialSettingsPayload.pickupAvailable ?? true,
              deliveryCharge: Number(initialSettingsPayload.deliveryCharge || 0),
              freeDeliveryThreshold:
                initialSettingsPayload.freeDeliveryThreshold === ""
                  ? null
                  : Number(initialSettingsPayload.freeDeliveryThreshold),
              deliveryNotes: initialSettingsPayload.deliveryNotes || "",
              currency: initialSettingsPayload.currency || "INR",
              paymentMethods,
              contact: initialSettingsPayload.contact || {},
              seoTitle: initialSettingsPayload.seoTitle || "",
              seoDescription: initialSettingsPayload.seoDescription || "",
            },
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );
          await fetchStoreSettings(savedStore.store_id, { silent: true });
        } catch (settingsErr) {
          console.error("Initial Store Settings Save Error:", settingsErr);
        }
      }

      refreshMyStores({ force: true });

      toast.success(response.data.message);
    } catch (error) {
      console.error("Save Store Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Unable to save your store."
      );
    } finally {
      setSavingStore(false);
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

                <div className="flex shrink-0 items-center gap-2.5">
                  {activeTab === "products" && storeId && (
                    <button
                      type="button"
                      onClick={() => setOpenCategoriesTrigger((c) => c + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-600"
                    >
                      <Tags className="h-3.5 w-3.5" />
                      Manage Categories
                    </button>
                  )}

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
              </div>

              <StoreTabs
                activeTab={activeTab}
                onTabChange={handleTabChange}
              />
            </div>

            {activeTab === "information" && (
              loading ? (
                <div className="space-y-5 rounded-2xl border border-ink/10 p-6 dark:border-paper/10">
                  <Skeleton className="h-6 w-44" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Skeleton className="h-11 rounded-xl" />
                    <Skeleton className="h-11 rounded-xl" />
                    <Skeleton className="h-11 rounded-xl" />
                    <Skeleton className="h-11 rounded-xl" />
                  </div>
                  <Skeleton className="h-24 rounded-xl" />
                </div>
              ) : (
                <StoreInformation
                  store={store}
                  storeId={storeId}
                  storeStatus={storeStatus}
                  backendUrl={backendUrl}
                  token={token}
                  saving={savingStore}
                  onUnsavedChange={setHasUnsavedCreateDraft}
                  initialSettings={storeSettings}
                  savingSettings={savingSettings}
                  onSaveSettings={handleSaveStoreSettings}
                  onBannerUploaded={(url) =>
                    setStoreSettings((prev) =>
                      prev ? { ...prev, banner_image_url: url } : prev
                    )
                  }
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
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="rounded-2xl border border-ink/10 p-4 dark:border-paper/10">
                      <Skeleton className="h-36 w-full rounded-xl" />
                      <Skeleton className="mt-3 h-4 w-2/3" />
                      <Skeleton className="mt-2 h-4 w-1/3" />
                    </div>
                  ))}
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
                    openCategoriesTrigger={openCategoriesTrigger}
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
                    saving={savingSettings}
                    onSave={handleSaveStoreSettings}
                    onStoreDeleted={() => {
                      setStore(null);
                      setStoreId(null);
                      setStoreSettings(null);
                      setStoreStatus("Draft");
                      setActiveTab("information");
                      refreshMyStores({ force: true });
                    }}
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
