"use client";

import Link from "next/link";
import { type FocusEvent, type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";

type Errors = { email?: string; password?: string };

/** Returns what is wrong with a field, or undefined when it is fine. */
function checkField(input: HTMLInputElement) {
  if (input.name === "email") {
    if (!input.value) return "Enter your email address.";
    if (!input.validity.valid) return "Enter a full email address, like name@example.com.";
  }
  if (input.name === "password" && !input.value) return "Enter your password.";
}

// The design only, for now. Real logging in is connected on Day 10.
export function LoginForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [showNotice, setShowNotice] = useState(false);

  // After leaving a field: check it, but don't complain about one that is still empty.
  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const input = event.target;
    const error = input.value ? checkField(input) : undefined;
    setErrors((current) => ({ ...current, [input.name]: error }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inputs = [...event.currentTarget.querySelectorAll("input")];
    setErrors(Object.fromEntries(inputs.map((input) => [input.name, checkField(input)])));

    const firstWrong = inputs.find(checkField);
    setShowNotice(!firstWrong);
    firstWrong?.focus();
  }

  return (
    // "post" keeps the password out of the web address, even if JavaScript hasn't loaded yet.
    // "noValidate" turns off the browser's own pop-ups, because we show clearer messages.
    <form method="post" noValidate className="mt-8" onSubmit={handleSubmit}>
      <div className="space-y-5">
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          error={errors.email}
          onBlur={handleBlur}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password}
          onBlur={handleBlur}
        />
      </div>

      <Button type="submit" className="mt-8 w-full focus-visible:outline-navy">
        Log in
      </Button>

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
