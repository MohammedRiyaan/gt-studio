const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/**
 * "2026-12-22" becomes "22 Dec 2026". An event's date is a plain day without a time, so it is the same
 * day everywhere. JavaScript's own Date would treat it as a moment, and could show the day before.
 */
export function formatDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
}

/** Today in India as "2026-12-22", no matter where the server is or how the phone's clock is set up. */
export function todayInIndia() {
  // Sweden writes dates in exactly this order.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
}
