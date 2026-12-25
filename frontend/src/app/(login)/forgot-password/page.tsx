import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/login/forgot-password-form";
import { PageMessage } from "@/components/login/page-message";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <>
      <h1 className="title">Forgot password?</h1>
      <p className="mt-2 text-muted">You get an email with a link to choose a new one.</p>
      <ForgotPasswordForm
        reason={
          <Suspense>
            <PageMessage searchParams={searchParams} />
          </Suspense>
        }
      />
    </>
  );
}
