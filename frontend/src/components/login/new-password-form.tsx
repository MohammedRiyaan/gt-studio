"use client";

import { useScene } from "@/components/scene/login-scene";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { saveNewPassword } from "@/lib/login-actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-rule";
import { TextLink } from "./text-link";
import { useLoginForm } from "./use-login-form";

export function NewPasswordForm({ email }: { email: string }) {
  const { leave } = useScene();
  // The link in the email has already logged this person in, so the website can open right away.
  const { errors, problem, isBusy, fieldEvents, formProps } = useLoginForm(
    saveNewPassword,
    async () => {
      await leave();
      window.location.replace("/events");
    },
  );

  return (
    <form {...formProps} className="mt-8">
      {/* Not visible. It tells password managers which login the new password belongs to. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div className="space-y-5">
        <PasswordField
          label="New password"
          name="new-password"
          autoComplete="new-password"
          enterKeyHint="next"
          required
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          error={errors["new-password"]}
          {...fieldEvents}
        />
        <PasswordField
          label="Confirm password"
          name="confirm-password"
          autoComplete="new-password"
          enterKeyHint="done"
          required
          error={errors["confirm-password"]}
          {...fieldEvents}
        />
      </div>
      <div role="alert" className="mt-5 empty:hidden">
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>
      <Button type="submit" busyLabel={isBusy ? "Saving" : undefined} className="mt-8 w-full">
        Save password
      </Button>
      <p className="mt-3 text-center">
        <TextLink href="/forgot-password">Ask for a new link</TextLink>
      </p>
    </form>
  );
}
