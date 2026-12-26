/* eslint-disable react-refresh/only-export-components */
import { createContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { useTheme } from "@/hooks/useTheme";
import { showLogoutConfirmToast } from "@/utils/confirmLogoutToast";
import { setupAxiosAuthInterceptors } from "@/utils/tokenRefresh";

export const AuthContext = createContext(null);

export const AuthContextProvider = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { applySavedPreferences, clearTemporaryTheme } = useTheme();
  const syncedForTokenRef = useRef("");

  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const frontendUrl = import.meta.env.VITE_FRONTEND_URL;
  const domainName = import.meta.env.VITE_DOMAIN_NAME;

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(localStorage.getItem("token") || "");

  const [loading, setLoading] = useState(false);

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  const [signupData, setSignupData] = useState({
    fullName: "",
    email: "",
    password: "",
  });

  const [forgotEmail, setForgotEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [storeLogoUrl, setStoreLogoUrl] = useState("");
  const [preferences, setPreferences] = useState(null);
  const [myStores, setMyStores] = useState(null);
  const [subscriptionData, setSubscriptionData] = useState(null);

  const preferencesRef = useRef(null);
  const preferencesPromiseRef = useRef(null);
  const myStoresRef = useRef(null);
  const myStoresPromiseRef = useRef(null);
  const subscriptionDataRef = useRef(null);
  const subscriptionPromiseRef = useRef(null);

  const subscription = subscriptionData?.subscription || null;

  /*
  ========================================
  GET AUTH CONFIG
  ========================================
  */

  const authConfig = () => ({
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // Sync saved theme & accent preferences only on merchant/admin routes (once per token).
  const isMerchantOrAdminRoute =
    /^\/(dashboard|orders|customers|analytics|subscription|profile|admin)(\/|$)|^\/store\/?$/i.test(
      location.pathname
    );

  const fetchSubscriptionData = async ({ force = false } = {}) => {
    if (!token || !backendUrl) return null;
    if (!force && subscriptionDataRef.current) {
      return subscriptionDataRef.current;
    }
    if (!force && subscriptionPromiseRef.current) {
      return subscriptionPromiseRef.current;
    }

    const req = axios
      .get(`${backendUrl.replace(/\/$/, "")}/api/subscriptions/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (res.data?.success && res.data?.data) {
          subscriptionDataRef.current = res.data.data;
          setSubscriptionData(res.data.data);
          return res.data.data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        subscriptionPromiseRef.current = null;
      });

    subscriptionPromiseRef.current = req;
    return req;
  };

  const refreshMyStores = async ({ force = false } = {}) => {
    if (!token || !backendUrl) return [];
    if (!force && myStoresRef.current !== null) {
      return myStoresRef.current;
    }
    if (!force && myStoresPromiseRef.current) {
      return myStoresPromiseRef.current;
    }

    const req = axios
      .get(`${backendUrl.replace(/\/$/, "")}/api/store/my-stores`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (res.data?.success) {
          const stores = res.data.stores || [];
          myStoresRef.current = stores;
          setMyStores(stores);
          setStoreLogoUrl(stores[0]?.logo_url || "");
          return stores;
        }
        return [];
      })
      .catch(() => [])
      .finally(() => {
        myStoresPromiseRef.current = null;
      });

    myStoresPromiseRef.current = req;
    return req;
  };

  useEffect(() => {
    if (!token) {
      syncedForTokenRef.current = "";
      preferencesRef.current = null;
      myStoresRef.current = null;
      subscriptionDataRef.current = null;
      setPreferences(null);
      setMyStores(null);
      setSubscriptionData(null);
      return;
    }
    if (!backendUrl || !isMerchantOrAdminRoute) return;
    if (syncedForTokenRef.current === token) return;

    syncedForTokenRef.current = token;
    let isMounted = true;

    const syncPreferences = async () => {
      try {
        const res = await getUserPreferences();
        if (isMounted && res) {
          applySavedPreferences(res);
        }
      } catch {
        // Keep current local preferences if preferences fetch fails.
      }
    };

    if (location.pathname.startsWith("/admin")) {
      syncPreferences();
    } else {
      axios
        .get(`${backendUrl.replace(/\/$/, "")}/api/users/bootstrap`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => {
          if (!isMounted || !res.data?.success || !res.data?.data) return;
          const { profile, preferences: prefs, stores, subscriptionData: subData } =
            res.data.data;

          if (profile) {
            localStorage.setItem("user", JSON.stringify(profile));
            setUser(profile);
          }
          if (prefs) {
            preferencesRef.current = prefs;
            setPreferences(prefs);
            applySavedPreferences(prefs);
          }
          if (Array.isArray(stores)) {
            myStoresRef.current = stores;
            setMyStores(stores);
            setStoreLogoUrl(stores[0]?.logo_url || "");
          }
          if (subData) {
            subscriptionDataRef.current = subData;
            setSubscriptionData(subData);
          }
        })
        .catch(() => {
          // Fallback silently if bootstrap fails
        });
    }

    return () => {
      isMounted = false;
    };
  }, [token, backendUrl, isMerchantOrAdminRoute, applySavedPreferences]);

  // Install Axios token auto-refresh interceptors and sync state on silent refresh/expiry.
  useEffect(() => {
    setupAxiosAuthInterceptors(backendUrl);

    const handleTokenRefreshed = (event) => {
      const nextToken = event.detail?.token;
      const nextUser = event.detail?.user;
      if (nextToken) {
        syncedForTokenRef.current = nextToken;
        setToken(nextToken);
      }
      if (nextUser) {
        setUser(nextUser);
      }
    };

    const handleSessionExpired = () => {
      syncedForTokenRef.current = "";
      setToken("");
      setUser(null);
      setStoreLogoUrl("");
      preferencesRef.current = null;
      myStoresRef.current = null;
      subscriptionDataRef.current = null;
      setPreferences(null);
      setMyStores(null);
      setSubscriptionData(null);
      clearTemporaryTheme();
      if (isMerchantOrAdminRoute) {
        navigate("/login");
      }
    };

    window.addEventListener("cg:auth-token-refreshed", handleTokenRefreshed);
    window.addEventListener("cg:auth-session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener("cg:auth-token-refreshed", handleTokenRefreshed);
      window.removeEventListener("cg:auth-session-expired", handleSessionExpired);
    };
  }, [backendUrl, isMerchantOrAdminRoute]);

  // Keep auth state synchronized across all open browser tabs.
  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key !== "token" && event.key !== "user" && event.key !== null) {
        return;
      }

      const nextToken = localStorage.getItem("token") || "";
      let nextUser = null;
      try {
        const raw = localStorage.getItem("user");
        nextUser = raw ? JSON.parse(raw) : null;
      } catch {
        nextUser = null;
      }

      if (!nextToken) {
        if (token) {
          setToken("");
          setUser(null);
          setStoreLogoUrl("");
          clearTemporaryTheme();
          toast("You were logged out in another tab.");
          navigate("/login");
        }
        return;
      }

      if (nextToken !== token) {
        const prevToken = token;
        setToken(nextToken);
        setUser(nextUser);
        if (prevToken) {
          toast("Account switched in another tab.");
          const isAdmin =
            String(nextUser?.role || "").toLowerCase() === "admin";
          navigate(isAdmin ? "/admin" : "/dashboard");
        }
        return;
      }

      if (event.key === "user") {
        setUser(nextUser);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [token, navigate, clearTemporaryTheme]);

  // Login
  const login = async (e) => {
    e.preventDefault();
    setSubmitError("");

    const email = loginData.email.trim();
    const password = loginData.password;

    if (!email) {
      const msg = "Please enter your email address.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const msg = "Please enter a valid email address.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (!password) {
      const msg = "Please enter your password.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);

      const res = await axios.post(`${backendUrl}/api/auth/login`, {
        email,
        password,
      });

      if (!res.data.success) {
        setSubmitError(res.data.message);
        toast.error(res.data.message);
        return;
      }

      setLoginData({ password: "", email: "" });

      toast.success(res.data.message);

      // Save token & refresh token
      localStorage.setItem("token", res.data.token);
      if (res.data.refreshToken) {
        localStorage.setItem("refreshToken", res.data.refreshToken);
      }

      // Save user details
      localStorage.setItem("user", JSON.stringify(res.data.user));

      setToken(res.data.token);
      setUser(res.data.user);

      // Navigate admins straight to the admin panel; store owners to dashboard.
      const isAdmin =
        String(res.data.user?.role || "").toLowerCase() === "admin";
      navigate(isAdmin ? "/admin" : "/dashboard");
    } catch (err) {
      const msg = err.response?.data?.message || "Login Failed";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Send Store Owner Signup OTP
  const sendSignupOtp = async () => {
    setSubmitError("");

    const fullName = signupData.fullName.trim();
    const email = signupData.email.trim();
    const password = signupData.password;

    if (!fullName) {
      const msg = "Please enter your full name.";
      setSubmitError(msg);
      toast.error(msg);
      return false;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const msg = "Please enter a valid email address.";
      setSubmitError(msg);
      toast.error(msg);
      return false;
    }

    if (password.length < 8 || !/\d/.test(password)) {
      const msg = "Password must be at least 8 characters and include a number.";
      setSubmitError(msg);
      toast.error(msg);
      return false;
    }

    try {
      setLoading(true);

      const res = await axios.post(`${backendUrl}/api/auth/send-register-otp`, {
        fullName,
        email,
        password,
      });

      if (!res.data.success) {
        setSubmitError(res.data.message);
        toast.error(res.data.message);
        return false;
      }

      toast.success(res.data.message || "Verification OTP sent to your email.");
      return true;
    } catch (err) {
      console.error(err);
      const msg =
        err.response?.data?.message || "Unable to send verification OTP.";
      setSubmitError(msg);
      toast.error(msg);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Signup (verifies OTP and creates account)
  const signup = async (e, otp = "") => {
    e?.preventDefault?.();
    setSubmitError("");

    const fullName = signupData.fullName.trim();
    const email = signupData.email.trim();
    const password = signupData.password;
    const cleanOtp = String(otp || "").trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      const msg = "Please enter a valid 6-digit verification code.";
      setSubmitError(msg);
      toast.error(msg);
      return false;
    }

    try {
      setLoading(true);

      const res = await axios.post(`${backendUrl}/api/auth/register`, {
        fullName,
        email,
        password,
        otp: cleanOtp,
      });

      if (!res.data.success) {
        setSubmitError(res.data.message);
        toast.error(res.data.message);
        return false;
      }
      setSignupData({ fullName: "", email: "", password: "" });

      toast.success(res.data.message);

      navigate("/login");
      return true;
    } catch (err) {
      console.error(err);
      const msg =
        err.response?.data?.message || "Signup failed. Please try again.";
      setSubmitError(msg);
      toast.error(msg);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // STORE OWNER FORGOT PASSWORD
  // ========================================

  const requestPasswordReset = async (e) => {
    e.preventDefault();

    setSubmitError("");
    setResetSent(false);

    const email = forgotEmail.trim();
    if (!email) {
      const msg = "Please enter your email address.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const msg = "Please enter a valid email address.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);

      const res = await axios.post(
        `${backendUrl}/api/auth/forgot-password`,
        {
          email: forgotEmail.trim(),
        }
      );

      if (!res.data.success) {
        setSubmitError(
          res.data.message || "Unable to process your request."
        );
        return;
      }

      setResetSent(true);

    } catch (error) {
      setSubmitError(
        error.response?.data?.message ||
        "Unable to send the password reset link. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  /*
========================================
GET PROFILE
========================================
*/

  const getProfile = async () => {
    try {
      const res = await axios.get(
        `${backendUrl}/api/users/profile`,
        authConfig(),
      );

      if (res.data.success) {
        const updatedUser = res.data.user;

        localStorage.setItem(
          "user",
          JSON.stringify(updatedUser),
        );

        setUser(updatedUser);

        return updatedUser;
      }
    } catch (error) {
      console.error("Get Profile Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Failed to load profile.",
      );
    }
  };


  /*
  ========================================
  UPDATE PROFILE
  ========================================
  */

  const updateProfile = async (profileData) => {
    try {
      setLoading(true);

      const res = await axios.put(
        `${backendUrl}/api/users/profile`,
        profileData,
        authConfig(),
      );

      if (!res.data.success) {
        toast.error(res.data.message);
        return false;
      }

      const updatedUser = res.data.user;

      localStorage.setItem(
        "user",
        JSON.stringify(updatedUser),
      );

      setUser(updatedUser);

      toast.success(res.data.message);

      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Failed to update profile.",
      );

      return false;
    } finally {
      setLoading(false);
    }
  };


  /*
  ========================================
  CHANGE PASSWORD
  ========================================
  */

  const sendPasswordChangeOtp = async (currentPassword, newPassword) => {
    try {
      setLoading(true);

      const res = await axios.post(
        `${backendUrl}/api/users/password/send-otp`,
        {
          currentPassword,
          newPassword,
        },
        authConfig(),
      );

      if (!res.data.success) {
        toast.error(res.data.message);
        return false;
      }

      toast.success(res.data.message || "Verification OTP sent to your email.");
      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Failed to send verification OTP.",
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (
    currentPassword,
    newPassword,
    otp,
  ) => {
    try {
      setLoading(true);

      const res = await axios.put(
        `${backendUrl}/api/users/password`,
        {
          currentPassword,
          newPassword,
          otp,
        },
        authConfig(),
      );

      if (!res.data.success) {
        toast.error(res.data.message);
        return false;
      }

      toast.success(res.data.message);

      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Failed to update password.",
      );

      return false;
    } finally {
      setLoading(false);
    }
  };


  /*
  ========================================
  UPLOAD PROFILE PICTURE
  ========================================
  */

  const uploadProfilePicture = async (file) => {
    try {
      setLoading(true);

      const formData = new FormData();
      formData.append("profile_picture", file);

      const res = await axios.post(
        `${backendUrl}/api/users/profile-picture`,
        formData,
        authConfig()
      );

      if (!res.data.success) {
        toast.error(res.data.message);
        return false;
      }

      // Update existing user details with the new image
      const updatedUser = {
        ...user,
        profile_picture_path: res.data.profile_picture_path,
        profile_picture_url: res.data.profile_picture_url,
      };

      localStorage.setItem(
        "user",
        JSON.stringify(updatedUser)
      );

      setUser(updatedUser);

      toast.success(res.data.message);

      return true;
    } catch (error) {
      console.error("Upload Profile Picture Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Failed to upload profile picture."
      );

      return false;
    } finally {
      setLoading(false);
    }
  };


  /*
  ========================================
  REMOVE PROFILE PICTURE
  ========================================
  */

  const removeProfilePicture = async () => {
    try {
      setLoading(true);

      const res = await axios.delete(
        `${backendUrl}/api/users/profile-picture`,
        authConfig()
      );

      if (!res.data.success) {
        toast.error(res.data.message);
        return false;
      }

      // Clear profile picture from existing user details
      const updatedUser = {
        ...user,
        profile_picture_path: null,
        profile_picture_url: null,
      };

      localStorage.setItem(
        "user",
        JSON.stringify(updatedUser)
      );

      setUser(updatedUser);

      toast.success(res.data.message);

      return true;
    } catch (error) {
      console.error("Remove Profile Picture Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Failed to remove profile picture."
      );

      return false;
    } finally {
      setLoading(false);
    }
  };

  /*
  ========================================
  GET USER PREFERENCES
  ========================================
  */

  const getUserPreferences = async ({ force = false } = {}) => {
    if (!force && preferencesRef.current) {
      return preferencesRef.current;
    }
    if (!force && preferencesPromiseRef.current) {
      return preferencesPromiseRef.current;
    }

    const req = axios
      .get(`${backendUrl}/api/users/preferences`, authConfig())
      .then((res) => {
        if (res.data.success && res.data.preferences) {
          preferencesRef.current = res.data.preferences;
          setPreferences(res.data.preferences);
          return res.data.preferences;
        }
        return null;
      })
      .catch((error) => {
        console.error("Get User Preferences Error:", error);
        return null;
      })
      .finally(() => {
        preferencesPromiseRef.current = null;
      });

    preferencesPromiseRef.current = req;
    return req;
  };


  /*
  ========================================
  UPDATE USER PREFERENCES
  ========================================
  */

  const updateUserPreferences = async (nextPreferences) => {
    try {
      const res = await axios.put(
        `${backendUrl}/api/users/preferences`,
        nextPreferences,
        authConfig()
      );

      if (!res.data.success) {
        toast.error(res.data.message);
        return false;
      }

      const merged = { ...(preferencesRef.current || {}), ...nextPreferences };
      preferencesRef.current = merged;
      setPreferences(merged);

      return res.data.preferences;
    } catch (error) {
      console.error("Update User Preferences Error:", error);

      toast.error(
        error.response?.data?.message ||
        "Failed to save user preferences."
      );

      return false;
    }
  };


  const deleteAccount = async (currentPassword) => {
    try {
      const response = await axios.delete(
        `${backendUrl}/api/users/account`,
        {
          ...authConfig(),
          data: { currentPassword },
        }
      );

      if (response.data.success) {
        localStorage.removeItem("token");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");

        setToken("");
        setUser(null);
        setStoreLogoUrl("");
        preferencesRef.current = null;
        myStoresRef.current = null;
        subscriptionDataRef.current = null;
        setPreferences(null);
        setMyStores(null);
        setSubscriptionData(null);
        clearTemporaryTheme();

        toast.success(response.data.message || "Account deleted successfully.");

        navigate("/login");

        return { success: true };
      }

      return {
        success: false,
        message: response.data.message || "Unable to delete account.",
      };
    } catch (error) {
      const message =
        error.response?.data?.message || "Unable to delete your account.";

      toast.error(message);

      return {
        success: false,
        message,
      };
    }
  };


  // Logout
  const logout = () => {
    showLogoutConfirmToast({
      id: "confirm-merchant-logout",
      title: "Log out?",
      warning: "You'll need to log in again to manage your store.",
      onConfirm: () => {
        const currentRefreshToken = localStorage.getItem("refreshToken");
        if (currentRefreshToken && backendUrl) {
          axios
            .post(`${backendUrl}/api/auth/logout`, {
              refreshToken: currentRefreshToken,
            })
            .catch(() => {});
        }
        localStorage.removeItem("token");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");

        setToken("");
        setUser(null);
        setStoreLogoUrl("");
        preferencesRef.current = null;
        myStoresRef.current = null;
        subscriptionDataRef.current = null;
        setPreferences(null);
        setMyStores(null);
        setSubscriptionData(null);
        clearTemporaryTheme();
        setLoginData({ email: "", password: "" });
        setSignupData({ fullName: "", email: "", password: "" });
        setForgotEmail("");
        setResetSent(false);
        setSubmitError("");

        toast.success("Logged out successfully.");
        navigate("/login");
      },
    });
  };

  const value = {
    backendUrl,
    frontendUrl,

    user,
    setUser,

    token,
    setToken,

    loading,

    loginData,
    setLoginData,

    signupData,
    setSignupData,

    forgotEmail,
    setForgotEmail,

    resetSent,
    setResetSent,
    submitError,
    setSubmitError,
    requestPasswordReset,

    login,
    sendSignupOtp,
    signup,

    getProfile,
    updateProfile,
    sendPasswordChangeOtp,
    changePassword,

    uploadProfilePicture,
    removeProfilePicture,

    getUserPreferences,
    updateUserPreferences,
    preferences,
    myStores,
    refreshMyStores,
    subscription,
    subscriptionData,
    fetchSubscriptionData,

    deleteAccount,

    logout,

    navigate,
    domainName,
    toast,
    storeLogoUrl,
    setStoreLogoUrl,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
