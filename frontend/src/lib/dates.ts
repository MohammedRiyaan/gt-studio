const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/**
 * "2026-12-22" becomes "22 Dec 2026". An event's date is a plain day without a time, so it is the same
 * day everywhere. JavaScript's own Date would treat it as a moment, and could show the day before.
 */
export const formatDay = (day: string) => splitDay(day).join(" ");

/** "2026-12-22" becomes ["22", "Dec 2026"], to show the day large. */
export function splitDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return [String(date), `${MONTHS[month - 1]} ${year}`];
}

/** A moment, such as "2026-12-22T16:40:00+00:00", becomes "22 Dec, 22:10" in Indian time. */
export function formatTime(moment: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(moment));
}

/** Today in India as "2026-12-22", no matter where the server is or how the phone's clock is set up. */
export function todayInIndia() {
  // Sweden writes dates in exactly this order.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
}
