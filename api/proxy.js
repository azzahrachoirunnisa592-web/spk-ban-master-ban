module.exports = async function handler(request, response) {
  const configuredUrl = process.env.MASTER_BAN_PHP_API_URL;
  if (!configuredUrl) {
    response.status(503).json({
      code: "BACKEND_NOT_CONFIGURED",
      error: "Backend PHP belum dikonfigurasi di Vercel."
    });
    return;
  }

  if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST, PATCH, DELETE");
    response.status(405).json({ error: "Metode permintaan tidak didukung." });
    return;
  }

  let endpoint;
  try {
    endpoint = new URL(configuredUrl);
  } catch (error) {
    response.status(500).json({ error: "URL backend PHP pada konfigurasi Vercel tidak valid." });
    return;
  }
  if (endpoint.protocol !== "https:" || !endpoint.pathname.endsWith("/api/index.php")) {
    response.status(500).json({ error: "URL backend PHP harus memakai HTTPS dan berakhir dengan /api/index.php." });
    return;
  }

  const incomingUrl = new URL(request.url, "https://vercel.invalid");
  const controller = incomingUrl.searchParams.get("controller");
  if (controller !== null) {
    const allowedControllers = new Set(["products", "saw_weights", "checkout", "payments"]);
    if (!allowedControllers.has(controller)) {
      response.status(404).json({ error: "Endpoint API tidak ditemukan." });
      return;
    }
    endpoint.pathname = endpoint.pathname.replace(/index\.php$/, `controllers/${controller}.php`);
    incomingUrl.searchParams.delete("controller");
  }
  endpoint.search = incomingUrl.search;
  const headers = new Headers({ Accept: request.headers.accept || "application/json" });
  ["content-type", "cookie", "x-csrf-token"].forEach(name => {
    const value = request.headers[name];
    if (value) headers.set(name, value);
  });

  let body;
  if (request.method !== "GET" && request.method !== "DELETE" && request.body !== undefined) {
    body = typeof request.body === "string" || Buffer.isBuffer(request.body)
      ? request.body
      : JSON.stringify(request.body);
  }

  try {
    const upstream = await fetch(endpoint, { method: request.method, headers, body });
    response.statusCode = upstream.status;
    response.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");

    const cookies = typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [upstream.headers.get("set-cookie")].filter(Boolean);
    if (cookies.length) response.setHeader("Set-Cookie", cookies);

    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    console.error("PHP API proxy request failed.", error);
    response.status(502).json({ error: "Backend PHP tidak dapat dijangkau. Periksa hosting dan URL API." });
  }
};
