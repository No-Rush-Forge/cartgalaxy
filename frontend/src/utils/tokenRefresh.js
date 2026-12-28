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

async function executeLockedRefresh(lockName, fn) {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(lockName, fn);
  }
  return fn();
}

async function refreshMerchantSessionWithStatus(backendUrl = configuredBackendUrl) {
  if (merchantRefreshPromise) return merchantRefreshPromise;

  const baseUrl = String(backendUrl || configuredBackendUrl || "").replace(/\/+$/, "");
  if (!baseUrl) {
    return { token: null, status: null };
  }

  merchantRefreshPromise = executeLockedRefresh("cg-merchant-refresh", async () => {
    const latestToken = localStorage.getItem("token") || "";
    if (latestToken && !isTokenExpiringSoon(latestToken, 60)) {
      return { token: latestToken, status: 200 };
    }

    const refreshToken = localStorage.getItem("refreshToken");
    if (!refreshToken) {
      return { token: null, status: 401 };
    }

    try {
      const res = await refreshClient.post(`${baseUrl}/api/auth/refresh`, {
        refreshToken,
      });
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
        return { token: res.data.token, status: 200 };
      }
      return { token: null, status: 401 };
    } catch (err) {
      return { token: null, status: err?.response?.status ?? null };
    }
  }).finally(() => {
    merchantRefreshPromise = null;
  });

  return merchantRefreshPromise;
}

export async function refreshMerchantSession(backendUrl = configuredBackendUrl) {
  const res = await refreshMerchantSessionWithStatus(backendUrl);
  return res?.token || null;
}

async function refreshCustomerSessionWithStatus(backendUrl = configuredBackendUrl) {
  if (customerRefreshPromise) return customerRefreshPromise;

  const baseUrl = String(backendUrl || configuredBackendUrl || "").replace(/\/+$/, "");
  if (!baseUrl) {
    return { token: null, status: null };
  }

  customerRefreshPromise = executeLockedRefresh("cg-customer-refresh", async () => {
    const latestToken = localStorage.getItem("customerToken") || "";
    if (latestToken && !isTokenExpiringSoon(latestToken, 60)) {
      return { token: latestToken, status: 200 };
    }

    const refreshToken = localStorage.getItem("customerRefreshToken");
    if (!refreshToken) {
      return { token: null, status: 401 };
    }

    try {
      const res = await refreshClient.post(
        `${baseUrl}/api/customer-auth/refresh`,
        { refreshToken }
      );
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
        return { token: res.data.token, status: 200 };
      }
      return { token: null, status: 401 };
    } catch (err) {
      return { token: null, status: err?.response?.status ?? null };
    }
  }).finally(() => {
    customerRefreshPromise = null;
  });

  return customerRefreshPromise;
}

export async function refreshCustomerSession(backendUrl = configuredBackendUrl) {
  const res = await refreshCustomerSessionWithStatus(backendUrl);
  return res?.token || null;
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

    const result = customerReq
      ? await refreshCustomerSessionWithStatus()
      : await refreshMerchantSessionWithStatus();

    if (result?.token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${result.token}`;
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
      const latestStoredToken = customerReq
        ? localStorage.getItem("customerToken") || ""
        : localStorage.getItem("token") || "";

      if (
        latestStoredToken &&
        latestStoredToken !== bearerToken &&
        !isTokenExpiringSoon(latestStoredToken, 10)
      ) {
        originalRequest._retry = true;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${latestStoredToken}`;
        return axios(originalRequest);
      }

      const hasRefresh = customerReq
        ? Boolean(localStorage.getItem("customerRefreshToken"))
        : Boolean(localStorage.getItem("refreshToken"));

      let refreshStatus = hasRefresh ? null : 401;
      if (hasRefresh) {
        originalRequest._retry = true;
        const result = customerReq
          ? await refreshCustomerSessionWithStatus()
          : await refreshMerchantSessionWithStatus();

        refreshStatus = result?.status ?? null;
        if (result?.token) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${result.token}`;
          return axios(originalRequest);
        }
      }

      // Only clear session & log out if refresh token is actually rejected (401/403)
      if (refreshStatus === 401 || refreshStatus === 403 || !hasRefresh) {
        if (customerReq) {
          clearCustomerSession();
        } else {
          clearMerchantSession();
        }
        showSessionExpiredToastOnce();
      }

      return Promise.reject(error);
    }
  );
}
