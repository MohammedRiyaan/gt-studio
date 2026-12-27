# Storage (Backblaze B2)

Photos, clips and finished videos are in a private bucket on Backblaze B2. The browser sends files straight to it with
a link that the website's server makes. Such a link works for one file, for a short time.

| Link | Works for | Who can get one |
|---|---|---|
| Uploading a file | 10 minutes | The admin |
| Looking at a photo, clip or finished video | 30 to 60 minutes | The admin, and the demo account for demo events |
| Downloading an approved video | 15 minutes | The admin |

Until it stops working, a copied link works for everybody who has it. So never pass one on; share the downloaded file.

A clip is sent in parts of 5 MB, each with its own link. When all parts have arrived, the server asks Backblaze to make
one file of them. Parts of a cancelled upload are deleted right away, and forgotten ones after a day.

| Folder in the bucket | What is in it | How long it stays |
|---|---|---|
| `uploads/` | Photos and clips from the phone, with their small pictures, and previews of videos | 30 days (Backblaze can take a day longer) |
| `videos/` | Final videos from the render laptop, each with its small picture | Until a newer version is approved, or the video or its event is deleted |

**After 30 days**, Backblaze deletes everything in `uploads/` by itself. The website looks at the age of each file: from
then on it says how many were deleted, and no longer counts or uses them. Final videos stay.

**Deleting an event or one of its videos** on the website deletes its files in both folders at once, for good. A file that
was deleted in the usual way would only be hidden, and still take up space.

## What is free

Checked on 25 December 2026 on [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing).

- **Storage:** the first 10 GB.
- **Downloads:** each month up to 3 times the average amount that was stored. There is also a **daily limit**, about
  1 GB without a payment method (measured on 26 December 2026; the page **Caps & Alerts** on Backblaze shows the exact
  number). When it is reached, no photo or video can be shown, rendered or downloaded, and uploads can't be finished,
  until 5:30 in the morning (midnight GMT). Every render downloads all photos and clips of its video.
  The page "Start render" says how much that is, and whether today's limit is enough. "Retry" and "Make final video" ask
  first if it probably isn't. The page "Events" shows about how much is used today, beside the storage: today's renders,
  and what the admin watched and downloaded (the browser reports how much of a video it loaded). It is an estimate. Not
  in it: small pictures, what the demo account watches, and the renders of deleted videos
  (`frontend/src/lib/download-check.ts`).
- **Requests:** uploading, reading, listing and deleting are free.

The Events page shows the admin how much is used, and gives a warning from 8 GB on. "Free up space" there opens a page
that shows the photos and clips of approved videos, and deletes the ones you choose before the 30 days are over. Each
event's page shows what its videos take up. The numbers for both are in `frontend/src/lib/storage-space.ts`.

## First-time setup

### 1. Account and bucket

1. Sign up on [backblaze.com](https://www.backblaze.com/sign-up/cloud-storage) for **B2 Cloud Storage**. Choose the
   region **EU Central** if it is offered: it is the closest to India. The region can't be changed later.
2. Open **Buckets > Create a Bucket**. Choose a name that nobody else has, for example `gths-video-test-` and some
   digits. Files in the bucket are **Private**, encryption is **Enabled**, and Object Lock is **Disabled**.
3. The bucket's box shows its **Endpoint**, such as `s3.eu-central-003.backblazeb2.com`. In `frontend/.env.local`,
   fill in:
   - `S3_ENDPOINT`: the endpoint
   - `S3_REGION`: its middle part, here `eu-central-003`
   - `S3_BUCKET`: the bucket's name

### 2. The bucket's rules, with a temporary key

Backblaze doesn't let a key for one bucket change the rules of that bucket. So this step needs a second key for a moment.

1. Open **Application Keys > Add a New Application Key**. Name it `setup`, allow access to **All** buckets, and choose
   **Read and Write**. Keep the page open, because the key is shown only once.
2. Inside `frontend/`, run this and paste the two values when it asks. They are not saved.

   ```powershell
   npm run setup:storage
   ```

3. Delete the key `setup` on the same Backblaze page.

This allows uploads only from this laptop and from the addresses of its Wi-Fi, and sets the 30-day rule. The tiny files of `check:storage` (in
`uploads/check/`) are deleted after only 1 day: that shows that such a rule really works.

In **another Wi-Fi** (or with a new router), uploading from the phone says "The storage doesn't accept files from ... yet".
Then repeat this step there. `localhost` always works.

### 3. The website's own key

1. Add another key. Name it `website-test`, allow access **only to the new bucket**, and choose **Read and Write**.
2. In `frontend/.env.local`, `S3_ACCESS_KEY_ID` is the **keyID** and `S3_SECRET_ACCESS_KEY` is the **applicationKey**.
3. Inside `frontend/`, check everything. Each line must start with OK.

   ```powershell
   npm run check:storage
   ```

4. Restart the website, because it reads `.env.local` only when it starts.

The render laptop gets a key of its own: see [render-worker.md](render-worker.md).

## The live bucket

The live website has a bucket of its own, which accepts files from its address only. The bucket above is for trying things
out on the laptop.

1. **Bucket:** make a second one, as in step 1 above, for example `gths-video-live-` and some digits. The free 10 GB are for
   both together.
2. **The website's key:** name it `website-live`, only for the live bucket, **Read and Write**. Both values belong in Vercel
   ([live-site.md](live-site.md)).
3. **The render laptop's key:** name it `worker-live`, only for the live bucket, **Read and Write**. Both values, and the
   bucket's name, belong in `backend/.env`.
4. **The rules**, when you know the live address: make the temporary key `setup` again (step 2 above). Inside `frontend/`,
   run this with the live bucket's name and the live address. Delete the key afterwards.

   ```powershell
   $env:S3_BUCKET="the-live-bucket"; npm run setup:storage -- https://the-live-address.vercel.app
   ```

Never paste a key into a chat, an email or a file that Git saves.
