import type { Metadata } from "next";
import { HomeLink } from "@/components/home-link";
import { ButtonLink } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/page-states";

export const metadata: Metadata = { title: "Page not found" };

/** For every address without a page. Events and videos that don't exist have their own page like this one. */
export default function PageNotFound() {
  return (
    <>
      <header className="flex edges pt-[env(safe-area-inset-top)] md:py-4">
        <HomeLink />
      </header>
      <main className="edges pt-4 pb-10 md:pt-6">
        <ErrorState
          title="This page doesn't exist"
          action={<ButtonLink href="/events">Go to Events</ButtonLink>}
        >
          Its address may be wrong or incomplete.
        </ErrorState>
      </main>
    </>
  );
}
