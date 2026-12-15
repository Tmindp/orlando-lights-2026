#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const CHECK_URLS = args.has("--check-urls");
const STRICT_URLS = args.has("--strict-urls");

const JS_FILES = [
  "app.js",
  "i18n.js",
  "sw.js",
  "scripts/sync-sheet.mjs",
  "scripts/health-check.mjs",
  "netlify/functions/sheet-data.mjs",
  "netlify/functions/share.mjs"
];
const LOCALES = ["en", "es", "fr", "ht", "pt"];

function collectLeafKeys(obj, prefix = "", out = new Set()) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      collectLeafKeys(v, full, out);
    } else {
      out.add(full);
    }
  }
  return out;
}

const errors = [];
const warnings = [];
const summaryLines = ["## Orlando Lights Hub — Health Check Summary", ""];

// 1. JS Syntax Checks
for (const rel of JS_FILES) {
  try {
    execFileSync("node", ["--check", path.join(ROOT, rel)], { stdio: "pipe" });
  } catch (err) {
    errors.push(`Syntax error in ${rel}: ${err.stderr?.toString() || err.message}`);
  }
}
summaryLines.push(`- **JS syntax check:** ${JS_FILES.length} files checked.`);

// 2. 5-Locale Parity & Key Coverage Checks
const localeKeySets = {};
for (const code of LOCALES) {
  try {
    const raw = readFileSync(path.join(ROOT, "locales", `${code}.json`), "utf8");
    const json = JSON.parse(raw);
    localeKeySets[code] = collectLeafKeys(json);
  } catch (err) {
    errors.push(`Invalid JSON in locales/${code}.json: ${err.message}`);
  }
}

const enKeys = localeKeySets.en;
if (enKeys) {
  for (const code of LOCALES.slice(1)) {
    const other = localeKeySets[code];
    if (!other) continue;
    const missing = [...enKeys].filter(k => !other.has(k));
    const extra = [...other].filter(k => !enKeys.has(k));
    if (missing.length) errors.push(`locales/${code}.json missing ${missing.length} keys: ${missing.slice(0, 8).join(", ")}`);
    if (extra.length) errors.push(`locales/${code}.json has ${extra.length} extra keys: ${extra.slice(0, 8).join(", ")}`);
  }

  const indexHtml = readFileSync(path.join(ROOT, "index.html"), "utf8");
  const domKeys = new Set();
  for (const m of indexHtml.matchAll(/data-i18n(?:-[a-z]+)?=["']([^"']+)["']/g)) {
    domKeys.add(m[1]);
  }
  const missingDom = [...domKeys].filter(k => !enKeys.has(k));
  if (missingDom.length) errors.push(`index.html references missing i18n keys: ${missingDom.join(", ")}`);

  const appJs = readFileSync(path.join(ROOT, "app.js"), "utf8");
  const jsKeys = new Set();
  for (const m of appJs.matchAll(/(?:^|[^\w$.])t\(\s*["']([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)["']/g)) {
    jsKeys.add(m[1]);
  }
  const missingJs = [...jsKeys].filter(k => !enKeys.has(k));
  if (missingJs.length) errors.push(`app.js references missing i18n keys: ${missingJs.join(", ")}`);

  summaryLines.push(`- **i18n parity:** ${enKeys.size} leaf keys across ${LOCALES.length} locales (${domKeys.size} DOM keys, ${jsKeys.size} static JS keys).`);
}

// 3. Holiday Data JSON Integrity
let events = [];
let lights = [];
try {
  const raw = readFileSync(path.join(ROOT, "data/holiday-data.json"), "utf8");
  const parsed = JSON.parse(raw);
  events = Array.isArray(parsed?.events) ? parsed.events : [];
  lights = Array.isArray(parsed?.lights) ? parsed.lights : [];

  if (events.length < 200) errors.push(`Expected >= 200 events in holiday-data.json, got ${events.length}`);
  if (lights.length < 40) errors.push(`Expected >= 40 lights in holiday-data.json, got ${lights.length}`);

  const seenEventIds = new Set();
  const requiredEventFields = [
    "ID", "Title", "City", "Start_Date", "End_Date",
    "Photo_URL", "Source_URL", "Lat", "Lng",
    "Open_Days", "Stroller_OK", "With_Friends", "Holiday_Season"
  ];

  for (const ev of events) {
    const id = String(ev?.ID || "").trim();
    if (!id) {
      errors.push("Found event missing ID.");
      continue;
    }
    if (seenEventIds.has(id)) errors.push(`Duplicate event ID: ${id}`);
    seenEventIds.add(id);

    for (const field of requiredEventFields) {
      if (!String(ev[field] ?? "").trim()) {
        errors.push(`${id} missing required field: ${field}`);
      }
    }
    const lat = Number(ev.Lat);
    const lng = Number(ev.Lng);
    if (!Number.isFinite(lat) || lat < 27.0 || lat > 30.5 || !Number.isFinite(lng) || lng < -83.5 || lng > -80.0) {
      errors.push(`${id} (${ev.City}) coordinates out of Central Florida bounds: ${ev.Lat}, ${ev.Lng}`);
    }
  }

  const seenLightIds = new Set();
  // Photo_URL is optional: the UI renders no thumbnail when blank, and we'd
  // rather leave it empty than show a misleading stock photo.
  const requiredLightFields = ["Route_ID", "Cluster_Name", "Display_Name", "Street_Address", "Lat", "Lng"];
  for (const lg of lights) {
    const id = String(lg?.Route_ID || "").trim();
    if (!id) {
      errors.push("Found light display missing Route_ID.");
      continue;
    }
    if (seenLightIds.has(id)) errors.push(`Duplicate light Route_ID: ${id}`);
    seenLightIds.add(id);
    for (const field of requiredLightFields) {
      if (!String(lg[field] ?? "").trim()) {
        errors.push(`${id} missing required light field: ${field}`);
      }
    }
    if (!String(lg.Photo_URL ?? "").trim()) warnings.push(`${id} has no photo (optional).`);
  }

  const coffeeShops = Array.isArray(parsed?.coffeeShops) ? parsed.coffeeShops : [];
  if (coffeeShops.length < 25) errors.push(`Expected >= 25 coffeeShops in holiday-data.json, got ${coffeeShops.length}`);
  const bannedChains = /\b(starbucks|foxtail|dunkin|dutch\s*bros|barnie'?s|panera)\b/i;
  const seenCoffeeIds = new Set();
  for (const cs of coffeeShops) {
    const cid = String(cs?.Shop_ID || "").trim();
    const cname = String(cs?.Name || "").trim();
    if (!cid || !cname) errors.push("Found coffeeShop missing Shop_ID or Name.");
    if (seenCoffeeIds.has(cid)) errors.push(`Duplicate coffee Shop_ID: ${cid}`);
    seenCoffeeIds.add(cid);
    if (bannedChains.test(cname)) errors.push(`Chain coffee shop not allowed in Coffee_Shops: ${cname}`);
    if (!Number.isFinite(Number(cs?.Lat)) || !Number.isFinite(Number(cs?.Lng))) {
      errors.push(`Coffee shop ${cid} (${cname}) missing Lat/Lng`);
    }
    if (!String(cs?.Hours_Spec || "").includes("mon:")) {
      errors.push(`Coffee shop ${cid} (${cname}) missing structured Hours_Spec`);
    }
  }

  summaryLines.push(`- **Data snapshot:** ${events.length} events, ${lights.length} neighborhood light displays, ${coffeeShops.length} indie coffee shops verified.`);
} catch (err) {
  errors.push(`Failed reading/validating data/holiday-data.json: ${err.message}`);
}

// 4. Optional Live URL & Photo Audit
async function probeUrl(url, expectImage = false) {
  const headers = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: expectImage ? "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" : "text/html,application/xhtml+xml,*/*;q=0.8"
  };
  for (const method of ["HEAD", "GET"]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, { method, headers, redirect: "follow", signal: controller.signal });
      clearTimeout(timer);
      if (method === "HEAD" && (res.status === 403 || res.status === 405 || res.status === 501 || res.status >= 400)) {
        continue;
      }
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (res.body) {
        try { await res.body.cancel(); } catch {}
      }
      return { ok: res.status >= 200 && res.status < 400, status: res.status, ct };
    } catch (err) {
      clearTimeout(timer);
      if (method === "GET") {
        return { ok: false, status: 0, error: err.name === "AbortError" ? "Timeout" : err.message };
      }
    }
  }
  return { ok: false, status: 0, error: "Request failed" };
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const results = [];
  const runners = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      results.push(await worker(cur));
    }
  });
  await Promise.all(runners);
  return results;
}

if (CHECK_URLS && events.length) {
  const urlTargets = new Map();
  for (const ev of events) {
    for (const [kind, raw] of [["photo", ev.Photo_URL], ["source", ev.Source_URL]]) {
      const u = String(raw || "").trim();
      if (!/^https:\/\//i.test(u)) continue;
      if (!urlTargets.has(u)) urlTargets.set(u, { url: u, kind, ids: [] });
      urlTargets.get(u).ids.push(ev.ID);
    }
  }
  for (const lg of lights) {
    const u = String(lg.Photo_URL || "").trim();
    if (/^https:\/\//i.test(u)) {
      if (!urlTargets.has(u)) urlTargets.set(u, { url: u, kind: "photo", ids: [] });
      urlTargets.get(u).ids.push(lg.Route_ID);
    }
  }

  const targets = [...urlTargets.values()];
  const results = await runPool(targets, 12, async (item) => {
    const res = await probeUrl(item.url, item.kind === "photo");
    return { ...item, ...res };
  });

  const broken = results.filter(r => !r.ok);
  const okCount = results.length - broken.length;
  summaryLines.push(`- **Live URL check:** ${okCount}/${results.length} unique URLs returned HTTP 2xx/3xx.`);
  if (broken.length) {
    summaryLines.push("", "### Broken or Blocked URLs", "");
    summaryLines.push("| IDs | Type | Status | URL |");
    summaryLines.push("| --- | --- | --- | --- |");
    for (const b of broken) {
      const st = b.status ? `HTTP ${b.status}` : (b.error || "Error");
      const msg = `${b.ids.slice(0, 3).join(", ")} (${b.kind}) -> ${st}: ${b.url}`;
      if (STRICT_URLS) errors.push(msg);
      else warnings.push(msg);
      summaryLines.push(`| ${b.ids.slice(0, 3).join(", ")} | ${b.kind} | ${st} | ${b.url} |`);
    }
  }
}

if (warnings.length) {
  summaryLines.push("", `- **Warnings:** ${warnings.length}`);
}
if (errors.length) {
  summaryLines.push("", "### Errors", "");
  for (const e of errors) summaryLines.push(`- ${e}`);
} else {
  summaryLines.push("", "**Result:** PASS (0 errors).");
}

const summaryText = summaryLines.join("\n") + "\n";
console.log(summaryText);

if (process.env.GITHUB_STEP_SUMMARY) {
  try {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summaryText, "utf8");
  } catch (err) {
    console.warn("Could not write GITHUB_STEP_SUMMARY:", err.message);
  }
}

if (errors.length) {
  process.exit(1);
}
