# The full test

One command tests the whole way of a video, as the admin does it on a phone: log in, create an event, upload, render,
watch, approve, download. It also checks that visitors stay outside, and that nobody can download a video before it is
approved. Then it logs in as the demo account and sends all of the admin's changes again: every one must be refused.

```powershell
npm test --prefix full-test
```

It takes about two minutes. Run it after larger changes, and before the website goes online.

## What is real, and what isn't

| Part | In this test |
|---|---|
| Website | The real one, built like for the live site |
| Render worker and video maker | The real ones. They make a real reel from a clip in `backend/demo/`. |
| Browser | Your Chrome, without a window and without your logins |
| Supabase | A stand-in (`stand-in-supabase.mjs`), in this computer's memory |
| Backblaze B2 | A stand-in (`stand-in-storage.mjs`), in this computer's memory |

So the test needs no internet, no password and no `.env` files, and it can't touch the school's data. The stand-ins don't
check the access rules. `database/tests/` does that with the real database.

## First time

Set up the website (`npm install` inside `frontend/`) and the worker ([docs/render-worker.md](../docs/render-worker.md),
only the programs, no keys). Then:

```powershell
npm install --prefix full-test
```

## The pictures in the README

`readme-pictures.mjs` uses the same stand-ins to make the pictures and the demo video in `docs/images/`, from placeholder
media only. Run it again after the design has changed. It takes about three minutes:

```powershell
npm run demo:youtube --prefix backend/video
```

```powershell
npm run pictures --prefix full-test
```

## Good to know

- If a step fails, the test says which one, and saves a picture of the page as `full-test/test-results/failed.png`.
- Everything that the test, the website and the worker said is in `full-test/logs/`, one file for each of the last 10 runs.
- The website for development (`npm run dev`) and a running render worker can stay on.
- The test replaces the finished build in `frontend/.next`. To use `npm start` after it, run `npm run build` again.
