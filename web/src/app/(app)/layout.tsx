import Image from "next/image";
import Link from "next/link";
import { MainMenu } from "@/components/main-menu";

// The frame around every page after login: header on top, then the menu and the page.
// Phones: the menu is fixed to the bottom. From 768 px wide: the menu is on the left side.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-20 rounded-lg bg-gold px-4 py-3 font-medium text-navy focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <header className="on-dark border-b-2 border-gold bg-navy pt-[env(safe-area-inset-top)] text-white">
        <div className="flex h-16 items-center px-4 md:px-6">
          <Link href="/events" className="flex min-h-11 items-center gap-3 font-semibold">
            <Image src="/logo/crest-132.webp" alt="" width={44} height={44} preload />
            School Video Maker
          </Link>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <MainMenu />
        <main
          id="content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:px-10 md:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
