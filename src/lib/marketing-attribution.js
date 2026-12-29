const STORAGE_KEY = "dreamandscale_attribution";
const CAMPAIGN_FIELDS = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id",
  "campaign_id", "adset_id", "ad_id", "placement", "site_source_name", "fbclid",
];
let unsavedCapture;

// Both the browser and the registration endpoint accept only these URL fields.
export function campaignFields(input) {
  const fields = {};
  for (const key of CAMPAIGN_FIELDS) {
    if (typeof input?.[key] !== "string") continue;
    const value = input[key].replace(/[\u0000-\u001f\u007f\ud800-\udfff]/gu, "").trim();
    if (value) fields[key] = Array.from(value).slice(0, key === "fbclid" ? 512 : 200).join("");
  }
  return fields;
}

export function getAttribution() {
  if (typeof window === "undefined") return {};
  if (unsavedCapture) return unsavedCapture;
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    if (stored && typeof stored === "object" && !Array.isArray(stored)) return stored;
  } catch {
    // Retain this visit in memory if browser storage is unavailable.
  }
  return {};
}

export function captureAttribution() {
  if (typeof window === "undefined") return {};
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
