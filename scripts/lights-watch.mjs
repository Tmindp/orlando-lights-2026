#!/usr/bin/env node
// Weekly light-drive watcher.
// Fetches trusted Orlando Christmas-lights roundups, pulls out street addresses and
// "closed / moved / not running" notes, and compares them with the Neighborhood_Lights
// snapshot in data/holiday-data.json. Anything new is reported (stdout, GitHub step
// summary, and optionally a rolling GitHub issue) so a human can review and update the sheet.
//
// Usage:
//   node scripts/lights-watch.mjs            # report to stdout
//   node scripts/lights-watch.mjs --json     # machine-readable output
//   node scripts/lights-watch.mjs --issue    # also open/update a GitHub issue (needs gh + GH_TOKEN)
//
// Reviewed-and-skipped items go in data/lights-watch-ignore.json so they stop repeating.

import { readFile } from "node:fs/promises";
import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));

export const SOURCES = [
  {
    name: "LiveLoveRunTravel — Best Orlando Christmas Lights Neighborhoods",
    url: "https://liveloveruntravel.com/best-orlando-christmas-lights-neighborhoods/",
  },
];

const STREET_TYPES = [
  "Street", "St", "Avenue", "Ave", "Road", "Rd", "Drive", "Dr", "Lane", "Ln", "Court", "Ct",
  "Circle", "Cir", "Way", "Boulevard", "Blvd", "Trail", "Trl", "Place", "Pl", "Loop",
  "Terrace", "Ter", "Parkway", "Pkwy", "Run", "Cove", "Path", "Point", "Pt",
];
const TYPE_ALIASES = {
  street: "st", avenue: "ave", road: "rd", drive: "dr", lane: "ln", court: "ct", circle: "cir",
  boulevard: "blvd", trail: "trl", place: "pl", terrace: "ter", parkway: "pkwy", point: "pt",
};
const ADDRESS_RE = new RegExp(
  String.raw`\b(\d{2,5})\s+((?:[NSEW]\.?\s+)?(?:[A-Z][A-Za-z'’.]+\s+){0,3}?)(` + STREET_TYPES.join("|") + String.raw`)\b\.?`,
  "g"
);
const CLOSURE_RE = /\b(closed|no longer|not (?:running|happening|decorating|open)|cancel(?:l)?ed|stopped|retired|moved to|has moved|have moved|on hiatus|taking a break|not returning)\b/i;

function htmlToText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|br|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&#8212;|&mdash;/g, "—")
    .replace(/&#x?[0-9a-f]+;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

function headings(html) {
  const out = [];
  const re = /<h([2-4])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(html))) {
    const t = htmlToText(m[2]).replace(/\s+/g, " ").trim();
    if (t) out.push(t);
  }
  return out;
}

// "4101 Summerwood Ave" -> "4101 summerwood ave"; directional prefixes dropped.
export function addressKey(num, name, type) {
  const t = String(type || "").toLowerCase().replace(/\.$/, "");
  const cleanName = String(name || "")
    .toLowerCase()
    .replace(/[’'.]/g, "")
    .replace(/^(n|s|e|w|north|south|east|west)\s+/, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
  return `${num} ${cleanName} ${TYPE_ALIASES[t] || t}`.replace(/\s+/g, " ").trim();
}

export function extractAddresses(text) {
  const found = new Map();
  for (const m of String(text).matchAll(ADDRESS_RE)) {
    const num = m[1];
    const name = m[2].trim();
    if (!name) continue;
    const before = String(text).slice(Math.max(0, m.index - 24), m.index).toLowerCase();
    if (/copyright|©|\(c\)/.test(before)) continue;
    const key = addressKey(num, name, m[3]);
    if (!found.has(key)) {
      const start = Math.max(0, m.index - 140);
      const context = String(text).slice(start, m.index + m[0].length + 160).replace(/\s+/g, " ").trim();
      found.set(key, { key, raw: m[0].trim(), context });
    }
  }
  return [...found.values()];
}

// Loose key for matching: house number + first word of street name.
function looseKey(key) {
  const [num, first] = key.split(" ");
  return `${num} ${first || ""}`;
}

async function loadKnown() {
  const data = JSON.parse(await readFile(path.join(ROOT, "data", "holiday-data.json"), "utf8"));
  const lights = Array.isArray(data.lights) ? data.lights : [];
  const known = new Set();
  const names = [];
  for (const l of lights) {
    // "1100–1108 Celebration Ave" -> also counts as "1100 Celebration Ave"
    const blob = `${l.Street_Address || ""}. ${l.Highlights_and_Notes || ""}. ${l.Display_Name || ""}`
      .replace(/(\d{2,5})\s*[–-]\s*\d{2,5}(?=\s+[A-Z])/g, "$1");
    for (const a of extractAddresses(blob)) known.add(looseKey(a.key));
    names.push({ id: l.Route_ID, name: l.Display_Name || "", blob: blob.toLowerCase() });
  }
  return { known, names, count: lights.length };
}

async function loadIgnore() {
  try {
    const raw = JSON.parse(await readFile(path.join(ROOT, "data", "lights-watch-ignore.json"), "utf8"));
    return {
      addresses: new Set((raw.addresses || []).map((a) => looseKey(String(a).toLowerCase()))),
      headings: (raw.headings || []).map((h) => String(h).toLowerCase()),
    };
  } catch {
    return { addresses: new Set(), headings: [] };
  }
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; OrlandoLightsHub/1.0; +https://orlando-lights-2026.netlify.app/)" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function checkSource(src, known, ignore) {
  const html = await fetchText(src.url);
  const text = htmlToText(html);
  const updated = (text.match(/(?:last\s+)?updated[:\s]+([A-Z][a-z]+\.? \d{1,2},? \d{4})/i) || [])[1] || "";
  const addresses = extractAddresses(text);
  const newAddresses = addresses.filter((a) => {
    const k = looseKey(a.key);
    return !known.has(k) && !ignore.addresses.has(k);
  });
  const closureHeadings = headings(html).filter(
    (h) => CLOSURE_RE.test(h) && !ignore.headings.some((ig) => h.toLowerCase().includes(ig))
  );
  return { ...src, updated, addressCount: addresses.length, newAddresses, closureHeadings };
}

function toMarkdown(results, meta) {
  const lines = [];
  lines.push(`## 🎄 Weekly light-drive check — ${meta.date}`);
  lines.push("");
  lines.push(`App currently lists **${meta.count}** light drives. Sources checked: ${results.length}.`);
  lines.push("");
  for (const r of results) {
    lines.push(`### [${r.name}](${r.url})`);
    if (r.error) {
      lines.push(`⚠️ Could not fetch: ${r.error}`);
      lines.push("");
      continue;
    }
    lines.push(`Page updated: ${r.updated || "unknown"} · ${r.addressCount} addresses found on page`);
    lines.push("");
    if (r.closureHeadings.length) {
      lines.push("**Possible closures / moves (sections flagged on the page):**");
      r.closureHeadings.forEach((h) => lines.push(`- ${h}`));
      lines.push("");
    }
    if (r.newAddresses.length) {
      lines.push("**Addresses on the page that aren't in the app yet:**");
      r.newAddresses.forEach((a) => lines.push(`- **${a.raw}** — “…${a.context.slice(0, 260)}…”`));
      lines.push("");
    }
    if (!r.closureHeadings.length && !r.newAddresses.length) {
      lines.push("✅ Nothing new since the app's current list.");
      lines.push("");
    }
  }
  lines.push("---");
  lines.push("_To act: update the `Neighborhood_Lights` tab, then run `node scripts/sync-sheet.mjs --force`. To silence an item you've reviewed, add it to `data/lights-watch-ignore.json`._");
  return lines.join("\n");
}

function upsertIssue(markdown) {
  const label = "lights-watch";
  const title = "🎄 Light-drive updates to review";
  try { execFileSync("gh", ["label", "create", label, "--color", "F59E0B", "--description", "Weekly light-drive watcher"], { stdio: "ignore" }); } catch {}
  const open = JSON.parse(execFileSync("gh", ["issue", "list", "--label", label, "--state", "open", "--json", "number", "--limit", "1"], { encoding: "utf8" }) || "[]");
  if (open.length) {
    execFileSync("gh", ["issue", "comment", String(open[0].number), "--body", markdown], { stdio: "inherit" });
    console.log(`Commented on issue #${open[0].number}`);
  } else {
    execFileSync("gh", ["issue", "create", "--title", title, "--label", label, "--body", markdown], { stdio: "inherit" });
  }
}

async function main() {
  const { known, count } = await loadKnown();
  const ignore = await loadIgnore();
  const results = [];
  for (const src of SOURCES) {
    try {
      results.push(await checkSource(src, known, ignore));
    } catch (e) {
      results.push({ ...src, error: e.message, newAddresses: [], closureHeadings: [] });
    }
  }
  const findings = results.reduce((n, r) => n + r.newAddresses.length + r.closureHeadings.length, 0);
  const md = toMarkdown(results, { date: new Date().toISOString().slice(0, 10), count });

  if (args.has("--json")) console.log(JSON.stringify({ findings, results }, null, 2));
  else console.log(md);

  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `findings=${findings}\n`);
  if (args.has("--issue") && findings > 0) upsertIssue(md);
  if (results.every((r) => r.error)) process.exitCode = 1;
}

main();
