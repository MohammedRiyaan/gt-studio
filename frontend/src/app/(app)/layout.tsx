import Image from "next/image";
import Link from "next/link";
import { MainMenu } from "@/components/main-menu";
import { MessageProvider } from "@/components/ui/messages";

// The navy frame around every page after login.
// Phones: header on top, menu fixed to the bottom.
// From 768 px wide: the header and menu together become a column on the left.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <MessageProvider>
      <a
        href="#content"
        className="sr-only z-40 rounded-control bg-gold px-4 py-3 font-medium text-navy focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <div className="min-h-dvh md:flex">
        <div className="on-dark bg-navy md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:overflow-y-auto">
          <header className="border-b-2 border-gold pt-[env(safe-area-inset-top)] text-white md:border-b-0">
            <Link
              href="/events"
              className="flex min-h-16 items-center gap-3 px-4 font-serif text-lg font-semibold focus-visible:-outline-offset-4 md:px-5 md:pt-6 md:pb-4"
            >
              <Image
                src="/logo/crest-132.webp"
                alt=""
                width={56}
                height={56}
                preload
                className="size-11 md:size-14"
              />
              School Video Maker
            </Link>
          </header>
          <MainMenu />
        </div>

        <main
          id="content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:px-10 md:py-10"
        >
          {children}
        </main>
      </div>
    </MessageProvider>
  );
}
