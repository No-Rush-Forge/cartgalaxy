import { useContext, useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { Image as ImageIcon, Lock, Trash2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Toggle from "@/components/ui/Toggle";
import { ImageUploadHelp } from "@/components/ImageUploadHelp";
import { AuthContext } from "@/context/AuthContext";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { sanitizeDecimal } from "@/utils/inputSanitizers";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const CURRENCIES = [
  { code: "INR", label: "₹ INR" },
  { code: "USD", label: "$ USD" },
  { code: "AED", label: "AED" },
];

const INITIAL_SETTINGS = {
  status: "Draft",
  isOpen: true,
  bannerTitle: "",
  bannerSubtitle: "",
  announcementEnabled: false,
  announcementText: "",
  about: "",
  hours: DAYS.reduce((acc, day) => {
    acc[day] = { open: "09:00", close: "19:00", closed: day === "Sunday" };
    return acc;
  }, {}),
  deliveryAvailable: true,
  pickupAvailable: true,
  deliveryCharge: "0",
  freeDeliveryThreshold: "",
  deliveryNotes: "",
  currency: "INR",
  paymentMethods: { cash: true, upi: true, bankTransfer: false, cod: false },
  contact: { whatsapp: "", instagram: "", facebook: "", website: "", youtube: "" },
  seoTitle: "",
  seoDescription: "",
};

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50";

function Field({ label, className = "", children }) {
  return (
    <div className={className}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}


function SettingsCard({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}

export function StoreSettings({
  onSave,
  onStoreDeleted,
  saving = false,
  onStatusChange,
  onBannerUploaded,
  initialSettings,
  storeId,
  backendUrl,
  token,
}) {
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [isOpenUpdating, setIsOpenUpdating] = useState(false);
  const [announcementUpdating, setAnnouncementUpdating] = useState(false);

  const [bannerImage, setBannerImage] = useState("");
  const [bannerUploading, setBannerUploading] = useState(false);
  const [bannerHelpOpen, setBannerHelpOpen] = useState(false);
  const [bannerValidationError, setBannerValidationError] = useState("");

  const {
    getUserPreferences,
    updateUserPreferences,
    subscription,
    fetchSubscriptionData,
  } = useContext(AuthContext);
  const navigate = useNavigate();
  const [pushNotifications, setPushNotifications] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeletingStore, setIsDeletingStore] = useState(false);
  const hasPushAccess = Boolean(subscription?.hasPushNotifications);

  useEscapeKey(isDeleteDialogOpen && !isDeletingStore, () =>
    setIsDeleteDialogOpen(false)
  );

  const handleConfirmDeleteStore = async () => {
    if (!storeId || !backendUrl || !token || isDeletingStore) return;
    if (!deletePassword.trim()) {
      toast.error("Please enter your current password.");
      return;
    }
    setIsDeletingStore(true);
    try {
      const { data } = await axios.delete(`${backendUrl}/api/store/${storeId}`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { password: deletePassword },
      });
      if (data?.success) {
        toast.success(data.message || "Store deleted permanently.");
        setIsDeleteDialogOpen(false);
        setDeletePassword("");
        onStoreDeleted?.();
      } else {
        toast.error(data?.message || "Unable to delete store.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to delete store.");
    } finally {
      setIsDeletingStore(false);
    }
  };

  useEffect(() => {
    if (!backendUrl || !token) return;
    let active = true;
    Promise.all([
      getUserPreferences?.().catch(() => null),
      subscription ? Promise.resolve(subscription) : fetchSubscriptionData?.(),
    ]).then(([prefs]) => {
      if (!active) return;
      if (prefs) {
        setPushNotifications(Boolean(prefs.push_notifications));
      }
    });
    return () => {
      active = false;
    };
  }, [backendUrl, token, subscription]);

  const handleTogglePush = async (nextVal) => {
    if (pushBusy) return;
    if (nextVal && !hasPushAccess) {
      toast.error("Push Notifications are available on Paid Plans. Upgrade in Subscriptions.");
      return;
    }
    setPushBusy(true);
    try {
      if (nextVal && typeof Notification !== "undefined" && Notification.permission === "default") {
        await Notification.requestPermission();
      }
      const res = await updateUserPreferences?.({ push_notifications: nextVal });
      if (res?.success) {
        setPushNotifications(nextVal);
        toast.success(nextVal ? "Push notifications enabled" : "Push notifications disabled");
      }
    } finally {
      setPushBusy(false);
    }
  };

  const bannerInputRef = useRef(null);

  // Load settings received from the backend.
  useEffect(() => {
    if (!initialSettings) return;

    const savedPaymentMethods = initialSettings.payment_methods || [];

    setSettings({
      ...INITIAL_SETTINGS,

      status: initialSettings.status ?? INITIAL_SETTINGS.status,
      isOpen: initialSettings.is_open ?? INITIAL_SETTINGS.isOpen,

      bannerTitle:
        initialSettings.banner_title ?? INITIAL_SETTINGS.bannerTitle,

      bannerSubtitle:
        initialSettings.banner_subtitle ?? INITIAL_SETTINGS.bannerSubtitle,

      announcementEnabled:
        initialSettings.announcement_enabled ?? INITIAL_SETTINGS.announcementEnabled,

      announcementText:
        initialSettings.announcement_text ?? INITIAL_SETTINGS.announcementText,

      about: initialSettings.about ?? INITIAL_SETTINGS.about,

      hours: {
        ...INITIAL_SETTINGS.hours,
        ...(initialSettings.opening_hours || {}),
      },

      deliveryAvailable:
        initialSettings.delivery_enabled ?? INITIAL_SETTINGS.deliveryAvailable,

      pickupAvailable:
        initialSettings.pickup_enabled ?? INITIAL_SETTINGS.pickupAvailable,

      deliveryCharge:
  String(initialSettings.delivery_charge ?? INITIAL_SETTINGS.deliveryCharge),

freeDeliveryThreshold:
  initialSettings.free_delivery_threshold != null
    ? String(initialSettings.free_delivery_threshold)
    : "",

deliveryNotes:
  initialSettings.delivery_notes ?? INITIAL_SETTINGS.deliveryNotes,

      currency: initialSettings.currency ?? INITIAL_SETTINGS.currency,

      paymentMethods: {
        cash: savedPaymentMethods.includes("cash"),
        upi: savedPaymentMethods.includes("upi"),
        bankTransfer: savedPaymentMethods.includes("bankTransfer"),
        cod: savedPaymentMethods.includes("cod"),
      },

      contact: {
        ...INITIAL_SETTINGS.contact,
        ...(initialSettings.contact_links || {}),
      },

      seoTitle: initialSettings.seo_title ?? INITIAL_SETTINGS.seoTitle,

      seoDescription:
        initialSettings.seo_description ?? INITIAL_SETTINGS.seoDescription,
    });
    setBannerImage(initialSettings.banner_image_url || "");
  }, [initialSettings]);

  const set = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));
  // Upload store banner image.
  const handleBannerUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!storeId) {
      toast.error("Please save your store information first.");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      const msg = "Only JPG, PNG and WEBP images are allowed.";
      toast.error(msg);
      setBannerValidationError(msg);
      setBannerHelpOpen(true);
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      const msg = "Banner image size must not exceed 2 MB.";
      toast.error(msg);
      setBannerValidationError(msg);
      setBannerHelpOpen(true);
      event.target.value = "";
      return;
    }

    setBannerValidationError("");

    try {
      setBannerUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post(
        `${backendUrl}/api/upload/stores/${storeId}/banner`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setBannerImage(response.data.data.url);
      onBannerUploaded?.(response.data.data.url);

      toast.success("Banner uploaded successfully.");
    } catch (error) {
      console.error("Banner Upload Error:", error);

      toast.error(
        error.response?.data?.message || "Unable to upload banner."
      );
    } finally {
      setBannerUploading(false);

      if (bannerInputRef.current) {
        bannerInputRef.current.value = "";
      }
    }
  };
  const setNested = (group, key, value) =>
    setSettings((prev) => ({ ...prev, [group]: { ...prev[group], [key]: value } }));

  const handleStatusSelect = async (nextStatus) => {
    if (statusUpdating || settings.status === nextStatus) return;

    const previousStatus = settings.status;
    const nextSettings = { ...settings, status: nextStatus };

    setSettings(nextSettings);

    if (!onStatusChange) return;

    try {
      setStatusUpdating(true);
      const ok = await onStatusChange(nextSettings, nextStatus);
      if (ok === false) {
        setSettings((prev) => ({ ...prev, status: previousStatus }));
      }
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleOpenForOrdersToggle = async (nextVal) => {
    if (isOpenUpdating) return;

    const previousVal = settings.isOpen;
    const nextSettings = { ...settings, isOpen: nextVal };

    setSettings(nextSettings);

    if (!onSave) return;

    try {
      setIsOpenUpdating(true);
      const ok = await onSave(
        nextSettings,
        nextVal
          ? "Store is now open for orders."
          : "Store is now closed for orders."
      );
      if (ok === false) {
        setSettings((prev) => ({ ...prev, isOpen: previousVal }));
      }
    } finally {
      setIsOpenUpdating(false);
    }
  };

  const handleAnnouncementToggle = async (nextVal) => {
    if (announcementUpdating) return;

    const previousVal = settings.announcementEnabled;
    const nextSettings = { ...settings, announcementEnabled: nextVal };

    setSettings(nextSettings);

    if (!onSave) return;

    try {
      setAnnouncementUpdating(true);
      const ok = await onSave(
        nextSettings,
        nextVal
          ? "Announcement strip enabled."
          : "Announcement strip hidden."
      );
      if (ok === false) {
        setSettings((prev) => ({ ...prev, announcementEnabled: previousVal }));
      }
    } finally {
      setAnnouncementUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Store Status */}
      <SettingsCard title="Store Status" description="Control whether your store is live and taking orders.">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex gap-2">
            {["Draft", "Published"].map((option) => (
              <button
                key={option}
                type="button"
                disabled={statusUpdating}
                onClick={() => handleStatusSelect(option)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${settings.status === option
                  ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                  : "border border-ink/10 text-ink/60 hover:bg-ink/5 dark:border-paper/15 dark:text-paper/60 dark:hover:bg-paper/10"
                  }`}
              >
                {option}
              </button>
            ))}
          </div>
          <Toggle
            checked={settings.isOpen}
            onChange={handleOpenForOrdersToggle}
            loading={isOpenUpdating}
            disabled={isOpenUpdating || statusUpdating}
            label="Open for orders"
          />
        </div>
      </SettingsCard>

      {/* Delivery */}
      <SettingsCard title="Delivery">
        <div className="flex flex-wrap gap-8">
          <Toggle
            checked={settings.deliveryAvailable}
            onChange={(val) => set("deliveryAvailable", val)}
            label="Delivery Available"
          />
          <Toggle
            checked={settings.pickupAvailable}
            onChange={(val) => set("pickupAvailable", val)}
            label="Pickup Available"
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Delivery Charge *">
  <input
    type="text"
    inputMode="decimal"
    maxLength={9}
    className={inputClass}
    value={settings.deliveryCharge}
    onChange={(e) => set("deliveryCharge", sanitizeDecimal(e.target.value, 6, 2))}
  />
</Field>

<Field label="Free Delivery Over This Price">
  <input
    type="text"
    inputMode="decimal"
    maxLength={10}
    className={inputClass}
    value={settings.freeDeliveryThreshold}
    onChange={(e) =>
      set("freeDeliveryThreshold", sanitizeDecimal(e.target.value, 7, 2))
    }
    placeholder="Example: 999"
  />
  <p className="mt-1.5 text-xs text-ink-light dark:text-paper/50">
    Customers get free delivery when their product subtotal reaches this amount.
    Leave empty or enter 0 to disable free delivery.
  </p>
</Field>
          <Field label="Delivery Notes">
            <input
              className={inputClass}
              maxLength={250}
              value={settings.deliveryNotes}
              onChange={(e) => set("deliveryNotes", e.target.value)}
            />
          </Field>
        </div>
      </SettingsCard>

      {/* Currency */}
      <SettingsCard title="Currency">
        <Field label="Store Currency" className="max-w-xs">
          <select className={inputClass} value={settings.currency} onChange={(e) => set("currency", e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </SettingsCard>

      {/* Payment Methods */}
      <SettingsCard title="Payment Methods" description="Payments are handled offline. No payment gateway integration.">
        <div className="flex flex-wrap gap-6">
          {[
            { key: "cash", label: "Cash" },
            { key: "upi", label: "UPI" },
            { key: "bankTransfer", label: "Bank Transfer" },
            { key: "cod", label: "COD (Cash on Delivery)" },
          ].map((method) => (
            <label key={method.key} className="flex items-center gap-2.5 text-sm font-medium text-ink dark:text-paper">
              <input
                type="checkbox"
                checked={settings.paymentMethods[method.key]}
                onChange={(e) => setNested("paymentMethods", method.key, e.target.checked)}
                className="h-4 w-4 rounded border-ink/20 text-teal-500 focus:ring-teal-500 dark:border-paper/25"
              />
              {method.label}
            </label>
          ))}
        </div>
      </SettingsCard>

      <div className="flex justify-end">
        <Button
          disabled={saving}
          onClick={() => {
            const charge = Number(settings.deliveryCharge);
            if (
              settings.deliveryCharge === "" ||
              !Number.isFinite(charge) ||
              charge < 0
            ) {
              toast.error("Please enter a valid delivery charge (0 or more).");
              return;
            }

            const savedPayment = {
              cash: Boolean(initialSettings?.payment_methods?.cash ?? true),
              upi: Boolean(initialSettings?.payment_methods?.upi ?? true),
              bankTransfer: Boolean(initialSettings?.payment_methods?.bankTransfer ?? false),
              cod: Boolean(initialSettings?.payment_methods?.cod ?? false),
            };
            const savedFreeThreshold =
              initialSettings?.free_delivery_threshold !== null &&
              initialSettings?.free_delivery_threshold !== undefined
                ? String(initialSettings.free_delivery_threshold)
                : "";

            const hasChanges =
              Boolean(settings.deliveryAvailable) !== Boolean(initialSettings?.delivery_enabled ?? true) ||
              Boolean(settings.pickupAvailable) !== Boolean(initialSettings?.pickup_enabled ?? true) ||
              String(settings.deliveryCharge ?? "0") !== String(initialSettings?.delivery_charge ?? "0") ||
              String(settings.freeDeliveryThreshold ?? "") !== savedFreeThreshold ||
              String(settings.deliveryNotes ?? "") !== String(initialSettings?.delivery_notes ?? "") ||
              String(settings.currency || "INR") !== String(initialSettings?.currency || "INR") ||
              JSON.stringify(settings.paymentMethods) !== JSON.stringify(savedPayment);

            if (!hasChanges) {
              toast("No changes to save in Delivery, Currency & Payments.");
              return;
            }

            onSave?.(settings);
          }}
        >
          {saving ? "Saving..." : "Save Delivery, Currency & Payments"}
        </Button>
      </div>

      {/* SEO */}
      <SettingsCard title="SEO">
        <Field label="Store Title">
          <input
            className={inputClass}
            maxLength={60}
            value={settings.seoTitle}
            onChange={(e) => set("seoTitle", e.target.value)}
          />
          <p className="mt-1 text-right text-xs text-ink/45 dark:text-paper/45">
            {(settings.seoTitle || "").length}/60
          </p>
        </Field>
        <Field label="Meta Description">
          <textarea
            className={`${inputClass} min-h-[80px] resize-y`}
            maxLength={160}
            value={settings.seoDescription}
            onChange={(e) => set("seoDescription", e.target.value)}
          />
          <p className="mt-1 text-right text-xs text-ink/45 dark:text-paper/45">
            {(settings.seoDescription || "").length}/160
          </p>
        </Field>
      </SettingsCard>

      <div className="flex justify-end">
        <Button
          onClick={() => {
            const hasSeoChanges =
              (settings.seoTitle || "") !== (initialSettings?.seo_title ?? "") ||
              (settings.seoDescription || "") !== (initialSettings?.seo_description ?? "");
            if (!hasSeoChanges) {
              toast("No changes to save in SEO.");
              return;
            }
            onSave?.(settings);
          }}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save Contact & SEO"}
        </Button>
      </div>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Receive instant real-time alerts on your device when new orders arrive.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hasPushAccess ? (
            <Toggle
              checked={pushNotifications}
              onChange={handleTogglePush}
              loading={pushBusy}
              disabled={pushBusy}
              label="Push Notifications"
              description={
                pushBusy
                  ? "Updating notification settings..."
                  : "Real-time alerts on your device for new orders and subscription updates."
              }
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 bg-ink/[0.02] p-4 dark:border-paper/10 dark:bg-paper/[0.02]">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-500" />
                <div>
                  <p className="text-sm font-semibold text-ink dark:text-paper">
                    Push Notifications (Paid Plan Feature)
                  </p>
                  <p className="mt-0.5 text-xs text-ink-light dark:text-paper/60">
                    Upgrade to any Paid Plan to receive instant real-time push
                    alerts on your device for new orders.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => navigate("/subscription")}
              >
                View Plans
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card>
        <CardHeader>
          <CardTitle>Danger Zone</CardTitle>
          <CardDescription>
            This action is permanent — proceed with care.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              className="border-red-300 text-red-600 hover:border-red-400 hover:bg-red-50 hover:text-red-700 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
              onClick={() => {
                setDeletePassword("");
                setIsDeleteDialogOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete Store
            </Button>
          </div>
        </CardContent>
      </Card>

      {isDeleteDialogOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
          onClick={() => !isDeletingStore && setIsDeleteDialogOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-700 dark:bg-gray-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-full bg-red-100 p-3 dark:bg-red-500/10">
                <Trash2 className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Delete Store
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Permanent store deletion
                </p>
              </div>
            </div>

            <p className="mb-3 text-sm leading-6 text-gray-600 dark:text-gray-300">
              Are you sure you want to permanently delete this store? This action cannot be undone.
            </p>
            <ul className="mb-4 list-disc space-y-1 pl-5 text-xs leading-5 text-gray-600 dark:text-gray-300">
              <li>Your store profile, URL, settings, logo, and banner will be deleted.</li>
              <li>All categories, products, and product images will be permanently removed.</li>
              <li>All orders, active customer carts, and store analytics will be deleted.</li>
              <li>Your CartGalaxy account and subscription plan will remain intact.</li>
            </ul>

            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-200">
              Enter your current password <span className="text-teal-500">*</span>
            </label>

            <input
              type="password"
              maxLength={128}
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
              disabled={isDeletingStore}
              className="mb-5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />

            <div className="flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeleteDialogOpen(false)}
                disabled={isDeletingStore}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmDeleteStore}
                disabled={isDeletingStore || !deletePassword.trim()}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {isDeletingStore ? "Deleting..." : "Permanently Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
