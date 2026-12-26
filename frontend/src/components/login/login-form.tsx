"use client";

import { useScene } from "@/components/scene/login-scene";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { logIn } from "@/lib/login-actions";
import { TextLink } from "./text-link";
import { useLoginForm } from "./use-login-form";

export function LoginForm() {
  const { leave } = useScene();
  const { errors, problem, isBusy, fieldEvents, formProps } = useLoginForm(logIn, async () => {
    await leave();
    // A full page load, so nothing from before the login is kept in the browser's memory.
    window.location.replace("/events");
  });

  return (
    <form {...formProps} className="mt-8">
      <div className="space-y-5">
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          required
          error={errors.email}
          {...fieldEvents}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          enterKeyHint="go"
          required
          error={errors.password}
          {...fieldEvents}
        />
      </div>

      {/* role="alert" makes screen readers read the message out when it appears. */}
      <div role="alert" className="mt-5 empty:hidden">
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>

      <Button type="submit" busyLabel={isBusy ? "Logging in" : undefined} className="mt-8 w-full">
        Log in
      </Button>
      <p className="mt-3 text-center">
        <TextLink href="/forgot-password">Forgot password?</TextLink>
      </p>
    </form>
  );
}
