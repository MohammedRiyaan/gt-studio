import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login/login-form";
import { PageMessage } from "@/components/login/page-message";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="title min-[900px]:text-[clamp(3.75rem,6vw,5.5rem)]">GT Studio</h1>
      <p className="mt-3 text-muted min-[900px]:text-lg">
        The video studio of Golden Threshold High School.
      </p>
      <Suspense>
        <PageMessage searchParams={searchParams} />
      </Suspense>
      <LoginForm />
    </>
  );
}
