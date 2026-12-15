import defaultLogo from "@/assets/cartgalaxy-logo.jpg";

const FAVICON_SIZE = 128;
const faviconCache = new Map();
let latestRequestId = 0;

function ensureIconLink() {
  let link = document.querySelector('link[rel="icon"]');

  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "icon");
    document.head.appendChild(link);
  }

  return link;
}

function applyFavicon(href, type) {
  const link = ensureIconLink();
  if (type) {
    link.setAttribute("type", type);
  } else {
    link.removeAttribute("type");
  }
  link.setAttribute("href", href);
}

function renderCircularFavicon(imageSrc) {
  return new Promise((resolve, reject) => {
    const img = new Image();

    if (!imageSrc.startsWith("data:") && !imageSrc.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;

        if (!width || !height) {
          reject(new Error("Invalid favicon image dimensions."));
          return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = FAVICON_SIZE;
        canvas.height = FAVICON_SIZE;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas 2D context unavailable."));
          return;
        }

        // Center-crop to a square (object-fit: cover) for balanced focus
        const side = Math.min(width, height);
        const sx = (width - side) / 2;
        const sy = (height - side) / 2;

        ctx.clearRect(0, 0, FAVICON_SIZE, FAVICON_SIZE);
        ctx.save();
        ctx.beginPath();
        ctx.arc(
          FAVICON_SIZE / 2,
          FAVICON_SIZE / 2,
          FAVICON_SIZE / 2,
          0,
          Math.PI * 2
        );
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, sx, sy, side, side, 0, 0, FAVICON_SIZE, FAVICON_SIZE);
        ctx.restore();

        resolve(canvas.toDataURL("image/png"));
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      reject(new Error("Failed to load favicon image."));
    };

    img.src = imageSrc;
  });
}

/**
 * Updates the browser tab favicon as a centered circular (spherical) icon,
 * falling back to the CartGalaxy logo.
 */
export function setDocumentFavicon(iconUrl) {
  if (typeof document === "undefined") return;

  const requestId = ++latestRequestId;
  const targetHref =
    iconUrl && String(iconUrl).trim() ? iconUrl.trim() : defaultLogo;

  if (faviconCache.has(targetHref)) {
    applyFavicon(faviconCache.get(targetHref), "image/png");
    return;
  }

  renderCircularFavicon(targetHref)
    .then((circularDataUrl) => {
      faviconCache.set(targetHref, circularDataUrl);
      if (requestId !== latestRequestId) return;
      applyFavicon(circularDataUrl, "image/png");
    })
    .catch(() => {
      if (requestId !== latestRequestId) return;
      applyFavicon(targetHref);
    });
}
