# The live website

The website runs on Vercel, in the Mumbai region (`frontend/vercel.json`), next to the database. Every push to the branch
`main` on GitHub puts the new version online by itself, about a minute later.

## Put it online the first time

1. **Storage:** make the live bucket and its two keys, steps 1 to 3 of "The live bucket" in [storage.md](storage.md).
2. On [vercel.com](https://vercel.com), log in with GitHub and choose **Add New > Project**. Import the repo.
3. Set **Root Directory** to `frontend`. Vercel recognizes Next.js by itself.
4. Under **Environment Variables**, add the seven names from `frontend/.env.example` with their live values. Set
   `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` to the type **Secret**. Then press **Deploy**.
5. **Uploads:** let the live address send files to the bucket, step 4 of "The live bucket".
6. **Password email:** in Supabase, open **Authentication > URL Configuration**. The Site URL is the live address. The
   Redirect URLs need the live address with `/auth/confirm` at the end.
7. **Render laptop:** put the live bucket and the laptop's own key into `backend/.env`, then start the worker again.

The pages for other branches ("previews") can't upload, because the bucket accepts files from the live address only.

**From then on, make events only on the live site.** The website on the laptop (`npm run dev`) uses the same database but
the other bucket, so files uploaded there are missing on the live site.

## Install it as an app on a phone

Open the live site on the phone, then:

- **Android (Chrome):** the menu with three dots > **Add to Home screen** > **Install**.
- **iPhone (Safari):** **Share** > **Add to Home Screen**.

It is the same website, so it updates itself. An iPhone may ask for the login once more inside the app. Uploads need the
app to stay open, just as in the browser.

## If something breaks

First open `/api/health` on the live site. `{"database":"connected"}` means that the website and the database work.

| What you see | What to do |
|---|---|
| `not connected`, or "The login service isn't answering" | Supabase has probably paused the project. Open it on supabase.com and press **Restore**. Nothing is lost ([keep-alive.md](keep-alive.md)) |
| The site doesn't open at all | Look at [vercel-status.com](https://www.vercel-status.com). Then open the project on Vercel: is the newest deployment red? |
| Something broke right after a push | On Vercel, open the project and choose **Instant Rollback** (the free plan can go back one version). From then on, new pushes **don't** go online by themselves. When it is repaired, use **Undo Rollback** or promote the new deployment |
| "The storage doesn't accept files from ..." | The address isn't on the bucket's list. Do step 4 of "The live bucket" in [storage.md](storage.md) |
| No photo or video loads, or uploads can't be finished | Probably the storage's daily download limit. It starts again at 5:30 in the morning ([storage.md](storage.md)) |
| "Render laptop offline" | Start the worker ([render-worker.md](render-worker.md)). Videos wait until then |
| A video failed | Its page shows the reason and "Retry". More is in `backend/logs/worker.log` |
| The "Forgot password" link opens the wrong address | Check step 6 above |
| The email with the link doesn't come | Supabase sends 2 an hour. Without email: "The admin login" in [database/README.md](../database/README.md) |
| GitHub sends an email that "Keep the database awake" failed | Open the live site. If it works, run it again under **Actions** |
| An event was deleted by mistake | Its list comes back from the backup, its files don't ([backup.md](backup.md)) |

**If a key has leaked**, replace it right away. Nobody needs to wait for a new version of the code:

- **Storage:** on Backblaze, delete the key and make a new one. Put it into Vercel (the website's key) or into `backend/.env`
  (the laptop's key).
- **Supabase secret key:** make a new one under **Project Settings > API Keys**, put it into `backend/.env`, and delete the
  old one.
- **Database password:** reset it under **Database > Settings**, then change `database/.env` and `backend/.env`.

After changing a value on Vercel, open **Deployments** and choose **Redeploy** for the newest one. Before that, the site
keeps using the old value. After changing `backend/.env`, start the worker again.
