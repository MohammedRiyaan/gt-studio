// What the admin may type for events and videos. The forms use these rules to show an error right away,
// and the server uses them again, because a request can also be sent without our forms.
// Each check gives back what is wrong, or undefined when it is fine.

/** The same limit is in the database and in the video maker. */
export const MAX_NAME_LENGTH = 60;
/** From the video maker (backend/video/src/lib/manifest.mjs): a longer word doesn't fit on the title screen. */
const MAX_WORD_LENGTH = 18;

export const FIRST_DAY = "2000-01-01";
export const LAST_DAY = "2099-12-31";

export type VideoType = "reel" | "youtube";
export const VIDEO_TYPE_NAMES: Record<VideoType, string> = {
  reel: "Reel",
  youtube: "YouTube video",
};

/** Ids come from page addresses, so they can be anything. The database stops with an error if one has the wrong shape. */
export const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

/** Removes spaces at the ends, and double ones in the middle. */
export const tidy = (text: string) => text.trim().replace(/\s+/g, " ");

export function checkEventName(name: string) {
  const { length } = tidy(name);
  if (length === 0) return "Enter a name for the event.";
  if (length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;
}

export function checkEventDate(day: string) {
  if (!day) return "Choose the date of the event.";
  // 31 February has the right shape too, so also check that the day comes back unchanged.
  const time = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(day) : NaN;
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) {
    return "Choose a date that exists.";
  }
  if (day < FIRST_DAY || day > LAST_DAY) return "Check the year. It must be between 2000 and 2099.";
}

export function checkVideoType(type: string) {
  if (!Object.hasOwn(VIDEO_TYPE_NAMES, type)) return "Choose Reel or YouTube video.";
}

export function checkVideoTitle(title: string) {
  const tidied = tidy(title);
  if (!tidied) return "Enter a title for the video.";
  if (tidied.length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;
  if (tidied.split(" ").some((word) => word.length > MAX_WORD_LENGTH)) {
    return `One word is too long for the title screen. Use at most ${MAX_WORD_LENGTH} letters in a word.`;
  }
}
