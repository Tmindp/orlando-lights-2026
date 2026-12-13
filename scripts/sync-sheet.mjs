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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const JSON_PATH = path.join(REPO_ROOT, "data", "holiday-data.json");
const JS_PATH = path.join(REPO_ROOT, "data", "baked-data.js");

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

function rowsToObjects(rows, requiredHeader, isEvents) {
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
    if (isEvents) {
      const normalized = normalizeEventRow(rawObj, idx + 1);
      if (normalized.Title && normalized.ID) items.push(normalized);
    } else {
      const normalized = normalizeLightRow(rawObj, idx + 1);
      if (normalized) items.push(normalized);
    }
  });
  return items;
}

async function fetchValidCsv(url, label) {
  const res = await fetch(`${url}&_t=${Date.now()}`, {
    headers: { "User-Agent": "OrlandoLightsSyncBot/1.0" },
  });
  if (!res.ok) throw new Error(`${label} CSV HTTP ${res.status}`);
  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith("<") || trimmed.length < 40) {
    throw new Error(`${label} response is not valid CSV`);
  }
  return text;
}

async function main() {
  const force = process.argv.includes("--force");
  const [eventsCsv, lightsCsv] = await Promise.all([
    fetchValidCsv(EVENTS_URL, "Events"),
    fetchValidCsv(LIGHTS_URL, "Neighborhood_Lights"),
  ]);

  const events = rowsToObjects(parseCSV(eventsCsv), "Title", true);
  const lights = rowsToObjects(parseCSV(lightsCsv), "Display_Name", false);

  if (events.length < 50 || lights.length < 20) {
    throw new Error(`Sanity guard failed: events=${events.length}, lights=${lights.length}`);
  }

  if (!force) {
    try {
      const existingRaw = await fs.readFile(JSON_PATH, "utf8");
      const existing = JSON.parse(existingRaw);
      const nextCanonical = JSON.stringify({ events, lights });
      const prevCanonical = JSON.stringify({
        events: existing.events || [],
        lights: existing.lights || [],
      });
      if (nextCanonical === prevCanonical) {
        console.log(`No changes detected (${events.length} events, ${lights.length} lights); skipping write.`);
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
    events,
    lights,
  };

  const bakedJs = [
    "// Auto-synced fallback snapshot for zero-latency boot & offline resilience",
    `const BAKED_TIMESTAMP = Date.parse("${isoNow}");`,
    `const BAKED_EVENTS = ${JSON.stringify(events)};`,
    `const BAKED_LIGHTS = ${JSON.stringify(lights)};`,
    "",
  ].join("\n");

  await fs.writeFile(JSON_PATH, JSON.stringify(jsonPayload, null, 2) + "\n", "utf8");
  await fs.writeFile(JS_PATH, bakedJs, "utf8");
  console.log(`Synced ${events.length} events and ${lights.length} lights at ${isoNow}.`);
}

main().catch((err) => {
  console.error("Sync failed:", err.message || err);
  process.exit(1);
});
