import { useState, useContext, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Upload, Trash2, UserX, Lock } from "lucide-react";
import { Sheet, SheetContent } from "../components/ui/sheet";
import Sidebar from "../components/SideBar";
import { MobileNavbar } from "../components/MobileNavbar";
import { SectionCard } from "../components/SectionCard";
import { Button } from "../components/ui/button";
import Toggle from "../components/ui/Toggle";
import { ImageUploadHelp } from "../components/ImageUploadHelp";
import {
  disableBrowserPush,
  enableBrowserPush,
  isPushSupported,
} from "../utils/pushNotifications";
import { useTheme } from "../hooks/useTheme";
import { AuthContext } from "../context/AuthContext";
import toast from "react-hot-toast";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";
const labelClass =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-paper/50";

const ACCENT_COLORS = [
  { name: "Violet", value: "#7C3AED" },
  { name: "Pink", value: "#EC4899" },
  { name: "Green", value: "#059669" },
  { name: "Slate", value: "#64748B" },
];

function Field({ label, className = "", children }) {
  return (
    <div className={className}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

export function Profile() {
  const {
    user,
    token,
    backendUrl,
    getProfile,
    updateProfile,
    sendPasswordChangeOtp,
    changePassword,
    uploadProfilePicture,
    removeProfilePicture,
    getUserPreferences,
    updateUserPreferences,
    deleteAccount,
    loading,
  } = useContext(AuthContext);

  console.log(user);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navigate = useNavigate();
  const {
    theme,
    themeMode,
    setThemeMode,
    accentColor,
    setAccentColor,
  } = useTheme();

  const [personalInfo, setPersonalInfo] = useState({
    full_name: "",
    email: "",
    phone: "",
    date_of_birth: "",
    gender: "",
  });
  const [passwords, setPasswords] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [passwordOtpStep, setPasswordOtpStep] = useState(false);
  const [passwordOtp, setPasswordOtp] = useState("");
  const [passwordOtpCooldown, setPasswordOtpCooldown] = useState(0);

  useEffect(() => {
    if (passwordOtpCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setPasswordOtpCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [passwordOtpCooldown]);


  // Profile picture states
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [avatarHelpOpen, setAvatarHelpOpen] = useState(false);
  const [avatarValidationError, setAvatarValidationError] = useState("");

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Validate and preview selected image
  const handleImageSelection = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      const msg = "Only JPG, PNG and WEBP images are allowed.";
      toast.error(msg);
      setAvatarValidationError(msg);
      setAvatarHelpOpen(true);
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      const msg = "Image size must not exceed 2 MB.";
      toast.error(msg);
      setAvatarValidationError(msg);
      setAvatarHelpOpen(true);
      e.target.value = "";
      return;
    }

    setAvatarValidationError("");

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  // Upload selected image
  const handleUploadPicture = async () => {
    if (!selectedFile) {
      toast.error("Please select an image first.");
      return;
    }

    const success = await uploadProfilePicture(selectedFile);

    if (success) {
      setSelectedFile(null);
      setPreviewUrl(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Remove existing image
  const handleRemovePicture = async () => {
    const success = await removeProfilePicture();

    if (success) {
      setSelectedFile(null);
      setPreviewUrl(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Release temporary preview URLs
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);



  const handleUpdatePassword = async () => {
    // Validate current password
    if (!passwords.current.trim()) {
      toast.error("Current password is required.");
      return;
    }

    // Validate new password
    if (!passwords.next) {
      toast.error("New password is required.");
      return;
    }

    // Minimum password length
    if (passwords.next.length < 6) {
      toast.error("New password must contain at least 6 characters.");
      return;
    }

    // Prevent using the same password
    if (passwords.current === passwords.next) {
      toast.error("New password must be different from your current password.");
      return;
    }

    // Confirm new password
    if (passwords.next !== passwords.confirm) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    if (!passwordOtpStep) {
      const sent = await sendPasswordChangeOtp(
        passwords.current,
        passwords.next
      );
      if (sent) {
        setPasswordOtpStep(true);
        setPasswordOtp("");
        setPasswordOtpCooldown(60);
      }
      return;
    }

    if (!/^\d{6}$/.test(passwordOtp.trim())) {
      toast.error("Please enter the 6-digit verification code sent to your email.");
      return;
    }

    // Call backend API with OTP
    const success = await changePassword(
      passwords.current,
      passwords.next,
      passwordOtp.trim()
    );

    // Clear fields only after successful update
    if (success) {
      setPasswords({
        current: "",
        next: "",
        confirm: "",
      });
      setPasswordOtpStep(false);
      setPasswordOtp("");
      setPasswordOtpCooldown(0);
    }
  };

  const handleResendPasswordOtp = async () => {
    if (passwordOtpCooldown > 0 || loading) return;
    const sent = await sendPasswordChangeOtp(passwords.current, passwords.next);
    if (sent) {
      setPasswordOtpCooldown(60);
    }
  };

  const [language, setLanguage] = useState("English");
  const [pushNotifications, setPushNotifications] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [hasPushAccess, setHasPushAccess] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const skipNextPreferenceSaveRef = useRef(false);

  useEffect(() => {
    if (!backendUrl || !token) return;
    axios
      .get(`${backendUrl}/api/subscriptions/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        const sub = data?.data?.subscription || data?.subscription;
        if (data?.success && sub) {
          setHasPushAccess(Boolean(sub.hasPushNotifications));
        }
      })
      .catch(() => {});
  }, [backendUrl, token]);

  useEffect(() => {
    const loadProfile = async () => {
      const profile = await getProfile();

      if (profile) {
        setPersonalInfo({
          full_name: profile.full_name || "",
          email: profile.email || "",
          phone: profile.phone || "",
          date_of_birth: profile.date_of_birth
            ? profile.date_of_birth.split("T")[0]
            : "",
          gender: profile.gender || "",
        });
      }
    };

    loadProfile();
  }, []);

  // Load saved user preferences from database
  useEffect(() => {
    let isMounted = true;

    const loadPreferences = async () => {
      const preferences = await getUserPreferences();

      if (!isMounted) return;

      if (preferences) {
        skipNextPreferenceSaveRef.current = true;
        setThemeMode(preferences.theme_mode || "system");

        setAccentColor(
          preferences.accent_color || "Violet"
        );

        setLanguage(
          preferences.language || "English"
        );

        setPushNotifications(Boolean(preferences.push_notifications));
      }

      setPreferencesLoaded(true);
    };

    loadPreferences();

    return () => {
      isMounted = false;
    };
  }, []);

  // Automatically save preferences whenever they change
  useEffect(() => {
    if (!preferencesLoaded) return;
    if (skipNextPreferenceSaveRef.current) {
      skipNextPreferenceSaveRef.current = false;
      return;
    }

    const savePreferences = async () => {
      await updateUserPreferences({
        theme_mode: themeMode,
        accent_color: accentColor,
        language: language,

        push_notifications: pushNotifications,
      });
    };

    savePreferences();
  }, [
    preferencesLoaded,
    themeMode,
    accentColor,
    language,
    pushNotifications,
  ]);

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
        setPushNotifications(true);
        toast.success("Push notifications enabled on this device.");
      } catch (err) {
        setPushNotifications(false);
        toast.error(err?.response?.data?.message || err?.message || "Unable to enable push notifications.");
      } finally {
        setPushBusy(false);
      }
    } else {
      try {
        setPushBusy(true);
        await disableBrowserPush({ backendUrl, token });
        setPushNotifications(false);
        toast.success("Push notifications disabled.");
      } catch (err) {
        toast.error(err?.response?.data?.message || "Unable to disable push notifications.");
      } finally {
        setPushBusy(false);
      }
    }
  };

  const handleSaveProfile = async () => {
    await updateProfile({
      full_name: personalInfo.full_name,
      phone: personalInfo.phone,
      date_of_birth: personalInfo.date_of_birth,
      gender: personalInfo.gender,
    });
  };

  const handleDeleteAccount = () => {
    setDeletePassword("");
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      toast.warning("Please enter your current password.");
      return;
    }

    setIsDeletingAccount(true);

    try {
      const result = await deleteAccount(deletePassword);

      if (result.success) {
        setIsDeleteDialogOpen(false);
        setDeletePassword("");
      }
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar activeHref="/profile" />
        </aside>

        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent>
            <Sidebar
              activeHref="/profile"
              onNavigate={() => setMobileNavOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <h1 className="font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
                Profile
              </h1>
              <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
                Manage your personal information and preferences.
              </p>
            </div>

            {/* Profile Header */}
            <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-ink/8 bg-white/70 p-6 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/70">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-teal-500">
                  {user?.profile_picture_url ? (
                    <img
                      src={user.profile_picture_url}
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-lg font-semibold text-white">
                      {user?.full_name
                        ?.split(" ")
                        .map((name) => name[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-display text-lg font-semibold text-ink dark:text-paper">
                    {user?.full_name}
                  </p>
                  <p className="text-sm text-ink-light dark:text-paper/60">
                    {user?.role}
                  </p>
                  <p className="text-xs text-ink-light dark:text-paper/50">
                    Joined{" "}
                    {user?.created_at
                      ? new Date(user.created_at).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => {
                  document
                    .getElementById("profile-picture-section")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  fileInputRef.current?.click();
                }}
              >
                <Upload className="h-3.5 w-3.5" /> Change Photo
              </Button>
            </div>

            {/* Personal Information */}
            <SectionCard
              title="Personal Information"
              footer={
                <Button onClick={handleSaveProfile} disabled={loading}>
                  {loading ? "Saving..." : "Save Changes"}
                </Button>
              }
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full Name">
                  <input
                    className={inputClass}
                    value={personalInfo?.full_name}
                    onChange={(e) =>
                      setPersonalInfo((prev) => ({
                        ...prev,
                        full_name: e.target.value,
                      }))
                    }
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    className={`${inputClass} cursor-not-allowed opacity-70`}
                    value={personalInfo.email}
                    onChange={(e) =>
                      setPersonalInfo((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    readOnly
                  />
                </Field>
                <Field label="Phone Number">
                  <input
                    className={inputClass}
                    value={personalInfo.phone}
                    onChange={(e) =>
                      setPersonalInfo((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                  />
                </Field>
                <Field label="Date of Birth">
                  <input
                    type="date"
                    className={inputClass}
                    value={personalInfo.date_of_birth}
                    onChange={(e) =>
                      setPersonalInfo((prev) => ({
                        ...prev,
                        date_of_birth: e.target.value,
                      }))
                    }
                  />
                </Field>
                <Field label="Gender">
                  <select
                    className={inputClass}
                    value={personalInfo.gender}
                    onChange={(e) =>
                      setPersonalInfo((prev) => ({
                        ...prev,
                        gender: e.target.value,
                      }))
                    }
                  >
                    {["Male", "Female", "Other", "Prefer not to say"].map(
                      (g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ),
                    )}
                  </select>
                </Field>
              </div>
            </SectionCard>

            {/* Security */}
            <SectionCard
              title="Security"
              description="Update your password regularly to keep your account secure."
              footer={
                <div className="flex flex-wrap items-center gap-3">
                  <Button onClick={handleUpdatePassword} disabled={loading}>
                    {loading
                      ? passwordOtpStep
                        ? "Verifying..."
                        : "Sending OTP..."
                      : passwordOtpStep
                        ? "Verify & Update Password"
                        : "Update Password"}
                  </Button>
                  {passwordOtpStep && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading}
                      onClick={() => {
                        setPasswordOtpStep(false);
                        setPasswordOtp("");
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              }
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Current Password" className="sm:col-span-2">
                  <input
                    type="password"
                    className={inputClass}
                    disabled={passwordOtpStep}
                    value={passwords.current}
                    onChange={(e) =>
                      setPasswords((prev) => ({
                        ...prev,
                        current: e.target.value,
                      }))
                    }
                  />
                </Field>
                <Field label="New Password">
                  <input
                    type="password"
                    className={inputClass}
                    disabled={passwordOtpStep}
                    value={passwords.next}
                    onChange={(e) =>
                      setPasswords((prev) => ({
                        ...prev,
                        next: e.target.value,
                      }))
                    }
                  />
                </Field>
                <Field label="Confirm Password">
                  <input
                    type="password"
                    className={inputClass}
                    disabled={passwordOtpStep}
                    value={passwords.confirm}
                    onChange={(e) =>
                      setPasswords((prev) => ({
                        ...prev,
                        confirm: e.target.value,
                      }))
                    }
                  />
                </Field>

                {passwordOtpStep && (
                  <div className="sm:col-span-2 rounded-2xl border border-teal-500/25 bg-teal-500/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink dark:text-paper">
                        Enter the 6-digit verification code sent to{" "}
                        <span className="text-teal-600 dark:text-teal-300">
                          {personalInfo.email || user?.email}
                        </span>
                      </p>
                      <button
                        type="button"
                        disabled={passwordOtpCooldown > 0 || loading}
                        onClick={handleResendPasswordOtp}
                        className="text-xs font-semibold text-teal-600 transition hover:underline disabled:opacity-50 dark:text-teal-300"
                      >
                        {passwordOtpCooldown > 0
                          ? `Resend in ${passwordOtpCooldown}s`
                          : "Resend OTP"}
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={passwordOtp}
                      onChange={(e) =>
                        setPasswordOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="6-digit OTP"
                      className={`${inputClass} mt-2.5 font-mono tracking-widest`}
                    />
                  </div>
                )}
              </div>
            </SectionCard>


            {/* Profile Picture */}
            <div id="profile-picture-section">
            <SectionCard title="Profile Picture">
              <div className="flex flex-wrap items-center gap-5">

                {/* Image Preview */}
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-teal-500">
                  {previewUrl || user?.profile_picture_url ? (
                    <img
                      src={previewUrl || user.profile_picture_url}
                      alt="Profile Preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-xl font-semibold text-white">
                      {user?.full_name
                        ?.split(" ")
                        .map((name) => name[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">

                  {/* Hidden File Input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleImageSelection}
                  />

                  {/* Select Image */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Choose Photo
                  </Button>

                  {/* Upload Image */}
                  {selectedFile && (
                    <Button
                      size="sm"
                      onClick={handleUploadPicture}
                      disabled={loading}
                    >
                      {loading ? "Uploading..." : "Upload Photo"}
                    </Button>
                  )}

                  {/* Remove Image */}
                  {!selectedFile && user?.profile_picture_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRemovePicture}
                      disabled={loading}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}

                </div>
              </div>

              <p className="mt-3 text-xs text-ink-light dark:text-paper/50">
                Supported formats: JPG, PNG and WEBP. Maximum size: 2 MB.
              </p>

              <ImageUploadHelp
                preset="avatar"
                open={avatarHelpOpen}
                onOpenChange={setAvatarHelpOpen}
                validationError={avatarValidationError}
                onClearError={() => setAvatarValidationError("")}
                className="mt-2.5"
              />
            </SectionCard>
            </div>


            {/* Account Information */}
            <SectionCard
              title="Account Information"
              description="Read-only details tied to your account."
            >
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {[
                  { label: "User ID", value: user?.user_id },
                  { label: "Role", value: user?.role },
                  {
                    label: "Created Date",
                    value: user?.created_at
                      ? new Date(user.created_at).toLocaleDateString()
                      : "-",
                  },
                  {
                    label: "Last Login",
                    value: user?.last_login
                      ? new Date(user.last_login).toLocaleString()
                      : "-",
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-ink/10 px-4 py-2.5 text-sm dark:border-paper/15"
                  >
                    <dt className="text-ink-light dark:text-paper/60">
                      {row.label}
                    </dt>
                    <dd className="font-mono text-xs text-ink dark:text-paper">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </SectionCard>

            {/* Appearance */}
            <SectionCard title="Appearance">
              <Field label="Theme">
                <div className="flex flex-wrap gap-2">
                  {["light", "dark", "system"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setThemeMode(mode)}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold capitalize transition-colors ${themeMode === mode
                        ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                        : "border border-ink/10 text-ink/60 hover:bg-ink/5 dark:border-paper/15 dark:text-paper/60 dark:hover:bg-paper/10"
                        }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Accent Color">
                <div className="flex flex-wrap gap-3">
                  {ACCENT_COLORS.map((color) => (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => setAccentColor(color.name)}
                      aria-label={color.name}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-105 ${accentColor === color.name
                        ? "ring-2 ring-offset-2 ring-offset-paper dark:ring-offset-night"
                        : ""
                        }`}
                      style={{
                        backgroundColor: color.value,
                        "--tw-ring-color": color.value,
                      }}
                    />
                  ))}
                </div>
              </Field>
            </SectionCard>

            {/* Language */}
            <SectionCard title="Language">
              <Field label="Display Language" className="max-w-xs">
                <select
                  className={inputClass}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {["English", "Tamil", "Hindi"].map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </Field>
            </SectionCard>

            {/* Notifications */}
            <SectionCard title="Notifications">
              {hasPushAccess ? (
                <Toggle
                  checked={pushNotifications}
                  onChange={handleTogglePush}
                  label="Push Notifications"
                  description="Real-time alerts on your device for new orders and subscription updates."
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
                        Upgrade to any Paid Plan to receive instant real-time
                        push alerts on your device for new orders.
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate("/subscription")}
                  >
                    View Plans
                  </Button>
                </div>
              )}
            </SectionCard>

            {/* Danger Zone */}
            <SectionCard
              title="Danger Zone"
              description="These actions are permanent — proceed with care."
            >
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  className="border-red-300 text-red-600 hover:border-red-400 hover:bg-red-50 hover:text-red-700 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                  onClick={handleDeleteAccount}
                >
                  <UserX className="h-4 w-4" /> Delete Account
                </Button>
              </div>
            </SectionCard>

            {isDeleteDialogOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
                <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-700 dark:bg-gray-900">

                  <div className="mb-4 flex items-center gap-3">
                    <div className="rounded-full bg-red-100 p-3 dark:bg-red-500/10">
                      <UserX className="h-6 w-6 text-red-600 dark:text-red-400" />
                    </div>

                    <div>
                      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Delete Account
                      </h2>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Permanent account deletion
                      </p>
                    </div>
                  </div>

                  <p className="mb-4 text-sm leading-6 text-gray-600 dark:text-gray-300">
                    Are you sure you want to permanently delete your CartGalaxy account?
                    Your profile, preferences, and profile picture will be deleted.
                    This action cannot be undone.
                  </p>

                  <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-200">
                    Enter your current password
                  </label>

                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter current password"
                    autoComplete="current-password"
                    disabled={isDeletingAccount}
                    className="mb-5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />

                  <div className="flex flex-wrap justify-end gap-3">
                    <Button
                      variant="outline"
                      onClick={() => setIsDeleteDialogOpen(false)}
                      disabled={isDeletingAccount}
                    >
                      Cancel
                    </Button>

                    <Button
                      onClick={handleConfirmDeleteAccount}
                      disabled={isDeletingAccount || !deletePassword.trim()}
                      className="bg-red-600 text-white hover:bg-red-700"
                    >
                      {isDeletingAccount ? "Deleting..." : "Permanently Delete"}
                    </Button>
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
