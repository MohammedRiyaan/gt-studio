"use client";

import {
  Check,
  Clapperboard,
  Clock,
  Eye,
  Plus,
  RotateCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { EventSky } from "@/components/events/event-sky";
import { EventStatus } from "@/components/events/event-status";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { ChoiceField, PasswordField, SelectField, TextField } from "@/components/ui/field";
import { useMessage } from "@/components/ui/messages";
import { Notice } from "@/components/ui/notice";
import { EmptyState, ErrorState } from "@/components/ui/page-states";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { ProgressBar } from "@/components/ui/progress-bar";
import { StatusLabel } from "@/components/ui/status-label";

const colors = [
  ["Navy", "bg-navy"],
  ["Navy soft", "bg-navy-soft"],
  ["Gold", "bg-gold"],
  ["Canvas", "bg-canvas"],
  ["Surface", "bg-surface"],
  ["Line", "bg-line"],
  ["Main", "bg-main"],
  ["Info", "bg-info"],
  ["Success", "bg-success"],
  ["Warning", "bg-warning"],
  ["Danger", "bg-danger"],
];

const stages = ["new", "started", "ready", "approved"] as const;

const videoTypes = [
  { value: "reel", label: "Reel", description: "Tall, from 1 to 10 clips." },
  { value: "youtube", label: "YouTube video", description: "Wide, from many photos and clips." },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 border-t border-line pt-8">
      <h2 className="mb-5 heading">{title}</h2>
      {children}
    </section>
  );
}

export function PartsDemo() {
  const showMessage = useMessage();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [percent, setPercent] = useState(40);

  function save() {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      showMessage("Event saved");
    }, 1500);
  }

  return (
    <>
      <Section title="Colours">
        <ThemeSwitch
          className="mb-5 -ml-3 flex min-h-11 items-center gap-2.5 rounded-control px-3 font-medium hover:bg-hover"
          iconClassName="size-5"
        />
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-5">
          {colors.map(([name, className]) => (
            <li key={name} className="text-sm">
              <div className={`mb-2 h-14 rounded-control border border-line ${className}`} />
              {name}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="The sky of an event">
        {stages.map((stage) => (
          <EventSky
            key={stage}
            stage={stage}
            videos={[
              { type: "reel", stage: stage === "new" ? "started" : stage },
              { type: "youtube", stage: "started" },
            ]}
            className="p-4"
          >
            <p className="mb-2 font-serif text-2xl">Science Fair</p>
            <EventStatus stage={stage} />
          </EventSky>
        ))}
      </Section>

      <Section title="Text">
        <p className="title">Annual Day 2026</p>
        <p className="mt-5 heading">Choose the video type</p>
        <p className="mt-5 max-w-prose">
          Body text. A reel uses up to 10 clips and stays about as long as they are together. A
          YouTube video uses many photos and clips from the same event.
        </p>
        <p className="mt-3 text-muted">Secondary text, for dates and details.</p>
        <p className="mt-3 text-sm text-muted">Small text, for hints.</p>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button icon={<Plus aria-hidden="true" />}>New event</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="quiet">Show details</Button>
          <Button variant="danger" icon={<Trash2 aria-hidden="true" />}>
            Delete event
          </Button>
        </div>
        <p className="mt-6 mb-3 text-muted">Not available, and working</p>
        <div className="flex flex-wrap gap-3">
          <Button disabled>New event</Button>
          <Button variant="secondary" disabled>
            Cancel
          </Button>
          <Button busyLabel="Uploading">Upload</Button>
          <Button busyLabel={isSaving ? "Saving" : undefined} onClick={save}>
            Save event (try it)
          </Button>
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          <TextField label="Event name" hint="For example, Annual Day 2026" />
          <TextField label="Event date" type="date" defaultValue="2026-12-18" />
          <TextField label="Event name" error="Enter a name for the event." />
          <TextField label="Event name" defaultValue="Sports Day" disabled />
          <PasswordField label="Password" autoComplete="off" hint="At least 10 characters." />
          <PasswordField label="Password" autoComplete="off" error="Enter your password." />
          <SelectField label="Video type" hint="A reel uses only clips." defaultValue="reel">
            <option value="reel">Reel</option>
            <option value="youtube">YouTube video</option>
          </SelectField>
          <SelectField label="Video type" defaultValue="" error="Choose a video type.">
            <option value="" disabled>
              Choose one
            </option>
            <option value="reel">Reel</option>
            <option value="youtube">YouTube video</option>
          </SelectField>
        </div>
      </Section>

      <Section title="Choices">
        <div className="max-w-xl space-y-6">
          <ChoiceField
            label="Video type"
            name="demo-type"
            options={videoTypes}
            hint="Tap anywhere in a box."
          />
          <ChoiceField
            label="Video type"
            name="demo-type-error"
            options={videoTypes}
            error="Choose Reel or YouTube video."
          />
        </div>
      </Section>

      <Section title="Notices">
        <div className="max-w-md space-y-3">
          <Notice tone="info">Your login has expired. Log in again to continue.</Notice>
          <Notice tone="success">Your new password is saved.</Notice>
          <Notice tone="warning">The storage is nearly full: 8.2 GB of 10 GB.</Notice>
          <Notice tone="error">The email or password is wrong. Check both and try again.</Notice>
        </div>
      </Section>

      <Section title="Status labels">
        <div className="flex flex-wrap gap-3">
          <StatusLabel tone="neutral" icon={Clock}>
            Queued
          </StatusLabel>
          <StatusLabel tone="info" icon={Clapperboard}>
            Rendering
          </StatusLabel>
          <StatusLabel tone="warning" icon={Eye}>
            Ready to check
          </StatusLabel>
          <StatusLabel tone="success" icon={Check}>
            Approved
          </StatusLabel>
          <StatusLabel tone="danger" icon={TriangleAlert}>
            Failed
          </StatusLabel>
        </div>
      </Section>

      <Section title="Card">
        <Card className="max-w-md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3 className="heading">Science Fair</h3>
            <StatusLabel tone="info" icon={Clapperboard}>
              Rendering
            </StatusLabel>
          </div>
          <p className="mt-1 mb-5 text-muted">4 December 2026</p>
          <ProgressBar label="Making the YouTube video" value={62} />
        </Card>
      </Section>

      <Section title="Progress">
        <div className="max-w-md space-y-7">
          <ProgressBar label="Uploading photos" value={percent} note="Stay on this page" />
          <Button variant="secondary" onClick={() => setPercent((p) => (p >= 100 ? 0 : p + 20))}>
            Add 20%
          </Button>
          <ProgressBar label="Finished" value={100} />
          <ProgressBar label="Preparing the video" note="This can take a minute" />
        </div>
      </Section>

      <Section title="Dialog and short messages">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setIsOpen(true)}>
            Open the dialog
          </Button>
          <Button variant="secondary" onClick={() => showMessage("Video approved")}>
            Show good news
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              showMessage("2 photos didn't upload. Check your connection and try again.", "error")
            }
          >
            Show a problem
          </Button>
        </div>
        <Dialog
          open={isOpen}
          onClose={() => setIsOpen(false)}
          title="Delete Science Fair?"
          actions={
            <>
              <Button variant="secondary" data-autofocus onClick={() => setIsOpen(false)}>
                Keep event
              </Button>
              <Button variant="danger" onClick={() => setIsOpen(false)}>
                Delete event
              </Button>
            </>
          }
        >
          Its 86 photos, 9 clips and 1 finished video will be deleted. This can&apos;t be undone.
        </Dialog>
      </Section>

      <Section title="Loading">
        <LoadingArea label="Loading events">
          <Card className="max-w-md">
            <Placeholder className="h-6 w-2/3" />
            <Placeholder className="mt-3 h-4 w-1/3" />
            <Placeholder className="mt-6 h-3 w-full" />
          </Card>
        </LoadingArea>
      </Section>

      <Section title="Nothing here yet">
        <EmptyState
          title="No events yet"
          action={<Button icon={<Plus aria-hidden="true" />}>New event</Button>}
        >
          Create an event, then add its photos and clips.
        </EmptyState>
      </Section>

      <Section title="Something went wrong">
        <ErrorState
          title="Events didn't load"
          action={
            <Button variant="secondary" icon={<RotateCw aria-hidden="true" />}>
              Try again
            </Button>
          }
        >
          Your internet connection dropped. Nothing was lost.
        </ErrorState>
      </Section>
    </>
  );
}
