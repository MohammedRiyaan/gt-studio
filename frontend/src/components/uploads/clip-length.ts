/**
 * Reads how many seconds a clip has from the notes inside the file. A <video> could tell it too, but not every
 * browser can open the format of new phones (HEVC). Undefined if the notes are missing.
 *
 * MP4 and MOV files consist of boxes. Each one starts with its size and a name of four letters.
 * The length is in the box "mvhd" inside the box "moov", which can be at the very end of the file.
 */
export async function readClipLength(file: Blob) {
  const movie = await findBox(file, "moov", 0, file.size);
  const header = movie && (await findBox(file, "mvhd", movie.start, movie.end));
  if (!header) return;
  const data = await read(file, header.start, 32);
  // The newer version of this box has larger numbers, so they are in other places.
  const isNew = data.getUint8(0) === 1;
  const length = isNew ? Number(data.getBigUint64(24)) : data.getUint32(16);
  const unitsPerSecond = data.getUint32(isNew ? 20 : 12);
  return length / unitsPerSecond;
}

/** Looks for a box between two places in the file, and gives back where its content begins and ends. */
async function findBox(file: Blob, name: string, start: number, end: number) {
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
