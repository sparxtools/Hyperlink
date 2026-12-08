// api/shorten.js — Vercel Serverless Function
// Proxies a long URL to is.gd and returns the short URL.
// Required because browsers can't call is.gd directly (CORS).

export default async function handler(req, res) {
  // CORS headers — allow your frontend (and only your frontend) to call this
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // Preflight
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ errormessage: "Method not allowed" });
  }

  const { url } = req.body || {};

  if (!url || typeof url !== "string") {
    return res.status(400).json({ errormessage: "Missing url" });
  }

  if (!/^https?:\/\//i.test(url)) {
    return res.status(400).json({ errormessage: "URL must start with http:// or https://" });
  }

  try {
    const endpoint =
      "https://is.gd/create.php?format=json&url=" + encodeURIComponent(url);

    const upstream = await fetch(endpoint, {
      method: "GET",
      headers: {
        "User-Agent": "HyperlinkGenerator/1.0",
        "Accept": "application/json",
      },
    });

    // is.gd returns JSON, but sometimes with a trailing newline
    const text = await upstream.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(502).json({
        errormessage: "is.gd returned non-JSON: " + text.slice(0, 200),
      });
    }

    // is.gd signals failure in the body with an errorcode, HTTP status may still be 200
    if (data.errorcode) {
      return res.status(200).json({
        errormessage: data.errormessage || "is.gd rejected the URL",
        errorcode: data.errorcode,
      });
    }

    if (!data.shorturl) {
      return res.status(502).json({ errormessage: "is.gd returned no shorturl" });
    }

    return res.status(200).json({ shorturl: data.shorturl });
  } catch (err) {
    return res.status(502).json({
      errormessage: "Failed to reach is.gd: " + err.message,
    });
  }
}
