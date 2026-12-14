import defaultLogo from "@/assets/cartgalaxy-logo.jpg";

/**
 * Updates the browser tab favicon, falling back to the CartGalaxy logo.
 */
export function setDocumentFavicon(iconUrl) {
  if (typeof document === "undefined") return;

  let link = document.querySelector('link[rel="icon"]');

  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "icon");
    document.head.appendChild(link);
  }

  const targetHref =
    iconUrl && String(iconUrl).trim() ? iconUrl.trim() : defaultLogo;

  link.setAttribute("href", targetHref);
}
