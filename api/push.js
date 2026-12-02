// Push reminders. Two jobs:
//  GET  /api/push?key=1  gives the app the public key it needs to sign a phone up for reminders.
//  POST /api/push        is called every minute by the database job (with its private secret).
//                        It fetches the reminders that are due and sends them to the phones.
// No settings are needed in Vercel: the keys are created once and kept in the database.
const webpush = require("web-push");
const SUPABASE_URL = process.env.SUPABASE_URL || "https://ulvgfmhietkjqmluenpl.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_FBAZTWY11xU2bCIAkf7TPg_yJHD0rxE";

async function rpc(name, args) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, authorization: "Bearer " + SUPABASE_KEY, "content-type": "application/json" },
    body: JSON.stringify(args || {})
  });
  if (!r.ok) throw new Error(name + " " + r.status);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  try {
    if (req.method === "GET") {
      const key = await rpc("push_public_key");
      if (!key) return res.status(503).json({ error: "not ready" });
      return res.status(200).json({ key });
    }
    if (req.method !== "POST") return res.status(405).end();
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
    const secret = String((body && body.secret) || "");
    if (!/^[a-f0-9]{64}$/.test(secret)) return res.status(403).end();

    let keys = await rpc("push_keys", { p_secret: secret });
    keys = Array.isArray(keys) ? keys[0] : keys;
    if (!keys) return res.status(403).end();
    if (!keys.vapid_public) {
      const k = webpush.generateVAPIDKeys();
      const set = await rpc("push_keys", { p_secret: secret, p_pub: k.publicKey, p_priv: k.privateKey });
      keys = Array.isArray(set) ? set[0] : set;
    }
    const due = await rpc("push_due", { p_secret: secret });
    if (!Array.isArray(due) || !due.length) return res.status(200).json({ sent: 0 });

    const host = req.headers["x-forwarded-host"] || req.headers.host || "southline.app";
    const opts = { vapidDetails: { subject: "https://" + host, publicKey: keys.vapid_public, privateKey: keys.vapid_private }, TTL: 3600, urgency: "high" };
    let sent = 0;
    await Promise.all(due.map(async (d) => {
      const payload = JSON.stringify({ title: d.title, body: d.body, tag: "ev-" + d.tag, url: "/#cal" });
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, opts);
        sent++;
      } catch (e) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) await rpc("push_drop", { p_secret: secret, p_endpoint: d.endpoint }).catch(() => {});
      }
    }));
    return res.status(200).json({ sent });
  } catch (e) {
    return res.status(502).json({ error: "unavailable" });
  }
};
