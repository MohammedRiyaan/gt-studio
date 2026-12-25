import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login/login-form";
import { PageMessage } from "@/components/login/page-message";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="title">School Video Maker</h1>
      <p className="mt-2 text-muted">Log in to make videos from school events.</p>
      <Suspense>
        <PageMessage searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </>
  );
}
