"use client";

import { CalendarDays, LoaderCircle, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMessage } from "@/components/ui/messages";
import { logOut } from "@/lib/login-actions";

// Add new pages here; they then show up in both the phone and the side menu.
const pages = [{ href: "/events", label: "Events", icon: CalendarDays }];

const itemClass =
  "flex min-h-16 w-full flex-col items-center justify-center gap-1 px-3 text-sm font-medium transition-colors focus-visible:-outline-offset-4 md:min-h-12 md:flex-row md:justify-start md:gap-3 md:rounded-control md:text-base";
const otherItemClass = "text-on-navy hover:text-white active:text-white";

export function MainMenu() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main menu"
      className="fixed inset-x-0 bottom-0 z-10 bg-navy pb-[env(safe-area-inset-bottom)] md:static md:flex-1 md:px-3 md:pb-4"
    >
      {/* The last item, "Log out", sits at the bottom of the side column. */}
      <ul className="flex md:h-full md:flex-col md:gap-1 md:[&>li:last-child]:mt-auto">
        {pages.map(({ href, label, icon: Icon }) => {
          const isCurrent = pathname.startsWith(href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={`${itemClass} ${isCurrent ? "text-white md:bg-navy-soft" : otherItemClass}`}
              >
                <Icon aria-hidden="true" className={`size-6 ${isCurrent ? "text-gold" : ""}`} />
                {label}
              </Link>
            </li>
          );
        })}
        <li className="flex-1 md:flex-none">
          <LogOutButton />
        </li>
      </ul>
    </nav>
  );
}

function LogOutButton() {
  const showMessage = useMessage();
  const [isBusy, setIsBusy] = useState(false);

  async function handleClick() {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await logOut();
      // A full page load, so nothing private is kept in the browser's memory.
      window.location.replace("/login");
    } catch {
      setIsBusy(false);
      showMessage("You are still logged in. Check your internet, then try again.", "error");
    }
  }

  const Icon = isBusy ? LoaderCircle : LogOut;
  return (
    <button
      type="button"
      aria-disabled={isBusy || undefined}
      onClick={handleClick}
      className={`${itemClass} ${otherItemClass}`}
    >
      <Icon aria-hidden="true" className={`size-6 ${isBusy ? "motion-safe:animate-spin" : ""}`} />
      {isBusy ? "Logging out" : "Log out"}
    </button>
  );
}
