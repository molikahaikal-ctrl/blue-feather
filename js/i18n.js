/* =========================================================
   i18n.js — language switch (FR / EN / JA)

   How it works:
   1. In the HTML, text that must be translated has a label:
        <h2 data-i18n="home.whyTitle">...</h2>
      Attributes can be translated too:
        data-i18n-placeholder, data-i18n-alt, data-i18n-title,
        data-i18n-aria (aria-label)
   2. All texts live in translations.js (the TRANSLATIONS object).
   3. setLanguage("fr") replaces every labelled text with the French one,
      and saves the choice in localStorage so other pages remember it.
   ========================================================= */

const SUPPORTED_LANGS = ["fr", "en", "ja"];
const STORAGE_KEY = "blueFeatherLang";

/* Which language to show when the page opens */
function getStartLanguage() {
  // 1. The language the visitor chose before (saved in the browser)
  const saved = localStorage.getItem(STORAGE_KEY);
  if (SUPPORTED_LANGS.includes(saved)) {
    return saved;
  }
  // 2. Otherwise, guess from the browser language ("fr-FR" -> "fr")
  const browserLang = (navigator.language || "en").slice(0, 2);
  if (SUPPORTED_LANGS.includes(browserLang)) {
    return browserLang;
  }
  // 3. Default: English
  return "en";
}

let currentLang = getStartLanguage();

/* Get one translated text.
   t("booking.durationTotal", { time: "2h30" }) replaces {time} in the text. */
function t(key, values) {
  const dictionary = TRANSLATIONS[currentLang];
  // If a text is missing in this language, fall back to English, then to the key itself
  let text = dictionary[key] ?? TRANSLATIONS.en[key] ?? key;

  if (values) {
    for (const name in values) {
      text = text.replaceAll("{" + name + "}", values[name]);
    }
  }
  return text;
}

/* Turn minutes into a readable duration in the current language.
   150 -> "2h30" (en/fr) or "2時間30分" (ja). 45 -> "45 min" or "45分". */
function formatDuration(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (currentLang === "ja") {
    if (hours === 0) return minutes + "分";
    if (minutes === 0) return hours + "時間";
    return hours + "時間" + minutes + "分";
  }

  if (hours === 0) return minutes + " min";
  if (minutes === 0) return hours + "h";
  // padStart adds a 0: 5 -> "05", so we get "1h05" and not "1h5"
  return hours + "h" + String(minutes).padStart(2, "0");
}

/* Put the right text everywhere on the page */
function applyTranslations() {
  // <html lang="..."> : important for the Japanese font and for screen readers
  document.documentElement.lang = currentLang;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });

  document.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    el.alt = t(el.dataset.i18nAlt);
  });

  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });

  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });

  // Durations written as <span class="duration" data-minutes="90"></span>
  document.querySelectorAll(".duration[data-minutes]").forEach((el) => {
    el.textContent = formatDuration(Number(el.dataset.minutes));
  });

  // Show which language button is active
  document.querySelectorAll(".lang-switch button").forEach((button) => {
    const isActive = button.dataset.lang === currentLang;
    button.setAttribute("aria-pressed", String(isActive));
  });
}

/* Change the language (called when a language button is clicked) */
function setLanguage(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  currentLang = lang;
  localStorage.setItem(STORAGE_KEY, lang);
  applyTranslations();

  // Tell other scripts (like booking.js) that the language changed,
  // so they can update texts they wrote themselves.
  document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang } }));
}

/* Connect the language buttons */
document.querySelectorAll(".lang-switch button").forEach((button) => {
  button.addEventListener("click", () => setLanguage(button.dataset.lang));
});

/* Translate the page as soon as this script runs */
applyTranslations();
