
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

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      return res.status(405).send("Method not allowed");
    }

    const businessName = req.query.businessName;
    const productId =
      typeof req.query.product === "string" ? req.query.product.trim() : "";

    if (!businessName || typeof businessName !== "string") {
      return res.status(400).send("Missing store name");
    }

    // Backend URL from Vercel environment variables.
    const backendUrl = (
      process.env.BACKEND_URL ||
      process.env.VITE_BACKEND_URL ||
      ""
    ).replace(/\/+$/, "");

    if (!backendUrl) {
      console.error("BACKEND_URL is not configured.");
      return res.status(500).send("Backend configuration missing");
    }

    // Fetch published store details (and products if a specific product is shared).
    const [storeResponse, productsResponse] = await Promise.all([
      fetch(`${backendUrl}/api/store/${encodeURIComponent(businessName)}`),
      productId
        ? fetch(
            `${backendUrl}/api/store/${encodeURIComponent(businessName)}/products`
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (!storeResponse.ok) {
      console.error("Store API returned:", storeResponse.status);
      return res.status(storeResponse.status).send("Store not found");
    }

    const responseData = await storeResponse.json();
    const store = responseData.store;

    if (!responseData.success || !store) {
      return res.status(404).send("Store not found");
    }

    let matchedProduct = null;
    if (productId && productsResponse?.ok) {
      try {
        const prodData = await productsResponse.json();
        matchedProduct = (prodData?.products || []).find(
          (p) => String(p.product_id) === String(productId)
        );
      } catch {
        matchedProduct = null;
      }
    }

    const productImages = Array.isArray(matchedProduct?.images)
      ? matchedProduct.images
      : [];
    const primaryProductImage =
      productImages.find((img) => img?.is_primary)?.image_url ||
      productImages[0]?.image_url ||
      "";

    // Product-specific metadata when ?product= is present, else store metadata.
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

    // Get the current Vercel deployment URL.
    const host =
      req.headers["x-forwarded-host"] ||
      req.headers.host;

    const protocol =
      req.headers["x-forwarded-proto"] ||
      "https";

    const origin = `${protocol}://${host}`;

    // Correct public storefront/product URL, not the API URL.
    const storeUrl = new URL(
      matchedProduct
        ? `/store/${encodeURIComponent(businessName)}?product=${encodeURIComponent(
            productId
          )}`
        : `/store/${encodeURIComponent(businessName)}`,
      origin
    ).toString();

    // Fetch the deployed React HTML from this same deployment.
    // This avoids depending on dist/index.html being bundled
    // inside the serverless function.
    const htmlResponse = await fetch(
      new URL("/index.html", origin)
    );

    if (!htmlResponse.ok) {
      console.error(
        "Unable to retrieve deployed index.html:",
        htmlResponse.status
      );

      return res.status(500).send(
        "Unable to retrieve frontend HTML."
      );
    }

    let html = await htmlResponse.text();

    // Update the page title and strip default homepage OG/Twitter/description tags.
    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
      .replace(/<meta\s+[^>]*name=["']description["'][^>]*\/?>/gi, "")
      .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*\/?>/gi, "")
      .replace(/<meta\s+[^>]*name=["']twitter:[^"']+["'][^>]*\/?>/gi, "");

    // Generate Open Graph and Twitter metadata.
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
          ? `
            <meta property="og:image" content="${escapeHtml(image)}" />
            <meta property="og:image:secure_url" content="${escapeHtml(image)}" />
            <meta name="twitter:image" content="${escapeHtml(image)}" />
          `
          : ""
      }
    `;

    html = html.replace(
      /<\/head>/i,
      `${metadata}\n</head>`
    );

    res.setHeader(
      "Content-Type",
      "text/html; charset=utf-8"
    );

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600"
    );

    return res.status(200).send(html);

  } catch (error) {
    console.error("Store Preview Error:", error);

    return res.status(500).send(
      "Unable to generate store preview."
    );
  }
}