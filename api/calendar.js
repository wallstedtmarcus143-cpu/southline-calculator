// Live calendar feed (.ics) for phone calendars. The link carries a private token that the
// app created for that person; the database function calendar_feed only answers for valid tokens.
const SUPABASE_URL = process.env.SUPABASE_URL || "https://ulvgfmhietkjqmluenpl.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_FBAZTWY11xU2bCIAkf7TPg_yJHD0rxE";

const VTZ = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE"
];
const txt = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (l) => { let o = ""; while (l.length > 73) { o += l.slice(0, 73) + "\r\n "; l = l.slice(73); } return o + l; };
const pad = (n) => (n < 10 ? "0" : "") + n;

function build(rows) {
  const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Southline Capital//Team calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Southline team", "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H", ...VTZ];
  for (const row of rows) {
    const e = row.data || {};
    const m = String(e.date || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) continue;
    const d = m[1] + m[2] + m[3];
    const L = ["BEGIN:VEVENT", "UID:" + row.id + "@southline", "DTSTAMP:" + now];
    if (e.allDay || !/^\d{2}:\d{2}$/.test(e.start || "")) {
      const nd = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1));
      L.push("DTSTART;VALUE=DATE:" + d, "DTEND;VALUE=DATE:" + nd.getUTCFullYear() + pad(nd.getUTCMonth() + 1) + pad(nd.getUTCDate()));
    } else {
      const end = /^\d{2}:\d{2}$/.test(e.end || "") && e.end > e.start ? e.end : pad(Math.min(23, +e.start.slice(0, 2) + 1)) + e.start.slice(2);
      L.push("DTSTART;TZID=Europe/Madrid:" + d + "T" + e.start.replace(":", "") + "00", "DTEND;TZID=Europe/Madrid:" + d + "T" + end.replace(":", "") + "00");
    }
    const who = Array.isArray(e.who) ? e.who : [];
    L.push("SUMMARY:" + txt((who.length ? "[" + who.map((p) => p[0]).join("") + "] " : "") + (e.title || e.type || "Event")));
    if (e.location) L.push("LOCATION:" + txt(e.location));
    L.push("DESCRIPTION:" + txt([e.type, who.length ? "Who: " + who.join(", ") : "", row.project_name ? "Project: " + row.project_name : "", e.notes].filter(Boolean).join("\n")));
    if (e.type) L.push("CATEGORIES:" + txt(e.type));
    if (Number(e.remind) >= 0) L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + txt(e.title || e.type || "Reminder"), "TRIGGER:-PT" + Number(e.remind) + "M", "END:VALARM");
    L.push("END:VEVENT");
    out.push(...L);
  }
  out.push("END:VCALENDAR");
  return out.map(fold).join("\r\n") + "\r\n";
}

module.exports = async (req, res) => {
  const t = String((req.query && req.query.t) || "");
  if (!/^[a-f0-9]{48}$/.test(t)) return res.status(404).send("Not found");
  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/rpc/calendar_feed", {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, authorization: "Bearer " + SUPABASE_KEY, "content-type": "application/json" },
      body: JSON.stringify({ p_token: t })
    });
    if (!r.ok) return res.status(502).send("Calendar unavailable");
    const rows = await r.json();
    res.setHeader("content-type", "text/calendar; charset=utf-8");
    res.setHeader("content-disposition", 'inline; filename="southline.ics"');
    res.setHeader("cache-control", "private, max-age=300");
    return res.status(200).send(build(Array.isArray(rows) ? rows : []));
  } catch (e) {
    return res.status(502).send("Calendar unavailable");
  }
};
