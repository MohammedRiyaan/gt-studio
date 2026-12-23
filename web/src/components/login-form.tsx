"use client";

import Link from "next/link";
import { useState } from "react";

const fieldClass =
  "mt-2 block h-12 w-full rounded-lg border border-field bg-white px-4 text-base text-navy focus-visible:outline-navy";

// Day 1: this is the design only. Real logging in is connected on Day 10.
export function LoginForm() {
  const [showNotice, setShowNotice] = useState(false);

  return (
    // "post" keeps the password out of the web address, even if JavaScript hasn't loaded yet.
    <form
      method="post"
      className="mt-8"
      onSubmit={(event) => {
        event.preventDefault();
        setShowNotice(true);
      }}
    >
      <label htmlFor="email" className="font-medium">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        required
        className={fieldClass}
      />

      <label htmlFor="password" className="mt-5 block font-medium">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        className={fieldClass}
      />

      <button
        type="submit"
        className="mt-8 h-12 w-full rounded-lg bg-navy font-semibold text-white transition-colors hover:bg-navy-soft focus-visible:outline-navy active:bg-navy-soft"
      >
        Log in
      </button>

      {/* role="status" makes screen readers read the message out when it appears. */}
      <div role="status" className="mt-4">
        {showNotice && (
          <p className="text-muted">
            Logging in isn&apos;t connected yet.{" "}
            <Link
              href="/events"
              className="inline-flex min-h-11 items-center font-medium text-navy underline underline-offset-4 focus-visible:outline-navy"
            >
              Open the Events page
            </Link>
          </p>
        )}
      </div>
    </form>
  );
}
