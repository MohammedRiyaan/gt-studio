import type { Counts } from "@/lib/events";

/** "12 photos, 1 clip and 2 videos". Leaves out what there is none of, so it can be empty. */
export function countsText({ photos, clips, videos }: Counts) {
  const parts = [amount(photos, "photo"), amount(clips, "clip"), amount(videos, "video")];
  return new Intl.ListFormat("en-GB").format(parts.filter((part) => part !== ""));
}

/** "\u00a0" is a space where no new line begins, so a number never stands alone at the end of one. */
const amount = (count: number, word: string) =>
  count === 0 ? "" : `${count}\u00a0${word}${count === 1 ? "" : "s"}`;
