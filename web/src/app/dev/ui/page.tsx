import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageProvider } from "@/components/ui/messages";
import { PartsDemo } from "./parts-demo";

export const metadata: Metadata = { title: "Design system" };

// Shows every part in every state. It exists only while developing: the live site says "not found".
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <MessageProvider>
      <main className="mx-auto max-w-4xl px-4 py-10 md:px-10">
        <h1 className="title">Design system</h1>
        <p className="mt-2 max-w-prose text-muted">
          Every part of the app in every state. The examples are made up, and this page is not on
          the live site.
        </p>
        <PartsDemo />
      </main>
    </MessageProvider>
  );
}
