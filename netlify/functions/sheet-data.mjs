// Same-origin Netlify Function proxy for Central_Florida_Holiday_Hub_2026.
// Caches the Google Sheets CSVs on Netlify's durable edge CDN for 30 minutes
// (stale-while-revalidate 24 hours) so visitors never trigger Google 429 limits,
// ad blockers, or corporate/school Wi-Fi blocks.

const SHEET_ID = "1u5zx8INs-RQrcDUfbo1KlYPn6ff3-nJSZ9472fgVfH4";
const EVENTS_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Events`;
const LIGHTS_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Neighborhood_Lights`;
const MOVIES_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Movies`;
const COFFEE_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Coffee_Shops`;

async function fetchValidCsv(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "OrlandoLightsHub/10.9" }
    });
    if (!res.ok) return null;
    const text = await res.text();
    const trimmed = text.trim();
    // Guard against Google returning an HTML login/CAPTCHA page instead of CSV
    if (!trimmed || trimmed.startsWith("<") || trimmed.length < 40) return null;
    return text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isRealMoviesCsv(text) {
  if (!text) return false;
  const head = text.slice(0, 600).toLowerCase();
  // Google Sheets gviz silently falls back to Sheet 1 (Events) if a tab doesn't exist yet.
  return head.includes("streaming_services") || head.includes("runtime_mins") || head.includes("cozy_twist");
}

function isRealCoffeeCsv(text) {
  if (!text) return false;
  const head = text.slice(0, 600).toLowerCase();
  return head.includes("hours_spec") || head.includes("google_rating") || head.includes("shop_id");
}

export default async () => {
  const [eventsCsv, lightsCsv, rawMoviesCsv, rawCoffeeCsv] = await Promise.all([
    fetchValidCsv(EVENTS_URL),
    fetchValidCsv(LIGHTS_URL),
    fetchValidCsv(MOVIES_URL),
    fetchValidCsv(COFFEE_URL)
  ]);

  const moviesCsv = isRealMoviesCsv(rawMoviesCsv) ? rawMoviesCsv : "";
  const coffeeCsv = isRealCoffeeCsv(rawCoffeeCsv) ? rawCoffeeCsv : "";

  if (!eventsCsv && !lightsCsv) {
    return new Response(JSON.stringify({ ok: false, error: "Upstream unavailable" }), {
      status: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      fetchedAt: Date.now(),
      eventsCsv: eventsCsv || "",
      lightsCsv: lightsCsv || "",
      moviesCsv,
      coffeeCsv
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "Netlify-CDN-Cache-Control": "public, durable, max-age=1800, stale-while-revalidate=86400"
      }
    }
  );
};

export const config = {
  path: "/api/sheet-data"
};
