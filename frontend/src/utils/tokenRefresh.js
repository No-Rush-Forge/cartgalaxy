import axios from "axios";
import toast from "react-hot-toast";

const refreshClient = axios.create();

let interceptorsInstalled = false;
let configuredBackendUrl = "";
let merchantRefreshPromise = null;
let customerRefreshPromise = null;
let lastExpiredToastAt = 0;

const AUTH_SKIP_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/customer-auth/login",
  "/api/customer-auth/register",
  "/api/customer-auth/refresh",
  "/api/customer-auth/logout",
];

function decodeJwtPayload(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

export function isTokenExpiringSoon(token, bufferSeconds = 120) {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") return false;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp - nowSeconds <= bufferSeconds;
}

function showSessionExpiredToastOnce(message = "Your session expired. Please log in again.") {
  const now = Date.now();
  if (now - lastExpiredToastAt > 3000) {
    lastExpiredToastAt = now;
    toast.error(message);
  }
}

function shouldSkipUrl(url = "") {
  return AUTH_SKIP_PATHS.some((path) => String(url).includes(path));
}

function extractBearerToken(config) {
  const authHeader =
    config?.headers?.Authorization || config?.headers?.authorization || "";
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return "";
  }
  return authHeader.slice(7).trim();
}

function isCustomerRequest(config, bearerToken) {
  const storedCustomerToken = localStorage.getItem("customerToken") || "";
  const storedMerchantToken = localStorage.getItem("token") || "";
  const payload = decodeJwtPayload(bearerToken);

  if (payload?.token_type === "customer") return true;
  if (bearerToken && storedCustomerToken && bearerToken === storedCustomerToken) {
    return true;
  }
  if (bearerToken && storedMerchantToken && bearerToken === storedMerchantToken) {
    return false;
  }

  const url = String(config?.url || "");
  return (
    url.includes("/api/customer-auth/") ||
    url.includes("/api/customer-orders") ||
    url.includes("/api/cart")
  );
}

export async function refreshMerchantSession(backendUrl = configuredBackendUrl) {
  if (merchantRefreshPromise) return merchantRefreshPromise;

  const baseUrl = String(backendUrl || configuredBackendUrl || "").replace(/\/+$/, "");
  const refreshToken = localStorage.getItem("refreshToken");

  if (!baseUrl || !refreshToken) {
    return null;
  }

  merchantRefreshPromise = refreshClient
    .post(`${baseUrl}/api/auth/refresh`, { refreshToken })
    .then((res) => {
      if (res.data?.success && res.data?.token) {
        localStorage.setItem("token", res.data.token);
        if (res.data.refreshToken) {
          localStorage.setItem("refreshToken", res.data.refreshToken);
        }
        if (res.data.user) {
          localStorage.setItem("user", JSON.stringify(res.data.user));
        }
        window.dispatchEvent(
          new CustomEvent("cg:auth-token-refreshed", {
            detail: { token: res.data.token, user: res.data.user },
          })
        );
        return res.data.token;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      merchantRefreshPromise = null;
    });

  return merchantRefreshPromise;
}

export async function refreshCustomerSession(backendUrl = configuredBackendUrl) {
  if (customerRefreshPromise) return customerRefreshPromise;

  const baseUrl = String(backendUrl || configuredBackendUrl || "").replace(/\/+$/, "");
  const refreshToken = localStorage.getItem("customerRefreshToken");

  if (!baseUrl || !refreshToken) {
    return null;
  }

  customerRefreshPromise = refreshClient
    .post(`${baseUrl}/api/customer-auth/refresh`, { refreshToken })
    .then((res) => {
      if (res.data?.success && res.data?.token) {
        localStorage.setItem("customerToken", res.data.token);
        if (res.data.refreshToken) {
          localStorage.setItem("customerRefreshToken", res.data.refreshToken);
        }
        if (res.data.customer) {
          localStorage.setItem("customer", JSON.stringify(res.data.customer));
        }
        window.dispatchEvent(
          new CustomEvent("cg:customer-token-refreshed", {
            detail: { token: res.data.token, customer: res.data.customer },
          })
        );
        return res.data.token;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      customerRefreshPromise = null;
    });

  return customerRefreshPromise;
}

function clearMerchantSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  window.dispatchEvent(new CustomEvent("cg:auth-session-expired"));
}

function clearCustomerSession() {
  localStorage.removeItem("customerToken");
  localStorage.removeItem("customerRefreshToken");
  localStorage.removeItem("customer");
  window.dispatchEvent(new CustomEvent("cg:customer-session-expired"));
}

export function setupAxiosAuthInterceptors(backendUrl) {
  if (backendUrl) {
    configuredBackendUrl = String(backendUrl).replace(/\/+$/, "");
  }

  if (interceptorsInstalled) return;
  interceptorsInstalled = true;

  // Proactive silent refresh before sending an authenticated request if token is near expiry
  axios.interceptors.request.use(async (config) => {
    if (shouldSkipUrl(config?.url)) return config;

    const bearerToken = extractBearerToken(config);
    if (!bearerToken) return config;

    const customerReq = isCustomerRequest(config, bearerToken);
    if (!isTokenExpiringSoon(bearerToken, 120)) return config;

    const newToken = customerReq
      ? await refreshCustomerSession()
      : await refreshMerchantSession();

    if (newToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${newToken}`;
    }

    return config;
  });

  // Reactive 401 auto-refresh & transparent retry so the in-flight API succeeds
  axios.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error?.config;
      const status = error?.response?.status;

      if (
        !originalRequest ||
        originalRequest._retry ||
        status !== 401 ||
        shouldSkipUrl(originalRequest.url)
      ) {
        return Promise.reject(error);
      }

      const bearerToken = extractBearerToken(originalRequest);
      if (!bearerToken) {
        return Promise.reject(error);
      }

      const customerReq = isCustomerRequest(originalRequest, bearerToken);
      const hasRefresh = customerReq
        ? Boolean(localStorage.getItem("customerRefreshToken"))
        : Boolean(localStorage.getItem("refreshToken"));

      if (hasRefresh) {
        originalRequest._retry = true;
        const newToken = customerReq
          ? await refreshCustomerSession()
          : await refreshMerchantSession();

        if (newToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return axios(originalRequest);
        }
      }

      // Refresh failed or no refresh token available: clear expired session cleanly
      if (customerReq) {
        clearCustomerSession();
      } else {
        clearMerchantSession();
      }
      showSessionExpiredToastOnce();

      return Promise.reject(error);
    }
  );
}
