import type { Metadata } from "next";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Events</h1>
      <div className="mt-6 max-w-2xl rounded-xl border border-line bg-white p-6 md:p-8">
        <h2 className="text-lg font-semibold">No events yet</h2>
        <p className="mt-2 text-muted">
          Each school event will be listed here, with its photos, clips and finished videos.
        </p>
      </div>
    </>
  );
}
