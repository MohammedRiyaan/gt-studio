"use client";

import { CalendarDays, LoaderCircle, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMessage } from "@/components/ui/messages";
import { isUploading, setUploading } from "@/components/uploads/while-uploading";
import { logOut } from "@/lib/login-actions";

// Add new pages here; they then show up on phones and on bigger screens.
const pages = [{ href: "/events", label: "Events", icon: CalendarDays }];

const itemClass =
  "flex min-h-16 w-full flex-col items-center justify-center gap-1 px-2 text-sm font-medium transition-colors focus-visible:-outline-offset-4 md:min-h-12 md:flex-row md:gap-2.5 md:rounded-control md:px-3.5 md:text-base md:focus-visible:outline-offset-0";
const iconClass = "size-6 md:size-5";
const otherItemClass = "text-muted hover:text-ink active:text-ink";

export function MainMenu() {
  return (
    <nav
      aria-label="Main menu"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)] md:static md:-mr-3.5 md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="flex md:gap-1">
        {pages.map((page) => (
          <li key={page.href} className="flex-1 md:flex-none">
            {/* The menu is prepared before anybody opens a page. At that moment the address of a page about
                one event isn't known yet, so the link is shown unmarked until it is. */}
            <Suspense fallback={<MenuLink page={page} />}>
              <MarkedMenuLink page={page} />
            </Suspense>
          </li>
        ))}
        <li className="flex-1 md:flex-none">
          <ThemeSwitch className={`${itemClass} ${otherItemClass}`} iconClassName={iconClass} />
        </li>
        <li className="flex-1 md:flex-none">
          <LogOutButton />
        </li>
      </ul>
    </nav>
  );
}

type Page = (typeof pages)[number];

/** A link that is marked while its page, or a page below it, is open. */
function MarkedMenuLink({ page }: { page: Page }) {
  return <MenuLink page={page} isCurrent={usePathname().startsWith(page.href)} />;
}

function MenuLink({ page, isCurrent = false }: { page: Page; isCurrent?: boolean }) {
  const { href, label, icon: Icon } = page;
  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      className={`${itemClass} ${isCurrent ? "text-ink" : otherItemClass}`}
    >
      <Icon aria-hidden="true" className={`${iconClass} ${isCurrent ? "text-mark" : ""}`} />
      {label}
    </Link>
  );
}

function LogOutButton() {
  const showMessage = useMessage();
  const [isBusy, setIsBusy] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const stopAsking = () => setIsAsking(false);

  function handleClick() {
    if (isBusy) return;
    if (isUploading()) setIsAsking(true);
    else void leave();
  }

  async function leave() {
    stopAsking();
    setIsBusy(true);
    try {
      await logOut();
      setUploading(false); // The question was already answered, so the browser shouldn't ask again.
      // A full page load, so nothing private is kept in the browser's memory.
      window.location.replace("/login");
    } catch {
      setIsBusy(false);
      showMessage("You are still logged in. Check your internet, then try again.", "error");
    }
  }

  const Icon = isBusy ? LoaderCircle : LogOut;
  return (
    <>
      <button
        type="button"
        aria-disabled={isBusy || undefined}
        onClick={handleClick}
        className={`${itemClass} ${otherItemClass}`}
      >
        <Icon
          aria-hidden="true"
          className={`${iconClass} ${isBusy ? "motion-safe:animate-spin" : ""}`}
        />
        {isBusy ? "Logging out" : "Log out"}
      </button>
      <Dialog
        open={isAsking}
        onClose={stopAsking}
        title="Log out during an upload?"
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={stopAsking}>
              Keep uploading
            </Button>
            <Button variant="danger" onClick={leave}>
              Log out
            </Button>
          </>
        }
      >
        <p>Files that haven&apos;t arrived yet won&apos;t be added.</p>
      </Dialog>
    </>
  );
}
