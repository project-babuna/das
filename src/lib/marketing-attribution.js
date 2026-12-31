const STORAGE_KEY = "dreamandscale_attribution";
const META_ID_FIELDS = ["campaign_id", "adset_id", "ad_id"];
const CAMPAIGN_TEXT_FIELDS = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id",
  "placement", "site_source_name", "fbclid",
];
const CAMPAIGN_FIELDS = [...CAMPAIGN_TEXT_FIELDS, ...META_ID_FIELDS];
let unsavedCapture;

export function metaAdIds(input) {
  const ids = {};
  for (const key of META_ID_FIELDS) {
    const value = input?.[key];
    if (typeof value === "string" && /^\d{1,200}$/.test(value)) ids[key] = value;
  }
  return ids;
}

// Both the browser and the registration endpoint accept only these URL fields.
export function campaignFields(input) {
  const fields = metaAdIds(input);
  for (const key of CAMPAIGN_TEXT_FIELDS) {
    if (typeof input?.[key] !== "string") continue;
    const value = input[key].replace(/[\u0000-\u001f\u007f\ud800-\udfff]/gu, "").trim();
    if (value) fields[key] = Array.from(value).slice(0, key === "fbclid" ? 512 : 200).join("");
  }
  return fields;
}

export function marketingAllowed() {
  return typeof document !== "undefined" && document.cookie.split("; ").includes("das_marketing=yes");
}

export function clearAttribution() {
  unsavedCapture = undefined;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be disabled.
  }
}

export function getAttribution() {
  if (!marketingAllowed()) return {};
  if (unsavedCapture) return unsavedCapture;
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    if (stored && Date.parse(stored.captured_at) > Date.now() - 30 * 86400000) return stored;
    if (stored) clearAttribution();
  } catch {
    // Retain this visit in memory if browser storage is unavailable.
  }
  return {};
}

export function captureAttribution() {
  if (!marketingAllowed()) return {};
  const previous = getAttribution();
  const incoming = campaignFields(Object.fromEntries(new URLSearchParams(window.location.search)));
  if (!Object.keys(incoming).length) return previous;

  // Keep each tagged visit together so a new ad never inherits a previous ad's ID.
  const sameVisit = CAMPAIGN_FIELDS.every(key => incoming[key] === previous[key]);
  if (sameVisit) return previous;
  const captured = { ...incoming, captured_at: new Date().toISOString() };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(captured));
    unsavedCapture = undefined;
  } catch {
    unsavedCapture = captured;
  }
  return captured;
}
