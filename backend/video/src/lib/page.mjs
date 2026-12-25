// Small helpers for writing the page of a video. Both video types use them.

/** Puts the values into the {{name}} places of a template. */
export function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (values[name] === undefined) throw new Error(`The template needs a value for "${name}".`);
    return String(values[name]);
  });
}

/** Makes text safe to put in a page: a title with "&" or "<" must show as typed. */
export function escape(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Avoids numbers like 12.600000000000001. */
export function round(seconds) {
  return Math.round(seconds * 1000) / 1000;
}

/** The title as separate words that appear one after another. "end" is when the last one starts. */
export function titleWords(title, start) {
  const STEP = 0.07;
  const words = title.split(" ");
  return {
    html: words
      .map((word, i) => `<span class="word" style="animation-delay: ${round(start + i * STEP)}s">${escape(word)}</span>`)
      .join(" "),
    end: start + words.length * STEP,
  };
}

/** The largest font size, up to "max", at which the text fits in "lines" lines of "width" pixels. */
export function fitText(text, width, lines, max) {
  // Rough letter widths of Source Serif 4, compared to the font size. A little wide on purpose.
  const measure = (part) =>
    [...part].reduce((sum, letter) => sum + (/[mwMW@%&]/.test(letter) ? 0.9 : /[A-Z0-9]/.test(letter) ? 0.7 : 0.55), 0);

  for (let size = max; size > 40; size -= 2) {
    let used = 1;
    let line = 0;
    let fits = true;
    for (const word of text.split(" ")) {
      const wordWidth = measure(word) * size;
      if (wordWidth > width) fits = false;
      if (line > 0 && line + wordWidth + 0.25 * size > width) {
        used += 1;
        line = wordWidth;
      } else {
        line += wordWidth + (line > 0 ? 0.25 * size : 0);
      }
    }
    if (fits && used <= lines) return size;
  }
  return 40;
}
