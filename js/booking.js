/* =========================================================
   booking.js — booking page only

   1. Fills the time list (10:00, 10:30, ...).
   2. Adds up the time of the chosen services and shows
      "This will take about 2h30...".
   3. Checks the form when it is sent, then shows a confirmation.
      Nothing is sent to a server for now.

   It uses t() and formatDuration() from i18n.js,
   so i18n.js must be loaded before this file.
   ========================================================= */

const form = document.getElementById("booking-form");
const durationBox = document.getElementById("duration-box");
const confirmation = document.getElementById("confirmation");
const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const stylistSelect = document.getElementById("stylist");
const dateInput = document.getElementById("date");
const timeSelect = document.getElementById("time");
const serviceCheckboxes = form.querySelectorAll('input[name="services"]');

/* Salon rules (change them here if the hours change) */
const OPENING_HOUR = 10;      // 10:00
const LAST_START_HOUR = 18;   // last time in the list: 18:30
const CLOSING_WEEKDAY = 20;   // closes at 20:00 Mon–Fri
const CLOSING_WEEKEND = 19;   // closes at 19:00 Sat–Sun
const CLOSED_WEEKDAY = 2;     // getDay(): 0 = Sunday, 1 = Monday, 2 = Tuesday

/* Error messages currently shown: { fieldName: "translation.key" }.
   We keep the keys (not the text) so we can translate them again
   if the visitor changes language. */
let currentErrors = {};

/* The last booking sent, to show (and re-translate) the confirmation */
let lastBooking = null;

/* ---------- Small helpers ---------- */

/* "2026-12-15" (from <input type="date">) -> a Date object in local time */
function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/* Today as "YYYY-MM-DD", used for the min attribute of the date input */
function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

/* "13:30" -> 810 (minutes since midnight), and back */
function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours + ":" + String(minutes).padStart(2, "0");
}

/* Is the salon closed that day? (Tuesdays and Dec 31 – Jan 3) */
function isClosedDay(date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const newYearBreak = (month === 12 && day === 31) || (month === 1 && day <= 3);
  return date.getDay() === CLOSED_WEEKDAY || newYearBreak;
}

/* Closing time in minutes for a given date */
function closingMinutes(date) {
  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
  return (isWeekend ? CLOSING_WEEKEND : CLOSING_WEEKDAY) * 60;
}

/* The checkboxes that are ticked */
function getSelectedServices() {
  return Array.from(serviceCheckboxes).filter((box) => box.checked);
}

/* Add up the minutes of the ticked services */
function getTotalMinutes() {
  let total = 0;
  getSelectedServices().forEach((box) => {
    total += Number(box.dataset.minutes);
  });
  return total;
}

/* Locale for dates: "fr" -> "fr-FR", etc. */
function getLocale() {
  return { fr: "fr-FR", en: "en-GB", ja: "ja-JP" }[currentLang];
}

/* ---------- 1. Fill the time list ---------- */
function fillTimeOptions() {
  for (let hour = OPENING_HOUR; hour <= LAST_START_HOUR; hour++) {
    ["00", "30"].forEach((minutes) => {
      const option = document.createElement("option");
      option.value = hour + ":" + minutes;
      option.textContent = hour + ":" + minutes;
      timeSelect.appendChild(option);
    });
  }
}

/* ---------- 2. Total time message ---------- */
function updateDurationMessage() {
  const total = getTotalMinutes();

  if (total === 0) {
    durationBox.textContent = t("booking.durationNone");
    durationBox.classList.remove("has-time");
  } else {
    durationBox.textContent = t("booking.durationTotal", { time: formatDuration(total) });
    durationBox.classList.add("has-time");
  }
}

/* ---------- 3. Checking the form ---------- */

/* Look at every field and return the errors found */
function validate() {
  const errors = {};

  if (nameInput.value.trim() === "") {
    errors.name = "booking.errName";
  }

  const email = emailInput.value.trim();
  if (email === "") {
    errors.email = "booking.errEmail";
  } else if (!emailInput.checkValidity()) {
    // checkValidity() uses the browser's own email check (type="email")
    errors.email = "booking.errEmailFormat";
  }

  if (dateInput.value === "") {
    errors.date = "booking.errDate";
  } else {
    const date = parseDate(dateInput.value);
    if (dateInput.value < todayString()) {
      errors.date = "booking.errDatePast";
    } else if (isClosedDay(date)) {
      errors.date = "booking.errClosedDay";
    }
  }

  if (timeSelect.value === "") {
    errors.time = "booking.errTime";
  }

  if (getSelectedServices().length === 0) {
    errors.services = "booking.errServices";
  }

  // If everything else is fine: does the appointment end before closing time?
  if (!errors.date && !errors.time && !errors.services) {
    const date = parseDate(dateInput.value);
    const end = timeToMinutes(timeSelect.value) + getTotalMinutes();
    if (end > closingMinutes(date)) {
      errors.time = "booking.errTooLate";
    }
  }

  return errors;
}

/* Show the error messages under the fields */
function renderErrors() {
  ["name", "email", "date", "time", "services"].forEach((field) => {
    const errorEl = document.getElementById(field + "-error");
    const input = field === "services" ? null : document.getElementById(field);
    const key = currentErrors[field];

    if (key) {
      const closing = dateInput.value ? minutesToTime(closingMinutes(parseDate(dateInput.value))) : "";
      errorEl.textContent = t(key, { close: closing });
      errorEl.hidden = false;
      if (input) input.setAttribute("aria-invalid", "true");
    } else {
      errorEl.textContent = "";
      errorEl.hidden = true;
      if (input) input.removeAttribute("aria-invalid");
    }
  });
}

/* ---------- 4. Confirmation ---------- */

/* Add one line (title + value) to the summary list */
function addSummaryRow(list, labelKey, value) {
  const dt = document.createElement("dt");
  dt.textContent = t(labelKey);
  const dd = document.createElement("dd");
  dd.textContent = value; // textContent (not innerHTML): safe with any text the visitor typed
  list.append(dt, dd);
}

function renderConfirmation() {
  if (!lastBooking) return;
  const b = lastBooking;

  document.getElementById("confirmation-text").textContent =
    t("booking.confirmText", { name: b.name, email: b.email });

  const date = parseDate(b.date).toLocaleDateString(getLocale(), {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Translate the service names with their keys ("svc.cutWomen", ...)
  const services = b.services.map((key) => t("svc." + key)).join(", ");

  const end = minutesToTime(timeToMinutes(b.time) + b.minutes);

  const summary = document.getElementById("summary");
  summary.innerHTML = ""; // empty it before filling it again
  addSummaryRow(summary, "booking.date", date);
  addSummaryRow(summary, "booking.time", b.time + " – " + end);
  addSummaryRow(summary, "booking.services", services);
  addSummaryRow(summary, "booking.summaryDuration", formatDuration(b.minutes));
  if (b.stylist) {
    addSummaryRow(summary, "booking.stylist", t("team." + b.stylist + "Name"));
  }
  // Only show the message line if the visitor typed something ("" counts as false)
  if (b.message) {
    addSummaryRow(summary, "booking.summaryMessage", b.message);
  }
}

/* ---------- 5. Events (what happens when the visitor does something) ---------- */

// Every time a service is ticked or unticked: update the total time
serviceCheckboxes.forEach((box) => {
  box.addEventListener("change", () => {
    updateDurationMessage();
    // Remove the "choose a service" error as soon as one is chosen
    if (currentErrors.services && getSelectedServices().length > 0) {
      delete currentErrors.services;
      renderErrors();
    }
  });
});

[nameInput, emailInput, dateInput, timeSelect].forEach((field) => {
  field.addEventListener("input", () => {
    currentErrors = validate();
    renderErrors();
  });

});
// When the form is sent
form.addEventListener("submit", (event) => {
  event.preventDefault(); // stop the browser from sending the form / reloading the page

  currentErrors = validate();
  renderErrors();

  // If there are errors, move the focus to the first wrong field and stop here
  const firstError = Object.keys(currentErrors)[0];
  if (firstError) {
    const target = firstError === "services" ? serviceCheckboxes[0] : document.getElementById(firstError);
    target.focus();
    return;
  }

  // Everything is OK: keep the data (this is where we would send it to a server later)
  lastBooking = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    date: dateInput.value,
    time: timeSelect.value,
    stylist: stylistSelect.value,
    services: getSelectedServices().map((box) => box.value),
    minutes: getTotalMinutes(),
    message: document.getElementById("message").value.trim(), // optional: can be ""
  };

  renderConfirmation();
  form.hidden = true;
  confirmation.hidden = false;
  document.getElementById("confirmation-title").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// "Make another request": empty the form and show it again
document.getElementById("new-booking").addEventListener("click", () => {
  form.reset();
  lastBooking = null;
  currentErrors = {};
  renderErrors();
  updateDurationMessage();
  confirmation.hidden = true;
  form.hidden = false;
  nameInput.focus();
});

// When the language changes (event sent by i18n.js): translate our own texts again
document.addEventListener("languagechange", () => {
  updateDurationMessage();
  renderErrors();
  renderConfirmation();
});

/* ---------- Start ---------- */
dateInput.min = todayString(); // no dates in the past in the calendar
fillTimeOptions();
updateDurationMessage();
