export async function onRequestGet(context) {
  const { env } = context;
  const backendUrl = String(
    env.BACKEND_URL || env.VITE_BACKEND_URL || "https://cartgalaxy.onrender.com"
  ).replace(/\/+$/, "");

  try {
    const upstream = await fetch(`${backendUrl}/sitemap.xml`, {
      headers: { Accept: "application/xml, text/xml" },
    });

    if (!upstream.ok) {
      return new Response("Unable to load sitemap.", { status: upstream.status });
    }

    const xml = await upstream.text();
    return new Response(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return new Response("Unable to generate sitemap.", { status: 502 });
  }
}
