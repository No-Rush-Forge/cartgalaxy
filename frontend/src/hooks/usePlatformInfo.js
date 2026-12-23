import { useEffect, useState } from "react";
import axios from "axios";

const DEFAULT_PLATFORM_INFO = {
  supportEmail: "nrf.cartgalaxy@gmail.com",
  platformStatus: "Operational",
};

const CACHE_KEY = "cg_public_platform_info";
const CACHE_TTL_MS = 60000;

let memoryInfo = null;
let memoryExpiresAt = 0;
let inflightPromise = null;
const listeners = new Set();

function readStorageCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.expiresAt || Date.now() > parsed.expiresAt) return null;
    return parsed.data || null;
  } catch {
    return null;
  }
}

function getInitialInfo() {
  if (memoryInfo && Date.now() < memoryExpiresAt) return memoryInfo;
  const stored = readStorageCache();
  if (stored) {
    memoryInfo = stored;
    memoryExpiresAt = Date.now() + CACHE_TTL_MS;
    return stored;
  }
  return DEFAULT_PLATFORM_INFO;
}

export function setCachedPlatformInfo(platform) {
  if (!platform) return;
  const next = {
    supportEmail: platform.supportEmail || DEFAULT_PLATFORM_INFO.supportEmail,
    platformStatus: platform.platformStatus || DEFAULT_PLATFORM_INFO.platformStatus,
  };
  memoryInfo = next;
  memoryExpiresAt = Date.now() + CACHE_TTL_MS;
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ data: next, expiresAt: memoryExpiresAt })
    );
  } catch {
    // Ignore storage errors
  }
  listeners.forEach((cb) => cb(next));
}

export function usePlatformInfo(backendUrl) {
  const [info, setInfo] = useState(getInitialInfo);

  useEffect(() => {
    listeners.add(setInfo);
    return () => {
      listeners.delete(setInfo);
    };
  }, []);

  useEffect(() => {
    if (memoryInfo && Date.now() < memoryExpiresAt) return;
    if (readStorageCache()) return;

    const baseUrl = backendUrl || import.meta.env.VITE_BACKEND_URL;
    if (!baseUrl) return;

    if (!inflightPromise) {
      inflightPromise = axios
        .get(`${baseUrl}/api/subscriptions/plans`)
        .then(({ data }) => {
          if (data?.success && data.platform) {
            setCachedPlatformInfo(data.platform);
          }
        })
        .catch(() => {
          // Keep default fallback values when backend is waking up
        })
        .finally(() => {
          inflightPromise = null;
        });
    }
  }, [backendUrl]);

  return info;
}
