
import { createContext, useContext, useEffect, useState } from "react";
import axios from "axios";

const CustomerAuthContext = createContext(null);

const backendUrl = import.meta.env.VITE_BACKEND_URL;

export const CustomerAuthProvider = ({ children }) => {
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

  // Refresh customer details from backend
  useEffect(() => {
    if (!customerToken) return;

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
      }
    };

    fetchCustomerDetails();

    return () => {
      isMounted = false;
    };
  }, [customerToken]);

  // Save customer authentication separately
  const saveCustomerSession = (data) => {
    localStorage.setItem("customerToken", data.token);
    localStorage.setItem("customer", JSON.stringify(data.customer));

    setCustomerToken(data.token);
    setCustomer(data.customer);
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
  const logoutCustomer = () => {
    localStorage.removeItem("customerToken");
    localStorage.removeItem("customer");

    setCustomerToken(null);
    setCustomer(null);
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
