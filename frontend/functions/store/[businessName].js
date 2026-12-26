const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

export async function onRequestGet(context) {
  const { request, params, env } = context;
  const url = new URL(request.url);
  const businessName = params?.businessName;
  const productId = (url.searchParams.get("product") || "").trim();

  const backendUrl = String(
    env.BACKEND_URL || env.VITE_BACKEND_URL || ""
  ).replace(/\/+$/, "");

  // Always fall back to the SPA index.html if backend env isn't set or errors
  const serveSpaFallback = () =>
    env.ASSETS.fetch(new Request(new URL("/index.html", url.origin)));

  if (!businessName || !backendUrl) {
    return serveSpaFallback();
  }

  try {
    const endpoint = productId
      ? `${backendUrl}/api/store/${encodeURIComponent(businessName)}/storefront`
      : `${backendUrl}/api/store/${encodeURIComponent(businessName)}`;

    const apiResponse = await fetch(endpoint);
    if (!apiResponse.ok) {
      return serveSpaFallback();
    }

    const data = await apiResponse.json();
    const store = data?.store;
    if (!data?.success || !store) {
      return serveSpaFallback();
    }

    let matchedProduct = null;
    if (productId && Array.isArray(data?.products)) {
      matchedProduct = data.products.find(
        (p) => String(p.product_id) === String(productId)
      );
    }

    const productImages = Array.isArray(matchedProduct?.images)
      ? matchedProduct.images
      : [];
    const primaryProductImage =
      productImages.find((img) => img?.is_primary)?.image_url ||
      productImages[0]?.image_url ||
      "";

    const title = matchedProduct
      ? `${matchedProduct.name} — ₹${Number(
          matchedProduct.price || 0
        ).toLocaleString("en-IN")} | ${store.business_name || "CartGalaxy"}`
      : store.seo_title || store.business_name || "CartGalaxy";

    const description = matchedProduct
      ? matchedProduct.description ||
        `Buy ${matchedProduct.name} from ${
          store.business_name || "this store"
        } on CartGalaxy.`
      : store.seo_description ||
        store.short_description ||
        store.about ||
        "Visit this store on CartGalaxy.";

    const image =
      primaryProductImage || store.banner_image_url || store.logo_url || "";

    const storeUrl = new URL(
      matchedProduct
        ? `/store/${encodeURIComponent(businessName)}?product=${encodeURIComponent(
            productId
          )}`
        : `/store/${encodeURIComponent(businessName)}`,
      url.origin
    ).toString();

    const htmlResponse = await serveSpaFallback();
    if (!htmlResponse.ok) {
      return htmlResponse;
    }

    let html = await htmlResponse.text();

    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
      .replace(/<meta\s+[^>]*name=["']description["'][^>]*\/?>/gi, "")
      .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*\/?>/gi, "")
      .replace(/<meta\s+[^>]*name=["']twitter:[^"']+["'][^>]*\/?>/gi, "");

    const metadata = `
      <meta name="description" content="${escapeHtml(description)}" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content="${escapeHtml(title)}" />
      <meta property="og:description" content="${escapeHtml(description)}" />
      <meta property="og:url" content="${escapeHtml(storeUrl)}" />
      <meta property="og:site_name" content="CartGalaxy" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content="${escapeHtml(title)}" />
      <meta name="twitter:description" content="${escapeHtml(description)}" />
      ${
        image
          ? `<meta property="og:image" content="${escapeHtml(image)}" />
      <meta property="og:image:secure_url" content="${escapeHtml(image)}" />
      <meta name="twitter:image" content="${escapeHtml(image)}" />`
          : ""
      }
    `;

    html = html.replace(/<\/head>/i, `${metadata}\n</head>`);

    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("Cloudflare Store Preview Error:", error);
    return serveSpaFallback();
  }
}
