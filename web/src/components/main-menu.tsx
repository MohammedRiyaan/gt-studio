"use client";

import { CalendarDays, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Add new pages here; they then show up in both the phone and the side menu.
const items = [
  { href: "/events", label: "Events", icon: CalendarDays },
  // Until Day 10 this only opens the login page. Then it will really log you out.
  { href: "/login", label: "Log out", icon: LogOut },
];

export function MainMenu() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main menu"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:w-56 md:shrink-0 md:border-t-0 md:border-r md:p-4"
    >
      <ul className="flex md:flex-col md:gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const isCurrent = pathname.startsWith(href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-sm font-medium transition-colors focus-visible:-outline-offset-2 md:h-12 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-4 md:text-base ${
                  isCurrent
                    ? "text-navy md:bg-navy md:text-white"
                    : "text-muted hover:text-navy md:hover:bg-canvas"
                }`}
              >
                <span
                  className={`flex h-7 w-14 items-center justify-center rounded-full md:size-auto md:bg-transparent md:text-inherit ${
                    isCurrent ? "bg-navy text-white" : ""
                  }`}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
