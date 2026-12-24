/* Orlando Lights & Holiday Hub 2026 — Lightweight Zero-Dependency i18n Engine */
(function (global) {
  "use strict";

  const STORAGE_KEY = "cfl_lang_2026";
  const LOCALE_VERSION = (() => {
    try {
      const s = document.currentScript && document.currentScript.src;
      const v = s ? new URL(s, global.location.href).searchParams.get("v") : "";
      if (v) return v;
    } catch (e) {}
    return "10.33";
  })();

  const LANGUAGES = [
    { code: "en", nativeName: "English", shortLabel: "EN", bcp47: "en-US" },
    { code: "es", nativeName: "Español", shortLabel: "ES", bcp47: "es-ES" },
    { code: "fr", nativeName: "Français", shortLabel: "FR", bcp47: "fr-FR" },
    { code: "ht", nativeName: "Kreyòl Ayisyen", shortLabel: "HT", bcp47: "ht-HT" },
    { code: "pt", nativeName: "Português", shortLabel: "PT", bcp47: "pt-BR" }
  ];

  const SUPPORTED_CODES = new Set(LANGUAGES.map((l) => l.code));
  const localeCache = {};
  const pendingLoads = {};
  const listeners = [];

  let currentLang = "en";
  let initialized = false;
  let menuOpen = false;

  function safeGetStorage(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeSetStorage(key, val) {
    try {
      global.localStorage.setItem(key, val);
    } catch (e) {}
  }

  function mapToSupported(tag) {
    if (!tag || typeof tag !== "string") return null;
    const norm = tag.toLowerCase().trim().replace(/_/g, "-");
    const base = norm.split("-")[0];
    if (SUPPORTED_CODES.has(base)) return base;
    if (base === "hat") return "ht";
    return null;
  }

  function getUrlLanguage() {
    try {
      const p = new URLSearchParams(global.location.search);
      return mapToSupported(p.get("lang"));
    } catch (e) {
      return null;
    }
  }

  function syncLangParamInUrl(lang) {
    try {
      const p = new URLSearchParams(global.location.search);
      if (!p.has("lang")) return;
      if (lang && lang !== "en") p.set("lang", lang);
      else p.delete("lang");
      const qs = p.toString();
      global.history.replaceState(
        null,
        "",
        global.location.pathname + (qs ? "?" + qs : "") + global.location.hash
      );
    } catch (e) {}
  }

  function detectBrowserLanguage() {
    const fromUrl = getUrlLanguage();
    if (fromUrl) return fromUrl;

    const saved = mapToSupported(safeGetStorage(STORAGE_KEY));
    if (saved) return saved;

    const candidates = [];
    if (typeof navigator !== "undefined") {
      if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
      if (navigator.language) candidates.push(navigator.language);
      if (navigator.userLanguage) candidates.push(navigator.userLanguage);
    }
    for (const tag of candidates) {
      const mapped = mapToSupported(tag);
      if (mapped) return mapped;
    }
    return "en";
  }

  function getNested(obj, key) {
    if (!obj || !key) return undefined;
    if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
    const parts = key.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== "object") return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function interpolate(str, vars) {
    if (typeof str !== "string" || !vars) return str;
    return str.replace(/\{(\w+)\}/g, (match, k) => {
      return Object.prototype.hasOwnProperty.call(vars, k) && vars[k] != null
        ? String(vars[k])
        : match;
    });
  }

  async function loadLocale(code) {
    const lang = SUPPORTED_CODES.has(code) ? code : "en";
    if (localeCache[lang]) return localeCache[lang];
    if (pendingLoads[lang]) return pendingLoads[lang];
    pendingLoads[lang] = (async () => {
      try {
        const res = await fetch(`/locales/${lang}.json?v=${LOCALE_VERSION}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        localeCache[lang] = data;
        return data;
      } catch (e) {
        if (lang !== "en" && localeCache.en) return localeCache.en;
        return {};
      } finally {
        delete pendingLoads[lang];
      }
    })();
    return pendingLoads[lang];
  }

  function t(key, vars) {
    const active = localeCache[currentLang];
    let val = getNested(active, key);
    if (val === undefined && currentLang !== "en") {
      val = getNested(localeCache.en, key);
    }
    if (val === undefined) return key;
    if (typeof val === "string") return interpolate(val, vars);
    return val;
  }

  function getLanguageMeta(code) {
    const c = code || currentLang;
    return LANGUAGES.find((l) => l.code === c) || LANGUAGES[0];
  }

  function applyDomTranslations(root) {
    const scope = root || document;
    document.documentElement.lang = currentLang;

    const pageTitle = t("meta.title");
    if (pageTitle && pageTitle !== "meta.title") {
      document.title = pageTitle;
    }

    scope.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (val !== key) el.textContent = val;
    });

    scope.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      const val = t(key);
      if (val !== key) el.innerHTML = val;
    });

    scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      const val = t(key);
      if (val !== key) el.setAttribute("placeholder", val);
    });

    scope.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      const val = t(key);
      if (val !== key) el.setAttribute("aria-label", val);
    });

    scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      const val = t(key);
      if (val !== key) el.setAttribute("title", val);
    });

    updateSwitcherUI();
  }

  function updateSwitcherUI() {
    const meta = getLanguageMeta(currentLang);
    const labelEl = document.getElementById("langCurrentLabel");
    if (labelEl) labelEl.textContent = meta.nativeName;

    const triggerBtn = document.getElementById("langSwitcherBtn");
    if (triggerBtn) {
      const ariaPrefix = t("lang.switchLabel");
      triggerBtn.setAttribute(
        "aria-label",
        `${ariaPrefix !== "lang.switchLabel" ? ariaPrefix : "Language"}: ${meta.nativeName}`
      );
    }

    document.querySelectorAll(".lang-option-btn").forEach((btn) => {
      const isAct = btn.dataset.lang === currentLang;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-checked", String(isAct));
    });
  }

  function positionLangMenu() {
    const btn = document.getElementById("langSwitcherBtn");
    const menu = document.getElementById("langMenu");
    if (!btn || !menu || !menuOpen) return;

    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const menuWidth = Math.min(220, vw - 24);
    menu.style.width = `${menuWidth}px`;

    let left = rect.right - menuWidth;
    if (left < 12) left = 12;
    if (left + menuWidth > vw - 12) left = vw - menuWidth - 12;

    let top = rect.bottom + 8;
    const approxHeight = 250;
    if (top + approxHeight > vh - 16) {
      top = Math.max(12, rect.top - approxHeight - 8);
    }

    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  }

  function openLangMenu() {
    const btn = document.getElementById("langSwitcherBtn");
    const menu = document.getElementById("langMenu");
    if (!btn || !menu) return;
    menuOpen = true;
    menu.classList.remove("hidden");
    menu.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    positionLangMenu();
    const activeOpt = menu.querySelector(".lang-option-btn.active") || menu.querySelector(".lang-option-btn");
    if (activeOpt) activeOpt.focus();
  }

  function closeLangMenu(restoreFocus) {
    const btn = document.getElementById("langSwitcherBtn");
    const menu = document.getElementById("langMenu");
    if (!menu) return;
    menuOpen = false;
    menu.classList.remove("open");
    menu.classList.add("hidden");
    if (btn) {
      btn.setAttribute("aria-expanded", "false");
      if (restoreFocus) btn.focus();
    }
  }

  function toggleLangMenu(event) {
    if (event) event.stopPropagation();
    if (menuOpen) closeLangMenu(true);
    else openLangMenu();
  }

  async function setLanguage(code, options) {
    const opts = options || {};
    const next = mapToSupported(code) || "en";
    const fetches = [loadLocale(next)];
    if (next !== "en" && !localeCache.en) fetches.push(loadLocale("en"));
    await Promise.all(fetches);

    currentLang = next;
    if (opts.persist !== false) {
      safeSetStorage(STORAGE_KEY, next);
      syncLangParamInUrl(next);
    }

    applyDomTranslations();
    if (menuOpen) closeLangMenu(opts.restoreFocus === true);

    listeners.forEach((fn) => {
      try {
        fn(currentLang);
      } catch (e) {}
    });
    return currentLang;
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  async function init() {
    if (initialized) return currentLang;
    initialized = true;
    const urlLang = getUrlLanguage();
    const initialLang = urlLang || detectBrowserLanguage();
    await setLanguage(initialLang, { persist: !!urlLang });
    return currentLang;
  }

  // Global dismissal & repositioning handlers for the floating language menu
  document.addEventListener("click", (e) => {
    if (!menuOpen) return;
    const menu = document.getElementById("langMenu");
    const btn = document.getElementById("langSwitcherBtn");
    if (menu && !menu.contains(e.target) && btn && !btn.contains(e.target)) {
      closeLangMenu(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!menuOpen) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeLangMenu(true);
    }
  });

  window.addEventListener("resize", () => {
    if (menuOpen) positionLangMenu();
  }, { passive: true });

  window.addEventListener("scroll", () => {
    if (menuOpen) positionLangMenu();
  }, { passive: true });

  const I18N = {
    LANGUAGES,
    init,
    t,
    setLanguage,
    getLanguage: () => currentLang,
    getLanguageMeta,
    applyDomTranslations,
    onChange,
    toggleLangMenu,
    closeLangMenu
  };

  global.I18N = I18N;
  global.t = t;
  global.toggleLangMenu = toggleLangMenu;
  global.setAppLanguage = (code) => setLanguage(code, { persist: true, restoreFocus: true });
})(window);
