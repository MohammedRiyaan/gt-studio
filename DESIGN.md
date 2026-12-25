---
name: School Video Maker
description: The working tool of a school with a crest. Navy frame, white workspace, one gold line.
colors:
  navy: "#031835"
  navy-soft: "#12294b"
  gold: "#dbab59"
  canvas: "#f3f6fa"
  surface: "#ffffff"
  line: "#d3dbe6"
  field: "#75849a"
  muted: "#4b5b73"
  on-navy: "#c5cfde"
  info: "#1f4e96"
  info-soft: "#e6eefa"
  success: "#1b6b3f"
  success-soft: "#e3f3e9"
  warning: "#7a4a00"
  warning-soft: "#fbefd5"
  danger: "#b3261e"
  danger-soft: "#fce9e7"
typography:
  title:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  heading:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.3125rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
  small:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.45
rounded:
  control: "10px"
  card: "16px"
  full: "9999px"
spacing:
  tight: "8px"
  snug: "12px"
  base: "16px"
  group: "24px"
  section: "40px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.navy-soft}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.navy}"
    rounded: "{rounded.control}"
    height: "48px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    height: "48px"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.navy}"
    rounded: "{rounded.control}"
    height: "48px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "24px"
---

# Design System: School Video Maker

The working values live in `frontend/src/app/globals.css` and the parts in `frontend/src/components/ui/`.
See every part in every state at `/dev/ui` while the site runs on this laptop.

## Overview

**Creative North Star: "The Threshold"**

The school is named after a golden threshold, and the crest's shield has a pointed top edge. That edge is this app's
one signature shape: a white doorway rising out of navy, drawn with a single gold line. Everything around it is quiet,
because the app is a tool and the school's photos and videos are the colourful part.

**Key characteristics:**

- Navy frame (header, menu), light workspace, white cards.
- Gold is a line or a mark, never a wash.
- Serif titles that suit the crest's lettering; plain sans for everything you read or press.
- Flat. Only things that float above the page have a shadow.

## Colors

All colours come from the crest, plus four status colours that always appear with an icon and words.

- **Navy** (#031835): the frame, main buttons and text.
- **Navy soft** (#12294b): hover, and the current page in the menu.
- **Gold** (#dbab59): the doorway line, the current page's icon, focus rings on navy.
- **Canvas** (#f3f6fa), **Line** (#d3dbe6), **Field** (#75849a), **Muted** (#4b5b73): page, dividers, field borders,
  secondary text.
- **Info, Success, Warning, Danger**: dark text on its own soft tint.

**The Gold Rule.** Gold is never text on white: its contrast there is about 2:1. On navy it is about 8:1.

**The Words Rule.** Colour never carries a meaning alone. Every status has an icon and a word.

## Typography

Source Serif 4 for page titles and headings. Inter for body text, labels, buttons and numbers.

- **Title** (600, 1.875rem): one per page.
- **Heading** (600, 1.3125rem): cards, dialogs, empty and error states.
- **Body and labels** (1rem): never smaller in a form, because iPhones zoom in on smaller fields.
- **Small** (0.875rem): hints, menu labels, status labels. Nothing goes below this.

Text lines stay under about 65 characters. Numbers that change (progress) use equal-width digits.

## Layout

- Phone first. The menu is at the bottom on phones and becomes a navy side column from 768 px.
- Page edges: 16 px on phones, 40 px from 768 px. Content is left-aligned.
- 8 px between related things, 24 px between groups, 40 px between sections.
- On phones, main buttons fill the width and dialogs sit near the bottom, within reach of a thumb.

## Elevation & Depth

Flat. Cards have a thin line and no shadow. Dialogs and short messages float above the page, so they have one soft
shadow (`--shadow-overlay`) and no line.

## Shapes

10 px corners on buttons and fields, 16 px on cards and dialogs, fully round for status labels and progress bars.
In the app, the doorway curve is used on the login pages and inside the video-frame picture for empty states, and
nowhere else. In the videos it is the main shape (see Videos).

## Components

- **Button:** main, secondary, quiet and danger. One main button per screen. While working it keeps its place, shows a
  spinner and says what it is doing.
- **Text field and Select:** the label is always visible above. The hint sits below, and an error replaces it. The
  select opens the phone's own list. A password field has a button to show what is typed.
- **Choice field:** two or three choices, all visible, each in a box that can be tapped anywhere. Nothing is chosen
  beforehand when the choice matters.
- **Card:** groups one thing. Never a card inside a card.
- **Status label:** icon and word on a soft tint.
- **Progress bar:** always with a label and a number. When the amount isn't known, a short piece travels along the bar.
- **Keyboard focus:** a 3 px ring, navy on light areas and gold on navy.
- **Dialog:** only for decisions that can't be undone, or that need full attention. The safe choice is selected first.
- **Short message:** confirms something that worked and leaves after 6 seconds. Problems stay until closed.
- **Notice:** a message that stays on the page, on the soft tint of its status. In a form it sits right above the button.
- **Storage:** a card with a progress bar below the events, only for the admin. When the storage is nearly full, an amber
  notice also stands at the top of the page, with what to do. The button "Free up space" is in the card,
  or in the notice when there is one, never in both.
- **Free up space:** the approved videos as checkboxes, each with its files, small pictures and sizes. The red button says how
  much it frees, and asks once more. Videos whose files are still needed stand below, with the reason.
- **Sizes in the event's list:** on the right of each video, MB above and the share of the 10 GB below. Only for the admin.
- **Uploads:** one button for photos and clips. One bar for all files together (it counts bytes, because clips are much
  larger), then a row with a small picture and its own bar for each file that is being sent right now, then "Cancel
  upload", which asks first. Files that didn't work are listed below by reason, with "Try again" if that can help.
- **Media grid:** square small pictures, 3 in a row on phones. They are cut to a square only here, never in a video.
  A clip has a play sign and its length in the corner. A reel's one clip is shown upright and larger. Above the grid,
  buttons with counts choose what is shown: all, photos, clips or removed.
- **Selecting several:** "Select" puts a circle on each picture. A navy bar stays at the bottom, above the phone's menu,
  with the number, "Select all" and "Remove" or "Restore". Removing doesn't ask first, because it can be undone.
- **Large view:** one photo or clip on a navy screen, never cut. Swipe, arrow keys or the two round buttons go on. The
  small picture is there at once, and the full photo follows. A removed one turns pale, says "Removed" and can be restored.
- **Render card:** above the photos and clips, so it is found without scrolling past 200 pictures. It shows the newest
  render as a status label with its quality and time. "Start render" opens a form page, and is hidden while a render waits
  or runs. The status changes by itself. After a failure it shows the reason, with "Retry" as the main button and "Change
  quality or music" beside it. The amber label "Render laptop offline" appears only while that is so, with when it was
  last seen and what happens to the video. The page's main button is "Start render" once there are files, and "Choose
  photos and clips" before that.
- **Finished video:** takes the place of the render card once a video is done: the player, "Ready to check" or "Approved",
  one main button, and what was used. The main button is the next step: "Make final video" for a preview, "Approve video"
  for a final one, "Download video" after that. "Start new render" is always beside it. Approving asks first, because the
  video can leave the app after it, and because older final versions are then deleted. A reel has its text beside it from 1024 px, and below it on smaller screens. While a
  new render waits, runs or has failed, the render card is back on top and the last video stays below as "Earlier video".
- **What was used:** the numbers in one sentence, and two lists that open: the files that were not used, each with its small
  picture and the reason, and the used ones. A reel has only one file, so its reason is shown right away.
- **Loading placeholder:** the shape of what is coming. It fades gently and never slides.
- **Empty state:** says what will be here and how to begin.
- **Error state:** says what happened, then offers the way forward.

**Movement:** 150-250 ms, and only to show that something changed. One exception: the gold line on the login page draws
itself once. With "reduce motion" on, nothing moves; things only fade.

## Videos

Both video types share one idea: **the threshold opens.** The event waits behind a navy wall, seen through a doorway with
a gold edge. The doorway rises and the viewer is inside. At the end a navy doorway rises over the last picture.

- **Colours and fonts:** the same as the app. Navy ground, white serif title, gold date in Inter, gold line on the doorway.
  Gold text is fine here because it always sits on navy.
- **Logo:** never cropped, recoloured or stretched. It is on screen in the very first frame, together with the doorway.
- **Order:** logo, title and date, the event, ending with the school's name. The music credit is small on the ending.
- **Movement:** the doorway eases in and out in 0.7 s. Words sharpen from a blur, one after another. Once text has landed
  it stays still. Nothing bounces or flashes.
- **Sound:** the music is full during the title and the ending, and low while a clip with its own sound plays.
- **Media is never stretched.** A clip or photo with another shape is shown whole, on a blurred copy of itself under
  65% navy, so white text on it stays readable.

**Reel (1080x1920).** Everything is centred. Text stays between 192-888 px across and 288-1248 px down, because phone apps
cover the rest with their buttons. A sideways clip keeps the title in the free space above it.

**YouTube video (1920x1080).** The logo is on the left with the title and date beside it, left-aligned. The doorway runs
along the bottom and rises in the same way. Text keeps 140 px from the sides and 80 px from the top and bottom.

- **Four scene layouts:** _full_ (one picture with nearly the frame's shape fills it), _framed_ (one picture of another
  shape, 60 px from the top and bottom), _row_ (two or three pictures side by side, at least one of them upright) and
  _stack_ (one large photo with two small ones beside it). Pictures in one scene are 24 px apart.
- **Changes between scenes:** a 0.5 s fade. Every sixth scene arrives through the doorway instead, so it stays special.
- **Photos** come 3% closer while they are shown. Photos in the same scene arrive 0.25 s after one another. A row with a
  clip in it stands still, because the clip already moves.

## Do's and Don'ts

### Do:

- **Do** start buttons with a verb that says what happens: "Delete event", not "OK".
- **Do** keep every touch target at least 44x44 px.
- **Do** write errors as what happened plus what to do.
- **Do** check new colours with `npm run check:colors`.

### Don't:

- **Don't** use gold text on white.
- **Don't** put anything behind hover only.
- **Don't** add the doorway curve to cards, buttons or page backgrounds.
- **Don't** write labels in all capitals, or add small labels above headings.
- **Don't** apologise in errors or blame the person.
