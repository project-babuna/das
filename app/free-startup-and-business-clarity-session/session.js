const firstSundayMidnight = Date.parse("2027-01-03T00:00:00+05:30");
const week = 7 * 24 * 60 * 60 * 1000;
const startOffset = 19 * 60 * 60 * 1000;
const timeZone = "Asia/Kolkata";
const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone,
});
const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone,
});

export function getFreeClaritySession(now = Date.now()) {
  // Registration for a given Sunday closes as Saturday ends in IST.
  const activeWeek = Math.max(0, Math.floor((now - firstSundayMidnight) / week) + 1);
  const rolloverAt = firstSundayMidnight + activeWeek * week;
  const startsAt = new Date(rolloverAt + startOffset);
  return {
    startsAt: startsAt.toISOString(),
    label: `${dateFormatter.format(startsAt)} at ${timeFormatter.format(startsAt)} IST`,
    rolloverAt,
    newYearEdition: activeWeek === 0,
  };
}

export const sessionFormat = "2½-hour workshop + 30-minute live Q&A";
