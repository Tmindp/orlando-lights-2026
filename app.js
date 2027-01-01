const SHEET_ID = "1u5zx8INs-RQrcDUfbo1KlYPn6ff3-nJSZ9472fgVfH4";
const APP_URL = "https://orlando-lights-2026.netlify.app/";
const PROXY_DATA_URL = "/api/sheet-data";
const STATIC_DATA_URL = "/data/holiday-data.json";
const EVENTS_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Events`;
const LIGHTS_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Neighborhood_Lights`;
const MOVIES_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Movies`;
const COFFEE_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Coffee_Shops`;

const store = {
  get(key, fallback = null) {
    try { const v = window.localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
  },
  set(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  },
  getJSON(key, fallback) {
    try { const v = JSON.parse(this.get(key, "null")); return Array.isArray(v) ? v : fallback; } catch (e) { return fallback; }
  }
};

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function jsArg(value) {
  return esc(String(value == null ? "" : value).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
}
const FAILED_PHOTO_KEY = "cfl_failed_photos_v1";
const failedPhotoUrls = new Set((() => {
  try { return JSON.parse(sessionStorage.getItem(FAILED_PHOTO_KEY) || "[]"); } catch (e) { return []; }
})());

function markPhotoFailed(url) {
  if (!url) return;
  failedPhotoUrls.add(url);
  try { sessionStorage.setItem(FAILED_PHOTO_KEY, JSON.stringify(Array.from(failedPhotoUrls).slice(-150))); } catch (e) {}
}

function isNetlifyHost() {
  const h = String(window.location.hostname || "").toLowerCase();
  return window.location.protocol === "https:" && h && h !== "localhost" && h !== "127.0.0.1";
}

// Privacy-friendly, zero-cookie anonymous feature analytics (GoatCounter)
function trackFeature(slug, title) {
  if (!slug) return;
  const path = "/feature/" + String(slug).toLowerCase().replace(/[^a-z0-9/_-]+/g, "-");
  const label = title || slug;
  try {
    if (typeof window.__TEST_TRACK_HOOK === "function") {
      window.__TEST_TRACK_HOOK({ path, title: label });
    }
    if (!isNetlifyHost()) return;
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path, title: label, event: true });
    }
  } catch (e) {}
}

// Delegated listener for links, drawers, and map switches so feature usage stays clean & zero-bloat
document.addEventListener("click", (e) => {
  const target = e.target && e.target.closest ? e.target : null;
  if (!target) return;
  const multiRoute = target.closest(".multi-route-btn");
  if (multiRoute) { trackFeature("lights-drive-all", "🚗 Lights: Drive All Stops"); return; }
  const subStop = target.closest(".sub-stop-link");
  if (subStop) { trackFeature("lights-street-chip", "📍 Lights: Street Chip Tap"); return; }
  const lightSocial = target.closest(".light-vibe-drawer a.vibe-pill-btn");
  if (lightSocial) {
    trackFeature(
      lightSocial.classList.contains("tiktok") ? "lights-social-tiktok" : "lights-social-ig",
      lightSocial.classList.contains("tiktok") ? "🎬 Lights: TikTok Clips" : "📸 Lights: IG Reels"
    );
    return;
  }
  const evSocial = target.closest(".card-vibe-row a.vibe-pill-btn");
  if (evSocial) {
    trackFeature(
      evSocial.classList.contains("tiktok") ? "event-social-tiktok" : "event-social-ig",
      evSocial.classList.contains("tiktok") ? "🎬 Event: TikTok" : "📸 Event: IG Reels"
    );
    return;
  }
  const coffeeDir = target.closest(".coffee-pair-link, .coffee-card-actions a.btn-route");
  if (coffeeDir) { trackFeature("coffee-directions", "☕ Coffee: Directions"); return; }
  const evDir = target.closest(".simple-dir-btn, .ride-links a.ride-chip[href*='google.com/maps']");
  if (evDir) { trackFeature("event-directions", "🗺️ Event: Directions"); return; }
  const mapBtn = target.closest("#lightsMapBtn, #evMapBtn");
  if (mapBtn) {
    trackFeature(
      mapBtn.id === "lightsMapBtn" ? "lights-map-view" : "events-map-view",
      mapBtn.id === "lightsMapBtn" ? "🗺️ Lights: Map View" : "🗺️ Events: Map View"
    );
    return;
  }
  const langBtn = target.closest(".lang-option-btn[data-lang]");
  if (langBtn) {
    const code = langBtn.getAttribute("data-lang") || "en";
    trackFeature("lang-" + code, "🌍 Language: " + code.toUpperCase());
  }
}, { passive: true });

document.addEventListener("toggle", (e) => {
  const el = e.target;
  if (el && el.classList && el.classList.contains("light-vibe-drawer") && el.open) {
    trackFeature("lights-social-open", "🎬 Lights: Opened TikTok/IG Preview");
  }
}, true);

// Allow https:// URLs as well as local relative paths like /images/disney.jpg
// Load external https:// URLs directly (avoiding /.netlify/images 403 blocks on un-allowlisted domains)
function safePhotoUrl(url) {
  let u = String(url || "").trim();
  if (!u) return "";
  if (u.toLowerCase().includes("iconmodulecalendar.png")) return "";
  // Unwrap Next.js / Eventbrite image proxy URLs to their underlying CDN image
  const nextMatch = u.match(/[?&]url=([^&]+)/i);
  if (u.includes("/_next/image") && nextMatch) {
    try { u = decodeURIComponent(nextMatch[1]); } catch (e) {}
  }
  if (failedPhotoUrls.has(u)) return "";
  if (/^(\/?images\/[a-zA-Z0-9._\-\/]+)$/.test(u)) return esc(u.startsWith("/") ? u : "/" + u);
  if (/^https:\/\//i.test(u)) {
    return esc(u);
  }
  return "";
}

function getBannerMeta(ev) {
  const blob = `${ev.Title} ${ev.Category} ${ev.Insider_Tip} ${ev.Cultural_Tags || ""}`.toLowerCase();
  if (isDedicatedReyesEvent(ev)) {
    return { cls: "theme-reyes", icon: "👑", label: t("card.bannerReyes") };
  }
  if (isDedicatedNyeEvent(ev)) {
    return { cls: "theme-nye", icon: "🎆", label: t("card.bannerNye") };
  }
  if (blob.includes("santa photo") || blob.includes("santa's wonderland") || blob.includes("santa workshop") || blob.includes("santa's marketplace") || blob.includes("santa at the eola") || blob.includes("gator claus") || blob.includes("cookies with santa")) {
    return { cls: "theme-santa", icon: "🎅", label: t("card.bannerSanta") };
  }
  if (isConcertEvent(ev)) return { cls: "theme-concert", icon: "🎵", label: t("card.bannerConcert") };
  if (blob.includes("boat")) return { cls: "theme-boat", icon: "⛵", label: t("card.bannerBoat") };
  if (blob.includes("movie") || blob.includes("stage") || blob.includes("shakes") || blob.includes("ballet")) {
    return { cls: "theme-movie", icon: "🎬", label: t("card.bannerMovie") };
  }
  if (blob.includes("farm") || blob.includes("mansion") || blob.includes("bok tower") || blob.includes("forest")) {
    return { cls: "theme-farm", icon: "🏡", label: t("card.bannerFarm") };
  }
  if (blob.includes("market") || blob.includes("walk") || blob.includes("gingerbread") || blob.includes("resort")) {
    return { cls: "theme-market", icon: "🎁", label: t("card.bannerMarket") };
  }
  if (blob.includes("snow") || blob.includes("ice!")) {
    return { cls: "theme-snow", icon: "❄️", label: t("card.bannerSnow") };
  }
  if (blob.includes("theme park") || blob.includes("busch gardens") || blob.includes("seaworld") || blob.includes("legoland") || blob.includes("universal") || blob.includes("epcot")) {
    return { cls: "theme-park", icon: "🎢", label: t("card.bannerPark") };
  }
  return { cls: "theme-lights", icon: "🎄", label: t("card.bannerLights") };
}

function openPhotoLightbox(url, title, caption, triggerEl = null) {
  document.getElementById("photoModalTitle").textContent = title;
  const img = document.getElementById("lightboxImg");
  img.src = url;
  img.alt = title;
  document.getElementById("lightboxCaption").textContent = caption;
  openModal("photoModal", triggerEl);
}

function handlePhotoError(imgEl, cls, icon, label, rawUrl = "") {
  if (rawUrl) markPhotoFailed(rawUrl);
  const wrap = imgEl.closest(".card-media");
  if (!wrap) return;
  wrap.classList.remove("has-photo");
  const btnParent = wrap.closest(".card-media-btn");
  if (btnParent) {
    btnParent.removeAttribute("onclick");
    btnParent.style.cursor = "default";
  }
  const zoomHint = wrap.querySelector(".zoom-hint");
  if (zoomHint) zoomHint.remove();
  imgEl.outerHTML = `<div class="fallback-banner ${esc(cls)}"><span class="fallback-icon">${esc(icon)}</span><span class="fallback-label">${esc(label)}</span></div>`;
}

function handleLightThumbError(imgEl, rawUrl = "") {
  if (rawUrl) markPhotoFailed(rawUrl);
  const btn = imgEl.closest(".stop-thumb-btn, .map-popup-thumb-btn");
  if (btn) btn.remove();
}

function safeUrl(url) {
  const u = String(url || "").trim();
  return /^https?:\/\//i.test(u) ? esc(u) : "#";
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

function triggerHaptic(ms = 18) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}

let confettiPieces = [];
let confettiRaf = null;
function fireConfetti(originX = null, originY = null, count = 36) {
  const canvas = document.getElementById("confettiCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!confettiRaf) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  const cx = Number.isFinite(originX) ? originX : canvas.width / 2;
  const cy = Number.isFinite(originY) ? originY : canvas.height * 0.65;
  const colors = ["#34D399", "#FCD34D", "#F87171", "#FFFFFF", "#38BDF8", "#F472B6"];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = Math.random() * 9 + 4;
    confettiPieces.push({
      x: cx + (Math.random() - 0.5) * 44,
      y: cy + (Math.random() - 0.5) * 16,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      size: Math.random() * 6 + 4.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1
    });
  }
  if (confettiRaf) return;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    confettiPieces = confettiPieces.filter(p => p.life > 0);
    confettiPieces.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.34;
      p.vx *= 0.99;
      p.rot += p.vrot;
      p.life -= 0.022;
      if (p.life > 0) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      }
    });
    if (confettiPieces.length) {
      confettiRaf = requestAnimationFrame(tick);
    } else {
      confettiRaf = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  confettiRaf = requestAnimationFrame(tick);
}

let allEvents = [];
let allLights = [];
let allMovies = [];
let allCoffeeShops = [];
let activeVibe = "ALL";
let activeSeason = "ALL";
let activeSeasonSub = "ALL";
let activeAudience = "ALL";
let showPast = false;
let showCanceled = false;
let stormOnly = false;
let stormForcedCanceled = false;
let savedIds = store.getJSON("cfl_saved_2026", []);
let stampedStops = store.getJSON("cfl_stamped_stops_2026", []);
let checkedSubStops = store.getJSON("cfl_sub_stops_2026", []);
let lastFocusedEl = null;

function clampNum(val, min, max, fallback) {
  return Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : fallback;
}
function safeJsonObj(str, fallback = {}) {
  try {
    const parsed = JSON.parse(str || "null");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

let planAdults = clampNum(parseInt(store.get("cfl_party_adults") || "2", 10), 0, 12, 2);
let planKids = clampNum(parseInt(store.get("cfl_party_kids") || "2", 10), 0, 12, 2);
if (planAdults + planKids < 1) planAdults = 1;
let planChecks = safeJsonObj(store.get("cfl_plan_checks_v1"), {});
let reyesKitChecks = safeJsonObj(store.get("cfl_reyes_kit_v1"), {});
let activeReyesBakeryArea = "ALL";
let planMap = null;
let planMapLayer = null;
let planMapVisible = false;

const urlParams = new URLSearchParams(window.location.search);
const isAdmin = urlParams.get("admin") === "1";
if (isAdmin) {
  document.querySelectorAll(".admin-only").forEach(el => el.classList.remove("hidden"));
}

function updateCountdown() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let xmas = new Date(now.getFullYear(), 11, 25);
  if (today > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
  const diffDays = Math.round((xmas - today) / (1000 * 60 * 60 * 24));
  const pill = document.getElementById("countdownPill");
  if (!pill) return;
  const m = now.getMonth(), d = now.getDate();
  const tdState = getTwelveDaysState(now);
  let label = "";
  if (m === 11 && d >= 26) {
    const nye = new Date(now.getFullYear(), 11, 31);
    const reyes = new Date(now.getFullYear() + 1, 0, 6);
    const toNye = Math.round((nye - today) / (1000 * 60 * 60 * 24));
    const toReyes = Math.round((reyes - today) / (1000 * 60 * 60 * 24));
    label = toNye === 0 ? t("hero.countdownNyeToday") : t("hero.countdownToNye", { days: toNye, reyesDays: toReyes });
  } else if (m === 0 && d >= 1 && d <= 4) {
    label = t("hero.countdownToReyes", { days: 6 - d });
  } else if (m === 0 && d === 5) {
    label = t("hero.countdownVispera");
  } else if (m === 0 && d === 6) {
    label = t("hero.countdownReyesToday");
  } else if (m === 0 && d >= 7 && d <= 18) {
    label = t("hero.countdownOctavitas");
  } else if (diffDays === 0) {
    label = t("hero.countdownMerry");
  } else if (diffDays === 1) {
    label = t("hero.countdownOneDay");
  } else {
    label = t("hero.countdownDays", { days: diffDays });
  }
  pill.classList.toggle("twelve-days-active", tdState.active);
  if (tdState.active) {
    pill.textContent = `${label} 🎁`;
    pill.setAttribute("aria-haspopup", "dialog");
    pill.setAttribute("aria-controls", "twelveDaysModal");
    pill.title = t("twelveDays.pillTitle");
  } else {
    pill.textContent = label;
    pill.removeAttribute("aria-haspopup");
    pill.removeAttribute("aria-controls");
    pill.title = "";
  }
}

// ===== v10.1: 12 Days of Orlando (Interactive Advent Doors + Playful Lyric Strip) =====
const TWELVE_DAYS_DATA = [
  { day: 12, date: "2026-12-13", icon: "📻", eventId: "EVT-010", lightId: "LGT-57", filter: { type: "fmLights" } },
  { day: 11, date: "2026-12-14", icon: "☔", eventId: "EVT-203", lightId: "LGT-34", filter: { type: "indoor" } },
  { day: 10, date: "2026-12-15", icon: "🎵", eventId: "EVT-082", lightId: "LGT-35", filter: { type: "vibe", value: "CONCERTS" } },
  { day:  9, date: "2026-12-16", icon: "✨", eventId: "EVT-009", lightId: "LGT-20", filter: { type: "flag", value: "free" } },
  { day:  8, date: "2026-12-17", icon: "🛍️", eventId: "EVT-184", lightId: "LGT-52", filter: { type: "christmasFree" } },
  { day:  7, date: "2026-12-18", icon: "🎅", eventId: "EVT-114", lightId: "LGT-13", filter: { type: "vibe", value: "SANTA" } },
  { day:  6, date: "2026-12-19", icon: "⛵", eventId: "EVT-061", lightId: "LGT-48", filter: { type: "flag", value: "weekend" } },
  { day:  5, date: "2026-12-20", icon: "🎁", eventId: "EVT-099", lightId: "LGT-33", filter: { type: "flag", value: "stroller" } },
  { day:  4, date: "2026-12-21", icon: "❄️", eventId: "EVT-003", lightId: "LGT-30", filter: { type: "vibe", value: "SNOW" } },
  { day:  3, date: "2026-12-22", icon: "🕯️", eventId: "EVT-107", lightId: "LGT-16", filter: { type: "flag", value: "tonight" } },
  { day:  2, date: "2026-12-23", icon: "🌟", eventId: "EVT-024", lightId: "LGT-28", filter: { type: "allLights" } },
  { day:  1, date: "2026-12-24", icon: "🎄", eventId: "EVT-237", lightId: "LGT-26", stormDrive: true, filter: { type: "christmasTonight" } }
];

let twelveDaysOpened = store.getJSON("cfl_twelve_days_opened_2026", []);
if (!Array.isArray(twelveDaysOpened)) twelveDaysOpened = [];
let selectedTwelveDay = null;
let justOpenedTwelveDay = null;

function getTwelveDaysState(now = new Date()) {
  const m = now.getMonth();
  const d = now.getDate();
  if (m !== 11 || d < 13 || d > 25) {
    return { active: false, isChristmasDay: false, todayDay: null, unlockedCount: 0 };
  }
  if (d === 25) {
    return { active: true, isChristmasDay: true, todayDay: 1, unlockedCount: 12 };
  }
  const todayDay = 25 - d; // Dec 13 -> 12, Dec 14 -> 11, ..., Dec 24 -> 1
  return { active: true, isChristmasDay: false, todayDay, unlockedCount: 13 - todayDay };
}

function isTwelveDayUnlocked(day, state = getTwelveDaysState()) {
  if (!state.active) return false;
  if (state.isChristmasDay) return true;
  return day >= state.todayDay;
}

function getTwelveDayCopy(day) {
  switch (day) {
    case 12: return { lyric: t("twelveDays.d12Lyric"), filterBtn: t("twelveDays.d12Filter") };
    case 11: return { lyric: t("twelveDays.d11Lyric"), filterBtn: t("twelveDays.d11Filter") };
    case 10: return { lyric: t("twelveDays.d10Lyric"), filterBtn: t("twelveDays.d10Filter") };
    case  9: return { lyric: t("twelveDays.d9Lyric"),  filterBtn: t("twelveDays.d9Filter") };
    case  8: return { lyric: t("twelveDays.d8Lyric"),  filterBtn: t("twelveDays.d8Filter") };
    case  7: return { lyric: t("twelveDays.d7Lyric"),  filterBtn: t("twelveDays.d7Filter") };
    case  6: return { lyric: t("twelveDays.d6Lyric"),  filterBtn: t("twelveDays.d6Filter") };
    case  5: return { lyric: t("twelveDays.d5Lyric"),  filterBtn: t("twelveDays.d5Filter") };
    case  4: return { lyric: t("twelveDays.d4Lyric"),  filterBtn: t("twelveDays.d4Filter") };
    case  3: return { lyric: t("twelveDays.d3Lyric"),  filterBtn: t("twelveDays.d3Filter") };
    case  2: return { lyric: t("twelveDays.d2Lyric"),  filterBtn: t("twelveDays.d2Filter") };
    case  1: return { lyric: t("twelveDays.d1Lyric"),  filterBtn: t("twelveDays.d1Filter") };
    default: return { lyric: "", filterBtn: "" };
  }
}

function formatTwelveDayShortDate(iso) {
  const parts = String(iso || "").split("-");
  if (parts.length !== 3) return iso;
  const months = getLocalizedMonthsShort();
  const mIdx = parseInt(parts[1], 10) - 1;
  const dayNum = parseInt(parts[2], 10);
  return `${months[mIdx] || "Dec"} ${dayNum}`;
}

function onCountdownPillClick(btnEl) {
  const state = getTwelveDaysState();
  if (state.active) {
    openTwelveDaysModal(state.todayDay, btnEl);
    return;
  }
  const now = new Date();
  const m = now.getMonth(), d = now.getDate();
  if (m === 11 && d >= 26) {
    ensureEventsView();
    setSeason("NYE");
  } else if (m === 0 && d <= 18) {
    ensureEventsView();
    setSeason("REYES");
  } else {
    openModal("guideModal", btnEl);
  }
}

function renderTwelveDaysStrip() {
  const el = document.getElementById("twelveDaysStrip");
  if (!el) return;
  const state = getTwelveDaysState();
  if (!state.active) {
    el.classList.add("hidden");
    el.innerHTML = "";
    return;
  }
  const todayItem = TWELVE_DAYS_DATA.find(x => x.day === state.todayDay) || TWELVE_DAYS_DATA[0];
  const copy = getTwelveDayCopy(todayItem.day);
  const openedCount = TWELVE_DAYS_DATA.filter(x => twelveDaysOpened.includes(x.day)).length;
  const pipsHtml = TWELVE_DAYS_DATA.map(item => {
    const unlocked = isTwelveDayUnlocked(item.day, state);
    const opened = twelveDaysOpened.includes(item.day);
    const isToday = !state.isChristmasDay && item.day === state.todayDay;
    const cls = ["td-pip"];
    if (opened) cls.push("is-opened");
    else if (isToday) cls.push("is-today");
    else if (unlocked) cls.push("is-unlocked");
    return `<span class="${cls.join(" ")}" aria-hidden="true"></span>`;
  }).join("");

  const badgeText = state.isChristmasDay
    ? t("twelveDays.xmasBadge")
    : t("twelveDays.dayBadge", { day: todayItem.day });
  const lyricText = state.isChristmasDay
    ? t("twelveDays.xmasStripLine")
    : `${todayItem.icon} ${copy.lyric}`;

  el.classList.remove("hidden");
  el.innerHTML = `
    <div class="td-strip-left">
      <div class="td-strip-kicker">
        <span class="td-strip-badge">${esc(badgeText)}</span>
        <span class="td-strip-progress">${esc(t("twelveDays.openedProgress", { opened: openedCount }))}</span>
      </div>
      <div class="td-strip-lyric">${esc(lyricText)}</div>
      <div class="td-pips" aria-hidden="true">${pipsHtml}</div>
    </div>
    <div class="td-strip-actions">
      <button type="button" class="td-filter-cta" onclick="applyTwelveDayFilter(${todayItem.day})">${esc(copy.filterBtn)}</button>
      <button type="button" class="td-doors-cta" onclick="openTwelveDaysModal(${todayItem.day}, this)">${esc(t("twelveDays.openDoorsBtn"))}</button>
    </div>
  `;
}

function openTwelveDaysModal(focusDay = null, triggerEl = null) {
  trackFeature("twelve-days-open", "🎁 Feature: 12 Days Advent");
  const state = getTwelveDaysState();
  if (!state.active) return;
  const target = (focusDay && isTwelveDayUnlocked(focusDay, state)) ? focusDay : state.todayDay;
  selectedTwelveDay = target;
  justOpenedTwelveDay = null;
  renderTwelveDaysModal();
  openModal("twelveDaysModal", triggerEl);
}

function renderTwelveDaysModal() {
  const body = document.getElementById("twelveDaysModalBody");
  const sub = document.getElementById("twelveDaysModalSub");
  const foot = document.getElementById("twelveDaysProgressNote");
  if (!body) return;
  const state = getTwelveDaysState();
  const openedCount = TWELVE_DAYS_DATA.filter(x => twelveDaysOpened.includes(x.day)).length;

  if (sub) {
    sub.textContent = state.isChristmasDay
      ? t("twelveDays.modalSubXmas")
      : t("twelveDays.modalSub");
  }
  if (foot) {
    foot.textContent = openedCount === 12
      ? t("twelveDays.allOpenedNote")
      : t("twelveDays.progressFoot", { opened: openedCount, unlocked: state.unlockedCount });
  }

  const doorsHtml = TWELVE_DAYS_DATA.map(item => {
    const unlocked = isTwelveDayUnlocked(item.day, state);
    const opened = twelveDaysOpened.includes(item.day);
    const isToday = !state.isChristmasDay && item.day === state.todayDay;
    const isSelected = selectedTwelveDay === item.day;
    const cls = ["td-door"];
    if (unlocked) cls.push("is-unlocked");
    else cls.push("is-locked");
    if (opened) cls.push("is-opened");
    if (isToday) cls.push("is-today");
    if (isSelected) cls.push("is-selected");
    if (justOpenedTwelveDay === item.day) cls.push("just-opened");

    let tagHtml = "";
    if (opened) {
      tagHtml = `<span class="td-door-tag done" aria-hidden="true">✓</span>`;
    } else if (isToday) {
      tagHtml = `<span class="td-door-tag today">${esc(t("twelveDays.todayTag"))}</span>`;
    }
    const icon = unlocked ? (opened ? item.icon : "🎁") : "🔒";
    const dateLabel = formatTwelveDayShortDate(item.date);
    const ariaState = !unlocked
      ? t("twelveDays.doorAriaLocked", { day: item.day, date: dateLabel })
      : opened
        ? t("twelveDays.doorAriaOpened", { day: item.day, date: dateLabel })
        : t("twelveDays.doorAriaReady", { day: item.day, date: dateLabel });

    return `
      <button type="button" class="${cls.join(" ")}" data-td-day="${item.day}" aria-label="${esc(ariaState)}" aria-pressed="${isSelected ? "true" : "false"}" onclick="clickTwelveDayDoor(${item.day}, this)">
        ${tagHtml}
        <span class="td-door-icon" aria-hidden="true">${icon}</span>
        <span class="td-door-num">${item.day}</span>
        <span class="td-door-date">${esc(dateLabel)}</span>
      </button>
    `;
  }).join("");

  const activeItem = TWELVE_DAYS_DATA.find(x => x.day === selectedTwelveDay) || TWELVE_DAYS_DATA.find(x => x.day === state.todayDay) || TWELVE_DAYS_DATA[0];
  const activeOpened = twelveDaysOpened.includes(activeItem.day);
  const activeUnlocked = isTwelveDayUnlocked(activeItem.day, state);
  let spotlightHtml = "";

  if (activeUnlocked && !activeOpened) {
    spotlightHtml = `
      <div class="td-spotlight" id="twelveDaysSpotlight">
        <div class="td-spotlight-unwrap">
          <div style="font-size:2rem;" aria-hidden="true">🎁</div>
          <div class="td-spotlight-lyric">${esc(t("twelveDays.unwrapTitle", { day: activeItem.day }))}</div>
          <p>${esc(t("twelveDays.unwrapDesc", { date: formatTwelveDayShortDate(activeItem.date) }))}</p>
          <button type="button" class="td-doors-cta" onclick="clickTwelveDayDoor(${activeItem.day}, this)">${esc(t("twelveDays.unwrapBtn", { day: activeItem.day }))}</button>
        </div>
      </div>
    `;
  } else if (activeUnlocked) {
    const copy = getTwelveDayCopy(activeItem.day);
    const ev = allEvents.find(e => e.ID === activeItem.eventId);
    const lg = allLights.find(l => l.Route_ID === activeItem.lightId);

    let evCardHtml = "";
    if (ev) {
      const evPhoto = safePhotoUrl(ev.Photo_URL);
      const isSaved = savedIds.includes(ev.ID);
      const priceBadge = getPriceBadge(ev);
      evCardHtml = `
        <div class="td-pick-card">
          ${evPhoto ? `<img class="td-pick-photo" src="${esc(evPhoto)}" alt="${esc(ev.Title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" />` : ""}
          <div class="td-pick-body">
            <div class="td-pick-kind">✨ ${esc(t("twelveDays.featuredEvent"))}</div>
            <div class="td-pick-title">${esc(ev.Title)}</div>
            <div class="td-pick-meta">${esc(ev.City || "")}${priceBadge?.text ? ` • ${esc(priceBadge.text)}` : ""}</div>
            <div class="td-pick-actions">
              <button type="button" class="btn-save${isSaved ? " saved" : ""}" data-save-id="${esc(ev.ID)}" aria-pressed="${isSaved ? "true" : "false"}" onclick="toggleSave('${esc(ev.ID)}', this)">${esc(isSaved ? t("card.saved") : t("card.save"))}</button>
              <button type="button" class="btn btn-link" onclick="jumpToTwelveDayEvent('${esc(ev.ID)}')">${esc(t("twelveDays.viewEvent"))}</button>
            </div>
          </div>
        </div>
      `;
    }

    let lgCardHtml = "";
    if (lg) {
      const lgPhoto = safePhotoUrl(lg.Photo_URL);
      const fm = isFmSyncedLight(lg) ? `📻 ${lg.FM_Radio_Station}` : "";
      const orlIsoTd = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || toLocalIsoDate(new Date());
      const stormWarnHtml = (activeItem.stormDrive && orlIsoTd <= activeItem.date)
        ? `<div class="td-storm-caution">${esc(t("twelveDays.stormDriveNote"))}</div>`
        : "";
      lgCardHtml = `
        <div class="td-pick-card">
          ${lgPhoto ? `<img class="td-pick-photo" src="${esc(lgPhoto)}" alt="${esc(lg.Display_Name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" />` : ""}
          <div class="td-pick-body">
            <div class="td-pick-kind">🚗 ${esc(t("twelveDays.featuredDrive"))}</div>
            <div class="td-pick-title">${esc(lg.Display_Name)}</div>
            <div class="td-pick-meta">${esc(lg.Neighborhood_City || lg.Cluster_Name || "")}${fm ? ` • ${esc(fm)}` : ""}</div>
            ${stormWarnHtml}
            <div class="td-pick-actions">
              <button type="button" class="btn btn-route" onclick="openTwelveDayRoute(${activeItem.day})">${esc(t("twelveDays.openRoute"))}</button>
            </div>
          </div>
        </div>
      `;
    }

    spotlightHtml = `
      <div class="td-spotlight" id="twelveDaysSpotlight">
        <div class="td-spotlight-head">
          <div>
            <div class="td-spotlight-day">${esc(t("twelveDays.dayLabel", { day: activeItem.day, date: formatTwelveDayShortDate(activeItem.date) }))}</div>
            <div class="td-spotlight-lyric">${activeItem.icon} ${esc(copy.lyric)}</div>
          </div>
          <button type="button" class="btn btn-gold" onclick="applyTwelveDayFilter(${activeItem.day})">${esc(copy.filterBtn)}</button>
        </div>
        <div class="td-picks-grid">${evCardHtml}${lgCardHtml}</div>
      </div>
    `;
  }

  body.innerHTML = `<div class="td-doors-grid" role="group" aria-label="${esc(t("twelveDays.gridAria"))}">${doorsHtml}</div>${spotlightHtml}`;
}

function clickTwelveDayDoor(day, btnEl = null) {
  const item = TWELVE_DAYS_DATA.find(x => x.day === day);
  if (!item) return;
  const state = getTwelveDaysState();
  if (!isTwelveDayUnlocked(day, state)) {
    triggerHaptic(10);
    if (btnEl) {
      btnEl.classList.remove("td-shake");
      void btnEl.offsetWidth;
      btnEl.classList.add("td-shake");
    }
    showToast(t("twelveDays.lockedToast", { date: formatTwelveDayShortDate(item.date) }));
    return;
  }

  const wasNew = !twelveDaysOpened.includes(day);
  if (wasNew) {
    twelveDaysOpened = [...twelveDaysOpened, day];
    store.set("cfl_twelve_days_opened_2026", JSON.stringify(twelveDaysOpened));
    justOpenedTwelveDay = day;
    triggerHaptic(22);
    let cx = null, cy = null;
    if (btnEl && typeof btnEl.getBoundingClientRect === "function") {
      const r = btnEl.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
    }
    fireConfetti(cx, cy, 44);
  } else {
    justOpenedTwelveDay = null;
    triggerHaptic(8);
  }
  selectedTwelveDay = day;
  renderTwelveDaysStrip();
  renderTwelveDaysModal();
  setTimeout(() => {
    const spot = document.getElementById("twelveDaysSpotlight");
    if (spot) spot.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, 60);
}

function applyTwelveDayFilter(day) {
  const item = TWELVE_DAYS_DATA.find(x => x.day === day);
  if (!item) return;
  const modal = document.getElementById("twelveDaysModal");
  if (modal && modal.classList.contains("open")) closeModal("twelveDaysModal");

  const f = item.filter || {};
  if (f.type === "fmLights") {
    if (favLightsOnlyActive) {
      favLightsOnlyActive = false;
      const fb = document.getElementById("toggle-FAVLIGHTS");
      if (fb) { fb.classList.remove("active"); fb.setAttribute("aria-pressed", "false"); }
    }
    fmOnlyActive = true;
    const mb = document.getElementById("toggle-FMONLY");
    if (mb) { mb.classList.add("active"); mb.setAttribute("aria-pressed", "true"); }
    if (lightsViewMode !== "list") setLightsViewMode("list");
    renderLights();
    switchView("lights", document.getElementById("dock-lights"));
    return;
  }
  if (f.type === "allLights") {
    fmOnlyActive = false;
    favLightsOnlyActive = false;
    ["toggle-FMONLY", "toggle-FAVLIGHTS"].forEach(id => {
      const b = document.getElementById(id);
      if (b) { b.classList.remove("active"); b.setAttribute("aria-pressed", "false"); }
    });
    if (lightsViewMode !== "list") setLightsViewMode("list");
    renderLights();
    switchView("lights", document.getElementById("dock-lights"));
    return;
  }

  ensureEventsView();
  clearAllFilters();
  if (f.type === "indoor") {
    activateRainyDayPicks();
    return;
  }
  if (f.type === "vibe") {
    setVibe(f.value);
  } else if (f.type === "flag") {
    filterFlags[f.value] = true;
    syncFilterControlsUI();
    syncFiltersToUrl();
    renderEvents();
  } else if (f.type === "christmasFree") {
    setSeason("CHRISTMAS");
    filterFlags.free = true;
    syncFilterControlsUI();
    syncFiltersToUrl();
    renderEvents();
  } else if (f.type === "christmasTonight") {
    setSeason("CHRISTMAS");
    filterFlags.tonight = true;
    syncFilterControlsUI();
    syncFiltersToUrl();
    renderEvents();
  }
  const head = document.getElementById("mainFeedHeading");
  if (head) head.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openTwelveDayRoute(day) {
  const item = TWELVE_DAYS_DATA.find(x => x.day === day);
  const lg = item && allLights.find(l => l.Route_ID === item.lightId);
  if (!lg || !lg.Cluster_Name) return;
  const modal = document.getElementById("twelveDaysModal");
  if (modal && modal.classList.contains("open")) closeModal("twelveDaysModal");
  jumpToLightCluster(lg.Cluster_Name);
}

function jumpToTwelveDayEvent(eventId) {
  const ev = allEvents.find(e => e.ID === eventId);
  if (!ev) return;
  const modal = document.getElementById("twelveDaysModal");
  if (modal && modal.classList.contains("open")) closeModal("twelveDaysModal");
  ensureEventsView();
  clearAllFilters();
  visibleEventsLimit = Math.max(allEvents.length, EVENTS_PAGE_SIZE);
  if (isCanceledEvent(ev) && !showCanceled) showCanceled = true;
  if (isPastEvent(ev) && !showPast) showPast = true;
  if (eventsViewMode !== "list") setEventsViewMode("list");
  syncFilterControlsUI();
  renderEvents(true);
  setTimeout(() => {
    const card = Array.from(document.querySelectorAll(".event-card")).find(c => c.dataset.eventId === ev.ID);
    if (card) {
      card.classList.add("shared-highlight");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => card.classList.remove("shared-highlight"), 2600);
    }
  }, 80);
}

updateCountdown();

// ===== v10.8: Simple Mode vs Full Mode + Collapsible Storm & Lineup Drawers =====
const UI_MODE_STORAGE_KEY = "cfl_ui_mode_2026";
let uiMode = "simple";

function resolveInitialUiMode() {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const paramMode = (params.get("mode") || "").toLowerCase();
    if (paramMode === "full" || paramMode === "advanced") return "full";
    if (paramMode === "simple" || paramMode === "easy") return "simple";
  } catch (e) {}
  const saved = store.get(UI_MODE_STORAGE_KEY);
  if (saved === "full" || saved === "simple") return saved;
  return "simple";
}

function syncModeToggleUI() {
  const isSimple = uiMode === "simple";
  document.body.classList.toggle("simple-mode", isSimple);
  const simpleBtn = document.getElementById("modeSimpleBtn");
  const fullBtn = document.getElementById("modeFullBtn");
  if (simpleBtn) {
    simpleBtn.classList.toggle("active", isSimple);
    simpleBtn.setAttribute("aria-pressed", String(isSimple));
  }
  if (fullBtn) {
    fullBtn.classList.toggle("active", !isSimple);
    fullBtn.setAttribute("aria-pressed", String(!isSimple));
  }
}

function setUiMode(mode, opts = {}) {
  const { persist = true, announce = true } = opts;
  const next = mode === "full" ? "full" : "simple";
  const changed = next !== uiMode;
  uiMode = next;
  if (persist) store.set(UI_MODE_STORAGE_KEY, uiMode);
  syncModeToggleUI();

  if (uiMode === "simple") {
    if (typeof eventsViewMode !== "undefined" && eventsViewMode === "map") setEventsViewMode("list");
    if (typeof lightsViewMode !== "undefined" && lightsViewMode === "map") setLightsViewMode("list");
    const util = document.getElementById("utilityDrawer");
    const utilBtn = document.getElementById("utilityToggle");
    if (util && !util.classList.contains("hidden")) util.classList.add("hidden");
    if (utilBtn) utilBtn.setAttribute("aria-expanded", "false");
    const moreDrawer = document.getElementById("planMoreToolsDrawer");
    const moreBtn = document.getElementById("planMoreToolsToggle");
    if (moreDrawer) moreDrawer.classList.add("hidden");
    if (moreBtn) moreBtn.setAttribute("aria-expanded", "false");
    if (typeof planMapVisible !== "undefined" && planMapVisible) {
      planMapVisible = false;
      const mapWrap = document.getElementById("planMapWrap");
      if (mapWrap) mapWrap.classList.add("hidden");
    }
  }

  if (announce && changed) {
    trackFeature(
      uiMode === "full" ? "mode-full" : "mode-simple",
      uiMode === "full" ? "✨ Mode: Unlocked Full Mode" : "🌿 Mode: Switched to Simple Mode"
    );
    triggerHaptic(uiMode === "full" ? 18 : 10);
    if (uiMode === "full") {
      fireConfetti(null, null, 28);
      showToast(t("mode.switchedToFull"));
    } else {
      showToast(t("mode.switchedToSimple"));
    }
  }
}

function toggleStormDetails() {
  const banner = document.getElementById("stormDisclaimerBanner");
  const panel = document.getElementById("stormDetailsPanel");
  const btn = document.getElementById("stormToggleBtn");
  if (!panel || !btn) return;
  const willOpen = panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !willOpen);
  if (banner) banner.classList.toggle("is-collapsed", !willOpen);
  btn.setAttribute("aria-expanded", String(willOpen));
  const span = btn.querySelector("span");
  if (span) span.textContent = willOpen ? t("storm.hideDetailsBtn") : t("storm.detailsBtn");
}

function togglePlanMoreTools() {
  const drawer = document.getElementById("planMoreToolsDrawer");
  const btn = document.getElementById("planMoreToolsToggle");
  if (!drawer || !btn) return;
  const willOpen = drawer.classList.contains("hidden");
  drawer.classList.toggle("hidden", !willOpen);
  btn.setAttribute("aria-expanded", String(willOpen));
  btn.textContent = willOpen ? t("plan.lessTools") : t("plan.moreTools");
}

uiMode = resolveInitialUiMode();
syncModeToggleUI();

// --- Theme: bright Day mode while the sun is up (readable outdoors), glowing Night mode after sunset.
// A manual choice from the header button always wins and is remembered.
const DEFAULT_SUNSET_HOUR = 17.5; // ~5:30 PM in Orlando during December, refined by the weather API
let themeChosenManually = !!store.get("cfl_theme");

function applyTheme(isDay) {
  document.body.classList.toggle("day-mode", isDay);
  const btn = document.getElementById("themeToggle");
  const label = isDay ? t("hero.themeToNight") : t("hero.themeToDay");
  btn.textContent = isDay ? "🌙" : "☀️";
  btn.setAttribute("aria-label", label);
  btn.title = label;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    if (activeSeason === "NYE") meta.setAttribute("content", "#1E1B4B");
    else if (activeSeason === "REYES") meta.setAttribute("content", "#3B0764");
    else meta.setAttribute("content", isDay ? "#123124" : "#0B1612");
  }
}

function isDaylightNow(sunsetHour = DEFAULT_SUNSET_HOUR) {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  return h >= 7 && h < sunsetHour;
}

(function initTheme() {
  const saved = store.get("cfl_theme");
  applyTheme(saved ? saved === "day" : isDaylightNow());
})();

function toggleThemeMode() {
  const isDay = !document.body.classList.contains("day-mode");
  themeChosenManually = true;
  store.set("cfl_theme", isDay ? "day" : "night");
  applyTheme(isDay);
}

function toggleUtilityDrawer() {
  const drawer = document.getElementById("utilityDrawer");
  const btn = document.getElementById("utilityToggle");
  const isHidden = drawer.classList.toggle("hidden");
  btn.setAttribute("aria-expanded", String(!isHidden));
}

function showSkeletons() {
  const grid = document.getElementById("eventsGrid");
  grid.innerHTML = Array.from({ length: 6 }, () => `
    <div class="skeleton-card">
      <div class="skel-line" style="width:45%;"></div>
      <div class="skel-line" style="width:85%; height:20px;"></div>
      <div class="skel-line" style="width:60%;"></div>
      <div class="skel-line" style="width:100%; height:44px;"></div>
    </div>
  `).join("");
}

function parseCSV(text) {
  const rows = [];
  let cur = [], val = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '"' && inQuotes && next === '"') { val += '"'; i++; }
    else if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { cur.push(val.trim()); val = ""; }
    else if ((ch === '\n' || (ch === '\r' && next === '\n')) && !inQuotes) {
      if (ch === '\r') i++;
      cur.push(val.trim());
      if (cur.some(cell => cell !== "")) rows.push(cur);
      cur = []; val = "";
    } else { val += ch; }
  }
  if (val !== "" || cur.length) { cur.push(val.trim()); rows.push(cur); }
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

function parseLocalDate(iso, endOfDay = false) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return endOfDay ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59) : new Date(+m[1], +m[2] - 1, +m[3]);
}

// Old builds keyed saved events by a title/city/date slug. Kept so earlier saves & shared links still resolve.
function legacySlugId(title, city, startDate) {
  const slug = `${title}-${city}-${startDate}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return slug ? `evt-${slug}` : "";
}

function buildLegacyIdMap() {
  const map = new Map();
  allEvents.forEach(e => {
    const legacy = legacySlugId(e.Title, e.City, e.Start_Date);
    if (legacy && legacy !== e.ID) map.set(legacy, e.ID);
  });
  return map;
}

function normalizeEventRow(rawObj, rowIndex) {
  const lookup = {};
  Object.keys(rawObj).forEach(k => {
    lookup[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = String(rawObj[k] == null ? "" : rawObj[k]).trim();
  });

  const title = lookup.title || lookup.event_name || lookup.name || "";
  const city = lookup.city || lookup.location || "Central Florida";
  const startDate = toIsoDate(lookup.start_date || lookup.date || "");
  const endDate = toIsoDate(lookup.end_date) || startDate;

  // The sheet's banner rows get merged into the first header cell by Google's CSV export
  // (e.g. "CENTRAL FLORIDA HOLIDAY HUB ... Last Updated: Nov 30, 2026 ID"), so also accept any header ending in "_id".
  const idKey = ["id", "event_id", "evt_id"].find(k => lookup[k]) || Object.keys(lookup).find(k => /(^|_)id$/.test(k) && lookup[k]);
  let stableId = idKey ? lookup[idKey] : "";
  if (!stableId) {
    stableId = legacySlugId(title, city, startDate) || `evt-row-${rowIndex}`;
  }

  const costStr = lookup.admission_cost || lookup.cost || lookup.price || "Check Website";
  const priceTier = lookup.price_tier || ((costStr.includes("$0") || costStr.toLowerCase().includes("free")) ? "Free" : "Paid ($)");
  const photoUrl = lookup.photo_url || lookup.image_url || lookup.photo || "";
  const photoSpotFlag = lookup.photo_spot || "";
  const treatSpot = lookup.treat_spot || lookup.cocoa_spot || lookup.treat || "";
  const sponsor = lookup.sponsor || lookup.partner || lookup.presented_by || "";

  return {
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
    Photo_URL: photoUrl,
    Photo_Spot: photoSpotFlag,
    Treat_Spot: treatSpot,
    Sponsor: sponsor,
    Open_Days: lookup.open_days || "",
    Open_Time: lookup.open_time || "",
    Close_Time: lookup.close_time || "",
    With_Friends: lookup.with_friends || "",
    No_Car_Needed: lookup.no_car_needed || "",
    Stroller_OK: lookup.stroller_ok || "",
    Crowd_Level: lookup.crowd_level || "",
    Lat: lookup.lat ? parseFloat(lookup.lat) : null,
    Lng: lookup.lng ? parseFloat(lookup.lng) : null,
    Faith_Based: lookup.faith_based || lookup.christian || lookup.religious || "",
    Holiday_Season: lookup.holiday_season || lookup.season || "",
    Cultural_Tags: lookup.cultural_tags || lookup.tags || ""
  };
}

function rowsToObjects(rows, requiredHeader, isEvents = false) {
  const headerIdx = rows.findIndex(r => r.some(cell => String(cell || "").trim().toLowerCase() === requiredHeader.toLowerCase()));
  if (headerIdx === -1) return [];
  const headers = rows[headerIdx];
  const items = [];
  rows.slice(headerIdx + 1).forEach((r, idx) => {
    const rawObj = {};
    headers.forEach((h, cIdx) => { rawObj[h] = r[cIdx] || ""; });
    if (isEvents) {
      const normalized = normalizeEventRow(rawObj, idx + 1);
      if (normalized.Title && normalized.ID) items.push(normalized);
    } else {
      if (rawObj.Display_Name || rawObj.Route_ID) {
        if (!rawObj.Route_ID) rawObj.Route_ID = `LGT-ROW-${idx + 1}`;
        const lat = parseFloat(rawObj.Lat);
        const lng = parseFloat(rawObj.Lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          rawObj.Lat = lat;
          rawObj.Lng = lng;
        } else {
          delete rawObj.Lat;
          delete rawObj.Lng;
        }
        items.push(rawObj);
      }
    }
  });
  return items;
}

const DATA_CACHE_KEY = "cfl_sheet_cache_v5";
let dataSource = "baked";       // "live" | "cache" | "baked"
let dataTimestamp = BAKED_TIMESTAMP;
let firstLoadDone = false;
let incomingLinkHandled = false;
let pendingFocusEventId = null;

function readDataCache() {
  try {
    const c = JSON.parse(store.get(DATA_CACHE_KEY, "null"));
    if (
      c &&
      Array.isArray(c.events) &&
      c.events.length >= BAKED_EVENTS.length &&
      (c.t || 0) > BAKED_TIMESTAMP
    ) return c;
  } catch (e) {}
  return null;
}

function timeAgo(tMs) {
  const mins = Math.max(0, Math.round((Date.now() - tMs) / 60000));
  if (mins < 2) return t("dates.justNow");
  if (mins < 60) return t("dates.minAgo", { n: mins });
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return hrs === 1 ? t("dates.hrAgo", { n: hrs }) : t("dates.hrsAgo", { n: hrs });
  const days = Math.round(hrs / 24);
  return days === 1 ? t("dates.dayAgo", { n: days }) : t("dates.daysAgo", { n: days });
}

function updateSyncStatus() {
  const syncText = document.getElementById("syncText");
  const syncDot = document.getElementById("syncDot");
  const banner = document.getElementById("offlineBanner");
  // Because all 210 events & 56 light stops are baked in, visitors ALWAYS have the complete guide — never show an outage banner
  syncDot.classList.remove("warn");
  banner.classList.add("hidden");
  if (dataSource === "live") {
    syncText.textContent = t("hero.syncLive", { events: allEvents.length, lights: allLights.length });
  } else if (dataSource === "cache") {
    syncText.textContent = t("hero.syncCache", { ago: timeAgo(dataTimestamp), events: allEvents.length, lights: allLights.length });
  } else {
    syncText.textContent = t("hero.syncBaked", { events: allEvents.length, lights: allLights.length });
  }
}

function isValidCsvText(text) {
  const txt = String(text || "").trim();
  return txt.length > 40 && !txt.startsWith("<");
}

async function fetchCsv(url, signal) {
  const res = await fetch(url + "&_t=" + Date.now(), signal ? { signal, cache: "no-store" } : { cache: "no-store" });
  if (!res.ok) throw new Error("Fetch failed: " + res.status);
  const txt = await res.text();
  if (!isValidCsvText(txt)) throw new Error("Non-CSV response");
  return txt;
}

async function fetchProxyData(signal) {
  const res = await fetch(PROXY_DATA_URL, signal ? { signal, cache: "no-store" } : { cache: "no-store" });
  if (!res.ok) throw new Error("Proxy HTTP " + res.status);
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (!ct.includes("application/json")) throw new Error("Proxy non-JSON");
  const json = await res.json();
  if (!json || !json.ok) throw new Error("Proxy error");
  return json;
}

async function fetchStaticSnapshot(signal) {
  const res = await fetch(STATIC_DATA_URL, signal ? { signal } : {});
  if (!res.ok) throw new Error("Static snapshot HTTP " + res.status);
  return res.json();
}

function cleanSharedParamsFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    params.delete("lineup");
    params.delete("event");
    const qs = params.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
  } catch (e) {}
}

function handleIncomingLinks() {
  if (incomingLinkHandled) return;
  const lineupParam = urlParams.get("lineup");
  const eventParam = urlParams.get("event");
  if (!lineupParam && !eventParam) { incomingLinkHandled = true; return; }

  const validIdSet = new Set(allEvents.map(e => e.ID));
  const legacyMap = buildLegacyIdMap();
  const resolve = id => legacyMap.get(id) || id;
  let resolvedSomething = false;

  if (lineupParam) {
    const incoming = lineupParam.split(",").map(x => resolve(x.trim())).filter(id => validIdSet.has(id));
    if (incoming.length > 0) {
      resolvedSomething = true;
      savedIds = Array.from(new Set([...incoming, ...savedIds]));
      store.set("cfl_saved_2026", JSON.stringify(savedIds));
      switchView("plan", document.getElementById("dock-plan"));
      showToast(t("toasts.loadedSharedStops", { count: incoming.length }));
    }
  }
  if (eventParam) {
    const id = resolve(eventParam.trim());
    if (validIdSet.has(id)) {
      resolvedSomething = true;
      pendingFocusEventId = id;
    }
  }

  if (!resolvedSomething) {
    showToast(t("toasts.sharedLinkExpired"));
  }
  incomingLinkHandled = true;
  cleanSharedParamsFromUrl();
}

function focusSharedEvent() {
  if (!pendingFocusEventId) return;
  const ev = allEvents.find(e => e.ID === pendingFocusEventId);
  pendingFocusEventId = null;
  if (!ev) return;
  activeVibe = "ALL";
  activeSeason = "ALL";
  activeSeasonSub = "ALL";
  activeAudience = "ALL";
  Object.keys(filterFlags).forEach(k => { filterFlags[k] = false; });
  if (nearMeActive) {
    nearMeActive = false;
    userAreaLabel = "";
  }
  document.getElementById("searchInput").value = "";
  document.getElementById("zoneFilter").value = "ALL";
  visibleEventsLimit = Math.max(allEvents.length, EVENTS_PAGE_SIZE);
  if (isCanceledEvent(ev) && !showCanceled) showCanceled = true;
  if (isPastEvent(ev) && !showPast) showPast = true;
  applySeasonHeroClass();
  renderSeasonSubBar();
  renderReyesTraditionBanner();
  syncFilterControlsUI();
  renderEvents(true);
  if (eventsViewMode !== "list") setEventsViewMode("list");
  switchView("events", document.getElementById("dock-events"));
  const card = Array.from(document.querySelectorAll(".event-card")).find(c => c.dataset.eventId === ev.ID);
  if (card) {
    card.classList.add("shared-highlight");
    setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    showToast(t("toasts.friendSharedEvent", { title: ev.Title }));
  }
}

function renderAll() {
  updateBadges();
  renderTwelveDaysStrip();
  renderSeasonSubBar();
  renderReyesTraditionBanner();
  renderEvents();
  renderLights();
  renderMovies();
  renderPlan();
}

function refreshAll() {
  fetchSheetData(true);
  loadEveningWeather(userLocation ? userLocation.lat : 28.5383, userLocation ? userLocation.lon : -81.3792);
}

function applyLoadedDataset(eventsArr, lightsArr, source, ts, moviesArr = null, coffeeArr = null) {
  if (eventsArr && eventsArr.length) allEvents = eventsArr;
  if (lightsArr && lightsArr.length) allLights = lightsArr;
  if (moviesArr && moviesArr.length) {
    allMovies = moviesArr;
  } else if (!allMovies.length && typeof BAKED_MOVIES !== "undefined" && Array.isArray(BAKED_MOVIES)) {
    allMovies = BAKED_MOVIES.map((m, i) => normalizeMovieRow(m, i + 1)).filter(Boolean);
  }
  if (coffeeArr && coffeeArr.length) {
    allCoffeeShops = coffeeArr;
  } else if (!allCoffeeShops.length && typeof BAKED_COFFEE_SHOPS !== "undefined" && Array.isArray(BAKED_COFFEE_SHOPS)) {
    allCoffeeShops = BAKED_COFFEE_SHOPS.map((c, i) => normalizeCoffeeRow(c, i + 1)).filter(Boolean);
  }
  dataSource = source;
  dataTimestamp = ts;

  const legacyMap = buildLegacyIdMap();
  if (legacyMap.size) {
    savedIds = Array.from(new Set(savedIds.map(id => legacyMap.get(id) || id)));
  }
  handleIncomingLinks();

  const validIdSet = new Set(allEvents.map(e => e.ID));
  savedIds = savedIds.filter(id => validIdSet.has(id));
  store.set("cfl_saved_2026", JSON.stringify(savedIds));

  if (!firstLoadDone) {
    firstLoadDone = true;
    const partnerParam = (urlParams.get("partner") || urlParams.get("sponsor") || "").trim().toLowerCase();
    if (partnerParam === "adventhealth" || partnerParam === "advent") {
      activeVibe = "ADVENTHEALTH";
      syncFilterControlsUI();
    }
  }

  updateSyncStatus();
  renderAll();
  focusSharedEvent();
}

async function fetchSheetData(manual = false) {
  const syncText = document.getElementById("syncText");
  const bakedMoviesSafe = (typeof BAKED_MOVIES !== "undefined" && Array.isArray(BAKED_MOVIES))
    ? BAKED_MOVIES.map((m, i) => normalizeMovieRow(m, i + 1)).filter(Boolean)
    : [];
  const bakedCoffeeSafe = (typeof BAKED_COFFEE_SHOPS !== "undefined" && Array.isArray(BAKED_COFFEE_SHOPS))
    ? BAKED_COFFEE_SHOPS.map((c, i) => normalizeCoffeeRow(c, i + 1)).filter(Boolean)
    : [];

  // Step 1: Instant zero-latency boot from freshest local dataset (localStorage cache or baked snapshot)
  if (!allEvents.length) {
    const cached = readDataCache();
    if (cached) {
      applyLoadedDataset(
        cached.events,
        (cached.lights && cached.lights.length >= BAKED_LIGHTS.length) ? cached.lights : BAKED_LIGHTS,
        "cache",
        cached.t || BAKED_TIMESTAMP,
        (cached.movies && cached.movies.length >= bakedMoviesSafe.length) ? cached.movies : bakedMoviesSafe,
        (cached.coffeeShops && cached.coffeeShops.length >= bakedCoffeeSafe.length) ? cached.coffeeShops : bakedCoffeeSafe
      );
    } else {
      applyLoadedDataset(
        BAKED_EVENTS.map((ev, i) => normalizeEventRow(ev, i + 1)),
        BAKED_LIGHTS,
        "baked",
        BAKED_TIMESTAMP,
        bakedMoviesSafe,
        bakedCoffeeSafe
      );
    }
  }

  // Skip network calls completely when opened as a local file://
  if (window.location.protocol === "file:") {
    if (manual) showToast(t("toasts.localVerified", { count: allEvents.length }));
    return;
  }

  if (manual) syncText.textContent = t("hero.checkingUpdates");

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), manual ? 20000 : 12000) : null;
  const signal = controller ? controller.signal : undefined;

  let liveEvents = null;
  let liveLights = null;
  let liveMovies = null;
  let liveCoffee = null;
  let liveTimestamp = 0;

  // Step 2: Try same-origin Netlify Function proxy (/api/sheet-data) first — never blocked by ad blockers or Google 429s
  try {
    const proxy = await fetchProxyData(signal);
    const proxyTs = Number(proxy.fetchedAt) || 0;
    const minFreshTs = manual ? BAKED_TIMESTAMP : Math.max(BAKED_TIMESTAMP, dataTimestamp);
    if (proxyTs && proxyTs <= minFreshTs) {
      // Stale CDN edge cache generated before the latest baked build — don't overwrite newer baked entries
      if (manual) throw new Error("Proxy cache older than baked data");
    } else {
      if (isValidCsvText(proxy.eventsCsv)) {
        const parsed = rowsToObjects(parseCSV(proxy.eventsCsv), "Title", true);
        if (parsed.length >= BAKED_EVENTS.length) liveEvents = parsed;
      }
      if (isValidCsvText(proxy.lightsCsv)) {
        const parsed = rowsToObjects(parseCSV(proxy.lightsCsv), "Display_Name", false);
        if (parsed.length >= BAKED_LIGHTS.length) liveLights = parsed;
      }
      if (isValidCsvText(proxy.moviesCsv)) {
        const parsed = parseMoviesCsv(proxy.moviesCsv);
        if (parsed.length >= 5) liveMovies = parsed;
      }
      if (isValidCsvText(proxy.coffeeCsv)) {
        const parsed = parseCoffeeCsv(proxy.coffeeCsv);
        if (parsed.length >= 5) liveCoffee = parsed;
      }
      if (liveEvents || liveLights || liveMovies || liveCoffee) liveTimestamp = proxyTs || Date.now();
    }
  } catch (e) {
    // Proxy unavailable (e.g. static drag-and-drop deploy without Functions) or serving a stale CDN cache.
    // On initial load, quietly check same-origin /data/holiday-data.json instead of hitting docs.google.com directly.
    if (!manual) {
      try {
        const snap = await fetchStaticSnapshot(signal);
        const snapTs = snap && snap.bakedAt ? Date.parse(snap.bakedAt) : 0;
        if (snap && Array.isArray(snap.events) && snap.events.length >= BAKED_EVENTS.length && snapTs > dataTimestamp) {
          liveEvents = snap.events.map((ev, i) => normalizeEventRow(ev, i + 1));
          liveLights = Array.isArray(snap.lights) && snap.lights.length >= BAKED_LIGHTS.length ? snap.lights : null;
          liveMovies = Array.isArray(snap.movies) && snap.movies.length >= 5
            ? snap.movies.map((m, i) => normalizeMovieRow(m, i + 1)).filter(Boolean)
            : null;
          liveCoffee = Array.isArray(snap.coffeeShops) && snap.coffeeShops.length >= 5
            ? snap.coffeeShops.map((c, i) => normalizeCoffeeRow(c, i + 1)).filter(Boolean)
            : null;
          liveTimestamp = snapTs;
        }
      } catch (e2) {}
    } else {
      // Explicit user tap on "↻ Refresh": try direct Google Sheet CSV as a final fallback
      const [evResult, lgResult, mvResult, cfResult] = await Promise.allSettled([
        fetchCsv(EVENTS_CSV_URL, signal),
        fetchCsv(LIGHTS_CSV_URL, signal),
        fetchCsv(MOVIES_CSV_URL, signal),
        fetchCsv(COFFEE_CSV_URL, signal)
      ]);
      try {
        if (evResult.status === "fulfilled") {
          const parsed = rowsToObjects(parseCSV(evResult.value), "Title", true);
          if (parsed.length >= BAKED_EVENTS.length) liveEvents = parsed;
        }
        if (lgResult.status === "fulfilled") {
          const parsed = rowsToObjects(parseCSV(lgResult.value), "Display_Name", false);
          if (parsed.length >= BAKED_LIGHTS.length) liveLights = parsed;
        }
        if (mvResult.status === "fulfilled") {
          const parsed = parseMoviesCsv(mvResult.value);
          if (parsed.length >= 5) liveMovies = parsed;
        }
        if (cfResult.status === "fulfilled") {
          const parsed = parseCoffeeCsv(cfResult.value);
          if (parsed.length >= 5) liveCoffee = parsed;
        }
        if (liveEvents || liveLights || liveMovies || liveCoffee) liveTimestamp = Date.now();
      } catch (e3) {}
    }
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  if ((liveEvents && liveEvents.length) || (liveLights && liveLights.length) || (liveMovies && liveMovies.length) || (liveCoffee && liveCoffee.length)) {
    const effectiveTs = liveTimestamp || Date.now();
    const nextEvents = (liveEvents && liveEvents.length) ? liveEvents : allEvents;
    const nextLights = (liveLights && liveLights.length) ? liveLights : allLights;
    const nextMovies = (liveMovies && liveMovies.length) ? liveMovies : allMovies;
    const nextCoffee = (liveCoffee && liveCoffee.length) ? liveCoffee : allCoffeeShops;
    store.set(DATA_CACHE_KEY, JSON.stringify({
      t: effectiveTs,
      events: nextEvents,
      lights: nextLights,
      movies: nextMovies,
      coffeeShops: nextCoffee
    }));
    applyLoadedDataset(nextEvents, nextLights, "live", effectiveTs, nextMovies, nextCoffee);
    if (manual) showToast(t("toasts.updatedLive", { events: nextEvents.length, lights: nextLights.length }));
  } else {
    updateSyncStatus();
    if (manual) showToast(t("toasts.upToDate", { count: allEvents.length }));
  }
}

function getLocalizedMonthsShort() {
  const m = t("dates.monthsShort");
  return Array.isArray(m) && m.length === 12 ? m : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
}

function getLocalizedWeekdaysShort() {
  const w = t("dates.weekdaysShort");
  return Array.isArray(w) && w.length === 7 ? w : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
}

function formatFriendlyDateRange(startStr, endStr) {
  if (!startStr) return t("dates.seasonFallback");
  const months = getLocalizedMonthsShort();
  const parsePart = (s) => {
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return { year: m[1], month: months[parseInt(m[2], 10) - 1], day: parseInt(m[3], 10) };
  };
  const sObj = parsePart(startStr);
  const eObj = parsePart(endStr || startStr);
  if (!sObj) return startStr;
  if (!eObj || startStr === endStr) return `${sObj.month} ${sObj.day}`;
  if (sObj.month === eObj.month && sObj.year === eObj.year) return `${sObj.month} ${sObj.day}–${eObj.day}`;
  return `${sObj.month} ${sObj.day}–${eObj.month} ${eObj.day}`;
}

function isCanceledEvent(ev) {
  const st = (ev.Status || "").toLowerCase();
  const title = (ev.Title || "").toLowerCase();
  const tip = (ev.Insider_Tip || "").toLowerCase();
  if (st.includes("cancel")) return true;
  if (st.includes("open now") && title.includes("festival canceled")) return false;
  return title.includes("(canceled") || title.includes("(cancelled") || tip.includes("⚠️ canceled");
}

function isPausedEvent(ev) {
  const blob = `${ev.Status || ""} ${ev.Insider_Tip || ""} ${ev.Best_Time || ""}`.toLowerCase();
  return blob.includes("paused") || blob.includes("postponed") || blob.includes("temporarily closed");
}

function isStormAdjustedEvent(ev) {
  const tip = ev.Insider_Tip || "";
  return tip.includes("⛈️ STORM ADJUSTMENT") || tip.includes("⛈️ STORM WATCH") || tip.includes("🌧️ CHRISTMAS EVE RAIN WATCH");
}

function isStormAffectedEvent(ev) {
  return isStormAdjustedEvent(ev) || isPausedEvent(ev) || ev.ID === "EVT-027" || ev.ID === "EVT-020" || ev.ID === "EVT-258" || ev.ID === "EVT-029" || ev.ID === "EVT-030";
}

function overlapsStormWindow(ev) {
  if (!ev || isPastEvent(ev) || isIndoorFriendly(ev)) return false;
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || toLocalIsoDate(new Date());
  if (orlIso > "2026-12-24") return false;
  if (typeof selectedDate === "string" && selectedDate && selectedDate !== "2026-12-24") return false;
  if (typeof isEventClosedOnHolidayIso === "function" && isEventClosedOnHolidayIso(ev, "2026-12-24")) return false;
  const s = String(ev.Start_Date || "").trim();
  const e = String(ev.End_Date || s).trim();
  if (!s) return false;
  return s <= "2026-12-24" && e >= "2026-12-24";
}

function isPastEvent(ev) {
  const st = (ev.Status || "").toLowerCase();
  if (st.includes("closed") || st.includes("ended")) return true;
  const end = parseLocalDate(ev.End_Date || ev.Start_Date, true);
  if (!end) return false;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  if (end < todayStart) return true;
  // Last day of the event: treat as ended once the posted close time has passed
  const m = String(ev.Close_Time || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]/);
  if (m) {
    let h = parseInt(m[1], 10) % 12;
    if (/p/i.test(m[3])) h += 12;
    const close = new Date(todayStart.getTime());
    close.setHours(h, parseInt(m[2] || "0", 10), 0, 0);
    const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    if (endDay.getTime() === todayStart.getTime() && now > close) return true;
  }
  return false;
}

function getEventDurationDays(ev) {
  const start = parseLocalDate(ev.Start_Date);
  const end = parseLocalDate(ev.End_Date || ev.Start_Date);
  if (!start || !end) return 999;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1);
}

function compareEventsSmart(a, b) {
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || toLocalIsoDate(new Date());
  const todayDate = parseLocalDate(orlIso) || new Date();
  const todayStart = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate(), 0, 0, 0);
  const todayEnd = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate(), 23, 59, 59);

  const getRank = (ev) => {
    const start = parseLocalDate(ev.Start_Date);
    const end = parseLocalDate(ev.End_Date || ev.Start_Date, true);
    const past = isPastEvent(ev);
    if (past) return { tier: 3, primary: -(end ? end.getTime() : 0), secondary: 0 };

    const duration = getEventDurationDays(ev);
    const paused = isPausedEvent(ev);
    const openToday = !paused && !isCanceledEvent(ev) && isHappeningOnDate(ev, todayStart);
    const isFree = (ev.Price_Tier || "").toLowerCase() === "free" ? 0 : 1;

    // Tier 0: Today's special events (single-day or short-run <= 4 days) — free first
    if (openToday && duration <= 4) {
      return { tier: 0, primary: isFree, secondary: duration };
    }
    // Tier 1: Verified open today (ongoing seasonal events) — ending soonest first, then free first
    if (openToday) {
      return { tier: 1, primary: end ? end.getTime() : Number.MAX_SAFE_INTEGER, secondary: isFree };
    }
    // Tier 2: Upcoming events starting after today (or paused/closed today) — chronological by Start_Date
    if (start && start > todayEnd) {
      return { tier: 2, primary: start.getTime(), secondary: isFree };
    }
    return { tier: 2, primary: Number.MAX_SAFE_INTEGER, secondary: isFree };
  };

  const ra = getRank(a);
  const rb = getRank(b);
  if (ra.tier !== rb.tier) return ra.tier - rb.tier;
  if (ra.primary !== rb.primary) return ra.primary - rb.primary;
  if (ra.secondary !== rb.secondary) return ra.secondary - rb.secondary;
  return (a.Title || "").localeCompare(b.Title || "");
}

function formatStatusLabel(ev) {
  if (isCanceledEvent(ev)) return { label: "🚫 " + t("card.statusCanceled"), cls: "pill-canceled", code: "canceled" };
  if (isPausedEvent(ev)) return { label: "⚠️ " + t("card.statusPaused"), cls: "pill-paused", code: "paused" };
  if (isPastEvent(ev)) return { label: t("card.statusEnded"), cls: "pill-closed", code: "ended" };
  if (isHappeningTonight(ev) && getEventDurationDays(ev) <= 4) {
    return { label: t("card.statusHappeningToday"), cls: "pill-season", code: "today" };
  }
  const st = (ev.Status || "").toLowerCase();
  if (st.includes("fast") || st.includes("sold")) return { label: t("card.statusTicketsFast"), cls: "pill-fast", code: "fast" };
  if (isHappeningTonight(ev) || st.includes("open now") || st.includes("running")) {
    return { label: t("card.statusRunningSeason"), cls: "pill-season", code: "season" };
  }
  if (st.includes("soon")) return { label: t("card.statusOpeningSoon"), cls: "pill-soon", code: "soon" };
  return { label: t("card.statusUpcoming"), cls: "pill-upcoming", code: "upcoming" };
}

function getPriceBadge(ev) {
  const tier = (ev.Price_Tier || "").toLowerCase();
  if (tier === "free" || (ev.Admission_Cost || "").includes("$0")) return { text: t("card.priceFree"), cls: "price-free", isFree: true };
  if (tier.includes("$$$")) return { text: "$$$", cls: "price-paid", isFree: false };
  if (tier.includes("$$")) return { text: "$$", cls: "price-paid", isFree: false };
  return { text: "$", cls: "price-paid", isFree: false };
}

function isIndoorFriendly(ev) {
  const title = (ev.Title || "").toLowerCase();
  const cat = (ev.Category || "").toLowerCase();
  const tip = (ev.Insider_Tip || "").toLowerCase();
  const blob = `${title} ${cat} ${tip}`;
  if (title.includes("moved indoors")) return true;
  if (blob.includes("ice!")) return true;
  if (/\b(outdoor|outdoors|frontyard|plaza|gardens|drive-through|drive through|street party|block party|boat parade|parade|zoo|epcot|lakeside|living nativity|big top tent|amphitheatre|amphitheater|tree stroll|waterfront|pavilion|stroll)\b/.test(`${title} ${cat}`)) return false;
  if (/\b(christmas in the park|central park|outdoor plaza|outdoor lakeside|outdoor living|outdoor amphitheater|outdoor venue|bring a blanket|lawn chair)\b/.test(blob)) return false;
  return /\b(indoor|aquarium|shakes|family stage|stage show|stage play|stage musical|holiday stage|sanctuary|chapel|kia center|news-journal|science center|crayola|bass pro|mall|ballet|nutcracker|vienna light orchestra|symphony|museum|playhouse|cinema grill|stetson mansion|deland house|lodge|church candlelight|candlelight service|candlelight concert|carols on strings|singing christmas trees|rdv|stone table theatre|limelight theatre|church musical|church play|church family breakfast|church christmas|christian concert|contemporary church|handel)\b/.test(blob);
}

function isConcertEvent(ev) {
  const blob = `${ev.Title} ${ev.Category} ${ev.Insider_Tip}`.toLowerCase();
  return blob.includes("concert") || blob.includes("symphony") || blob.includes("orchestra") ||
         blob.includes("philharmonic") || blob.includes("choir") || blob.includes("chorale") ||
         blob.includes("singing christmas trees") || blob.includes("violectric") ||
         blob.includes("holiday pops") || blob.includes("mariachi") ||
         blob.includes("trans-siberian") || blob.includes("candlelight processional");
}

function isAdventHealthEvent(ev) {
  const blob = `${ev.Sponsor || ""} ${ev.Title || ""} ${ev.Insider_Tip || ""}`.toLowerCase();
  return blob.includes("adventhealth") || blob.includes("advent health");
}

function getSponsorLabel(ev) {
  if (ev.Sponsor && ev.Sponsor.trim()) return ev.Sponsor.trim();
  const blob = `${ev.Title || ""} ${ev.Insider_Tip || ""}`.toLowerCase();
  if (blob.includes("adventhealth for children")) return "AdventHealth for Children";
  if (blob.includes("adventhealth") || blob.includes("advent health")) return "AdventHealth";
  return "";
}

function getGiveBackNote(ev) {
  const blob = `${ev.Title || ""} ${ev.Insider_Tip || ""}`.toLowerCase();
  if (blob.includes("drive out hunger") || blob.includes("second harvest")) {
    return t("card.giveBackHunger");
  }
  if (blob.includes("toys for tots") || blob.includes("pediatric cancer")) {
    return t("card.giveBackToys");
  }
  return "";
}

function isSantaEvent(ev) {
  const blob = `${ev.Title} ${ev.Category} ${ev.Insider_Tip}`.toLowerCase();
  return blob.includes("santa") || blob.includes("gator claus") || blob.includes("mrs. claus") || blob.includes("st. nick");
}

function isPhotoSpot(ev) {
  if (ev.Photo_Spot && ev.Photo_Spot.toLowerCase() !== "no" && ev.Photo_Spot.toLowerCase() !== "false") return true;
  const blob = `${ev.Title} ${ev.Category} ${ev.Insider_Tip}`.toLowerCase();
  return blob.includes("tree stroll") || blob.includes("dazzling") || blob.includes("lantern") ||
         blob.includes("snow") || blob.includes("nights of lights") || blob.includes("photo") ||
         blob.includes("tiffany") || blob.includes("projection");
}

function isFireworksEvent(ev) {
  if (!ev || isCanceledEvent(ev)) return false;
  const tags = String(ev.Cultural_Tags || "").toLowerCase();
  if (tags.includes("fireworks") || tags.includes("drone show")) return true;
  const primary = `${ev.Title || ""} ${ev.Category || ""} ${ev.Best_Time || ""}`.toLowerCase();
  if (/\b(fireworks?|pyrotechnics?|drone show|fantasy in the sky)\b/.test(primary)) return true;
  const tipClean = String(ev.Insider_Tip || "").toLowerCase()
    .replace(/\b(?:no|without|not|nearby)\b[^.;,]*\b(?:fireworks?|pyrotechnics?|drone shows?)\b/g, "");
  return /\b(fireworks?|pyrotechnics?|drone show|fantasy in the sky)\b/.test(tipClean);
}

const filterFlags = {
  fireworks: false,
  tonight: false,
  weekend: false,
  free: false,
  treats: false,
  schoolbreak: false,
  afterxmas: false,
  under15: false,
  late: false,
  nocar: false,
  indoor: false,
  stroller: false,
  bedtime: false,
  lowcrowd: false
};
let selectedDate = "";
let activeSort = "smart";

function toLocalIsoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatShortDateLabel(iso) {
  const d = parseLocalDate(iso);
  if (!d) return iso;
  const weekdays = getLocalizedWeekdaysShort();
  const months = getLocalizedMonthsShort();
  return `${weekdays[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
}

function getEventSeasons(ev) {
  const raw = (ev.Holiday_Season || "").toLowerCase();
  const out = [];
  if (raw) {
    if (raw.includes("christmas") || raw.includes("navidad")) out.push("christmas");
    if (raw.includes("nye") || raw.includes("new year")) out.push("nye");
    if (raw.includes("three kings") || raw.includes("reyes")) out.push("reyes");
    if (out.length) return out;
  }
  const blob = `${ev.Title || ""} ${ev.Category || ""} ${ev.Cultural_Tags || ""}`.toLowerCase();
  const isReyes = blob.includes("three kings") || blob.includes("reyes") || blob.includes("parranda") || blob.includes("aguinaldo");
  const isNye = blob.includes("new year") || blob.includes("noon year");
  if (!isReyes && !isNye) out.push("christmas");
  if (isNye || (ev.End_Date && ev.End_Date >= "2026-12-31")) out.push("nye");
  if (isReyes || (ev.End_Date && ev.End_Date >= "2027-01-05")) out.push("reyes");
  return out.length ? out : ["christmas"];
}

function isNyeEvent(ev) {
  return getEventSeasons(ev).includes("nye");
}

function isDedicatedNyeEvent(ev) {
  return (ev.Start_Date === "2026-12-31" && ev.End_Date === "2026-12-31") ||
         /\b(new year|noon year)/i.test(ev.Title || "");
}

function isThreeKingsEvent(ev) {
  return getEventSeasons(ev).includes("reyes");
}

function isDedicatedReyesEvent(ev) {
  return /\b(three kings|reyes|parranda|aguinaldo|cajita)\b/i.test(`${ev.Title || ""} ${ev.Category || ""} ${ev.Cultural_Tags || ""}`);
}

function matchesSeason(ev) {
  if (activeSeason === "ALL") return true;
  const s = getEventSeasons(ev);
  if (activeSeason === "CHRISTMAS") return s.includes("christmas");
  if (activeSeason === "NYE") return s.includes("nye");
  if (activeSeason === "REYES") return s.includes("reyes");
  return true;
}

function matchesSeasonSub(ev, subOverride = null) {
  const sub = subOverride !== null ? subOverride : activeSeasonSub;
  if (sub === "ALL" || activeSeason === "ALL" || activeSeason === "CHRISTMAS") return true;
  const tags = (ev.Cultural_Tags || "").toLowerCase();
  const blob = `${ev.Title || ""} ${ev.Category || ""} ${ev.Best_Time || ""} ${ev.Insider_Tip || ""} ${tags}`.toLowerCase();

  if (activeSeason === "NYE") {
    if (sub === "NOON") {
      return tags.includes("noon years") || tags.includes("early countdown") ||
             /noon year|happy noon|kids' new year|7:00 pm ball drop/i.test(blob) ||
             (isDedicatedNyeEvent(ev) && isBedtimeFriendly(ev));
    }
    if (sub === "MIDNIGHT") {
      const onlyNoon = tags.includes("noon years") && !tags.includes("teen midnight") && !isOpenLate(ev);
      if (onlyNoon) return false;
      return tags.includes("teen midnight") || (isDedicatedNyeEvent(ev) && isOpenLate(ev));
    }
    if (sub === "FIREWORKS") {
      return blob.includes("firework") || blob.includes("ball drop") || blob.includes("brick drop") || blob.includes("drone");
    }
    if (sub === "FREE") {
      return (ev.Price_Tier || "").toLowerCase() === "free";
    }
  }

  if (activeSeason === "REYES") {
    if (sub === "FESTIVALS") {
      return isDedicatedReyesEvent(ev) && (tags.includes("toy giveaway") || tags.includes("cabalgata") || tags.includes("reyes magos") || blob.includes("festival"));
    }
    if (sub === "PARRANDA") {
      return tags.includes("parranda") || tags.includes("aguinaldo") || tags.includes("plena") || blob.includes("parranda") || blob.includes("latin band") || blob.includes("aguinaldo");
    }
    if (sub === "TRADITION") {
      return tags.includes("cajita") || tags.includes("vispera") || blob.includes("cajita") || blob.includes("shoe box") || blob.includes("tale of three kings") || blob.includes("rosca");
    }
    if (sub === "LIGHTS") {
      return tags.includes("reyes lights") || (!isDedicatedReyesEvent(ev) && ev.End_Date && ev.End_Date >= "2027-01-05");
    }
  }
  return true;
}

function isAdultsOnlyEvent(ev) {
  const blob = `${ev.Title || ""} ${ev.Audience_Vibe || ""} ${ev.Category || ""} ${ev.Admission_Cost || ""} ${ev.Cultural_Tags || ""}`;
  return /(?:^|\W)(18\+|21\+)(?:\W|$)|\badults?\s*only\b|\bpub\s*crawl\b|\bbar\s*crawl\b|\bnightclub\b|\bburlesque\b/i.test(blob);
}

function isKidOnlyEvent(ev) {
  const blob = `${ev.Title || ""} ${ev.Category || ""} ${ev.Audience_Vibe || ""} ${ev.Insider_Tip || ""} ${ev.Cultural_Tags || ""}`.toLowerCase();
  return blob.includes("breakfast with santa") || blob.includes("cookies with santa") ||
         blob.includes("storytime") || blob.includes("toddler") || blob.includes("preschool") ||
         blob.includes("low-sensory") || blob.includes("breakfast with the grinch") ||
         blob.includes("santa photo") || blob.includes("santa at the eola") ||
         blob.includes("happy noon year") || blob.includes("kids' new year") ||
         (blob.includes("noon year's eve") && !blob.includes("midnight fireworks"));
}

function isStrollerOk(ev) {
  return (ev.Stroller_OK || "").trim().toLowerCase() === "yes";
}

function isLowCrowd(ev) {
  return (ev.Crowd_Level || "").trim().toLowerCase().startsWith("low");
}

function getAgeBand(ev) {
  if (isAdultsOnlyEvent(ev)) return { text: t("card.ageAdults"), cls: "pill-age-adults" };
  if (isKidOnlyEvent(ev)) return { text: t("card.ageKids"), cls: "pill-age-kids" };
  if (isWithFriendsEvent(ev)) return { text: t("card.ageTeens"), cls: "pill-age-teens" };
  return { text: t("card.ageFamily"), cls: "pill-age-family" };
}

function matchesAudience(ev) {
  if (activeAudience === "ALL") return true;
  if (activeAudience === "FAMILY") {
    return !isAdultsOnlyEvent(ev) &&
           !(ev.Audience_Vibe || "").toLowerCase().startsWith("date night & formal") &&
           (ev.Stroller_OK || "").trim().toLowerCase() !== "no";
  }
  if (activeAudience === "TEENS") {
    return !isAdultsOnlyEvent(ev) && !isKidOnlyEvent(ev) && isWithFriendsEvent(ev);
  }
  return true;
}

function getSeasonSubLabel(season, sub) {
  if (season === "NYE") {
    const map = { ALL: "season.subAllNye", NOON: "season.subNoon", MIDNIGHT: "season.subMidnight", FIREWORKS: "season.subFireworks", FREE: "season.subFreeNye" };
    return map[sub] ? t(map[sub]) : sub;
  }
  if (season === "REYES") {
    const map = { ALL: "season.subAllReyes", FESTIVALS: "season.subFestivals", PARRANDA: "season.subParranda", TRADITION: "season.subTradition", LIGHTS: "season.subOctavitas" };
    return map[sub] ? t(map[sub]) : sub;
  }
  return sub;
}

function applySeasonHeroClass() {
  document.body.classList.toggle("season-nye", activeSeason === "NYE");
  document.body.classList.toggle("season-reyes", activeSeason === "REYES");
  const isDay = document.body.classList.contains("day-mode");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    if (activeSeason === "NYE") meta.setAttribute("content", "#1E1B4B");
    else if (activeSeason === "REYES") meta.setAttribute("content", "#3B0764");
    else meta.setAttribute("content", isDay ? "#123124" : "#0B1612");
  }
}

function renderSeasonSubBar() {
  const bar = document.getElementById("seasonSubBar");
  if (!bar) return;
  if (activeSeason !== "NYE" && activeSeason !== "REYES") {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }
  const base = allEvents.filter(ev => (showPast || !isPastEvent(ev)) && (showCanceled || !isCanceledEvent(ev)) && matchesSeason(ev) && matchesAudience(ev));
  const defs = activeSeason === "NYE"
    ? [
        { id: "ALL", icon: "✨", label: t("season.subAllNye") },
        { id: "NOON", icon: "🎈", label: t("season.subNoon") },
        { id: "MIDNIGHT", icon: "⚡", label: t("season.subMidnight") },
        { id: "FIREWORKS", icon: "🎆", label: t("season.subFireworks") },
        { id: "FREE", icon: "💸", label: t("season.subFreeNye") }
      ]
    : [
        { id: "ALL", icon: "✨", label: t("season.subAllReyes") },
        { id: "FESTIVALS", icon: "👑", label: t("season.subFestivals") },
        { id: "PARRANDA", icon: "🥁", label: t("season.subParranda") },
        { id: "TRADITION", icon: "🌿", label: t("season.subTradition") },
        { id: "LIGHTS", icon: "✨", label: t("season.subOctavitas") }
      ];
  bar.classList.remove("hidden");
  bar.innerHTML = defs.map(d => {
    const cnt = d.id === "ALL" ? base.length : base.filter(e => matchesSeasonSub(e, d.id)).length;
    const isAct = activeSeasonSub === d.id;
    return `<button type="button" class="season-sub-chip ${isAct ? 'active' : ''}" data-season-sub="${d.id}" aria-pressed="${isAct}" onclick="setSeasonSub('${d.id}')"><span>${d.icon} ${esc(d.label)}</span> <span class="sub-cnt">${cnt}</span></button>`;
  }).join("");
}

const REYES_BAKERIES = [
  {
    name: "FL Bakery & Restaurant",
    area: "Kissimmee",
    address: "3425 W Vine St, Kissimmee, FL 34741",
    hours: "Mon–Sat 6 AM–10 PM • Sun 7 AM–9 PM",
    url: "https://flbakery.com/en/",
    tags: ["Pan Sobao", "Quesitos", "Pastelillos", "Tembleque"]
  },
  {
    name: "Taíno's Puerto Rican Flavors (Lake Underhill)",
    area: "Orlando",
    address: "5806 Lake Underhill Rd, Orlando, FL 32807",
    hours: "Daily 7 AM–5 PM",
    url: "https://wearetainos.com/",
    tags: ["Quesitos", "Mallorcas", "Tripleta", "Café con Leche"]
  },
  {
    name: "Taíno's Puerto Rican Flavors (BVL)",
    area: "Kissimmee",
    address: "137 Buenaventura Blvd, Kissimmee, FL 34743",
    hours: "Daily 7 AM–5 PM",
    url: "https://wearetainos.com/",
    tags: ["Quesitos", "Pastelitos", "Sorullitos"]
  },
  {
    name: "Sol de Borinquen Bakery",
    area: "Kissimmee",
    address: "2510-C Michigan Ave, Kissimmee, FL 34744",
    hours: "Mon–Sat 6 AM–6 PM • Sun 7 AM–4 PM",
    url: "https://soldeborinquenbakery.com/",
    tags: ["Quesitos", "Flancocho", "Polvorones", "Tembleque"]
  },
  {
    name: "Melao Bakery",
    area: "Kissimmee",
    address: "1912 Fortune Rd, Kissimmee, FL 34744",
    hours: "Daily 6 AM–8:45 PM",
    url: "",
    tags: ["Quesitos", "Bizcochos PR", "Jugo de Parcha"]
  },
  {
    name: "Panadería El Cafetal",
    area: "Kissimmee",
    address: "7424 W Irlo Bronson Memorial Hwy, Kissimmee, FL 34747",
    hours: "Daily 5 AM–9 PM",
    url: "",
    tags: ["Pan Sobao", "Quesitos", "Flan", "Hwy 192"]
  },
  {
    name: "El Coquí Bakery",
    area: "Sanford",
    address: "512 S Sanford Ave, Sanford, FL 32771",
    hours: "Tue–Fri 6 AM–2 PM • Sat–Sun 8 AM–2 PM",
    url: "https://www.elcoqui-bakery.com/",
    tags: ["Pan Sobao", "Quesitos", "Pastelillos"]
  },
  {
    name: "Panadería y Tortillería Las Delicias",
    area: "Winter Garden",
    address: "640 S Dillard St, Winter Garden, FL 34787",
    hours: "Mon–Fri 5:30 AM–8 PM • Sat–Sun 8 AM–8 PM",
    url: "",
    tags: ["Rosca de Reyes", "Tres Leches", "Tamales"]
  },
  {
    name: "Mecatos Bakery & Café (Lake Underhill)",
    area: "Orlando",
    address: "7790 Lake Underhill Rd Unit 101, Orlando, FL 32822",
    hours: "Mon–Sat 6 AM–9 PM • Sun 8 AM–8 PM",
    url: "https://mecatoscafe.com/",
    tags: ["Buñuelos", "Pandebono", "Guava & Cheese", "Café"]
  }
];

const REYES_KIT_KEYS = [
  { key: "shoebox", icon: "📦", textKey: "reyes.kitStep1" },
  { key: "grass", icon: "🌿", textKey: "reyes.kitStep2" },
  { key: "underbed", icon: "🛏️", textKey: "reyes.kitStep3" },
  { key: "bakery", icon: "🥐", textKey: "reyes.kitStep4" },
  { key: "parranda", icon: "🥁", textKey: "reyes.kitStep5" },
  { key: "festival", icon: "👑", textKey: "reyes.kitStep6" }
];

function openReyesKitModal(triggerEl = null) {
  renderReyesKitModal();
  openModal("reyesKitModal", triggerEl);
}

function toggleReyesKitCheck(key) {
  if (!key) return;
  reyesKitChecks[key] = !reyesKitChecks[key];
  store.set("cfl_reyes_kit_v1", JSON.stringify(reyesKitChecks));
  const btn = document.querySelector(`.checklist-item[data-reyes-check="${CSS.escape(key)}"]`);
  if (btn) {
    const isChecked = !!reyesKitChecks[key];
    btn.classList.toggle("checked", isChecked);
    btn.setAttribute("aria-pressed", String(isChecked));
    const box = btn.querySelector(".checklist-box");
    if (box) box.textContent = isChecked ? "✓" : "";
  }
  const prog = document.getElementById("reyesKitProgress");
  if (prog) {
    const done = REYES_KIT_KEYS.filter(it => !!reyesKitChecks[it.key]).length;
    prog.textContent = t("plan.checklistProgress", { done, total: REYES_KIT_KEYS.length });
  }
}

function setReyesBakeryArea(area) {
  activeReyesBakeryArea = area || "ALL";
  renderReyesKitModal();
}

function renderReyesKitModal() {
  const body = document.getElementById("reyesKitBody");
  if (!body) return;
  const doneCount = REYES_KIT_KEYS.filter(it => !!reyesKitChecks[it.key]).length;
  const checkRows = REYES_KIT_KEYS.map(it => {
    const checked = !!reyesKitChecks[it.key];
    return `
      <button type="button" class="checklist-item ${checked ? "checked" : ""}" data-reyes-check="${esc(it.key)}" aria-pressed="${checked}" onclick="toggleReyesKitCheck('${jsArg(it.key)}')">
        <span class="checklist-box" aria-hidden="true">${checked ? "✓" : ""}</span>
        <span class="checklist-icon" aria-hidden="true">${it.icon}</span>
        <span class="checklist-text">${esc(t(it.textKey))}</span>
      </button>`;
  }).join("");

  const areas = ["ALL", "Kissimmee", "Orlando", "Sanford", "Winter Garden"];
  const areaBtns = areas.map(a => {
    const isAct = activeReyesBakeryArea === a;
    const label = a === "ALL" ? t("reyes.bakeryAreaAll") : a;
    const count = a === "ALL" ? REYES_BAKERIES.length : REYES_BAKERIES.filter(b => b.area === a).length;
    return `<button type="button" class="season-sub-chip ${isAct ? "active" : ""}" data-reyes-area="${esc(a)}" aria-pressed="${isAct}" onclick="setReyesBakeryArea('${jsArg(a)}')">${esc(label)} <span class="sub-cnt">${count}</span></button>`;
  }).join("");

  const list = activeReyesBakeryArea === "ALL"
    ? REYES_BAKERIES
    : REYES_BAKERIES.filter(b => b.area === activeReyesBakeryArea);

  const bakeryCards = list.map(b => {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.name + " " + b.address)}`;
    const tagsHtml = b.tags.map(tg => `<span class="reyes-bakery-tag">${esc(tg)}</span>`).join("");
    const webBtn = b.url
      ? `<a class="btn btn-link" href="${safeUrl(b.url)}" target="_blank" rel="noopener">${esc(t("reyes.bakerySite"))}</a>`
      : "";
    return `
      <div class="reyes-bakery-card" data-bakery-area="${esc(b.area)}">
        <div class="reyes-bakery-title">${esc(b.name)}</div>
        <div class="reyes-bakery-meta">📍 ${esc(b.address)}<br>🕒 ${esc(b.hours)}</div>
        <div class="reyes-bakery-tags">${tagsHtml}</div>
        <div class="reyes-bakery-actions">
          <a class="btn btn-gold" href="${mapsUrl}" target="_blank" rel="noopener">${esc(t("reyes.bakeryDirections"))}</a>
          ${webBtn}
        </div>
      </div>`;
  }).join("");

  body.innerHTML = `
    <div class="reyes-kit-section">
      <div class="reyes-kit-head">
        <h4>🌿 ${esc(t("reyes.kitChecklistTitle"))}</h4>
        <span class="checklist-progress" id="reyesKitProgress">${esc(t("plan.checklistProgress", { done: doneCount, total: REYES_KIT_KEYS.length }))}</span>
      </div>
      <div class="checklist-list">${checkRows}</div>
    </div>
    <div class="reyes-kit-section">
      <div class="reyes-kit-head">
        <h4>🥐 ${esc(t("reyes.bakeryTrailTitle"))}</h4>
      </div>
      <p style="font-size:0.78rem; color:var(--muted); margin-bottom:10px;">${esc(t("reyes.bakeryTrailSub"))}</p>
      <div class="reyes-area-pills" role="group" aria-label="${esc(t("reyes.bakeryAreaAria"))}">${areaBtns}</div>
      <div class="reyes-bakery-grid">${bakeryCards}</div>
    </div>
  `;
}

function renderReyesTraditionBanner() {
  const wrap = document.getElementById("reyesTraditionBanner");
  if (!wrap) return;
  if (activeSeason !== "REYES") {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }
  wrap.classList.remove("hidden");
  wrap.innerHTML = `
    <details class="reyes-tradition-card">
      <summary>
        <span>👑 <strong>${esc(t("reyes.guideSummary"))}</strong></span>
        <span class="reyes-tradition-pill">${esc(t("reyes.guideBadge"))} ▾</span>
      </summary>
      <div class="reyes-tradition-body">
        <div class="reyes-tradition-grid">
          <div class="reyes-fact">
            <div class="reyes-fact-title">🌿 ${esc(t("reyes.visperaTitle"))}</div>
            <p>${esc(t("reyes.visperaDesc"))}</p>
          </div>
          <div class="reyes-fact">
            <div class="reyes-fact-title">🥁 ${esc(t("reyes.parrandaTitle"))}</div>
            <p>${esc(t("reyes.parrandaDesc"))}</p>
          </div>
          <div class="reyes-fact">
            <div class="reyes-fact-title">🥐 ${esc(t("reyes.octavitasTitle"))}</div>
            <p>${esc(t("reyes.octavitasDesc"))}</p>
          </div>
        </div>
        <div class="reyes-tradition-actions" style="gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-link" onclick="openReyesKitModal(this)">${esc(t("reyes.openKitBtn"))}</button>
          <button type="button" class="btn btn-gold" onclick="loadCuratedItinerary('reyes-boricua-weekend'); switchView('plan', document.getElementById('dock-plan'));">👑 ${esc(t("reyes.loadPlanBtn"))}</button>
        </div>
      </div>
    </details>
  `;
}

function setSeason(season) {
  const next = ["ALL", "CHRISTMAS", "NYE", "REYES"].includes(season) ? season : "ALL";
  const changed = next !== activeSeason;
  activeSeason = next;
  activeSeasonSub = "ALL";
  if (changed) {
    trackFeature("season-" + next.toLowerCase(), "🗓️ Season Tab: " + next);
  }
  applySeasonHeroClass();
  renderSeasonSubBar();
  renderReyesTraditionBanner();
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
}

function setSeasonSub(sub) {
  activeSeasonSub = (sub !== "ALL" && activeSeasonSub === sub) ? "ALL" : sub;
  renderSeasonSubBar();
  syncFiltersToUrl();
  renderEvents();
}

function setAudienceMode(mode) {
  const next = ["ALL", "FAMILY", "TEENS"].includes(mode) ? mode : "ALL";
  activeAudience = (next !== "ALL" && activeAudience === next) ? "ALL" : next;
  renderSeasonSubBar();
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
}

function syncFiltersToUrl() {
  try {
    const p = new URLSearchParams(window.location.search);
    if (activeSeason && activeSeason !== "ALL") p.set("season", activeSeason.toLowerCase()); else p.delete("season");
    if (activeSeasonSub && activeSeasonSub !== "ALL") p.set("sub", activeSeasonSub.toLowerCase()); else p.delete("sub");
    if (activeAudience && activeAudience !== "ALL") p.set("mode", activeAudience.toLowerCase()); else p.delete("mode");
    if (activeVibe && activeVibe !== "ALL") p.set("cat", activeVibe.toLowerCase()); else p.delete("cat");
    ["fireworks", "tonight", "weekend", "free", "treats", "schoolbreak", "afterxmas", "under15", "late", "nocar", "indoor", "stroller", "bedtime", "lowcrowd"].forEach(k => {
      if (filterFlags[k]) p.set(k, "1"); else p.delete(k);
    });
    if (selectedDate) p.set("date", selectedDate); else p.delete("date");
    if (activeSort && activeSort !== "smart") p.set("sort", activeSort); else p.delete("sort");
    const q = document.getElementById("searchInput").value.trim();
    if (q) p.set("q", q); else p.delete("q");
    const qs = p.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
  } catch (e) {}
}

function syncFilterControlsUI() {
  document.querySelectorAll("[data-season]").forEach(btn => {
    const active = btn.dataset.season === activeSeason;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-audience]").forEach(btn => {
    const active = btn.dataset.audience === activeAudience;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-flag]").forEach(btn => {
    const active = !!filterFlags[btn.dataset.flag];
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-vibe]").forEach(btn => {
    const active = activeVibe !== "ALL" && btn.dataset.vibe === activeVibe;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-near-btn]").forEach(btn => {
    btn.classList.toggle("active", nearMeActive);
    btn.setAttribute("aria-pressed", String(nearMeActive));
    btn.textContent = nearMeActive && userAreaLabel ? `📍 ${userAreaLabel}` : `📍 ${t("filters.nearMe")}`;
  });
  const dateInput = document.getElementById("dateFilter");
  if (dateInput && dateInput.value !== selectedDate) dateInput.value = selectedDate;
  const clearDateBtn = document.getElementById("clearDateBtn");
  if (clearDateBtn) clearDateBtn.classList.toggle("hidden", !selectedDate);
  document.querySelectorAll("[data-date-preset]").forEach(btn => {
    const isAct = !!selectedDate && btn.dataset.datePreset === selectedDate;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-pressed", String(isAct));
  });
  const sortEl = document.getElementById("sortSelect");
  if (sortEl && sortEl.value !== activeSort) sortEl.value = activeSort;
  const pastBtn = document.getElementById("pastToggle");
  if (pastBtn) {
    pastBtn.classList.toggle("active", showPast);
    pastBtn.setAttribute("aria-pressed", String(showPast));
    pastBtn.textContent = showPast ? t("filters.includePastChecked") : t("filters.includePast");
  }
  const canceledBtn = document.getElementById("canceledToggle");
  if (canceledBtn) {
    canceledBtn.classList.toggle("active", showCanceled);
    canceledBtn.setAttribute("aria-pressed", String(showCanceled));
    canceledBtn.textContent = showCanceled ? t("filters.includeCanceledChecked") : t("filters.includeCanceled");
  }
  const zoneEl = document.getElementById("zoneFilter");
  const zone = zoneEl ? zoneEl.value : "ALL";
  const activeCount =
    Object.values(filterFlags).filter(Boolean).length +
    (activeSeason !== "ALL" ? 1 : 0) +
    (activeAudience !== "ALL" ? 1 : 0) +
    (selectedDate ? 1 : 0) +
    (nearMeActive ? 1 : 0) +
    (activeVibe !== "ALL" ? 1 : 0) +
    (zone !== "ALL" ? 1 : 0) +
    (showPast ? 1 : 0) +
    (showCanceled ? 1 : 0);
  const badge = document.getElementById("filtersCountBadge");
  const openBtn = document.getElementById("openFiltersBtn");
  if (badge) {
    badge.textContent = String(activeCount);
    badge.classList.toggle("hidden", activeCount === 0);
  }
  if (openBtn) openBtn.classList.toggle("has-active", activeCount > 0);
  const stormBtn = document.getElementById("stormFilterBtn");
  if (stormBtn) {
    stormBtn.classList.toggle("active", stormOnly);
    stormBtn.setAttribute("aria-pressed", String(stormOnly));
  }
}

function renderDatePresets() {
  const row = document.getElementById("datePresetRow");
  if (!row) return;
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const addDays = n => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  const weekdays = getLocalizedWeekdaysShort();
  const presets = [];
  const seen = new Set();
  const pushPreset = (label, isoOrDate) => {
    const iso = typeof isoOrDate === "string" ? isoOrDate : toLocalIsoDate(isoOrDate);
    if (seen.has(iso)) return;
    seen.add(iso);
    presets.push({ label, iso });
  };
  pushPreset(t("dates.today"), base);
  pushPreset(t("dates.tomorrow"), addDays(1));
  const todayIso = getOrlandoNow().isoDate || toLocalIsoDate(base);
  [
    ["2026-12-24", tDef("holidayOpen.presetXmasEve", "Christmas Eve (Dec 24)")],
    ["2026-12-25", tDef("holidayOpen.presetXmasDay", "Christmas Day (Dec 25)")],
    ["2026-12-31", t("dates.presetNye")],
    ["2027-01-01", tDef("holidayOpen.presetNewYearsDay", "New Year's Day (Jan 1)")],
    ["2027-01-05", t("dates.presetVispera")],
    ["2027-01-06", t("dates.presetReyes")]
  ].forEach(([iso, label]) => {
    if (iso >= todayIso) pushPreset(label, iso);
  });
  for (let i = 0; i <= 7; i++) {
    const d = addDays(i);
    const dow = d.getDay();
    if (dow === 5 || dow === 6 || dow === 0) pushPreset(`${weekdays[dow]} ${d.getMonth() + 1}/${d.getDate()}`, d);
    if (presets.length >= 8) break;
  }
  row.innerHTML = presets.map(p => {
    const active = selectedDate === p.iso;
    return `<button type="button" class="sheet-chip toggle-chip ${active ? 'active' : ''}" data-date-preset="${p.iso}" aria-pressed="${active}" onclick="onDateFilterChange('${p.iso}')">📅 ${esc(p.label)}</button>`;
  }).join("");
}

function selectHolidayOpenDay(isoStr) {
  let val = String(isoStr || "").trim();
  switchView("events", document.getElementById("dock-events"));
  if (!val) return;
  if (val === "TODAY") {
    val = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || toLocalIsoDate(new Date());
  }
  if (val === "REYES") {
    selectedDate = "";
    filterFlags.tonight = false;
    filterFlags.weekend = false;
    setSeason(activeSeason === "REYES" ? "ALL" : "REYES");
    return;
  }
  const turningOff = selectedDate === val;
  selectedDate = turningOff ? "" : val;
  if (selectedDate) {
    filterFlags.tonight = false;
    filterFlags.weekend = false;
    stormOnly = false;
    if (activeSeason !== "ALL") {
      activeSeason = "ALL";
      activeSeasonSub = "ALL";
      applySeasonHeroClass();
      renderSeasonSubBar();
      renderReyesTraditionBanner();
    }
    trackFeature("holiday-open-" + val, "🎁 Holiday Open Filter: " + val);
  }
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
}

function countVerifiedOpenOnIso(iso) {
  const dObj = parseLocalDate(iso);
  if (!dObj || !allEvents.length) return 0;
  return allEvents.filter(ev => !isCanceledEvent(ev) && !isPausedEvent(ev) && isHappeningOnDate(ev, dObj)).length;
}

function renderHolidayOpenBar() {
  const bar = document.getElementById("holidayOpenBar");
  if (!bar) return;
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "2026-12-21";
  if (orlIso > "2027-01-12") {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }
  const items = [];
  const explicitHolidayIsos = new Set(["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"]);
  if (!explicitHolidayIsos.has(orlIso)) {
    items.push({
      id: orlIso,
      icon: "✨",
      label: tDef("holidayOpen.chipToday", "Open Today ({date})", { date: formatShortDateLabel(orlIso) }),
      count: countVerifiedOpenOnIso(orlIso),
      active: selectedDate === orlIso,
      featured: true
    });
  }
  if (orlIso <= "2026-12-24") {
    items.push({
      id: "2026-12-24",
      icon: "🎄",
      label: tDef("holidayOpen.chipXmasEve", "Open Christmas Eve (Dec 24)"),
      count: countVerifiedOpenOnIso("2026-12-24"),
      active: selectedDate === "2026-12-24",
      featured: orlIso === "2026-12-24"
    });
  }
  if (orlIso <= "2026-12-25") {
    items.push({
      id: "2026-12-25",
      icon: "🎁",
      label: tDef("holidayOpen.chipXmasDay", "Open Christmas Day (Dec 25)"),
      count: countVerifiedOpenOnIso("2026-12-25"),
      active: selectedDate === "2026-12-25",
      featured: orlIso === "2026-12-25"
    });
  }
  if (orlIso <= "2026-12-31") {
    items.push({
      id: "2026-12-31",
      icon: "🎆",
      label: tDef("holidayOpen.chipNye", "New Year's Eve (Dec 31)"),
      count: countVerifiedOpenOnIso("2026-12-31"),
      active: selectedDate === "2026-12-31",
      featured: orlIso === "2026-12-31"
    });
  }
  if (orlIso <= "2027-01-01") {
    items.push({
      id: "2027-01-01",
      icon: "🥂",
      label: tDef("holidayOpen.chipNewYearsDay", "Open New Year's Day (Jan 1)"),
      count: countVerifiedOpenOnIso("2027-01-01"),
      active: selectedDate === "2027-01-01",
      featured: orlIso === "2027-01-01"
    });
  }
  const reyesCount = allEvents.filter(ev => !isCanceledEvent(ev) && getEventSeasons(ev).includes("reyes")).length;
  items.push({
    id: "REYES",
    icon: "👑",
    label: tDef("holidayOpen.chipReyes", "Three Kings (Thru Jan 6)"),
    count: reyesCount,
    active: activeSeason === "REYES" && !selectedDate,
    featured: orlIso === "2027-01-06"
  });

  bar.classList.remove("hidden");
  bar.innerHTML = `
    <div class="holiday-open-head">
      <span class="holiday-open-kicker">${esc(tDef("holidayOpen.kicker", "🕒 WHAT'S OPEN ON THE HOLIDAYS (CLOSED VENUES FILTERED OUT)"))}</span>
      <button type="button" class="holiday-open-coffee-link" onclick="openCoffeeModal({ triggerEl: this })">${esc(tDef("holidayOpen.coffeeLink", "☕ Café Holiday Closures →"))}</button>
    </div>
    <div class="holiday-open-scroller" role="group" aria-label="${esc(tDef("holidayOpen.barAria", "What's open on holiday dates"))}">
      ${items.map(it => `
        <button type="button" class="holiday-open-btn ${it.featured ? 'is-featured' : ''} ${it.active ? 'active' : ''}" aria-pressed="${it.active}" onclick="selectHolidayOpenDay('${it.id}')">
          <span aria-hidden="true">${it.icon}</span>
          <span>${esc(it.label)}</span>
          ${it.count ? `<span class="holiday-open-cnt">${it.count}</span>` : ""}
        </button>
      `).join("")}
    </div>
  `;
}

function getActiveLightDrivesCount() {
  if (!allLights.length) return 88;
  return allLights.filter(s => !getLightEndInfo(s).ended).length || allLights.length;
}

function renderHolidayDayCallout() {
  const el = document.getElementById("holidayDayCallout");
  if (!el) return;
  const activeLights = getActiveLightDrivesCount();
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  if (selectedDate === "2026-12-25") {
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="holiday-day-callout-text">
        🎁 <strong>${esc(tDef("holidayOpen.xmasDayCalloutTitle", "After Opening Gifts — Verified Open Dec 25:"))}</strong>
        ${esc(tDef("holidayOpen.xmasDayCalloutBody", "Closed venues (Orlando Science Center, Kennedy Space Center, Bonnet Springs, Bok Tower, Crayola, Brevard Zoo & most indie cafés) are hidden below. Bonus: {lights} Neighborhood Light Drives are FREE & lit Christmas Night!", { lights: activeLights }))}
      </div>
      <div class="holiday-day-callout-actions">
        <button type="button" class="btn btn-gold" onclick="switchView('lights', document.getElementById('dock-lights'))">${esc(tDef("holidayOpen.driveLightsBtn", "🚗 {lights} Free Light Drives →", { lights: activeLights }))}</button>
      </div>
    `;
    return;
  }
  if (selectedDate === "2026-12-24") {
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="holiday-day-callout-text">
        🎄 <strong>${esc(tDef("holidayOpen.xmasEveCalloutTitle", "Christmas Eve Heads-Up (Thu, Dec 24):"))}</strong>
        ${esc(tDef("holidayOpen.xmasEveCalloutBody", "80%+ rain/storms expected ahead of the cold front, and malls, Santa stops & indie coffee shops close early (1–5 PM). Check card badges below or cruise stay-in-car Light Drives once rain clears!"))}
      </div>
      <div class="holiday-day-callout-actions">
        <button type="button" class="btn btn-link" onclick="if(!filterFlags.indoor) toggleFilterFlag('indoor');">${esc(t("storm.btnIndoor"))}</button>
        <button type="button" class="btn btn-gold" onclick="switchView('lights', document.getElementById('dock-lights'))">${esc(tDef("holidayOpen.driveLightsBtn", "🚗 {lights} Free Light Drives →", { lights: activeLights }))}</button>
      </div>
    `;
    return;
  }
  if (selectedDate === "2026-12-31" || (!selectedDate && orlIso === "2026-12-31" && !filterFlags.fireworks && (activeSeason === "ALL" || activeSeason === "NYE"))) {
    const fwCount = allEvents.filter(ev => !isPastEvent(ev) && isFireworksEvent(ev)).length;
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="holiday-day-callout-text">
        🎆 <strong>${esc(tDef("holidayOpen.nyeCalloutTitle", "Happy New Year's Eve (Thu, Dec 31) — Clear 0% Rain Skies:"))}</strong>
        ${esc(tDef("holidayOpen.nyeCalloutBody", "67°F sunny / 47°F tonight (bring a jacket!) with {fw} Fireworks & Drone Shows across Central Florida, plus FINAL NIGHT for 41 neighborhood light displays!", { fw: fwCount }))}
      </div>
      <div class="holiday-day-callout-actions">
        <button type="button" class="btn btn-gold" onclick="activateFireworksPicks()">${esc(tDef("holidayOpen.fireworksOnlyBtn", "🎆 All {fw} Fireworks →", { fw: fwCount }))}</button>
        <button type="button" class="btn btn-link" onclick="switchView('lights', document.getElementById('dock-lights'))">${esc(tDef("holidayOpen.driveLightsBtn", "🚗 {lights} Free Light Drives →", { lights: activeLights }))}</button>
      </div>
    `;
    return;
  }
  if (selectedDate === "2027-01-01" || (!selectedDate && orlIso === "2027-01-01" && activeSeason === "ALL")) {
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="holiday-day-callout-text">
        🥂 <strong>${esc(tDef("holidayOpen.nydCalloutTitle", "Happy New Year's Day (Jan 1):"))}</strong>
        ${esc(tDef("holidayOpen.nydCalloutBody", "Start 2027 with daytime strolls, final-day Disney gingerbread displays, or {lights} neighborhood light displays still glowing tonight — plus Asian Lantern Festival reopening tomorrow & Three Kings Day (Jan 2–10)!", { lights: activeLights }))}
      </div>
      <div class="holiday-day-callout-actions">
        <button type="button" class="btn btn-gold" onclick="selectHolidayOpenDay('REYES')">${esc(tDef("holidayOpen.seeReyesBtn", "👑 Preview Three Kings →"))}</button>
        <button type="button" class="btn btn-link" onclick="switchView('lights', document.getElementById('dock-lights'))">${esc(tDef("holidayOpen.driveLightsBtn", "🚗 {lights} Free Light Drives →", { lights: activeLights }))}</button>
      </div>
    `;
    return;
  }
  if (selectedDate && selectedDate === orlIso && selectedDate !== "2026-12-31") {
    const todayOpenCount = countVerifiedOpenOnIso(orlIso);
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="holiday-day-callout-text">
        ✨ <strong>${esc(tDef("holidayOpen.todayCalloutTitle", "Happening Today ({date}):", { date: formatShortDateLabel(orlIso) }))}</strong>
        ${esc(tDef("holidayOpen.todayCalloutBody", "Showing {count} verified events open today (temporarily closed & paused venues filtered out). Plus {lights} neighborhood light displays still glowing tonight!", { count: todayOpenCount, lights: activeLights }))}
      </div>
      <div class="holiday-day-callout-actions">
        <button type="button" class="btn btn-gold" onclick="switchView('lights', document.getElementById('dock-lights'))">${esc(tDef("holidayOpen.driveLightsBtn", "🚗 {lights} Free Light Drives →", { lights: activeLights }))}</button>
      </div>
    `;
    return;
  }
  el.classList.add("hidden");
  el.innerHTML = "";
}

function onDateFilterChange(isoStr) {
  const val = String(isoStr || "").trim();
  selectedDate = (val && val === selectedDate) ? "" : val;
  if (selectedDate) {
    filterFlags.tonight = false;
    filterFlags.weekend = false;
  }
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
}

function onSortChange(sortVal) {
  activeSort = sortVal || "smart";
  if (activeSort === "distance" && !userLocation) {
    toggleNearMe();
    return;
  }
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents(true);
}

function updateFilterSheetCounts() {
  if (!allEvents.length) return;
  const base = allEvents.filter(ev => (showPast || !isPastEvent(ev)) && (showCanceled || !isCanceledEvent(ev)) && matchesSeason(ev) && matchesAudience(ev));
  const flagTests = {
    fireworks: isFireworksEvent,
    tonight: isHappeningTonight,
    weekend: isHappeningThisWeekend,
    free: e => (e.Price_Tier || "").toLowerCase() === "free",
    under15: isUnder15Event,
    treats: isFreeTreatsEvent,
    stroller: isStrollerOk,
    bedtime: isBedtimeFriendly,
    lowcrowd: isLowCrowd,
    late: isOpenLate,
    nocar: isNoCarNeeded,
    indoor: isIndoorFriendly,
    schoolbreak: isSchoolBreakEvent,
    afterxmas: isOpenAfterChristmas
  };
  Object.entries(flagTests).forEach(([k, fn]) => {
    const el = document.querySelector(`[data-count-flag="${k}"]`);
    if (el) el.textContent = String(base.filter(fn).length);
  });
  const vibeTests = {
    PARADES: isParadeEvent,
    CONCERTS: isConcertEvent,
    SANTA: isSantaEvent,
    SNOW: e => {
      const b = `${e.Title} ${e.City} ${e.Category} ${e.Audience_Vibe} ${e.Insider_Tip}`.toLowerCase();
      return b.includes("snow") || b.includes("ice!");
    },
    FRIENDS: isWithFriendsEvent,
    PICS: isPhotoSpot,
    DATE: e => `${e.Title} ${e.Category} ${e.Audience_Vibe} ${e.Insider_Tip}`.toLowerCase().includes("date night"),
    FAITH: isFaithEvent,
    SENSORY: isSensoryFriendly,
    ADVENTHEALTH: isAdventHealthEvent
  };
  Object.entries(vibeTests).forEach(([k, fn]) => {
    const el = document.querySelector(`[data-count-vibe="${k}"]`);
    if (el) el.textContent = String(base.filter(fn).length);
  });
}

function openFiltersSheet(triggerEl = null) {
  renderDatePresets();
  syncFilterControlsUI();
  updateFilterSheetCounts();
  openModal("filtersModal", triggerEl);
}

function restoreFiltersFromUrl() {
  ["fireworks", "tonight", "weekend", "free", "treats", "schoolbreak", "afterxmas", "under15", "late", "nocar", "indoor", "stroller", "bedtime", "lowcrowd"].forEach(k => {
    if (urlParams.get(k) === "1") filterFlags[k] = true;
  });
  const seasonParam = (urlParams.get("season") || "").trim().toUpperCase();
  if (["ALL", "CHRISTMAS", "NYE", "REYES"].includes(seasonParam)) {
    activeSeason = seasonParam;
  } else {
    activeSeason = "ALL";
  }
  const subParam = (urlParams.get("sub") || "").trim().toUpperCase();
  if (subParam) activeSeasonSub = subParam;
  const modeParam = (urlParams.get("mode") || "").trim().toUpperCase();
  if (["ALL", "FAMILY", "TEENS"].includes(modeParam)) activeAudience = modeParam;

  const dateParam = (urlParams.get("date") || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) selectedDate = dateParam;
  const sortParam = (urlParams.get("sort") || "").trim().toLowerCase();
  if (["smart", "distance", "free", "late"].includes(sortParam)) activeSort = sortParam;
  const cat = (urlParams.get("cat") || "").toUpperCase();
  if (cat && document.querySelector(`[data-vibe="${cat}"]`)) activeVibe = cat;
  const q = urlParams.get("q");
  if (q) document.getElementById("searchInput").value = q;
  applySeasonHeroClass();
  renderSeasonSubBar();
  renderReyesTraditionBanner();
  syncFilterControlsUI();
}

function toggleFilterFlag(flag) {
  filterFlags[flag] = !filterFlags[flag];
  if (filterFlags[flag]) {
    trackFeature("filter-" + flag, "🎛️ Filter: " + flag);
  }
  if (filterFlags[flag] && (flag === "tonight" || flag === "weekend")) {
    selectedDate = "";
    if (flag === "tonight") filterFlags.weekend = false;
    if (flag === "weekend") filterFlags.tonight = false;
  }
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
}

function isParadeEvent(ev) {
  const blob = `${ev.Title || ""} ${ev.Category || ""}`.toLowerCase();
  return blob.includes("parade");
}

function isBoatParade(ev) {
  const blob = `${ev.Title || ""} ${ev.Category || ""}`.toLowerCase();
  return blob.includes("parade") && blob.includes("boat");
}

function isFaithEvent(ev) {
  const flag = (ev.Faith_Based || "").trim().toLowerCase();
  if (flag === "no" || flag === "false") return false;
  if (flag === "yes" || flag === "true") return true;
  const blob = `${ev.Title || ""} ${ev.Category || ""} ${ev.Insider_Tip || ""}`.toLowerCase();
  return blob.includes("church") || blob.includes("nativity") || blob.includes("bethlehem") ||
         blob.includes("singing christmas trees") || blob.includes("candlelight processional") ||
         blob.includes("candlelight service") || blob.includes("christmas eve service") ||
         blob.includes("c.s. lewis") || blob.includes("st. luke's") || blob.includes("chapel") ||
         blob.includes("sanctuary") || blob.includes("manger") || blob.includes("gospel") ||
         blob.includes("biblical") || blob.includes("first baptist") || blob.includes("northland") ||
         blob.includes("worship") || blob.includes("cathedral") || blob.includes("messiah");
}

function isSensoryFriendly(ev) {
  const blob = `${ev.Title} ${ev.Category} ${ev.Insider_Tip}`.toLowerCase();
  return blob.includes("sensory") || blob.includes("low-sensory") || blob.includes("autism") || blob.includes("quiet");
}

function isFreeTreatsEvent(ev) {
  const blob = `${ev.Title || ""} ${ev.Admission_Cost || ""} ${ev.Insider_Tip || ""} ${ev.Category || ""}`.toLowerCase();
  const mentionsTreat = blob.includes("hot cocoa") || blob.includes("hot chocolate") || blob.includes("cookies") ||
                        blob.includes("pancake") || blob.includes("free food") || blob.includes("free breakfast") ||
                        blob.includes("free treats") || blob.includes("cocoa & cookies") || blob.includes("cocoa and cookies") ||
                        blob.includes("free snack") || blob.includes("free hotdog");
  if (!mentionsTreat) return false;
  const isFree = (ev.Price_Tier || "").toLowerCase() === "free" || (ev.Admission_Cost || "").toLowerCase().includes("$0") || (ev.Admission_Cost || "").toLowerCase().includes("free");
  return isFree || blob.includes("free cocoa") || blob.includes("free hot cocoa") || blob.includes("free cookies") || blob.includes("free kids' pancakes") || blob.includes("free food") || blob.includes("free breakfast") || blob.includes("free hotdog");
}

function isSchoolBreakEvent(ev) {
  const start = parseLocalDate(ev.Start_Date);
  const end = parseLocalDate(ev.End_Date || ev.Start_Date, true);
  if (!start || !end) return false;
  const breakStart = new Date(2026, 11, 19, 0, 0, 0); // Sat Dec 19, 2026
  const breakEnd = new Date(2027, 0, 5, 23, 59, 59);   // Tue Jan 5, 2027
  return start <= breakEnd && end >= breakStart;
}

function isOpenAfterChristmas(ev) {
  const end = parseLocalDate(ev.End_Date || ev.Start_Date, true);
  if (!end) return false;
  const dec26 = new Date(2026, 11, 26, 0, 0, 0);
  return end >= dec26;
}

function isUnder15Event(ev) {
  const tier = (ev.Price_Tier || "").toLowerCase();
  const cost = (ev.Admission_Cost || "").toLowerCase();
  if (tier === "free" || cost.includes("$0") || cost.includes("free")) return true;
  if (cost.includes("carload") || cost.includes("per car") || cost.includes("vehicle")) return false;
  const matches = [...cost.matchAll(/\$(\d+(?:\.\d+)?)/g)].map(m => parseFloat(m[1]));
  if (matches.length) return Math.min(...matches) <= 15;
  return false;
}

function isNoCarNeeded(ev) {
  const flag = (ev.No_Car_Needed || "").trim().toLowerCase();
  if (flag === "yes" || flag === "true") return true;
  if (flag === "no" || flag === "false") return false;
  const blob = `${ev.Title} ${ev.Parking_Details} ${ev.Insider_Tip}`.toLowerCase();
  return blob.includes("sunrail") || blob.includes("lymmo") || blob.includes("walkable");
}

function getCrowdBadge(ev) {
  const c = (ev.Crowd_Level || "").trim().toLowerCase();
  if (!c) return null;
  if (c.startsWith("low")) return { text: t("card.crowdLow"), cls: "pill-crowd-low" };
  if (c.startsWith("high")) return { text: t("card.crowdHigh"), cls: "pill-crowd-high" };
  return null;
}

function isWithFriendsEvent(ev) {
  if (isAdultsOnlyEvent(ev) || isKidOnlyEvent(ev)) return false;
  const vibe = (ev.Audience_Vibe || "").toLowerCase();
  const tags = (ev.Cultural_Tags || "").toLowerCase();
  const blob = `${ev.Title} ${ev.Category} ${ev.Audience_Vibe} ${ev.Insider_Tip} ${tags}`.toLowerCase();
  if (vibe.includes("teen") || tags.includes("teen midnight") || tags.includes("street party") || tags.includes("live dj") || tags.includes("aguinaldo")) {
    return true;
  }
  const teenVibe = blob.includes("teen") || blob.includes("skating") || blob.includes("snow slide") ||
                   blob.includes("street party") || blob.includes("krampus") || blob.includes("night market") ||
                   blob.includes("after dark") || blob.includes("5k") || blob.includes("violectric") ||
                   blob.includes("snowfall") || blob.includes("dazzling") || blob.includes("ice!") ||
                   blob.includes("jingle jam") || blob.includes("trans-siberian") || blob.includes("block party") ||
                   blob.includes("fireworks") || blob.includes("mirror ball") || blob.includes("lantern") ||
                   blob.includes("theme park") || blob.includes("gaming") || blob.includes("anime") ||
                   blob.includes("aguinaldo") || blob.includes("parranda");
  if (teenVibe) return true;
  return (ev.With_Friends || "").toLowerCase() === "yes" && isOpenLate(ev);
}

function parseTimeMinutes(str) {
  const m = String(str || "").trim().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10), min = parseInt(m[2] || "0", 10);
  const ap = (m[3] || "").toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h * 60 + min;
}

function isOpenLate(ev) {
  const closeM = parseTimeMinutes(ev.Close_Time);
  if (closeM !== null) {
    return closeM >= 21 * 60 || closeM <= 180; // 9:00 PM or later (including midnight–3 AM)
  }
  const bt = (ev.Best_Time || "").toLowerCase();
  return /\b(9:30|10:00|10:30|11:00|11:30|12:00)\s*pm\b|midnight|late\s*night/.test(bt);
}

function getLiveTimeBadge(ev) {
  if (isPastEvent(ev)) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const start = parseLocalDate(ev.Start_Date);
  const endDay = parseLocalDate(ev.End_Date || ev.Start_Date);
  const duration = getEventDurationDays(ev);
  const weekdays = getLocalizedWeekdaysShort();

  // 1. Upcoming events starting within the next 1–3 days get an accurate countdown pill
  if (start && start > todayStart) {
    const daysUntil = Math.round((start - todayStart) / (1000 * 60 * 60 * 24));
    if (daysUntil === 1) return { text: t("card.liveTomorrow"), cls: "pill-soon" };
    if (daysUntil >= 2 && daysUntil <= 3) {
      const dayName = weekdays[start.getDay()];
      return { text: `🗓️ ${t("dates.thisDay", { day: dayName })}`, cls: "pill-soon" };
    }
    return null;
  }

  // 2. Active events currently open right now get real-time Open / Closing Soon status
  if (isHappeningTonight(ev)) {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const openM = parseTimeMinutes(ev.Open_Time);
    const closeM = parseTimeMinutes(ev.Close_Time);
    if (openM !== null && closeM !== null && nowMins >= openM && nowMins < closeM) {
      if (closeM - nowMins <= 60) return { text: t("card.liveClosesIn", { mins: closeM - nowMins }), cls: "pill-closing-soon" };
      return { text: t("card.liveOpenNow"), cls: "pill-open-now" };
    }
  }

  // 3. Multi-week seasonal runs (5+ days) that have already started and are in their final 3 days
  if (duration >= 5 && endDay && endDay >= todayStart) {
    const daysLeft = Math.round((endDay - todayStart) / (1000 * 60 * 60 * 24));
    if (daysLeft === 0) return { text: t("card.liveFinalNight"), cls: "pill-last-wknd" };
    if (daysLeft >= 1 && daysLeft <= 3) {
      const endWeekday = weekdays[endDay.getDay()];
      return { text: t("card.liveEndsDay", { day: endWeekday, days: daysLeft }), cls: "pill-last-wknd" };
    }
  }

  return null;
}

function isBedtimeFriendly(ev) {
  const closeM = parseTimeMinutes(ev.Close_Time);
  // 10:00 AM (600) through 8:30 PM (1230); excludes midnight–3 AM (0–180)
  return closeM !== null && closeM >= 600 && closeM <= 20 * 60 + 30;
}

function tDef(key, fallback, vars) {
  const out = typeof t === "function" ? t(key, vars) : key;
  if (!out || out === key) {
    let s = String(fallback || "");
    if (vars && typeof vars === "object") {
      Object.entries(vars).forEach(([k, v]) => {
        s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
      });
    }
    return s;
  }
  return out;
}

// Verified Holiday Operating & Closure Rules (Dec 24, Dec 25, Dec 31 & Jan 1)
const EVENT_HOLIDAY_RULES = {
  // Confirmed CLOSED on Christmas Day (and/or Christmas Eve / NYE / Jan 1)
  "EVT-015": { closed: ["2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedXmasDay", fb: "🚫 Closed Christmas Day" } },
  "EVT-020": { closed: ["2026-12-24", "2026-12-25"] },
  "EVT-022": { closed: ["2026-12-24", "2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedDec2425", fb: "🚫 Closed Dec 24 & Christmas Day" } },
  "EVT-050": { closed: ["2026-12-24", "2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.noShowsDec2425", fb: "🚫 No Shows Dec 24–25" } },
  "EVT-081": { closed: ["2026-12-25"], early24: { key: "holidayBadge.matineeOnly24", fb: "⏰ 2 PM Matinee Only Dec 24" }, badgeXmas: { cls: "is-closed", key: "holidayBadge.closedXmasDay", fb: "🚫 No Show Christmas Day" } },
  "EVT-100": { closed: ["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedDec2425", fb: "🚫 Closed Dec 24 & Christmas Day" }, badgeNye: { cls: "is-closed", key: "holidayBadge.closedDec31Jan1", fb: "🚫 Closed Dec 31 & Jan 1" } },
  "EVT-139": { closed: ["2026-12-25"], early24: { key: "holidayBadge.gateCutoff24", fb: "⏰ Open Dec 24 (Gate Closes 8 PM)" }, badgeXmas: { cls: "is-closed", key: "holidayBadge.closedXmasDay", fb: "🚫 Closed Christmas Day" } },
  "EVT-153": { closed: ["2026-12-24", "2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedDec2425", fb: "🚫 Library Closed Dec 24–25" } },
  "EVT-155": { closed: ["2026-12-24", "2026-12-25", "2027-01-01"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedDec2425", fb: "🚫 Closed Dec 24–25" }, badgeNye: { cls: "is-closed", key: "holidayBadge.closedJan1", fb: "🚫 Closed New Year's Day" } },
  "EVT-189": { closed: ["2026-12-24", "2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.lighthouseXmas", fb: "🚫 Closes 3 PM Dec 24 • Closed Dec 25" } },
  "EVT-190": { closed: ["2026-12-24", "2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedXmasDay", fb: "🚫 Closed Christmas Day" } },
  "EVT-200": { closed: ["2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedXmasDay", fb: "🚫 Closed Christmas Day" } },
  "EVT-201": { closed: ["2026-12-24", "2026-12-25", "2026-12-31"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedDec2425", fb: "🚫 Closed Dec 24 & Christmas Day" }, badgeNye: { cls: "is-early", key: "holidayBadge.brevardNye", fb: "⏰ No Evening Lights Dec 31 (Noon Year's Daytime)" } },
  "EVT-203": { closed: ["2026-12-24", "2026-12-25"], badgeXmas: { cls: "is-closed", key: "holidayBadge.closedDec2425", fb: "🚫 Closed Dec 24 & Christmas Day" } },
  "EVT-204": { closed: ["2026-12-25"], early24: { key: "holidayBadge.crayola24", fb: "⏰ Closes Early Dec 24" }, badgeXmas: { cls: "is-closed", key: "holidayBadge.closedXmasDay", fb: "🚫 Closed Christmas Day" } },

  // Christmas Eve Early Close / Final Santa Day Alerts
  "EVT-049": { early24: { key: "holidayBadge.finalShow24", fb: "⏰ Final Matinee Dec 24" } },
  "EVT-106": { early24: { key: "holidayBadge.santaEarly24", fb: "⏰ Final Santa Day — Closes Early Dec 24 (~5 PM)" } },
  "EVT-108": { early24: { key: "holidayBadge.santaFinal24", fb: "⏰ Final Santa Day Dec 24" } },
  "EVT-109": { early24: { key: "holidayBadge.mallEarly24", fb: "⏰ Mall Closes Early Dec 24 (~5–6 PM)" } },
  "EVT-110": { early24: { key: "holidayBadge.mallEarly24", fb: "⏰ Mall Closes Early Dec 24 (~5–6 PM)" } },
  "EVT-111": { early24: { key: "holidayBadge.mallEarly24", fb: "⏰ Mall Closes Early Dec 24 (~5–6 PM)" } },
  "EVT-112": { early24: { key: "holidayBadge.santaEarly24", fb: "⏰ Final Santa Day — Closes Early Dec 24" } },

  // Select-night venues where Dec 25 ticket availability should be checked first
  "EVT-248": { unconfirmed25: true, badgeXmas: { cls: "is-warn", key: "holidayBadge.checkCalendar25", fb: "⚠️ Check Dec 25 Ticket Calendar Before Driving" } },
  "EVT-251": { unconfirmed25: true, badgeXmas: { cls: "is-warn", key: "holidayBadge.checkCalendar25", fb: "⚠️ Check Dec 25 Ticket Calendar Before Driving" } },

  // Verified OPEN on Christmas Day (Dec 25)
  "EVT-001": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasFree", fb: "✅ Open Christmas Day (Free Walk)" } },
  "EVT-003": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openCelebration25", fb: "✅ Open Christmas Night (Free Snow • No Santa)" } },
  "EVT-009": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openLeu25", fb: "✅ Evening Lights Open Dec 25 (Timed Ticket)" } },
  "EVT-010": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openIce25", fb: "✅ Open Christmas Day (Indoor • Timed Ticket)" } },
  "EVT-012": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openDrive25", fb: "✅ Drive-Thru Open Christmas Night (6–10 PM)" } },
  "EVT-014": { open25: true, priority25: 2 },
  "EVT-018": { open25: true, priority25: 2, openBadge: { key: "holidayBadge.openStAug25", fb: "✅ Lights On Dec 25 (No Free Shuttle Dec 25)" } },
  "EVT-023": { open25: true, priority25: 2 },
  "EVT-024": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Lights On Christmas Night" } },
  "EVT-033": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openWekiva25", fb: "✅ Open Christmas Day (Special Hours 12–5 PM)" } },
  "EVT-040": { open25: true, priority25: 2 },
  "EVT-041": { open25: true, priority25: 2 },
  "EVT-042": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openIcon25", fb: "✅ Open Christmas Day at ICON Park" } },
  "EVT-051": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Lights On Christmas Night" } },
  "EVT-056": { open25: true, priority25: 3 },
  "EVT-065": { open25: true, priority25: 2 },
  "EVT-066": { open25: true, priority25: 2 },
  "EVT-067": { open25: true, priority25: 2 },
  "EVT-096": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Lights On Christmas Night" } },
  "EVT-103": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openResort25", fb: "✅ Resort Lobbies Open Christmas Day (Free)" } },
  "EVT-104": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openResort25", fb: "✅ Resort Lobbies Open Christmas Day (Free)" } },
  "EVT-105": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Lights On Christmas Night" } },
  "EVT-116": { open25: true, priority25: 2 },
  "EVT-141": { open25: true, priority25: 3 },
  "EVT-142": { open25: true, priority25: 2 },
  "EVT-161": { open25: true, priority25: 2, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Drive-In Lights On Christmas Night" } },
  "EVT-162": { open25: true, priority25: 2 },
  "EVT-172": { open25: true, priority25: 2 },
  "EVT-180": { open25: true, priority25: 2 },
  "EVT-188": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openCircus25", fb: "✅ 4:00 PM Christmas Day Show" } },
  "EVT-205": { open25: true, priority25: 2 },
  "EVT-206": { open25: true, priority25: 2, openBadge: { key: "holidayBadge.openHistory25", fb: "✅ Exterior Projection Runs Dec 25 (Museum Closed)" } },
  "EVT-210": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Park Lights On Christmas Night" } },
  "EVT-230": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openEola25", fb: "✅ Open Christmas Night (Tree Show 5:45–9:45 PM)" } },
  "EVT-244": { open25: true, priority25: 2 },
  "EVT-246": { open25: true, priority25: 2, openBadge: { key: "holidayBadge.openDrive25", fb: "✅ Drive-Thru Open Christmas Night" } },
  "EVT-250": { open25: true, priority25: 1, openBadge: { key: "holidayBadge.openXmasNight", fb: "✅ Park Lights On Christmas Day & Night" } }
};

function isEventClosedOnHolidayIso(ev, iso) {
  if (!ev || !iso) return false;
  const r = EVENT_HOLIDAY_RULES[ev.ID];
  if (!r) return false;
  if (Array.isArray(r.closed) && r.closed.includes(iso)) return true;
  if (iso === "2026-12-25" && r.unconfirmed25) return true;
  return false;
}

function getEventHolidayBadgesHtml(ev) {
  if (!ev || isCanceledEvent(ev) || isPausedEvent(ev)) return "";
  const r = EVENT_HOLIDAY_RULES[ev.ID];
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "2026-12-21";
  const badges = [];
  const viewIso = selectedDate || "";

  const inXmasWindow = (orlIso >= "2026-12-20" && orlIso <= "2026-12-25") || viewIso === "2026-12-24" || viewIso === "2026-12-25";
  const inNyeWindow = (orlIso >= "2026-12-27" && orlIso <= "2027-01-01") || viewIso === "2026-12-31" || viewIso === "2027-01-01";

  if (r && inXmasWindow) {
    if ((orlIso <= "2026-12-24" || viewIso === "2026-12-24") && r.early24) {
      badges.push(`<span class="event-holiday-badge is-early">${esc(tDef(r.early24.key, r.early24.fb))}</span>`);
    }
    if (r.badgeXmas && viewIso !== "2026-12-25") {
      badges.push(`<span class="event-holiday-badge ${r.badgeXmas.cls}">${esc(tDef(r.badgeXmas.key, r.badgeXmas.fb))}</span>`);
    } else if (r.open25 && (viewIso === "2026-12-25" || orlIso === "2026-12-24" || orlIso === "2026-12-25" || r.openBadge)) {
      const ob = r.openBadge || { key: "holidayBadge.openXmasDay", fb: "✅ Open Christmas Day" };
      badges.push(`<span class="event-holiday-badge is-open">${esc(tDef(ob.key, ob.fb))}</span>`);
    }
  }
  if (r && inNyeWindow && r.badgeNye) {
    badges.push(`<span class="event-holiday-badge ${r.badgeNye.cls}">${esc(tDef(r.badgeNye.key, r.badgeNye.fb))}</span>`);
  }
  if (!badges.length && viewIso === "2027-01-01") {
    badges.push(`<span class="event-holiday-badge is-open">${esc(tDef("holidayBadge.openNewYearsDay", "✅ Open New Year's Day"))}</span>`);
  }
  return badges.length ? `<div class="event-holiday-row">${badges.join("")}</div>` : "";
}

function matchesOpenDays(openDaysStr, dayOfWeek) {
  const lower = String(openDaysStr || "").toLowerCase().trim();
  if (!lower || lower.includes("daily") || lower.includes("select")) return true;
  const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const allowed = new Set();
  const rangeRe = /\b(sun|mon|tue|wed|thu|fri|sat)\s*[-–—]\s*(sun|mon|tue|wed|thu|fri|sat)\b/g;
  let m;
  while ((m = rangeRe.exec(lower)) !== null) {
    const s = days.indexOf(m[1]);
    const e = days.indexOf(m[2]);
    if (s >= 0 && e >= 0) {
      let cur = s;
      for (let step = 0; step < 7; step++) {
        allowed.add(cur);
        if (cur === e) break;
        cur = (cur + 1) % 7;
      }
    }
  }
  days.forEach((d, idx) => {
    if (new RegExp(`\\b${d}\\b`).test(lower)) allowed.add(idx);
  });
  if (!allowed.size) return true;
  return allowed.has(dayOfWeek);
}

function isHappeningOnDate(ev, dateObj) {
  if (!dateObj || isCanceledEvent(ev)) return false;
  const iso = toLocalIsoDate(dateObj);
  if (isEventClosedOnHolidayIso(ev, iso)) return false;
  const dayStart = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 0, 0, 0);
  const dayEnd = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 23, 59, 59);
  const start = parseLocalDate(ev.Start_Date);
  const end = parseLocalDate(ev.End_Date, true);
  if (!start || !end || start > dayEnd || end < dayStart) return false;
  if (ev.Open_Days && ev.Open_Days.trim() && !matchesOpenDays(ev.Open_Days, dateObj.getDay())) return false;
  return true;
}

function getUpcomingWeekendDates() {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = base.getDay(); // 0=Sun, 5=Fri, 6=Sat
  const add = n => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  if (dow === 0) return [base];
  if (dow === 6) return [base, add(1)];
  const daysToFri = (5 - dow + 7) % 7;
  return [add(daysToFri), add(daysToFri + 1), add(daysToFri + 2)];
}

function isHappeningThisWeekend(ev) {
  return getUpcomingWeekendDates().some(d => isHappeningOnDate(ev, d));
}

function isHappeningTonight(ev) {
  const now = new Date();
  if (!isHappeningOnDate(ev, now)) return false;
  const closeM = parseTimeMinutes(ev.Close_Time);
  if (closeM !== null && (now.getHours() * 60 + now.getMinutes()) > closeM) return false;
  return true;
}


// --- Central Florida Coordinates Dictionary for Near Me & Interactive Map ---
const CFL_COORDS = {
  "lake buena vista": [28.3702, -81.5190],
  "disney": [28.3702, -81.5190],
  "celebration": [28.3183, -81.5416],
  "downtown orlando": [28.5437, -81.3736],
  "orlando": [28.5383, -81.3792],
  "winter park": [28.5978, -81.3510],
  "winter garden": [28.5653, -81.5862],
  "ocoee": [28.5692, -81.5439],
  "apopka": [28.6761, -81.5117],
  "mount dora": [28.8025, -81.6445],
  "deland": [29.0283, -81.3031],
  "sanford": [28.8128, -81.2695],
  "kissimmee": [28.2920, -81.4076],
  "lake nona": [28.3752, -81.2784],
  "altamonte springs": [28.6611, -81.3656],
  "longwood": [28.7031, -81.3384],
  "lake mary": [28.7589, -81.3178],
  "oviedo": [28.6700, -81.2081],
  "winter springs": [28.6989, -81.3081],
  "casselberry": [28.6778, -81.3278],
  "maitland": [28.6278, -81.3631],
  "windermere": [28.4958, -81.5348],
  "minneola": [28.5744, -81.7462],
  "clermont": [28.5556, -81.7729],
  "eustis": [28.8528, -81.6854],
  "tavares": [28.8042, -81.7256],
  "leesburg": [28.8108, -81.8779],
  "st. cloud": [28.2489, -81.2812],
  "chuluota": [28.6414, -81.1248],
  "debary": [28.8878, -81.3267],
  "deltona": [28.9005, -81.2637],
  "orange city": [28.9489, -81.2987],
  "lake helen": [28.9839, -81.2334],
  "ormond beach": [29.2858, -81.0559],
  "holly hill": [29.2436, -81.0378],
  "daytona beach shores": [29.1694, -80.9853],
  "south daytona": [29.1669, -81.0045],
  "daytona beach": [29.1856, -81.0705],
  "port orange": [29.1383, -81.0056],
  "ponce inlet": [29.0964, -80.9370],
  "new smyrna beach": [29.0258, -80.9270],
  "edgewater": [28.9889, -80.9023],
  "palm coast": [29.5844, -81.2079],
  "flagler beach": [29.4750, -81.1270],
  "bunnell": [29.4658, -81.2581],
  "st. augustine beach": [29.8505, -81.2651],
  "st. augustine": [29.8947, -81.3124],
  "merritt island": [28.3592, -80.6889],
  "cocoa village": [28.3547, -80.7247],
  "cocoa beach": [28.3200, -80.6076],
  "melbourne": [28.0836, -80.6081],
  "tampa": [28.0373, -82.4195],
  "lakeland": [28.0395, -81.9498],
  "winter haven": [27.9889, -81.6913],
  "lake wales": [27.9348, -81.5776],
  "davenport": [28.1614, -81.6017],
  "haines city": [28.1142, -81.6179],
  "bartow": [27.8964, -81.8431],
  "fort meade": [27.7522, -81.7979],
  "sebring": [27.4956, -81.4409],
  "avon park": [27.5958, -81.5061],
  "lake placid": [27.2953, -81.3628],
  "ocala": [29.1872, -82.1401],
  "avalon park": [28.5117, -81.1536],
  "dr. phillips": [28.4508, -81.4914],
  "horizon west": [28.4645, -81.6225],
  "baldwin park": [28.5678, -81.3282],
  "milk district": [28.5458, -81.3514],
  "audubon park": [28.5675, -81.3472],
  "i-drive": [28.4437, -81.4686]
};

const DEFAULT_COORDS = [28.5383, -81.3792];
const COORD_KEYS_LONGEST_FIRST = Object.keys(CFL_COORDS).sort((a, b) => b.length - a.length);

// Most specific place name wins ("downtown orlando" over "orlando", "winter park" over "park").
function matchCoords(text) {
  const t = String(text || "").toLowerCase();
  if (!t) return null;
  const key = COORD_KEYS_LONGEST_FIRST.find(k => t.includes(k));
  return key ? CFL_COORDS[key] : null;
}

function getCoordsForText(text) {
  return matchCoords(text) || DEFAULT_COORDS;
}

// City first: titles like "Holiday Pops at Daytona Beach" (Orlando Phil) or
// "A Christmas Celebration" (Longwood) must not pull the pin to the wrong town.
function getEventCoords(ev) {
  if (Number.isFinite(ev.Lat) && Number.isFinite(ev.Lng)) return [ev.Lat, ev.Lng];
  return matchCoords(ev.City) || matchCoords(ev.Title) || DEFAULT_COORDS;
}

function hasExactLightCoords(s) {
  if (!s) return false;
  const lat = Number(s.Lat);
  const lng = Number(s.Lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
}

function getLightCoords(s) {
  if (hasExactLightCoords(s)) return [Number(s.Lat), Number(s.Lng)];
  return matchCoords(s.Neighborhood_City) || matchCoords(s.Street_Address) || matchCoords(s.Cluster_Name) || DEFAULT_COORDS;
}

function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Smart Cocoa & Treat Pairings (uses sheet Treat_Spot if present, else curated local spot)
function getTreatSpot(ev) {
  if (ev.Treat_Spot && ev.Treat_Spot.trim()) return ev.Treat_Spot.trim();
  const blob = `${ev.Title} ${ev.City}`.toLowerCase();
  if (blob.includes("disney springs")) return "Gideon's Bakehouse or Joffrey's Holiday Cocoa";
  if (blob.includes("celebration")) return "Kilwins Ice Cream & Fudge or Le Macaron";
  if (blob.includes("winter park")) return "Foxtail Coffee, Kilwins, or Barnie's on Park Ave";
  if (blob.includes("winter garden")) return "Axum Coffee, Plant St. Market, or Kelly's Ice Cream";
  if (blob.includes("mount dora")) return "Serendipity Cafe or Village Coffee Pot";
  if (blob.includes("deland")) return "Trilogy Coffee Roasting Co. or Pat & Toni's Sweet Things";
  if (blob.includes("apopka")) return "Propagate Social House or Foxtail Coffee";
  if (blob.includes("lake nona")) return "Foxtail Coffee or Boxi Park Cocoa Stand";
  if (blob.includes("sanford")) return "Palate Coffee Brewery or Wondermade Marshmallows";
  if (blob.includes("downtown orlando") || blob.includes("lake eola") || blob.includes("dr. phillips")) return "Parlor Doughnuts or Foxtail Coffee (Downtown)";
  if (blob.includes("clermont") || blob.includes("minneola")) return "Foxtail Coffee or Ritter's Frozen Custard";
  if (blob.includes("kissimmee")) return "Abracadabra Ice Cream Factory or Resort Cocoa Bar";
  if (blob.includes("debary") || blob.includes("deltona") || blob.includes("orange city") || blob.includes("lake helen")) return "Pat & Toni's Sweet Things (DeLand) or Jeremiah's Italian Ice (Orange City)";
  if (blob.includes("ormond beach")) return "Copperline Coffee & Cafe or Sorrelli's Italian Ice (Granada Blvd)";
  if (blob.includes("daytona") || blob.includes("holly hill") || blob.includes("port orange") || blob.includes("ponce inlet")) return "Angell & Phelps Chocolate Factory or Sweet Marlays' Coffee (Beach St)";
  if (blob.includes("new smyrna") || blob.includes("edgewater")) return "Island Roasters Coffee Co. or Treats on the Beach (Flagler Ave)";
  if (blob.includes("palm coast") || blob.includes("flagler") || blob.includes("bunnell")) return "European Village Cafes (Palm Coast) or Swillerbees Craft Donuts (Flagler Beach)";
  if (blob.includes("st. augustine beach")) return "Kookaburra Beachside or Cold Cow Ice Cream (A1A Beach Blvd)";
  if (blob.includes("st. augustine")) return "Claude's Chocolate, Kilwins St. George St, or The Kookaburra";
  if (blob.includes("cocoa beach") || blob.includes("cocoa village") || blob.includes("merritt island")) return "Ossorio Bakery & Cafe (Cocoa Village) or The Fat Donkey (Cocoa Beach)";
  if (blob.includes("melbourne")) return "Jacqueline's Bakery & Cafe or Apocalypse Coffee Roasters (Melbourne)";
  if (blob.includes("lakeland") || blob.includes("winter haven") || blob.includes("lake wales")) return "Black & Brew Coffee House (Lakeland) or Richard's Fine Coffees (Winter Haven)";
  if (blob.includes("sebring") || blob.includes("avon park") || blob.includes("lake placid")) return "Sebring Soda & Ice Cream Works (Circle Park)";
  if (blob.includes("ocala")) return "Symmetry Coffee Company or Downtown Ocala Ice Cream";
  if (blob.includes("st. cloud")) return "Cupcake Cottage or Sip & Dip Donuts (St. Cloud)";
  return t("card.treatFallback");
}

// --- Real-Time Live + Evening Weather (Open-Meteo, keyless) ---
let tonightRainChance = 0;
let isRainingNow = false;
let weatherLoadFailed = false;

const RAIN_WMO_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
const STORM_ADVISORY_EXPIRES_MS = Date.parse("2027-01-06T23:59:59-05:00");
window._dailyForecast = window._dailyForecast || {};

function wmoIcon(code, rainPct = 0) {
  if (rainPct >= 45 || (RAIN_WMO_CODES.has(code) && rainPct >= 25)) return "🌧️";
  if (rainPct >= 20 || RAIN_WMO_CODES.has(code) || code === 3) return "⛅";
  return "☀️";
}

const XMAS_WEEK_FALLBACK_FORECAST = [
  { iso: "2027-01-01", dayFb: "Fri 1/1", high: 67, low: 42, rainPct: 0, icon: "🥂", cls: "", noteKey: "storm.dayNoteSat", noteFb: "Sunny & crisp • 42°F eve" },
  { iso: "2027-01-02", dayFb: "Sat 1/2", high: 66, low: 46, rainPct: 0, icon: "☀️", cls: "", noteKey: "storm.dayNoteMon", noteFb: "Sunny • Lantern Fest!" },
  { iso: "2027-01-03", dayFb: "Sun 1/3", high: 71, low: 56, rainPct: 0, icon: "☀️", cls: "", noteKey: "storm.dayNoteMon", noteFb: "Sunny & warmer!" },
  { iso: "2027-01-04", dayFb: "Mon 1/4", high: 71, low: 58, rainPct: 0, icon: "⛅", cls: "", noteKey: "storm.dayNoteMon", noteFb: "Mild & dry" },
  { iso: "2027-01-05", dayFb: "Tue 1/5", high: 74, low: 59, rainPct: 20, icon: "⛅", cls: "", noteKey: "storm.dayNoteMon", noteFb: "Warm • slight eve shower" },
  { iso: "2027-01-06", dayFb: "Wed 1/6", high: 74, low: 59, rainPct: 40, icon: "⛅", cls: "", noteKey: "storm.dayNoteTue", noteFb: "Three Kings Day" }
];

function renderStormForecastStrip() {
  const strip = document.getElementById("stormForecastStrip");
  if (!strip) return;
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "2027-01-01";
  const dMap = window._dailyForecast || {};
  const visibleDays = XMAS_WEEK_FALLBACK_FORECAST.filter(d => d.iso >= orlIso).slice(0, 5);
  if (!visibleDays.length) {
    strip.innerHTML = "";
    return;
  }
  strip.innerHTML = visibleDays.map(d => {
    const live = dMap[d.iso];
    const high = live ? live.high : d.high;
    const low = live ? live.low : d.low;
    const rainPct = live ? (live.outingRainPct ?? live.rainPct) : d.rainPct;
    const icon = d.iso === "2027-01-01" && rainPct < 30 ? "🥂" : d.iso === "2027-01-06" && rainPct < 45 ? "👑" : (live ? wmoIcon(live.code, rainPct) : d.icon);
    const lbl = d.iso === "2026-12-24"
      ? tDef("storm.lblXmasEve", "Thu • Xmas Eve")
      : d.iso === "2026-12-25"
      ? tDef("storm.lblXmasDay", "Fri • Xmas Day")
      : formatShortDateLabel(d.iso);
    return `
      <div class="storm-day-card ${d.cls}">
        <div class="storm-day-lbl"><span>${esc(lbl)}</span><span aria-hidden="true">${icon}</span></div>
        <div class="storm-day-temps">${high}° / ${low}°F</div>
        <div class="storm-day-note-mini"><span class="storm-day-rain">💧 ${rainPct}%</span> · ${esc(tDef(d.noteKey, d.noteFb))}</div>
      </div>
    `;
  }).join("");
}

function syncWeatherBanners() {
  const stormEl = document.getElementById("stormDisclaimerBanner");
  const planBEl = document.getElementById("rainPlanBBanner");
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  const advisoryActive = orlIso ? (orlIso <= "2027-01-06") : (Date.now() <= STORM_ADVISORY_EXPIRES_MS);
  if (stormEl) {
    stormEl.classList.toggle("hidden", !advisoryActive);
    if (advisoryActive) renderStormForecastStrip();
  }
  if (planBEl) {
    const showPlanB = !advisoryActive && (isRainingNow || tonightRainChance >= 55);
    planBEl.classList.toggle("hidden", !showPlanB);
    const titleEl = document.getElementById("rainPlanBTitle");
    if (showPlanB && titleEl) {
      titleEl.textContent = isRainingNow
        ? t("storm.planBTitleNow")
        : t("storm.planBTitlePct", { pct: tonightRainChance });
    }
  }
}

function updateWeatherPill() {
  const pill = document.getElementById("weatherPill");
  if (!pill) return;
  if (weatherLoadFailed) {
    pill.textContent = t("hero.weatherFallback");
    syncWeatherBanners();
    return;
  }
  const snap = window._weatherSnapshot;
  if (!snap) {
    pill.textContent = t("hero.weatherLoading");
    syncWeatherBanners();
    return;
  }
  if (isRainingNow) {
    pill.textContent = t("hero.weatherRaining", { temp: snap.temp });
  } else {
    const icon = tonightRainChance >= 40 ? "☔" : snap.temp <= 58 ? "🧥" : "🌡️";
    pill.textContent = t("hero.weatherForecast", { icon, temp: snap.temp, rain: tonightRainChance });
  }
  syncWeatherBanners();
}

async function loadEveningWeather(lat = 28.5383, lon = -81.3792, label = "Orlando") {
  syncWeatherBanners();
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,rain,showers,weather_code&hourly=temperature_2m,precipitation_probability&daily=sunset,temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=7`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("Weather fetch failed");
    const data = await res.json();

    const sunsetIso = data.daily && data.daily.sunset && data.daily.sunset[0];
    const sm = String(sunsetIso || "").match(/T(\d{2}):(\d{2})/);
    if (sm && !themeChosenManually) applyTheme(isDaylightNow(+sm[1] + +sm[2] / 60));

    // Store 7-day forecast map for Holiday Week Planner & Storm Strip
    const dMap = {};
    const hProbs = (data.hourly && data.hourly.precipitation_probability) || [];
    if (data.daily && Array.isArray(data.daily.time)) {
      data.daily.time.forEach((iso, i) => {
        const high = Math.round((data.daily.temperature_2m_max || [])[i] ?? 72);
        const low = Math.round((data.daily.temperature_2m_min || [])[i] ?? 54);
        const rainPct = Math.round((data.daily.precipitation_probability_max || [])[i] ?? 0);
        const code = (data.daily.weather_code || [])[i] ?? 0;
        let outingPeak = 0;
        let hasHourly = false;
        for (let h = i * 24 + 9; h <= Math.min(i * 24 + 22, hProbs.length - 1); h++) {
          if (Number.isFinite(hProbs[h])) {
            hasHourly = true;
            if (hProbs[h] > outingPeak) outingPeak = hProbs[h];
          }
        }
        const outingRainPct = hasHourly ? Math.round(outingPeak) : rainPct;
        dMap[iso] = { high, low, rainPct, outingRainPct, code, icon: wmoIcon(code, outingRainPct) };
      });
    }
    window._dailyForecast = dMap;

    const cur = data.current || {};
    const estHourStr = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/New_York" }).format(new Date());
    const nowHour = Math.min(23, Math.max(0, parseInt(estHourStr, 10) || 18));
    const temp = Math.round(cur.temperature_2m ?? data.hourly.temperature_2m[nowHour] ?? 70);
    const temp8pm = Math.round((data.hourly && data.hourly.temperature_2m && data.hourly.temperature_2m[20]) ?? temp);
    window._weatherSnapshot = { temp, temp8pm, sunsetIso, label };

    // Detect active rain/showers right now via live measurements or WMO weather code
    const activePrecip = (cur.precipitation || 0) > 0 || (cur.rain || 0) > 0 || (cur.showers || 0) > 0;
    const rainCode = RAIN_WMO_CODES.has(cur.weather_code);
    isRainingNow = activePrecip || rainCode;

    // Peak rain probability from current hour through 10:00 PM tonight
    const endHour = Math.max(nowHour, 22);
    const probs = (data.hourly && data.hourly.precipitation_probability) || [];
    let peakRain = 0;
    for (let h = nowHour; h <= Math.min(endHour, probs.length - 1); h++) {
      if (probs[h] > peakRain) peakRain = probs[h];
    }
    tonightRainChance = Math.round(peakRain);
    weatherLoadFailed = false;
    updateWeatherPill();
    renderStormForecastStrip();
    if (typeof renderWeekPlanner === "function") renderWeekPlanner();
  } catch (e) {
    weatherLoadFailed = true;
    updateWeatherPill();
    renderStormForecastStrip();
  }
}

function renderWeatherModalBody() {
  const snap = window._weatherSnapshot || { temp: 68, temp8pm: 65, sunsetIso: "", label: "Orlando" };
  let sunsetFriendly = "5:32 PM";
  const sm = String(snap.sunsetIso || "").match(/T(\d{2}):(\d{2})/);
  if (sm) {
    const hr = (+sm[1] % 12) || 12;
    sunsetFriendly = `${hr}:${sm[2]} PM`;
  }
  const jacketCue = snap.temp8pm <= 58 ? t("modals.weather.jacketCold")
    : snap.temp8pm <= 68 ? t("modals.weather.jacketMild")
    : t("modals.weather.jacketWarm");
  const rainCue = isRainingNow ? t("modals.weather.rainNow")
    : tonightRainChance >= 40 ? t("modals.weather.rainLikely", { pct: tonightRainChance })
    : t("modals.weather.rainClear", { pct: tonightRainChance, time: sunsetFriendly });

  const orlIsoModal = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  const advisoryActiveModal = orlIsoModal ? (orlIsoModal <= "2027-01-06") : (Date.now() <= STORM_ADVISORY_EXPIRES_MS);
  const stormBoxHtml = advisoryActiveModal ? `
    <div class="storm-modal-box">
      <strong>${esc(t("modals.weather.stormTitle"))}</strong>
      <div>${t("modals.weather.stormDesc")}</div>
    </div>` : "";

  document.getElementById("weatherModalBody").innerHTML = `
    <div style="background:var(--surface-soft); padding:12px 14px; border-radius:14px; display:grid; gap:6px;">
      <div>${t("modals.weather.nowAt8", { temp: snap.temp, temp8pm: snap.temp8pm })}</div>
      <div>${t("modals.weather.sunset", { time: sunsetFriendly })}</div>
      <div>${rainCue}</div>
      <div>${jacketCue}</div>
    </div>
    ${stormBoxHtml}
    <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
      <button class="btn btn-link" onclick="closeModal('weatherModal'); if(!filterFlags.indoor) toggleFilterFlag('indoor');">${esc(t("modals.weather.showIndoor"))}</button>
      <button class="btn btn-link" onclick="closeModal('weatherModal'); openMoviesRainyShortcut();">${esc(t("modals.weather.showMovies"))}</button>
      <button class="btn btn-gold" onclick="closeModal('weatherModal')">${esc(t("modals.gotIt"))}</button>
    </div>
  `;
}

function onWeatherClick() {
  renderWeatherModalBody();
  openModal("weatherModal");
}

// --- Near Me Geolocation Sorting (with Manual Area Picker Fallback) ---
const SAVED_NEAR_LOC_TTL_MS = 6 * 60 * 60 * 1000;
const _savedNearLoc = (() => {
  const raw = store.getJSON("cfl_user_loc_2026", null);
  if (!raw || !Number.isFinite(raw.lat) || !Number.isFinite(raw.lon)) return null;
  if (raw.ts && (Date.now() - raw.ts) > SAVED_NEAR_LOC_TTL_MS) return null;
  return raw;
})();
let userLocation = _savedNearLoc ? { lat: _savedNearLoc.lat, lon: _savedNearLoc.lon } : null;
let userAreaLabel = _savedNearLoc ? String(_savedNearLoc.areaLabel || "") : "";
let nearMeActive = !!_savedNearLoc;

function clearSavedNearLocation() {
  try { store.set("cfl_user_loc_2026", ""); } catch {}
}

function applyNearLocation(lat, lon, areaLabel = "") {
  userLocation = { lat, lon };
  userAreaLabel = areaLabel;
  nearMeActive = true;
  trackFeature(areaLabel ? "near-me-area" : "near-me-gps", areaLabel ? ("📍 Near Me: " + areaLabel) : "📍 Near Me: GPS");
  try {
    store.set("cfl_user_loc_2026", JSON.stringify({ lat, lon, areaLabel, ts: Date.now() }));
  } catch {}
  if (activeSort === "smart") activeSort = "distance";
  syncFilterControlsUI();
  loadEveningWeather(lat, lon, areaLabel || "Near You");
  renderEvents();
  renderLights({ autoOpenFirst: true });
  if (lightsViewMode === "map") renderLightsMap();
  renderMovies();
}

function selectManualArea(label, lat, lon) {
  closeModal("locationModal");
  applyNearLocation(lat, lon, label);
  showToast(t("toasts.sortingNearArea", { area: label }));
}

function openManualLocationFallback(reasonMsg) {
  const filtersEl = document.getElementById("filtersModal");
  if (filtersEl && filtersEl.classList.contains("open")) closeModal("filtersModal");
  const msgEl = document.getElementById("locationModalMsg");
  if (msgEl && reasonMsg) msgEl.textContent = reasonMsg;
  openModal("locationModal");
}

function toggleNearMe() {
  if (nearMeActive) {
    nearMeActive = false;
    userAreaLabel = "";
    clearSavedNearLocation();
    if (activeSort === "distance") activeSort = "smart";
    syncFilterControlsUI();
    renderEvents();
    renderLights();
    if (lightsViewMode === "map") renderLightsMap();
    renderMovies();
    return;
  }
  if (!navigator.geolocation || !window.isSecureContext) {
    openManualLocationFallback(t("modals.location.unavailableMsg"));
    return;
  }
  document.querySelectorAll("[data-near-btn]").forEach(b => { b.textContent = `📍 ${t("filters.locating")}`; });
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      applyNearLocation(pos.coords.latitude, pos.coords.longitude, "");
      showToast(t("toasts.sortingNearYou"));
    },
    (err) => {
      syncFilterControlsUI();
      const reason = (err && err.code === 1)
        ? t("modals.location.deniedMsg")
        : t("modals.location.timeoutMsg");
      openManualLocationFallback(reason);
    },
    { timeout: 7000, maximumAge: 300000 }
  );
}

function getEventDistanceMiles(ev) {
  if (!userLocation) return null;
  const [lat, lon] = getEventCoords(ev);
  return haversineMiles(userLocation.lat, userLocation.lon, lat, lon);
}

function getLightDistanceMiles(stop) {
  if (!userLocation || !stop) return null;
  const [lat, lon] = getLightCoords(stop);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return haversineMiles(userLocation.lat, userLocation.lon, lat, lon);
}

// --- One-Tap Add to Calendar (.ics) ---
function openCalendarPicker(id) {
  const ev = allEvents.find(e => e.ID === id);
  if (!ev) return;
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultDate = (ev.Start_Date && ev.Start_Date > todayIso) ? ev.Start_Date : todayIso;
  const isMultiDay = ev.Start_Date && ev.End_Date && ev.Start_Date !== ev.End_Date;

  document.getElementById("calModalBody").innerHTML = `
    <p style="font-weight:700; margin-bottom:8px;">${esc(ev.Title)}</p>
    <div class="form-row">
      <label for="calDatePick">${esc(isMultiDay ? t("modals.calendar.whichNight") : t("modals.calendar.eventDate"))}</label>
      <input type="date" class="field date-input" id="calDatePick" value="${esc(defaultDate)}" />
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;">
      <button class="btn btn-gold" onclick="openGoogleCal('${jsArg(ev.ID)}')">${esc(t("modals.calendar.googleCal"))}</button>
      <button class="btn btn-link" onclick="downloadEventIcs('${jsArg(ev.ID)}', document.getElementById('calDatePick').value); closeModal('calModal');">${esc(t("modals.calendar.appleOutlook"))}</button>
    </div>
  `;
  openModal("calModal");
}

function openGoogleCal(id) {
  const ev = allEvents.find(e => e.ID === id);
  if (!ev) return;
  const picked = (document.getElementById("calDatePick") && document.getElementById("calDatePick").value) || ev.Start_Date || "2026-12-05";
  const d = picked.replace(/-/g, "");
  const details = `Price: ${ev.Admission_Cost} | Hours: ${ev.Best_Time} | Parking: ${ev.Parking_Details} | Tip: ${ev.Insider_Tip}`;
  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ev.Title)}&dates=${d}T180000/${d}T210000&ctz=America/New_York&location=${encodeURIComponent(ev.City + ", FL")}&details=${encodeURIComponent(details)}`;
  window.open(url, "_blank", "noopener");
  closeModal("calModal");
}

function downloadEventIcs(id, pickedDate = "") {
  const ev = allEvents.find(e => e.ID === id);
  if (!ev) return;
  const useDate = (pickedDate || ev.Start_Date || "2026-12-05").replace(/-/g, "");
  const dtstamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const escIcs = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, " ");
  const desc = escIcs(`Price: ${ev.Admission_Cost} | Hours: ${ev.Best_Time} | Parking: ${ev.Parking_Details} | Tip: ${ev.Insider_Tip} | Cocoa/Treat: ${getTreatSpot(ev)}`);
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orlando Lights Holiday Hub 2026//EN",
    "BEGIN:VEVENT",
    `UID:${ev.ID}-${useDate}@orlando-lights-2026`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=America/New_York:${useDate}T180000`,
    `DTEND;TZID=America/New_York:${useDate}T210000`,
    `SUMMARY:${escIcs(ev.Title)}`,
    `LOCATION:${escIcs(ev.City + ", FL")}`,
    `DESCRIPTION:${desc}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  a.download = `${ev.Title.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  showToast(t("toasts.calendarDownloaded"));
  return;
}

function _unused_old_ics(id) {
  const startRaw = (ev.Start_Date || "2026-12-05").replace(/-/g, "");
  const endDateObj = parseLocalDate(ev.End_Date || ev.Start_Date) || new Date(2026, 11, 5);
  endDateObj.setDate(endDateObj.getDate() + 1); // iCal all-day DTEND is exclusive
  const endRaw = `${endDateObj.getFullYear()}${String(endDateObj.getMonth() + 1).padStart(2, "0")}${String(endDateObj.getDate()).padStart(2, "0")}`;
  const clean = (s) => String(s || "").replace(/[\,;]/g, " ").replace(/\n/g, " ");
  const desc = clean(`Price: ${ev.Admission_Cost} | Hours: ${ev.Best_Time} | Parking: ${ev.Parking_Details} | Tip: ${ev.Insider_Tip} | Cocoa/Treat: ${getTreatSpot(ev)}`);

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orlando Lights Holiday Hub 2026//EN",
    "BEGIN:VEVENT",
    `UID:${ev.ID}@orlando-lights-2026`,
    `DTSTART;VALUE=DATE:${startRaw}`,
    `DTEND;VALUE=DATE:${endRaw}`,
    `SUMMARY:${clean(ev.Title)}`,
    `LOCATION:${clean(ev.City)}, FL`,
    `DESCRIPTION:${desc}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.Title.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(t("toasts.calendarDownloaded"));
}

// --- Interactive Leaflet Maps (Explore & Light Drives) ---
let eventsViewMode = "list";
let lightsViewMode = "list";
let eventsMap = null;
let eventsLayer = null;
let lightsMap = null;
let lightsLayer = null;

function getTileUrl() {
  return "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
}

const EVENTS_PAGE_SIZE = 24;
let visibleEventsLimit = EVENTS_PAGE_SIZE;
let lightRouteBounds = {};
let activeLightMapCluster = "ALL";
const ROUTE_COLORS = ["#10B981", "#F59E0B", "#F87171", "#38BDF8", "#C084FC", "#F472B6", "#14B8A6", "#FB923C"];

let leafletPromise = null;
function ensureLeaflet() {
  if (typeof L !== "undefined") return Promise.resolve();
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => {
      // Load MarkerCluster plugin (non-fatal fallback to standard LayerGroup if offline)
      const mcCss = document.createElement("link");
      mcCss.rel = "stylesheet";
      mcCss.href = "https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.css";
      document.head.appendChild(mcCss);
      const mcScript = document.createElement("script");
      mcScript.src = "https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js";
      mcScript.onload = resolve;
      mcScript.onerror = resolve;
      document.head.appendChild(mcScript);
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return leafletPromise;
}

async function setEventsViewMode(mode) {
  eventsViewMode = mode;
  const listBtn = document.getElementById("evListBtn");
  const mapBtn = document.getElementById("evMapBtn");
  listBtn.classList.toggle("active", mode === "list");
  listBtn.setAttribute("aria-pressed", String(mode === "list"));
  mapBtn.classList.toggle("active", mode === "map");
  mapBtn.setAttribute("aria-pressed", String(mode === "map"));
  document.getElementById("eventsMapLegend").classList.toggle("hidden", mode !== "map");
  document.getElementById("eventsMapWrap").classList.toggle("hidden", mode !== "map");
  document.getElementById("eventsGrid").classList.toggle("hidden", mode === "map");
  const loadMore = document.getElementById("loadMoreWrap");
  if (loadMore && mode === "map") loadMore.classList.add("hidden");
  if (mode === "map") {
    trackFeature("map-events", "🗺️ Map: Events");
    await ensureLeaflet().catch(() => showToast(t("toasts.mapNeedsConnection")));
    renderEvents(true);
  } else {
    renderEvents(true);
  }
}

async function setLightsViewMode(mode) {
  lightsViewMode = mode;
  const listBtn = document.getElementById("lgListBtn");
  const mapBtn = document.getElementById("lgMapBtn");
  listBtn.classList.toggle("active", mode === "list");
  listBtn.setAttribute("aria-pressed", String(mode === "list"));
  mapBtn.classList.toggle("active", mode === "map");
  mapBtn.setAttribute("aria-pressed", String(mode === "map"));
  document.getElementById("lightsMapLegend").classList.toggle("hidden", mode !== "map");
  document.getElementById("lightsMapWrap").classList.toggle("hidden", mode !== "map");
  document.getElementById("lightsContainer").classList.toggle("hidden", mode === "map");
  if (mode === "map") {
    trackFeature("map-lights", "🗺️ Map: Light Drives");
    await ensureLeaflet().catch(() => showToast(t("toasts.mapNeedsConnection")));
    renderLightsMap();
  }
}

function renderEventsMap(filteredEvents) {
  if (typeof L === "undefined") return;
  if (!eventsMap) {
    eventsMap = L.map("eventsMapWrap").setView([28.5383, -81.3792], 10);
    L.tileLayer(getTileUrl(), { attribution: "&copy; OpenStreetMap contributors", maxZoom: 18 }).addTo(eventsMap);
    eventsLayer = (typeof L.markerClusterGroup === "function")
      ? L.markerClusterGroup({
          maxClusterRadius: 42,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          iconCreateFunction: (cluster) => {
            const count = cluster.getChildCount();
            const cls = count >= 15 ? "holiday-cluster large" : "holiday-cluster";
            const sz = count >= 15 ? 44 : 38;
            return L.divIcon({
              html: `<span>${count}</span>`,
              className: cls,
              iconSize: L.point(sz, sz)
            });
          }
        }).addTo(eventsMap)
      : L.layerGroup().addTo(eventsMap);
  }
  setTimeout(() => eventsMap.invalidateSize(), 60);
  eventsLayer.clearLayers();

  filteredEvents.forEach((ev, idx) => {
    const [baseLat, baseLon] = getEventCoords(ev);
    const jitterLat = baseLat + ((idx % 7) - 3) * 0.0028;
    const jitterLon = baseLon + ((Math.floor(idx / 7) % 7) - 3) * 0.0028;
    const badgeInfo = getPriceBadge(ev);
    const badge = badgeInfo.text;
    const isSaved = savedIds.includes(ev.ID);
    const seasonEmoji = /Three Kings/i.test(ev.Holiday_Season || "") ? "👑 " : /NYE/i.test(ev.Holiday_Season || "") ? "🎆 " : "🎄 ";
    const popup = `
      <div style="min-width:190px;">
        <div style="font-weight:800; font-size:13px; margin-bottom:2px;">${seasonEmoji}${esc(ev.Title)}</div>
        <div style="font-size:11px; color:#4B5751; margin-bottom:4px;">${esc(ev.City)} • ${esc(badge)} • ${esc(formatFriendlyDateRange(ev.Start_Date, ev.End_Date))}</div>
        <div style="font-size:11px; margin-bottom:7px;">☕ ${esc(getTreatSpot(ev))}</div>
        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
          <a href="${safeUrl(ev.Source_URL)}" target="_blank" rel="noopener" style="font-size:12px; font-weight:700; color:#1B4332;">${esc(t("card.officialInfo"))}</a>
          <button type="button" class="map-save-btn ${isSaved ? 'saved' : ''}" data-save-id="${esc(ev.ID)}" aria-pressed="${isSaved}" onclick="toggleSave('${jsArg(ev.ID)}', this)">${esc(isSaved ? t("card.saved") : t("card.save"))}</button>
        </div>
      </div>`;
    L.circleMarker([jitterLat, jitterLon], {
      radius: 8,
      fillColor: badgeInfo.isFree ? "#10B981" : "#F59E0B",
      color: "#FFFFFF",
      weight: 2,
      fillOpacity: 0.92
    }).bindPopup(popup).addTo(eventsLayer);
  });
}

function focusLightRouteOnMap(cluster) {
  activeLightMapCluster = cluster;
  document.querySelectorAll("#lightsMapLegend .route-legend-btn").forEach(b => {
    const isAct = b.dataset.cluster === cluster;
    b.classList.toggle("active", isAct);
    b.setAttribute("aria-pressed", String(isAct));
  });
  if (!lightsMap) return;
  if (cluster === "ALL") {
    const allPts = Object.values(lightRouteBounds).flat();
    if (allPts.length) lightsMap.fitBounds(allPts, { padding: [26, 26], maxZoom: 12 });
  } else if (lightRouteBounds[cluster] && lightRouteBounds[cluster].length) {
    lightsMap.fitBounds(lightRouteBounds[cluster], { padding: [36, 36], maxZoom: 13 });
  }
}

function renderLightsMap() {
  if (typeof L === "undefined") return;
  if (!lightsMap) {
    lightsMap = L.map("lightsMapWrap").setView([28.58, -81.38], 10);
    L.tileLayer(getTileUrl(), { attribution: "&copy; OpenStreetMap contributors", maxZoom: 18 }).addTo(lightsMap);
    lightsLayer = L.layerGroup().addTo(lightsMap);
  }
  setTimeout(() => lightsMap.invalidateSize(), 60);
  lightsLayer.clearLayers();
  lightRouteBounds = {};

  const groups = {};
  getFilteredLights().forEach(item => {
    const key = item.Cluster_Name || "Central Florida Displays";
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });

  const clusterEntries = Object.entries(groups);
  const legendEl = document.getElementById("lightsMapLegend");
  if (legendEl) {
    const shortRouteLabel = name => name.replace(/^Route\s+([A-Z]):\s*/i, "$1: ").replace(/\s*\(.*$/, "").split(",")[0].trim();
    legendEl.innerHTML =
      `<button type="button" class="route-legend-btn ${activeLightMapCluster === 'ALL' ? 'active' : ''}" data-cluster="ALL" aria-pressed="${activeLightMapCluster === 'ALL'}" onclick="focusLightRouteOnMap('ALL')">${esc(t("lights.allRoutes"))}</button>` +
      clusterEntries.map(([cluster], cIdx) => {
        const color = ROUTE_COLORS[cIdx % ROUTE_COLORS.length];
        const isAct = activeLightMapCluster === cluster;
        return `<button type="button" class="route-legend-btn ${isAct ? 'active' : ''}" data-cluster="${esc(cluster)}" aria-pressed="${isAct}" onclick="focusLightRouteOnMap('${jsArg(cluster)}')"><span class="legend-dot" style="background:${color};margin-right:0;"></span>${esc(shortRouteLabel(cluster))}</button>`;
      }).join("");
  }

  const coordCounts = {};
  clusterEntries.forEach(([cluster, unsortedStops], cIdx) => {
    const color = ROUTE_COLORS[cIdx % ROUTE_COLORS.length];
    const stops = sortStops(unsortedStops);
    const pts = [];
    stops.forEach((s, idx) => {
      const [baseLat, baseLon] = getLightCoords(s);
      let pinLat, pinLon;
      if (hasExactLightCoords(s)) {
        const key = `${baseLat.toFixed(4)},${baseLon.toFixed(4)}`;
        const dup = coordCounts[key] || 0;
        coordCounts[key] = dup + 1;
        const angle = dup * 2.1;
        pinLat = baseLat + (dup ? Math.sin(angle) * 0.00025 : 0);
        pinLon = baseLon + (dup ? Math.cos(angle) * 0.00025 : 0);
      } else {
        pinLat = baseLat + ((idx % 5) - 2) * 0.004;
        pinLon = baseLon + ((Math.floor(idx / 5) % 5) - 2) * 0.004;
      }
      pts.push([pinLat, pinLon]);
      const subStops = getLightSubStops(s);
      const mapHref = subStops.length > 1
        ? esc(buildMultiStopMapsUrl(subStops))
        : safeUrl(s.Google_Maps_Route_Link || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.Street_Address || ""));
      const mapLabel = subStops.length > 1
        ? t("lights.driveAllStops", { count: subStops.length })
        : t("card.openInGoogleMaps");
      const fmSynced = isFmSyncedLight(s);
      const popupThumb = safePhotoUrl(s.Photo_URL);
      const popupCaption = [
        s.Street_Address ? `📍 ${s.Street_Address}` : "",
        fmSynced && s.FM_Radio_Station ? `📻 ${s.FM_Radio_Station}` : "",
        s.Hours ? `🕒 ${s.Hours}` : ""
      ].filter(Boolean).join(" • ");
      const popupThumbHtml = popupThumb
        ? `<button type="button" class="map-popup-thumb-btn" aria-label="${esc(t("lights.previewPhotoAria", { name: s.Display_Name }))}" title="${esc(t("lights.previewPhotoTitle"))}" onclick="openPhotoLightbox('${jsArg(popupThumb)}', '${jsArg(s.Display_Name)}', '${jsArg(popupCaption)}', this)">
             <img class="map-popup-thumb" src="${popupThumb}" alt="${esc(s.Display_Name)}" referrerpolicy="no-referrer" onerror="handleLightThumbError(this, '${jsArg(popupThumb)}')" />
             <span class="stop-thumb-zoom" aria-hidden="true">⤢</span>
           </button>`
        : "";
      const popup = `
        <div style="min-width:190px;">
          ${popupThumbHtml}
          <div style="font-size:10px; font-weight:800; color:${color}; text-transform:uppercase; margin-bottom:2px;">${esc(cluster)} • ${esc(t("card.stopNum", { n: idx + 1 }))}</div>
          <div style="font-weight:800; font-size:13px; margin-bottom:2px;">${esc(s.Display_Name)}</div>
          <div style="font-size:11px; color:${fmSynced ? '#B91C1C' : '#4B5751'}; font-weight:700; margin-bottom:3px;">${fmSynced ? '📻' : '✨'} ${esc(s.FM_Radio_Station)}</div>
          <div style="font-size:11px; color:#4B5751; margin-bottom:6px;">${esc(s.Street_Address)}</div>
          <a href="${mapHref}" target="_blank" rel="noopener" style="font-size:12px; font-weight:700; color:#1B4332;">${esc(mapLabel)}</a>
        </div>`;
      L.circleMarker([pinLat, pinLon], {
        radius: 8,
        fillColor: color,
        color: "#FFFFFF",
        weight: 2,
        fillOpacity: 0.94
      }).bindPopup(popup).addTo(lightsLayer);
    });
    lightRouteBounds[cluster] = pts;
    if (pts.length >= 2) {
      L.polyline(pts, {
        color,
        weight: 3,
        opacity: 0.72,
        dashArray: "6 6"
      }).addTo(lightsLayer);
    }
  });
}

function switchView(view, btn) {
  document.querySelectorAll(".dock-btn").forEach(b => {
    b.classList.remove("active");
    b.removeAttribute("aria-current");
  });
  const activeBtn = btn || document.getElementById("dock-" + view);
  if (activeBtn) {
    activeBtn.classList.add("active");
    activeBtn.setAttribute("aria-current", "page");
  }
  ["events", "lights", "movies", "plan"].forEach(v => {
    const el = document.getElementById("view-" + v);
    if (el) el.classList.toggle("hidden", v !== view);
  });
  const tabTitles = {
    events: "🎄 Tab: Explore Events",
    lights: "🚗 Tab: Light Drives",
    movies: "🍿 Tab: Night In Movies",
    plan: "📌 Tab: My Lineup"
  };
  if (tabTitles[view]) trackFeature("tab-" + view, tabTitles[view]);
  if (view === "movies") renderMovies();
  if (view === "plan") renderPlan();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setVibe(vibe) {
  activeVibe = (vibe !== "ALL" && activeVibe === vibe) ? "ALL" : vibe;
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
}

function toggleShowPast() {
  showPast = !showPast;
  syncFilterControlsUI();
  renderEvents();
}

function toggleShowCanceled() {
  showCanceled = !showCanceled;
  if (!showCanceled) stormForcedCanceled = false;
  syncFilterControlsUI();
  renderEvents();
}

function ensureEventsView() {
  const ev = document.getElementById("view-events");
  if (ev && ev.classList.contains("hidden")) switchView("events");
}

function toggleStormAffectedFilter() {
  ensureEventsView();
  stormOnly = !stormOnly;
  if (stormOnly) {
    if (!showCanceled) {
      showCanceled = true;
      stormForcedCanceled = true;
    }
  } else if (stormForcedCanceled) {
    showCanceled = false;
    stormForcedCanceled = false;
  }
  syncFilterControlsUI();
  renderEvents();
  if (stormOnly) {
    const head = document.getElementById("mainFeedHeading");
    if (head) head.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function activateRainyDayPicks() {
  ensureEventsView();
  stormOnly = false;
  if (stormForcedCanceled) {
    showCanceled = false;
    stormForcedCanceled = false;
  }
  if (!filterFlags.indoor) filterFlags.indoor = true;
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
  const head = document.getElementById("mainFeedHeading");
  if (head) head.scrollIntoView({ behavior: "smooth", block: "start" });
}

function activateFireworksPicks() {
  ensureEventsView();
  stormOnly = false;
  if (stormForcedCanceled) {
    showCanceled = false;
    stormForcedCanceled = false;
  }
  if (!filterFlags.fireworks) filterFlags.fireworks = true;
  syncFilterControlsUI();
  syncFiltersToUrl();
  renderEvents();
  const head = document.getElementById("mainFeedHeading");
  if (head) head.scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearAllFilters() {
  activeVibe = "ALL";
  activeSeason = "ALL";
  activeSeasonSub = "ALL";
  activeAudience = "ALL";
  showPast = false;
  showCanceled = false;
  stormOnly = false;
  stormForcedCanceled = false;
  selectedDate = "";
  activeSort = "smart";
  ["fireworks", "tonight", "weekend", "free", "treats", "schoolbreak", "afterxmas", "under15", "late", "nocar", "indoor", "stroller", "bedtime", "lowcrowd"].forEach(k => {
    filterFlags[k] = false;
  });
  if (nearMeActive) {
    nearMeActive = false;
    userAreaLabel = "";
    clearSavedNearLocation();
    renderLights();
  }
  document.getElementById("searchInput").value = "";
  document.getElementById("zoneFilter").value = "ALL";
  applySeasonHeroClass();
  renderSeasonSubBar();
  renderReyesTraditionBanner();
  syncFilterControlsUI();
  setVibe("ALL");
}

function buildEventCardHtml(ev) {
  const statusInfo = formatStatusLabel(ev);
  const priceBadge = getPriceBadge(ev);
  const indoor = isIndoorFriendly(ev);
  const concert = isConcertEvent(ev);
  const santa = isSantaEvent(ev);
  const fireworks = isFireworksEvent(ev);
  const sponsorLabel = getSponsorLabel(ev);
  const giveBackNote = getGiveBackNote(ev);
  const photoSpot = isPhotoSpot(ev);
  const isSaved = savedIds.includes(ev.ID);
  const friendlyDates = formatFriendlyDateRange(ev.Start_Date, ev.End_Date);
  const distMi = getEventDistanceMiles(ev);
  const treatSpot = getTreatSpot(ev);
  const banner = getBannerMeta(ev);
  const validPhoto = safePhotoUrl(ev.Photo_URL);

  const mapsQuery = encodeURIComponent(`${ev.Title} ${ev.City} FL`);
  const mapsDirUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`;
  const uberUrl = `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${mapsQuery}`;
  const lyftUrl = `https://ride.lyft.com/ridetype?destination[address]=${mapsQuery}`;
  const vibeSearchQuery = encodeURIComponent(`${ev.Title.replace(/\(.*?\)/g, "").trim()} ${ev.City}`);
  const tiktokUrl = `https://www.tiktok.com/search?q=${vibeSearchQuery}`;
  const igUrl = `https://www.instagram.com/explore/search/keyword/?q=${vibeSearchQuery}`;

  const mediaInner = validPhoto
    ? `<img class="card-photo" src="${validPhoto}" alt="${esc(ev.Title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="handlePhotoError(this, '${jsArg(banner.cls)}', '${jsArg(banner.icon)}', '${jsArg(banner.label)}', '${jsArg(ev.Photo_URL)}')" />`
    : `<div class="fallback-banner ${esc(banner.cls)}"><span class="fallback-icon">${esc(banner.icon)}</span><span class="fallback-label">${esc(banner.label)}</span></div>`;

  const lightboxAttr = validPhoto
    ? `onclick="openPhotoLightbox('${jsArg(validPhoto)}', '${jsArg(ev.Title)}', '${jsArg(ev.City + ' • ' + friendlyDates)}')"`
    : "";

  const liveBadge = getLiveTimeBadge(ev);
  const sensory = isSensoryFriendly(ev);
  const parade = isParadeEvent(ev);
  const boatParade = isBoatParade(ev);
  const faith = isFaithEvent(ev);
  const freeParking = (ev.Parking_Details || "").toLowerCase().includes("free");
  const ageBand = getAgeBand(ev);
  const tagsLower = (ev.Cultural_Tags || "").toLowerCase();
  const reyesDed = isDedicatedReyesEvent(ev);
  const nyeDed = isDedicatedNyeEvent(ev);

  const canceled = isCanceledEvent(ev);
  const paused = isPausedEvent(ev);
  const stormAdjusted = !canceled && !paused && isStormAdjustedEvent(ev);
  const stormWindowNote = !canceled && !paused && !stormAdjusted && overlapsStormWindow(ev);
  const isLiveGlow = !canceled && !paused && ((liveBadge && (liveBadge.cls === "pill-open-now" || liveBadge.cls === "pill-closing-soon")) || statusInfo.code === "today");
  const cardStateCls = canceled ? "is-canceled-card" : paused ? "is-paused-card" : isLiveGlow ? "is-live-card" : "";
  const statusNoticeHtml = canceled
    ? `<div class="cancel-alert-banner" role="alert">🚫 <strong>${esc(t("card.canceledBanner"))}</strong> ${esc(ev.Insider_Tip)}</div>`
    : paused
    ? `<div class="pause-alert-banner" role="status">⚠️ <strong>${esc(t("card.pausedBanner"))}</strong> ${esc(ev.Insider_Tip)}</div>`
    : stormAdjusted
    ? `<div class="storm-alert-banner" role="status">${esc(ev.Insider_Tip)}</div>`
    : stormWindowNote
    ? `<div class="storm-day-note">⛈️ ${esc(t("card.stormDayDisclaimer"))}</div>`
    : "";

  // Keep photo overlays and quick-meta crisp; overflow badges move cleanly into the details drawer.
  const mediaPills = [];
  if (fireworks) mediaPills.push(`<span class="pill pill-fireworks">${esc(tDef("card.pillFireworks", "🎆 Fireworks"))}</span>`);
  if (sponsorLabel) mediaPills.push(`<span class="pill pill-partner">💙 ${esc(sponsorLabel)}</span>`);
  if (reyesDed) mediaPills.push(`<span class="pill pill-reyes">${esc(t("card.pillReyes"))}</span>`);
  else if (nyeDed) mediaPills.push(`<span class="pill pill-nye">${esc(t("card.pillNye"))}</span>`);
  if (santa) mediaPills.push(`<span class="pill pill-santa">${esc(t("card.pillSanta"))}</span>`);
  if (parade) mediaPills.push(boatParade ? `<span class="pill pill-parade">${esc(t("card.pillBoatParade"))}</span>` : `<span class="pill pill-parade">${esc(t("card.pillParade"))}</span>`);
  if (concert) mediaPills.push(`<span class="pill pill-concert">${esc(t("card.pillConcert"))}</span>`);
  if (faith) mediaPills.push(`<span class="pill pill-faith">${esc(t("card.pillFaith"))}</span>`);
  if (photoSpot) mediaPills.push(`<span class="pill pill-photo">${esc(t("card.pillPhoto"))}</span>`);
  if (indoor) mediaPills.push(`<span class="pill pill-indoor">${esc(t("card.pillIndoor"))}</span>`);
  const visibleMediaPills = mediaPills.slice(0, 2);
  const overflowPills = mediaPills.slice(2);

  const metaPills = [];
  if (!canceled && !paused && liveBadge) metaPills.push(`<span class="pill ${liveBadge.cls}">${esc(liveBadge.text)}</span>`);
  if (ageBand) metaPills.push(`<span class="pill ${ageBand.cls}">${esc(ageBand.text)}</span>`);
  if (tagsLower.includes("parranda") || tagsLower.includes("aguinaldo")) metaPills.push(`<span class="pill pill-parranda">${esc(t("card.pillParranda"))}</span>`);
  if (tagsLower.includes("cajita")) metaPills.push(`<span class="pill pill-cajita">${esc(t("card.pillCajita"))}</span>`);
  if (isOpenLate(ev)) metaPills.push(`<span class="pill pill-late">${esc(t("card.pillOpenLate"))}</span>`);
  else if (isBedtimeFriendly(ev)) metaPills.push(`<span class="parking-mini">${esc(t("card.pillBedtime"))}</span>`);
  if (isFreeTreatsEvent(ev)) metaPills.push(`<span class="pill pill-treats">${esc(t("card.pillFreeTreats"))}</span>`);
  const crowdBadge = getCrowdBadge(ev);
  if (crowdBadge) metaPills.push(`<span class="pill ${crowdBadge.cls}">${esc(crowdBadge.text)}</span>`);
  if (isStrollerOk(ev)) metaPills.push(`<span class="parking-mini">${esc(t("card.pillStroller"))}</span>`);
  if (freeParking) metaPills.push(`<span class="parking-mini">${esc(t("card.pillFreeParking"))}</span>`);
  if (isNoCarNeeded(ev)) metaPills.push(`<span class="pill pill-nocar">${esc(t("card.pillNoCar"))}</span>`);
  if (isSchoolBreakEvent(ev)) metaPills.push(`<span class="pill pill-break">${esc(t("card.pillSchoolBreak"))}</span>`);
  if (sensory) metaPills.push(`<span class="pill pill-sensory">${esc(t("card.pillSensory"))}</span>`);
  const visibleMetaPills = metaPills.slice(0, 3);
  overflowPills.push(...metaPills.slice(3));
  const nearLight = findNearestLightStop(ev, 20);
  const nearLightHtml = nearLight ? `
    <div class="light-pair-box">
      <span>🚗 <strong>${esc(t("card.pairLightDrive"))}</strong> ${esc(nearLight.stop.Display_Name)} <span class="light-pair-dist">(~${nearLight.miles.toFixed(1)} mi • ~${nearLight.mins} min)</span></span>
      <button type="button" class="light-pair-btn" onclick="jumpToLightCluster('${jsArg(nearLight.cluster)}')">${esc(t("card.viewRoute"))}</button>
    </div>
  ` : "";

  const [evLat, evLng] = getEventCoords(ev);
  const nearCoffee = findNearestCoffeeForCoords(evLat, evLng, 12, { preferOpen: true });
  const nearCoffeeHtml = nearCoffee ? (() => {
    const cs = nearCoffee.shop;
    const st = nearCoffee.status;
    const areaText = getCoffeeAreaBadgeText(cs);
    const areaHtml = areaText ? ` <span class="light-pair-dist">· ${esc(areaText)}</span>` : "";
    const cDir = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent((cs.Name ? cs.Name + ", " : "") + (cs.Address || cs.City))}&travelmode=driving`;
    return `
      <div class="coffee-pair-box">
        <div class="coffee-pair-info">
          <span>☕ <strong>${esc(t("coffee.pairEventLabel"))}</strong> ${esc(cs.Name)}${areaHtml} <span class="coffee-pair-rating">★ ${cs.Google_Rating.toFixed(1)}</span> <span class="light-pair-dist">(~${nearCoffee.miles.toFixed(1)} mi)</span></span>
          <span class="coffee-status-pill ${st.statusCls}" data-coffee-id="${esc(cs.Shop_ID)}">${esc(st.statusText)}</span>
        </div>
        <div class="coffee-pair-actions">
          <a class="coffee-pair-link" href="${esc(cDir)}" target="_blank" rel="noopener">${esc(t("card.directions"))}</a>
          <button type="button" class="coffee-pair-all-btn" onclick="openCoffeeModal({ nearLat: ${evLat}, nearLng: ${evLng}, nearLabel: '${jsArg(ev.City || ev.Title)}', triggerEl: this })">${esc(t("coffee.allCoffeeBtn"))}</button>
        </div>
      </div>
    `;
  })() : "";

  return `
    <article class="event-card ${cardStateCls}" data-event-id="${esc(ev.ID)}">
      <${validPhoto ? 'button type="button" class="card-media-btn"' : 'div'} ${lightboxAttr}>
      <div class="card-media ${validPhoto ? 'has-photo' : ''}">
        ${mediaInner}
        <div class="card-media-scrim"></div>
        <div class="media-overlay-top">
          <div class="media-overlay-left">
            <span class="price-badge ${priceBadge.cls}">${esc(priceBadge.text)}</span>
            ${!(liveBadge && statusInfo.code === "soon") ? `<span class="pill ${statusInfo.cls}">${esc(statusInfo.label)}</span>` : ''}
          </div>
          <div class="media-overlay-right">
            ${distMi !== null ? `<span class="dist-badge">${esc(t("card.distMi", { mi: Math.round(distMi) }))}</span>` : ''}
          </div>
        </div>
        <div class="media-overlay-bottom">
          <div class="media-overlay-left">
            ${visibleMediaPills.join("")}
          </div>
          ${validPhoto ? `<span class="zoom-hint">${esc(t("card.zoomHint"))}</span>` : ''}
        </div>
      </div>
      </${validPhoto ? 'button' : 'div'}>
      <div class="card-body">
        ${visibleMetaPills.length ? `<div class="quick-meta-row">${visibleMetaPills.join("")}</div>` : ''}
        <h3 class="event-title">${esc(ev.Title)}</h3>
        <div class="event-city-date">📍 ${esc(ev.City)} • ${esc(friendlyDates)}</div>
        ${getEventHolidayBadgesHtml(ev)}
        ${statusNoticeHtml}

        <div class="price-hours-box">
          <div class="ph-line"><strong>${esc(t("card.priceLabel"))}</strong> <span>${esc(ev.Admission_Cost)}</span></div>
          <div class="ph-line"><strong>${esc(t("card.hoursBestLabel"))}</strong> <span>${esc(ev.Best_Time)}</span></div>
        </div>

        <details class="insider-drawer">
          <summary><span>${esc(t("card.drawerSummary"))}</span><span>▾</span></summary>
          <div class="drawer-body">
            ${overflowPills.length ? `<div class="extra-tags-line">${overflowPills.join("")}</div>` : ''}
            <div><strong>${esc(t("card.parkingLabel"))}</strong> ${esc(ev.Parking_Details)}</div>
            <div><strong>${esc(t("card.tipLabel"))}</strong> ${esc(ev.Insider_Tip)}</div>
            <div class="treat-line"><strong>${esc(t("card.treatLabel"))}</strong> ${esc(treatSpot)}</div>
            ${giveBackNote ? `<div class="giveback-line"><strong>${esc(t("card.giveBackLabel"))}</strong> ${esc(giveBackNote)}</div>` : ''}
            ${nearLightHtml}
            ${nearCoffeeHtml}
            <div class="ride-links">
              <a class="ride-chip" href="${mapsDirUrl}" target="_blank" rel="noopener">${esc(t("card.directions"))}</a>
              <a class="ride-chip" href="${uberUrl}" target="_blank" rel="noopener">🚗 Uber ↗</a>
              <a class="ride-chip" href="${lyftUrl}" target="_blank" rel="noopener">🚘 Lyft ↗</a>
            </div>
          </div>
        </details>

        <div class="card-vibe-row" aria-label="${esc(t("card.vibeCheckAria"))}">
          <span class="card-vibe-label">${esc(t("card.vibeCheck"))}</span>
          <a class="vibe-pill-btn tiktok" href="${tiktokUrl}" target="_blank" rel="noopener">🎬 TikTok ↗</a>
          <a class="vibe-pill-btn ig" href="${igUrl}" target="_blank" rel="noopener">📸 IG Reels ↗</a>
        </div>

        <div class="card-actions">
          <button class="btn btn-save ${isSaved ? 'saved' : ''}" data-save-id="${esc(ev.ID)}" aria-pressed="${isSaved}" onclick="toggleSave('${jsArg(ev.ID)}', this)">
            ${esc(isSaved ? t("card.saved") : t("card.save"))}
          </button>
          <a class="btn btn-route simple-dir-btn" href="${mapsDirUrl}" target="_blank" rel="noopener">${esc(t("card.directions"))}</a>
          <button class="btn btn-link btn-card-cal" onclick="openCalendarPicker('${jsArg(ev.ID)}')" aria-label="${esc(t("card.addToCalAria"))}" title="${esc(t("card.addToCalAria"))}">${esc(t("card.calShort"))}</button>
          <button class="btn btn-link btn-card-share" onclick="shareEvent('${jsArg(ev.ID)}')" aria-label="${esc(t("card.shareAria"))}" title="${esc(t("card.shareAria"))}">
            <svg class="share-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
          </button>
          <a class="btn btn-link" href="${safeUrl(ev.Source_URL)}" target="_blank" rel="noopener">${esc(t("card.info"))}</a>
        </div>
      </div>
    </article>
  `;
}

let searchDebounceTimer = null;
function debouncedRenderEvents() {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => renderEvents(false), 150);
}

function showMoreEvents() {
  visibleEventsLimit += EVENTS_PAGE_SIZE;
  renderEvents(true);
}

function showAllEvents() {
  visibleEventsLimit = Math.max(allEvents.length, EVENTS_PAGE_SIZE);
  renderEvents(true);
}

function getCatLabel(vibe) {
  const map = {
    PARADES: `🎺 ${t("filters.parades")}`,
    FAITH: `✝️ ${t("filters.faith")}`,
    CONCERTS: `🎵 ${t("filters.concerts")}`,
    SANTA: `🎅 ${t("filters.santa")}`,
    SNOW: `❄️ ${t("filters.snow")}`,
    FRIENDS: `👯 ${t("filters.friends")}`,
    PICS: `📸 ${t("filters.pics")}`,
    DATE: `💕 ${t("filters.date")}`,
    SENSORY: `🧩 ${t("filters.sensory")}`,
    ADVENTHEALTH: `💙 ${t("filters.adventhealth")}`
  };
  return map[vibe] || "";
}

function renderActiveFiltersStrip(q, zone) {
  const strip = document.getElementById("activeFiltersStrip");
  if (!strip) return;
  const pills = [];
  if (activeSeason !== "ALL") {
    const sLbl = activeSeason === "CHRISTMAS" ? t("season.christmas") : activeSeason === "NYE" ? t("season.nye") : t("season.reyes");
    const sIcon = activeSeason === "CHRISTMAS" ? "🎄" : activeSeason === "NYE" ? "🎆" : "👑";
    pills.push(`<button class="af-pill" onclick="setSeason('ALL')">${sIcon} ${esc(sLbl)} <span aria-hidden="true">×</span></button>`);
  }
  if (activeSeasonSub !== "ALL") {
    pills.push(`<button class="af-pill" onclick="setSeasonSub('ALL')">✨ ${esc(getSeasonSubLabel(activeSeason, activeSeasonSub))} <span aria-hidden="true">×</span></button>`);
  }
  if (activeAudience !== "ALL") {
    const aLbl = activeAudience === "FAMILY" ? t("audience.family") : t("audience.teens");
    pills.push(`<button class="af-pill" onclick="setAudienceMode('ALL')">${esc(aLbl)} <span aria-hidden="true">×</span></button>`);
  }
  if (filterFlags.fireworks) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('fireworks')">🎆 ${esc(tDef("filters.fireworks", "Fireworks"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.tonight) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('tonight')">🌙 ${esc(t("filters.tonight"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.weekend) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('weekend')">🗓️ ${esc(t("filters.weekend"))} <span aria-hidden="true">×</span></button>`);
  if (selectedDate) pills.push(`<button class="af-pill" onclick="onDateFilterChange('')">📅 ${esc(formatShortDateLabel(selectedDate))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.free) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('free')">💸 ${esc(t("filters.free"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.treats) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('treats')">🍪 ${esc(t("filters.treats"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.stroller) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('stroller')">🚼 ${esc(t("filters.stroller"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.bedtime) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('bedtime')">🌙 ${esc(t("filters.bedtime"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.lowcrowd) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('lowcrowd')">😌 ${esc(t("filters.lowcrowd"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.schoolbreak) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('schoolbreak')">🎒 ${esc(t("filters.schoolbreak"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.afterxmas) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('afterxmas')">❄️ ${esc(t("filters.afterxmas"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.under15) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('under15')">💵 ${esc(t("filters.under15"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.late) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('late')">🌃 ${esc(t("filters.late"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.nocar) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('nocar')">🚆 ${esc(t("filters.nocar"))} <span aria-hidden="true">×</span></button>`);
  if (nearMeActive) pills.push(`<button class="af-pill" onclick="toggleNearMe()">📍 ${esc(userAreaLabel || t("filters.nearMe"))} <span aria-hidden="true">×</span></button>`);
  if (filterFlags.indoor) pills.push(`<button class="af-pill" onclick="toggleFilterFlag('indoor')">☔ ${esc(t("filters.indoor"))} <span aria-hidden="true">×</span></button>`);
  if (activeVibe !== "ALL" && getCatLabel(activeVibe)) {
    pills.push(`<button class="af-pill" onclick="setVibe('ALL')">${esc(getCatLabel(activeVibe))} <span aria-hidden="true">×</span></button>`);
  }
  if (zone !== "ALL") {
    pills.push(`<button class="af-pill" onclick="document.getElementById('zoneFilter').value='ALL'; renderEvents();">🚗 ${esc(t("filters.minsRange", { zone }))} <span aria-hidden="true">×</span></button>`);
  }
  if (q) {
    pills.push(`<button class="af-pill" onclick="document.getElementById('searchInput').value=''; syncFiltersToUrl(); renderEvents();">🔍 "${esc(q)}" <span aria-hidden="true">×</span></button>`);
  }
  if (stormOnly) {
    pills.push(`<button class="af-pill" onclick="toggleStormAffectedFilter()">⛈️ ${esc(t("storm.chipAffected"))} <span aria-hidden="true">×</span></button>`);
  }
  if (showPast) {
    pills.push(`<button class="af-pill" onclick="toggleShowPast()">${esc(t("filters.includingPast"))} <span aria-hidden="true">×</span></button>`);
  }
  if (showCanceled) {
    pills.push(`<button class="af-pill" onclick="toggleShowCanceled()">${esc(t("filters.includingCanceled"))} <span aria-hidden="true">×</span></button>`);
  }

  if (!pills.length) {
    strip.classList.add("hidden");
    strip.innerHTML = "";
    return;
  }
  strip.classList.remove("hidden");
  strip.innerHTML = `<span class="af-label">${esc(t("explore.showingPrefix"))}</span>${pills.join("")}<button class="af-clear" onclick="clearAllFilters()">${esc(t("explore.clearAll"))}</button>`;
}

function renderEvents(preserveLimit = false) {
  if (!preserveLimit) visibleEventsLimit = EVENTS_PAGE_SIZE;
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  const zone = document.getElementById("zoneFilter").value;
  const pickedDateObj = selectedDate ? parseLocalDate(selectedDate) : null;

  const hasActiveFilter = activeSeason !== "ALL" || activeSeasonSub !== "ALL" || activeAudience !== "ALL" || activeVibe !== "ALL" || Object.values(filterFlags).some(Boolean) || !!selectedDate || nearMeActive || q !== "" || zone !== "ALL" || showPast || showCanceled || stormOnly;
  syncFilterControlsUI();
  renderHolidayOpenBar();
  renderHolidayDayCallout();
  renderActiveFiltersStrip(q, zone);

  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  let hiddenCanceledCount = 0;
  const filtered = allEvents.filter(ev => {
    if (!showPast && !pickedDateObj && isPastEvent(ev)) return false;
    if (!showCanceled && isCanceledEvent(ev)) {
      hiddenCanceledCount++;
      return false;
    }
    if (stormOnly && !isStormAffectedEvent(ev)) return false;

    if (!matchesSeason(ev)) return false;
    if (!matchesSeasonSub(ev)) return false;
    if (!matchesAudience(ev)) return false;

    const blob = `${ev.Title} ${ev.City} ${ev.Category} ${ev.Audience_Vibe} ${ev.Insider_Tip} ${ev.Parking_Details} ${ev.Sponsor || ""} ${ev.Cultural_Tags || ""} ${ev.Holiday_Season || ""}`.toLowerCase();
    if (q && !blob.includes(q)) return false;
    if (zone !== "ALL" && !(ev.Drive_Zone || "").includes(zone)) return false;

    if (pickedDateObj && !isHappeningOnDate(ev, pickedDateObj)) return false;
    if (pickedDateObj && selectedDate === orlIso && isPausedEvent(ev)) return false;
    if (filterFlags.fireworks && !isFireworksEvent(ev)) return false;
    if (filterFlags.tonight && !isHappeningTonight(ev)) return false;
    if (filterFlags.weekend && !isHappeningThisWeekend(ev)) return false;
    if (filterFlags.free && (ev.Price_Tier || "").toLowerCase() !== "free") return false;
    if (filterFlags.treats && !isFreeTreatsEvent(ev)) return false;
    if (filterFlags.stroller && !isStrollerOk(ev)) return false;
    if (filterFlags.bedtime && !isBedtimeFriendly(ev)) return false;
    if (filterFlags.lowcrowd && !isLowCrowd(ev)) return false;
    if (filterFlags.schoolbreak && !isSchoolBreakEvent(ev)) return false;
    if (filterFlags.afterxmas && !isOpenAfterChristmas(ev)) return false;
    if (filterFlags.under15 && !isUnder15Event(ev)) return false;
    if (filterFlags.late && !isOpenLate(ev)) return false;
    if (filterFlags.nocar && !isNoCarNeeded(ev)) return false;
    if (filterFlags.indoor && !isIndoorFriendly(ev)) return false;

    if (activeVibe === "PARADES" && !isParadeEvent(ev)) return false;
    if (activeVibe === "FAITH" && !isFaithEvent(ev)) return false;
    if (activeVibe === "CONCERTS" && !isConcertEvent(ev)) return false;
    if (activeVibe === "SANTA" && !isSantaEvent(ev)) return false;
    if (activeVibe === "ADVENTHEALTH" && !isAdventHealthEvent(ev)) return false;
    if (activeVibe === "SNOW" && !blob.includes("snow") && !blob.includes("ice!")) return false;
    if (activeVibe === "FRIENDS" && !isWithFriendsEvent(ev)) return false;
    if (activeVibe === "SENSORY" && !isSensoryFriendly(ev)) return false;
    if (activeVibe === "PICS" && !isPhotoSpot(ev)) return false;
    if (activeVibe === "DATE" && !blob.includes("date night")) return false;

    return true;
  });

  const freeCount = filtered.filter(e => (e.Price_Tier || "").toLowerCase() === "free").length;
  const noun = filtered.length === 1 ? t("explore.eventSingular") : t("explore.eventPlural");
  document.getElementById("resultCount").textContent = t("explore.resultsShown", { count: filtered.length, noun });
  document.getElementById("freeCounter").textContent = t("explore.freeCount", { count: freeCount });
  const canceledNoteEl = document.getElementById("canceledHiddenNote");
  if (canceledNoteEl) {
    if (!showCanceled && hiddenCanceledCount > 0) {
      canceledNoteEl.classList.remove("hidden");
      canceledNoteEl.innerHTML = t("explore.canceledHidden", { count: hiddenCanceledCount });
    } else {
      canceledNoteEl.classList.add("hidden");
      canceledNoteEl.innerHTML = "";
    }
  }
  const applyBtn = document.getElementById("filtersApplyBtn");
  if (applyBtn) applyBtn.textContent = t("filters.showCountEvents", { count: filtered.length, noun });
  const filtersEl = document.getElementById("filtersModal");
  if (filtersEl && filtersEl.classList.contains("open")) {
    updateFilterSheetCounts();
    renderSeasonSubBar();
  }

  const activeToggleCount = Object.values(filterFlags).reduce((n, v) => n + (v ? 1 : 0), 0) + (selectedDate ? 1 : 0);
  const stacked = (activeToggleCount + (activeVibe !== "ALL" ? 1 : 0)) > 1;
  document.getElementById("mainFeedHeading").textContent =
    stacked ? t("explore.headingMatching") :
    stormOnly ? t("storm.headingAffected") :
    filterFlags.fireworks ? tDef("explore.headingFireworks", "🎆 Fireworks & Drone Shows") :
    selectedDate === "2026-12-25" ? tDef("holidayOpen.headingXmasDay", "🎁 Verified Open on Christmas Day (Fri, Dec 25)") :
    selectedDate === "2026-12-24" ? tDef("holidayOpen.headingXmasEve", "🎄 Open on Christmas Eve (Thu, Dec 24)") :
    selectedDate === "2026-12-31" ? tDef("holidayOpen.headingNyeDate", "🎆 Happening on New Year's Eve (Thu, Dec 31)") :
    selectedDate === "2027-01-01" ? tDef("holidayOpen.headingNewYearsDay", "🥂 Open on New Year's Day (Fri, Jan 1)") :
    (selectedDate && selectedDate === orlIso) ? tDef("holidayOpen.headingToday", "✨ Happening Today ({date})", { date: formatShortDateLabel(selectedDate) }) :
    selectedDate ? t("explore.headingOnDate", { date: formatShortDateLabel(selectedDate) }) :
    activeSeason === "NYE" && activeSeasonSub === "NOON" ? t("explore.headingNyeNoon") :
    activeSeason === "NYE" && activeSeasonSub === "MIDNIGHT" ? t("explore.headingNyeMidnight") :
    activeSeason === "NYE" && activeToggleCount === 0 && activeVibe === "ALL" && activeAudience === "ALL" ? t("explore.headingNye") :
    activeSeason === "REYES" && activeToggleCount === 0 && activeVibe === "ALL" && activeAudience === "ALL" ? t("explore.headingReyes") :
    filterFlags.weekend ? t("explore.headingWeekend") :
    activeVibe === "ADVENTHEALTH" ? t("explore.headingAdventHealth") :
    activeVibe === "SANTA" ? t("explore.headingSanta") :
    activeVibe === "PARADES" ? t("explore.headingParades") :
    activeVibe === "FAITH" ? t("explore.headingFaith") :
    activeVibe === "CONCERTS" ? t("explore.headingConcerts") :
    activeVibe === "SENSORY" ? t("explore.headingSensory") :
    activeVibe === "FRIENDS" ? t("explore.headingFriends") :
    activeVibe === "SNOW" ? t("explore.headingSnow") :
    filterFlags.tonight ? t("explore.headingTonight") :
    filterFlags.free ? t("explore.headingFree") :
    filterFlags.stroller ? t("explore.headingStroller") :
    filterFlags.bedtime ? t("explore.headingBedtime") :
    filterFlags.lowcrowd ? t("explore.headingLowCrowd") :
    filterFlags.treats ? t("explore.headingTreats") :
    filterFlags.schoolbreak ? t("explore.headingSchoolBreak") :
    filterFlags.under15 ? t("explore.headingUnder15") :
    filterFlags.late ? t("explore.headingLate") :
    filterFlags.nocar ? t("explore.headingNoCar") :
    filterFlags.indoor ? t("explore.headingIndoor") :
    activeAudience === "TEENS" ? t("explore.headingTeensMode") :
    activeAudience === "FAMILY" ? t("explore.headingFamilyMode") :
    hasActiveFilter ? t("explore.headingMatching") : t("explore.headingDefault");

  const grid = document.getElementById("eventsGrid");
  const loadMore = document.getElementById("loadMoreWrap");
  if (!filtered.length) {
    grid.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:32px 16px; background:var(--surface); border:1px solid var(--border); border-radius:18px;">
        <p style="font-weight:700; margin-bottom:6px;">${esc(t("explore.emptyTitle"))}</p>
        <p style="font-size:0.84rem; color:var(--muted); margin-bottom:14px;">${esc(t("explore.emptyDesc"))}</p>
        <button class="btn btn-gold" onclick="clearAllFilters()">${esc(t("explore.emptyClearBtn"))}</button>
      </div>`;
    if (loadMore) { loadMore.classList.add("hidden"); loadMore.innerHTML = ""; }
    if (eventsViewMode === "map") renderEventsMap([]);
    return;
  }

  const seasonPriorityCmp = (a, b) => {
    if (selectedDate === "2026-12-25") {
      const pa = (EVENT_HOLIDAY_RULES[a.ID] && EVENT_HOLIDAY_RULES[a.ID].priority25) || 4;
      const pb = (EVENT_HOLIDAY_RULES[b.ID] && EVENT_HOLIDAY_RULES[b.ID].priority25) || 4;
      if (pa !== pb) return pa - pb;
    } else if (selectedDate === "2026-12-31" || activeSeason === "NYE") {
      const ad = isDedicatedNyeEvent(a) ? 0 : 1;
      const bd = isDedicatedNyeEvent(b) ? 0 : 1;
      if (ad !== bd) return ad - bd;
    } else if (activeSeason === "REYES") {
      const ad = isDedicatedReyesEvent(a) ? 0 : 1;
      const bd = isDedicatedReyesEvent(b) ? 0 : 1;
      if (ad !== bd) return ad - bd;
    }
    return 0;
  };

  if ((activeSort === "distance" || nearMeActive) && userLocation) {
    filtered.sort((a, b) => (getEventDistanceMiles(a) ?? 999) - (getEventDistanceMiles(b) ?? 999));
  } else if (activeSort === "free") {
    filtered.sort((a, b) => {
      const af = (a.Price_Tier || "").toLowerCase() === "free" ? 0 : 1;
      const bf = (b.Price_Tier || "").toLowerCase() === "free" ? 0 : 1;
      return (af - bf) || seasonPriorityCmp(a, b) || compareEventsSmart(a, b);
    });
  } else if (activeSort === "late") {
    filtered.sort((a, b) => {
      const al = isOpenLate(a) ? 0 : 1;
      const bl = isOpenLate(b) ? 0 : 1;
      return (al - bl) || seasonPriorityCmp(a, b) || compareEventsSmart(a, b);
    });
  } else {
    filtered.sort((a, b) => seasonPriorityCmp(a, b) || compareEventsSmart(a, b));
  }
  if (eventsViewMode === "map") {
    renderEventsMap(filtered);
  }

  const slice = filtered.slice(0, visibleEventsLimit);
  grid.innerHTML = slice.map((ev, idx) =>
    buildEventCardHtml(ev).replace(
      '<article class="event-card',
      `<article class="event-card" style="--card-delay:${Math.min(idx, 12) * 20}ms;"`
    )
  ).join("");

  if (loadMore) {
    const remaining = filtered.length - slice.length;
    if (remaining > 0 && eventsViewMode === "list") {
      const nextBatch = Math.min(EVENTS_PAGE_SIZE, remaining);
      loadMore.classList.remove("hidden");
      loadMore.innerHTML = `
        <span class="load-more-meta">${esc(t("explore.showingOf", { shown: slice.length, total: filtered.length, noun }))}</span>
        <div class="load-more-actions">
          <button type="button" class="btn btn-gold" onclick="showMoreEvents()">${esc(t("explore.showMore", { count: nextBatch }))}</button>
          <button type="button" class="btn btn-link" onclick="showAllEvents()">${esc(t("explore.showAll", { count: filtered.length }))}</button>
        </div>
      `;
    } else {
      loadMore.classList.add("hidden");
      loadMore.innerHTML = "";
    }
  }
}

let activeSpinMode = "ANY";
let lastSpinId = "";

function setSpinMode(mode) {
  activeSpinMode = mode;
  document.querySelectorAll(".spin-mode-btn").forEach(b => {
    const isAct = b.id === "spinMode-" + mode;
    b.classList.toggle("active", isAct);
    b.setAttribute("aria-pressed", String(isAct));
  });
  surpriseMe(true);
}

function surpriseMe(keepOpen = false) {
  trackFeature("surprise-spin", "🎲 Feature: Surprise Me");
  triggerHaptic(20);
  const seasonUpcoming = allEvents.filter(e =>
    !isPastEvent(e) && !isCanceledEvent(e) && !isPausedEvent(e) &&
    matchesAudience(e) &&
    (activeSeason === "ALL" || matchesSeason(e))
  );
  const upcoming = seasonUpcoming.length
    ? seasonUpcoming
    : allEvents.filter(e => !isPastEvent(e) && !isCanceledEvent(e) && !isPausedEvent(e) && matchesAudience(e));
  const isFree = e => (e.Price_Tier || "").toLowerCase() === "free";
  const wetNight = isRainingNow || tonightRainChance >= 40;
  const preferIndoor = list => {
    if (!wetNight) return list;
    const dry = list.filter(isIndoorFriendly);
    return dry.length ? dry : list;
  };

  let pool = upcoming;
  let title = t("modals.surprise.title");
  let tagText = "";

  if (activeSpinMode === "SQUAD") {
    pool = preferIndoor(upcoming.filter(isWithFriendsEvent));
    title = t("modals.surprise.pickSquad");
    tagText = t("modals.surprise.tagSquad");
  } else if (activeSpinMode === "DATE") {
    pool = preferIndoor(upcoming.filter(e => `${e.Audience_Vibe} ${e.Title} ${e.Category}`.toLowerCase().includes("date night")));
    title = t("modals.surprise.pickDate");
    tagText = t("modals.surprise.tagDate");
  } else if (activeSpinMode === "BROKE") {
    pool = preferIndoor(upcoming.filter(isFree));
    title = t("modals.surprise.pickBroke");
    tagText = "";
  } else if (activeSpinMode === "LATE") {
    pool = preferIndoor(upcoming.filter(isOpenLate));
    title = t("modals.surprise.pickLate");
    tagText = t("modals.surprise.tagLate");
  } else {
    pool = preferIndoor(upcoming.filter(e => isFree(e) && isHappeningTonight(e)));
    title = wetNight ? t("modals.surprise.pickRainy") : t("modals.surprise.pickTonight");
    tagText = t("modals.surprise.tagTonight");
    if (!pool.length) {
      pool = preferIndoor(upcoming.filter(isFree));
      tagText = "";
    }
  }

  if (!pool.length) {
    pool = preferIndoor(upcoming);
    tagText = "";
  }
  if (!pool.length) {
    showToast(t("toasts.noUpcomingToPick"));
    return;
  }

  // Avoid repeating the exact same card twice in a row when spinning
  const choices = pool.length > 1 ? pool.filter(e => e.ID !== lastSpinId) : pool;
  const pick = choices[Math.floor(Math.random() * choices.length)];
  lastSpinId = pick.ID;

  const isSaved = savedIds.includes(pick.ID);
  const mapsQuery = encodeURIComponent(`${pick.Title} ${pick.City} FL`);
  const vibeSearchQuery = encodeURIComponent(`${pick.Title.replace(/\(.*?\)/g, "").trim()} ${pick.City}`);
  const priceBadge = getPriceBadge(pick);
  document.getElementById("surpriseModalTitle").textContent = title;

  document.getElementById("surpriseContent").innerHTML = `
    <div class="spin-card-anim">
      <div style="margin-bottom:12px;">
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
          <span class="price-badge ${priceBadge.cls}">${esc(priceBadge.text)}</span>
          ${tagText ? `<span class="pill pill-season">${esc(tagText)}</span>` : ''}
          ${isOpenLate(pick) ? `<span class="pill pill-late">${esc(t("card.pillOpenLate"))}</span>` : ''}
          ${isNoCarNeeded(pick) ? `<span class="pill pill-nocar">${esc(t("card.pillNoCar"))}</span>` : ''}
        </div>
        <h4 style="font-family:'Fraunces',serif; font-size:1.3rem; margin-bottom:4px;">${esc(pick.Title)}</h4>
        <div style="font-size:0.84rem; color:var(--pine); font-weight:700; margin-bottom:8px;">📍 ${esc(pick.City)} • ${esc(formatFriendlyDateRange(pick.Start_Date, pick.End_Date))}</div>
        <div style="font-size:0.83rem; background:var(--surface-soft); padding:10px 12px; border-radius:12px; margin-bottom:10px; display:grid; gap:4px;">
          <div><strong>${esc(t("card.priceLabel"))}</strong> ${esc(pick.Admission_Cost)}</div>
          <div><strong>${esc(t("card.hoursBestLabel"))}</strong> ${esc(pick.Best_Time)}</div>
          <div><strong>${esc(t("card.parkingLabel"))}</strong> ${esc(pick.Parking_Details)}</div>
          <div style="color:var(--amber-text);"><strong>${esc(t("card.tipLabel"))}</strong> ${esc(pick.Insider_Tip)}</div>
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        ${isSaved
          ? `<button class="btn btn-save saved" onclick="closeModal('surpriseModal')">${esc(t("modals.surprise.alreadyInLineup"))}</button>`
          : `<button class="btn btn-save" onclick="toggleSave('${jsArg(pick.ID)}', this); closeModal('surpriseModal');">${esc(t("card.save"))}</button>`}
        <a class="vibe-pill-btn tiktok" href="https://www.tiktok.com/search?q=${vibeSearchQuery}" target="_blank" rel="noopener">🎬 TikTok ↗</a>
        <a class="vibe-pill-btn ig" href="https://www.instagram.com/explore/search/keyword/?q=${vibeSearchQuery}" target="_blank" rel="noopener">📸 IG ↗</a>
        <a class="btn btn-link" href="https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}" target="_blank" rel="noopener">${esc(t("plan.go"))}</a>
        <button class="btn btn-gold" onclick="surpriseMe(true)">${esc(t("modals.surprise.spinAgain"))}</button>
      </div>
    </div>
  `;
  if (!keepOpen) openModal("surpriseModal");
}

// Google Maps honors only ~3 waypoints on phones, so long loops are split into legs of up to 4 stops.
const MAX_STOPS_PER_LEG = 4;

function getStopOrder(stop) {
  const n = parseInt(String(stop.Best_Order_Stop || "").replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : 999;
}

function sortStops(stops) {
  const byDistance = nearMeActive && !!userLocation;
  return stops
    .map((s, i) => ({ s, i, dist: byDistance ? getLightDistanceMiles(s) : null }))
    .sort((a, b) => {
      if (byDistance) {
        const da = a.dist !== null ? a.dist : Infinity;
        const db = b.dist !== null ? b.dist : Infinity;
        if (da !== db) return da - db;
      }
      return (getStopOrder(a.s) - getStopOrder(b.s)) || (a.i - b.i);
    })
    .map(x => x.s);
}

// Turn sheet addresses into something Google can route to while keeping the city:
//   "4424 & 4564 New Broad St, Orlando, FL"          -> "4424 New Broad St, Orlando, FL"
//   "3640 Oak Vista Ln & 1752 W Cheryl Dr, Winter Park" -> "3640 Oak Vista Ln, Winter Park"
//   "Wekiva Blvd & Fox Hunt Trl, Longwood, FL"         -> unchanged (Google resolves intersections)
// Multi-street light crawl sub-stops so drivers get 1-tap multi-waypoint routes & individual street chips
const MULTI_STOP_LIGHTS = {
  "LGT-83": [
    { label: "House 1 • 11217 Rose Down Ct", addr: "11217 Rose Down Ct, Windermere, FL 34786" },
    { label: "House 2 • 2539 Carter Grove Cir", addr: "2539 Carter Grove Cir, Windermere, FL 34786" },
    { label: "House 3 • 2718 Carter Grove Cir", addr: "2718 Carter Grove Cir, Windermere, FL 34786" },
    { label: "House 4 • 1108 Main St", addr: "1108 Main St, Windermere, FL 34786" },
    { label: "House 5 • 808 Main St", addr: "808 Main St, Windermere, FL 34786" },
    { label: "House 6 • 406 Oakdale St", addr: "406 Oakdale St, Windermere, FL 34786" },
    { label: "House 7 • 511 Magnolia St", addr: "511 Magnolia St, Windermere, FL 34786" },
    { label: "House 8 • 620 Ridgewood Dr", addr: "620 Ridgewood Dr, Windermere, FL 34786" },
    { label: "House 9 • 7005 Horizon Cir", addr: "7005 Horizon Cir, Windermere, FL 34786" },
    { label: "House 10 • 2746 Park Royal Dr", addr: "2746 Park Royal Dr, Windermere, FL 34786" }
  ],
  "LGT-62": [
    { label: "Neely Nights • 1003 McKinnon Ave", addr: "1003 McKinnon Ave, Oviedo, FL 32765" },
    { label: "1039 Gore Dr (Santa Letters)", addr: "1039 Gore Dr, Oviedo, FL 32765" },
    { label: "1009 Cutoff Branch Ct", addr: "1009 Cutoff Branch Ct, Oviedo, FL 32765" },
    { label: "517 Oak St (90.1 FM)", addr: "517 Oak St, Oviedo, FL 32765", fm: true },
    { label: "726 S Lake Claire Cir", addr: "726 S Lake Claire Cir, Oviedo, FL 32765" },
    { label: "749 S Lake Claire Cir", addr: "749 S Lake Claire Cir, Oviedo, FL 32765" },
    { label: "Williams Show • 1037 Brielle Ave", addr: "1037 Brielle Ave, Oviedo, FL 32765" },
    { label: "1018 Corbin Ct", addr: "1018 Corbin Ct, Oviedo, FL 32765" }
  ],
  "LGT-64": [
    { label: "1502 Oakley St", addr: "1502 Oakley St, Orlando, FL 32806" },
    { label: "1204 Angeline Ave", addr: "1204 Angeline Ave, Orlando, FL 32807" },
    { label: "713 Adirondack Ave", addr: "713 Adirondack Ave, Orlando, FL 32807" },
    { label: "4700 Cranston Pl", addr: "4700 Cranston Pl, Orlando, FL 32812" },
    { label: "3727 Sarasota Ct (Rudolph Screen)", addr: "3727 Sarasota Ct, Orlando, FL 32812" },
    { label: "4502 Wheelhouse Ct", addr: "4502 Wheelhouse Ct, Orlando, FL 32812" },
    { label: "4901 Dorian Ave", addr: "4901 Dorian Ave, Belle Isle, FL 32812" },
    { label: "3028 Crystal Oak Ct", addr: "3028 Crystal Oak Ct, Orlando, FL 32806" },
    { label: "2643 Vine St", addr: "2643 Vine St, Orlando, FL 32806" }
  ],
  "LGT-30": [
    { label: "1104 Celebration Ave (Radio)", addr: "1104 Celebration Ave, Celebration, FL 34747", fm: true },
    { label: "1026 Maiden Terrace (Frozen)", addr: "1026 Maiden Terrace, Celebration, FL 34747" },
    { label: "821 Spring Park Loop (12 Days)", addr: "821 Spring Park Loop, Celebration, FL 34747" },
    { label: "618 Golfpark Dr", addr: "618 Golfpark Dr, Celebration, FL 34747" }
  ],
  "LGT-37": [
    { label: "4320 Meadowood St", addr: "4320 Meadowood St, Orlando, FL 32812" },
    { label: "4321 Meadowood St", addr: "4321 Meadowood St, Orlando, FL 32812" },
    { label: "4101 Summerwood Ave (91.3 FM)", addr: "4101 Summerwood Ave, Orlando, FL 32812", fm: true },
    { label: "4441 Tidewater Dr", addr: "4441 Tidewater Dr, Orlando, FL 32812" },
    { label: "4901 Dorian Ave", addr: "4901 Dorian Ave, Belle Isle, FL 32812" },
    { label: "5115 Monet Ave", addr: "5115 Monet Ave, Belle Isle, FL 32812" },
    { label: "3625 St Moritz St", addr: "3625 St Moritz St, Belle Isle, FL 32812" },
    { label: "3100 Cullen Lake Shore Dr", addr: "3100 Cullen Lake Shore Dr, Belle Isle, FL 32812" }
  ],
  "LGT-50": [
    { label: "6826 Forkmead Ln", addr: "6826 Forkmead Ln, Port Orange, FL 32128" },
    { label: "6854 Forkmead Ln", addr: "6854 Forkmead Ln, Port Orange, FL 32128" },
    { label: "6857 Forkmead Ln", addr: "6857 Forkmead Ln, Port Orange, FL 32128" },
    { label: "3539 Red Pontiac Dr", addr: "3539 Red Pontiac Dr, Port Orange, FL 32128" }
  ],
  "LGT-11": [
    { label: "659 Greene Dr", addr: "659 Greene Dr, Winter Park, FL 32792" },
    { label: "2437 Whitehall Cir", addr: "2437 Whitehall Cir, Winter Park, FL 32792" }
  ],
  "LGT-12": [
    { label: "3640 Oak Vista Ln", addr: "3640 Oak Vista Ln, Winter Park, FL 32792" },
    { label: "3681 Oak Vista Ln", addr: "3681 Oak Vista Ln, Winter Park, FL 32792" },
    { label: "1752 W Cheryl Dr", addr: "1752 W Cheryl Dr, Winter Park, FL 32792" },
    { label: "1760 W Cheryl Dr", addr: "1760 W Cheryl Dr, Winter Park, FL 32792" }
  ],
  "LGT-15": [
    { label: "9659 Castle Way Dr", addr: "9659 Castle Way Dr, Windermere, FL 34786" },
    { label: "2746 Park Royal Dr", addr: "2746 Park Royal Dr, Windermere, FL 34786" },
    { label: "2807 Windsor Hill Dr", addr: "2807 Windsor Hill Dr, Windermere, FL 34786" },
    { label: "2536 Park Royal Dr", addr: "2536 Park Royal Dr, Windermere, FL 34786" },
    { label: "9561 Crown Prince Ln", addr: "9561 Crown Prince Ln, Windermere, FL 34786" }
  ],
  "LGT-22": [
    { label: "680 Neile Ct", addr: "680 Neile Ct, Oviedo, FL 32765" },
    { label: "2754 Running Springs Loop", addr: "2754 Running Springs Loop, Oviedo, FL 32765" }
  ],
  "LGT-60": [
    { label: "Elf'N Edwards • 7324 Blue Jacket Pl W", addr: "7324 Blue Jacket Pl W, Winter Park, FL 32792" },
    { label: "659 Greene Dr", addr: "659 Greene Dr, Winter Park, FL 32792" },
    { label: "2437 Whitehall Cir", addr: "2437 Whitehall Cir, Winter Park, FL 32792" }
  ],
  "LGT-63": [
    { label: "274 Clearview Rd", addr: "274 Clearview Rd, Chuluota, FL 32766" },
    { label: "1200 Enderby Ct", addr: "1200 Enderby Ct, Chuluota, FL 32766" },
    { label: "252 Overlook Dr", addr: "252 Overlook Dr, Chuluota, FL 32766" }
  ],
  "LGT-91": [
    { label: "Twisted Show • 5155 Cape Hatteras Dr (91.3 FM)", addr: "5155 Cape Hatteras Dr, Clermont, FL 34714", fm: true },
    { label: "4911 Cape Hatteras Dr", addr: "4911 Cape Hatteras Dr, Clermont, FL 34714" },
    { label: "5508 Cape Hatteras Dr", addr: "5508 Cape Hatteras Dr, Clermont, FL 34714" }
  ],
  "LGT-09": [
    { label: "4424 New Broad St", addr: "4424 New Broad St, Orlando, FL 32814" },
    { label: "4564 New Broad St", addr: "4564 New Broad St, Orlando, FL 32814" }
  ],
  "LGT-77": [
    { label: "5234 Hammock Cir", addr: "5234 Hammock Cir, St. Cloud, FL 34771" },
    { label: "5409 Dove Cottage Ln", addr: "5409 Dove Cottage Ln, St. Cloud, FL 34771" }
  ],
  "LGT-53": [
    { label: "European Village • 101 Palm Harbor Pkwy", addr: "101 Palm Harbor Pkwy, Palm Coast, FL 32137" },
    { label: "Berkshire Ln (B-Section)", addr: "Berkshire Ln, Palm Coast, FL 32137" },
    { label: "Boston Ln (B-Section)", addr: "Boston Ln, Palm Coast, FL 32137" }
  ],
  "LGT-54": [
    { label: "St. Augustine Beach Pier • 350 A1A Beach Blvd", addr: "350 A1A Beach Blvd, St. Augustine, FL 32080" },
    { label: "Freeport Ln (Palm Coast)", addr: "Freeport Ln, Palm Coast, FL 32137" },
    { label: "Fulton Pl (Palm Coast)", addr: "Fulton Pl, Palm Coast, FL 32137" }
  ],
  "LGT-55": [
    { label: "Central Park • 975 Central Ave", addr: "975 Central Ave, Palm Coast, FL 32164" },
    { label: "Sexton Pl", addr: "Sexton Pl, Palm Coast, FL 32164" },
    { label: "Avalon Ave (Flagler Beach)", addr: "Avalon Ave, Flagler Beach, FL 32136" },
    { label: "Osprey Dr (Flagler Beach)", addr: "Osprey Dr, Flagler Beach, FL 32136" }
  ]
};

function getLightSubStops(stop) {
  if (!stop) return [];
  const rid = String(stop.Route_ID || "").trim();
  if (rid && MULTI_STOP_LIGHTS[rid]) return MULTI_STOP_LIGHTS[rid];
  // Fallback: auto-detect future Sheet rows listing two house numbers separated by "&" (e.g. "123 Oak St & 456 Pine Rd, City, FL")
  const raw = String(stop.Street_Address || "").trim();
  const m = raw.match(/^(\d+\s+[^&,]+?)\s*&\s*(\d+\s+[^,]+)(,.*)$/);
  if (m) {
    const tail = m[3] || "";
    return [
      { label: m[1].trim(), addr: `${m[1].trim()}${tail}` },
      { label: m[2].trim(), addr: `${m[2].trim()}${tail}` }
    ];
  }
  return [];
}

function buildSingleStopMapsUrl(addr) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr || "Orlando, FL")}&travelmode=driving`;
}

function buildMultiStopMapsUrl(subStops) {
  if (!Array.isArray(subStops) || !subStops.length) return "https://www.google.com/maps/search/?api=1&query=Orlando+FL";
  if (subStops.length === 1) return buildSingleStopMapsUrl(subStops[0].addr);
  const destination = encodeURIComponent(subStops[subStops.length - 1].addr);
  const waypoints = subStops.slice(0, -1).map(s => encodeURIComponent(s.addr)).join("%7C");
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&waypoints=${waypoints}&travelmode=driving`;
}

function subStopKey(routeId, idx) {
  return `${routeId}::${idx}`;
}

function toggleSubStopVisited(routeId, idx) {
  const key = subStopKey(routeId, idx);
  if (checkedSubStops.includes(key)) {
    checkedSubStops = checkedSubStops.filter(k => k !== key);
  } else {
    checkedSubStops.push(key);
  }
  store.set("cfl_sub_stops_2026", JSON.stringify(checkedSubStops));
  renderLights();
}

function markSubStopVisited(routeId, idx) {
  const key = subStopKey(routeId, idx);
  if (!checkedSubStops.includes(key)) {
    checkedSubStops.push(key);
    store.set("cfl_sub_stops_2026", JSON.stringify(checkedSubStops));
    setTimeout(() => renderLights(), 120);
  }
}

function buildLightSocialLinks(stop) {
  const rawName = String((stop && stop.Display_Name) || "")
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const addrParts = String((stop && stop.Street_Address) || "").split(",").map(p => p.trim()).filter(Boolean);
  const city = addrParts.length >= 2 ? addrParts[addrParts.length - 2].replace(/\bFL\b.*$/i, "").trim() : "Orlando";
  const hasLightWord = /light|christmas|holiday|xmas/i.test(rawName);
  const queryText = [
    rawName,
    rawName.toLowerCase().includes(city.toLowerCase()) ? "" : city,
    hasLightWord ? "" : "christmas lights"
  ].filter(Boolean).join(" ").trim();
  const q = encodeURIComponent(queryText || "Orlando christmas lights");
  return {
    tiktokUrl: (stop && stop.TikTok_URL) ? stop.TikTok_URL : `https://www.tiktok.com/search?q=${q}`,
    igUrl: (stop && stop.IG_URL) ? stop.IG_URL : `https://www.instagram.com/explore/search/keyword/?q=${q}`
  };
}

function routableAddress(addr) {
  const a = String(addr || "").trim();
  const m = a.match(/^([^&,]+?)\s*&\s*([^,]+)(,.*)?$/);
  if (!m) return a;
  const left = m[1].trim(), right = m[2].trim(), tail = m[3] || "";
  if (/^\d+$/.test(left)) return `${left} ${right.replace(/^\d+\s+/, "")}${tail}`;
  if (/^\d+\s/.test(left)) return `${left}${tail}`;
  return a;
}

function buildClusterRouteLegs(sortedStops) {
  const addrs = sortedStops.map(s => routableAddress(s.Street_Address)).filter(Boolean);
  if (addrs.length <= 1) {
    return [{ from: 1, to: 1, url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addrs[0] || "Orlando FL")}` }];
  }
  const legs = [];
  for (let i = 0; i < addrs.length; i += MAX_STOPS_PER_LEG) {
    const chunk = addrs.slice(i, i + MAX_STOPS_PER_LEG);
    let url;
    if (chunk.length === 1) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(chunk[0])}&travelmode=driving`;
    } else {
      const destination = encodeURIComponent(chunk[chunk.length - 1]);
      const waypoints = chunk.slice(0, -1).map(a => encodeURIComponent(a)).join("%7C");
      url = `https://www.google.com/maps/dir/?api=1&destination=${destination}&waypoints=${waypoints}&travelmode=driving`;
    }
    legs.push({ from: i + 1, to: i + chunk.length, url });
  }
  return legs;
}

function getCompletedClusters() {
  const groups = {};
  allLights.forEach(item => {
    const key = item.Cluster_Name || "Central Florida Displays";
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });
  return Object.entries(groups)
    .filter(([_, stops]) => stops.length > 0 && stops.every(s => stampedStops.includes(s.Route_ID)))
    .map(([cluster]) => cluster);
}

function toggleStamp(routeId, clusterName, btnEl = null) {
  const already = stampedStops.includes(routeId);
  const beforeComplete = getCompletedClusters().includes(clusterName);
  let cx = null, cy = null;
  if (!already && btnEl && typeof btnEl.getBoundingClientRect === "function") {
    const rect = btnEl.getBoundingClientRect();
    cx = rect.left + rect.width / 2;
    cy = rect.top + rect.height / 2;
  }
  stampedStops = already ? stampedStops.filter(x => x !== routeId) : [...stampedStops, routeId];
  store.set("cfl_stamped_stops_2026", JSON.stringify(stampedStops));
  triggerHaptic(15);
  renderLights();

  const afterComplete = getCompletedClusters().includes(clusterName);
  if (!beforeComplete && afterComplete) {
    trackFeature("lights-route-complete", "🏆 Lights: Completed Route");
    fireConfetti(null, null, 56);
    showToast(t("toasts.routeComplete", { cluster: clusterName }));
  } else if (!already) {
    trackFeature("lights-stamp", "✅ Lights: Stamped Stop");
    fireConfetti(cx, cy, 22);
  }
}

let fmOnlyActive = false;
let favLightsOnlyActive = false;
let showEndedLights = false;
let favoriteLights = store.getJSON("cfl_fav_lights_2026", []);

function isFmSyncedLight(stop) {
  const fm = String(stop.FM_Radio_Station || "").toLowerCase();
  return fm.includes("fm") || fm.includes("synced");
}

function toggleFmOnly() {
  fmOnlyActive = !fmOnlyActive;
  const btn = document.getElementById("toggle-FMONLY");
  if (btn) {
    btn.classList.toggle("active", fmOnlyActive);
    btn.setAttribute("aria-pressed", String(fmOnlyActive));
  }
  renderLights();
  if (lightsViewMode === "map") renderLightsMap();
}

function toggleFavLightsOnly() {
  favLightsOnlyActive = !favLightsOnlyActive;
  const btn = document.getElementById("toggle-FAVLIGHTS");
  if (btn) {
    btn.classList.toggle("active", favLightsOnlyActive);
    btn.setAttribute("aria-pressed", String(favLightsOnlyActive));
  }
  renderLights();
  if (lightsViewMode === "map") renderLightsMap();
}

function toggleFavLight(routeId) {
  if (!routeId) return;
  const already = favoriteLights.includes(routeId);
  favoriteLights = already ? favoriteLights.filter(x => x !== routeId) : [...favoriteLights, routeId];
  store.set("cfl_fav_lights_2026", JSON.stringify(favoriteLights));
  triggerHaptic(12);
  renderLights();
  if (lightsViewMode === "map") renderLightsMap();
  if (!already) showToast(t("toasts.savedFavoriteLight"));
}

function getFilteredLights() {
  return allLights.filter(s => {
    if (!showEndedLights && getLightEndInfo(s).ended) return false;
    if (fmOnlyActive && !isFmSyncedLight(s)) return false;
    if (favLightsOnlyActive && !favoriteLights.includes(s.Route_ID)) return false;
    return true;
  });
}

// End_Date (YYYY-MM-DD, optional) = last night the display runs. Blank = dates not published, never hidden.
function getLightEndInfo(s) {
  const end = parseLocalDate(String((s && s.End_Date) || "").trim());
  if (!end) return { known: false, ended: false, daysLeft: null, end: null };
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  const today = (orlIso && parseLocalDate(orlIso)) || (() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  })();
  const daysLeft = Math.round((end - today) / 86400000);
  return { known: true, ended: daysLeft < 0, daysLeft, end };
}

function formatLightEndDate(d) {
  const lang = typeof I18N !== "undefined" ? I18N.getLanguage() : "en";
  const loc = lang === "ht" ? "fr" : lang;
  try { return d.toLocaleDateString(loc, { month: "short", day: "numeric" }); }
  catch (e) { return d.toLocaleDateString("en", { month: "short", day: "numeric" }); }
}

function lightEndBadgeHtml(s) {
  const info = getLightEndInfo(s);
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "2026-12-21";
  if (!info.known) {
    if (orlIso >= "2026-12-26" && orlIso <= "2027-01-03") {
      return `<span class="light-end-badge still-lit">${esc(tDef("lights.stillLitWeek", "✨ Still lit this week"))}</span>`;
    }
    return "";
  }
  const date = formatLightEndDate(info.end);
  if (info.ended) return `<span class="light-end-badge ended">${esc(t("lights.endedBadge"))}</span>`;
  if (info.daysLeft === 0) return `<span class="light-end-badge last">${esc(t("lights.lastNight"))}</span>`;
  if (orlIso >= "2026-12-26" && info.daysLeft >= 2) {
    return `<span class="light-end-badge still-lit">${esc(tDef("lights.stillLitThru", "✨ Still lit thru {date}", { date }))}</span>`;
  }
  if (info.daysLeft <= 3) return `<span class="light-end-badge soon">${esc(t("lights.endsSoon", { date }))}</span>`;
  return `<span class="light-end-badge">${esc(t("lights.endsThru", { date }))}</span>`;
}

function toggleShowEndedLights() {
  showEndedLights = !showEndedLights;
  renderLights();
  if (lightsViewMode === "map") renderLightsMap();
}

// Christmas Week / New Year's Light Drives Weather & Final-Nights note
const LIGHTS_STORM_WINDOW = { start: "2026-12-21", end: "2026-12-25" };
const LIGHTS_NYE_WINDOW = { start: "2026-12-29", end: "2027-01-06" };
function renderLightsStormNote() {
  const el = document.getElementById("lightsStormNote");
  if (!el) return;
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || toLocalIsoDate(new Date());
  if (orlIso >= LIGHTS_STORM_WINDOW.start && orlIso <= LIGHTS_STORM_WINDOW.end) {
    el.classList.remove("hidden");
    el.innerHTML = `
      <details class="lights-storm-details">
        <summary class="lights-storm-summary">
          <strong>${esc(t("lights.stormNoteTitle"))}</strong>
          <span aria-hidden="true">▾</span>
        </summary>
        <div class="lights-storm-expand">
          <span>${esc(t("lights.stormNoteBody"))}</span>
          <button type="button" class="storm-action-btn" onclick="onWeatherClick()">${esc(t("storm.btnForecast"))}</button>
        </div>
      </details>`;
    return;
  }
  if (orlIso >= LIGHTS_NYE_WINDOW.start && orlIso <= LIGHTS_NYE_WINDOW.end) {
    el.classList.remove("hidden");
    el.innerHTML = `
      <details class="lights-storm-details">
        <summary class="lights-storm-summary">
          <strong>${esc(tDef("lights.nyeNoteTitle", "✨ 34 Displays Still Lit in 2027! (7 Final Night Tonight Jan 1)"))}</strong>
          <span aria-hidden="true">▾</span>
        </summary>
        <div class="lights-storm-expand">
          <span>${esc(tDef("lights.nyeNoteBody", "Crisp, clear 0% rain New Year's weekend (42°–46°F tonight — bring hot cocoa!). Tonight (Jan 1) is the FINAL NIGHT for Lake Nona Lights, Cross Christmas, Mount Dora & 4 more stops, while 12+ verified displays (Winter Park, Winter Garden, Cranes Roost, Lake Eola, LaPrada & St. Augustine) keep shining Jan 2–18!"))}</span>
          <button type="button" class="storm-action-btn" onclick="openCoffeeModal({ triggerEl: this })">${esc(t("coffee.btnCozyCafe"))}</button>
        </div>
      </details>`;
    return;
  }
  el.classList.add("hidden");
  el.innerHTML = "";
}

function renderLightsSummary() {
  const banner = document.getElementById("lightsSummaryBanner");
  if (!banner) return;
  const totalStops = allLights.length;
  const totalStamped = allLights.filter(s => stampedStops.includes(s.Route_ID)).length;
  const totalRoutes = new Set(allLights.map(s => s.Cluster_Name || "Central Florida Displays")).size;
  const completedRoutes = getCompletedClusters().length;
  const favCount = allLights.filter(s => favoriteLights.includes(s.Route_ID)).length;
  const pct = totalStops ? Math.round((totalStamped / totalStops) * 100) : 0;

  const favBtn = document.getElementById("toggle-FAVLIGHTS");
  if (favBtn) {
    favBtn.innerHTML = `<span aria-hidden="true">⭐</span> ${esc(t("lights.favorites"))}${favCount ? ` (${favCount})` : ""}`;
  }

  const favNoun = favCount === 1 ? t("lights.favoriteSingular") : t("lights.favoritePlural");
  banner.innerHTML = `
    <div class="lights-summary-top">
      <div class="lights-summary-stats">
        <span>🎄 <span class="stat-accent">${totalStamped}/${totalStops}</span> ${esc(t("lights.displaysStamped"))}</span>
        <span>🏆 <span class="stat-accent">${completedRoutes}/${totalRoutes}</span> ${esc(t("lights.routesComplete"))}</span>
        <span>⭐ <span class="stat-accent">${favCount}</span> ${esc(favNoun)}</span>
      </div>
      <span style="font-size:0.76rem; font-weight:800; color:var(--amber-text);">${esc(t("lights.seasonProgress", { pct }))}</span>
    </div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
  `;
}

function estimateDriveMinutes(straightMiles) {
  const roadMiles = Math.max(0.2, straightMiles * 1.25);
  const mph = straightMiles > 18 ? 46 : straightMiles > 6 ? 32 : 24;
  return Math.max(2, Math.round((roadMiles / mph) * 60));
}

function findNearestLightStop(ev, maxMiles = 20) {
  if (!ev || !allLights.length) return null;
  const [eLat, eLng] = getEventCoords(ev);
  let best = null;
  for (const s of allLights) {
    const [sLat, sLng] = getLightCoords(s);
    const miles = haversineMiles(eLat, eLng, sLat, sLng);
    if (miles <= maxMiles && (!best || miles < best.miles)) {
      best = {
        stop: s,
        cluster: s.Cluster_Name || "Central Florida Displays",
        miles,
        mins: estimateDriveMinutes(miles)
      };
    }
  }
  return best;
}

function findNearestLightClusterForCoords(lat, lon, maxMiles = 35) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !allLights.length) return null;
  let bestStop = null;
  let bestMiles = Infinity;
  for (const s of allLights) {
    const [sLat, sLng] = getLightCoords(s);
    const miles = haversineMiles(lat, lon, sLat, sLng);
    if (miles < bestMiles) {
      bestMiles = miles;
      bestStop = s;
    }
  }
  if (!bestStop || bestMiles > maxMiles) return null;
  const cluster = bestStop.Cluster_Name || "Central Florida Displays";
  const clusterStops = sortStops(allLights.filter(s => (s.Cluster_Name || "Central Florida Displays") === cluster));
  const fmCount = clusterStops.filter(isFmSyncedLight).length;
  const photoUrl = (clusterStops.find(s => s.Photo_URL && s.Photo_URL.trim()) || {}).Photo_URL || "";
  const destAddr = routableAddress(bestStop.Street_Address) || bestStop.Display_Name;
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destAddr)}&travelmode=driving`;
  return {
    cluster,
    leadStop: bestStop,
    stops: clusterStops,
    fmCount,
    photoUrl,
    miles: bestMiles,
    mins: estimateDriveMinutes(bestMiles),
    mapsUrl
  };
}

// --- Collapsible Light Drive Sections & Resume-Where-You-Left-Off State ---
let openLightClusters = (() => {
  const saved = store.getJSON("cfl_open_light_clusters_2026", null);
  return Array.isArray(saved) ? saved : null;
})();
let lastLightStop = (() => {
  const saved = store.getJSON("cfl_last_light_stop_2026", null);
  return (saved && saved.cluster) ? saved : null;
})();
let _lightsToggleListenerBound = false;

function saveOpenLightClusters(arr) {
  openLightClusters = Array.isArray(arr) ? arr : [];
  store.set("cfl_open_light_clusters_2026", JSON.stringify(openLightClusters));
}

function ensureLightClusterOpen(clusterName) {
  if (!clusterName) return;
  const current = Array.isArray(openLightClusters) ? [...openLightClusters] : [];
  if (!current.includes(clusterName)) {
    current.push(clusterName);
    saveOpenLightClusters(current);
  }
}

function rememberLastLightStop(clusterName, routeId, displayName) {
  if (!clusterName) return;
  lastLightStop = {
    cluster: clusterName,
    routeId: routeId || "",
    displayName: displayName || clusterName,
    ts: Date.now()
  };
  store.set("cfl_last_light_stop_2026", JSON.stringify(lastLightStop));
  ensureLightClusterOpen(clusterName);
  syncLightsQuickBar();
  // Highlight the newly opened stop without forcing a full DOM rebuild while navigating away
  document.querySelectorAll("#lightsContainer .stop-row.is-last-stop").forEach(el => el.classList.remove("is-last-stop"));
  if (routeId) {
    const row = Array.from(document.querySelectorAll("#lightsContainer .stop-row")).find(el => el.dataset.routeId === routeId);
    if (row) row.classList.add("is-last-stop");
  }
}

function syncLightsQuickBar() {
  const toggleBtn = document.getElementById("lightsToggleAllBtn");
  const container = document.getElementById("lightsContainer");
  if (toggleBtn && container) {
    const items = Array.from(container.querySelectorAll(":scope > details.route-accordion"));
    const allOpen = items.length > 0 && items.every(d => d.open);
    toggleBtn.setAttribute("aria-expanded", String(allOpen));
    toggleBtn.classList.toggle("hidden", items.length === 0);
  }
  const resumeBtn = document.getElementById("lightsResumeBtn");
  if (resumeBtn) {
    if (lastLightStop && lastLightStop.cluster) {
      const label = lastLightStop.displayName || lastLightStop.cluster;
      const shortLabel = label.length > 26 ? `${label.slice(0, 25)}…` : label;
      resumeBtn.textContent = `↩ ${t("lights.resumeStop", { name: shortLabel })}`;
      resumeBtn.title = label;
      resumeBtn.classList.remove("hidden");
    } else {
      resumeBtn.classList.add("hidden");
    }
  }
}

function toggleAllLightClusters() {
  const container = document.getElementById("lightsContainer");
  const toggleBtn = document.getElementById("lightsToggleAllBtn");
  if (!container) return;
  const items = Array.from(container.querySelectorAll(":scope > details.route-accordion"));
  if (!items.length) return;
  const expand = toggleBtn ? toggleBtn.getAttribute("aria-expanded") !== "true" : items.some(d => !d.open);
  items.forEach(d => { d.open = expand; });
  saveOpenLightClusters(expand ? items.map(d => d.dataset.cluster).filter(Boolean) : []);
  syncLightsQuickBar();
}

function resumeLastLightStop() {
  if (!lastLightStop || !lastLightStop.cluster) return;
  jumpToLightCluster(lastLightStop.cluster, lastLightStop.routeId || "");
}

function bindLightsAccordionEvents() {
  if (_lightsToggleListenerBound) return;
  const container = document.getElementById("lightsContainer");
  if (!container) return;
  _lightsToggleListenerBound = true;
  // toggle does not bubble, hence capture (per Modern Web Guidance)
  container.addEventListener("toggle", (event) => {
    const el = event.target;
    if (!(el instanceof HTMLDetailsElement) || !el.matches("details.route-accordion")) return;
    const openNames = Array.from(container.querySelectorAll(":scope > details.route-accordion[open]"))
      .map(d => d.dataset.cluster)
      .filter(Boolean);
    saveOpenLightClusters(openNames);
    syncLightsQuickBar();
  }, { capture: true });
}

function jumpToLightCluster(clusterName, focusRouteId = "") {
  if (!clusterName) return;
  const evModal = document.getElementById("eventDetailModal");
  if (evModal && evModal.classList.contains("open")) closeModal("eventDetailModal");
  let rerenderLights = false;
  if (favLightsOnlyActive) {
    favLightsOnlyActive = false;
    const fb = document.getElementById("toggle-FAVLIGHTS");
    if (fb) { fb.classList.remove("active"); fb.setAttribute("aria-pressed", "false"); }
    rerenderLights = true;
  }
  if (fmOnlyActive) {
    const hasFm = allLights.some(s => (s.Cluster_Name || "Central Florida Displays") === clusterName && isFmSyncedLight(s));
    if (!hasFm) {
      fmOnlyActive = false;
      const mb = document.getElementById("toggle-FMONLY");
      if (mb) { mb.classList.remove("active"); mb.setAttribute("aria-pressed", "false"); }
      rerenderLights = true;
    }
  }
  ensureLightClusterOpen(clusterName);
  if (rerenderLights) renderLights();
  if (lightsViewMode !== "list") setLightsViewMode("list");
  switchView("lights", document.getElementById("dock-lights"));
  setTimeout(() => {
    const cards = Array.from(document.querySelectorAll("#lightsContainer .route-card"));
    const target = cards.find(c => c.dataset.cluster === clusterName);
    if (target) {
      if (target instanceof HTMLDetailsElement && !target.open) target.open = true;
      syncLightsQuickBar();
      const stopEl = focusRouteId
        ? Array.from(target.querySelectorAll(".stop-row")).find(r => r.dataset.routeId === focusRouteId)
        : null;
      const scrollTarget = stopEl || target;
      scrollTarget.classList.add("shared-highlight");
      scrollTarget.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => scrollTarget.classList.remove("shared-highlight"), 2600);
    }
  }, 80);
}

function renderLights(opts = {}) {
  bindLightsAccordionEvents();
  renderLightsSummary();
  renderLightsStormNote();
  const container = document.getElementById("lightsContainer");
  if (!container) return;
  const filtered = getFilteredLights();
  const endedCount = allLights.filter(s => getLightEndInfo(s).ended).length;
  const endedToggleHtml = endedCount
    ? `<div class="lights-ended-toggle"><button type="button" class="btn btn-link" aria-pressed="${showEndedLights}" onclick="toggleShowEndedLights()">${esc(showEndedLights ? t("lights.hideEnded") : t("lights.showEnded", { count: endedCount }))}</button></div>`
    : "";
  if (!filtered.length) {
    container.innerHTML = `
      <div class="route-card" style="text-align:center; padding:28px 16px;">
        <p style="font-weight:700; margin-bottom:6px;">${esc(favLightsOnlyActive ? t("lights.emptyFavTitle") : t("lights.emptyFilterTitle"))}</p>
        <p style="font-size:0.84rem; color:var(--muted); margin-bottom:14px;">${esc(favLightsOnlyActive ? t("lights.emptyFavDesc") : t("lights.emptyFilterDesc"))}</p>
        <button class="btn btn-gold" onclick="if(fmOnlyActive) toggleFmOnly(); if(favLightsOnlyActive) toggleFavLightsOnly();">${esc(t("lights.showAllDisplays"))}</button>
      </div>${endedToggleHtml}`;
    syncLightsQuickBar();
    return;
  }

  const groups = {};
  filtered.forEach(item => {
    const key = item.Cluster_Name || "Central Florida Displays";
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });

  const sortByNear = nearMeActive && !!userLocation;
  const clusterList = Object.entries(groups).map(([cluster, unsortedStops], origIdx) => {
    const stops = sortStops(unsortedStops);
    let minMiles = null;
    if (sortByNear) {
      for (const s of stops) {
        const d = getLightDistanceMiles(s);
        if (d !== null && (minMiles === null || d < minMiles)) minMiles = d;
      }
    }
    return { cluster, stops, minMiles, origIdx };
  });

  if (sortByNear) {
    clusterList.sort((a, b) => {
      const da = a.minMiles !== null ? a.minMiles : Infinity;
      const db = b.minMiles !== null ? b.minMiles : Infinity;
      if (da !== db) return da - db;
      return a.origIdx - b.origIdx;
    });
  }

  // When Near Me was just enabled, open the closest route so it's ready right away
  if (opts && opts.autoOpenFirst && clusterList.length) {
    const nearestCluster = clusterList[0].cluster;
    if (!Array.isArray(openLightClusters) || openLightClusters.length <= 1) {
      saveOpenLightClusters([nearestCluster]);
    } else {
      ensureLightClusterOpen(nearestCluster);
    }
  }

  // Determine which drive sections should be expanded
  const visibleClusterNames = new Set(clusterList.map(c => c.cluster));
  let activeOpenSet;
  if (Array.isArray(openLightClusters)) {
    activeOpenSet = new Set(openLightClusters);
  } else {
    const defaultCluster = (lastLightStop && visibleClusterNames.has(lastLightStop.cluster))
      ? lastLightStop.cluster
      : (clusterList[0] ? clusterList[0].cluster : "");
    activeOpenSet = new Set(defaultCluster ? [defaultCluster] : []);
  }

  container.innerHTML = clusterList.map(({ cluster, stops, minMiles }) => {
    const isOpen = activeOpenSet.has(cluster);
    const legs = buildClusterRouteLegs(stops);
    const firstStop = stops[0] || null;
    const routeRememberAttr = firstStop
      ? ` onclick="rememberLastLightStop('${jsArg(cluster)}', '${jsArg(firstStop.Route_ID)}', '${jsArg(firstStop.Display_Name)}')"`
      : "";
    const routeButtons = legs.length === 1
      ? `<a class="btn btn-route" href="${esc(legs[0].url)}" target="_blank" rel="noopener"${routeRememberAttr}>${esc(t("lights.startRoute", { count: stops.length }))}</a>`
      : legs.map((leg, i) => `<a class="btn btn-route" href="${esc(leg.url)}" target="_blank" rel="noopener"${routeRememberAttr}>${esc(i === 0 ? t("lights.legStart", { from: leg.from, to: leg.to }) : t("lights.legThen", { from: leg.from, to: leg.to }))}</a>`).join("");
    const visitedCount = stops.filter(s => stampedStops.includes(s.Route_ID)).length;
    const pct = stops.length ? Math.round((visitedCount / stops.length) * 100) : 0;
    const isComplete = stops.length > 0 && visitedCount === stops.length;
    const fmCount = stops.filter(isFmSyncedLight).length;
    const clusterPhoto = (stops.find(s => safePhotoUrl(s.Photo_URL)) || {}).Photo_URL || "";
    const safeClusterPhoto = safePhotoUrl(clusterPhoto);
    const stopNoun = stops.length === 1 ? t("lights.stopSingular") : t("lights.stopPlural");
    const distPillText = (minMiles !== null)
      ? t("lights.awayMeta", { miles: minMiles.toFixed(1), mins: estimateDriveMinutes(minMiles) })
      : "";

    const nextStopIdx = stops.findIndex(s => !stampedStops.includes(s.Route_ID));
    const nextStop = nextStopIdx >= 0 ? stops[nextStopIdx] : null;
    const nextStopSubs = nextStop ? getLightSubStops(nextStop) : [];
    const nextStopUrl = nextStop
      ? (nextStopSubs.length > 1
        ? buildMultiStopMapsUrl(nextStopSubs)
        : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(routableAddress(nextStop.Street_Address) || nextStop.Display_Name)}&travelmode=driving`)
      : "";
    const nextStopBtn = nextStop
      ? `<a class="btn btn-next-stop" href="${esc(nextStopUrl)}" target="_blank" rel="noopener" title="${esc(t("lights.nextStopTitle", { name: nextStop.Display_Name }))}" onclick="rememberLastLightStop('${jsArg(cluster)}', '${jsArg(nextStop.Route_ID)}', '${jsArg(nextStop.Display_Name)}')">${esc(t("lights.nextStop", { n: nextStopIdx + 1 }))}</a>`
      : "";

    const routeCoffee = findCoffeeForLightRoute(cluster, stops);
    const routeCoffeeHtml = routeCoffee ? (() => {
      const cs = routeCoffee.shop;
      const st = routeCoffee.status;
      const areaText = getCoffeeAreaBadgeText(cs);
      const areaHtml = areaText ? ` <span class="light-pair-dist">· ${esc(areaText)}</span>` : "";
      const cDir = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent((cs.Name ? cs.Name + ", " : "") + (cs.Address || cs.City))}&travelmode=driving`;
      return `
        <div class="route-coffee-box">
          <div class="coffee-pair-info">
            <span>☕ <strong>${esc(t("coffee.pairLightsLabel"))}</strong> ${esc(cs.Name)}${areaHtml} <span class="coffee-pair-rating">★ ${cs.Google_Rating.toFixed(1)}</span> <span class="light-pair-dist">(~${routeCoffee.miles.toFixed(1)} mi)</span></span>
            <span class="coffee-status-pill ${st.statusCls}" data-coffee-id="${esc(cs.Shop_ID)}">${esc(st.statusText)}</span>
          </div>
          <div class="coffee-pair-actions">
            <a class="coffee-pair-link" href="${esc(cDir)}" target="_blank" rel="noopener">${esc(t("card.directions"))}</a>
            <button type="button" class="coffee-pair-all-btn" onclick="openCoffeeModal({ nearLat: ${routeCoffee.nearLat}, nearLng: ${routeCoffee.nearLng}, nearLabel: '${jsArg(cluster)}', triggerEl: this })">${esc(t("coffee.moreCoffeeBtn"))}</button>
          </div>
        </div>
      `;
    })() : "";

    const stopsHtml = stops.map((s, idx) => {
      const stamped = stampedStops.includes(s.Route_ID);
      const fav = favoriteLights.includes(s.Route_ID);
      const fmSynced = isFmSyncedLight(s);
      const subStops = getLightSubStops(s);
      const isMulti = subStops.length > 1;
      const isLastOpened = !!(lastLightStop && lastLightStop.routeId === s.Route_ID);
      const stopMiles = sortByNear ? getLightDistanceMiles(s) : null;
      const stopDistBadge = (stopMiles !== null)
        ? `<span class="stop-dist-pill">📍 ${esc(t("lights.milesShort", { miles: stopMiles.toFixed(1) }))}</span>`
        : "";
      const lastOpenedBadge = isLastOpened
        ? `<span class="stop-last-badge">↩ ${esc(t("lights.lastOpenedBadge"))}</span>`
        : "";
      const rememberStopCall = `rememberLastLightStop('${jsArg(cluster)}', '${jsArg(s.Route_ID)}', '${jsArg(s.Display_Name)}')`;
      const mapBtnHref = isMulti
        ? esc(buildMultiStopMapsUrl(subStops))
        : safeUrl(s.Google_Maps_Route_Link || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.Street_Address || ''));
      const mapBtnHtml = isMulti
        ? `<a class="btn btn-route multi-route-btn" href="${mapBtnHref}" target="_blank" rel="noopener" onclick="${rememberStopCall}">${esc(t("lights.driveAllStops", { count: subStops.length }))}</a>`
        : `<a class="btn btn-link" style="padding:8px 12px; font-size:0.8rem;" href="${mapBtnHref}" target="_blank" rel="noopener" onclick="${rememberStopCall}">${esc(t("lights.mapLink"))}</a>`;

      const subStopsHtml = isMulti ? (() => {
        const seenCount = subStops.filter((_, si) => checkedSubStops.includes(subStopKey(s.Route_ID, si))).length;
        const allSeen = seenCount === subStops.length;
        const chipsHtml = subStops.map((sub, si) => {
          const isChecked = checkedSubStops.includes(subStopKey(s.Route_ID, si));
          const subUrl = buildSingleStopMapsUrl(sub.addr);
          return `
            <span class="sub-stop-chip ${isChecked ? 'is-seen' : ''}">
              <button type="button" class="sub-stop-check" aria-pressed="${isChecked}" aria-label="${esc(t("lights.toggleStreetAria", { label: sub.label }))}" onclick="toggleSubStopVisited('${jsArg(s.Route_ID)}', ${si})">${isChecked ? '✓' : ''}</button>
              <a class="sub-stop-link" href="${esc(subUrl)}" target="_blank" rel="noopener" onclick="${rememberStopCall}; markSubStopVisited('${jsArg(s.Route_ID)}', ${si});">
                <span class="sub-stop-num">${sub.fm ? '📻' : `${si + 1}.`}</span>
                <span>${esc(sub.label)}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </span>
          `;
        }).join("");
        return `
          <div class="sub-stops-wrap">
            <div class="sub-stops-head">
              <span>🗺️ ${esc(t("lights.streetsHeader", { count: subStops.length }))}</span>
              <span class="sub-stops-progress ${allSeen ? 'is-done' : ''}">${esc(allSeen ? t("lights.streetsAllSeen", { count: subStops.length }) : t("lights.streetsSeen", { seen: seenCount, total: subStops.length }))}</span>
            </div>
            <div class="sub-stops-chips">${chipsHtml}</div>
          </div>
        `;
      })() : "";

      const social = buildLightSocialLinks(s);
      const socialDrawerHtml = `
        <details class="light-vibe-drawer">
          <summary class="light-vibe-summary">
            <span>🎬 ${esc(t("lights.socialPreviewBtn"))}</span>
            <span class="light-vibe-chev" aria-hidden="true">▾</span>
          </summary>
          <div class="light-vibe-body">
            <div class="light-vibe-hint">${esc(t("lights.socialPreviewHint"))}</div>
            <div class="light-vibe-pills">
              <a class="vibe-pill-btn tiktok" href="${esc(social.tiktokUrl)}" target="_blank" rel="noopener">🎬 ${esc(t("lights.watchTikTok"))}</a>
              <a class="vibe-pill-btn ig" href="${esc(social.igUrl)}" target="_blank" rel="noopener">📸 ${esc(t("lights.watchIgReels"))}</a>
            </div>
          </div>
        </details>
      `;

      const stopPhoto = safePhotoUrl(s.Photo_URL);
      const stopPhotoCaption = [
        s.Street_Address ? `📍 ${s.Street_Address}` : "",
        fmSynced && s.FM_Radio_Station ? `📻 ${s.FM_Radio_Station}` : "",
        s.Hours ? `🕒 ${s.Hours}` : ""
      ].filter(Boolean).join(" • ");
      const stopThumbHtml = stopPhoto
        ? `<button type="button" class="stop-thumb-btn" aria-label="${esc(t("lights.previewPhotoAria", { name: s.Display_Name }))}" title="${esc(t("lights.previewPhotoTitle"))}" onclick="openPhotoLightbox('${jsArg(stopPhoto)}', '${jsArg(s.Display_Name)}', '${jsArg(stopPhotoCaption)}', this)">
             <img src="${stopPhoto}" alt="${esc(s.Display_Name)}" width="84" height="64" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="handleLightThumbError(this, '${jsArg(stopPhoto)}')" />
             <span class="stop-thumb-zoom" aria-hidden="true">⤢</span>
           </button>`
        : "";

      return `
        <div class="stop-row ${isMulti ? 'is-multi-stop' : ''} ${isLastOpened ? 'is-last-stop' : ''}" data-route-id="${esc(s.Route_ID)}">
          <div class="stop-content">
            <div class="stop-info-wrap ${stopPhoto ? 'has-thumb' : ''}">
              ${stopThumbHtml}
              <div class="stop-copy">
                <div class="stop-head-line">
                  <strong style="font-size:0.98rem;">${idx + 1}. ${esc(s.Display_Name)}</strong>
                  ${stopDistBadge}
                  ${lastOpenedBadge}
                  <span class="fm-tuner ${fmSynced ? '' : 'visual-only'}">${fmSynced ? '📻' : '✨'} ${esc(s.FM_Radio_Station)}</span>
                  ${lightEndBadgeHtml(s)}
                </div>
                <div style="font-size:0.8rem; color:var(--muted); margin-bottom:4px;">📍 ${esc(s.Street_Address)} • 🕒 ${esc(s.Hours)}</div>
                <div style="font-size:0.82rem;">${esc(s.Highlights_and_Notes)}</div>
              </div>
            </div>
            ${subStopsHtml}
            ${socialDrawerHtml}
          </div>
          <div class="stop-actions" style="display:flex; gap:6px; align-items:center;">
            <button type="button" class="fav-light-btn ${fav ? 'favorited' : ''}" aria-pressed="${fav}" aria-label="${esc(fav ? t("lights.favRemoveAria") : t("lights.favAddAria"))}" title="${esc(fav ? t("lights.favRemoveTitle") : t("lights.favAddTitle"))}" onclick="toggleFavLight('${jsArg(s.Route_ID)}')">
              ${fav ? '★' : '☆'}
            </button>
            <button class="stamp-btn ${stamped ? 'stamped' : ''}" aria-pressed="${stamped}" onclick="${rememberStopCall}; toggleStamp('${jsArg(s.Route_ID)}', '${jsArg(cluster)}', this);">
              ${esc(stamped ? t("lights.stamped") : t("lights.stampVisit"))}
            </button>
            ${mapBtnHtml}
          </div>
        </div>
      `;
    }).join("");

    const bodyHtml = `
      <div class="route-card-body">
        <div class="route-action-bar">${nextStopBtn}${routeButtons}</div>
        ${routeCoffeeHtml}
        <div class="progress-wrap">
          <div class="progress-meta">
            <span>${esc(isComplete ? t("lights.routeComplete") : t("lights.stopsVisited", { visited: visitedCount, total: stops.length }))}</span>
            <span>${pct}%</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
        </div>
        ${stopsHtml}
      </div>
    `;

    if (safeClusterPhoto) {
      return `
        <details class="route-card route-accordion has-hero" data-cluster="${esc(cluster)}"${isOpen ? " open" : ""}>
          <summary class="route-summary">
            <div class="route-hero">
              <img src="${safeClusterPhoto}" alt="${esc(cluster)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove();" />
              <div class="route-hero-scrim"></div>
              <div class="route-hero-content">
                <div class="route-title-row">
                  <span class="route-chevron" aria-hidden="true">▾</span>
                  <div class="route-title">${esc(cluster)} ${isComplete ? '🏆' : ''}</div>
                </div>
                <div class="route-hero-badges">
                  ${distPillText ? `<span class="route-hero-pill dist">📍 ${esc(distPillText)}</span>` : ''}
                  <span class="route-hero-pill">${stops.length} ${esc(stopNoun)}</span>
                  ${visitedCount > 0 ? `<span class="route-hero-pill progress">✓ ${visitedCount}/${stops.length}</span>` : ''}
                  ${fmCount > 0 ? `<span class="route-hero-pill fm">${esc(t("lights.fmCountBadge", { count: fmCount }))}</span>` : ''}
                </div>
              </div>
            </div>
          </summary>
          ${bodyHtml}
        </details>
      `;
    }

    return `
      <details class="route-card route-accordion" data-cluster="${esc(cluster)}"${isOpen ? " open" : ""}>
        <summary class="route-summary">
          <div class="route-plain-head">
            <div class="route-title-row">
              <span class="route-chevron" aria-hidden="true">▾</span>
              <div class="route-title">${esc(cluster)} ${isComplete ? '🏆' : ''}</div>
            </div>
            <div class="route-plain-badges">
              ${distPillText ? `<span class="route-plain-pill dist">📍 ${esc(distPillText)}</span>` : ''}
              <span class="route-plain-pill">${stops.length} ${esc(stopNoun)}</span>
              ${visitedCount > 0 ? `<span class="route-plain-pill">✓ ${visitedCount}/${stops.length}</span>` : ''}
            </div>
          </div>
        </summary>
        ${bodyHtml}
      </details>
    `;
  }).join("") + endedToggleHtml;
  syncLightsQuickBar();
}

const CURATED_ITINERARIES = [
  {
    id: "reyes-boricua-weekend",
    badge: "👑 Día de los Reyes • Jan 2–10",
    title: "Three Kings Day Boricua Heritage Tour",
    eventIds: ["EVT-225", "EVT-051", "EVT-227", "EVT-226"]
  },
  {
    id: "winter-break-open",
    badge: "✨ Still Open Jan 1–4",
    title: "Winter Break Survival Pack (Still Open After Xmas)",
    eventIds: ["EVT-009", "EVT-010", "EVT-001", "EVT-230"]
  },
  {
    id: "st-augustine",
    badge: "Iconic 80-Mi Road Trip • Thru Jan 18",
    title: "St. Augustine Nights of Lights Day Trip",
    eventIds: ["EVT-018", "EVT-198", "EVT-189", "EVT-190"]
  },
  {
    id: "wp-date",
    badge: "Date Night • Winter Park",
    title: "Winter Park & Leu Gardens Date Night",
    eventIds: ["EVT-209", "EVT-009", "EVT-203"]
  },
  {
    id: "west-orange",
    badge: "Free • West Side",
    title: "West Orange Cozy Evening",
    eventIds: ["EVT-096", "EVT-024", "EVT-105"]
  },
  {
    id: "grandparent-easy",
    badge: "Easy Parking • All Ages",
    title: "Grandparent-Friendly & Easy-Parking Gems",
    eventIds: ["EVT-210", "EVT-096", "EVT-015"]
  },
  {
    id: "visiting-no-parks",
    badge: "Free • Visiting Family",
    title: "3-Stop Orlando Guest Tour (No Theme Park Tickets)",
    eventIds: ["EVT-001", "EVT-003", "EVT-230"]
  },
  {
    id: "downtown-walk",
    badge: "Free • Walkable • Core",
    title: "Free Downtown Orlando Lights Walk",
    eventIds: ["EVT-208", "EVT-107", "EVT-206", "EVT-022"]
  },
  {
    id: "south-snow",
    badge: "Free • Family Nightly",
    title: "Snow & Lights South Loop",
    eventIds: ["EVT-001", "EVT-003", "EVT-023"]
  },
  {
    id: "nye-free-fireworks",
    badge: "🎆 NYE Dec 31 • Free • Orlando",
    title: "Free Orlando NYE Fireworks & Ball Drop Hop",
    eventIds: ["EVT-264", "EVT-262", "EVT-255"]
  },
  {
    id: "nye-family-kissimmee",
    badge: "NYE Dec 31 • Kissimmee",
    title: "Kissimmee Noon-to-Midnight NYE Loop",
    eventIds: ["EVT-212", "EVT-220", "EVT-219"]
  }
];

function renderCuratedItinerariesGrid() {
  const byId = new Map(allEvents.map(e => [e.ID, e]));
  return `
    <div class="curated-grid">
      ${CURATED_ITINERARIES.map(plan => {
        const stops = plan.eventIds.map(id => byId.get(id)).filter(Boolean);
        const stopNames = stops.map(s => s.Title.replace(/\s*\(.*?\)\s*/g, " ").trim()).join(" → ");
        const badge = t(`plan.itineraries.${plan.id}.badge`) || plan.badge;
        const title = t(`plan.itineraries.${plan.id}.title`) || plan.title;
        return `
          <div class="curated-card">
            <div>
              <span class="curated-badge">${esc(badge)}</span>
              <div class="curated-title">${esc(title)}</div>
              <div class="curated-stops">${esc(t("plan.curatedStopsLabel", { count: stops.length, names: stopNames || t("plan.curatedFallback") }))}</div>
            </div>
            <button type="button" class="btn btn-gold" onclick="loadCuratedItinerary('${jsArg(plan.id)}')">${esc(t("plan.loadNightPlan"))}</button>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function loadCuratedItinerary(planId) {
  const plan = CURATED_ITINERARIES.find(p => p.id === planId);
  if (!plan) return;
  const validSet = new Set(allEvents.map(e => e.ID));
  const nextIds = plan.eventIds.filter(id => validSet.has(id));
  if (!nextIds.length) {
    showToast(t("toasts.eventsStillSyncing"));
    return;
  }
  savedIds = nextIds;
  store.set("cfl_saved_2026", JSON.stringify(savedIds));
  triggerHaptic(18);
  fireConfetti(null, null, 38);
  updateBadges(true);
  renderEvents(true);
  renderPlan();
  const title = t(`plan.itineraries.${plan.id}.title`) || plan.title;
  showToast(t("toasts.loadedPlan", { title, count: nextIds.length }));
}

function computeLineupLegMetrics(eventsList) {
  let totalMiles = 0;
  let totalMins = 0;
  const legs = [];
  for (let i = 0; i < eventsList.length - 1; i++) {
    const [lat1, lon1] = getEventCoords(eventsList[i]);
    const [lat2, lon2] = getEventCoords(eventsList[i + 1]);
    const straight = haversineMiles(lat1, lon1, lat2, lon2);
    const roadMiles = Math.max(0.2, straight * 1.25);
    const mins = estimateDriveMinutes(straight);
    totalMiles += roadMiles;
    totalMins += mins;
    legs.push({ miles: roadMiles, mins });
  }
  return { totalMiles, totalMins, legs };
}

function optimizeLineupOrder() {
  const chosen = getSavedEvents();
  if (chosen.length < 3) return;
  const before = computeLineupLegMetrics(chosen).totalMiles;

  const remaining = [...chosen];
  const ordered = [];
  if (userLocation) {
    let bestStart = 0;
    let bestD = Infinity;
    remaining.forEach((ev, idx) => {
      const [lat, lon] = getEventCoords(ev);
      const d = haversineMiles(userLocation.lat, userLocation.lon, lat, lon);
      if (d < bestD) { bestD = d; bestStart = idx; }
    });
    ordered.push(remaining.splice(bestStart, 1)[0]);
  } else {
    ordered.push(remaining.shift());
  }

  while (remaining.length) {
    const [curLat, curLon] = getEventCoords(ordered[ordered.length - 1]);
    let nextIdx = 0;
    let bestD = Infinity;
    remaining.forEach((ev, idx) => {
      const [nLat, nLon] = getEventCoords(ev);
      const d = haversineMiles(curLat, curLon, nLat, nLon);
      if (d < bestD) { bestD = d; nextIdx = idx; }
    });
    ordered.push(remaining.splice(nextIdx, 1)[0]);
  }

  const after = computeLineupLegMetrics(ordered).totalMiles;
  const savedMiles = before - after;
  savedIds = ordered.map(e => e.ID);
  store.set("cfl_saved_2026", JSON.stringify(savedIds));
  triggerHaptic(15);
  renderPlan();
  if (savedMiles >= 0.4) {
    showToast(t("toasts.routeOptimized", { mi: savedMiles.toFixed(1) }));
  } else {
    showToast(t("toasts.routeAlreadyOptimal"));
  }
}

function downloadLineupIcs() {
  const chosen = getSavedEvents();
  const weekItems = getAllAssignedWeekItems();
  if (!chosen.length && !weekItems.length) {
    showToast(t("toasts.saveOneFirst"));
    return;
  }
  const todayIso = toLocalIsoDate(new Date());
  const dtstamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const escIcs = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\r?\n/g, " ");
  const dateSlotCounts = {};

  // Build map of eventId -> assigned week ISO date
  const assignedEventDate = {};
  weekItems.forEach(it => {
    if (it.type === "event" && !assignedEventDate[it.id]) assignedEventDate[it.id] = it.iso;
  });

  const vevents = chosen.map((ev, idx) => {
    let useIso = assignedEventDate[ev.ID] || selectedDate || "";
    if (!useIso) {
      const isSingleDayFuture = ev.Start_Date && ev.Start_Date === ev.End_Date && ev.Start_Date >= todayIso;
      if (isSingleDayFuture) useIso = ev.Start_Date;
      else if (ev.Start_Date && ev.Start_Date > todayIso) useIso = ev.Start_Date;
      else useIso = todayIso;
    }
    const slot = dateSlotCounts[useIso] || 0;
    dateSlotCounts[useIso] = slot + 1;
    const startMins = Math.min(21 * 60 + 30, 18 * 60 + slot * 90);
    const endMins = Math.min(23 * 60 + 30, startMins + 85);
    const fmtTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
    const useDate = useIso.replace(/-/g, "");
    const desc = escIcs(`Stop #${idx + 1} | Price: ${ev.Admission_Cost} | Hours: ${ev.Best_Time} | Parking: ${ev.Parking_Details} | Tip: ${ev.Insider_Tip} | Treat: ${getTreatSpot(ev)}`);
    return [
      "BEGIN:VEVENT",
      `UID:${ev.ID}-${useDate}-${idx}@orlando-lights-2026`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=America/New_York:${useDate}T${fmtTime(startMins)}`,
      `DTEND;TZID=America/New_York:${useDate}T${fmtTime(endMins)}`,
      `SUMMARY:${escIcs(`Stop ${idx + 1}: ${ev.Title}`)}`,
      `LOCATION:${escIcs(ev.City + ", FL")}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT"
    ].join("\r\n");
  });

  // Also include Holiday Week Movies & Light Drives
  weekItems.filter(it => it.type !== "event").forEach((it, idx) => {
    const useDate = it.iso.replace(/-/g, "");
    const slot = dateSlotCounts[it.iso] || 0;
    dateSlotCounts[it.iso] = slot + 1;
    const startMins = Math.min(21 * 60 + 30, 19 * 60 + slot * 60);
    const endMins = Math.min(23 * 60 + 30, startMins + 95);
    const fmtTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
    const summary = it.type === "movie" ? `🍿 Movie Night: ${it.label}` : `🚗 Light Drive: ${it.label}`;
    const desc = it.type === "movie"
      ? escIcs(`Cozy Night In | ${it.meta || "Holiday Movie"} | Planned via Orlando Lights & Holiday Hub 2026`)
      : escIcs(`Neighborhood Light Drive Route | ${it.label} | Planned via Orlando Lights & Holiday Hub 2026`);
    vevents.push([
      "BEGIN:VEVENT",
      `UID:week-${it.type}-${useDate}-${idx}@orlando-lights-2026`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=America/New_York:${useDate}T${fmtTime(startMins)}`,
      `DTEND;TZID=America/New_York:${useDate}T${fmtTime(endMins)}`,
      `SUMMARY:${escIcs(summary)}`,
      `LOCATION:${escIcs(it.type === "movie" ? "Home (Cozy Night In)" : "Central Florida Light Drive")}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT"
    ].join("\r\n"));
  });

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orlando Lights Holiday Hub 2026//EN",
    "X-WR-CALNAME:My Orlando Holiday Lineup",
    ...vevents,
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  a.download = "Orlando-Lights-Lineup-2026.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  showToast(t("toasts.exportedIcs", { count: chosen.length }));
}

function getSavedEvents() {
  return savedIds.map(id => allEvents.find(e => e.ID === id)).filter(Boolean);
}

function moveSavedEvent(id, delta) {
  const idx = savedIds.indexOf(id);
  const next = idx + delta;
  if (idx < 0 || next < 0 || next >= savedIds.length) return;
  const copy = [...savedIds];
  [copy[idx], copy[next]] = [copy[next], copy[idx]];
  savedIds = copy;
  store.set("cfl_saved_2026", JSON.stringify(savedIds));
  renderPlan();
}

function adjustPlanParty(type, delta) {
  if (type === "adults") {
    const next = clampNum(planAdults + delta, 0, 12, planAdults);
    if (next + planKids < 1) return;
    planAdults = next;
    store.set("cfl_party_adults", String(planAdults));
  } else {
    const next = clampNum(planKids + delta, 0, 12, planKids);
    if (planAdults + next < 1) return;
    planKids = next;
    store.set("cfl_party_kids", String(planKids));
  }
  renderPlan();
}

function parseDollarRange(str) {
  const s = String(str || "");
  const rangeMatch = s.match(/\$(\d+(?:\.\d+)?)\s*(?:[–\-]|to)\s*\$?(\d+(?:\.\d+)?)(\+)?/i);
  if (rangeMatch) {
    return {
      min: Math.round(parseFloat(rangeMatch[1])),
      max: Math.round(parseFloat(rangeMatch[2])),
      plus: !!rangeMatch[3]
    };
  }
  const singleMatch = s.match(/\$(\d+(?:\.\d+)?)(\+)?/);
  if (singleMatch) {
    const val = Math.round(parseFloat(singleMatch[1]));
    return { min: val, max: val, plus: !!singleMatch[2] };
  }
  return null;
}

function parseEventAdmissionEstimate(ev, adults, kids) {
  if (getPriceBadge(ev).isFree) {
    return { min: 0, max: 0, plus: false, unknown: false, isFree: true };
  }
  const raw = String(ev.Admission_Cost || "");
  const party = Math.max(1, adults + kids);

  if (/per\s+car|carload|per\s+vehicle/i.test(raw)) {
    const r = parseDollarRange(raw);
    if (r) return { ...r, unknown: false, isFree: false };
  }

  const kidsFree = /kids?\s+(?:run\s+|are\s+)?free|under\s+\d+\s+free/i.test(raw);
  if (/(?:adult|adults)/i.test(raw) && /(?:child|children|kid|kids)/i.test(raw)) {
    const slashParts = raw.split("/");
    const adultSeg = slashParts.find(p => /adult/i.test(p)) || raw;
    const childSeg = slashParts.find(p => /child|kid/i.test(p)) || "";
    const ar = parseDollarRange(adultSeg) || parseDollarRange(raw);
    const cr = kidsFree ? { min: 0, max: 0, plus: false } : (parseDollarRange(childSeg) || ar);
    if (ar) {
      return {
        min: ar.min * adults + (cr ? cr.min : ar.min) * kids,
        max: ar.max * adults + (cr ? cr.max : ar.max) * kids,
        plus: ar.plus || (cr ? cr.plus : false),
        unknown: false,
        isFree: false
      };
    }
  }

  if (kidsFree) {
    const r = parseDollarRange(raw);
    if (r) {
      return {
        min: r.min * Math.max(1, adults),
        max: r.max * Math.max(1, adults),
        plus: r.plus,
        unknown: false,
        isFree: false
      };
    }
  }

  const baseRange = parseDollarRange(raw);
  if (baseRange) {
    let minPer = baseRange.min;
    let maxPer = baseRange.max;
    let plus = baseRange.plus;
    const slashNums = raw.split("/").map(p => parseDollarRange(p)).filter(Boolean);
    if (slashNums.length >= 2) {
      minPer = Math.min(...slashNums.map(x => x.min));
      maxPer = Math.max(...slashNums.map(x => x.max));
      plus = slashNums.some(x => x.plus);
    }
    return {
      min: minPer * party,
      max: maxPer * party,
      plus,
      unknown: false,
      isFree: false
    };
  }

  if (/\$\$\$/.test(raw)) return { min: 45 * party, max: 85 * party, plus: true, unknown: false, isFree: false };
  if (/\$\$/.test(raw)) return { min: 20 * party, max: 40 * party, plus: false, unknown: false, isFree: false };
  if (/\$/.test(raw)) return { min: 10 * party, max: 20 * party, plus: false, unknown: false, isFree: false };
  return { min: 0, max: 0, plus: true, unknown: true, isFree: false };
}

function parseEventParkingEstimate(ev) {
  const raw = String(ev.Parking_Details || "").trim();
  if (!raw || /^free\b/i.test(raw)) {
    return { min: 0, max: 0, plus: false };
  }
  const r = parseDollarRange(raw);
  return r || { min: 0, max: 0, plus: false };
}

function formatCostRange(min, max, plus) {
  if (min <= 0 && max <= 0) return "$0";
  if (min === max) return `~$${min}${plus ? "+" : ""}`;
  return `~$${min}–$${max}${plus ? "+" : ""}`;
}

function renderPlanBudgetCard(chosen) {
  let ticketMin = 0, ticketMax = 0, ticketPlus = false;
  let parkMin = 0, parkMax = 0, parkPlus = false;
  let freeStops = 0, unknownStops = 0;

  chosen.forEach(ev => {
    const adm = parseEventAdmissionEstimate(ev, planAdults, planKids);
    const prk = parseEventParkingEstimate(ev);
    ticketMin += adm.min;
    ticketMax += adm.max;
    if (adm.plus) ticketPlus = true;
    if (adm.isFree) freeStops += 1;
    if (adm.unknown) unknownStops += 1;
    parkMin += prk.min;
    parkMax += prk.max;
    if (prk.plus) parkPlus = true;
  });

  const totMin = ticketMin + parkMin;
  const totMax = ticketMax + parkMax;
  const totPlus = ticketPlus || parkPlus;
  const totalDisplay = totMax === 0 && !totPlus
    ? t("plan.budgetFreeTotal")
    : formatCostRange(totMin, totMax, totPlus);

  const ticketsStr = formatCostRange(ticketMin, ticketMax, ticketPlus);
  const parkingStr = formatCostRange(parkMin, parkMax, parkPlus);

  return `
    <div class="plan-budget-card">
      <div class="budget-top-row">
        <div class="budget-total-group">
          <div class="budget-kicker">💵 ${esc(t("plan.budgetKicker"))}</div>
          <div class="budget-total" id="planBudgetTotal">${esc(totalDisplay)}</div>
        </div>
        <div class="party-steppers" role="group" aria-label="${esc(t("plan.partySizeAria"))}">
          <div class="party-stepper">
            <span class="party-label">${esc(t("plan.adultsLabel"))}</span>
            <button type="button" class="stepper-btn" aria-label="${esc(t("plan.decAdults"))}" onclick="adjustPlanParty('adults', -1)" ${(planAdults <= 0 || planAdults + planKids <= 1) ? "disabled" : ""}>−</button>
            <span class="stepper-val" id="planAdultsVal">${planAdults}</span>
            <button type="button" class="stepper-btn" aria-label="${esc(t("plan.incAdults"))}" onclick="adjustPlanParty('adults', 1)" ${planAdults >= 12 ? "disabled" : ""}>+</button>
          </div>
          <div class="party-stepper">
            <span class="party-label">${esc(t("plan.kidsLabel"))}</span>
            <button type="button" class="stepper-btn" aria-label="${esc(t("plan.decKids"))}" onclick="adjustPlanParty('kids', -1)" ${(planKids <= 0 || planAdults + planKids <= 1) ? "disabled" : ""}>−</button>
            <span class="stepper-val" id="planKidsVal">${planKids}</span>
            <button type="button" class="stepper-btn" aria-label="${esc(t("plan.incKids"))}" onclick="adjustPlanParty('kids', 1)" ${planKids >= 12 ? "disabled" : ""}>+</button>
          </div>
        </div>
      </div>
      <div class="budget-breakdown">
        <span class="budget-pill">🎟️ ${esc(t("plan.budgetTickets", { val: ticketsStr }))}</span>
        <span class="budget-pill">🅿️ ${esc(t("plan.budgetParking", { val: parkingStr }))}</span>
        <span class="budget-pill">✨ ${esc(t("plan.budgetFreeCount", { free: freeStops, total: chosen.length }))}</span>
        ${countPlannedWeekMovies() > 0 ? `<span class="budget-pill">🍿 ${esc(t("plan.budgetMovieNights", { count: countPlannedWeekMovies() }))}</span>` : ""}
      </div>
      <div class="budget-note">${esc(unknownStops > 0 ? t("plan.budgetNoteUnknown") : t("plan.budgetNote"))}</div>
    </div>
  `;
}

function buildPlanChecklistItems(chosen, nearCluster) {
  const items = [];
  const paidParkStops = chosen.filter(e => parseEventParkingEstimate(e).max > 0);
  if (paidParkStops.length) {
    items.push({
      key: "paid-parking",
      icon: "🅿️",
      text: t("plan.checkPaidParking", { names: paidParkStops.slice(0, 2).map(s => s.Title).join(", ") })
    });
  }
  const prebookStops = chosen.filter(e => /timed entry|rsvp|registration|reserve|reservation|ticketed/i.test(`${e.Admission_Cost} ${e.Best_Time} ${e.Insider_Tip}`));
  if (prebookStops.length) {
    items.push({
      key: "prebook",
      icon: "🎟️",
      text: t("plan.checkPrebook", { names: prebookStops.slice(0, 2).map(s => s.Title).join(", ") })
    });
  }
  const noStrollerStops = chosen.filter(e => String(e.Stroller_OK || "").trim().toLowerCase() === "no");
  if (noStrollerStops.length) {
    items.push({
      key: "stroller-warn",
      icon: "⚠️",
      text: t("plan.checkStrollerNo", { names: noStrollerStops.slice(0, 2).map(s => s.Title).join(", ") })
    });
  } else if (planKids > 0) {
    items.push({
      key: "stroller-ok",
      icon: "🚼",
      text: t("plan.checkStrollerYes")
    });
  }
  if (chosen.some(e => /Three Kings/i.test(e.Holiday_Season || "") || /Reyes|Cajita|Parranda|Cabalgata|Vispera/i.test(e.Cultural_Tags || ""))) {
    items.push({
      key: "reyes-vispera",
      icon: "👑",
      text: t("plan.checkReyes")
    });
  }
  if (chosen.some(e => /NYE/i.test(e.Holiday_Season || ""))) {
    items.push({
      key: "nye-crowd",
      icon: "🎆",
      text: t("plan.checkNye")
    });
  }
  if (nearCluster && nearCluster.fmCount > 0) {
    items.push({
      key: "fm-radio",
      icon: "📻",
      text: t("plan.checkFmRadio", { count: nearCluster.fmCount, cluster: nearCluster.cluster })
    });
  }
  items.push({
    key: "comfort-kit",
    icon: "🧥",
    text: t("plan.checkComfort")
  });
  return items;
}

function togglePlanCheck(key) {
  if (!key) return;
  planChecks[key] = !planChecks[key];
  store.set("cfl_plan_checks_v1", JSON.stringify(planChecks));
  const btn = document.querySelector(`.checklist-item[data-plan-check="${CSS.escape(key)}"]`);
  if (btn) {
    const isChecked = !!planChecks[key];
    btn.classList.toggle("checked", isChecked);
    btn.setAttribute("aria-pressed", String(isChecked));
    const box = btn.querySelector(".checklist-box");
    if (box) box.textContent = isChecked ? "✓" : "";
  }
  const prog = document.getElementById("planChecklistProgress");
  if (prog) {
    const total = document.querySelectorAll(".checklist-item[data-plan-check]").length;
    const done = document.querySelectorAll(".checklist-item[data-plan-check].checked").length;
    prog.textContent = t("plan.checklistProgress", { done, total });
  }
}

function renderPlanChecklist(chosen, nearCluster) {
  const items = buildPlanChecklistItems(chosen, nearCluster);
  if (!items.length) return "";
  const doneCount = items.filter(it => !!planChecks[it.key]).length;
  const rowsHtml = items.map(it => {
    const checked = !!planChecks[it.key];
    return `
      <button type="button" class="checklist-item ${checked ? "checked" : ""}" data-plan-check="${esc(it.key)}" aria-pressed="${checked}" onclick="togglePlanCheck('${jsArg(it.key)}')">
        <span class="checklist-box" aria-hidden="true">${checked ? "✓" : ""}</span>
        <span class="checklist-icon" aria-hidden="true">${it.icon}</span>
        <span class="checklist-text">${esc(it.text)}</span>
      </button>`;
  }).join("");
  return `
    <details class="plan-checklist-card" open>
      <summary>
        <span>🎒 ${esc(t("plan.checklistTitle"))}</span>
        <span class="checklist-progress" id="planChecklistProgress">${esc(t("plan.checklistProgress", { done: doneCount, total: items.length }))}</span>
      </summary>
      <div class="checklist-list">${rowsHtml}</div>
    </details>
  `;
}

async function togglePlanMap() {
  const chosen = getSavedEvents();
  if (!chosen.length) {
    planMapVisible = false;
    return;
  }
  planMapVisible = !planMapVisible;
  const btn = document.getElementById("planMapBtn");
  const wrap = document.getElementById("planMapWrap");
  if (btn) {
    btn.classList.toggle("active", planMapVisible);
    btn.setAttribute("aria-pressed", String(planMapVisible));
  }
  if (wrap) wrap.classList.toggle("hidden", !planMapVisible);
  if (planMapVisible) {
    await ensureLeaflet().catch(() => showToast(t("toasts.mapNeedsConnection")));
    renderPlanMap(chosen);
  }
}

function renderPlanMap(chosen) {
  if (typeof L === "undefined" || !chosen || !chosen.length) return;
  const wrap = document.getElementById("planMapWrap");
  if (!wrap || wrap.classList.contains("hidden")) return;
  if (!planMap) {
    planMap = L.map("planMapWrap").setView([28.5383, -81.3792], 10);
    L.tileLayer(getTileUrl(), { attribution: "&copy; OpenStreetMap contributors", maxZoom: 18 }).addTo(planMap);
    planMapLayer = L.layerGroup().addTo(planMap);
  }
  setTimeout(() => planMap.invalidateSize(), 60);
  planMapLayer.clearLayers();

  const pts = [];
  const seenCoords = {};
  chosen.forEach((ev, idx) => {
    const [baseLat, baseLon] = getEventCoords(ev);
    const coordKey = `${baseLat.toFixed(4)},${baseLon.toFixed(4)}`;
    const dup = seenCoords[coordKey] || 0;
    seenCoords[coordKey] = dup + 1;
    const lat = baseLat + (dup ? Math.sin(dup * 2.1) * 0.00045 : 0);
    const lon = baseLon + (dup ? Math.cos(dup * 2.1) * 0.00045 : 0);
    pts.push([lat, lon]);

    const mapsQuery = encodeURIComponent(`${ev.Title} ${ev.City} FL`);
    const badge = getPriceBadge(ev);
    const icon = L.divIcon({
      className: "plan-map-pin-wrap",
      html: `<div class="plan-map-pin">${idx + 1}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -14]
    });
    const popup = `
      <div style="min-width:190px;">
        <div style="font-size:10px; font-weight:800; color:#D97706; text-transform:uppercase; margin-bottom:2px;">${esc(t("card.stopNum", { n: idx + 1 }))} • ${esc(badge.text)}</div>
        <div style="font-weight:800; font-size:13px; margin-bottom:2px;">${esc(ev.Title)}</div>
        <div style="font-size:11px; color:#4B5751; margin-bottom:5px;">📍 ${esc(ev.City)} • ${esc(ev.Best_Time)}</div>
        <a href="https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}" target="_blank" rel="noopener" style="font-size:12px; font-weight:700; color:#1B4332;">${esc(t("card.openInGoogleMaps"))}</a>
      </div>`;
    L.marker([lat, lon], { icon }).bindPopup(popup).addTo(planMapLayer);
  });

  if (pts.length >= 2) {
    L.polyline(pts, {
      color: "#F59E0B",
      weight: 3.5,
      opacity: 0.85,
      dashArray: "7 7"
    }).addTo(planMapLayer);
    planMap.fitBounds(pts, { padding: [34, 34], maxZoom: 13 });
  } else if (pts.length === 1) {
    planMap.setView(pts[0], 13);
  }
}

function renderPlan() {
  if (typeof renderWeekPlanner === "function") renderWeekPlanner();
  const container = document.getElementById("planContainer");
  const actionsEl = document.getElementById("planActions");
  const routeLink = document.getElementById("planRouteLink");
  const optBtn = document.getElementById("planOptimizeBtn");
  const mapBtn = document.getElementById("planMapBtn");
  const mapWrap = document.getElementById("planMapWrap");
  const chosen = getSavedEvents();
  if (actionsEl) actionsEl.classList.toggle("hidden", !chosen.length);
  if (optBtn) optBtn.classList.toggle("hidden", chosen.length < 3);
  if (mapBtn) mapBtn.classList.toggle("hidden", !chosen.length);

  if (!chosen.length) {
    planMapVisible = false;
    if (mapBtn) {
      mapBtn.classList.remove("active");
      mapBtn.setAttribute("aria-pressed", "false");
    }
    if (mapWrap) mapWrap.classList.add("hidden");
    if (routeLink) routeLink.classList.add("hidden");
    container.innerHTML = `
      <div class="route-card" style="text-align:center; padding:26px 16px;">
        <p style="font-size:1.05rem; font-weight:800; margin-bottom:6px;">${esc(t("plan.emptyTitle"))}</p>
        <p style="font-size:0.84rem; color:var(--muted); margin-bottom:14px;">${t("plan.emptyDesc")}</p>
        <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
          ${((typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "") >= "2027-01-01"
            ? `<button class="btn btn-gold" onclick="selectHolidayOpenDay('REYES')">${esc(tDef("holidayOpen.seeReyesBtn", "👑 Preview Three Kings →"))}</button>`
            : `<button class="btn btn-gold" onclick="activateFireworksPicks()">${esc(tDef("plan.browseFireworks", "🎆 Browse NYE Fireworks"))}</button>`}
          <button class="btn btn-link" onclick="switchView('events', document.getElementById('dock-events'))">${esc(t("plan.browseEvents"))}</button>
        </div>
        <div class="curated-section-head">
          <h3>${esc(t("plan.curatedHead"))}</h3>
          <p>${esc(t("plan.curatedSub"))}</p>
        </div>
        ${renderCuratedItinerariesGrid()}
      </div>`;
    return;
  }

  if (mapBtn) {
    mapBtn.classList.toggle("active", planMapVisible);
    mapBtn.setAttribute("aria-pressed", String(planMapVisible));
  }
  if (mapWrap) mapWrap.classList.toggle("hidden", !planMapVisible);

  if (routeLink) {
    if (chosen.length >= 2) {
      const stops = chosen.slice(0, 10).map(e => `${e.Title} ${e.City} FL`);
      const dest = encodeURIComponent(stops[stops.length - 1]);
      const waypoints = stops.slice(0, -1).map(s => encodeURIComponent(s)).join("%7C");
      routeLink.href = `https://www.google.com/maps/dir/?api=1&destination=${dest}&waypoints=${waypoints}&travelmode=driving`;
      routeLink.classList.remove("hidden");
    } else {
      routeLink.classList.add("hidden");
    }
  }

  const metrics = computeLineupLegMetrics(chosen);
  const summaryHtml = chosen.length >= 2 ? `
    <div class="plan-route-summary">
      <span>${esc(t("plan.summaryStops", { count: chosen.length }))}</span>
      <div class="plan-route-stats">
        <span>${esc(t("plan.summaryMiles", { mi: metrics.totalMiles.toFixed(1) }))}</span>
        <span>${esc(t("plan.summaryMins", { mins: metrics.totalMins }))}</span>
      </div>
    </div>
  ` : "";

  const budgetHtml = renderPlanBudgetCard(chosen);

  const stopsHtml = chosen.map((e, i) => {
    const mapsQuery = encodeURIComponent(`${e.Title} ${e.City} FL`);
    const reorderHtml = chosen.length > 1 ? `
      <button class="btn btn-link plan-reorder-btn" onclick="moveSavedEvent('${jsArg(e.ID)}', -1)" aria-label="${esc(t("plan.moveUp"))}" title="${esc(t("plan.moveUp"))}" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button class="btn btn-link plan-reorder-btn" onclick="moveSavedEvent('${jsArg(e.ID)}', 1)" aria-label="${esc(t("plan.moveDown"))}" title="${esc(t("plan.moveDown"))}" ${i === chosen.length - 1 ? 'disabled' : ''}>↓</button>
    ` : "";
    const legHtml = (i < chosen.length - 1 && metrics.legs[i]) ? `
      <div class="plan-leg-connector">${esc(t("plan.legDrive", { mi: metrics.legs[i].miles.toFixed(1), mins: metrics.legs[i].mins, n: i + 2 }))}</div>
    ` : "";
    const badge = getPriceBadge(e);
    return `
      <div class="route-card" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px;">
        <div style="flex:1; min-width:210px;">
          <span class="price-badge ${badge.cls}" style="margin-bottom:6px; display:inline-block;">${esc(t("card.stopNum", { n: i + 1 }))} • ${esc(badge.text)}</span>
          <h3 class="plan-event-title">
            <button type="button" class="plan-title-btn" onclick="openEventDetailModal('${jsArg(e.ID)}', this)" aria-label="${esc(t("plan.viewFullCardAria", { title: e.Title }))}">
              <span>${esc(e.Title)}</span>
              <span class="plan-title-chevron" aria-hidden="true">›</span>
            </button>
          </h3>
          <div style="font-size:0.82rem; color:var(--pine); font-weight:700;">📍 ${esc(e.City)} • ${esc(formatFriendlyDateRange(e.Start_Date, e.End_Date))}</div>
          <div style="font-size:0.8rem; margin-top:4px;"><strong>${esc(t("card.priceLabel"))}</strong> ${esc(e.Admission_Cost)} • <strong>${esc(t("card.hoursLabel"))}</strong> ${esc(e.Best_Time)}</div>
          <div style="font-size:0.8rem; margin-top:2px; color:var(--muted);"><strong>${esc(t("card.parkingLabel"))}</strong> ${esc(e.Parking_Details)}</div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          ${reorderHtml}
          <a class="vibe-pill-btn tiktok" href="https://www.tiktok.com/search?q=${encodeURIComponent((e.Title + ' ' + e.City).trim())}" target="_blank" rel="noopener">🎬 TikTok ↗</a>
          <a class="vibe-pill-btn ig" href="https://www.instagram.com/explore/search/keyword/?q=${encodeURIComponent((e.Title + ' ' + e.City).trim())}" target="_blank" rel="noopener">📸 IG ↗</a>
          <a class="btn btn-link" href="https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}" target="_blank" rel="noopener">${esc(t("plan.go"))}</a>
          <button class="btn btn-link" onclick="toggleSave('${jsArg(e.ID)}'); renderPlan();">${esc(t("plan.remove"))}</button>
        </div>
      </div>
      ${legHtml}
    `;
  }).join("");

  const lastStop = chosen[chosen.length - 1];
  const [lastLat, lastLon] = getEventCoords(lastStop);
  const nearCluster = findNearestLightClusterForCoords(lastLat, lastLon, 35);
  const fmSuffix = nearCluster && nearCluster.fmCount ? ` • ${esc(t("lights.fmCountBadge", { count: nearCluster.fmCount }))}` : "";
  const lightPairingHtml = nearCluster ? `
    <div class="lineup-light-pairing">
      ${nearCluster.photoUrl ? `<img class="lineup-light-thumb" src="${safePhotoUrl(nearCluster.photoUrl)}" alt="${esc(nearCluster.cluster)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove();" />` : ""}
      <div class="lineup-light-info">
        <div class="lineup-light-kicker">${esc(t("plan.finishNightKicker"))}</div>
        <div style="font-family:'Fraunces',serif; font-size:1.05rem; margin-bottom:2px;">${esc(nearCluster.cluster)}</div>
        <div style="font-size:0.79rem; color:var(--muted);">
          ${t("plan.startsNear", { name: esc(nearCluster.leadStop.Display_Name), mi: nearCluster.miles.toFixed(1), mins: nearCluster.mins, stop: chosen.length, count: nearCluster.stops.length, fm: fmSuffix })}
        </div>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn btn-gold" onclick="jumpToLightCluster('${jsArg(nearCluster.cluster)}')">${esc(t("plan.viewLightRoute"))}</button>
        <a class="btn btn-route" href="${esc(nearCluster.mapsUrl)}" target="_blank" rel="noopener">${esc(t("plan.go"))}</a>
      </div>
    </div>
  ` : "";

  const checklistHtml = renderPlanChecklist(chosen, nearCluster);

  const curatedLauncherHtml = `
    <details class="curated-launcher">
      <summary><span>${esc(t("plan.curatedLauncher"))}</span><span>▾</span></summary>
      ${renderCuratedItinerariesGrid()}
    </details>
  `;

  container.innerHTML = summaryHtml + stopsHtml + lightPairingHtml + budgetHtml + checklistHtml + curatedLauncherHtml;
  if (planMapVisible) {
    ensureLeaflet().then(() => renderPlanMap(chosen)).catch(() => {});
  }
}

let activeEventDetailId = null;

function renderEventDetailModal() {
  if (!activeEventDetailId) return false;
  const ev = allEvents.find(e => e.ID === activeEventDetailId);
  const body = document.getElementById("eventDetailModalBody");
  if (!ev || !body) return false;
  body.innerHTML = buildEventCardHtml(ev);
  const drawer = body.querySelector(".insider-drawer");
  if (drawer) drawer.open = true;
  return true;
}

function openEventDetailModal(eventId, triggerEl = null) {
  if (!eventId) return;
  const ev = allEvents.find(e => e.ID === eventId);
  if (!ev) return;
  activeEventDetailId = ev.ID;
  if (!renderEventDetailModal()) return;
  const body = document.getElementById("eventDetailModalBody");
  if (body) body.scrollTop = 0;
  trackFeature("lineup-event-detail", "📌 Lineup: Opened Full Card");
  openModal("eventDetailModal", triggerEl);
}

function toggleSave(id, btnEl = null) {
  if (!id) return;
  const wasEmpty = savedIds.length === 0;
  const adding = !savedIds.includes(id);
  savedIds = adding ? [...savedIds, id] : savedIds.filter(x => x !== id);
  store.set("cfl_saved_2026", JSON.stringify(savedIds));
  triggerHaptic(adding ? 18 : 10);
  if (adding) {
    trackFeature("event-save", "❤️ Event: Saved to Lineup");
    let cx = null, cy = null;
    if (btnEl && typeof btnEl.getBoundingClientRect === "function") {
      const rect = btnEl.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
    }
    fireConfetti(cx, cy, wasEmpty ? 46 : 26);
    if (wasEmpty) {
      showToast(t("toasts.savedFirst"));
    } else {
      showToast(t("toasts.savedCount", { count: savedIds.length }));
    }
  }
  updateBadges(adding);
  syncSaveButtons(id, adding);
  const planView = document.getElementById("view-plan");
  if (planView && !planView.classList.contains("hidden")) {
    renderPlan();
  }
}

// Update only the affected Save buttons (grid + map popups) so open drawers, photos and scroll position stay put.
function syncSaveButtons(id, isSaved) {
  document.querySelectorAll("[data-save-id]").forEach(b => {
    if (b.dataset.saveId !== id) return;
    b.classList.toggle("saved", isSaved);
    b.setAttribute("aria-pressed", String(isSaved));
    b.textContent = isSaved ? t("card.saved") : t("card.save");
    if (isSaved) {
      b.classList.remove("just-saved");
      void b.offsetWidth;
      b.classList.add("just-saved");
    }
  });
}

function updateBadges(animate = false) {
  const badge = document.getElementById("savedBadge");
  badge.textContent = savedIds.length;
  if (animate) {
    badge.classList.remove("bump");
    void badge.offsetWidth;
    badge.classList.add("bump");
  }
}

function isInAppWebView() {
  const ua = String(navigator.userAgent || "");
  return /FBAN|FBAV|Instagram|TikTok|BytedanceWebview|LinkedInApp|Snapchat|Line\//i.test(ua);
}

function canUseNativeShare() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function" && window.isSecureContext && !isInAppWebView();
}

function canShareStoryFile(file) {
  if (!file || !canUseNativeShare() || typeof navigator.canShare !== "function") return false;
  try {
    return !!navigator.canShare({ files: [file] });
  } catch (e) {
    return false;
  }
}

function buildShareUrl(params) {
  const obj = params || {};
  const lang = typeof I18N !== "undefined" ? I18N.getLanguage() : "en";
  if (obj.event && !obj.lineup) {
    const id = encodeURIComponent(String(obj.event).trim());
    return `${APP_URL}s/e/${id}${lang && lang !== "en" ? `?lang=${encodeURIComponent(lang)}` : ""}`;
  }
  if (obj.lineup) {
    const sp = new URLSearchParams();
    sp.set("lineup", String(obj.lineup));
    if (lang && lang !== "en") sp.set("lang", lang);
    return `${APP_URL}s/plan?${sp.toString()}`;
  }
  const sp = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  });
  if (lang && lang !== "en") sp.set("lang", lang);
  const qs = sp.toString();
  return qs ? `${APP_URL}?${qs}` : APP_URL;
}

async function shareEvent(id) {
  const ev = allEvents.find(e => e.ID === id);
  if (!ev) return;
  trackFeature("share-event", "📤 Share: Event Link");
  const shareUrl = buildShareUrl({ event: ev.ID });
  const textKey = activeAudience === "TEENS" ? "toasts.shareEventTeen" : "toasts.shareEventText";
  const shareText = t(textKey, { title: ev.Title, city: ev.City, dates: formatFriendlyDateRange(ev.Start_Date, ev.End_Date), cost: ev.Admission_Cost });
  if (canUseNativeShare()) {
    try {
      await navigator.share({ title: ev.Title, text: shareText, url: shareUrl });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const ok = await copyText(`${shareText} ${shareUrl}`);
  showToast(ok ? t("toasts.eventLinkCopied") : t("toasts.copyFromAddressBar"));
}

async function shareLineupLink() {
  const chosen = getSavedEvents();
  if (!chosen.length) {
    showToast(t("toasts.saveOneFirst"));
    return;
  }
  trackFeature("share-lineup", "📤 Share: Lineup Link");
  const link = buildShareUrl({ lineup: chosen.map(e => e.ID).join(",") });
  const text = t("toasts.shareLineupText", { count: chosen.length });
  if (canUseNativeShare()) {
    try {
      await navigator.share({ title: t("plan.title"), text, url: link });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const ok = await copyText(`${text} ${link}`);
  showToast(ok ? t("toasts.lineupLinkCopied") : t("toasts.couldNotCopyLink"));
}

async function copyGroupChatPoll() {
  const chosen = getSavedEvents();
  if (!chosen.length) {
    showToast(t("toasts.saveOneFirst"));
    return;
  }
  const nums = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
  const link = buildShareUrl({ lineup: chosen.map(e => e.ID).join(",") });
  const lines = chosen.slice(0, 10).map((e, i) => {
    const badge = getPriceBadge(e).text;
    return `${nums[i] || (i + 1) + "."} ${e.Title} — ${e.City} (${formatFriendlyDateRange(e.Start_Date, e.End_Date)} • ${badge})`;
  });
  const text = `${t("toasts.pollHeader")}\n\n${lines.join("\n")}\n\n${t("toasts.pollFooter")}\n${link}`;
  if (await copyText(text)) {
    showToast(t("toasts.pollCopied"));
  } else if (canUseNativeShare()) {
    try { await navigator.share({ title: t("plan.title"), text }); } catch (e) {}
  } else {
    showToast(t("toasts.couldNotCopyRetry"));
  }
}

async function copyPlanText() {
  const chosen = getSavedEvents();
  if (!chosen.length) {
    showToast(t("toasts.saveOneFirst"));
    return;
  }
  const link = buildShareUrl({ lineup: chosen.map(e => e.ID).join(",") });
  const text = `${t("toasts.copyPlanHeader")}\n\n` + chosen.map((e, i) =>
    `${i + 1}. ${e.Title} (${e.City} • ${formatFriendlyDateRange(e.Start_Date, e.End_Date)})\n   • ${t("card.priceLabel")} ${e.Admission_Cost}\n   • ${t("card.hoursLabel")} ${e.Best_Time}\n   • ${t("card.parkingLabel")} ${e.Parking_Details}`
  ).join("\n\n") + `\n\n${t("toasts.copyPlanFooter")} ${link}`;

  if (await copyText(text)) {
    showToast(t("toasts.lineupTextCopied"));
  } else if (canUseNativeShare()) {
    try { await navigator.share({ title: t("plan.title"), text }); } catch (e) {}
  } else {
    showToast(t("toasts.couldNotCopyRetry"));
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

let qrLibPromise = null;
function ensureQrLib() {
  if (typeof window.qrcode === "function") return Promise.resolve();
  if (qrLibPromise) return qrLibPromise;
  qrLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return qrLibPromise;
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (let i = 0; i < words.length; i++) {
    const test = current ? current + " " + words[i] : words[i];
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(" ");
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(trimmed + "…").width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? trimmed : trimmed + "…");
        return lines;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

let storyTheme = "pine";
let storyDebounceTimer = null;
let lastStoryDataUrl = "";
let lastStoryFile = null;

function setStoryTitle(title) {
  const inp = document.getElementById("storyTitleInput");
  if (inp) inp.value = title;
  renderStoryCardCanvas();
}

function setStoryTheme(theme) {
  storyTheme = theme;
  ["pine", "film", "neon", "nye", "reyes", "wrapped"].forEach(k => {
    const b = document.getElementById("stTheme-" + k);
    if (b) {
      b.classList.toggle("active", k === theme);
      b.setAttribute("aria-pressed", String(k === theme));
    }
  });
  renderStoryCardCanvas();
}

function debouncedStoryRender() {
  clearTimeout(storyDebounceTimer);
  storyDebounceTimer = setTimeout(renderStoryCardCanvas, 120);
}

async function openHolidayWrappedCard() {
  storyTheme = "wrapped";
  ["pine", "film", "neon", "nye", "reyes", "wrapped"].forEach(k => {
    const b = document.getElementById("stTheme-" + k);
    if (b) {
      b.classList.toggle("active", k === "wrapped");
      b.setAttribute("aria-pressed", String(k === "wrapped"));
    }
  });
  const titleInp = document.getElementById("storyTitleInput");
  if (titleInp) {
    titleInp.value = t("modals.story.preset7");
  }
  openModal("storyModal");
  await ensureQrLib().catch(() => {});
  await renderStoryCardCanvas();
}

async function openStoryCardStudio() {
  const chosen = getSavedEvents();
  const completedRoutes = getCompletedClusters();
  const hasAnyWrappedStats = stampedStops.length > 0 || movieWatchedIds.length > 0 || movieWatchlistIds.length > 0;
  if (!chosen.length && !completedRoutes.length) {
    if (hasAnyWrappedStats) {
      return openHolidayWrappedCard();
    }
    showToast(t("toasts.storyNeedsStop"));
    return;
  }
  if (activeSeason === "NYE") storyTheme = "nye";
  else if (activeSeason === "REYES") storyTheme = "reyes";
  else if (storyTheme === "wrapped" && chosen.length) storyTheme = "pine";
  ["pine", "film", "neon", "nye", "reyes", "wrapped"].forEach(k => {
    const b = document.getElementById("stTheme-" + k);
    if (b) {
      b.classList.toggle("active", k === storyTheme);
      b.setAttribute("aria-pressed", String(k === storyTheme));
    }
  });
  const titleInp = document.getElementById("storyTitleInput");
  if (titleInp && (!titleInp.value.trim() || titleInp.dataset.autoDefault !== "0")) {
    titleInp.value = activeSeason === "NYE"
      ? t("modals.story.preset5")
      : activeSeason === "REYES"
      ? t("modals.story.preset6")
      : t("modals.story.defaultHeadline");
  }
  openModal("storyModal");
  await ensureQrLib().catch(() => {});
  await renderStoryCardCanvas();
}

const STORY_THEMES = {
  pine: {
    bgStops: ["#091A14", "#164331", "#0A1410"],
    orb1: "rgba(252, 211, 77, 0.14)",
    orb2: "rgba(52, 211, 153, 0.12)",
    border: "#FCD34D",
    kicker: "#FCD34D",
    title: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.10)",
    cardStroke: "rgba(255, 255, 255, 0.14)",
    meta: "#34D399",
    evTitle: "#FFFFFF",
    evSub: "#FDE68A",
    footer: "#A3B5AC",
    qrBg: "#FFFFFF",
    qrFg: "#091A14"
  },
  film: {
    bgStops: ["#FAF6EE", "#F3EBD9", "#EFE5CF"],
    orb1: "rgba(217, 119, 6, 0.10)",
    orb2: "rgba(27, 67, 50, 0.08)",
    border: "#1B4332",
    kicker: "#B91C1C",
    title: "#18201C",
    cardBg: "#FFFFFF",
    cardStroke: "#D8CEBC",
    meta: "#1B4332",
    evTitle: "#18201C",
    evSub: "#92400E",
    footer: "#4B5751",
    qrBg: "#FFFFFF",
    qrFg: "#18201C"
  },
  neon: {
    bgStops: ["#0B0A1F", "#1E1145", "#090B1A"],
    orb1: "rgba(244, 114, 182, 0.20)",
    orb2: "rgba(56, 189, 248, 0.18)",
    border: "#38BDF8",
    kicker: "#F472B6",
    title: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.09)",
    cardStroke: "rgba(56, 189, 248, 0.35)",
    meta: "#38BDF8",
    evTitle: "#FFFFFF",
    evSub: "#F9A8D4",
    footer: "#CBD5E1",
    qrBg: "#FFFFFF",
    qrFg: "#0B0A1F"
  },
  nye: {
    kickerKey: "modals.story.kickerNye",
    bgStops: ["#090D26", "#1E1B4B", "#0B102E"],
    orb1: "rgba(252, 211, 77, 0.22)",
    orb2: "rgba(56, 189, 248, 0.20)",
    border: "#FCD34D",
    kicker: "#FCD34D",
    title: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.10)",
    cardStroke: "rgba(252, 211, 77, 0.38)",
    meta: "#7DD3FC",
    evTitle: "#FFFFFF",
    evSub: "#FDE68A",
    footer: "#CBD5E1",
    qrBg: "#FFFFFF",
    qrFg: "#0F172A"
  },
  reyes: {
    kickerKey: "modals.story.kickerReyes",
    bgStops: ["#1E1033", "#581C87", "#2E1065"],
    orb1: "rgba(251, 191, 36, 0.24)",
    orb2: "rgba(192, 132, 252, 0.22)",
    border: "#FBBF24",
    kicker: "#FCD34D",
    title: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.11)",
    cardStroke: "rgba(251, 191, 36, 0.42)",
    meta: "#FDE68A",
    evTitle: "#FFFFFF",
    evSub: "#E9D5FF",
    footer: "#DDD6FE",
    qrBg: "#FFFFFF",
    qrFg: "#2E1065"
  },
  wrapped: {
    kickerKey: "modals.story.kickerWrapped",
    bgStops: ["#081A14", "#1B3B2B", "#2B1128"],
    orb1: "rgba(251, 191, 36, 0.26)",
    orb2: "rgba(244, 114, 182, 0.20)",
    border: "#FBBF24",
    kicker: "#FCD34D",
    title: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.11)",
    cardStroke: "rgba(251, 191, 36, 0.40)",
    meta: "#34D399",
    evTitle: "#FFFFFF",
    evSub: "#FDE68A",
    footer: "#CBD5E1",
    qrBg: "#FFFFFF",
    qrFg: "#081A14"
  }
};

function getHolidayWrappedSummary() {
  const lightsCount = allLights.filter(s => stampedStops.includes(s.Route_ID)).length;
  const routesDone = getCompletedClusters().length;
  const eventsCount = savedIds.length;
  const moviesCount = allMovies.filter(m => movieWatchedIds.includes(m.ID)).length;
  const hallmarkBingo = getWinningBingoIndices(getBingoBoardState("hallmark").marked).lines;
  const lightsBingo = getWinningBingoIndices(getBingoBoardState("lights").marked).lines;
  const totalBingos = hallmarkBingo + lightsBingo;

  let persona = t("modals.story.personaExplorer");
  if (lightsCount >= 8 || routesDone >= 1) persona = t("modals.story.personaGriswold");
  else if (moviesCount >= 5) persona = t("modals.story.personaCozy");
  else if (eventsCount >= 4) persona = t("modals.story.personaHost");

  const watchedMovies = allMovies.filter(m => movieWatchedIds.includes(m.ID));
  const topHighlight = getSavedEvents()[0]?.Title ||
    (watchedMovies[0] ? `🍿 ${watchedMovies[0].Title}` : "") ||
    (getCompletedClusters()[0] ? `🚗 ${getCompletedClusters()[0]}` : t("modals.story.wrappedDefaultHighlight"));

  return { lightsCount, routesDone, eventsCount, moviesCount, totalBingos, persona, topHighlight };
}

async function renderStoryCardCanvas() {
  const chosen = getSavedEvents();
  const completedRoutes = getCompletedClusters();
  const th = STORY_THEMES[storyTheme] || STORY_THEMES.pine;
  const fallbackHeadline = storyTheme === "wrapped" ? t("modals.story.preset7") : t("modals.story.defaultHeadline");
  const customTitle = ((document.getElementById("storyTitleInput") && document.getElementById("storyTitleInput").value) || fallbackHeadline).trim() || fallbackHeadline;

  const canvas = document.getElementById("storyCanvas");
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, th.bgStops[0]);
  grad.addColorStop(0.5, th.bgStops[1]);
  grad.addColorStop(1, th.bgStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  ctx.fillStyle = th.orb1;
  ctx.beginPath(); ctx.arc(920, 220, 230, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = th.orb2;
  ctx.beginPath(); ctx.arc(160, 1650, 270, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = th.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, 984, 1824);

  if (storyTheme === "film") {
    ctx.fillStyle = "rgba(24, 32, 28, 0.14)";
    for (let sy = 90; sy < 1820; sy += 90) {
      ctx.fillRect(62, sy, 16, 36);
      ctx.fillRect(1002, sy, 16, 36);
    }
  }

  ctx.fillStyle = th.kicker;
  ctx.font = "800 30px 'Plus Jakarta Sans', sans-serif";
  const kickerLabel = th.kickerKey ? t(th.kickerKey) : "ORLANDO LIGHTS & HOLIDAY HUB • 2026";
  ctx.fillText(kickerLabel, 96, 138);

  ctx.fillStyle = th.title;
  ctx.font = "700 68px 'Fraunces', Georgia, serif";
  const headLines = wrapCanvasText(ctx, customTitle, 888, 2);
  headLines.forEach((ln, idx) => ctx.fillText(ln, 96, 222 + idx * 78));

  let y = headLines.length > 1 ? 355 : 292;

  if (storyTheme === "wrapped") {
    const w = getHolidayWrappedSummary();
    // Personality Badge Pill
    ctx.fillStyle = "rgba(251, 191, 36, 0.20)";
    ctx.beginPath();
    roundRectPath(ctx, 96, y, 888, 128, 28);
    ctx.fill();
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = th.kicker;
    ctx.font = "800 24px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(t("modals.story.wrappedPersonaKicker").toUpperCase(), 134, y + 48);
    ctx.fillStyle = th.title;
    ctx.font = "700 42px 'Fraunces', Georgia, serif";
    ctx.fillText(w.persona, 134, y + 102);
    y += 164;

    // 2x2 Big Stat Cards
    const stats = [
      { icon: "🎄", val: `${w.lightsCount}/${allLights.length || 64}`, label: t("modals.story.wrappedLights") },
      { icon: "🍿", val: `${w.moviesCount}/${allMovies.length || 64}`, label: t("modals.story.wrappedMovies") },
      { icon: "📌", val: `${w.eventsCount}`, label: t("modals.story.wrappedEvents") },
      { icon: "🎲", val: `${w.totalBingos}`, label: t("modals.story.wrappedBingos") }
    ];
    const cardW = 428, cardH = 264, gap = 32;
    stats.forEach((st, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = 96 + col * (cardW + gap);
      const cy = y + row * (cardH + gap);
      ctx.fillStyle = th.cardBg;
      ctx.beginPath();
      roundRectPath(ctx, cx, cy, cardW, cardH, 26);
      ctx.fill();
      ctx.strokeStyle = th.cardStroke;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = "700 48px 'Plus Jakarta Sans', sans-serif";
      ctx.fillStyle = th.title;
      ctx.fillText(st.icon, cx + 32, cy + 72);

      ctx.font = "700 72px 'Fraunces', Georgia, serif";
      ctx.fillStyle = th.kicker;
      ctx.fillText(st.val, cx + 32, cy + 168);

      ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
      ctx.fillStyle = th.evTitle;
      const lblLines = wrapCanvasText(ctx, st.label, cardW - 64, 2);
      lblLines.forEach((ln, li) => ctx.fillText(ln, cx + 32, cy + 216 + li * 32));
    });
    y += (cardH * 2) + gap + 36;

    // Top Highlight Card
    ctx.fillStyle = th.cardBg;
    ctx.beginPath();
    roundRectPath(ctx, 96, y, 888, 178, 26);
    ctx.fill();
    ctx.strokeStyle = th.cardStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = th.meta;
    ctx.font = "800 25px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(t("modals.story.wrappedHighlightKicker").toUpperCase(), 132, y + 54);
    ctx.fillStyle = th.evTitle;
    ctx.font = "700 38px 'Fraunces', Georgia, serif";
    const hlLines = wrapCanvasText(ctx, w.topHighlight, 816, 2);
    hlLines.forEach((ln, li) => ctx.fillText(ln, 132, y + 108 + li * 46));
  } else {
    const shown = chosen.slice(0, 4);
    const extraCount = Math.max(0, chosen.length - shown.length);

    shown.forEach((ev, idx) => {
      ctx.fillStyle = th.cardBg;
      ctx.beginPath();
      roundRectPath(ctx, 96, y, 888, 260, 26);
      ctx.fill();
      ctx.strokeStyle = th.cardStroke;
      ctx.lineWidth = 2;
      ctx.stroke();

      const badge = getPriceBadge(ev).text;
      ctx.fillStyle = th.meta;
      ctx.font = "800 26px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`${t("card.stopNum", { n: idx + 1 }).toUpperCase()}  •  ${badge}  •  ${ev.City.toUpperCase()}`, 132, y + 52);

      ctx.fillStyle = th.evTitle;
      ctx.font = "700 38px 'Fraunces', Georgia, serif";
      const titleLines = wrapCanvasText(ctx, ev.Title, 816, 2);
      titleLines.forEach((ln, li) => ctx.fillText(ln, 132, y + 106 + li * 46));

      ctx.fillStyle = th.evSub;
      ctx.font = "600 26px 'Plus Jakarta Sans', sans-serif";
      const subText = `📅 ${formatFriendlyDateRange(ev.Start_Date, ev.End_Date)}  •  ⏰ ${ev.Best_Time}`;
      const subLines = wrapCanvasText(ctx, subText, 816, 1);
      ctx.fillText(subLines[0] || "", 132, y + (titleLines.length > 1 ? 214 : 182));

      y += 282;
    });

    if (extraCount > 0) {
      ctx.fillStyle = th.kicker;
      ctx.font = "800 30px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(t("modals.story.canvasMoreStops", { count: extraCount }), 96, y + 36);
      y += 66;
    }

    if (completedRoutes.length > 0 && y < 1540) {
      ctx.fillStyle = th.cardBg;
      ctx.beginPath();
      roundRectPath(ctx, 96, y + 8, 888, 128, 22);
      ctx.fill();
      ctx.fillStyle = th.kicker;
      ctx.font = "800 28px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(t("modals.story.canvasBadges", { count: completedRoutes.length }), 132, y + 56);
      ctx.fillStyle = th.evTitle;
      ctx.font = "600 26px 'Plus Jakarta Sans', sans-serif";
      const rLines = wrapCanvasText(ctx, completedRoutes.slice(0, 2).join(" • "), 816, 1);
      ctx.fillText(rLines[0] || "", 132, y + 102);
    }
  }

  // Footer + Scannable QR Code to this exact lineup
  const shareLink = buildShareUrl(
    chosen.length ? { lineup: chosen.map(e => e.ID).join(",") } : {}
  );

  let drewQr = false;
  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(shareLink);
      qr.make();
      const modCount = qr.getModuleCount();
      const qrBox = 196;
      const pad = 14;
      const qrX = 984 - qrBox;
      const qrY = 1838 - qrBox;
      ctx.fillStyle = th.qrBg;
      ctx.beginPath();
      roundRectPath(ctx, qrX, qrY, qrBox, qrBox, 18);
      ctx.fill();
      const cell = (qrBox - pad * 2) / modCount;
      ctx.fillStyle = th.qrFg;
      for (let r = 0; r < modCount; r++) {
        for (let c = 0; c < modCount; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(qrX + pad + c * cell, qrY + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
          }
        }
      }
      drewQr = true;
    } catch (e) {}
  }

  ctx.fillStyle = th.kicker;
  ctx.font = "800 28px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(drewQr ? t("modals.story.canvasScan") : t("modals.story.canvasBuildFree"), 96, 1742);
  ctx.fillStyle = th.footer;
  ctx.font = "700 30px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("orlando-lights-2026.netlify.app", 96, 1794);

  lastStoryDataUrl = canvas.toDataURL("image/png");
  document.getElementById("storyPreview").src = lastStoryDataUrl;
  document.getElementById("storyDownloadLink").href = lastStoryDataUrl;

  // Pre-build File object so navigator.share executes synchronously inside the user's tap gesture
  lastStoryFile = null;
  try {
    const blob = await new Promise(res => canvas.toBlob(res, "image/png"));
    if (blob && typeof File === "function") {
      lastStoryFile = new File([blob], "Orlando-Lights-Lineup-2026.png", { type: "image/png" });
    }
  } catch (e) {}

  const shareBtn = document.getElementById("storyShareBtn");
  if (shareBtn) {
    shareBtn.textContent = canShareStoryFile(lastStoryFile) ? t("modals.story.shareStory") : t("modals.story.saveStory");
  }
}

async function shareStoryImage() {
  if (canShareStoryFile(lastStoryFile)) {
    try {
      await navigator.share({ files: [lastStoryFile], title: t("modals.story.defaultHeadline") });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const a = document.getElementById("storyDownloadLink");
  if (a && lastStoryDataUrl) {
    a.click();
    showToast(t("toasts.storySaved"));
  }
}

let lastClearedSaved = [];
function clearSaved() {
  if (!savedIds.length) return;
  lastClearedSaved = [...savedIds];
  savedIds = [];
  store.set("cfl_saved_2026", "[]");
  updateBadges();
  renderEvents();
  renderPlan();
  const el = document.getElementById("toast");
  el.innerHTML = t("toasts.lineupCleared");
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 5000);
}
function undoClearSaved() {
  if (!lastClearedSaved.length) return;
  savedIds = [...lastClearedSaved];
  lastClearedSaved = [];
  store.set("cfl_saved_2026", JSON.stringify(savedIds));
  updateBadges();
  renderEvents();
  renderPlan();
  showToast(t("toasts.lineupRestored"));
}

let modalScrollY = 0;
function openModal(id, triggerEl = null) {
  if (!document.querySelector(".modal-bg.open")) {
    lastFocusedEl = triggerEl || document.activeElement;
    modalScrollY = window.scrollY || 0;
    document.body.style.position = "fixed";
    document.body.style.top = `-${modalScrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.classList.add("modal-open");
  }
  const modal = document.getElementById(id);
  modal.classList.add("open");
  const firstFocusable = modal.querySelector("button, input, select, a[href]");
  if (firstFocusable) {
    try { firstFocusable.focus({ preventScroll: true }); } catch (e) { firstFocusable.focus(); }
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  modal.classList.remove("open");
  if (!document.querySelector(".modal-bg.open")) {
    document.body.classList.remove("modal-open");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    window.scrollTo(0, modalScrollY);
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  }
}

document.addEventListener("keydown", (e) => {
  const openModals = document.querySelectorAll(".modal-bg.open");
  if (!openModals.length) return;
  if (e.key === "Escape") {
    openModals.forEach(m => closeModal(m.id));
    return;
  }
  if (e.key === "Tab") {
    const activeModal = openModals[openModals.length - 1];
    const focusables = [...activeModal.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")]
      .filter(el => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  }
});

document.querySelectorAll(".modal-bg").forEach(bg => {
  bg.addEventListener("click", (e) => { if (e.target === bg) closeModal(bg.id); });
});

async function saveNewLight() {
  const name = document.getElementById("newLightName").value.trim();
  const cluster = document.getElementById("newLightCluster").value;
  const address = document.getElementById("newLightAddress").value.trim();
  const fm = document.getElementById("newLightFM").value.trim() || "Visual Display";
  const notes = document.getElementById("newLightNotes").value.trim() || "Neighborhood holiday light display.";

  if (!name || !address) {
    showToast("Enter both a display name and street address.");
    return;
  }

  const newId = "LGT-" + String(allLights.length + 1).padStart(2, "0");
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const newStop = {
    Route_ID: newId,
    Cluster_Name: cluster,
    Display_Name: name,
    Neighborhood_City: address.split(",")[1] ? address.split(",")[1].trim() : "Central FL",
    Street_Address: address,
    FM_Radio_Station: fm,
    Hours: "6:00 PM – 10:00 PM",
    Highlights_and_Notes: notes,
    Best_Order_Stop: "New Stop",
    Google_Maps_Route_Link: mapsUrl
  };

  allLights.push(newStop);
  renderLights();

  const tsvRow = [newStop.Route_ID, newStop.Cluster_Name, newStop.Display_Name, newStop.Neighborhood_City, newStop.Street_Address, newStop.FM_Radio_Station, newStop.Hours, newStop.Highlights_and_Notes, newStop.Best_Order_Stop, newStop.Google_Maps_Route_Link].join("\t");
  const copied = await copyText(tsvRow);
  closeModal("submitModal");
  showToast(copied ? "Preview added & row copied — paste into Neighborhood_Lights." : "Preview added, but copying failed.");
}

async function copyAppsScript() {
  const ok = await copyText(document.getElementById("appsScriptCode").textContent);
  showToast(ok ? "48-Hour Apps Script copied!" : "Couldn't copy — select the code manually.");
}

document.addEventListener("focusin", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) document.body.classList.add("kbd-open");
});
document.addEventListener("focusout", () => {
  setTimeout(() => {
    const a = document.activeElement;
    if (!a || (a.tagName !== "INPUT" && a.tagName !== "TEXTAREA")) document.body.classList.remove("kbd-open");
  }, 100);
});
(function enableChipWheelScroll() {
  const scroller = document.querySelector(".chip-scroller");
  if (!scroller) return;
  scroller.addEventListener("wheel", (e) => {
    if (scroller.scrollWidth > scroller.clientWidth && e.deltaY !== 0 && !e.shiftKey) {
      scroller.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });
})();
(function initScrollTopBtn() {
  const btn = document.getElementById("scrollTopBtn");
  if (!btn) return;
  let ticking = false;
  let lastY = window.scrollY || 0;
  let hideTimer = null;
  let hoveredOrFocused = false;

  const scheduleHide = () => {
    clearTimeout(hideTimer);
    if (hoveredOrFocused) return;
    hideTimer = setTimeout(() => btn.classList.remove("visible"), 2800);
  };

  btn.addEventListener("mouseenter", () => { hoveredOrFocused = true; clearTimeout(hideTimer); });
  btn.addEventListener("focus", () => { hoveredOrFocused = true; clearTimeout(hideTimer); });
  btn.addEventListener("mouseleave", () => { hoveredOrFocused = false; if (btn.classList.contains("visible")) scheduleHide(); });
  btn.addEventListener("blur", () => { hoveredOrFocused = false; if (btn.classList.contains("visible")) scheduleHide(); });

  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || 0;
      const delta = y - lastY;
      lastY = y;
      if (y <= 360 || delta > 4) {
        clearTimeout(hideTimer);
        btn.classList.remove("visible");
      } else if (y > 560 && delta < -6) {
        btn.classList.add("visible");
        scheduleHide();
      }
      ticking = false;
    });
  }, { passive: true });
})();

let lastCommunitySummary = "";

function openCommunityModal(mode = "display", triggerEl = null) {
  const typeEl = document.getElementById("commType");
  const titleEl = document.getElementById("commTitle");
  const statusEl = document.getElementById("communityFormStatus");
  if (typeEl) {
    if (mode === "event") typeEl.value = "Suggest a Holiday Event";
    else if (mode === "coffee") typeEl.value = "Suggest a Local Coffee Shop";
    else if (mode === "update") typeEl.value = "Report Canceled / Changed Info";
    else typeEl.value = "Suggest a Light Display";
  }
  if (statusEl) {
    statusEl.className = "form-status-box hidden";
    statusEl.innerHTML = "";
  }
  if (titleEl && mode === "update" && !titleEl.value) {
    titleEl.placeholder = t("modals.community.titlePhUpdate");
  } else if (titleEl) {
    titleEl.placeholder = mode === "event"
      ? t("modals.community.titlePhEvent")
      : (mode === "coffee" ? t("modals.community.titlePhCoffee") : t("modals.community.titlePhDisplay"));
  }
  openModal("communityModal", triggerEl);
}

async function copyCommunityFallback() {
  if (!lastCommunitySummary) return;
  const ok = await copyText(lastCommunitySummary);
  showToast(ok ? t("toasts.detailsCopied") : t("toasts.copyManually"));
}

async function submitCommunityForm(e) {
  e.preventDefault();
  const form = document.getElementById("communityForm");
  const submitBtn = document.getElementById("commSubmitBtn");
  const statusEl = document.getElementById("communityFormStatus");
  if (!form || !statusEl) return;

  const title = (document.getElementById("commTitle").value || "").trim();
  const location = (document.getElementById("commLocation").value || "").trim();
  if (!title || !location) {
    showToast(t("toasts.communityRequired"));
    return;
  }

  const subType = document.getElementById("commType").value;
  const extra = (document.getElementById("commExtra").value || "").trim();
  const url = (document.getElementById("commUrl").value || "").trim();
  const notes = (document.getElementById("commNotes").value || "").trim();
  lastCommunitySummary = [
    `[${subType}] ${title}`,
    `Location: ${location}`,
    extra ? `FM/Hours: ${extra}` : "",
    url ? `Link: ${url}` : "",
    notes ? `Notes: ${notes}` : ""
  ].filter(Boolean).join("\n");

  const body = new URLSearchParams(new FormData(form)).toString();
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = t("modals.community.sending");
  }

  try {
    const res = await fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
    if (res.ok) {
      form.reset();
      statusEl.className = "form-status-box status-ok";
      statusEl.innerHTML = t("modals.community.statusThanks");
      showToast(t("toasts.communitySuccess"));
    } else {
      throw new Error(`HTTP ${res.status}`);
    }
  } catch (err) {
    statusEl.className = "form-status-box status-info";
    statusEl.innerHTML = isNetlifyHost()
      ? t("modals.community.statusNetFail")
      : t("modals.community.statusLocal");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = t("modals.community.submitBtn");
    }
  }
}

// ===== v10.5: Cozy Night In (Holiday Movie Guide) & Dual Holiday Bingo =====
const MOVIE_SERVICES_LIST = [
  "Netflix",
  "Disney+",
  "Hallmark+",
  "Peacock",
  "GAF / Pure Flix",
  "Prime Video",
  "Hulu",
  "Apple TV+",
  "Live TV / Cable",
  "Free (Tubi/Pluto)"
];

const MOVIE_WATCHED_KEY = "cfl_movie_watched_2026";
const MOVIE_WATCHLIST_KEY = "cfl_movie_watchlist_2026";
const MOVIE_SERVICES_KEY = "cfl_movie_services_2026";

let movieWatchedIds = store.getJSON(MOVIE_WATCHED_KEY, []);
let movieWatchlistIds = store.getJSON(MOVIE_WATCHLIST_KEY, []);
let movieSelectedServices = store.getJSON(MOVIE_SERVICES_KEY, []);
let activeMovieShelf = "ALL";
const movieFlags = {
  liveUpcoming: false,
  noDuds: false,
  shortOnly: false,
  hideWatched: false,
  hallmarkOnly: false,
  freeOnly: false
};
let movieSearchTimer = null;

function normalizeMovieRow(rawObj, rowIndex) {
  if (!rawObj || typeof rawObj !== "object") return null;
  const lookup = {};
  for (const k of Object.keys(rawObj)) {
    lookup[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = String(rawObj[k] ?? "").trim();
  }
  const title = lookup.title || lookup.movie_title || lookup.name || "";
  if (!title) return null;

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const id = lookup.id || lookup.movie_id || (slug ? `mov-${slug}` : `MOV-${String(rowIndex).padStart(3, "0")}`);
  const ratingNum = Number(lookup.rating || lookup.imdb_rating);
  const runtimeNum = Number(lookup.runtime_mins || lookup.runtime);
  const yearNum = Number(lookup.year);

  const out = {
    ID: id,
    Title: title,
    Year: Number.isFinite(yearNum) && yearNum > 1900 ? Math.round(yearNum) : 2026,
    Shelf: lookup.shelf || "New Cozy",
    Network: lookup.network || "Hallmark",
    Streaming_Services: lookup.streaming_services || lookup.streaming || "Hallmark+",
    Premiere_Or_Airing: lookup.premiere_or_airing || lookup.airing || "",
    Rating: Number.isFinite(ratingNum) && ratingNum > 0 ? Math.round(ratingNum * 10) / 10 : 6.5,
    Verdict_Badge: lookup.verdict_badge || lookup.verdict || "Cozy Pick",
    Runtime_Mins: Number.isFinite(runtimeNum) && runtimeNum > 0 ? Math.round(runtimeNum) : 86,
    Age_Band: lookup.age_band || "All Ages",
    Content_Rating: lookup.content_rating || "TV-G",
    Tropes: lookup.tropes || lookup.vibes || "Small-Town",
    Short_Blurb: lookup.short_blurb || lookup.blurb || lookup.description || "",
    Cozy_Twist: lookup.cozy_twist || "",
    Outing_Vibe: (lookup.outing_vibe || "LIGHTS").toUpperCase(),
    IMDb_URL: lookup.imdb_url || lookup.imdb_or_trailer_url || `https://www.imdb.com/find/?q=${encodeURIComponent(title)}`,
    Icon: lookup.icon || "🎬🎄"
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

function parseMoviesCsv(csvText) {
  if (!isValidCsvText(csvText)) return [];
  const head = csvText.slice(0, 600).toLowerCase();
  // Guard against Google Sheets gviz returning Sheet 1 (Events) if no Movies tab exists
  if (!head.includes("streaming_services") && !head.includes("runtime_mins") && !head.includes("cozy_twist")) {
    return [];
  }
  const rows = parseCSV(csvText);
  const headerIdx = rows.findIndex(r =>
    r.some(cell => String(cell || "").trim().toLowerCase() === "streaming_services")
  );
  if (headerIdx === -1) return [];
  const headers = rows[headerIdx];
  const out = [];
  rows.slice(headerIdx + 1).forEach((r, idx) => {
    const raw = {};
    headers.forEach((h, cIdx) => { raw[h] = r[cIdx] || ""; });
    const norm = normalizeMovieRow(raw, idx + 1);
    if (norm) out.push(norm);
  });
  return out;
}

function openMoviesRainyShortcut() {
  switchView("movies", document.getElementById("dock-movies"));
  showToast(t("movies.toastRainyShortcut"));
}

function getMovieServicesArray(movie) {
  return String(movie.Streaming_Services || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}

function getMovieTropesArray(movie) {
  return String(movie.Tropes || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);
}

function matchesMovieAge(movie, ageCode) {
  if (ageCode === "ALL") return true;
  const band = String(movie.Age_Band || "").toLowerCase();
  if (ageCode === "LITTLE") return band.includes("little") || band.includes("3-6") || band.includes("all ages");
  if (ageCode === "FAMILY") return band.includes("family") || band.includes("7-11") || band.includes("all ages") || band.includes("little");
  if (ageCode === "TEENS") return band.includes("teen") || band.includes("12+") || band.includes("all ages") || band.includes("family");
  if (ageCode === "ADULTS") return band.includes("adult") || band.includes("cozy") || band.includes("date");
  return true;
}

function getMovieBannerClass(movie) {
  if (Number(movie.Runtime_Mins) <= 45) return "movie-bg-short";
  const net = String(movie.Network || "").toLowerCase();
  if (net.includes("hallmark")) return "movie-bg-hallmark";
  if (net.includes("netflix")) return "movie-bg-netflix";
  if (net.includes("gaf")) return "movie-bg-gaf";
  if (net.includes("disney")) return "movie-bg-disney";
  return "movie-bg-classic";
}

function getMovieCoordsReference() {
  if (userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lon)) {
    return { lat: userLocation.lat, lon: userLocation.lon, isCustom: true, label: userAreaLabel || t("movies.nearYou") };
  }
  return { lat: 28.5383, lon: -81.3792, isCustom: false, label: "Orlando" };
}

function getNextNightOutSuggestion(movie) {
  const vibe = String(movie.Outing_Vibe || "LIGHTS").toUpperCase();
  const ref = getMovieCoordsReference();

  if (vibe === "LIGHTS" && allLights.length) {
    const cluster = findNearestLightClusterForCoords(ref.lat, ref.lon, 75);
    if (cluster) {
      return {
        type: "lights",
        cluster: cluster.cluster,
        label: cluster.cluster.replace(/^Route\s+[A-Z]:\s*/i, ""),
        miles: Math.round(cluster.miles)
      };
    }
  }

  if (!allEvents.length) return null;
  const activePool = allEvents.filter(ev => !isCanceledEvent(ev) && !isPastEvent(ev));
  const pool = activePool.length ? activePool : allEvents;

  const matcher = (ev) => {
    const blob = `${ev.Title} ${ev.Category} ${ev.Insider_Tip} ${ev.Cultural_Tags || ""}`.toLowerCase();
    if (vibe === "SNOW") return blob.includes("snow") || blob.includes("ice!");
    if (vibe === "SANTA") return isSantaEvent(ev);
    if (vibe === "CONCERT") return isConcertEvent(ev);
    if (vibe === "FAITH") return isFaithEvent(ev);
    if (vibe === "SMALLTOWN") {
      return blob.includes("mount dora") || blob.includes("winter park") || blob.includes("winter garden") ||
        blob.includes("celebration") || blob.includes("sanford") || blob.includes("deland") || blob.includes("tree") || blob.includes("stroll");
    }
    return true;
  };

  let candidates = pool.filter(matcher);
  if (!candidates.length) candidates = pool;

  let best = null;
  for (const ev of candidates) {
    const [eLat, eLng] = getEventCoords(ev);
    const miles = haversineMiles(ref.lat, ref.lon, eLat, eLng);
    if (!best || miles < best.miles) {
      best = { ev, miles };
    }
  }
  if (!best) return null;
  return {
    type: "event",
    eventId: best.ev.ID,
    label: `${best.ev.Title} (${best.ev.City})`,
    miles: Math.round(best.miles)
  };
}

function jumpFromMovieToOuting(type, target) {
  if (type === "lights") {
    jumpToLightCluster(target);
  } else {
    jumpToTwelveDayEvent(target);
  }
}

function renderMovieServicesBar() {
  const row = document.getElementById("movieSubsRow");
  if (!row) return;
  row.innerHTML = MOVIE_SERVICES_LIST.map(svc => {
    const active = movieSelectedServices.includes(svc);
    return `<button type="button" class="movie-sub-chip ${active ? "active" : ""}" aria-pressed="${active}" onclick="toggleMovieService('${jsArg(svc)}')">${active ? "✓ " : ""}${esc(svc)}</button>`;
  }).join("");
  const clearBtn = document.getElementById("clearMovieSubsBtn");
  if (clearBtn) clearBtn.classList.toggle("hidden", movieSelectedServices.length === 0);
}

function toggleMovieService(svc) {
  if (movieSelectedServices.includes(svc)) {
    movieSelectedServices = movieSelectedServices.filter(s => s !== svc);
  } else {
    movieSelectedServices = [...movieSelectedServices, svc];
  }
  store.set(MOVIE_SERVICES_KEY, JSON.stringify(movieSelectedServices));
  renderMovies();
}

function clearMovieServices() {
  movieSelectedServices = [];
  store.set(MOVIE_SERVICES_KEY, "[]");
  renderMovies();
}

function setMovieShelf(shelf) {
  activeMovieShelf = shelf;
  document.querySelectorAll("#movieShelfSwitcher .season-tab").forEach(btn => {
    const active = btn.dataset.mshelf === shelf;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  renderMovies();
}

function toggleMovieFlag(flag) {
  if (!(flag in movieFlags)) return;
  movieFlags[flag] = !movieFlags[flag];
  document.querySelectorAll("[data-mflag]").forEach(btn => {
    const f = btn.dataset.mflag;
    const on = !!movieFlags[f];
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  renderMovies();
}

function onMovieFilterChange() {
  renderMovies();
}

function debouncedRenderMovies() {
  clearTimeout(movieSearchTimer);
  movieSearchTimer = setTimeout(() => renderMovies(), 150);
}

function resetMovieFilters() {
  activeMovieShelf = "ALL";
  movieSelectedServices = [];
  store.set(MOVIE_SERVICES_KEY, "[]");
  Object.keys(movieFlags).forEach(k => { movieFlags[k] = false; });
  const qEl = document.getElementById("movieSearchInput");
  if (qEl) qEl.value = "";
  const ageEl = document.getElementById("movieAgeFilter");
  if (ageEl) ageEl.value = "ALL";
  const trEl = document.getElementById("movieTropeFilter");
  if (trEl) trEl.value = "ALL";
  const sortEl = document.getElementById("movieSortSelect");
  if (sortEl) sortEl.value = "newest";
  document.querySelectorAll("#movieShelfSwitcher .season-tab").forEach(btn => {
    const active = btn.dataset.mshelf === "ALL";
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll("[data-mflag]").forEach(btn => {
    btn.classList.remove("active");
    btn.setAttribute("aria-pressed", "false");
  });
  renderMovies();
}

function isUpcomingLiveBroadcast(movie) {
  if (!movie || !movie.Broadcast_Time || !movie.Release_Date) return false;
  const todayIso = toLocalIsoDate(new Date());
  return movie.Release_Date >= todayIso;
}

function formatMovieReleaseLabel(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const d = parseLocalDate(iso);
  if (!d) return iso;
  const wdays = getLocalizedWeekdaysShort();
  const months = getLocalizedMonthsShort();
  return `${wdays[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
}

function downloadMovieReminderIcs(movieId) {
  const m = allMovies.find(x => x.ID === movieId);
  if (!m || !m.Release_Date) return;
  const useDate = m.Release_Date.replace(/-/g, "");
  // Parse hour from Broadcast_Time (default 8:00 PM ET = 20:00)
  let startHr = 20, startMin = 0;
  const tm = String(m.Broadcast_Time || "").match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (tm) {
    startHr = parseInt(tm[1], 10) % 12;
    if (/pm/i.test(tm[3])) startHr += 12;
    startMin = tm[2] ? parseInt(tm[2], 10) : 0;
  }
  const endMinsTotal = startHr * 60 + startMin + Math.max(90, Number(m.Runtime_Mins) || 90);
  const endHr = Math.min(23, Math.floor(endMinsTotal / 60));
  const endMin = endMinsTotal >= 24 * 60 ? 59 : (endMinsTotal % 60);
  const fmt = (h, mn) => `${String(h).padStart(2, "0")}${String(mn).padStart(2, "0")}00`;
  const dtstamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const escIcs = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\r?\n/g, " ");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orlando Lights Holiday Hub 2026//EN",
    "BEGIN:VEVENT",
    `UID:movie-${m.ID}-${useDate}@orlando-lights-2026`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=America/New_York:${useDate}T${fmt(startHr, startMin)}`,
    `DTEND;TZID=America/New_York:${useDate}T${fmt(endHr, endMin)}`,
    `SUMMARY:${escIcs(`📺 ${m.Title} (${m.Network} Premiere)`)}`,
    `LOCATION:${escIcs(m.Streaming_Services || m.Network)}`,
    `DESCRIPTION:${escIcs(`${m.Premiere_Or_Airing} | ${m.Short_Blurb} | Planned via ${APP_URL}`)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escIcs(`${m.Title} airs in 15 minutes!`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${m.Title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-2026.ics`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 400);
  triggerHaptic(15);
  showToast(t("movies.toastReminderSaved", { title: m.Title }));
}

function toggleMovieWatchlist(id, btnEl) {
  const adding = !movieWatchlistIds.includes(id);
  if (adding) {
    movieWatchlistIds = [...movieWatchlistIds, id];
    triggerHaptic(14);
    showToast(t("movies.toastAddedWatchlist"));
  } else {
    movieWatchlistIds = movieWatchlistIds.filter(x => x !== id);
    showToast(t("movies.toastRemovedWatchlist"));
  }
  store.set(MOVIE_WATCHLIST_KEY, JSON.stringify(movieWatchlistIds));
  renderMovies();
}

function toggleMovieWatched(id, btnEl) {
  const adding = !movieWatchedIds.includes(id);
  if (adding) {
    movieWatchedIds = [...movieWatchedIds, id];
    triggerHaptic(18);
    if (movieWatchedIds.length === 5 || movieWatchedIds.length === 10 || movieWatchedIds.length === allMovies.length) {
      const r = btnEl ? btnEl.getBoundingClientRect() : null;
      fireConfetti(r ? r.left + r.width / 2 : null, r ? r.top : null, 38);
    }
  } else {
    movieWatchedIds = movieWatchedIds.filter(x => x !== id);
  }
  store.set(MOVIE_WATCHED_KEY, JSON.stringify(movieWatchedIds));
  renderMovies();
  const qm = document.getElementById("quickMoviesModal");
  if (qm && qm.classList.contains("open")) renderQuickMoviesList();
}

function getFilteredMovies() {
  const q = ((document.getElementById("movieSearchInput") || {}).value || "").trim().toLowerCase();
  const ageVal = (document.getElementById("movieAgeFilter") || {}).value || "ALL";
  const tropeVal = (document.getElementById("movieTropeFilter") || {}).value || "ALL";
  const sortVal = (document.getElementById("movieSortSelect") || {}).value || "newest";

  const list = allMovies.filter(m => {
    const shelfLower = String(m.Shelf || "").toLowerCase();
    if (activeMovieShelf === "WATCHLIST" && !movieWatchlistIds.includes(m.ID)) return false;
    if (activeMovieShelf === "NEW_2026" && Number(m.Year) !== 2026) return false;
    if (activeMovieShelf === "NEW_COZY" && !shelfLower.includes("new") && !shelfLower.includes("cozy")) return false;
    if (activeMovieShelf === "CLASSICS" && !shelfLower.includes("classic")) return false;

    const svcs = getMovieServicesArray(m);
    if (movieSelectedServices.length > 0 && !svcs.some(s => movieSelectedServices.includes(s))) return false;
    if (!matchesMovieAge(m, ageVal)) return false;
    if (tropeVal !== "ALL") {
      const tropes = getMovieTropesArray(m).map(x => x.toLowerCase());
      if (!tropes.some(x => x.includes(tropeVal.toLowerCase()))) return false;
    }
    if (movieFlags.liveUpcoming && !isUpcomingLiveBroadcast(m)) return false;
    if (movieFlags.noDuds && Number(m.Rating) < 6.5) return false;
    if (movieFlags.shortOnly && Number(m.Runtime_Mins) > 45) return false;
    if (movieFlags.hideWatched && movieWatchedIds.includes(m.ID)) return false;
    if (movieFlags.hallmarkOnly) {
      const blob = `${m.Network} ${m.Streaming_Services}`.toLowerCase();
      if (!blob.includes("hallmark") && !blob.includes("gaf") && !blob.includes("lifetime")) return false;
    }
    if (movieFlags.freeOnly) {
      if (!String(m.Streaming_Services || "").toLowerCase().includes("free")) return false;
    }
    if (q) {
      const hay = `${m.Title} ${m.Network} ${m.Streaming_Services} ${m.Tropes} ${m.Short_Blurb} ${m.Verdict_Badge} ${m.Premiere_Or_Airing || ""} ${m.Release_Date || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    // When viewing Upcoming Live TV, always sort chronologically soonest broadcast first!
    if (movieFlags.liveUpcoming) {
      return String(a.Release_Date || "9999").localeCompare(String(b.Release_Date || "9999")) || Number(b.Rating) - Number(a.Rating);
    }
    if (sortVal === "unwatched") {
      const aw = movieWatchedIds.includes(a.ID) ? 1 : 0;
      const bw = movieWatchedIds.includes(b.ID) ? 1 : 0;
      if (aw !== bw) return aw - bw;
      return Number(b.Year) - Number(a.Year) || Number(b.Rating) - Number(a.Rating);
    }
    if (sortVal === "short") return Number(a.Runtime_Mins) - Number(b.Runtime_Mins);
    if (sortVal === "newest") {
      const yrDiff = Number(b.Year) - Number(a.Year);
      if (yrDiff !== 0) return yrDiff;
      const aLive = isUpcomingLiveBroadcast(a) ? 1 : 0;
      const bLive = isUpcomingLiveBroadcast(b) ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      const dDiff = String(b.Release_Date || "").localeCompare(String(a.Release_Date || ""));
      if (dDiff !== 0) return dDiff;
      return Number(b.Rating) - Number(a.Rating);
    }
    return Number(b.Rating) - Number(a.Rating) || Number(b.Year) - Number(a.Year);
  });

  return list;
}

function renderMoviesProgressBanner() {
  const banner = document.getElementById("moviesProgressBanner");
  if (!banner) return;
  const total = allMovies.length;
  const watchedCount = allMovies.filter(m => movieWatchedIds.includes(m.ID)).length;
  const watchlistCount = allMovies.filter(m => movieWatchlistIds.includes(m.ID)).length;
  const pct = total ? Math.round((watchedCount / total) * 100) : 0;

  const wlPill = document.getElementById("movieWatchlistPill");
  if (wlPill) wlPill.textContent = String(watchlistCount);

  const ref = getMovieCoordsReference();
  const areaBtnText = ref.isCustom
    ? t("movies.areaNear", { area: ref.label })
    : t("movies.areaPickPrompt");

  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  const nyeMoviesStrip = (orlIso >= "2027-01-01" && orlIso <= "2027-01-04") ? `
    <div class="movies-nye-strip" role="status">
      <span>🥂 <strong>${esc(tDef("movies.nydStripTitle", "Happy New Year 2027! Cozy Weekend Movie Night?"))}</strong> ${esc(tDef("movies.nydStripBody", "Pair crisp 42°–46°F evenings with a holiday classic — or preview Three Kings Day (Jan 2–10) & still-lit displays!"))}</span>
      <button type="button" class="light-pair-btn" onclick="selectHolidayOpenDay('REYES')">${esc(tDef("holidayOpen.seeReyesBtn", "👑 Preview Three Kings →"))}</button>
    </div>
  ` : (orlIso === "2026-12-31") ? `
    <div class="movies-nye-strip" role="status">
      <span>🎆 <strong>${esc(tDef("movies.nyeStripTitle", "Staying in for NYE or New Year's Day?"))}</strong> ${esc(tDef("movies.nyeStripBody", "Queue a cozy holiday countdown marathon—or head out for clear 0% rain fireworks tonight!"))}</span>
      <button type="button" class="light-pair-btn" onclick="activateFireworksPicks()">${esc(tDef("movies.nyeFireworksBtn", "🎆 Fireworks Shows →"))}</button>
    </div>
  ` : "";

  banner.innerHTML = `
    ${nyeMoviesStrip}
    <div class="lights-summary-top">
      <div class="lights-summary-stats">
        <span>✅ <span class="stat-accent">${watchedCount}/${total}</span> ${esc(t("movies.watchedCountLabel"))}</span>
        <span>📌 <span class="stat-accent">${watchlistCount}</span> ${esc(t("movies.watchlistCountLabel"))}</span>
      </div>
      <button type="button" class="movies-area-pill" onclick="openManualLocationFallback('${jsArg(t("movies.areaPickerIntro"))}')">
        <span>📍</span> <span>${esc(areaBtnText)}</span>
      </button>
    </div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
  `;
}

function buildMovieCardHtml(m) {
  const isWatched = movieWatchedIds.includes(m.ID);
  const isSaved = movieWatchlistIds.includes(m.ID);
  const svcs = getMovieServicesArray(m);
  const tropes = getMovieTropesArray(m);
  const rating = Number(m.Rating) || 6.5;
  const ratingCls = rating >= 7.0 ? "movie-rating-high" : rating >= 6.5 ? "movie-rating-mid" : "movie-rating-fun";
  const bgCls = getMovieBannerClass(m);
  const imdbHref = safeUrl(m.IMDb_URL) || `https://www.imdb.com/find/?q=${encodeURIComponent(m.Title)}`;
  const outing = getNextNightOutSuggestion(m);
  const isCozyBingoEligible = /hallmark|gaf|lifetime|netflix/i.test(String(m.Network || "")) && String(m.Shelf || "").toLowerCase().includes("new");
  const isLive = isUpcomingLiveBroadcast(m);
  const isNew2026 = Number(m.Year) === 2026;
  const friendlyRel = formatMovieReleaseLabel(m.Release_Date);

  const liveStripHtml = isLive ? `
    <div class="movie-live-strip" role="status">
      <span>📺 <strong>${esc(t("movies.liveBroadcastBadge"))}</strong> ${esc(friendlyRel)} • ${esc(m.Broadcast_Time)} (${esc(m.Network)})</span>
      <button type="button" class="light-pair-btn" onclick="downloadMovieReminderIcs('${jsArg(m.ID)}')">${esc(t("movies.remindMeBtn"))}</button>
    </div>
  ` : "";

  const outingHtml = outing ? `
    <div class="movie-outing-bridge">
      <span>🎄 <strong>${esc(t("movies.nextNightOutLabel"))}</strong> ${esc(outing.label)} <span class="light-pair-dist">(~${outing.miles} mi)</span></span>
      <button type="button" class="light-pair-btn" onclick="jumpFromMovieToOuting('${outing.type}', '${jsArg(outing.type === "lights" ? outing.cluster : outing.eventId)}')">${esc(t("movies.viewOutingBtn"))}</button>
    </div>
  ` : "";

  return `
    <article class="event-card movie-card ${isWatched ? "is-watched-movie" : ""} ${isLive ? "is-live-movie" : ""}" data-movie-id="${esc(m.ID)}">
      <div class="movie-banner ${bgCls}">
        <div class="movie-banner-top">
          <div class="movie-banner-badges">
            ${isNew2026 ? `<span class="movie-new2026-pill">🆕 2026</span>` : ""}
            <span class="movie-service-pill">📺 ${esc(svcs.join(" • "))}</span>
            <span class="movie-rating-pill ${ratingCls}">★ ${rating.toFixed(1)} · ${esc(m.Verdict_Badge)}</span>
          </div>
          <span class="movie-runtime-pill">${esc(m.Runtime_Mins)}m</span>
        </div>
        <div class="movie-banner-bottom">
          <div>
            <div class="movie-year-line">${esc(m.Year)}${m.Premiere_Or_Airing ? ` • ${esc(m.Premiere_Or_Airing)}` : ""}</div>
            <h3 class="movie-card-title">${esc(m.Title)}</h3>
          </div>
          <span class="movie-banner-icon" aria-hidden="true">${esc(m.Icon || "🎬")}</span>
        </div>
      </div>

      <div class="movie-card-body">
        ${liveStripHtml}
        <div class="movie-meta-pills">
          <span class="parking-mini">${esc(m.Content_Rating)} • ${esc(m.Age_Band)}</span>
          ${tropes.slice(0, 3).map(tr => `<span class="movie-trope-pill">${esc(tr)}</span>`).join("")}
        </div>

        <p class="movie-blurb">${esc(m.Short_Blurb)}</p>

        ${m.Cozy_Twist ? `<div class="movie-cozy-box">☕ <strong>${esc(t("movies.cozyTwistLabel"))}</strong> ${esc(m.Cozy_Twist)}</div>` : ""}

        ${outingHtml}

        <div class="movie-card-actions">
          <button type="button" class="btn-save ${isSaved ? "saved" : ""}" aria-pressed="${isSaved}" onclick="toggleMovieWatchlist('${jsArg(m.ID)}', this)">
            ${isSaved ? esc(t("movies.inWatchlist")) : esc(t("movies.addWatchlist"))}
          </button>
          <button type="button" class="btn btn-link ${isWatched ? "btn-watched-on" : ""}" aria-pressed="${isWatched}" onclick="toggleMovieWatched('${jsArg(m.ID)}', this)">
            ${isWatched ? esc(t("movies.watchedDone")) : esc(t("movies.markWatched"))}
          </button>
          ${isCozyBingoEligible ? `<button type="button" class="btn btn-link movie-imdb-btn" onclick="openBingoModal('hallmark', this)" title="${esc(t("bingo.modeHallmark"))}">🎲</button>` : ""}
          <a class="btn btn-link movie-imdb-btn" href="${imdbHref}" target="_blank" rel="noopener noreferrer">IMDb ↗</a>
        </div>
      </div>
    </article>
  `;
}

function renderMovies() {
  const grid = document.getElementById("moviesGrid");
  if (!grid) return;
  renderMovieServicesBar();
  renderMoviesProgressBanner();

  const filtered = getFilteredMovies();
  const countEl = document.getElementById("moviesResultCount");
  if (countEl) {
    countEl.textContent = t("movies.resultCount", { count: filtered.length, total: allMovies.length });
  }

  const hasActiveFilter = activeMovieShelf !== "ALL" ||
    movieSelectedServices.length > 0 ||
    Object.values(movieFlags).some(Boolean) ||
    ((document.getElementById("movieSearchInput") || {}).value || "").trim() !== "" ||
    ((document.getElementById("movieAgeFilter") || {}).value || "ALL") !== "ALL" ||
    ((document.getElementById("movieTropeFilter") || {}).value || "ALL") !== "ALL";

  const resetBtn = document.getElementById("resetMovieFiltersBtn");
  if (resetBtn) resetBtn.classList.toggle("hidden", !hasActiveFilter);

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1 / -1;">
        <div style="font-size:2rem; margin-bottom:6px;">🍿</div>
        <div style="font-weight:800; margin-bottom:4px;">${esc(t("movies.emptyTitle"))}</div>
        <p style="font-size:0.84rem; color:var(--muted); margin-bottom:12px;">${esc(t("movies.emptySub"))}</p>
        <button type="button" class="btn btn-gold" onclick="resetMovieFilters()">${esc(t("filters.resetAll"))}</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(buildMovieCardHtml).join("");
}

function openQuickCheckMoviesModal(triggerEl = null) {
  renderQuickMoviesList();
  openModal("quickMoviesModal", triggerEl);
}

function renderQuickMoviesList() {
  const wrap = document.getElementById("quickMoviesList");
  const countEl = document.getElementById("quickMoviesCount");
  if (!wrap) return;
  const sorted = [...allMovies].sort((a, b) => {
    const aClassic = String(a.Shelf || "").toLowerCase().includes("classic") ? 0 : 1;
    const bClassic = String(b.Shelf || "").toLowerCase().includes("classic") ? 0 : 1;
    if (aClassic !== bClassic) return aClassic - bClassic;
    return Number(b.Rating) - Number(a.Rating);
  });
  wrap.innerHTML = sorted.map(m => {
    const checked = movieWatchedIds.includes(m.ID);
    return `
      <button type="button" class="quick-movie-row ${checked ? "checked" : ""}" aria-pressed="${checked}" onclick="toggleMovieWatched('${jsArg(m.ID)}', this)">
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(m.Icon || "🎬")} ${esc(m.Title)}</span>
        <span style="flex-shrink:0;">${checked ? "✅" : "○"}</span>
      </button>
    `;
  }).join("");
  if (countEl) {
    const watched = allMovies.filter(m => movieWatchedIds.includes(m.ID)).length;
    countEl.textContent = t("movies.quickProgress", { watched, total: allMovies.length });
  }
}

async function copyMoviePoll() {
  const wl = allMovies.filter(m => movieWatchlistIds.includes(m.ID));
  const pool = (wl.length >= 2 ? wl : getFilteredMovies()).slice(0, 5);
  if (!pool.length) {
    showToast(t("movies.emptyTitle"));
    return;
  }
  const nums = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];
  const lines = [
    t("movies.pollHeader"),
    t("movies.pollSub"),
    "",
    ...pool.map((m, i) => `${nums[i]} ${m.Title} (${getMovieServicesArray(m)[0] || m.Network}, ${m.Runtime_Mins}m, ★${Number(m.Rating).toFixed(1)})`),
    "",
    `✨ ${APP_URL}`
  ];
  await copyText(lines.join("\n"));
  showToast(t("movies.toastPollCopied"));
}

function spinMoviePick() {
  trackFeature("movies-spin", "🍿 Night In: Movie Spinner");
  const pool = getFilteredMovies();
  const unwatched = pool.filter(m => !movieWatchedIds.includes(m.ID));
  const list = unwatched.length ? unwatched : (pool.length ? pool : allMovies);
  if (!list.length) return;
  const pick = list[Math.floor(Math.random() * list.length)];
  const body = document.getElementById("movieSpinBody");
  if (!body) return;
  const isSaved = movieWatchlistIds.includes(pick.ID);
  const imdbHref = safeUrl(pick.IMDb_URL) || `https://www.imdb.com/find/?q=${encodeURIComponent(pick.Title)}`;
  body.innerHTML = `
    <div style="background:var(--surface-soft); border:1px solid var(--border); border-radius:14px; padding:14px; display:grid; gap:8px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div>
          <div style="font-family:'Fraunces',serif; font-size:1.15rem; font-weight:700;">${esc(pick.Icon || "🎬")} ${esc(pick.Title)} (${esc(pick.Year)})</div>
          <div style="font-size:0.78rem; color:var(--amber-text); font-weight:700; margin-top:2px;">📺 ${esc(pick.Streaming_Services)} · ★ ${Number(pick.Rating).toFixed(1)} · ${esc(pick.Runtime_Mins)}m</div>
        </div>
      </div>
      <p style="font-size:0.84rem; color:var(--muted); line-height:1.45;">${esc(pick.Short_Blurb)}</p>
      ${pick.Cozy_Twist ? `<div class="movie-cozy-box">☕ <strong>${esc(t("movies.cozyTwistLabel"))}</strong> ${esc(pick.Cozy_Twist)}</div>` : ""}
    </div>
    <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; margin-top:14px;">
      <button type="button" class="btn btn-link" onclick="spinMoviePick()">${esc(t("movies.spinAgain"))}</button>
      <button type="button" class="btn-save ${isSaved ? "saved" : ""}" onclick="toggleMovieWatchlist('${jsArg(pick.ID)}', this); spinMoviePickUpdateBtn('${jsArg(pick.ID)}', this);">${isSaved ? esc(t("movies.inWatchlist")) : esc(t("movies.addWatchlist"))}</button>
      <a class="btn btn-gold" href="${imdbHref}" target="_blank" rel="noopener noreferrer">IMDb ↗</a>
    </div>
  `;
  triggerHaptic(16);
  openModal("movieSpinModal");
}

function spinMoviePickUpdateBtn(id, btnEl) {
  if (!btnEl) return;
  const saved = movieWatchlistIds.includes(id);
  btnEl.classList.toggle("saved", saved);
  btnEl.textContent = saved ? t("movies.inWatchlist") : t("movies.addWatchlist");
}

// ===== Dual Holiday Bingo (Couch Trope Bingo + Backseat Light Drive Bingo) =====
const BINGO_STORAGE_KEY = "cfl_holiday_bingo_v1";
const BINGO_DECKS = {
  hallmark: [
    { id: "h1", icon: "🥐", key: "h1", fallback: "Struggling bakery or tree farm" },
    { id: "h2", icon: "💼", key: "h2", fallback: "Big-city exec visits hometown" },
    { id: "h3", icon: "❄️", key: "h3", fallback: "Sudden magical snowfall" },
    { id: "h4", icon: "💋", key: "h4", fallback: "Almost-kiss gets interrupted" },
    { id: "h5", icon: "☕", key: "h5", fallback: "Two hands on empty cocoa mug" },
    { id: "h6", icon: "💍", key: "h6", fallback: "Fake dating / pretend fiancé" },
    { id: "h7", icon: "🎄", key: "h7", fallback: "Tree lighting saves the town" },
    { id: "h8", icon: "🧣", key: "h8", fallback: "Matching red plaid flannel" },
    { id: "h9", icon: "🎅", key: "h9", fallback: "Mysterious wise Santa cameo" },
    { id: "h10", icon: "🍪", key: "h10", fallback: "Gingerbread / baking contest" },
    { id: "h11", icon: "🌨️", key: "h11", fallback: "Snowed in together" },
    { id: "h12", icon: "👑", key: "h12", fallback: "Secret prince or royal family" },
    { id: "h13", icon: "✈️", key: "h13", fallback: "Last-minute airport dash" },
    { id: "h14", icon: "💔", key: "h14", fallback: "Workaholic city fiancé dumped" },
    { id: "h15", icon: "🧓", key: "h15", fallback: "Wise grandparent life advice" },
    { id: "h16", icon: "🎁", key: "h16", fallback: "Big speech at town festival" },
    { id: "h17", icon: "🐕", key: "h17", fallback: "Adorable golden retriever" },
    { id: "h18", icon: "🚗", key: "h18", fallback: "Car breaks down in the snow" },
    { id: "h19", icon: "🎶", key: "h19", fallback: "Spontaneous tree-trimming montage" },
    { id: "h20", icon: "👧", key: "h20", fallback: "Precocious kid plays matchmaker" }
  ],
  lights: [
    { id: "l1", icon: "🌴", key: "l1", fallback: "Palm tree wrapped in lights" },
    { id: "l2", icon: "💚", key: "l2", fallback: "Inflatable Grinch on lawn" },
    { id: "l3", icon: "📻", key: "l3", fallback: "FM-radio synced light house" },
    { id: "l4", icon: "🦌", key: "l4", fallback: "Rooftop reindeer or sleigh" },
    { id: "l5", icon: "⭐", key: "l5", fallback: "Glowing Nativity scene" },
    { id: "l6", icon: "❄️", key: "l6", fallback: "All blue & white Frozen yard" },
    { id: "l7", icon: "⛄", key: "l7", fallback: "Giant inflatable snowman" },
    { id: "l8", icon: "🍭", key: "l8", fallback: "Candy cane lined driveway" },
    { id: "l9", icon: "🦩", key: "l9", fallback: "Florida flamingo in Santa hat" },
    { id: "l10", icon: "🎄", key: "l10", fallback: "Mega pixel singing tree" },
    { id: "l11", icon: "🫧", key: "l11", fallback: "Snow machine or bubble snow" },
    { id: "l12", icon: "🎅", key: "l12", fallback: "Santa stuck in a chimney" },
    { id: "l13", icon: "🏰", key: "l13", fallback: "Disney or Mickey light display" },
    { id: "l14", icon: "🌈", key: "l14", fallback: "Glowing light-tunnel archway" },
    { id: "l15", icon: "🪟", key: "l15", fallback: "Animated window projection" },
    { id: "l16", icon: "⚔️", key: "l16", fallback: "Star Wars or pop-culture yard" },
    { id: "l17", icon: "🏘️", key: "l17", fallback: "Two neighbors synced together" },
    { id: "l18", icon: "🎁", key: "l18", fallback: "Charity donation box at curb" },
    { id: "l19", icon: "🚂", key: "l19", fallback: "Light-up holiday yard train" },
    { id: "l20", icon: "🐶", key: "l20", fallback: "Holiday dog or Snoopy lawn" }
  ]
};

const BINGO_WIN_LINES = [
  [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15],
  [0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15],
  [0, 5, 10, 15], [3, 6, 9, 12]
];

let activeBingoMode = "hallmark";
let bingoState = safeJsonObj(store.get(BINGO_STORAGE_KEY, "{}"), {});

function createShuffledBingoBoard(mode) {
  const deck = [...(BINGO_DECKS[mode] || BINGO_DECKS.hallmark)];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    tiles: deck.slice(0, 16).map(x => x.id),
    marked: [],
    bingoCount: 0
  };
}

function getBingoBoardState(mode) {
  if (!bingoState[mode] || !Array.isArray(bingoState[mode].tiles) || bingoState[mode].tiles.length !== 16) {
    bingoState[mode] = createShuffledBingoBoard(mode);
    store.set(BINGO_STORAGE_KEY, JSON.stringify(bingoState));
  }
  return bingoState[mode];
}

function getWinningBingoIndices(markedIndices) {
  const set = new Set(markedIndices);
  const winningTiles = new Set();
  let lines = 0;
  for (const line of BINGO_WIN_LINES) {
    if (line.every(idx => set.has(idx))) {
      lines++;
      line.forEach(idx => winningTiles.add(idx));
    }
  }
  return { lines, winningTiles };
}

function getBingoTileLabel(mode, tileObj) {
  const k = `bingo.tiles.${tileObj.key}`;
  const translated = t(k);
  return (translated && translated !== k) ? translated : tileObj.fallback;
}

function openBingoModal(mode = "hallmark", triggerEl = null) {
  trackFeature("bingo-open", "🎯 Feature: Holiday Bingo");
  activeBingoMode = mode === "lights" ? "lights" : "hallmark";
  renderBingoModal();
  openModal("bingoModal", triggerEl);
}

function setBingoMode(mode) {
  activeBingoMode = mode === "lights" ? "lights" : "hallmark";
  renderBingoModal();
}

function renderBingoModal() {
  const board = getBingoBoardState(activeBingoMode);
  const deckMap = new Map((BINGO_DECKS[activeBingoMode] || []).map(x => [x.id, x]));
  const { lines, winningTiles } = getWinningBingoIndices(board.marked);

  ["hallmark", "lights"].forEach(m => {
    const tab = document.getElementById(`bingoTab-${m}`);
    if (tab) {
      const active = m === activeBingoMode;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    }
  });

  const subEl = document.getElementById("bingoModalSub");
  if (subEl) {
    subEl.textContent = activeBingoMode === "lights"
      ? t("bingo.subLights")
      : t("bingo.subHallmark");
  }

  const bannerEl = document.getElementById("bingoBanner");
  if (bannerEl) {
    if (lines > 0) {
      bannerEl.classList.remove("hidden");
      bannerEl.textContent = lines === 1
        ? t("bingo.winOne")
        : t("bingo.winMany", { count: lines });
    } else {
      bannerEl.classList.add("hidden");
    }
  }

  const gridEl = document.getElementById("bingoGrid");
  if (gridEl) {
    gridEl.innerHTML = board.tiles.map((tileId, idx) => {
      const tile = deckMap.get(tileId) || { id: tileId, icon: "✨", key: tileId, fallback: tileId };
      const isMarked = board.marked.includes(idx);
      const isWin = winningTiles.has(idx);
      return `
        <button type="button" class="bingo-tile ${isMarked ? "marked" : ""} ${isWin ? "bingo-line" : ""}" aria-pressed="${isMarked}" onclick="toggleBingoTile(${idx}, this)">
          ${isMarked ? `<span class="bingo-tile-check" aria-hidden="true">✓</span>` : ""}
          <span class="bingo-tile-icon" aria-hidden="true">${esc(tile.icon)}</span>
          <span>${esc(getBingoTileLabel(activeBingoMode, tile))}</span>
        </button>
      `;
    }).join("");
  }

  const progEl = document.getElementById("bingoProgressText");
  if (progEl) {
    progEl.textContent = t("bingo.progress", { count: board.marked.length, total: 16 });
  }
}

function toggleBingoTile(idx, btnEl) {
  const board = getBingoBoardState(activeBingoMode);
  const prevLines = getWinningBingoIndices(board.marked).lines;
  if (board.marked.includes(idx)) {
    board.marked = board.marked.filter(i => i !== idx);
  } else {
    board.marked = [...board.marked, idx];
    triggerHaptic(16);
  }
  const nextLines = getWinningBingoIndices(board.marked).lines;
  board.bingoCount = nextLines;
  bingoState[activeBingoMode] = board;
  store.set(BINGO_STORAGE_KEY, JSON.stringify(bingoState));
  renderBingoModal();
  if (nextLines > prevLines) {
    const r = btnEl ? btnEl.getBoundingClientRect() : null;
    fireConfetti(r ? r.left + r.width / 2 : null, r ? r.top : null, 48);
    showToast(t("bingo.toastBingo"));
  }
}

function shuffleBingoBoard() {
  bingoState[activeBingoMode] = createShuffledBingoBoard(activeBingoMode);
  store.set(BINGO_STORAGE_KEY, JSON.stringify(bingoState));
  renderBingoModal();
  showToast(t("bingo.toastShuffled"));
}

function resetBingoBoard() {
  const board = getBingoBoardState(activeBingoMode);
  board.marked = [];
  board.bingoCount = 0;
  bingoState[activeBingoMode] = board;
  store.set(BINGO_STORAGE_KEY, JSON.stringify(bingoState));
  renderBingoModal();
}

async function shareBingoScore() {
  const board = getBingoBoardState(activeBingoMode);
  const { lines, winningTiles } = getWinningBingoIndices(board.marked);
  const title = activeBingoMode === "lights" ? t("bingo.modeLights") : t("bingo.modeHallmark");
  const rows = [];
  for (let r = 0; r < 4; r++) {
    let line = "";
    for (let c = 0; c < 4; c++) {
      const idx = r * 4 + c;
      if (winningTiles.has(idx)) line += "🟨";
      else if (board.marked.includes(idx)) line += "🟩";
      else line += "⬜";
    }
    rows.push(line);
  }
  const txt = [
    `${title} — ${board.marked.length}/16${lines ? ` (🎉 ${lines} BINGO!)` : ""}`,
    ...rows,
    `🎄 ${APP_URL}`
  ].join("\n");
  await copyText(txt);
  showToast(t("bingo.toastShared"));
}

// ===== v10.6: Holiday Week Planner (7-Day Weather Strip + Events, Lights & Movies) =====
const HOLIDAY_WEEK_KEY = "cfl_holiday_week_2026";
let holidayWeekPlan = safeJsonObj(store.get(HOLIDAY_WEEK_KEY, "{}"), {});
let activeWeekAssignIso = "";

function getUpcomingWeekDates() {
  const days = [];
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  const wdays = getLocalizedWeekdaysShort();
  const months = getLocalizedMonthsShort();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    const iso = toLocalIsoDate(d);
    const label = i === 0
      ? t("dates.today")
      : i === 1
      ? t("dates.tomorrow")
      : `${wdays[d.getDay()]} ${months[d.getMonth()]} ${d.getDate()}`;
    const shortDate = `${months[d.getMonth()]} ${d.getDate()}`;
    days.push({ iso, label, shortDate, isToday: i === 0 });
  }
  return days;
}

function getAllAssignedWeekItems() {
  const out = [];
  Object.keys(holidayWeekPlan).sort().forEach(iso => {
    const arr = Array.isArray(holidayWeekPlan[iso]) ? holidayWeekPlan[iso] : [];
    arr.forEach(item => {
      if (item && item.type && item.id) out.push({ ...item, iso });
    });
  });
  return out;
}

function countPlannedWeekMovies() {
  return getAllAssignedWeekItems().filter(it => it.type === "movie").length;
}

function getWeekSlotDisplay(item) {
  if (item.type === "event") {
    const ev = allEvents.find(e => e.ID === item.id);
    return {
      icon: "🎄",
      cls: "slot-event",
      label: ev ? ev.Title : item.label,
      outdoor: ev ? !isIndoorFriendly(ev) : true
    };
  }
  if (item.type === "light") {
    return {
      icon: "🚗",
      cls: "slot-light",
      label: item.label,
      outdoor: false
    };
  }
  const mv = allMovies.find(m => m.ID === item.id);
  return {
    icon: "🍿",
    cls: "slot-movie",
    label: mv ? mv.Title : item.label,
    outdoor: false
  };
}

function renderWeekPlanner() {
  const wrap = document.getElementById("weekPlannerWrap");
  if (!wrap) return;
  const days = getUpcomingWeekDates();
  const totalAssigned = getAllAssignedWeekItems().length;
  const forecastMap = window._dailyForecast || {};

  const colsHtml = days.map(day => {
    const slots = Array.isArray(holidayWeekPlan[day.iso]) ? holidayWeekPlan[day.iso] : [];
    const wx = forecastMap[day.iso];
    const isRainy = wx && wx.rainPct >= 55;
    const hasOutdoor = slots.some(s => getWeekSlotDisplay(s).outdoor);

    const wxHtml = wx
      ? `<div class="week-day-wx ${isRainy ? "rain-high" : ""}">${wx.icon} ${wx.high}°/${wx.low}°<br>${wx.rainPct}% 💧</div>`
      : `<div class="week-day-wx">${esc(day.shortDate)}</div>`;

    const slotsHtml = slots.map((s, idx) => {
      const disp = getWeekSlotDisplay(s);
      const labelHtml = s.type === "event"
        ? `<button type="button" class="week-slot-link" onclick="openEventDetailModal('${jsArg(s.id)}', this)" aria-label="${esc(t("plan.viewFullCardAria", { title: disp.label }))}">${disp.icon} ${esc(disp.label)}</button>`
        : `<span>${disp.icon} ${esc(disp.label)}</span>`;
      return `
        <div class="week-slot-pill ${disp.cls}">
          ${labelHtml}
          <button type="button" class="week-slot-remove" aria-label="${esc(t("plan.remove"))}" onclick="removeWeekSlot('${jsArg(day.iso)}', ${idx})">&times;</button>
        </div>
      `;
    }).join("");

    const rainNudgeHtml = (isRainy && hasOutdoor)
      ? `<div class="week-rain-nudge">⛈️ ${esc(t("week.rainSwapHint"))}</div>`
      : "";

    return `
      <div class="week-day-col ${day.isToday ? "is-today" : ""} ${isRainy ? "is-rainy-day" : ""}">
        <div class="week-day-top">
          <div class="week-day-label">${esc(day.label)}</div>
          ${wxHtml}
        </div>
        <div class="week-slot-list">
          ${slotsHtml}
          ${rainNudgeHtml}
        </div>
        <button type="button" class="week-add-btn" onclick="openWeekAssignModal('${jsArg(day.iso)}', '${jsArg(day.label)}', this)">${esc(t("week.addNightBtn"))}</button>
      </div>
    `;
  }).join("");

  wrap.innerHTML = `
    <div class="week-planner-card">
      <div class="week-planner-head">
        <div>
          <div class="week-planner-title">${esc(t("week.title"))}</div>
          <div class="week-planner-sub">${esc(t("week.subtitle"))}</div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${totalAssigned > 0 ? `<button type="button" class="btn btn-link" onclick="downloadLineupIcs()">${esc(t("week.exportWeekIcs"))}</button>` : ""}
          ${totalAssigned > 0 ? `<button type="button" class="btn btn-link" onclick="copyHolidayWeekText()">${esc(t("week.copyWeekBtn"))}</button>` : ""}
          ${totalAssigned > 0 ? `<button type="button" class="btn btn-link" onclick="clearHolidayWeek()">${esc(t("plan.clear"))}</button>` : ""}
        </div>
      </div>
      <div class="week-days-grid">${colsHtml}</div>
    </div>
  `;
}

function openWeekAssignModal(iso, dayLabel, triggerEl = null) {
  activeWeekAssignIso = iso;
  const sub = document.getElementById("weekAssignModalSub");
  const wx = (window._dailyForecast || {})[iso];
  if (sub) {
    sub.textContent = wx
      ? `${dayLabel} (${iso}) • ${wx.icon} ${wx.high}°/${wx.low}°F • ${wx.rainPct}% rain`
      : `${dayLabel} (${iso})`;
  }
  renderWeekAssignBody();
  openModal("weekAssignModal", triggerEl);
}

function renderWeekAssignBody() {
  const body = document.getElementById("weekAssignBody");
  if (!body || !activeWeekAssignIso) return;
  const current = Array.isArray(holidayWeekPlan[activeWeekAssignIso]) ? holidayWeekPlan[activeWeekAssignIso] : [];
  const hasItem = (type, id) => current.some(x => x.type === type && x.id === id);

  const savedEvents = getSavedEvents();
  const topEvents = savedEvents.length ? savedEvents : allEvents.filter(e => !isCanceledEvent(e) && !isPastEvent(e)).slice(0, 6);
  const clusters = Array.from(new Set(allLights.map(s => s.Cluster_Name || "Central Florida Displays"))).slice(0, 8);
  const wlMovies = allMovies.filter(m => movieWatchlistIds.includes(m.ID));
  const movieChoices = wlMovies.length ? wlMovies : allMovies.filter(m => Number(m.Rating) >= 7.0).slice(0, 8);

  const renderSection = (title, items) => `
    <div class="week-assign-section">
      <div class="week-assign-heading">${esc(title)}</div>
      <div class="week-assign-list">
        ${items.map(it => {
          const on = hasItem(it.type, it.id);
          return `
            <button type="button" class="week-assign-item ${on ? "assigned" : ""}" onclick="toggleWeekAssignment('${jsArg(it.type)}', '${jsArg(it.id)}', '${jsArg(it.label)}', '${jsArg(it.meta || "")}')">
              <span>${it.icon} ${esc(it.label)}</span>
              <span>${on ? "✅" : "+"}</span>
            </button>
          `;
        }).join("")}
      </div>
    </div>
  `;

  body.innerHTML =
    renderSection(
      savedEvents.length ? t("week.secSavedEvents") : t("week.secPopularEvents"),
      topEvents.map(e => ({ type: "event", id: e.ID, icon: "🎄", label: `${e.Title} (${e.City})`, meta: e.Admission_Cost }))
    ) +
    renderSection(
      wlMovies.length ? t("week.secWatchlistMovies") : t("week.secTopMovies"),
      movieChoices.map(m => ({ type: "movie", id: m.ID, icon: "🍿", label: m.Title, meta: `${m.Streaming_Services} • ${m.Runtime_Mins}m` }))
    ) +
    renderSection(
      t("week.secLightRoutes"),
      clusters.map(c => ({ type: "light", id: c, icon: "🚗", label: c.replace(/^Route\s+[A-Z]:\s*/i, ""), meta: c }))
    );
}

function toggleWeekAssignment(type, id, label, meta = "") {
  if (!activeWeekAssignIso) return;
  const list = Array.isArray(holidayWeekPlan[activeWeekAssignIso]) ? [...holidayWeekPlan[activeWeekAssignIso]] : [];
  const existsIdx = list.findIndex(x => x.type === type && x.id === id);
  if (existsIdx >= 0) {
    list.splice(existsIdx, 1);
  } else {
    list.push({ type, id, label, meta });
    triggerHaptic(14);
  }
  if (list.length) holidayWeekPlan[activeWeekAssignIso] = list;
  else delete holidayWeekPlan[activeWeekAssignIso];
  store.set(HOLIDAY_WEEK_KEY, JSON.stringify(holidayWeekPlan));
  renderWeekAssignBody();
  renderPlan();
}

function removeWeekSlot(iso, idx) {
  const list = Array.isArray(holidayWeekPlan[iso]) ? [...holidayWeekPlan[iso]] : [];
  list.splice(idx, 1);
  if (list.length) holidayWeekPlan[iso] = list;
  else delete holidayWeekPlan[iso];
  store.set(HOLIDAY_WEEK_KEY, JSON.stringify(holidayWeekPlan));
  renderPlan();
}

function clearHolidayWeek() {
  holidayWeekPlan = {};
  store.set(HOLIDAY_WEEK_KEY, "{}");
  renderPlan();
  showToast(t("week.toastCleared"));
}

async function copyHolidayWeekText() {
  const days = getUpcomingWeekDates();
  const lines = [t("week.shareHeader"), ""];
  let any = false;
  days.forEach(d => {
    const slots = Array.isArray(holidayWeekPlan[d.iso]) ? holidayWeekPlan[d.iso] : [];
    if (!slots.length) return;
    any = true;
    const wx = (window._dailyForecast || {})[d.iso];
    const wxStr = wx ? ` (${wx.icon} ${wx.high}°/${wx.low}°, ${wx.rainPct}% rain)` : "";
    lines.push(`📅 ${d.label}${wxStr}`);
    slots.forEach(s => {
      const disp = getWeekSlotDisplay(s);
      lines.push(`  • ${disp.icon} ${disp.label}`);
    });
  });
  if (!any) return;
  lines.push("", `✨ ${APP_URL}`);
  await copyText(lines.join("\n"));
  showToast(t("week.toastCopied"));
}

// =========================================================================
// LOCAL / INDEPENDENT COFFEE SHOPS & COZY HANGOUTS (ZERO CHAINS)
// =========================================================================

function normalizeCoffeeRow(rawObj, rowIndex) {
  if (!rawObj || typeof rawObj !== "object") return null;
  const lookup = {};
  for (const k of Object.keys(rawObj)) {
    lookup[String(k).trim().toLowerCase().replace(/\s+/g, "_")] = String(rawObj[k] ?? "").trim();
  }
  const name = lookup.name || lookup.shop_name || lookup.title || "";
  if (!name) return null;
  const ratingNum = Number(lookup.google_rating || lookup.rating);
  const reviewNum = Number(lookup.review_count || lookup.reviews);
  const latNum = Number(lookup.lat);
  const lngNum = Number(lookup.lng);
  const featured = String(lookup.featured || "").toLowerCase() === "true";
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return {
    Shop_ID: lookup.shop_id || lookup.id || (slug ? `cof-${slug}` : `COF-${String(rowIndex).padStart(2, "0")}`),
    Name: name,
    Neighborhood: lookup.neighborhood || lookup.area || lookup.city || "Central Florida",
    City: lookup.city || "Orlando",
    Address: lookup.address || "",
    Lat: Number.isFinite(latNum) && lookup.lat !== "" ? latNum : null,
    Lng: Number.isFinite(lngNum) && lookup.lng !== "" ? lngNum : null,
    Google_Rating: Number.isFinite(ratingNum) && ratingNum > 0 ? Math.round(ratingNum * 10) / 10 : 4.6,
    Review_Count: Number.isFinite(reviewNum) && reviewNum >= 0 ? Math.round(reviewNum) : 0,
    Hours_Display: lookup.hours_display || lookup.hours || "",
    Hours_Spec: lookup.hours_spec || "",
    Vibes: lookup.vibes || lookup.tags || "cozy_games",
    Signature_Drink: lookup.signature_drink || lookup.highlight || "",
    Insider_Note: lookup.insider_note || lookup.notes || "",
    Website: lookup.website || lookup.url || "",
    Featured: featured,
    Wifi: lookup.wifi || "",
    Workspace: lookup.workspace || "",
    Size: lookup.size || "",
    Instagram: lookup.instagram || "",
    TikTok: lookup.tiktok || "",
    Holiday_Hours: lookup.holiday_hours || ""
  };
}

function parseCoffeeCsv(csvText) {
  const rows = parseCSV(csvText);
  const headerIdx = rows.findIndex(r =>
    r.some(cell => {
      const c = String(cell || "").trim().toLowerCase();
      return c === "hours_spec" || c === "google_rating" || c === "shop_id";
    })
  );
  if (headerIdx === -1) return [];
  const headers = rows[headerIdx];
  const out = [];
  rows.slice(headerIdx + 1).forEach((r, idx) => {
    const raw = {};
    headers.forEach((h, cIdx) => { raw[h] = r[cIdx] || ""; });
    const norm = normalizeCoffeeRow(raw, idx + 1);
    if (norm) out.push(norm);
  });
  return out;
}

const COFFEE_DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const COFFEE_DAY_LABELS = { sun: "Sun", mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat" };

// Verified Coffee Shop Holiday Closures & Early-Close Overrides (Dec 24 – Jan 1+)
const COFFEE_HOLIDAY_OVERRIDES = {
  "COF-05": { openLate31: true, openJan1: true }, // Stardust Video & Coffee — confirmed open NYE & Jan 1 (hosts Life After Lou's Benefit Jan 1)
  "COF-08": { closed25: true, early24: true },    // Easy Luck Coffee & Bodega — Dec 24 7 AM–1 PM, closed Dec 25; check IG for NYE/Jan 1
  "COF-11": { closedJan1: true },                 // Qreate Coffee + Studio (Mills 50) — FINAL DAY Thu Dec 31; closed starting Jan 1 until 2028 (visit Creative Village)
  "COF-39": { closed25: true, early24: true },    // True Coffee (Apopka) — confirmed closed Christmas Day
  "COF-25": { closed24: true, closed25: true },   // Orlando Cat Café & Minch Coffee (Clermont) — closed Dec 24 & Dec 25
  "COF-56": { closed24: true, closed31: true }    // Chiffon Culture Bakery Cafe (Winter Springs) — closed Thursdays (Dec 24 & NYE Dec 31)
};

function getOrlandoNow(refDate = null) {
  let targetDate = refDate;
  if (!targetDate) {
    const sim = (typeof urlParams !== "undefined" && urlParams.get("simdate") || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(sim)) {
      const simTime = (typeof urlParams !== "undefined" && urlParams.get("simtime") || "15:30").trim();
      const cleanTime = /^\d{2}:\d{2}$/.test(simTime) ? simTime : "15:30";
      targetDate = new Date(`${sim}T${cleanTime}:00-05:00`);
    } else {
      targetDate = new Date();
    }
  }
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(targetDate);
    const map = {};
    parts.forEach(p => { map[p.type] = p.value; });
    const wk = String(map.weekday || "Mon").slice(0, 3).toLowerCase();
    const dayIdx = Math.max(0, COFFEE_DAY_KEYS.indexOf(wk));
    let hr = parseInt(map.hour || "12", 10);
    if (hr === 24) hr = 0;
    const min = parseInt(map.minute || "0", 10);
    const minsNow = hr * 60 + min;
    const h12 = hr % 12 === 0 ? 12 : hr % 12;
    const ampm = hr >= 12 ? "PM" : "AM";
    const isoDate = `${map.year || "2026"}-${map.month || "12"}-${map.day || "21"}`;
    const formattedTime = `${COFFEE_DAY_LABELS[COFFEE_DAY_KEYS[dayIdx]]} ${h12}:${String(min).padStart(2, "0")} ${ampm}`;
    return { dayIdx, dayKey: COFFEE_DAY_KEYS[dayIdx], minsNow, formattedTime, isoDate };
  } catch (e) {
    const d = targetDate;
    const dayIdx = d.getDay();
    const hr = d.getHours();
    const min = d.getMinutes();
    const h12 = hr % 12 === 0 ? 12 : hr % 12;
    const ampm = hr >= 12 ? "PM" : "AM";
    const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return {
      dayIdx,
      dayKey: COFFEE_DAY_KEYS[dayIdx],
      minsNow: hr * 60 + min,
      formattedTime: `${COFFEE_DAY_LABELS[COFFEE_DAY_KEYS[dayIdx]]} ${h12}:${String(min).padStart(2, "0")} ${ampm}`,
      isoDate
    };
  }
}

function parseCoffeeSchedule(specStr) {
  const sched = {};
  String(specStr || "").split("|").forEach(seg => {
    const m = seg.trim().toLowerCase().match(/^(sun|mon|tue|wed|thu|fri|sat):(.+)$/);
    if (!m) return;
    const day = m[1];
    const val = m[2].trim();
    if (val === "closed" || val === "off") {
      sched[day] = null;
      return;
    }
    const rng = val.match(/^(\d{2})(\d{2})-(\d{2})(\d{2})$/);
    if (!rng) return;
    const open = parseInt(rng[1], 10) * 60 + parseInt(rng[2], 10);
    let close = parseInt(rng[3], 10) * 60 + parseInt(rng[4], 10);
    if (close <= open) close += 1440;
    sched[day] = { open, close };
  });
  return sched;
}

function formatClockMins(totalMins) {
  const norm = ((totalMins % 1440) + 1440) % 1440;
  const hr = Math.floor(norm / 60);
  const min = norm % 60;
  const h12 = hr % 12 === 0 ? 12 : hr % 12;
  const ampm = hr >= 12 ? "PM" : "AM";
  return min === 0 ? `${h12} ${ampm}` : `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
}

function getCoffeeHolidayPillHtml(shop, orlIso) {
  if (!shop || !orlIso) return "";
  const ov = COFFEE_HOLIDAY_OVERRIDES[shop.Shop_ID] || {};
  if (shop.Holiday_Hours) {
    const txt = String(shop.Holiday_Hours).trim();
    const isClosedTone = /closed|final day/i.test(txt) || (orlIso === "2026-12-31" && ov.closed31) || (orlIso >= "2027-01-01" && ov.closedJan1);
    const hasLeadingIcon = /^[^\w\s]/.test(txt);
    const icon = hasLeadingIcon ? "" : (orlIso >= "2026-12-26" ? "🥂 " : "🎄 ");
    return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill ${isClosedTone ? 'is-closed' : 'is-warn'}">${icon}${esc(txt)}</span></div>`;
  }
  if (orlIso >= "2026-12-20" && orlIso <= "2026-12-24") {
    if (ov.closed24 && ov.closed25) {
      return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-closed">${esc(tDef("coffee.pillClosed2425", "🚫 Closed Dec 24 & Christmas Day"))}</span></div>`;
    }
    if (ov.closed25) {
      return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-closed">${esc(tDef("coffee.pillClosed25", "🚫 Closed Christmas Day (Dec 25) • Check IG for Dec 24"))}</span></div>`;
    }
    if (ov.closed24) {
      return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-closed">${esc(tDef("coffee.pillClosed24", "🚫 Closed Christmas Eve (Thu) • Check IG for Dec 25"))}</span></div>`;
    }
    return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-warn">${esc(tDef("coffee.pillHolidayWarn", "⚠️ Dec 24–25 Holiday Hours: Early close / closed likely — check IG Story"))}</span></div>`;
  }
  if (orlIso >= "2026-12-28" && orlIso <= "2027-01-01") {
    if (ov.closed31 && orlIso <= "2026-12-31") {
      return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-closed">${esc(tDef("coffee.pillClosed31", "🚫 Closed New Year's Eve (Thu) • Check IG for Jan 1"))}</span></div>`;
    }
    if (ov.closedJan1 && orlIso >= "2027-01-01") {
      return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-closed">${esc(tDef("coffee.closedJan1", "🚫 Closed Starting Jan 1 (Mills 50 — Visit Creative Village)"))}</span></div>`;
    }
    return `<div style="margin:4px 0 6px;"><span class="coffee-holiday-pill is-warn">${esc(tDef("coffee.pillNyeWarn", "⚠️ Dec 31–Jan 1: Many cafés close early NYE — check IG Story"))}</span></div>`;
  }
  return "";
}

function getCoffeeOpenStatus(shop, refDate = null) {
  const now = getOrlandoNow(refDate);
  const sched = parseCoffeeSchedule(shop && shop.Hours_Spec);
  const todaySlot = sched[now.dayKey] || null;
  const prevIdx = (now.dayIdx + 6) % 7;
  const prevSlot = sched[COFFEE_DAY_KEYS[prevIdx]] || null;
  const ov = COFFEE_HOLIDAY_OVERRIDES[shop && shop.Shop_ID] || {};
  const hasLateNights = Object.values(sched).some(s => s && s.close > 1140) ||
    String(shop && shop.Vibes || "").toLowerCase().includes("open_late");

  // Holiday Safety Guardrail 1: Christmas Day (Fri, Dec 25, 2026)
  // Never falsely show regular Friday "Open Now" unless explicitly confirmed open on Christmas Day!
  if (now.isoDate === "2026-12-25") {
    if (ov.closed25 || !todaySlot) {
      return {
        isOpen: false,
        closesSoon: false,
        minsLeft: 0,
        openPast7Tonight: false,
        openUntil7OrLater: false,
        hasLateNights,
        todayLabel: tDef("coffee.todayClosedXmas", "Dec 25 Closed"),
        closeLabel: "",
        statusCls: "coffee-status-closed",
        statusText: tDef("coffee.closedXmasDay", "🚫 Closed Christmas Day")
      };
    }
    if (!ov.open25) {
      return {
        isOpen: false,
        closesSoon: false,
        minsLeft: 0,
        openPast7Tonight: false,
        openUntil7OrLater: false,
        hasLateNights,
        todayLabel: tDef("coffee.todayCheckIgXmas", "Dec 25 Holiday Hours — Check IG"),
        closeLabel: "",
        statusCls: "coffee-status-soon",
        statusText: tDef("coffee.unconfirmedXmasDay", "⚠️ Christmas Day — Likely Closed (Check IG)")
      };
    }
  }

  // Holiday Safety Guardrail 2: Christmas Eve (Thu, Dec 24), NYE (Thu, Dec 31), & Jan 1+ Permanent/Temp Closures
  if ((now.isoDate === "2026-12-24" && ov.closed24) || (now.isoDate === "2026-12-31" && ov.closed31) || (now.isoDate >= "2027-01-01" && ov.closedJan1)) {
    const isXmasEve = now.isoDate === "2026-12-24";
    const isJan1Closed = now.isoDate >= "2027-01-01" && ov.closedJan1;
    return {
      isOpen: false,
      closesSoon: false,
      minsLeft: 0,
      openPast7Tonight: false,
      openUntil7OrLater: false,
      hasLateNights,
      todayLabel: isXmasEve ? "Dec 24 Closed" : isJan1Closed ? "Closed Jan 1+" : "Dec 31 Closed",
      closeLabel: "",
      statusCls: "coffee-status-closed",
      statusText: isXmasEve
        ? tDef("coffee.closedXmasEve", "🚫 Closed Christmas Eve")
        : isJan1Closed
        ? tDef("coffee.closedJan1", "🚫 Closed Starting Jan 1 (Mills 50 — Visit Creative Village)")
        : tDef("coffee.closedNye", "🚫 Closed New Year's Eve")
    };
  }

  let isOpen = false;
  let activeCloseMins = null;
  let minsLeft = 0;

  // Check if still open from yesterday's post-midnight shift (e.g., 12:30 AM before 1 AM close)
  if (prevSlot && prevSlot.close > 1440 && now.minsNow < (prevSlot.close - 1440)) {
    isOpen = true;
    activeCloseMins = prevSlot.close;
    minsLeft = (prevSlot.close - 1440) - now.minsNow;
  } else if (todaySlot && now.minsNow >= todaySlot.open && now.minsNow < todaySlot.close) {
    isOpen = true;
    activeCloseMins = todaySlot.close;
    minsLeft = todaySlot.close - now.minsNow;
  }

  const isEarlyCloseHoliday = (now.isoDate === "2026-12-24" && !ov.openLate24) || (now.isoDate === "2026-12-31" && !ov.openLate31);
  if (isEarlyCloseHoliday && todaySlot) {
    const holidayLabel = now.isoDate === "2026-12-24"
      ? tDef("coffee.todayEarlyXmasEve", "Dec 24 Early Close Likely")
      : tDef("coffee.todayEarlyNye", "Dec 31 Early Close Likely");
    if (now.minsNow >= 14 * 60) {
      return {
        isOpen: false,
        closesSoon: true,
        minsLeft: 0,
        openPast7Tonight: false,
        openUntil7OrLater: false,
        hasLateNights,
        todayLabel: holidayLabel,
        closeLabel: "",
        statusCls: "coffee-status-soon",
        statusText: now.isoDate === "2026-12-24"
          ? tDef("coffee.earlyCloseXmasEveAftern", "⚠️ Christmas Eve — Most Closed by 2–3 PM (Check IG)")
          : tDef("coffee.earlyCloseNyeAftern", "⚠️ NYE — Check IG for Early Close")
      };
    }
    if (isOpen) {
      return {
        isOpen: true,
        closesSoon: true,
        minsLeft,
        openPast7Tonight: false,
        openUntil7OrLater: false,
        hasLateNights,
        todayLabel: holidayLabel,
        closeLabel: formatClockMins(activeCloseMins),
        statusCls: "coffee-status-soon",
        statusText: tDef("coffee.openEarlyCloseWarn", "⚠️ Open Morning • Early Close Likely (Check IG)")
      };
    }
  }

  // New Year's Day (Fri, Jan 1, 2027) morning caution
  if (now.isoDate === "2027-01-01" && isOpen && !ov.openJan1) {
    return {
      isOpen: true,
      closesSoon: true,
      minsLeft,
      openPast7Tonight: Boolean(todaySlot && todaySlot.close > 1140),
      openUntil7OrLater: Boolean(todaySlot && todaySlot.close >= 1140),
      hasLateNights,
      todayLabel: tDef("coffee.todayJan1Warn", "Jan 1 Holiday Hours — Check IG"),
      closeLabel: formatClockMins(activeCloseMins),
      statusCls: "coffee-status-soon",
      statusText: tDef("coffee.jan1VerifyIg", "⚠️ Jan 1 Hours May Vary (Check IG)")
    };
  }

  const openPast7Tonight = Boolean(todaySlot && todaySlot.close > 1140);
  const openUntil7OrLater = Boolean(todaySlot && todaySlot.close >= 1140);
  const todayDayName = COFFEE_DAY_LABELS[now.dayKey] || "";
  const todayLabel = todaySlot
    ? `${todayDayName} ${formatClockMins(todaySlot.open)}–${formatClockMins(todaySlot.close)}`
    : `${todayDayName} Closed`;

  if (isOpen) {
    const closeLabel = formatClockMins(activeCloseMins);
    const closesSoon = minsLeft <= 60;
    return {
      isOpen: true,
      closesSoon,
      minsLeft,
      openPast7Tonight,
      openUntil7OrLater,
      hasLateNights,
      todayLabel,
      closeLabel,
      statusCls: closesSoon ? "coffee-status-soon" : "coffee-status-open",
      statusText: closesSoon
        ? t("coffee.closesIn", { mins: Math.max(1, minsLeft), time: closeLabel })
        : t("coffee.openUntil", { time: closeLabel })
    };
  }

  // Find next opening window
  let nextWhen = "";
  if (todaySlot && now.minsNow < todaySlot.open) {
    nextWhen = formatClockMins(todaySlot.open);
  } else {
    for (let offset = 1; offset <= 7; offset++) {
      const k = COFFEE_DAY_KEYS[(now.dayIdx + offset) % 7];
      if (sched[k]) {
        nextWhen = `${COFFEE_DAY_LABELS[k]} ${formatClockMins(sched[k].open)}`;
        break;
      }
    }
  }
  return {
    isOpen: false,
    closesSoon: false,
    minsLeft: 0,
    openPast7Tonight,
    openUntil7OrLater,
    hasLateNights,
    todayLabel,
    closeLabel: todaySlot ? formatClockMins(todaySlot.close) : "",
    statusCls: "coffee-status-closed",
    statusText: nextWhen ? t("coffee.closedOpens", { when: nextWhen }) : t("coffee.closedNow")
  };
}

function findNearestCoffeeForCoords(lat, lng, maxMiles = 15, opts = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !allCoffeeShops.length) return null;
  const now = opts.refDate || new Date();
  const orlNow = getOrlandoNow(now);
  const isEveningNow = orlNow.minsNow >= 1020 || orlNow.minsNow < 240;
  const candidates = [];
  for (const shop of allCoffeeShops) {
    if (!Number.isFinite(shop.Lat) || !Number.isFinite(shop.Lng)) continue;
    const miles = haversineMiles(lat, lng, shop.Lat, shop.Lng);
    if (miles <= maxMiles) {
      candidates.push({
        shop,
        miles,
        mins: estimateDriveMinutes(miles),
        status: getCoffeeOpenStatus(shop, now)
      });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.miles - b.miles);
  const closest = candidates[0];

  if (opts.preferEvening) {
    if (isEveningNow) {
      const openNowPick = candidates.find(c =>
        c.status.isOpen && c.miles <= Math.min(maxMiles, closest.miles + 3.5)
      );
      if (openNowPick) return openNowPick;
    } else {
      const eveningPick = candidates.find(c =>
        c.status.openUntil7OrLater && c.miles <= Math.min(maxMiles, closest.miles + 3)
      );
      if (eveningPick) return eveningPick;
    }
  } else if (opts.preferOpen) {
    const openPick = candidates.find(c =>
      c.status.isOpen && c.miles <= Math.min(maxMiles, closest.miles + 2.5)
    );
    if (openPick) return openPick;
  }
  return closest;
}

function getCoffeeAreaBadgeText(shop) {
  if (!shop) return "";
  const city = String(shop.City || "").trim();
  const hood = String(shop.Neighborhood || "").trim();
  const preferHood = /horizon west|lake nona|dr\.?\s*phillips|baldwin park|conway/i.test(hood);
  const raw = (!preferHood && city && city.toLowerCase() !== "orlando") ? city : (hood || city);
  if (!raw) return "";
  const clean = raw.replace(/^Downtown\s+/i, "").split("/")[0].trim();
  if (String(shop.Name || "").toLowerCase().includes(clean.toLowerCase())) return "";
  return clean;
}

function getLightRouteAreaTokens(clusterName, stops) {
  const tokens = new Set();
  const addToken = (raw) => {
    const t = String(raw || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!t || t.length < 3) return;
    if (["north", "south", "east", "west", "orlando", "volusia", "volusia coast", "north lake", "west orange", "central florida"].includes(t)) return;
    tokens.add(t);
  };

  const cleanCluster = String(clusterName || "").replace(/^route\s+[a-z0-9]+\s*:\s*/i, "");
  cleanCluster.split(/[,&/()•]+/).forEach(part => {
    const p = part.trim().toLowerCase();
    addToken(p);
    if (p === "nsb") addToken("new smyrna beach");
    if (p === "daytona") addToken("daytona beach");
    if (p === "east orlando") {
      ["east orlando", "waterford lakes", "avalon park", "ucf", "curry ford", "conway"].forEach(addToken);
    }
    if (p === "winter park") addToken("baldwin park");
    if (p === "horizon west") addToken("hamlin");
    if (p === "dr. phillips" || p === "bay hill") addToken("dr. phillips");
    if (p === "west orange") {
      ["winter garden", "windermere", "oakland", "minneola", "clermont"].forEach(addToken);
    }
  });

  (stops || []).forEach(s => {
    const m = String(s.Street_Address || "").match(/,\s*([^,]+),\s*FL\b/i);
    if (m) addToken(m[1]);
  });

  return [...tokens];
}

function shopMatchesAreaTokens(shop, tokens) {
  if (!tokens.length) return false;
  const hay = `${shop.Neighborhood || ""} | ${shop.City || ""}`.toLowerCase();
  return tokens.some(tok => {
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(hay);
  });
}

function findCoffeeForLightRoute(clusterName, stops, opts = {}) {
  if (!Array.isArray(stops) || !stops.length || !allCoffeeShops.length) return null;
  const stopCoords = stops
    .map(s => {
      const [lat, lng] = getLightCoords(s);
      return (Number.isFinite(lat) && Number.isFinite(lng)) ? { lat, lng, stop: s } : null;
    })
    .filter(Boolean);
  if (!stopCoords.length) return null;

  const lead = stopCoords[0];
  const now = opts.refDate || new Date();
  const orlNow = getOrlandoNow(now);
  const isEveningNow = orlNow.minsNow >= 1020 || orlNow.minsNow < 240;
  const areaTokens = getLightRouteAreaTokens(clusterName, stops);

  const candidates = [];
  for (const shop of allCoffeeShops) {
    if (!Number.isFinite(shop.Lat) || !Number.isFinite(shop.Lng)) continue;
    let minStopMiles = Infinity;
    let nearestStopCoord = lead;
    for (const sc of stopCoords) {
      const d = haversineMiles(sc.lat, sc.lng, shop.Lat, shop.Lng);
      if (d < minStopMiles) {
        minStopMiles = d;
        nearestStopCoord = sc;
      }
    }
    if (minStopMiles > 12) continue;
    const leadMiles = haversineMiles(lead.lat, lead.lng, shop.Lat, shop.Lng);
    candidates.push({
      shop,
      miles: minStopMiles,
      leadMiles,
      nearLat: nearestStopCoord.lat,
      nearLng: nearestStopCoord.lng,
      mins: estimateDriveMinutes(minStopMiles),
      inRouteArea: shopMatchesAreaTokens(shop, areaTokens),
      status: getCoffeeOpenStatus(shop, now)
    });
  }
  if (!candidates.length) return null;

  const localPool = candidates.filter(c => c.inRouteArea && c.miles <= 10);
  const pool = localPool.length ? localPool : candidates.filter(c => c.miles <= 8);
  if (!pool.length) return null;

  // Prefer shops closest to the route (with distance to lead stop breaking ties so top-of-route areas win)
  pool.sort((a, b) => (a.miles + a.leadMiles * 0.15) - (b.miles + b.leadMiles * 0.15));
  const closest = pool[0];

  // Keep evening preference strictly within the local route corridor (never jumping to a distant end of a coastal route)
  const nearPool = pool.filter(c =>
    c.miles <= Math.min(8, closest.miles + 4) &&
    c.leadMiles <= Math.max(10, closest.leadMiles + 4)
  );
  const pickPool = nearPool.length ? nearPool : pool;

  if (isEveningNow) {
    const openNowPick = pickPool.find(c => c.status.isOpen);
    if (openNowPick) return openNowPick;
  } else {
    const eveningPick = pickPool.find(c => c.status.openUntil7OrLater);
    if (eveningPick) return eveningPick;
    const openNowPick = pickPool.find(c => c.status.isOpen);
    if (openNowPick) return openNowPick;
  }

  return closest;
}

const coffeeActiveFilters = new Set();
let coffeeNearMeActive = false;
let coffeeRefCoords = null;
let coffeeRefLabel = "";

function syncCoffeeFilterChipsUI() {
  document.querySelectorAll("#coffeeFilterChips .coffee-chip").forEach(btn => {
    const key = btn.getAttribute("data-cfilter");
    const active = key === "near_me" ? coffeeNearMeActive : coffeeActiveFilters.has(key);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function openCoffeeModal(opts = {}) {
  trackFeature("coffee-open", "☕ Indie Coffee: Opened Guide");
  const searchEl = document.getElementById("coffeeSearchInput");
  if (searchEl) searchEl.value = "";
  coffeeActiveFilters.clear();
  if (opts.filter && opts.filter !== "near_me") {
    coffeeActiveFilters.add(opts.filter);
  }
  if (Number.isFinite(opts.nearLat) && Number.isFinite(opts.nearLng)) {
    coffeeRefCoords = { lat: opts.nearLat, lon: opts.nearLng };
    coffeeRefLabel = opts.nearLabel || "";
    coffeeNearMeActive = false;
  } else {
    coffeeRefCoords = null;
    coffeeRefLabel = "";
  }
  syncCoffeeFilterChipsUI();
  renderCoffeeModal();
  const scrollBody = document.getElementById("coffeeScrollBody");
  if (scrollBody) scrollBody.scrollTop = 0;
  openModal("coffeeModal", opts.triggerEl || null);
}

function toggleCoffeeFilter(key) {
  if (coffeeActiveFilters.has(key)) coffeeActiveFilters.delete(key);
  else {
    coffeeActiveFilters.add(key);
    trackFeature("coffee-filter-" + key, "☕ Coffee Filter: " + key);
  }
  syncCoffeeFilterChipsUI();
  renderCoffeeModal();
}

function toggleCoffeeNearMe() {
  if (coffeeNearMeActive) {
    coffeeNearMeActive = false;
    syncCoffeeFilterChipsUI();
    renderCoffeeModal();
    return;
  }
  if (userLocation && Number.isFinite(userLocation.lat)) {
    coffeeNearMeActive = true;
    coffeeRefCoords = null;
    coffeeRefLabel = "";
    syncCoffeeFilterChipsUI();
    renderCoffeeModal();
    return;
  }
  if (!navigator.geolocation) {
    showToast(t("coffee.geoUnsupported"));
    return;
  }
  const btn = document.getElementById("coffeeNearMeBtn");
  if (btn) btn.textContent = t("coffee.locating");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      coffeeNearMeActive = true;
      coffeeRefCoords = null;
      coffeeRefLabel = "";
      if (btn) btn.textContent = t("coffee.chipNearMe");
      syncCoffeeFilterChipsUI();
      renderCoffeeModal();
    },
    () => {
      if (btn) btn.textContent = t("coffee.chipNearMe");
      showToast(t("coffee.geoDenied"));
    },
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

function clearCoffeeRefLocation() {
  coffeeRefCoords = null;
  coffeeRefLabel = "";
  coffeeNearMeActive = false;
  syncCoffeeFilterChipsUI();
  renderCoffeeModal();
}

function resetCoffeeFilters() {
  coffeeActiveFilters.clear();
  const searchEl = document.getElementById("coffeeSearchInput");
  if (searchEl) searchEl.value = "";
  syncCoffeeFilterChipsUI();
  renderCoffeeModal();
}

function formatCoffeeVibeBadge(vibeKey) {
  const k = vibeKey.trim().toLowerCase();
  if (k === "cozy_games") return t("coffee.vibeCozyGames");
  if (k === "work_study") return t("coffee.vibeWorkStudy");
  if (k === "open_late") return t("coffee.vibeOpenLate");
  if (k === "holiday_drinks") return t("coffee.vibeHoliday");
  if (k === "quick_stop") return t("coffee.vibeQuickStop");
  return "";
}

function renderCoffeeModal() {
  const listEl = document.getElementById("coffeeList");
  const clockEl = document.getElementById("coffeeClockPill");
  const refPill = document.getElementById("coffeeRefPill");
  const clearRefBtn = document.getElementById("coffeeClearRefBtn");
  const holidayBannerEl = document.getElementById("coffeeHolidayBanner");
  if (!listEl) return;

  const orlNow = getOrlandoNow();
  const q = String((document.getElementById("coffeeSearchInput") || {}).value || "").trim().toLowerCase();
  const origin = coffeeRefCoords || (coffeeNearMeActive && userLocation ? userLocation : null);

  if (holidayBannerEl) {
    if (orlNow.isoDate >= "2026-12-20" && orlNow.isoDate <= "2026-12-25") {
      holidayBannerEl.classList.remove("hidden");
      holidayBannerEl.innerHTML = tDef(
        "coffee.holidayBannerXmas",
        "🎄 <strong>Christmas Eve &amp; Day Heads-Up:</strong> Most local independent cafés (including <strong>True Coffee</strong> &amp; <strong>Orlando Cat Café</strong>) are <strong>closed Christmas Day (Dec 25)</strong> and close early (<strong>1–3 PM</strong>) on <strong>Christmas Eve (Dec 24)</strong>. Indie shops post holiday hours on Instagram Stories — tap <strong>📸 IG Vibe ↗</strong> before driving!"
      );
    } else if (orlNow.isoDate >= "2026-12-28" && orlNow.isoDate <= "2027-01-01") {
      holidayBannerEl.classList.remove("hidden");
      holidayBannerEl.innerHTML = tDef(
        "coffee.holidayBannerNye",
        "🥂 <strong>New Year's Eve &amp; Day Heads-Up:</strong> Many local cafés close early on <strong>Dec 31</strong> or open late on <strong>Jan 1</strong>. Tap <strong>📸 IG Vibe ↗</strong> to check their latest Instagram Story before heading out!"
      );
    } else {
      holidayBannerEl.classList.add("hidden");
      holidayBannerEl.innerHTML = "";
    }
  }

  const enriched = allCoffeeShops.map(shop => {
    const status = getCoffeeOpenStatus(shop);
    const distMi = (origin && Number.isFinite(shop.Lat) && Number.isFinite(shop.Lng))
      ? haversineMiles(origin.lat, origin.lon, shop.Lat, shop.Lng)
      : null;
    const vibesArr = String(shop.Vibes || "").split(",").map(v => v.trim().toLowerCase()).filter(Boolean);
    return { shop, status, distMi, vibesArr };
  });

  const openNowTotal = enriched.filter(x => x.status.isOpen).length;
  if (clockEl) {
    clockEl.textContent = t("coffee.clockSummary", {
      time: orlNow.formattedTime,
      open: openNowTotal,
      total: enriched.length
    });
  }

  if (refPill && clearRefBtn) {
    if (coffeeRefCoords && coffeeRefLabel) {
      refPill.textContent = t("coffee.nearAreaLabel", { area: coffeeRefLabel });
      refPill.classList.remove("hidden");
      clearRefBtn.classList.remove("hidden");
    } else if (coffeeNearMeActive && userLocation) {
      refPill.textContent = t("coffee.sortedNearYou");
      refPill.classList.remove("hidden");
      clearRefBtn.classList.remove("hidden");
    } else {
      refPill.classList.add("hidden");
      clearRefBtn.classList.add("hidden");
    }
  }

  const filtered = enriched.filter(({ shop, status, vibesArr }) => {
    if (coffeeActiveFilters.has("open_now") && !status.isOpen) return false;
    if (coffeeActiveFilters.has("open_late") && !status.openPast7Tonight) return false;
    if (coffeeActiveFilters.has("cozy_games") && !vibesArr.includes("cozy_games")) return false;
    if (coffeeActiveFilters.has("work_study") && !vibesArr.includes("work_study")) return false;
    if (coffeeActiveFilters.has("holiday_drinks") && !vibesArr.includes("holiday_drinks")) return false;
    if (q) {
      const hay = `${shop.Name} ${shop.Neighborhood} ${shop.City} ${shop.Address} ${shop.Signature_Drink} ${shop.Insider_Note} ${shop.Hours_Display} ${shop.Vibes} ${shop.Wifi} ${shop.Workspace} ${shop.Size}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (origin && a.distMi !== null && b.distMi !== null) {
      if (coffeeActiveFilters.has("open_late") && a.status.isOpen !== b.status.isOpen) {
        return a.status.isOpen ? -1 : 1;
      }
      return a.distMi - b.distMi;
    }
    if (coffeeActiveFilters.has("open_late")) {
      if (a.status.openPast7Tonight !== b.status.openPast7Tonight) return a.status.openPast7Tonight ? -1 : 1;
    }
    if (a.status.isOpen !== b.status.isOpen) return a.status.isOpen ? -1 : 1;
    if (a.shop.Featured !== b.shop.Featured) return a.shop.Featured ? -1 : 1;
    if (b.shop.Google_Rating !== a.shop.Google_Rating) return b.shop.Google_Rating - a.shop.Google_Rating;
    return (b.shop.Review_Count || 0) - (a.shop.Review_Count || 0);
  });

  if (!filtered.length) {
    listEl.innerHTML = `
      <div class="coffee-empty">
        <div style="font-size:1.6rem; margin-bottom:6px;">☕</div>
        <div style="font-weight:800; margin-bottom:4px;">${esc(t("coffee.emptyTitle"))}</div>
        <div style="font-size:0.84rem; color:var(--muted); margin-bottom:12px;">${esc(t("coffee.emptySub"))}</div>
        <button type="button" class="btn btn-gold" onclick="resetCoffeeFilters()">${esc(t("coffee.resetBtn"))}</button>
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered.map(({ shop, status, distMi, vibesArr }) => {
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${shop.Name}, ${shop.Address}`)}&travelmode=driving`;
    const reviewsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.Name} ${shop.Address}`)}`;
    const hasCustomSite = shop.Website && !shop.Website.includes("google.com/maps");
    const igHref = shop.Instagram || `https://www.google.com/search?q=${encodeURIComponent(`${shop.Name} ${shop.City} FL Instagram`)}`;
    const ttHref = shop.TikTok || `https://www.tiktok.com/search?q=${encodeURIComponent(`${shop.Name} ${shop.City} FL coffee`)}`;
    const reviewsText = shop.Review_Count >= 1000
      ? `${(shop.Review_Count / 1000).toFixed(1)}k`
      : String(shop.Review_Count || "");
    const vibePills = vibesArr
      .filter(v => v !== "open_late" || status.openPast7Tonight)
      .map(formatCoffeeVibeBadge).filter(Boolean)
      .map(lbl => `<span class="coffee-vibe-tag">${esc(lbl)}</span>`).join("");
    const specPills = [
      shop.Wifi ? `<span class="coffee-spec-pill">📶 ${esc(shop.Wifi)}</span>` : "",
      shop.Workspace ? `<span class="coffee-spec-pill">💻 ${esc(shop.Workspace)}</span>` : "",
      shop.Size ? `<span class="coffee-spec-pill">📐 ${esc(shop.Size)}</span>` : ""
    ].filter(Boolean).join("");
    const holidayPillHtml = getCoffeeHolidayPillHtml(shop, orlNow.isoDate);

    return `
      <article class="coffee-card ${status.isOpen ? 'is-open' : 'is-closed'} ${shop.Featured ? 'is-featured' : ''}">
        <div class="coffee-card-top">
          <div class="coffee-card-title-wrap">
            <div class="coffee-card-name-row">
              <h4 class="coffee-card-name">${esc(shop.Name)}</h4>
              ${shop.Featured ? `<span class="coffee-featured-tag">${esc(t("coffee.localFav"))}</span>` : ""}
            </div>
            <div class="coffee-card-loc">📍 ${esc(shop.Neighborhood)}${shop.Neighborhood.toLowerCase().includes(shop.City.toLowerCase()) ? "" : `, ${esc(shop.City)}`}${distMi !== null ? ` • <strong>~${distMi.toFixed(1)} mi</strong>` : ""}</div>
          </div>
          <div class="coffee-card-badges">
            <span class="coffee-rating-pill" title="${esc(t("coffee.googleRatingTitle"))}">★ ${shop.Google_Rating.toFixed(1)}${reviewsText ? ` <span class="coffee-rev-cnt">(${reviewsText})</span>` : ""}</span>
            <span class="coffee-status-pill ${status.statusCls}" data-coffee-id="${esc(shop.Shop_ID)}">${esc(status.statusText)}</span>
          </div>
        </div>
        ${holidayPillHtml}
        ${shop.Signature_Drink ? `<div class="coffee-sig-drink">✨ <strong>${esc(t("coffee.tryLabel"))}</strong> ${esc(shop.Signature_Drink)}</div>` : ""}
        ${specPills ? `<div class="coffee-specs-row">${specPills}</div>` : ""}
        ${shop.Insider_Note ? `<p class="coffee-card-note">${esc(shop.Insider_Note)}</p>` : ""}
        <div class="coffee-vibe-row">${vibePills}</div>
        <div class="coffee-hours-line">🕒 <span class="coffee-today-hours">Today (${esc(status.todayLabel)})</span> • ${esc(shop.Hours_Display)}</div>
        <div class="coffee-card-actions">
          <a class="btn btn-route coffee-act-btn" href="${esc(dirUrl)}" target="_blank" rel="noopener">${esc(t("card.directions"))}</a>
          <a class="btn btn-link coffee-act-btn" href="${esc(reviewsUrl)}" target="_blank" rel="noopener">${esc(t("coffee.reviewsBtn"))}</a>
          ${hasCustomSite ? `<a class="btn btn-link coffee-act-btn" href="${safeUrl(shop.Website)}" target="_blank" rel="noopener">${esc(t("coffee.siteBtn"))}</a>` : ""}
          <a class="btn btn-link coffee-social-btn" href="${safeUrl(igHref)}" target="_blank" rel="noopener">${esc(t("coffee.igVibeBtn"))}</a>
          <a class="btn btn-link coffee-social-btn" href="${safeUrl(ttHref)}" target="_blank" rel="noopener">${esc(t("coffee.tiktokVibeBtn"))}</a>
        </div>
      </article>
    `;
  }).join("");
}

function refreshLiveCoffeeStatuses() {
  if (!allCoffeeShops.length) return;
  const byId = new Map(allCoffeeShops.map(s => [s.Shop_ID, s]));
  document.querySelectorAll(".coffee-status-pill[data-coffee-id]").forEach(el => {
    const shop = byId.get(el.getAttribute("data-coffee-id"));
    if (!shop) return;
    const st = getCoffeeOpenStatus(shop);
    el.className = `coffee-status-pill ${st.statusCls}`;
    el.textContent = st.statusText;
  });
  const coffeeModal = document.getElementById("coffeeModal");
  if (coffeeModal && coffeeModal.classList.contains("open")) {
    renderCoffeeModal();
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLiveCoffeeStatuses();
});
window.addEventListener("pageshow", () => refreshLiveCoffeeStatuses());
setInterval(() => {
  if (!document.hidden) refreshLiveCoffeeStatuses();
}, 60000);

function guideJump(target) {
  closeModal("guideModal");
  if (target === "filters") {
    switchView("events", document.getElementById("dock-events"));
    openFiltersSheet();
  } else if (target === "surprise") {
    switchView("events", document.getElementById("dock-events"));
    surpriseMe();
  } else if (target === "lights") {
    switchView("lights", document.getElementById("dock-lights"));
  } else if (target === "movies") {
    switchView("movies", document.getElementById("dock-movies"));
  } else if (target === "coffee") {
    openCoffeeModal();
  } else if (target === "bingo") {
    openBingoModal("hallmark");
  } else if (target === "plan") {
    switchView("plan", document.getElementById("dock-plan"));
  } else if (target === "install") {
    openModal("installModal");
  } else if (target === "community") {
    openCommunityModal("display");
  }
}

// --- Phase-Aware Holiday Thank-You & Three Kings Day Roadmap (<dialog>) ---
const WELCOME_PHASE_STORAGE_KEY = "cfl_welcome_phase_2026";
const NEW_YEAR_2027_SEEN_KEY = "cfl_hny_2027_seen";

function getActiveHolidayPhase() {
  const forced = (typeof urlParams !== "undefined" && urlParams.get("phase") || "").trim().toLowerCase();
  if (["xmas_week", "nye_week", "reyes_week"].includes(forced)) return forced;
  const iso = getOrlandoNow().isoDate || "2027-01-01";
  if (iso <= "2026-12-25") return "xmas_week";
  if (iso <= "2027-01-01") return "nye_week";
  return "reyes_week";
}

function markHolidayWelcomePhaseSeen() {
  store.set(WELCOME_PHASE_STORAGE_KEY, getActiveHolidayPhase());
  const iso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  if (iso >= "2027-01-01") {
    store.set(NEW_YEAR_2027_SEEN_KEY, "1");
  }
}

function renderHolidayWelcomeDialog() {
  const dlg = document.getElementById("holidayWelcomeDialog");
  if (!dlg) return;
  const phase = getActiveHolidayPhase();
  const activeLights = getActiveLightDrivesCount();
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  const is2027 = orlIso >= "2027-01-01";
  dlg.classList.toggle("is-new-year-2027", is2027);

  const kickerEl = document.getElementById("holidayWelcomeKicker");
  const titleEl = document.getElementById("holidayWelcomeTitle");
  const bodyEl = document.getElementById("holidayWelcomeBody");
  const roadmapEl = document.getElementById("holidayWelcomeRoadmap");
  const quickLabelEl = document.getElementById("holidayWelcomeQuickLabel");
  const quickRowEl = document.getElementById("holidayWelcomeQuickJumps");
  const continueBtn = document.getElementById("holidayWelcomeContinueBtn");
  const footEl = document.getElementById("holidayWelcomeFootNote");

  const kickers = {
    xmas_week: tDef("welcome.kickerXmas", "🎄 CHRISTMAS WEEK • GUIDE RUNS THRU JAN 6"),
    nye_week: tDef("welcome.kickerNye", "🎆 POST-CHRISTMAS & NYE WEEK • THRU JAN 6"),
    reyes_week: tDef("welcome.kickerReyes", "👑 THREE KINGS WEEK (DÍA DE LOS REYES) • THRU JAN 6+")
  };
  if (kickerEl) {
    kickerEl.textContent = is2027
      ? tDef("welcome.kickerNewYear2027", "🥂 HAPPY NEW YEAR 2027 • CENTRAL FLORIDA HOLIDAY HUB")
      : (kickers[phase] || kickers.xmas_week);
  }
  if (titleEl) {
    titleEl.textContent = is2027
      ? tDef("welcome.titleNewYear2027", "🥂 Happy New Year 2027, Orlando!")
      : tDef("welcome.title", "Thank You for Lighting Up Orlando With Us!");
  }
  if (bodyEl) {
    bodyEl.innerHTML = is2027
      ? tDef(
          "welcome.bodyNewYear2027",
          "Wishing you and your family a bright, joyful <strong>2027</strong>! Thank you for making this free community guide part of your holidays. The magic keeps glowing into January: explore <strong>what's open today</strong>, <strong>Asian Lantern Festival</strong> reopening <strong>Sat, Jan 2 – Feb 14</strong>, {lights} neighborhood light displays still shining, and <strong>Three Kings Day (Día de los Reyes, Jan 2–10)</strong>!",
          { lights: activeLights }
        )
      : tDef(
          "welcome.body",
          "Whether you drove a neighborhood light loop, grabbed cocoa with family, or shared a lineup with friends — <strong>thank you</strong> for making this free community guide part of your holidays! Don't put the holiday spirit away yet: we track verified activities all the way through <strong>New Year's Eve</strong> and <strong>Three Kings Day (Día de los Reyes, Jan 6)</strong>."
        );
  }
  if (quickLabelEl) quickLabelEl.textContent = tDef("welcome.quickLabel", "Jump straight to:");
  if (continueBtn) {
    const sp = continueBtn.querySelector("span");
    if (sp) {
      sp.textContent = is2027
        ? tDef("welcome.tapContinueNewYear2027", "🥂 Cheers to 2027 — Explore Now →")
        : tDef("welcome.tapContinue", "✨ Tap to Continue →");
    }
  }
  if (footEl) {
    footEl.textContent = is2027
      ? tDef("welcome.footNoteNewYear2027", "Shown once on your first 2027 visit • Re-open anytime under Options")
      : tDef("welcome.footNote", "Shown once per holiday phase • Re-open anytime at the top of the page");
  }

  const phaseOrder = ["xmas_week", "nye_week", "reyes_week"];
  const curIdx = phaseOrder.indexOf(phase);
  const steps = [
    {
      id: "xmas_week",
      icon: "🎄",
      name: tDef("welcome.p1Title", "Dec 21–25 • Christmas Week & What's Open"),
      desc: tDef("welcome.p1Desc", "Verified Open Christmas Eve & Christmas Day picks, café closure warnings, Dec 24 storm → 43°F cold-snap alert & {lights} free Light Drives.", { lights: activeLights }),
      jump: "open_xmas"
    },
    {
      id: "nye_week",
      icon: "🥂",
      name: tDef("welcome.p2Title", "Dec 26 – Jan 1 • Still-Lit Nights & New Year's Day"),
      desc: tDef("welcome.p2Desc", "Displays still glowing into 2027, What's Open New Year's Day, plus final weekend for theme park holiday celebrations (Jan 1–4)."),
      jump: "nye"
    },
    {
      id: "reyes_week",
      icon: "👑",
      name: tDef("welcome.p3Title", "Jan 2–10 • Three Kings Day & Asian Lanterns Return"),
      desc: tDef("welcome.p3Desc", "Asian Lantern Festival reopens Sat Jan 2 (thru Feb 14), SeaWorld Three Kings (Jan 2–6), free Reyes festivals & toy giveaways, Víspera shoebox tradition & Rosca bakeries."),
      jump: "reyes"
    }
  ];

  if (roadmapEl) {
    roadmapEl.innerHTML = steps.map((st, idx) => {
      const isCur = idx === curIdx;
      const isPast = idx < curIdx;
      const pillText = isCur
        ? tDef("welcome.pillNow", "Active Now")
        : isPast
        ? tDef("welcome.pillDone", "Wrapped")
        : tDef("welcome.pillNext", "Coming Up");
      return `
        <button type="button" class="hw-phase-item ${isCur ? 'is-current' : ''} ${isPast ? 'is-past' : ''}" onclick="holidayWelcomeJump('${st.jump}')">
          <span class="hw-phase-icon" aria-hidden="true">${st.icon}</span>
          <div class="hw-phase-main">
            <div class="hw-phase-head">
              <span class="hw-phase-name">${esc(st.name)}</span>
              <span class="hw-phase-pill">${esc(pillText)}</span>
            </div>
            <div class="hw-phase-desc">${esc(st.desc)}</div>
          </div>
        </button>
      `;
    }).join("");
  }

  if (quickRowEl) {
    const isPreNyeWeek = phase === "nye_week" && orlIso < "2026-12-31";
    const isNewYearsDay = orlIso === "2027-01-01";
    const primaryJump = phase === "xmas_week"
      ? { act: "open_xmas", cls: "is-highlight", lbl: tDef("welcome.jumpXmasDay", "🎁 Open Christmas Day") }
      : isNewYearsDay
      ? { act: "today", cls: "is-highlight", lbl: tDef("welcome.jumpNyd", "🥂 Open Today (Jan 1)") }
      : isPreNyeWeek
      ? { act: "today", cls: "is-highlight", lbl: tDef("welcome.jumpToday", "✨ Happening Today") }
      : phase === "nye_week"
      ? { act: "nye", cls: "is-highlight", lbl: tDef("welcome.jumpNye", "🎆 NYE & Open Jan 1") }
      : { act: "reyes", cls: "is-highlight", lbl: tDef("welcome.jumpReyes", "👑 Three Kings Picks") };
    const secondJump = isPreNyeWeek
      ? { act: "nye", cls: "", lbl: tDef("welcome.jumpNye", "🎆 NYE & Open Jan 1") }
      : isNewYearsDay
      ? { act: "reyes", cls: "", lbl: tDef("welcome.jumpReyes", "👑 Three Kings (Jan 2–10)") }
      : { act: "lights", cls: "", lbl: tDef("welcome.jumpLights", "🚗 {lights} Light Drives", { lights: activeLights }) };
    const thirdJump = (isPreNyeWeek || isNewYearsDay)
      ? { act: "lights", cls: "", lbl: tDef("welcome.jumpLights", "🚗 {lights} Light Drives", { lights: activeLights }) }
      : phase === "reyes_week"
      ? { act: "reyes_kit", cls: "", lbl: tDef("welcome.jumpReyesKit", "🌿 Reyes Panadería Trail") }
      : { act: "reyes", cls: "", lbl: tDef("welcome.jumpReyes", "👑 Three Kings (Jan 6)") };
    const fourthJump = isPreNyeWeek
      ? { act: "reyes", cls: "", lbl: tDef("welcome.jumpReyes", "👑 Three Kings (Jan 6)") }
      : { act: "coffee", cls: "", lbl: tDef("welcome.jumpCoffee", "☕ Café Holiday Hours") };
    const jumps = [primaryJump, secondJump, thirdJump, fourthJump];
    quickRowEl.innerHTML = jumps.map(j =>
      `<button type="button" class="hw-quick-btn ${j.cls}" onclick="holidayWelcomeJump('${j.act}')">${esc(j.lbl)}</button>`
    ).join("");
  }
}

function openHolidayWelcomeDialog(manual = false) {
  const dlg = document.getElementById("holidayWelcomeDialog");
  if (!dlg) return;
  renderHolidayWelcomeDialog();
  if (manual) {
    trackFeature("welcome-reopen", "💌 Welcome: Re-opened Holiday Roadmap");
    const util = document.getElementById("utilityDrawer");
    const utilBtn = document.getElementById("utilityToggle");
    if (util && !util.classList.contains("hidden")) util.classList.add("hidden");
    if (utilBtn) utilBtn.setAttribute("aria-expanded", "false");
  } else {
    const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
    const tag = orlIso >= "2027-01-01" ? "new-year-2027" : getActiveHolidayPhase();
    trackFeature("welcome-shown-" + tag, "💌 Welcome: Shown (" + tag + ")");
  }
  if (!dlg.open) {
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  }
}

function dismissHolidayWelcomeDialog() {
  const dlg = document.getElementById("holidayWelcomeDialog");
  markHolidayWelcomePhaseSeen();
  if (dlg && dlg.open) {
    if (typeof dlg.close === "function") dlg.close("dismiss");
    else dlg.removeAttribute("open");
  }
}

function holidayWelcomeJump(action) {
  markHolidayWelcomePhaseSeen();
  const dlg = document.getElementById("holidayWelcomeDialog");
  if (dlg && dlg.open) {
    if (typeof dlg.close === "function") dlg.close("jump:" + action);
    else dlg.removeAttribute("open");
  }
  trackFeature("welcome-jump-" + action, "💌 Welcome Jump: " + action);
  if (action === "today") {
    selectHolidayOpenDay("TODAY");
  } else if (action === "open_xmas") {
    selectHolidayOpenDay("2026-12-25");
  } else if (action === "nye") {
    const orlIso = getOrlandoNow().isoDate || "";
    if (orlIso === "2027-01-01") selectHolidayOpenDay("2027-01-01");
    else {
      switchView("events", document.getElementById("dock-events"));
      selectedDate = "";
      setSeason("NYE");
    }
  } else if (action === "reyes") {
    switchView("events", document.getElementById("dock-events"));
    selectedDate = "";
    setSeason("REYES");
  } else if (action === "reyes_kit") {
    switchView("events", document.getElementById("dock-events"));
    setSeason("REYES");
    if (typeof openReyesKitModal === "function") openReyesKitModal();
  } else if (action === "lights") {
    switchView("lights", document.getElementById("dock-lights"));
  } else if (action === "coffee") {
    openCoffeeModal();
  }
}

function initHolidayWelcomeDialog() {
  const dlg = document.getElementById("holidayWelcomeDialog");
  if (!dlg) return;

  // Modern Web Guidance close hook: inspect & reset returnValue, persist dismissed phase
  dlg.addEventListener("close", () => {
    const rv = dlg.returnValue || "";
    dlg.returnValue = "";
    markHolidayWelcomePhaseSeen();
    if (rv === "continue") {
      trackFeature("welcome-continue", "💌 Welcome: Tap to Continue");
    }
  });

  // Modern Web Guidance Safari fallback for dialog[closedby="any"] light-dismiss
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dlg.addEventListener("pointerdown", (e) => { pressedOutside = outside(e, dlg); });
    dlg.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e, dlg)) dlg.close();
    });
  }

  if (typeof urlParams !== "undefined" && urlParams.get("nolanding") === "1") return;
  const forceOpen = typeof urlParams !== "undefined" && urlParams.get("welcome") === "1";
  const orlIso = (typeof getOrlandoNow === "function" && getOrlandoNow().isoDate) || "";
  const showFirstTime2027 = orlIso >= "2027-01-01" && store.get(NEW_YEAR_2027_SEEN_KEY, "") !== "1";
  if (forceOpen || showFirstTime2027) {
    openHolidayWelcomeDialog(false);
  }
}

// --- Offline PWA Service Worker & One-Tap Native Install ---
let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const box = document.getElementById("nativeInstallBox");
  if (box) box.classList.remove("hidden");
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  const box = document.getElementById("nativeInstallBox");
  if (box) box.classList.add("hidden");
  showToast(t("toasts.appInstalled"));
});

async function triggerNativeInstall() {
  if (!deferredInstallPrompt) return;
  try {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    const box = document.getElementById("nativeInstallBox");
    if (box) box.classList.add("hidden");
    if (choice && choice.outcome === "accepted") {
      closeModal("installModal");
    }
  } catch (e) {}
}

if ("serviceWorker" in navigator && /^https?:$/i.test(window.location.protocol)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

function refreshLocalizedUI() {
  updateCountdown();
  updateWeatherPill();
  renderStormForecastStrip();
  applyTheme(document.body.classList.contains("day-mode"));
  updateSyncStatus();
  renderDatePresets();
  renderHolidayOpenBar();
  renderHolidayDayCallout();
  renderSeasonSubBar();
  renderReyesTraditionBanner();
  renderTwelveDaysStrip();
  renderHolidayWelcomeDialog();
  const stormToggleBtn = document.getElementById("stormToggleBtn");
  if (stormToggleBtn) {
    const isOpen = stormToggleBtn.getAttribute("aria-expanded") === "true";
    const sp = stormToggleBtn.querySelector("span");
    if (sp) sp.textContent = isOpen ? t("storm.hideDetailsBtn") : t("storm.detailsBtn");
  }
  const moreToolsBtn = document.getElementById("planMoreToolsToggle");
  if (moreToolsBtn) {
    const isOpen = moreToolsBtn.getAttribute("aria-expanded") === "true";
    moreToolsBtn.textContent = isOpen ? t("plan.lessTools") : t("plan.moreTools");
  }
  syncFilterControlsUI();
  if (allEvents.length || allLights.length || allMovies.length) {
    renderAll();
    if (lightsViewMode === "map") renderLightsMap();
  }
  const weatherModal = document.getElementById("weatherModal");
  if (weatherModal && weatherModal.classList.contains("open")) renderWeatherModalBody();
  const storyModal = document.getElementById("storyModal");
  if (storyModal && storyModal.classList.contains("open")) renderStoryCardCanvas();
  const reyesKitModal = document.getElementById("reyesKitModal");
  if (reyesKitModal && reyesKitModal.classList.contains("open")) renderReyesKitModal();
  const twelveDaysModal = document.getElementById("twelveDaysModal");
  if (twelveDaysModal && twelveDaysModal.classList.contains("open")) renderTwelveDaysModal();
  const bingoModal = document.getElementById("bingoModal");
  if (bingoModal && bingoModal.classList.contains("open")) renderBingoModal();
  const quickMoviesModal = document.getElementById("quickMoviesModal");
  if (quickMoviesModal && quickMoviesModal.classList.contains("open")) renderQuickMoviesList();
  const weekModal = document.getElementById("weekAssignModal");
  if (weekModal && weekModal.classList.contains("open")) renderWeekAssignBody();
  const coffeeModal = document.getElementById("coffeeModal");
  if (coffeeModal && coffeeModal.classList.contains("open")) renderCoffeeModal();
  const eventDetailModal = document.getElementById("eventDetailModal");
  if (eventDetailModal && eventDetailModal.classList.contains("open")) renderEventDetailModal();
}

if (typeof I18N !== "undefined") {
  I18N.onChange(() => refreshLocalizedUI());
}

(async function bootApp() {
  if (typeof I18N !== "undefined") {
    await I18N.init();
  }
  restoreFiltersFromUrl();
  updateBadges();
  loadEveningWeather();
  fetchSheetData();
  initHolidayWelcomeDialog();
})();
