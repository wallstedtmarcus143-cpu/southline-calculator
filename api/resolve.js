// Turns a Google Maps share link (maps.app.goo.gl/...) into the full Maps URL,
// which carries the coordinates or place name. Only Google Maps hosts are followed.
const ALLOWED = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.google\.[a-z.]+|www\.google\.[a-z.]+|google\.[a-z.]+|consent\.google\.[a-z.]+)$/i;

module.exports = async (req, res) => {
  const start = String((req.query && req.query.u) || "");
  let url;
  try { url = new URL(start); } catch { return res.status(400).json({ error: "bad url" }); }
  if (url.protocol !== "https:" || !ALLOWED.test(url.hostname)) return res.status(400).json({ error: "not a Google Maps link" });
  try {
    for (let i = 0; i < 6; i++) {
      if (url.hostname.startsWith("consent.")) {
        const cont = url.searchParams.get("continue");
        if (!cont) break;
        url = new URL(cont);
        if (url.protocol !== "https:" || !ALLOWED.test(url.hostname)) return res.status(400).json({ error: "not a Google Maps link" });
        continue;
      }
      if (/\/maps\/(place|search)\/|[@!]3?d?-?\d+\.\d+|[?&](q|ll|query)=/.test(url.pathname + url.search) && !/goo\.gl|g\.co/.test(url.hostname)) break;
      const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; SouthlineApp/1.0)", "accept-language": "en" } });
      const loc = r.headers.get("location");
      if (!loc) break;
      const next = new URL(loc, url);
      if (next.protocol !== "https:" || !ALLOWED.test(next.hostname)) break;
      url = next;
    }
    res.setHeader("cache-control", "public, max-age=86400");
    return res.status(200).json({ url: url.toString() });
  } catch (e) {
    return res.status(502).json({ error: "could not resolve" });
  }
};
