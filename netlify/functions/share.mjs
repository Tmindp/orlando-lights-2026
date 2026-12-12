import { readFileSync } from "node:fs";

const SITE_ORIGIN = "https://orlando-lights-2026.netlify.app";
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/icons/og-image.png`;
const SUPPORTED_LANGS = new Set(["en", "es", "fr", "ht", "pt"]);

const LOCALIZED_TITLES = {
  en: {
    siteName: "Orlando Lights & Holiday Hub",
    fallbackTitle: "Orlando Lights & Holiday Hub 2026",
    fallbackDesc: "Christmas lights, New Year's Eve countdowns, Three Kings Day festivals & FM light drives around Orlando.",
    lineupPrefix: "{count}-Stop Orlando Holiday Lineup"
  },
  es: {
    siteName: "Orlando Lights & Holiday Hub",
    fallbackTitle: "Guía Navideña, Año Nuevo y Reyes Orlando 2026",
    fallbackDesc: "Luces navideñas, conteos de Año Nuevo, festivales del Día de los Reyes y rutas con radio FM en Orlando.",
    lineupPrefix: "Itinerario de {count} paradas en Orlando"
  },
  fr: {
    siteName: "Orlando Lights & Holiday Hub",
    fallbackTitle: "Orlando Lights & Holiday Hub 2026",
    fallbackDesc: "Illuminations de Noël, réveillon du Nouvel An, fête des Rois mages et circuits radio FM à Orlando.",
    lineupPrefix: "Programme de {count} étapes à Orlando"
  },
  ht: {
    siteName: "Orlando Lights & Holiday Hub",
    fallbackTitle: "Orlando Lights & Holiday Hub 2026",
    fallbackDesc: "Limyè Nwèl, fèt Nouvèl Ane, Jou Wa yo ak wout limyè radyo FM toupre Orlando.",
    lineupPrefix: "Pwogram {count} arè nan Orlando"
  },
  pt: {
    siteName: "Orlando Lights & Holiday Hub",
    fallbackTitle: "Orlando Lights & Holiday Hub 2026",
    fallbackDesc: "Luzes de Natal, Réveillon, Dia de Reis e rotas com rádio FM em Orlando.",
    lineupPrefix: "Roteiro com {count} paradas em Orlando"
  }
};

let eventsById = null;
function getEventsMap() {
  if (eventsById) return eventsById;
  eventsById = new Map();
  try {
    const raw = readFileSync(new URL("../../data/holiday-data.json", import.meta.url), "utf8");
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed?.events) ? parsed.events : [];
    for (const ev of list) {
      if (ev && ev.ID) eventsById.set(String(ev.ID).trim(), ev);
    }
  } catch {
    // Fallback gracefully to empty map if snapshot fails to load
  }
  return eventsById;
}

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function ogImageFor(photoUrl) {
  const s = String(photoUrl || "").trim();
  if (s.startsWith("https://")) {
    return `${SITE_ORIGIN}/.netlify/images?url=${encodeURIComponent(s)}&w=1200&h=630&fit=cover&fm=jpg&q=82`;
  }
  return DEFAULT_OG_IMAGE;
}

function formatDateSpan(start, end) {
  const s = String(start || "").trim();
  const e = String(end || "").trim();
  if (!s) return "";
  return !e || s === e ? s : `${s} – ${e}`;
}

export default async (req) => {
  const url = new URL(req.url);
  const rawLang = (url.searchParams.get("lang") || "").trim().toLowerCase();
  const lang = SUPPORTED_LANGS.has(rawLang) ? rawLang : "en";
  const copy = LOCALIZED_TITLES[lang] || LOCALIZED_TITLES.en;
  const langSuffix = lang !== "en" ? `&lang=${encodeURIComponent(lang)}` : "";

  const segments = url.pathname.split("/").filter(Boolean);
  const map = getEventsMap();

  let title = copy.fallbackTitle;
  let desc = copy.fallbackDesc;
  let image = DEFAULT_OG_IMAGE;
  let canonicalUrl = `${SITE_ORIGIN}${url.pathname}${url.search}`;
  let destPath = "/";

  if (segments[0] === "s" && segments[1] === "e" && segments[2]) {
    const eventId = decodeURIComponent(segments[2]).trim();
    const ev = map.get(eventId);
    if (ev) {
      title = `${ev.Title} — ${ev.City}`;
      const dateStr = formatDateSpan(ev.Start_Date, ev.End_Date);
      const parts = [dateStr, ev.Admission_Cost, ev.Parking_Details].filter(Boolean);
      desc = parts.join(" • ").slice(0, 180);
      image = ogImageFor(ev.Photo_URL);
      destPath = `/?event=${encodeURIComponent(ev.ID)}${langSuffix}`;
    } else if (lang !== "en") {
      destPath = `/?lang=${encodeURIComponent(lang)}`;
    }
  } else if (segments[0] === "s" && segments[1] === "plan") {
    const lineupRaw = url.searchParams.get("lineup") || "";
    const ids = lineupRaw
      .split(",")
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const seen = new Set();
    const items = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const ev = map.get(id);
      if (ev) items.push(ev);
    }
    if (items.length > 0) {
      const cities = Array.from(new Set(items.map(e => String(e.City || "").trim()).filter(Boolean))).slice(0, 3).join(", ");
      const prefix = copy.lineupPrefix.replace("{count}", String(items.length));
      title = cities ? `${prefix}: ${cities}` : prefix;
      desc = items.map((e, i) => `${i + 1}. ${e.Title}`).join(" → ").slice(0, 185);
      image = ogImageFor(items[0].Photo_URL);
      const cleanLineup = items.map(e => e.ID).join(",");
      destPath = `/?lineup=${encodeURIComponent(cleanLineup)}${langSuffix}`;
    } else if (lang !== "en") {
      destPath = `/?lang=${encodeURIComponent(lang)}`;
    }
  } else if (lang !== "en") {
    destPath = `/?lang=${encodeURIComponent(lang)}`;
  }

  const destUrl = `${SITE_ORIGIN}${destPath}`;
  const html = `<!DOCTYPE html>
<html lang="${escHtml(lang)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(desc)}" />
  <meta name="robots" content="noindex, follow" />
  <link rel="canonical" href="${escHtml(canonicalUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${escHtml(copy.siteName)}" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(desc)}" />
  <meta property="og:url" content="${escHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escHtml(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(title)}" />
  <meta name="twitter:description" content="${escHtml(desc)}" />
  <meta name="twitter:image" content="${escHtml(image)}" />
  <meta http-equiv="refresh" content="0;url=${escHtml(destUrl)}" />
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; font-family:system-ui,-apple-system,sans-serif; background:#0B1310; color:#F8FAFC; padding:24px; text-align:center; }
    .card { max-width:440px; padding:24px; border-radius:18px; background:#12201B; border:1px solid rgba(251,191,36,0.35); }
    h1 { font-size:1.15rem; margin:0 0 8px; }
    p { font-size:0.88rem; color:#CBD5E1; margin:0 0 18px; line-height:1.45; }
    a { display:inline-block; padding:10px 18px; border-radius:999px; background:#FBBF24; color:#0F172A; font-weight:800; text-decoration:none; }
  </style>
  <script>window.location.replace(${JSON.stringify(destPath)});</script>
</head>
<body>
  <div class="card">
    <h1>${escHtml(title)}</h1>
    <p>${escHtml(desc)}</p>
    <a href="${escHtml(destPath)}">Open in Orlando Lights 2026 &rarr;</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, follow",
      "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, max-age=3600, stale-while-revalidate=86400"
    }
  });
};

export const config = {
  path: "/s/*"
};
