import type { Metadata } from "next";
import { ResetLink } from "@/components/login/reset-link";

export const metadata: Metadata = { title: "Opening your link" };

// The link in the "Reset password" email ends here. Next comes the page to choose a new password.
export default function ConfirmPage() {
  return (
    <>
      <h1 className="title">Opening your link</h1>
      <ResetLink />
    </>
  );
}
