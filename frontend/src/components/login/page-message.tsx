import { Notice } from "@/components/ui/notice";

// Why somebody was sent to a login page. The address only holds the short name (?message=expired),
// so nobody can make this site show a text of their own.
const messages = new Map([
  ["expired", "Your login has expired. Log in again to continue."],
  ["no-access", "This login has no access to School Video Maker. Use the school's admin login."],
  [
    "link-expired",
    "This link no longer works. It was used before, is too old, or a newer one was sent. Ask for a new one.",
  ],
]);

export async function PageMessage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { message } = await searchParams;
  const text = messages.get(String(message));
  return text ? (
    <div role="status" className="mt-6">
      <Notice tone="info">{text}</Notice>
    </div>
  ) : null;
}
