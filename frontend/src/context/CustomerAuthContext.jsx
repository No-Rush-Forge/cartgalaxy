
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { showLogoutConfirmToast } from "@/utils/confirmLogoutToast";
import { setupAxiosAuthInterceptors } from "@/utils/tokenRefresh";

const CustomerAuthContext = createContext(null);

const backendUrl = import.meta.env.VITE_BACKEND_URL;

export const CustomerAuthProvider = ({ children }) => {
  const location = useLocation();
  const syncedCustomerTokenRef = useRef("");

  const [customer, setCustomer] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("customer")) || null;
    } catch {
      return null;
    }
  });

  const [customerToken, setCustomerToken] = useState(
    () => localStorage.getItem("customerToken") || null
  );

  const isCustomerStorefrontRoute = /^\/(store\/|checkout|customer\/)/i.test(
    location.pathname
  );

  useEffect(() => {
    setupAxiosAuthInterceptors(backendUrl);

    const handleTokenRefreshed = (event) => {
      const nextToken = event.detail?.token;
      const nextCustomer = event.detail?.customer;
      if (nextToken) {
        syncedCustomerTokenRef.current = nextToken;
        setCustomerToken(nextToken);
      }
      if (nextCustomer) {
        setCustomer(nextCustomer);
      }
    };

    const handleSessionExpired = () => {
      syncedCustomerTokenRef.current = "";
      setCustomerToken(null);
      setCustomer(null);
    };

    window.addEventListener("cg:customer-token-refreshed", handleTokenRefreshed);
    window.addEventListener("cg:customer-session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener(
        "cg:customer-token-refreshed",
        handleTokenRefreshed
      );
      window.removeEventListener(
        "cg:customer-session-expired",
        handleSessionExpired
      );
    };
  }, []);

  // Refresh customer details from backend only on storefront/checkout/customer routes (once per token)
  useEffect(() => {
    if (!customerToken) {
      syncedCustomerTokenRef.current = "";
      return;
    }
    if (!isCustomerStorefrontRoute) return;
    if (syncedCustomerTokenRef.current === customerToken) return;

    syncedCustomerTokenRef.current = customerToken;
    let isMounted = true;

    const fetchCustomerDetails = async () => {
      try {
        const response = await axios.get(
          `${backendUrl}/api/customer-auth/me`,
          {
            headers: {
              Authorization: `Bearer ${customerToken}`,
            },
          }
        );

        if (isMounted && response.data.success) {
          const updatedCustomer = response.data.customer;

          setCustomer(updatedCustomer);

          localStorage.setItem(
            "customer",
            JSON.stringify(updatedCustomer)
          );
        }
      } catch (error) {
        console.error(
          "Failed to refresh customer details:",
          error.response?.data || error.message
        );
        if (
          isMounted &&
          (error.response?.status === 401 || error.response?.status === 403)
        ) {
          localStorage.removeItem("customerToken");
          localStorage.removeItem("customer");
          setCustomerToken(null);
          setCustomer(null);
        }
      }
    };

    fetchCustomerDetails();

    return () => {
      isMounted = false;
    };
  }, [customerToken, isCustomerStorefrontRoute]);

  // Save customer authentication separately
  const saveCustomerSession = (data) => {
    localStorage.setItem("customerToken", data.token);
    if (data.refreshToken) {
      localStorage.setItem("customerRefreshToken", data.refreshToken);
    }
    localStorage.setItem("customer", JSON.stringify(data.customer));

    syncedCustomerTokenRef.current = data.token;
    setCustomerToken(data.token);
    setCustomer(data.customer);
  };

  // Send customer registration OTP
  const sendCustomerRegisterOtp = async (formData) => {
    const response = await axios.post(
      `${backendUrl}/api/customer-auth/send-register-otp`,
      formData
    );

    return response.data;
  };

  // Customer registration
  const registerCustomer = async (formData) => {
    const response = await axios.post(
      `${backendUrl}/api/customer-auth/register`,
      formData
    );

    saveCustomerSession(response.data);

    return response.data;
  };

  // Customer login
  const loginCustomer = async (identifier, password) => {
    const response = await axios.post(
      `${backendUrl}/api/customer-auth/login`,
      {
        identifier,
        password,
      }
    );

    saveCustomerSession(response.data);

    return response.data;
  };

  // Customer logout
  const logoutCustomer = (onConfirmed) => {
    showLogoutConfirmToast({
      id: "confirm-customer-logout",
      title: "Log out?",
      warning: "You'll need to log in again to access your cart and orders.",
      onConfirm: () => {
        const currentRefreshToken = localStorage.getItem(
          "customerRefreshToken"
        );
        if (currentRefreshToken && backendUrl) {
          axios
            .post(`${backendUrl}/api/customer-auth/logout`, {
              refreshToken: currentRefreshToken,
            })
            .catch(() => {});
        }
        localStorage.removeItem("customerToken");
        localStorage.removeItem("customerRefreshToken");
        localStorage.removeItem("customer");

        setCustomerToken(null);
        setCustomer(null);
        onConfirmed?.();
        toast.success("Logged out successfully.");
      },
    });
  };

  // Update customer details in context and localStorage
  const updateCustomer = (updatedCustomer) => {
    setCustomer(updatedCustomer);

    localStorage.setItem(
      "customer",
      JSON.stringify(updatedCustomer)
    );
  };

  const value = {
  customer,
  customerToken,
  isCustomerAuthenticated: Boolean(customerToken && customer),
  sendCustomerRegisterOtp,
  registerCustomer,
  loginCustomer,
  logoutCustomer,
  updateCustomer,
};

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
};

export const useCustomerAuth = () => {
  const context = useContext(CustomerAuthContext);

  if (!context) {
    throw new Error(
      "useCustomerAuth must be used inside CustomerAuthProvider"
    );
  }

  return context;
};
