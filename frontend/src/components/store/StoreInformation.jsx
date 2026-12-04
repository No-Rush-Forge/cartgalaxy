import { useRef, useState, useEffect } from "react";
import QRCode from "qrcode";
import toast from "react-hot-toast";
import { Upload, Copy, QrCode, Download, Store as StoreIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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
  backendUrl,
  token,
  onSave,
  onCancel,
}) => {
  const [form, setForm] = useState({ ...EMPTY_STORE, ...(store || {}) });
  const [copied, setCopied] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [slugAvailability, setSlugAvailability] = useState({
    status: "idle",
    message: "",
  });

  const logoInputRef = useRef(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);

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
      toast.error("Only JPG, PNG and WEBP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image size must not exceed 2 MB.");
      event.target.value = "";
      return;
    }

    try {
      setLogoUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(
        `${backendUrl}/api/upload/stores/${storeId}/logo`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Logo upload failed.");
      }

      setLogoPreview(result.data.url);

      toast.success("Store logo uploaded successfully.");
    } catch (error) {
      console.error("Store logo upload error:", error);
      toast.error(error.message || "Unable to upload store logo.");
    } finally {
      setLogoUploading(false);
      event.target.value = "";
    }
  };

  useEffect(() => {
    setForm({ ...EMPTY_STORE, ...(store || {}) });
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

    if (!slug) {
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

        const response = await fetch(
          `${backendUrl.replace(/\/$/, "")}/api/store/slug-availability?${params.toString()}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to check Store URL.");
        }

        setSlugAvailability({
          status: result.available ? "available" : "taken",
          message: result.message,
        });
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Store URL availability error:", error);

        setSlugAvailability({
          status: "error",
          message: error.message || "Unable to check Store URL.",
        });
      }
    }, 500);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [form.customUrl, backendUrl, token, storeId]);

  // Generate the actual public storefront URL.
  const storeSlug = String(form.customUrl || "").trim();

  const storeUrl = storeSlug
    ? `${window.location.origin}/store/${encodeURIComponent(storeSlug)}`
    : "";

  // Copy the actual storefront URL.
  const handleCopy = async () => {
    if (!storeUrl) {
      toast.error("Please enter and save your Store URL first.");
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

  // Generate QR code whenever the Store URL changes.
  useEffect(() => {
    let isActive = true;

    if (!storeUrl) {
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
  }, [storeUrl]);

  // Download generated QR code.
  const handleDownloadQr = () => {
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


          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Business Name" required>
              <input
                className={inputClass}
                value={form.businessName}
                onChange={update("businessName")}
                placeholder="e.g. Meera's Home Store"
              />
            </Field>
            <Field label="Business Category" required>
              <input
                className={inputClass}
                value={form.businessCategory}
                onChange={update("businessCategory")}
                placeholder="e.g. Home Decor"
              />
            </Field>
            <Field label="Business Phone" required>
              <input
                className={inputClass}
                value={form.businessPhone}
                onChange={update("businessPhone")}
                placeholder="+91 00000 00000"
              />
            </Field>
            <Field label="Business Email">
              <input
                className={inputClass}
                type="email"
                value={form.businessEmail}
                onChange={update("businessEmail")}
                placeholder="you@business.com"
              />
            </Field>
          </div>

          <Field label="Short Description">
            <input
              className={inputClass}
              value={form.shortDescription}
              onChange={update("shortDescription")}
              placeholder="One line that sums up your store"
            />
          </Field>

          <Field label="About Business">
            <textarea
              className={`${inputClass} min-h-[110px] resize-y`}
              value={form.aboutBusiness}
              onChange={update("aboutBusiness")}
              placeholder="Tell customers about your business…"
            />
          </Field>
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
            <input className={inputClass} value={form.country} onChange={update("country")} placeholder="Country" />
          </Field>
          <Field label="State">
            <input className={inputClass} value={form.state} onChange={update("state")} placeholder="State" />
          </Field>
          <Field label="City">
            <input className={inputClass} value={form.city} onChange={update("city")} placeholder="City" />
          </Field>
          <Field label="Postal Code">
            <input className={inputClass} value={form.postalCode} onChange={update("postalCode")} placeholder="Postal code" />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <input
              className={inputClass}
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
          <Field label="Custom Store URL">
  <input
    className={inputClass}
    value={form.customUrl}
    onChange={update("customUrl")}
    placeholder="abc-fashion"
  />

  {slugAvailability.message && (
    <p
      className={`mt-2 text-xs font-medium ${
        slugAvailability.status === "available"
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
            {storeUrl || "Enter a custom store URL to preview your link."}
          </p>
        </CardContent>
      </Card>

      {/* Share Store */}
      <Card>
        <CardHeader>
          <CardTitle>Share Store</CardTitle>
          <CardDescription>Send this link anywhere, or let customers scan the QR code.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-xl border border-ink/10 px-3.5 py-2.5 dark:border-paper/15">
                <span className="flex-1 truncate font-mono text-xs text-ink-light dark:text-paper/60">
                  {storeUrl || "Your store URL will appear here."}
                </span>
                <Button type="button" size="sm" variant="ghost" onClick={handleCopy}>
                  <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadQr}
                disabled={!qrCode}
              >
                <Download className="h-3.5 w-3.5" />
                Download QR
              </Button>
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

      <div className="flex flex-wrap gap-3">
        <Button
  onClick={() => {
    if (slugAvailability.status !== "available") {
      toast.error(
        slugAvailability.status === "taken"
          ? "This Store URL is already taken. Please choose another."
          : "Please wait until your Store URL availability is confirmed."
      );
      return;
    }

    onSave?.(form);
  }}
  disabled={slugAvailability.status !== "available"}
>
  Save Store
</Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
export default StoreInformation;