
import fs from "node:fs/promises";
import path from "node:path";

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

    if (!businessName || typeof businessName !== "string") {
      return res.status(400).send("Missing store name");
    }

    // Supports both server-side and existing Vite environment variables.
    const backendUrl = (
      process.env.BACKEND_URL ||
      process.env.VITE_BACKEND_URL ||
      ""
    ).replace(/\/+$/, "");

    if (!backendUrl) {
      console.error("BACKEND_URL is not configured.");
      return res.status(500).send("Backend configuration missing");
    }

    // Fetch the published store details from your existing API.
    const storeResponse = await fetch(
      `${backendUrl}/api/store/${encodeURIComponent(businessName)}`
    );

    if (!storeResponse.ok) {
      return res.status(storeResponse.status).send("Store not found");
    }

    const responseData = await storeResponse.json();
    const store = responseData.store;

    if (!responseData.success || !store) {
      return res.status(404).send("Store not found");
    }

    // Prepare store-specific metadata.
    const title =
      store.seo_title ||
      store.business_name ||
      "CartGalaxy";

    const description =
      store.seo_description ||
      store.short_description ||
      store.about ||
      "Visit this store on CartGalaxy.";

    const image =
      store.banner_image_url ||
      store.logo_url ||
      "";

    // Build the actual public store URL.
    const host = req.headers.host;
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const storeUrl = `${protocol}://${host}${req.url.split("?")[0]}`;

    // Read the built React application HTML.
    const indexPath = path.join(
      process.cwd(),
      "dist",
      "index.html"
    );

    let html = await fs.readFile(indexPath, "utf8");

    // Update the default page title.
    html = html.replace(
      /<title>[\s\S]*?<\/title>/i,
      `<title>${escapeHtml(title)}</title>`
    );

    // Add store-specific social sharing metadata.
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

    html = html.replace("</head>", `${metadata}\n</head>`);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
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
