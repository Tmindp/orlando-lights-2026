#!/usr/bin/env node
/**
 * Syncs verified 2026 Events & Neighborhood_Lights from the Master Google Sheet
 * into static fallback snapshots (data/holiday-data.json and data/baked-data.js).
 * Zero external dependencies — uses native Node 22+ fetch.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SHEET_ID = "1u5zx8INs-RQrcDUfbo1KlYPn6ff3-nJSZ9472fgVfH4";
const EVENTS_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Events`;
const LIGHTS_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Neighborhood_Lights`;
const MOVIES_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Movies`;
const COFFEE_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Coffee_Shops`;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const JSON_PATH = path.join(REPO_ROOT, "data", "holiday-data.json");
const JS_PATH = path.join(REPO_ROOT, "data", "baked-data.js");
const STARTER_MOVIES_PATH = path.join(REPO_ROOT, "data", "movies-starter.json");
const STARTER_COFFEE_PATH = path.join(REPO_ROOT, "data", "coffee-starter.json");

function parseCSV(text) {
  const rows = [];
  let cur = [];
  let val = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"' && inQuotes && next === '"') {
      val += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      cur.push(val.trim());
      val = "";
    } else if ((ch === "\n" || (ch === "\r" && next === "\n")) && !inQuotes) {
      if (ch === "\r") i++;
      cur.push(val.trim());
      if (cur.some((cell) => cell !== "")) rows.push(cur);
      cur = [];
      val = "";
    } else {
      val += ch;
    }
  }
  if (val !== "" || cur.length) {
    cur.push(val.trim());
    if (cur.some((cell) => cell !== "")) rows.push(cur);
  }
  return rows;
}

function toIsoDate(raw) {
  const v = String(raw || "").trim();
  if (!v) return "";
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    const yr = m[3].length === 2 ? "20" + m[3] : m[3];
    return `${yr}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  }
  m = v.match(/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})/);
  if (m) return `${m[1]}-${String(+m[2] + 1).padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  return v;
}

function legacySlugId(title, city, startDate) {
  const slug = `${title}-${city}-${startDate}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return slug ? `evt-${slug}` : "";
}

function parseCoord(val) {
  const s = String(val ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function normalizeEventRow(rawObj, rowIndex) {
  const lookup = {};
  for (const k of Object.keys(rawObj)) {
    lookup[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = String(rawObj[k] ?? "").trim();
  }

  const title = lookup.title || lookup.event_name || lookup.name || "";
  const city = lookup.city || lookup.location || "Central Florida";
  const startDate = toIsoDate(lookup.start_date || lookup.date || "");
  const endDate = toIsoDate(lookup.end_date) || startDate;

  const idKey =
    ["id", "event_id", "evt_id"].find((k) => lookup[k]) ||
    Object.keys(lookup).find((k) => /(^|_)id$/.test(k) && lookup[k]);
  let stableId = idKey ? lookup[idKey] : "";
  if (!stableId) {
    stableId = legacySlugId(title, city, startDate) || `evt-row-${rowIndex}`;
  }

  const costStr = lookup.admission_cost || lookup.cost || lookup.price || "Check Website";
  const priceTier =
    lookup.price_tier || (costStr.includes("$0") || costStr.toLowerCase().includes("free") ? "Free" : "Paid ($)");

  const out = {
    ID: stableId,
    Title: title,
    City: city,
    Drive_Zone: lookup.drive_zone || lookup.zone || "0-25 Mins (Core)",
    Category: lookup.category || "Holiday Event",
    Audience_Vibe: lookup.audience_vibe || lookup.vibe || "Family & Date Night",
    Start_Date: startDate,
    End_Date: endDate,
    Admission_Cost: costStr,
    Price_Tier: priceTier,
    Parking_Details: lookup.parking_details || lookup.parking || "Check venue website for parking details.",
    Best_Time: lookup.best_time || "Evening",
    Insider_Tip: lookup.insider_tip || lookup.tips || "Arrive early for easier parking.",
    Status: lookup.status || "Upcoming",
    Source_URL: lookup.source_url || lookup.url || "#",
  };

  const optStrings = [
    ["Photo_URL", lookup.photo_url || lookup.image_url || lookup.photo || ""],
    ["Photo_Spot", lookup.photo_spot || ""],
    ["Treat_Spot", lookup.treat_spot || lookup.cocoa_spot || lookup.treat || ""],
    ["Sponsor", lookup.sponsor || lookup.partner || lookup.presented_by || ""],
    ["Open_Days", lookup.open_days || ""],
    ["Open_Time", lookup.open_time || ""],
    ["Close_Time", lookup.close_time || ""],
    ["With_Friends", lookup.with_friends || ""],
    ["No_Car_Needed", lookup.no_car_needed || ""],
    ["Stroller_OK", lookup.stroller_ok || ""],
    ["Crowd_Level", lookup.crowd_level || ""],
    ["Faith_Based", lookup.faith_based || lookup.christian || lookup.religious || ""],
    ["Holiday_Season", lookup.holiday_season || lookup.season || ""],
    ["Cultural_Tags", lookup.cultural_tags || lookup.tags || ""],
  ];
  for (const [k, v] of optStrings) {
    if (v) out[k] = v;
  }

  const lat = parseCoord(lookup.lat);
  const lng = parseCoord(lookup.lng);
  if (lat !== null && lng !== null) {
    out.Lat = lat;
    out.Lng = lng;
  }
  return out;
}

function normalizeLightRow(rawObj, rowIndex) {
  const lookup = {};
  for (const k of Object.keys(rawObj)) {
    lookup[String(k).trim()] = String(rawObj[k] ?? "").trim();
  }
  if (!lookup.Display_Name && !lookup.Route_ID) return null;

  const out = {
    Route_ID: lookup.Route_ID || `LGT-ROW-${rowIndex}`,
    Cluster_Name: lookup.Cluster_Name || "",
    Display_Name: lookup.Display_Name || "",
    Neighborhood_City: lookup.Neighborhood_City || "",
    Street_Address: lookup.Street_Address || "",
    FM_Radio_Station: lookup.FM_Radio_Station || "",
    Hours: lookup.Hours || "",
    Highlights_and_Notes: lookup.Highlights_and_Notes || "",
    Best_Order_Stop: lookup.Best_Order_Stop || "",
    Google_Maps_Route_Link: lookup.Google_Maps_Route_Link || "",
  };

  const lat = parseCoord(lookup.Lat);
  const lng = parseCoord(lookup.Lng);
  if (lat !== null && lng !== null) {
    out.Lat = lat;
    out.Lng = lng;
  }
  if (lookup.Photo_URL) out.Photo_URL = lookup.Photo_URL;
  if (lookup.End_Date) out.End_Date = lookup.End_Date;
  return out;
}

function normalizeMovieRow(rawObj, rowIndex) {
  const lookup = {};
  for (const k of Object.keys(rawObj)) {
    lookup[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = String(rawObj[k] ?? "").trim();
  }
  const title = lookup.title || lookup.movie_title || lookup.name || "";
  if (!title) return null;

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const id = lookup.id || lookup.movie_id || (slug ? `mov-${slug}` : `MOV-${String(rowIndex).padStart(3, "0")}`);
  const ratingNum = parseCoord(lookup.rating || lookup.imdb_rating);
  const runtimeNum = parseCoord(lookup.runtime_mins || lookup.runtime);
  const yearNum = parseCoord(lookup.year);

  const out = {
    ID: id,
    Title: title,
    Year: yearNum !== null ? Math.round(yearNum) : 2026,
    Shelf: lookup.shelf || "New Cozy",
    Network: lookup.network || "Hallmark",
    Streaming_Services: lookup.streaming_services || lookup.streaming || "Hallmark+",
    Premiere_Or_Airing: lookup.premiere_or_airing || lookup.airing || "Streaming this season",
    Rating: ratingNum !== null ? Math.round(ratingNum * 10) / 10 : 6.5,
    Verdict_Badge: lookup.verdict_badge || lookup.verdict || "Cozy Pick",
    Runtime_Mins: runtimeNum !== null ? Math.round(runtimeNum) : 86,
    Age_Band: lookup.age_band || "All Ages",
    Content_Rating: lookup.content_rating || "TV-G",
    Tropes: lookup.tropes || lookup.vibes || "Small-Town",
    Short_Blurb: lookup.short_blurb || lookup.blurb || lookup.description || "",
    Cozy_Twist: lookup.cozy_twist || "",
    Outing_Vibe: (lookup.outing_vibe || "LIGHTS").toUpperCase(),
    IMDb_URL: lookup.imdb_url || lookup.imdb_or_trailer_url || `https://www.imdb.com/find/?q=${encodeURIComponent(title)}`,
    Icon: lookup.icon || "🎬🎄",
  };
  if (lookup.release_date || lookup.premiere_date) {
    out.Release_Date = toIsoDate(lookup.release_date || lookup.premiere_date);
  }
  if (lookup.broadcast_time || lookup.air_time) {
    out.Broadcast_Time = lookup.broadcast_time || lookup.air_time;
  }
  if (lookup.poster_url || lookup.photo_url) {
    out.Poster_URL = lookup.poster_url || lookup.photo_url;
  }
  return out;
}

function normalizeCoffeeRow(rawObj, rowIndex) {
  const lookup = {};
  for (const k of Object.keys(rawObj)) {
    lookup[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = String(rawObj[k] ?? "").trim();
  }
  const name = lookup.name || lookup.shop_name || lookup.title || "";
  if (!name) return null;

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const id = lookup.shop_id || lookup.id || (slug ? `cof-${slug}` : `COF-${String(rowIndex).padStart(2, "0")}`);
  const ratingNum = parseCoord(lookup.google_rating || lookup.rating);
  const reviewNum = parseCoord(lookup.review_count || lookup.reviews);
  const lat = parseCoord(lookup.lat);
  const lng = parseCoord(lookup.lng);
  const featured = String(lookup.featured || "").toLowerCase() === "true";

  const out = {
    Shop_ID: id,
    Name: name,
    Neighborhood: lookup.neighborhood || lookup.area || lookup.city || "Central Florida",
    City: lookup.city || "Orlando",
    Address: lookup.address || "",
    Google_Rating: ratingNum !== null ? Math.round(ratingNum * 10) / 10 : 4.6,
    Review_Count: reviewNum !== null ? Math.round(reviewNum) : 0,
    Hours_Display: lookup.hours_display || lookup.hours || "Check Google Maps for hours",
    Hours_Spec: lookup.hours_spec || "",
    Vibes: lookup.vibes || lookup.tags || "cozy_games",
    Signature_Drink: lookup.signature_drink || lookup.highlight || "Craft Espresso & Seasonal Lattes",
    Insider_Note: lookup.insider_note || lookup.notes || "",
    Website: lookup.website || lookup.url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + " " + (lookup.address || lookup.city || "FL"))}`,
    Featured: featured,
    Wifi: lookup.wifi || "",
    Workspace: lookup.workspace || "",
    Size: lookup.size || "",
    Instagram: lookup.instagram || "",
    TikTok: lookup.tiktok || "",
    Holiday_Hours: lookup.holiday_hours || "",
  };
  if (lat !== null && lng !== null) {
    out.Lat = lat;
    out.Lng = lng;
  }
  return out;
}

function rowsToObjects(rows, requiredHeader, mode) {
  const headerIdx = rows.findIndex((r) =>
    r.some((cell) => String(cell || "").trim().toLowerCase() === requiredHeader.toLowerCase())
  );
  if (headerIdx === -1) return [];
  const headers = rows[headerIdx];
  const items = [];
  rows.slice(headerIdx + 1).forEach((r, idx) => {
    const rawObj = {};
    headers.forEach((h, cIdx) => {
      rawObj[h] = r[cIdx] || "";
    });
    if (mode === "events") {
      const normalized = normalizeEventRow(rawObj, idx + 1);
      if (normalized.Title && normalized.ID) items.push(normalized);
    } else if (mode === "movies") {
      const normalized = normalizeMovieRow(rawObj, idx + 1);
      if (normalized) items.push(normalized);
    } else if (mode === "coffee") {
      const normalized = normalizeCoffeeRow(rawObj, idx + 1);
      if (normalized) items.push(normalized);
    } else {
      const normalized = normalizeLightRow(rawObj, idx + 1);
      if (normalized) items.push(normalized);
    }
  });
  return items;
}

async function fetchValidCsv(url, label) {
  const res = await fetch(`${url}&_t=${Date.now()}`, {
    headers: { "User-Agent": "OrlandoLightsSyncBot/1.2" },
  });
  if (!res.ok) throw new Error(`${label} CSV HTTP ${res.status}`);
  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith("<") || trimmed.length < 40) {
    throw new Error(`${label} response is not valid CSV`);
  }
  return text;
}

async function loadStarterMovies() {
  try {
    const raw = await fs.readFile(STARTER_MOVIES_PATH, "utf8");
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map((m, i) => normalizeMovieRow(m, i + 1)).filter(Boolean) : [];
  } catch {
    return [];
  }
}

async function fetchOptionalMovies() {
  try {
    const csv = await fetchValidCsv(MOVIES_URL, "Movies");
    const head = csv.slice(0, 600).toLowerCase();
    // Guard against Google Sheets gviz silently returning Sheet 1 (Events) when no Movies tab exists
    if (!head.includes("streaming_services") && !head.includes("runtime_mins") && !head.includes("cozy_twist")) {
      return null;
    }
    const parsed = rowsToObjects(parseCSV(csv), "Streaming_Services", "movies");
    return parsed.length >= 5 ? parsed : null;
  } catch {
    return null;
  }
}

async function loadStarterCoffee() {
  try {
    const raw = await fs.readFile(STARTER_COFFEE_PATH, "utf8");
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map((c, i) => normalizeCoffeeRow(c, i + 1)).filter(Boolean) : [];
  } catch {
    return [];
  }
}

async function fetchOptionalCoffee() {
  try {
    const csv = await fetchValidCsv(COFFEE_URL, "Coffee_Shops");
    const head = csv.slice(0, 600).toLowerCase();
    if (!head.includes("hours_spec") && !head.includes("google_rating") && !head.includes("shop_id")) {
      return null;
    }
    const parsed = rowsToObjects(parseCSV(csv), "Hours_Spec", "coffee");
    return parsed.length >= 5 ? parsed : null;
  } catch {
    return null;
  }
}

async function main() {
  const force = process.argv.includes("--force");
  const localOnly = process.argv.includes("--local");

  let events = [];
  let lights = [];
  let movies = null;
  let coffeeShops = null;

  if (localOnly) {
    const existing = JSON.parse(await fs.readFile(JSON_PATH, "utf8"));
    events = existing.events || [];
    lights = existing.lights || [];
    movies = (Array.isArray(existing.movies) && existing.movies.length) ? existing.movies : await loadStarterMovies();
    coffeeShops = (Array.isArray(existing.coffeeShops) && existing.coffeeShops.length) ? existing.coffeeShops : await loadStarterCoffee();
  } else {
    const [eventsCsv, lightsCsv, sheetMovies, sheetCoffee] = await Promise.all([
      fetchValidCsv(EVENTS_URL, "Events"),
      fetchValidCsv(LIGHTS_URL, "Neighborhood_Lights"),
      fetchOptionalMovies(),
      fetchOptionalCoffee(),
    ]);

    events = rowsToObjects(parseCSV(eventsCsv), "Title", "events");
    lights = rowsToObjects(parseCSV(lightsCsv), "Display_Name", "lights");
    movies = sheetMovies || (await loadStarterMovies());
    coffeeShops = sheetCoffee || (await loadStarterCoffee());
  }

  if (events.length < 50 || lights.length < 20) {
    throw new Error(`Sanity guard failed: events=${events.length}, lights=${lights.length}`);
  }

  if (!force) {
    try {
      const existingRaw = await fs.readFile(JSON_PATH, "utf8");
      const existing = JSON.parse(existingRaw);
      const nextCanonical = JSON.stringify({ events, lights, movies, coffeeShops });
      const prevCanonical = JSON.stringify({
        events: existing.events || [],
        lights: existing.lights || [],
        movies: existing.movies || [],
        coffeeShops: existing.coffeeShops || [],
      });
      if (nextCanonical === prevCanonical) {
        console.log(`No changes detected (${events.length} events, ${lights.length} lights, ${movies.length} movies, ${coffeeShops.length} coffee shops); skipping write.`);
        return;
      }
    } catch {
      // Missing or invalid existing file — proceed with write
    }
  }

  const isoNow = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const jsonPayload = {
    ok: true,
    bakedAt: isoNow,
    source: "Central_Florida_Holiday_Hub_2026",
    eventCount: events.length,
    lightCount: lights.length,
    movieCount: movies.length,
    coffeeCount: coffeeShops.length,
    events,
    lights,
    movies,
    coffeeShops,
  };

  const bakedJs = [
    "// Auto-synced fallback snapshot for zero-latency boot & offline resilience",
    `const BAKED_TIMESTAMP = Date.parse("${isoNow}");`,
    `const BAKED_EVENTS = ${JSON.stringify(events)};`,
    `const BAKED_LIGHTS = ${JSON.stringify(lights)};`,
    `const BAKED_MOVIES = ${JSON.stringify(movies)};`,
    `const BAKED_COFFEE_SHOPS = ${JSON.stringify(coffeeShops)};`,
    "",
  ].join("\n");

  await fs.writeFile(JSON_PATH, JSON.stringify(jsonPayload, null, 2) + "\n", "utf8");
  await fs.writeFile(JS_PATH, bakedJs, "utf8");
  console.log(`Synced ${events.length} events, ${lights.length} lights, ${movies.length} movies, and ${coffeeShops.length} coffee shops at ${isoNow}.`);
}

main().catch((err) => {
  console.error("Sync failed:", err.message || err);
  process.exit(1);
});
