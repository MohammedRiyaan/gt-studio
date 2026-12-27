---
name: GT Studio
description: The video studio of a school with a crest. Drawn skies that get lighter as the work goes on, over one gold horizon.
# Two values: light mode / dark mode. The working values are in frontend/src/app/globals.css.
colors:
  navy: "#031835"
  navy-soft: "#12294b"
  gold: "#dbab59"
  on-navy: "#c5cfde"
  canvas: "#f1f7fd / #031835"
  surface: "#ffffff / #0b2447"
  ink: "#031835 / #ffffff"
  muted: "#40536f / #b9c6d9"
  line: "#c9d9eb / #21406c"
  field: "#64799a / #7f96b8"
  main: "#031835 / #dbab59"
  on-main: "#ffffff / #031835"
  mark: "#1f5fb8 / #dbab59"
  info: "#1a4a92 / #bcd6ff"
  success: "#17613a / #a5e6bf"
  warning: "#734a08 / #f3c983"
  danger: "#a8211a / #ffb8b0"
typography:
  title:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "2.5rem to 4rem, with the screen"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  heading:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 500
    lineHeight: 1.25
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.5
  small:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.45
rounded:
  control: "3px"
  button: "12px"
  card: "4px"
---

# Design System: GT Studio

The working values live in `frontend/src/app/globals.css`, the drawn skies in `frontend/src/app/first-light.css` and
`frontend/src/components/scene/`, and the parts in `frontend/src/components/ui/`.
See every part in every state at `/dev/ui` while the site runs on this laptop.

## Overview

**Creative North Star: "First Light"**

The school is named after a golden threshold, and the crest shows a rising sun. So every page has a horizon, a thin
gold line, and light comes up over it as the work goes on. A new event is night. When all its videos are approved, it
is morning. The admin sees how far everything is before reading a word.

**Key characteristics:**

- One shape comes back everywhere: the horizon. It is under the sky, under every event, under every text field, and it
  is the progress bar of an upload.
- The students are drawn silhouettes made of code. They are nobody in particular, and no picture file is needed.
- No picture slots that can stay empty. A new event looks finished without a photo.
- Big, light serif titles that suit the crest's lettering; plain sans for everything you read or press.
- Few boxes. Space and thin lines separate things.

## Light and dark mode

Dark is the night before First Light, light is the morning after it. Both have the same shapes and the same words.

- The website follows the phone or laptop. The switch is in the menu, and at the top right of the login page.
- A choice is remembered in that browser. Choosing what the device already uses means "follow the device" again.
- Every colour is a name with two values, `light-dark(light, dark)`. Use the names, never a fixed colour.
- Fixed navy in both modes: the large view of a photo, and the bar while choosing several.

## Colors

All colours come from the crest and the sky, plus four status colours that always appear with an icon and words.

- **Main**: the one main button of a page. Navy in light mode, gold in dark mode.
- **Ink** and **Muted**: words, and quieter words.
- **Mark**: the open page in the menu, and the focus ring. Blue in light mode, gold in dark mode.
- **Gold** (#dbab59): the horizon, approved frames, the light around an approved video.
- **Info, Success, Warning, Danger**: words on their own soft ground.

**The Gold Rule.** In light mode, gold is never text: its contrast there is about 2:1. Dates use a darker gold.

**The Words Rule.** Colour never carries a meaning alone. Every status has an icon and a word.

**The Sky Rule.** Words on a drawn sky stand on a shade that keeps them readable at every moment of the animation.

## Typography

Source Serif 4 for page titles, event names and headings. Inter for body text, labels and buttons.

- **Title** (400, 2.5-4rem): one per page.
- **Heading** (500, 1.5rem): parts of a page, dialogs, empty and error states.
- **Body and labels** (1rem): never smaller in a form, because iPhones zoom in on smaller fields.
- **Small** (0.875rem): hints, menu labels, status labels. Nothing goes below this.
- **Large numbers** (serif): the counters on the login page, the day of an event, the percentage of an upload.

Text lines stay under about 65 characters. Numbers that change use equal-width digits.

**The Last Line Rule.** No word stands alone on the last line of a text if the browser can avoid it (`text-wrap: pretty`,
and `balance` for headings). Sizes and counts never break between the number and its unit.

## Layout

- Phone first. The menu is at the bottom on phones and at the top right from 768 px.
- Page edges come from `edges`: 16 px on phones, 28 to 72 px above that. On very wide screens they grow, so that
  the content stays together under the header.
- Skies go from edge to edge. Everything else keeps to the page edges and is left-aligned.
- 8 px between related things, 24 px between groups, about 56 px between the parts of a page.
- On phones, main buttons fill the width and dialogs sit near the bottom, within reach of a thumb.

## Elevation & Shapes

Flat. Dialogs and short messages float above the page, so they have one soft shadow (`--shadow-overlay`). Corners are
nearly square (3-4 px), like picture frames. Only what is pressed is round (12 px, `--radius-button`): buttons, choices
and checkboxes with a box around them. So a button is never mistaken for a picture or a label.

**Frames** stand for videos: a tall one is a reel, a wide one is a YouTube video. Empty means not approved yet, filled
with light means approved. In a sky, the newest stands on the right. There are at most five, and never more than fit beside
the words. A number says how many are left ("+13").

## The drawn scenes

- **Login:** the crest rises like the sun, students run in, fly kites and lift a cup. Two counters turn like number
  wheels up to how many reels and YouTube videos were made. A counter at zero isn't shown. After logging in, the view
  flies into the light. On a laptop, and on a phone held sideways, the form stands beside the picture. Otherwise it stands
  below, where the sky ends in the colour of the page.
- **Events:** a band of sky for each event, with four steps: New, In progress, Ready to check, Approved. The light comes
  up once, on the first visit.
- **Uploads:** students let the photos fly like kites. Each picture climbs as far as it has been sent, at most three at
  the same time. The sun rises with the whole upload. When everything has arrived the students cheer, and the sky folds
  away. No cheering if a file failed or the upload was cancelled.
- **Waiting and rendering:** an empty frame on the horizon. While the laptop works, a light passes through it.
- **Approving:** a light runs around the video, students run in and celebrate, and kites go up beside it. This happens
  once, at that moment. Afterwards the golden edge and the students stay, standing still.

A scene moves only for a few seconds, or while something is really happening. It stops when nobody can see it, and with
"reduce motion" it shows its last picture right away.

## Components

- **Button:** main, secondary, quiet and danger. One main button per screen. While working it keeps its place, shows a
  spinner and says what it is doing. It gets a little smaller at the moment of pressing. Under the mouse, a main button
  gets a soft shadow. A link that looks like a button shows a spinner when its page takes long. At the left of a page, the
  icon of a quiet button lines up with the text, and its ground begins at the edge of a phone's screen, never outside.
- **Text field and Select:** a quiet ground with a line below, which turns gold from the middle when you type. The label is always visible above. The hint sits below, and an error replaces it. The
  select opens the phone's own list. A password field has a button to show what is typed.
- **Choice field:** two or three choices, all visible, each in a box that can be tapped anywhere. Nothing is chosen
  beforehand when the choice matters.
- **Card:** only on the page "Free up space" and for errors. Never a card inside a card.
- **Status label:** icon and word on a soft tint.
- **Progress bar:** always with a label and a number. When the amount isn't known, a short piece travels along the bar.
- **Keyboard focus:** a 3 px ring, blue in light mode and gold in dark mode.
- **Dialog:** only for decisions that can't be undone, or that need full attention. The safe choice is selected first.
- **Short message:** confirms something that worked and leaves after 6 seconds. Problems stay until closed.
- **Notice:** a message that stays on the page, on the soft tint of its status. In a form it sits right above the button.
  It begins with what matters most ("This render will probably fail today."), then the reason, then what to do.
- **Storage:** a thin progress bar below the events, only for the admin. When the storage is nearly full, an amber
  notice also stands at the top of the page, with what to do. The button "Free up space" is below the bar,
  or in the notice when there is one, never in both. Beside it, "Downloads today" has the same bar. Above the daily limit it
  says how much was used and how much is free, never "1.9 GB of 1 GB". The amount never waits for the storage's answer.
- **Free up space:** the approved videos as checkboxes, each with its files, small pictures and sizes. The red button says how
  much it frees, and asks once more. Videos whose files are still needed stand below, with the reason.
- **Videos in the event's list:** a small picture in a frame, the title, the type and the status in one word. Then the length,
  resolution and size of the approved video, or of the newest one. Before the first render, a reel shows those of its
  uploaded clip ("Clip length", "Clip size") or of its clips together ("Total length", "Total size"), and a YouTube video always shows how many photos and clips it uses. The storage (with photos and clips) is only for the admin.
  From 1024 px wide these are columns; on a phone they are one line. What isn't known yet is left out: no dashes, and no share
  of the storage under 0.1%. Without any picture, the frame has a play sign.
- **Music:** a list with one or two words about each track, and below it the browser's own player with 25 seconds of it.
  After the approval, the credit line for posts stands below the buttons.
- **Edit clip:** the player, and below it a strip with two gold handles; what is cut off is dark. The handles also work
  with the arrow keys (0.1 seconds) and Page Up or Down (1 second). "Start here" and "End here" take the time from the
  player. At least 3 seconds stay. The uploaded file never changes.
- **Uploads:** one button for photos and clips; on a computer, files can also be dropped there. While uploading: one large
  percentage and one bar for all files together (it counts bytes, because clips are much larger), how many are done, and
  "Cancel upload", which asks first. The pictures themselves are the kites in the sky. Files that didn't work are listed below by reason, with "Try again" if that can help.
- **Media grid:** square small pictures, 3 in a row on phones. They are cut to a square only here, never in a video.
  One that can't load shows a symbol instead of a blank tile.
  A clip has a play sign and its length in the corner; scissors and the shorter length if it is cut, and a crossed-out speaker without its sound. A reel's clips are shown upright, in the order they play, with their length together above them. Above the grid,
  buttons with counts choose what is shown: all, photos, clips or removed.
- **Selecting several:** "Select" puts a circle on each picture. A navy bar stays at the bottom, above the phone's menu,
  with the number, "Select all" and "Remove" or "Restore". Removing doesn't ask first, because it can be undone.
- **Large view:** one photo or clip on a navy screen, never cut. Swipe, arrow keys or the two round buttons go on. The
  small picture is there at once, and the full photo follows. A removed one turns pale, says "Removed" and can be restored.
  If it can't load, it says why: the daily limit, no connection, or a clip that this browser can't play.
- **Render:** above the photos and clips, so it is found without scrolling past 200 pictures. It shows the newest
  render as a status label with its quality and time. "Start render" opens a form page, and is hidden while a render waits
  or runs. The status changes by itself. While it waits or runs, one sentence says how long it usually takes
  (`USUAL_TIME` in `frontend/src/lib/render-rules.ts`). After a failure it shows the reason, with "Retry" as the main button and "Change
  quality or music" beside it. "Retry" asks first if today's free downloads are probably not enough. The amber label "Render laptop offline" appears only while that is so, with when it was
  last seen and what happens to the video. The page's main button is "Start render" once there are files, and "Choose
  photos and clips" before that.
- **Finished video:** takes the place of the render part once a video is done: the player on its stage, "Ready to check" or "Approved",
  one main button, and what was used. The player shows the video's small picture until it plays, so it is never empty. The main button is the next step: "Make final video" for a preview, "Approve video"
  for a final one, "Download video" after that. "Start new render" is always beside it. Approving asks first, because the
  video can leave the app after it, and because older final versions are then deleted. A reel has its text beside it from 1024 px, and below it on smaller screens. While a
  new render waits, runs or has failed, the render part is back on top and the last video stays below as "Earlier video".
- **What was used:** the numbers in one sentence, and two lists that open: the files that were not used, each with its small
  picture and the reason, and the used ones. A reel with only one clip shows its reason right away.
- **Loading placeholder:** the shape of what is coming. It fades gently and never slides.
- **Empty state:** a tall and a wide empty frame on the horizon. It says what will be here and how to begin.
- **Error state:** says what happened, then offers the way forward. An address that doesn't exist has it too, below the crest,
  with "Go to Events".

**Movement:** 150-250 ms, and only to show that something changed. The drawn scenes above are the exceptions. With "reduce
motion" on, nothing moves; things only fade.

## Videos

The videos have their own look, from before First Light. Both video types share one idea: **the threshold opens.** The event waits behind a navy wall, seen through a doorway with
a gold edge. The doorway rises and the viewer is inside. At the end a navy doorway rises over the last picture.

- **Colours and fonts:** from the crest, like the app. Navy ground, white serif title, gold date in Inter, gold line on the doorway.
  Gold text is fine here because it always sits on navy.
- **Logo:** never cropped, recoloured or stretched. It is on screen in the very first frame, together with the doorway.
- **Order:** logo, title and date, the event, ending with the school's name. Below it stands "Thank you for watching". The music
  is not named in the video, so its credit line must go below the post.
- **Movement:** the doorway eases in and out in 0.7 s. Words sharpen from a blur, one after another. Once text has landed
  it stays still. Nothing bounces or flashes.
- **The ending of a YouTube video** lasts 6 s. While its words stand still, a light goes along the gold line of the doorway and
  comes to rest at the highest point at the very end, like the sun in the crest. The ending of a reel is too short for that (2.6 s).
- **Sound:** the music is full during the title and the ending, and low while a clip with its own sound plays.
- **Media is never stretched.** A clip or photo with another shape is shown whole, on a blurred copy of itself under
  65% navy, so white text on it stays readable.

**Reel (1080x1920).** Everything is centred. Text stays between 192-888 px across and 288-1248 px down, because phone apps
cover the rest with their buttons. A sideways clip keeps the title in the free space above it, if
all clips of the reel have that space. Every clip after the first rises over the one before it through the same doorway,
in 0.7 s.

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

- **Don't** use gold text in light mode, or fixed colours that work in only one mode.
- **Don't** put anything behind hover only.
- **Don't** add new scenes or decoration. The horizon, the frames and the students are enough.
- **Don't** use photos as covers for events. A new event has none, and they are deleted after 30 days.
- **Don't** write labels in all capitals, or add small labels above headings.
- **Don't** apologise in errors or blame the person.
