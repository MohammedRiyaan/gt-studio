import { HomeLink } from "@/components/home-link";
import { MainMenu } from "@/components/main-menu";
import { MessageProvider } from "@/components/ui/messages";

// The frame around every page after login: the crest and the name, and the menu.
// Phones: the menu is fixed to the bottom. From 768 px wide it stands on the right of the crest.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <MessageProvider>
      <a
        href="#content"
        className="sr-only z-40 rounded-control bg-gold px-4 py-3 font-medium text-navy focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <div className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between edges pt-[env(safe-area-inset-top)] md:py-4">
          <HomeLink />
          <MainMenu />
        </header>

        <main
          id="content"
          tabIndex={-1}
          className="min-w-0 flex-1 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:pt-6 md:pb-20"
        >
          {children}
        </main>
      </div>
    </MessageProvider>
  );
}
