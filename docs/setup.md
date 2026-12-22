# Setup

## What I need

- Node.js 22.13 or newer in the 22 series, or Node.js 24 or newer
- A Supabase project with the CinePipe database and its watch logs

## 1. Database

First set up the database from the [CinePipe repo](https://github.com/MariaEgbuna/cinepipe) (`sql/` files 1 to 4).

Then run these files from this repo in the Supabase SQL Editor, in this order:

1. `sql/app-views.sql`: the `app` schema, which holds the only views the app reads
2. `sql/app-logging.sql`: the owner-only functions that log, change and delete movie watches and series seasons
3. `sql/app-library.sql`: the owner-only functions that add, refresh and remove a movie or series
4. `sql/app-daily-pick.sql`: saves Today's Pick, so every device shows the same one. Then `sql/app-skip-pick.sql` for **Not this one**
5. `sql/app-lists.sql`: my lists (Favorites and ones I make) and the functions that change them
6. `sql/app-login.sql`: anyone can read the views in `app`, and only my login can run the functions that change things.
7. `sql/app-guest.sql`: the views visitors use (title details and ratings only)

After an update that adds a column to a view (the title picture's episode count added `total_episodes` to `app.library_series`), run `app-views.sql` again. It is safe to run again, and the app keeps working until you do.

Upgrading from owner-only reading: run `app-views.sql`, `app-daily-pick.sql`, `app-lists.sql` and then `app-login.sql`. To add Lists to an app that already works, run `app-lists.sql`, then `app-login.sql`, then the checks. `app-lists.sql` is safe to run again, so run it again after an update that adds list functions (the arranging update added `move_in_list`).

In the Supabase API settings, add `app` to the exposed schemas. Do **not** add `app_private`.

### Create the owner account

1. In Supabase Authentication, add a user with my email and a strong password, with the email marked as confirmed.
2. In the Authentication sign-in settings, turn off **Allow new users to sign up**.
3. In the SQL Editor, name that account as the owner (use my email, and don't save it in the repo):

```sql
INSERT INTO app_private.owner (user_id)
SELECT id FROM auth.users WHERE email = 'you@example.com'
ON CONFLICT (only_one) DO UPDATE SET user_id = EXCLUDED.user_id;
```

It should report 1 row. 0 rows means the email didn't match.

4. Run `sql/check-access.sql`. The first result should list only the app's views, with `anon_can_change` false. The second should return no rows. The third should show 19 functions, each runnable when signed in, with an owner check and not runnable by `anon`, except `recent_daily_picks`. The fourth should list 4 triggers. If something is off, secure it before going online.

> **Re-run `app-login.sql`** every time I add a view or function in `app`. Then run the checks again.

### Add the TMDB function

The app searches and refreshes from TMDB through a Supabase Edge Function, so the TMDB key never reaches the browser.

1. In Supabase, open **Edge Functions**, then **Secrets**, and add `TMDB_API_KEY`.
2. Choose **Deploy a new function**, then **Via Editor**. Name it `tmdb`, paste in `supabase/functions/tmdb/index.ts` and deploy.
3. In the function's settings, turn off JWT verification. The function checks that the caller is the owner itself, and the built-in check can reject newer Supabase keys.

Pushing to GitHub does not update this function. After an update that changes `supabase/functions/tmdb/index.ts`, paste it into the Supabase editor and deploy it again.

It accepts calls from the live app and `http://localhost:5173`. To allow another address, add it to an `ALLOWED_ORIGINS` secret (commas between addresses). If a separate copy is hosted somewhere else, change the list at the top of the function.

## 2. Environment

Create a `.env.local` file in the project folder:

```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-publishable-key
```

Git ignores this file. Use the publishable key (`sb_publishable_...`). The older `anon` key also works for now. Never use a secret key (`sb_secret_...`) or the `service_role` key, because `VITE_` values are visible in the browser.

## 3. Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`, or the address shown in the terminal.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build` | Builds the app |
| `npm run preview` | Previews the build on this computer |
| `npm run lint` | Checks the code |

## Deploying (Vercel)

The app is live on Vercel. To set it up again, only after the login setup and checks above:

1. In Vercel, import this repo. It should detect Vite.
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key). Never add a secret key or the `service_role` key. If a variable changes later, redeploy.
3. Deploy, then check that a private window shows the app with no editing buttons.

## Add it to a phone

- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the site in Chrome, open the menu, then choose **Add to Home screen** or **Install app**.

It still needs an internet connection. The icons are in `public/`, described by `public/manifest.webmanifest`.
