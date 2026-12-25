# Keeping the database awake

Supabase pauses a free project that is hardly used for about a week. Nothing is lost then, but the website doesn't work
until somebody opens supabase.com and restores the project.

Two things prevent that:

1. **The render laptop** saves the time every minute while it runs.
2. **GitHub** asks the database a few small questions twice a day (`.github/workflows/keep-alive.yml`). This is for weeks
   in which the laptop is off. It only reads the table `health`, which everybody may read.

## Switch it on (Day 23)

It starts by itself when the project is on GitHub. Before that, in the repo on GitHub, open
**Settings > Secrets and variables > Actions** and add two secrets:

| Name | Value |
|---|---|
| `SUPABASE_URL` | The same as `NEXT_PUBLIC_SUPABASE_URL` in `frontend/.env.local` |
| `SUPABASE_PUBLISHABLE_KEY` | The same as `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` there |

Never add the secret key. To try it, open **Actions > Keep the database awake > Run workflow**. It must get a green tick.

## Good to know

- If it fails, GitHub sends an email to the owner of the repo. Then look whether the project is paused.
- In a public repo, GitHub switches it off after 60 days without any change in the repo. Open
  **Actions** and press **Enable workflow**.
- Supabase doesn't promise that a few questions a day are enough. So before each event, open the website and log in once.
