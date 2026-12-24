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
      className="fixed inset-x-0 bottom-0 z-10 bg-navy pb-[env(safe-area-inset-bottom)] md:static md:flex-1 md:px-3 md:pb-4"
    >
      {/* The last item, "Log out", sits at the bottom of the side column. */}
      <ul className="flex md:h-full md:flex-col md:gap-1 md:[&>li:last-child]:mt-auto">
        {items.map(({ href, label, icon: Icon }) => {
          const isCurrent = pathname.startsWith(href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-3 text-sm font-medium transition-colors focus-visible:-outline-offset-4 md:min-h-12 md:flex-row md:justify-start md:gap-3 md:rounded-control md:text-base ${
                  isCurrent
                    ? "text-white md:bg-navy-soft"
                    : "text-on-navy hover:text-white active:text-white"
                }`}
              >
                <Icon aria-hidden="true" className={`size-6 ${isCurrent ? "text-gold" : ""}`} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
