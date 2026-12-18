import axios from "axios";

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function enableBrowserPush({ backendUrl, token }) {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Notification permission was denied. Please allow notifications in your browser settings."
    );
  }

  const { data } = await axios.get(
    `${backendUrl}/api/users/push/vapid-public-key`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const publicKey = data?.publicKey;
  if (!publicKey) {
    throw new Error("Push notifications are not configured on the server yet.");
  }

  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  await axios.post(
    `${backendUrl}/api/users/push/subscribe`,
    { subscription: subscription.toJSON() },
    { headers: { Authorization: `Bearer ${token}` } }
  );

  return subscription;
}

export async function disableBrowserPush({ backendUrl, token }) {
  if (!isPushSupported()) return;

  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  const subscription = await registration?.pushManager?.getSubscription();
  const endpoint = subscription?.endpoint || null;

  if (subscription) {
    await subscription.unsubscribe().catch(() => {});
  }

  if (backendUrl && token) {
    await axios.delete(`${backendUrl}/api/users/push/subscribe`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { endpoint },
    });
  }
}
