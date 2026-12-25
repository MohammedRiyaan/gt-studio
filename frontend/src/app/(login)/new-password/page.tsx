import type { Metadata } from "next";
import { Suspense } from "react";
import { NewPasswordForm } from "@/components/login/new-password-form";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount } from "@/lib/account";

export const metadata: Metadata = { title: "New password" };

// The link in the email logs you in and leads here.
export default function NewPasswordPage() {
  return (
    <>
      <h1 className="title">Choose a new password</h1>
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const { email } = await requireAccount();
  return (
    <>
      <p className="mt-2 wrap-anywhere text-muted">For {email}</p>
      <NewPasswordForm email={email} />
    </>
  );
}

function Loading() {
  return (
    <LoadingArea label="Loading">
      <Placeholder className="mt-3 h-5 w-56" />
      <Placeholder className="mt-14 h-12" />
      <Placeholder className="mt-14 h-12" />
    </LoadingArea>
  );
}
