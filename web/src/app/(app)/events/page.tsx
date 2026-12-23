import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/page-states";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <>
      <h1 className="mb-6 title">Events</h1>
      <EmptyState title="No events yet">
        Each school event will be listed here, with its photos, clips and finished videos.
      </EmptyState>
    </>
  );
}
