# The demo event

Visitors of the portfolio can log in with a demo login. They see one event with drawn placeholder pictures and two
finished videos. They can't change, upload, approve or download anything, and they never see a real event.

## Make it

Do this once, on the render laptop.

1. Make the event. This uploads the placeholder pictures from `backend/demo/` (about 5 MB) and puts a reel and a YouTube
   video in the queue. Inside `backend/worker/`:

   ```powershell
   .venv\Scripts\python src\demo_event.py
   ```

2. Start the render worker ([render-worker.md](render-worker.md)). The two videos take about 5 minutes.
3. Log in as the admin, open **Demo: Annual Day**, watch both videos and approve them.
4. Make the demo login: see "The demo login" in [database/README.md](../database/README.md).

To make the event again, delete it on the website first, then do steps 1 to 3 again.

## Good to know

- The pictures of this event are not deleted after 30 days, and "Free up space" doesn't offer them.
- What visitors watch counts for the storage's daily download limit (about 1 GB). "Downloads today" doesn't include it.
  Both videos together have about 40 MB, so about 25 visitors a day can watch them completely.
- **How the protection works:** the database itself gives the demo login only demo events, and only for reading
  (`database/migrations/0006_row_level_security.sql`). Every page and every button also checks the login on the server. Two
  tests prove it: `database/tests/`, and `full-test/`, which sends all changes of the admin again as the demo account.
