const STATIC_PATHS = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/features", changefreq: "monthly", priority: "0.9" },
  { path: "/pricing", changefreq: "weekly", priority: "0.9" },
  { path: "/about", changefreq: "monthly", priority: "0.7" },
  { path: "/contact", changefreq: "monthly", priority: "0.7" },
  { path: "/terms", changefreq: "yearly", priority: "0.3" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/prohibited-items", changefreq: "yearly", priority: "0.3" },
];

function buildFallbackXml(origin) {
  const urls = STATIC_PATHS.map(
    (r) => `  <url>
    <loc>${origin}${r.path}</loc>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin.replace(/\/+$/, "");

  const cache = caches.default;
  const cacheKey = new Request(reqUrl.toString(), { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  const backendUrl = String(
    env.BACKEND_URL || env.VITE_BACKEND_URL || "https://cartgalaxy.onrender.com"
  ).replace(/\/+$/, "");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const upstream = await fetch(`${backendUrl}/sitemap.xml`, {
      headers: { Accept: "application/xml, text/xml" },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (upstream.ok) {
      const xml = await upstream.text();
      if (xml.includes("<urlset")) {
        const res = new Response(xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=300, s-maxage=3600",
          },
        });
        context.waitUntil(cache.put(cacheKey, res.clone()));
        return res;
      }
    }
  } catch {
    // Fall back to static XML if Render is cold-starting (>4.5s)
  }

  return new Response(buildFallbackXml(origin), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}
