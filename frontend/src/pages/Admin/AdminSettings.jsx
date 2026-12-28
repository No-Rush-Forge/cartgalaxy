import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { ShieldCheck } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { AuthContext } from "@/context/AuthContext";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";
const selectClass =
  "w-full rounded-xl border border-ink/10 bg-paper px-3.5 py-2.5 text-sm text-ink transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:bg-night-card dark:text-paper";
const labelClass =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50";

function Field({ label, className = "", children }) {
  return (
    <div className={className}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-ink dark:text-paper">{label}</p>
        {description && (
          <p className="text-xs text-ink-light dark:text-paper/55">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
          checked ? "bg-teal-500" : "bg-ink/15 dark:bg-paper/20"
        }`}
      >
        <span
          className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? "translate-x-[22px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

const STATUS_DESCRIPTIONS = {
  Operational: "All services are running normally.",
  Degraded:
    "Core site is online, but some features (e.g., emails or uploads) may be slower.",
};

export function AdminSettings() {
  const { token, backendUrl } = useContext(AuthContext);

  const [general, setGeneral] = useState({
    platformName: "",
    supportEmail: "",
    platformStatus: "",
  });
  const [savedGeneral, setSavedGeneral] = useState(null);

  const [platform, setPlatform] = useState({
    allowRegistrations: true,
    allowNewStores: true,
    maintenanceMode: false,
  });
  const [savedPlatform, setSavedPlatform] = useState(null);

  const [account, setAccount] = useState({
    userId: "",
    role: "",
    createdAt: null,
    lastLogin: null,
  });

  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState(null);

  const fetchSettings = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(`${backendUrl}/api/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success && data.data) {
        if (data.data.general) {
          setGeneral(data.data.general);
          setSavedGeneral(data.data.general);
        }
        if (data.data.platform) {
          setPlatform(data.data.platform);
          setSavedPlatform(data.data.platform);
        }
        if (data.data.account) setAccount(data.data.account);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load platform settings."
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, token]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSaveGeneral = async () => {
    if (
      savedGeneral &&
      (general.platformStatus || "Operational") ===
        (savedGeneral.platformStatus || "Operational")
    ) {
      toast("No changes to save in General settings.");
      return;
    }

    try {
      setSavingSection("general");
      const { data } = await axios.put(
        `${backendUrl}/api/admin/settings`,
        { general },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        setSavedGeneral({ ...general });
        toast.success(data.message || "General settings saved.");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save general settings."
      );
    } finally {
      setSavingSection(null);
    }
  };

  const handleSavePlatform = async () => {
    if (
      savedPlatform &&
      Boolean(platform.allowRegistrations) === Boolean(savedPlatform.allowRegistrations) &&
      Boolean(platform.allowNewStores) === Boolean(savedPlatform.allowNewStores) &&
      Boolean(platform.maintenanceMode) === Boolean(savedPlatform.maintenanceMode)
    ) {
      toast("No changes to save in Platform controls.");
      return;
    }

    try {
      setSavingSection("platform");
      const { data } = await axios.put(
        `${backendUrl}/api/admin/settings`,
        { platform },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        setSavedPlatform({ ...platform });
        toast.success(data.message || "Platform controls saved.");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save platform controls."
      );
    } finally {
      setSavingSection(null);
    }
  };

  return (
    <AdminLayout
      title="Platform Settings"
      subtitle="Basic platform-wide controls for CartGalaxy."
    >
      <SectionCard
        title="General"
        footer={
          <Button
            disabled={loading || savingSection === "general"}
            onClick={handleSaveGeneral}
          >
            {savingSection === "general" ? "Saving..." : "Save Changes"}
          </Button>
        }
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Platform Name">
            <input
              className={`${inputClass} cursor-not-allowed opacity-70`}
              value={general.platformName}
              readOnly
            />
          </Field>
          <Field label="Support Email">
            <input
              type="email"
              className={`${inputClass} cursor-not-allowed opacity-70`}
              value={general.supportEmail}
              readOnly
            />
          </Field>
          <Field label="Platform Status" className="max-w-sm sm:col-span-2">
            <select
              className={selectClass}
              value={
                general.platformStatus === "Degraded" ? "Degraded" : "Operational"
              }
              onChange={(e) =>
                setGeneral((prev) => ({
                  ...prev,
                  platformStatus: e.target.value,
                }))
              }
            >
              {["Operational", "Degraded"].map(
                (status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                )
              )}
            </select>
            <p className="mt-1.5 text-xs text-ink-light dark:text-paper/55">
              {STATUS_DESCRIPTIONS[general.platformStatus]}
            </p>
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title="Account & Security"
        description="Your admin account and session information."
      >
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {[
            { label: "User ID", value: account.userId || "—" },
            { label: "Role", value: account.role || "—" },
            {
              label: "Created Date",
              value: account.createdAt
                ? new Date(account.createdAt).toLocaleString()
                : "—",
            },
            {
              label: "Last Login",
              value: account.lastLogin
                ? new Date(account.lastLogin).toLocaleString()
                : "—",
            },
          ].map((row) => (
            <div
              key={row.label}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-ink/10 px-4 py-2.5 text-sm dark:border-paper/15"
            >
              <dt className="text-ink-light dark:text-paper/60">{row.label}</dt>
              <dd className="break-all font-mono text-xs text-ink dark:text-paper">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex items-center gap-3 rounded-xl bg-teal-50 px-4 py-3.5 text-sm text-teal-700 dark:bg-teal-500/10 dark:text-teal-100">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Your admin session is authenticated via JWT.</span>
        </div>
      </SectionCard>

      <SectionCard
        title="Platform"
        description="Control what's currently possible on CartGalaxy."
        footer={
          <Button
            disabled={loading || savingSection === "platform"}
            onClick={handleSavePlatform}
          >
            {savingSection === "platform" ? "Saving..." : "Save Changes"}
          </Button>
        }
      >
        <Toggle
          checked={platform.allowRegistrations}
          onChange={(val) =>
            setPlatform((prev) => ({ ...prev, allowRegistrations: val }))
          }
          label="Allow New Registrations"
          description="Let new users sign up for CartGalaxy."
        />
        <Toggle
          checked={platform.allowNewStores}
          onChange={(val) =>
            setPlatform((prev) => ({ ...prev, allowNewStores: val }))
          }
          label="Allow New Stores"
          description="Let store owners create additional stores."
        />
        <Toggle
          checked={platform.maintenanceMode}
          onChange={(val) =>
            setPlatform((prev) => ({ ...prev, maintenanceMode: val }))
          }
          label="Maintenance Mode"
          description="Temporarily take storefronts offline for maintenance."
        />
      </SectionCard>
    </AdminLayout>
  );
}

export default AdminSettings;
