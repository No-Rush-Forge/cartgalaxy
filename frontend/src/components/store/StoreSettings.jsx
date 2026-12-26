import { useState, useEffect, useRef } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Image as ImageIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Toggle from "@/components/ui/Toggle";
import { ImageUploadHelp } from "@/components/ImageUploadHelp";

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

      {/* Hero Section */}
      <SettingsCard title="Hero Section" description="The banner shown at the top of your public store.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Banner Title">
            <input className={inputClass} maxLength={100} value={settings.bannerTitle} onChange={(e) => set("bannerTitle", e.target.value)} />
          </Field>
          <Field label="Banner Subtitle">
            <input
              className={inputClass}
              maxLength={150}
              value={settings.bannerSubtitle}
              onChange={(e) => set("bannerSubtitle", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Banner Image">
          <div className="flex flex-wrap items-center gap-4">

            {/* Banner Preview */}
            <div className="flex h-20 w-32 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-ink/15 bg-ink/[0.03] text-ink/30 dark:border-paper/15 dark:bg-paper/5 dark:text-paper/25">

              {bannerImage ? (
                <img
                  src={bannerImage}
                  alt="Store banner preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-6 w-6" strokeWidth={1.5} />
              )}

            </div>

            {/* Hidden File Input */}
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleBannerUpload}
            />

            {/* Upload Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={bannerUploading}
              onClick={() => bannerInputRef.current?.click()}
            >
              {bannerUploading ? "Uploading..." : "Upload Banner"}
            </Button>

          </div>

          <ImageUploadHelp
            preset="banner"
            open={bannerHelpOpen}
            onOpenChange={setBannerHelpOpen}
            validationError={bannerValidationError}
            onClearError={() => setBannerValidationError("")}
            className="mt-2.5"
          />
        </Field>
        <div className="space-y-3 border-t border-ink/8 pt-4 dark:border-paper/10">
          <Toggle
            checked={settings.announcementEnabled}
            onChange={handleAnnouncementToggle}
            loading={announcementUpdating}
            disabled={announcementUpdating}
            label="Show Announcement Strip on Storefront"
            description={
              announcementUpdating
                ? "Updating announcement settings..."
                : undefined
            }
          />
          {settings.announcementEnabled && (
            <Field label="Announcement Text (Max 160 characters)">
              <input
                className={inputClass}
                maxLength={160}
                value={settings.announcementText}
                onChange={(e) => set("announcementText", e.target.value)}
                placeholder="e.g. Free delivery on orders above ₹499 | Same-day dispatch"
              />
            </Field>
          )}
        </div>
      </SettingsCard>

      {/* About */}
      <SettingsCard title="About Section">
        <textarea
          className={`${inputClass} min-h-[120px] resize-y`}
          value={settings.about}
          onChange={(e) => set("about", e.target.value)}
        />
      </SettingsCard>

      <div className="flex justify-end">
        <Button onClick={() => onSave?.(settings)}>Save Hero &amp; About</Button>
      </div>

      {/* Business Hours */}
      <SettingsCard title="Business Hours">
        <div className="space-y-2.5">
          {DAYS.map((day) => {
            const dayHours = settings.hours[day];
            return (
              <div
                key={day}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-ink/8 px-4 py-3 dark:border-paper/10"
              >
                <span className="w-24 shrink-0 text-sm font-medium text-ink dark:text-paper">{day}</span>
                {dayHours.closed ? (
                  <span className="text-sm text-ink-light dark:text-paper/55">Closed</span>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      className={`${inputClass} w-auto`}
                      value={dayHours.open}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          hours: { ...prev.hours, [day]: { ...prev.hours[day], open: e.target.value } },
                        }))
                      }
                    />
                    <span className="text-ink-light dark:text-paper/55">to</span>
                    <input
                      type="time"
                      className={`${inputClass} w-auto`}
                      value={dayHours.close}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          hours: { ...prev.hours, [day]: { ...prev.hours[day], close: e.target.value } },
                        }))
                      }
                    />
                  </div>
                )}
                <label className="ml-auto flex items-center gap-2 text-xs text-ink-light dark:text-paper/55">
                  <input
                    type="checkbox"
                    checked={dayHours.closed}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        hours: { ...prev.hours, [day]: { ...prev.hours[day], closed: e.target.checked } },
                      }))
                    }
                    className="h-4 w-4 rounded border-ink/20 text-teal-500 focus:ring-teal-500 dark:border-paper/25"
                  />
                  Closed
                </label>
              </div>
            );
          })}
        </div>
      </SettingsCard>

      <div className="flex justify-end">
        <Button onClick={() => onSave?.(settings)}>Save Business Hours</Button>
      </div>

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
    type="number"
    inputMode="decimal"
    min="0"
    max="999999.99"
    step="0.01"
    className={inputClass}
    value={settings.deliveryCharge}
    onChange={(e) => set("deliveryCharge", e.target.value)}
  />
</Field>

<Field label="Free Delivery Over This Price">
  <input
    type="number"
    inputMode="decimal"
    min="0"
    max="9999999.99"
    step="0.01"
    className={inputClass}
    value={settings.freeDeliveryThreshold}
    onChange={(e) => set("freeDeliveryThreshold", e.target.value)}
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
            onSave?.(settings);
          }}
        >
          Save Delivery, Currency &amp; Payments
        </Button>
      </div>

      {/* Contact Links */}
      <SettingsCard title="Contact Links">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="WhatsApp Number">
            <input
              type="tel"
              inputMode="tel"
              maxLength={20}
              className={inputClass}
              value={settings.contact.whatsapp}
              onChange={(e) => setNested("contact", "whatsapp", e.target.value)}
              placeholder="+91 00000 00000"
            />
          </Field>
          <Field label="Instagram">
            <input
              className={inputClass}
              maxLength={200}
              value={settings.contact.instagram}
              onChange={(e) => setNested("contact", "instagram", e.target.value)}
              placeholder="instagram.com/yourstore"
            />
          </Field>
          <Field label="Facebook">
            <input
              className={inputClass}
              maxLength={200}
              value={settings.contact.facebook}
              onChange={(e) => setNested("contact", "facebook", e.target.value)}
              placeholder="facebook.com/yourstore"
            />
          </Field>
          <Field label="Website">
            <input
              type="url"
              inputMode="url"
              maxLength={255}
              className={inputClass}
              value={settings.contact.website}
              onChange={(e) => setNested("contact", "website", e.target.value)}
              placeholder="www.yourstore.com"
            />
          </Field>
          <Field label="YouTube">
            <input
              className={inputClass}
              maxLength={200}
              value={settings.contact.youtube}
              onChange={(e) => setNested("contact", "youtube", e.target.value)}
              placeholder="youtube.com/@yourstore"
            />
          </Field>
        </div>
      </SettingsCard>

      {/* SEO */}
      <SettingsCard title="SEO">
        <Field label="Store Title">
          <input className={inputClass} maxLength={70} value={settings.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} />
        </Field>
        <Field label="Meta Description">
          <textarea
            className={`${inputClass} min-h-[80px] resize-y`}
            maxLength={160}
            value={settings.seoDescription}
            onChange={(e) => set("seoDescription", e.target.value)}
          />
        </Field>
      </SettingsCard>

      <div className="flex justify-end">
        <Button onClick={() => onSave?.(settings)}>Save Contact &amp; SEO</Button>
      </div>
    </div>
  );
}
