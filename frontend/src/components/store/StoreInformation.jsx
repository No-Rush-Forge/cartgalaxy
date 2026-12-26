import { useRef, useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import QRCode from "qrcode";
import toast from "react-hot-toast";
import { AuthContext } from "@/context/AuthContext";
import {
  Upload,
  Copy,
  QrCode,
  Download,
  Store as StoreIcon,
  Share2,
  Lock,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Toggle from "@/components/ui/Toggle";
import { ImageUploadHelp } from "@/components/ImageUploadHelp";
import {
  disableBrowserPush,
  enableBrowserPush,
  isPushSupported,
} from "@/utils/pushNotifications";
import {
  COUNTRY_PHONE_CODES,
  DEFAULT_COUNTRY_DIAL_CODE,
  combinePhoneWithCountryCode,
  getCountryPhoneConfig,
  parsePhoneWithCountryCode,
} from "@/utils/phoneFormat";

const EMPTY_STORE = {
  logoInitials: "",
  businessName: "",
  businessCategory: "",
  businessPhone: "",
  businessEmail: "",
  shortDescription: "",
  aboutBusiness: "",
  country: "",
  state: "",
  city: "",
  address: "",
  postalCode: "",
  customUrl: "",
};

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

function Field({ label, required, className = "", children }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50">
        {label} {required && <span className="text-teal-500">*</span>}
      </label>
      {children}
    </div>
  );
}

const StoreInformation = ({
  store,
  storeId,
  storeStatus,
  backendUrl,
  token,
  onSave,
  onCancel,
  onLogoUploaded,
}) => {
  const [form, setForm] = useState({ ...EMPTY_STORE, ...(store || {}) });
  const [phoneCountryCode, setPhoneCountryCode] = useState(
    () => parsePhoneWithCountryCode(store?.businessPhone).dialCode
  );
  const [copied, setCopied] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [slugAvailability, setSlugAvailability] = useState({
    status: "idle",
    message: "",
  });

  const {
    setStoreLogoUrl,
    getUserPreferences,
    updateUserPreferences,
    subscription,
    fetchSubscriptionData,
  } = useContext(AuthContext);
  const navigate = useNavigate();

  const [pushNotifications, setPushNotifications] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const hasPushAccess = Boolean(subscription?.hasPushNotifications);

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
      toast.error(
        "Push notifications are available on Paid Plans only. Upgrade in Subscriptions."
      );
      return;
    }

    if (nextVal) {
      if (!isPushSupported()) {
        toast.error("Push notifications are not supported on this browser.");
        return;
      }
      try {
        setPushBusy(true);
        await enableBrowserPush({ backendUrl, token });
        await updateUserPreferences?.({ push_notifications: true });
        setPushNotifications(true);
        toast.success("Push notifications enabled on this device.");
      } catch (err) {
        setPushNotifications(false);
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            "Unable to enable push notifications."
        );
      } finally {
        setPushBusy(false);
      }
    } else {
      try {
        setPushBusy(true);
        await disableBrowserPush({ backendUrl, token });
        await updateUserPreferences?.({ push_notifications: false });
        setPushNotifications(false);
        toast.success("Push notifications disabled.");
      } catch (err) {
        toast.error(
          err?.response?.data?.message || "Unable to disable push notifications."
        );
      } finally {
        setPushBusy(false);
      }
    }
  };
  const logoInputRef = useRef(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoHelpOpen, setLogoHelpOpen] = useState(false);
  const [logoValidationError, setLogoValidationError] = useState("");

  useEffect(() => {
    setLogoPreview(store?.logoUrl || "");
  }, [store?.logoUrl]);

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!storeId) {
      toast.error("Please save your store information first.");
      event.target.value = "";
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      const msg = "Only JPG, PNG and WEBP images are allowed.";
      toast.error(msg);
      setLogoValidationError(msg);
      setLogoHelpOpen(true);
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      const msg = "Image size must not exceed 2 MB.";
      toast.error(msg);
      setLogoValidationError(msg);
      setLogoHelpOpen(true);
      event.target.value = "";
      return;
    }

    setLogoValidationError("");

    try {
      setLogoUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const { data: result } = await axios.post(
        `${backendUrl}/api/upload/stores/${storeId}/logo`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!result.success) {
        throw new Error(result.message || "Logo upload failed.");
      }

      setLogoPreview(result.data.url);
      setStoreLogoUrl(result.data.url);
      onLogoUploaded?.(result.data.url);

      toast.success("Store logo uploaded successfully.");
    } catch (error) {
      console.error("Store logo upload error:", error);
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Unable to upload store logo."
      );
    } finally {
      setLogoUploading(false);
      event.target.value = "";
    }
  };

  useEffect(() => {
    const merged = { ...EMPTY_STORE, ...(store || {}) };
    const parsed = parsePhoneWithCountryCode(merged.businessPhone);
    setPhoneCountryCode(parsed.dialCode || DEFAULT_COUNTRY_DIAL_CODE);
    setForm({
      ...merged,
      businessPhone: parsed.localFormatted
        ? `${parsed.dialCode} ${parsed.localFormatted}`
        : "",
    });
  }, [store]);

  // Update form fields.
  const update = (key) => (e) =>
    setForm((prev) => ({
      ...prev,
      [key]: e.target.value,
    }));

  // Check Store URL availability while the user types.
  useEffect(() => {
    const slug = String(form.customUrl || "").trim().toLowerCase();
    const savedSlug = String(store?.customUrl || "").trim().toLowerCase();

    if (!slug || (storeId && slug === savedSlug)) {
      setSlugAvailability({
        status: "idle",
        message: "",
      });
      return;
    }

    if (!backendUrl || !token) {
      setSlugAvailability({
        status: "error",
        message: "Unable to check Store URL. Please log in again.",
      });
      return;
    }

    setSlugAvailability({
      status: "checking",
      message: "Checking Store URL availability...",
    });

    const controller = new AbortController();

    const timeoutId = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ slug });

        // Exclude the current store when editing.
        if (storeId) {
          params.append("storeId", storeId);
        }

        const { data: result } = await axios.get(
          `${backendUrl.replace(/\/$/, "")}/api/store/slug-availability?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        if (!result.success) {
          throw new Error(result.message || "Unable to check Store URL.");
        }

        setSlugAvailability({
          status: result.available ? "available" : "taken",
          message: result.message,
        });
      } catch (error) {
        if (
          axios.isCancel(error) ||
          error.name === "CanceledError" ||
          error.name === "AbortError"
        ) {
          return;
        }

        console.error("Store URL availability error:", error);

        setSlugAvailability({
          status: "error",
          message:
            error.response?.data?.message ||
            error.message ||
            "Unable to check Store URL.",
        });
      }
    }, 500);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [form.customUrl, store?.customUrl, backendUrl, token, storeId]);

  // Generate the actual public storefront URL.
  const storeSlug = String(form.customUrl || "").trim();

  // URL based on the saved store information.
  const savedSlug = String(store?.customUrl || "")
    .trim()
    .toLowerCase();

  // URL currently entered in the form.
  const currentFormSlug = String(form.customUrl || "")
    .trim()
    .toLowerCase();

  // Check whether the current URL has been saved.
  const isSlugUnchanged = currentFormSlug === savedSlug;

  // Sharing is allowed only for a saved, Published store.
  const canShareStore = Boolean(
    storeId &&
    savedSlug &&
    storeStatus === "Published" &&
    isSlugUnchanged
  );

  // Actual public URL used for sharing.
  const storeUrl = savedSlug
    ? `${window.location.origin}/store/${encodeURIComponent(savedSlug)}`
    : "";

  // Preview URL shown while editing the form.
  const previewStoreUrl = currentFormSlug
    ? `${window.location.origin}/store/${encodeURIComponent(currentFormSlug)}`
    : "";

  // Copy the actual storefront URL.
  const handleCopy = async () => {
    if (!canShareStore) {
      toast.error(
        storeStatus !== "Published"
          ? "Please publish your store before sharing."
          : "Please save your updated Store URL first."
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(storeUrl);

      setCopied(true);
      toast.success("Store URL copied successfully.");

      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error("Copy Store URL error:", error);
      toast.error("Unable to copy Store URL.");
    }
  };

  const handleShare = async () => {
    if (!canShareStore) {
      toast.error(
        storeStatus !== "Published"
          ? "Please publish your store before sharing."
          : "Please save your updated Store URL first."
      );
      return;
    }

    const shareData = {
      title: store?.businessName || "Our Store",
      text: `Visit ${store?.businessName || "our store"} online.`,
      url: storeUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(storeUrl);
        toast.success("Store URL copied. You can share it anywhere.");
      }
    } catch (error) {
      if (error.name === "AbortError") return;

      console.error("Share Store error:", error);
      toast.error("Unable to share Store URL.");
    }
  };

  // Generate QR code only for a saved, Published store.
  useEffect(() => {
    let isActive = true;

    if (!canShareStore) {
      setQrCode("");
      return;
    }

    QRCode.toDataURL(storeUrl, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: "H",
    })
      .then((dataUrl) => {
        if (isActive) {
          setQrCode(dataUrl);
        }
      })
      .catch((error) => {
        console.error("QR generation error:", error);

        if (isActive) {
          setQrCode("");
        }
      });

    return () => {
      isActive = false;
    };
  }, [storeUrl, canShareStore]);

  // Download generated QR code.
  const handleDownloadQr = () => {
    if (!canShareStore) {
      toast.error(
        storeStatus !== "Published"
          ? "Please publish your store before downloading its QR code."
          : "Please save your updated Store URL first."
      );
      return;
    }

    if (!qrCode) {
      toast.error("QR code is not available yet.");
      return;
    }

    const link = document.createElement("a");

    link.href = qrCode;
    link.download = `${storeSlug || "store"}-qr-code.png`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success("QR code downloaded successfully.");
  };

  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
          <CardDescription>The essentials customers see first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          <div className="flex items-center gap-4">
            {/* Hidden logo file input */}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={handleLogoUpload}
            />

            {/* Logo preview */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-teal-50 text-teal-500 dark:bg-teal-500/10 dark:text-teal-100">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Store Logo"
                  className="h-full w-full object-cover"
                />
              ) : form.logoInitials ? (
                <span className="font-display text-lg font-semibold">
                  {form.logoInitials}
                </span>
              ) : (
                <StoreIcon className="h-6 w-6" strokeWidth={1.75} />
              )}
            </div>

            {/* Upload button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => logoInputRef.current?.click()}
              disabled={logoUploading}
            >
              <Upload className="h-3.5 w-3.5" />
              {logoUploading ? "Uploading..." : "Upload Logo"}
            </Button>
          </div>

          <ImageUploadHelp
            preset="avatar"
            open={logoHelpOpen}
            onOpenChange={setLogoHelpOpen}
            validationError={logoValidationError}
            onClearError={() => setLogoValidationError("")}
          />


          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Business Name" required>
              <input
                className={inputClass}
                maxLength={120}
                value={form.businessName}
                onChange={update("businessName")}
                placeholder="e.g. Meera's Home Store"
              />
            </Field>
            <Field label="Business Category">
              <input
                className={inputClass}
                maxLength={80}
                value={form.businessCategory}
                onChange={update("businessCategory")}
                placeholder="e.g. Home Decor"
              />
            </Field>
            <Field label="Business Phone / WhatsApp Number">
              {(() => {
                const activeCountry = getCountryPhoneConfig(phoneCountryCode);
                const parsedPhone = parsePhoneWithCountryCode(
                  form.businessPhone
                );
                const localValue =
                  parsedPhone.dialCode === phoneCountryCode
                    ? parsedPhone.localFormatted
                    : "";

                return (
                  <div className="flex items-stretch gap-2">
                    <select
                      aria-label="Country code"
                      value={phoneCountryCode}
                      onChange={(e) => {
                        const nextDialCode = e.target.value;
                        setPhoneCountryCode(nextDialCode);
                        const combined = combinePhoneWithCountryCode(
                          nextDialCode,
                          localValue
                        );
                        setForm((prev) => ({
                          ...prev,
                          businessPhone: combined,
                        }));
                      }}
                      className="w-[120px] shrink-0 rounded-xl border border-ink/10 bg-paper px-2.5 py-2.5 text-sm font-medium text-ink transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:bg-night-card dark:text-paper"
                    >
                      {COUNTRY_PHONE_CODES.map((country) => (
                        <option key={country.code} value={country.dialCode}>
                          {country.code} {country.dialCode}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      className={inputClass}
                      value={localValue}
                      onChange={(e) => {
                        const combined = combinePhoneWithCountryCode(
                          phoneCountryCode,
                          e.target.value
                        );
                        setForm((prev) => ({
                          ...prev,
                          businessPhone: combined,
                        }));
                      }}
                      placeholder={activeCountry.placeholder}
                    />
                  </div>
                );
              })()}

              <p className="mt-2 text-xs text-gray-500">
                <span className="font-semibold text-green-600">
                  Important:
                </span>{" "}
                Please provide a WhatsApp-enabled number, including your
                country code. Customers can use this number to send their
                order details directly to you through WhatsApp, helping you
                receive order notifications and respond to customers faster.
              </p>
            </Field>
            <Field label="Business Email">
              <input
                className={inputClass}
                type="email"
                maxLength={254}
                value={form.businessEmail}
                onChange={update("businessEmail")}
                placeholder="you@business.com"
              />
            </Field>
          </div>

          <Field label="Short Description">
            <input
              className={inputClass}
              maxLength={180}
              value={form.shortDescription}
              onChange={update("shortDescription")}
              placeholder="One line that sums up your store"
            />
          </Field>

          <Field label="About Business">
            <textarea
              className={`${inputClass} min-h-[110px] resize-y`}
              maxLength={1500}
              value={form.aboutBusiness}
              onChange={update("aboutBusiness")}
              placeholder="Tell customers about your business…"
            />
          </Field>

          <div className="flex flex-wrap gap-3 pt-1">
            <Button
              type="button"
              onClick={() => {
                if (!form.businessName?.trim()) {
                  toast.error("Business name is required.");
                  return;
                }

                const currentSlug = String(form.customUrl || "").trim().toLowerCase();
                if (!currentSlug) {
                  toast.error("Custom Store URL is required.");
                  return;
                }
                const savedSlug = String(store?.customUrl || "").trim().toLowerCase();
                const isSavedUnchanged = Boolean(storeId && currentSlug && currentSlug === savedSlug);

                if (!isSavedUnchanged && slugAvailability.status !== "available") {
                  toast.error(
                    slugAvailability.status === "taken"
                      ? "This Store URL is already taken. Please choose another."
                      : "Please wait until your Store URL availability is confirmed."
                  );
                  return;
                }

                onSave?.(form);
              }}
              disabled={
                !(
                  slugAvailability.status === "available" ||
                  (Boolean(storeId) &&
                    Boolean(String(form.customUrl || "").trim()) &&
                    String(form.customUrl || "").trim().toLowerCase() ===
                      String(store?.customUrl || "").trim().toLowerCase())
                )
              }
            >
              Save Basic Info
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Business Address */}
      <Card>
        <CardHeader>
          <CardTitle>Business Address</CardTitle>
          <CardDescription>Address is optional — add it if customers may visit or need it for delivery.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field label="Country">
            <input className={inputClass} maxLength={100} value={form.country} onChange={update("country")} placeholder="Country" />
          </Field>
          <Field label="State">
            <input className={inputClass} maxLength={100} value={form.state} onChange={update("state")} placeholder="State" />
          </Field>
          <Field label="City">
            <input className={inputClass} maxLength={100} value={form.city} onChange={update("city")} placeholder="City" />
          </Field>
          <Field label="Postal Code">
            <input className={inputClass} inputMode="numeric" maxLength={12} value={form.postalCode} onChange={update("postalCode")} placeholder="Postal code" />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <input
              className={inputClass}
              maxLength={300}
              value={form.address}
              onChange={update("address")}
              placeholder="Street, area, landmark (optional)"
            />
          </Field>
        </CardContent>
      </Card>

      {/* Store URL */}
      <Card>
        <CardHeader>
          <CardTitle>Store URL</CardTitle>
          <CardDescription>Choose a short, memorable link for your store.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Field label="Custom Store URL" required>
            <input
              className={inputClass}
              maxLength={80}
              value={form.customUrl}
              onChange={update("customUrl")}
              placeholder="abc-fashion"
            />

            {slugAvailability.message && (
              <p
                className={`mt-2 text-xs font-medium ${slugAvailability.status === "available"
                  ? "text-green-600 dark:text-green-400"
                  : slugAvailability.status === "taken"
                    ? "text-red-600 dark:text-red-400"
                    : slugAvailability.status === "checking"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-red-600 dark:text-red-400"
                  }`}
              >
                {slugAvailability.status === "checking" && "⏳ "}
                {slugAvailability.status === "available" && "✓ "}
                {slugAvailability.status === "taken" && "✕ "}
                {slugAvailability.message}
              </p>
            )}
          </Field>
          <p className="break-all rounded-xl border border-dashed border-ink/12 bg-ink/[0.03] px-3.5 py-2.5 font-mono text-xs text-ink-light dark:border-paper/15 dark:bg-paper/5 dark:text-paper/60">
            {previewStoreUrl || "Enter a custom store URL to preview your link."}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              type="button"
              onClick={() => {
                if (!form.businessName?.trim()) {
                  toast.error("Business name is required.");
                  return;
                }

                const currentSlug = String(form.customUrl || "").trim().toLowerCase();
                if (!currentSlug) {
                  toast.error("Custom Store URL is required.");
                  return;
                }
                const savedSlug = String(store?.customUrl || "").trim().toLowerCase();
                const isSavedUnchanged = Boolean(storeId && currentSlug && currentSlug === savedSlug);

                if (!isSavedUnchanged && slugAvailability.status !== "available") {
                  toast.error(
                    slugAvailability.status === "taken"
                      ? "This Store URL is already taken. Please choose another."
                      : "Please wait until your Store URL availability is confirmed."
                  );
                  return;
                }

                onSave?.(form);
              }}
              disabled={
                !(
                  slugAvailability.status === "available" ||
                  (Boolean(storeId) &&
                    Boolean(String(form.customUrl || "").trim()) &&
                    String(form.customUrl || "").trim().toLowerCase() ===
                      String(store?.customUrl || "").trim().toLowerCase())
                )
              }
            >
              Save Store URL
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>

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

      {/* Share Store */}
      <Card>
        <CardHeader>
          <CardTitle>Share Store</CardTitle>
          <CardDescription>Send this link anywhere, or let customers scan the QR code.</CardDescription>
          <p className="text-xs text-ink-light dark:text-paper/50">
            {!storeId
              ? "Save your store information first to enable sharing."
              : storeStatus !== "Published"
                ? "Publish your store to enable copying, sharing and QR downloads."
                : !isSlugUnchanged
                  ? "Save your updated Store URL before sharing."
                  : "Your published store link and QR code are ready to share."}
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0 space-y-3">
              <div className="rounded-xl border border-ink/10 bg-ink/[0.02] px-3.5 py-2.5 dark:border-paper/15 dark:bg-paper/[0.03]">
                <p className="break-all font-mono text-xs leading-relaxed text-ink-light dark:text-paper/70 sm:truncate">
                  {storeUrl || "Your store URL will appear here."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopy}
                  disabled={!canShareStore}
                  className="w-full sm:w-auto"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "Copied" : "Copy"}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleShare}
                  disabled={!canShareStore}
                  className="w-full sm:w-auto"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadQr}
                  disabled={!canShareStore || !qrCode}
                  className="col-span-2 w-full sm:col-span-1 sm:w-auto"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download QR
                </Button>
              </div>
            </div>
            <div className="flex h-36 w-36 items-center justify-center justify-self-center overflow-hidden rounded-2xl border border-ink/15 bg-white p-2 dark:border-paper/15">
              {qrCode ? (
                <img
                  src={qrCode}
                  alt="Store QR Code"
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode
                  className="h-12 w-12 text-ink/30"
                  strokeWidth={1.25}
                />
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default StoreInformation;
