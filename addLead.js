// /api/addLead.js - Vercel Serverless Function
// Receives JSON from your website form and forwards it to LMR CRM as XML.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch {} }
  const b = body || {};

  const parts = (b.name || "").trim().split(/\s+/);
  const first_name = parts.shift() || "";
  const last_name = parts.join(" ");
  const phone = (b.phone || "").trim();
  const zip = String(b.zip || "").replace(/[^0-9]/g, "");

  const escapeXml = (s = "") =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  const xml = `
  <xmlData>
    <apiauthkey>${process.env.LMR_API_KEY}</apiauthkey>
    <secretkey>${process.env.LMR_SECRET_KEY}</secretkey>
    <records>
      <contact>
        <first_name>${escapeXml(first_name)}</first_name>
        <last_name>${escapeXml(last_name)}</last_name>
        <status_1>Lead</status_1>
        <status_2>${escapeXml(b.utm_source || "Website")}</status_2>
        <email>${escapeXml(b.email || "")}</email>
        <mobile>${escapeXml(phone)}</mobile>
        <postal_code>${escapeXml(zip)}</postal_code>
        <web_address>${escapeXml(b.page_url || "")}</web_address>
        <comments>${escapeXml([
          \`Goal: \${b.goal || ""}\`,
          \`Obstacles: \${(b.obstacles || []).join(", ")}\`,
          \`Consent: \${b.consent_text || ""}\`,
          \`Submitted: \${b.submitted_at || ""}\`,
          \`UTMs: \${b.utm_source || ""}/\${b.utm_medium || ""}/\${b.utm_campaign || ""}\`,
          \`gclid: \${b.gclid || ""}\`
        ].join(" | "))}</comments>
      </contact>
    </records>
  </xmlData>`.trim();

  try {
    const r = await fetch("https://1730.lmrweb2.com/api2/addRecord/", {
      method: "POST",
      headers: { "Content-Type": "application/xml", Accept: "application/xml" },
      body: xml
    });
    const text = await r.text();
    let ids = null; try { ids = JSON.parse(text); } catch {}
    if (!r.ok) return res.status(r.status).json({ ok: false, error: text });
    if (Array.isArray(ids)) return res.status(200).json({ ok: true, contact_ids: ids });
    if (/440[1-5]/.test(text)) return res.status(400).json({ ok: false, error: text });
    return res.status(200).json({ ok: true, raw: text });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message || String(e) });
  }
}
