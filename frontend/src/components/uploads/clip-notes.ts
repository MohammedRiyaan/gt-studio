/** What a clip's file says about itself */
export type ClipNotes = { seconds?: number; width?: number; height?: number };

/**
 * Reads the length and the resolution of a clip from the notes inside the file. A <video> could tell them too, but not
 * every browser can open the format of new phones (HEVC). What the file doesn't say is missing.
 *
 * MP4 and MOV files consist of boxes. Each one starts with its size and a name of four letters.
 * The length is in the box "mvhd" inside the box "moov", which can be at the very end of the file.
 */
export async function readClipNotes(file: Blob): Promise<ClipNotes> {
  const movie = await findBox(file, "moov", 0, file.size);
  if (!movie) return {};
  const seconds = await readLength(file, movie).catch(() => undefined);
  const size = await readResolution(file, movie).catch(() => undefined);
  return { seconds, ...size };
}

type Box = { start: number; end: number };

async function readLength(file: Blob, movie: Box) {
  const header = await findBox(file, "mvhd", movie.start, movie.end);
  if (!header) return;
  const data = await read(file, header.start, 32);
  // The newer version of this box has larger numbers, so they are in other places.
  const isNew = data.getUint8(0) === 1;
  const length = isNew ? Number(data.getBigUint64(24)) : data.getUint32(16);
  const unitsPerSecond = data.getUint32(isNew ? 20 : 12);
  return length / unitsPerSecond;
}

/** The picture and the sound each have a box "trak", and its box "tkhd" has the size of the picture. */
async function readResolution(file: Blob, movie: Box) {
  let track = await findBox(file, "trak", movie.start, movie.end);
  while (track) {
    const header = await findBox(file, "tkhd", track.start, track.end);
    if (header) {
      const data = await read(file, header.start, 96);
      const shift = data.getUint8(0) === 1 ? 12 : 0; // The newer version has larger numbers before these.
      const width = data.getUint16(76 + shift);
      const height = data.getUint16(80 + shift);
      // Phones save an upright clip lying on its side, with a note to turn it by 90 degrees. Then this number is 0.
      const isTurned = data.getInt32(40 + shift) === 0;
      // Sound has no width.
      if (width && height) {
        return isTurned ? { width: height, height: width } : { width, height };
      }
    }
    track = await findBox(file, "trak", track.end, movie.end);
  }
}

/** Looks for a box between two places in the file, and gives back where its content begins and ends. */
async function findBox(
  file: Blob,
  name: string,
  start: number,
  end: number,
): Promise<Box | undefined> {
  while (start + 16 <= end) {
    const data = await read(file, start, 16);
    const found = String.fromCharCode(...[4, 5, 6, 7].map((place) => data.getUint8(place)));
    let size = data.getUint32(0);
    let headerSize = 8;
    if (size === 0) size = end - start; // 0 means: up to the end
    if (size === 1) {
      size = Number(data.getBigUint64(8)); // 1 means: the size is a larger number after the name
      headerSize = 16;
    }
    if (size < headerSize) return; // The file is damaged.
    if (found === name) return { start: start + headerSize, end: Math.min(end, start + size) };
    start += size;
  }
}

const read = async (file: Blob, start: number, bytes: number) =>
  new DataView(await file.slice(start, start + bytes).arrayBuffer());
