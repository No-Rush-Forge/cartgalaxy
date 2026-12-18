const DEFAULT_TITLE = "CartGalaxy | Free Online Store Builder for Small Businesses";
const DEFAULT_DESCRIPTION =
  "Create a free online store in minutes with CartGalaxy. Built for students, homemakers, working professionals & local shops — share your store link & QR code on Instagram and WhatsApp, zero coding, zero payment gateway fees.";
const DEFAULT_KEYWORDS =
  "free online store builder India, WhatsApp store builder, Instagram bio store link, small business website, CartGalaxy, No Rush Forge, zero commission online shop, QR code catalog";

function upsertMeta(selector, attributes) {
  let tag = document.querySelector(selector);
  if (!tag) {
    tag = document.createElement("meta");
    document.head.appendChild(tag);
  }
  Object.entries(attributes).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      tag.setAttribute(key, value);
    }
  });
}

function upsertLink(rel, href) {
  let link = document.querySelector(`link[rel="${rel}"]`);
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", rel);
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}

export function setJsonLd(id, data) {
  const existing = document.getElementById(id);
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const script = existing || document.createElement("script");
  script.id = id;
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applyRouteSeo({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  keywords = DEFAULT_KEYWORDS,
  canonicalUrl,
  image,
  type = "website",
  noIndex = false,
  jsonLd = null,
} = {}) {
  document.title = title;

  const resolvedUrl =
    canonicalUrl ||
    (typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "");

  const resolvedImage =
    image ||
    (typeof window !== "undefined"
      ? `${window.location.origin}/og-cartgalaxy.jpg`
      : "");

  upsertMeta('meta[name="description"]', {
    name: "description",
    content: description,
  });
  upsertMeta('meta[name="keywords"]', {
    name: "keywords",
    content: keywords,
  });
  upsertMeta('meta[name="robots"]', {
    name: "robots",
    content: noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large",
  });

  if (resolvedUrl) {
    upsertLink("canonical", noIndex ? "" : resolvedUrl);
  }

  // Open Graph
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: type });
  upsertMeta('meta[property="og:site_name"]', {
    property: "og:site_name",
    content: "CartGalaxy",
  });
  upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
  upsertMeta('meta[property="og:description"]', {
    property: "og:description",
    content: description,
  });
  if (resolvedUrl) {
    upsertMeta('meta[property="og:url"]', {
      property: "og:url",
      content: resolvedUrl,
    });
  }
  if (resolvedImage) {
    upsertMeta('meta[property="og:image"]', {
      property: "og:image",
      content: resolvedImage,
    });
  }

  // Twitter Card
  upsertMeta('meta[name="twitter:card"]', {
    name: "twitter:card",
    content: "summary_large_image",
  });
  upsertMeta('meta[name="twitter:title"]', {
    name: "twitter:title",
    content: title,
  });
  upsertMeta('meta[name="twitter:description"]', {
    name: "twitter:description",
    content: description,
  });
  if (resolvedImage) {
    upsertMeta('meta[name="twitter:image"]', {
      name: "twitter:image",
      content: resolvedImage,
    });
  }

  setJsonLd("cartgalaxy-route-jsonld", jsonLd);
}
