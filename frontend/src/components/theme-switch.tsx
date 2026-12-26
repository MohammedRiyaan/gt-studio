"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { currentTheme, switchTheme, watchTheme } from "@/lib/theme";

const BROWSER_BAR = { light: "#f1f7fd", dark: "#031835" }; // The page's colours in globals.css

/**
 * Changes between light and dark mode, and says where it leads: "Light mode" while it is dark. Both names are in the
 * page and CSS shows the right one, so the button is never wrong, not even for a moment.
 */
export function ThemeSwitch({
  className,
  iconClassName = "size-6",
  onlyIcon = false,
}: {
  className: string;
  iconClassName?: string;
  onlyIcon?: boolean;
}) {
  // The bar of the phone's browser gets the page's colour too.
  useEffect(() => {
    const paintBar = () => {
      const color = BROWSER_BAR[currentTheme()];
      document
        .querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")
        .forEach((meta) => (meta.content = color));
    };
    paintBar();
    return watchTheme(paintBar);
  }, []);

  const text = onlyIcon ? "sr-only" : "";
  return (
    <button type="button" onClick={switchTheme} className={className}>
      <span className="contents dark:hidden">
        <Moon aria-hidden="true" className={iconClassName} />
        <span className={text}>Dark mode</span>
      </span>
      <span className="hidden dark:contents">
        <Sun aria-hidden="true" className={iconClassName} />
        <span className={text}>Light mode</span>
      </span>
    </button>
  );
}
