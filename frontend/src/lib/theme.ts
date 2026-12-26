// Light or dark mode. Until somebody chooses, the website follows the phone or laptop, and that works with CSS alone
// (globals.css). A choice is kept in this browser and marked on the page as <html data-theme="dark">.

export type Theme = "light" | "dark";
const KEY = "theme";

/** Runs in the page's <head>, before anything is drawn. Otherwise the page would flash in the wrong colours. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}})()`;

const darkDevice = () => matchMedia("(prefers-color-scheme: dark)");

/** What the page looks like right now */
export function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return darkDevice().matches ? "dark" : "light";
}

/** Shows a choice, or with "undefined" what the phone or laptop is set to. */
function apply(chosen?: Theme) {
  if (chosen) document.documentElement.dataset.theme = chosen;
  else delete document.documentElement.dataset.theme;
}

export function switchTheme() {
  const next = currentTheme() === "dark" ? "light" : "dark";
  // The same as the phone or laptop? Then there is nothing to remember, and the website follows it again.
  const isDefault = (next === "dark") === darkDevice().matches;
  try {
    if (isDefault) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // Some browsers forbid storage. The choice then lasts until the page is closed.
  }
  const change = () => apply(isDefault ? undefined : next);
  // The colours fade over, where the browser can do that. (With "reduce motion" the fade takes no time.)
  if (document.startViewTransition) document.startViewTransition(change).ready.catch(() => {});
  else change();
}

/** Calls the listener whenever the colours change, also from another tab or by the phone in the evening. */
export function watchTheme(listener: () => void) {
  const fromOtherTab = ({ key, newValue }: StorageEvent) => {
    if (key === KEY) apply(newValue === "light" || newValue === "dark" ? newValue : undefined);
  };
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  const device = darkDevice();
  device.addEventListener("change", listener);
  addEventListener("storage", fromOtherTab);
  return () => {
    observer.disconnect();
    device.removeEventListener("change", listener);
    removeEventListener("storage", fromOtherTab);
  };
}
