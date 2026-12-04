# CinePipe App

My personal movie and series journal, a bit like my own Letterboxd, live at [cinepipe-app.vercel.app](https://cinepipe-app.vercel.app/) (owner sign-in only). It's a web app for the [CinePipe database](https://github.com/MariaEgbuna/cinepipe), built with React, Vite and Supabase.

> **Private by design.** The app needs a sign-in, and the database returns data only to the one account named as owner. Run the login setup below, and its checks, before putting the app online.

## Features

| Screen | What it shows |
|---|---|
| **Home** | What I'm watching, this month's totals, recently finished, Continue, Today's Pick and On this day |
| **Diary** | Watches by day, a month switcher, ratings and reviews |
| **Library** | Poster grid with search, filters and sorting |
| **Watchlist** | Movies and series not started, and series with more seasons |
| **Rewatch** | How each title's rating changed, with filters and sorting |
| **Stats** | All time totals, top genres and binge days, Year in review, and Top rated |

- Click a poster or a Diary entry for its details, watches and reviews.
- Posters come from TMDB. A title without one shows its name.
- Phones show Home, Diary and Library along the bottom, with the rest under **More**.
- **Sign out** and **About & credits** are under the round button at the top right.
- The app only reads data. Watches are logged in the database.

## Look

Dark theme. Fonts (Plus Jakarta Sans, Inter, IBM Plex Mono), colours and corner sizes are set in `src/index.css`.

## Setup

### You need

- Node.js 22.13 or newer in the 22 series, or Node.js 24 or newer
- A Supabase project with the CinePipe database and its watch logs

### 1. Database

First set up the database from the [CinePipe repo](https://github.com/MariaEgbuna/cinepipe), including its app views (`6-app-layer.sql`) and app access (`7-app-access.sql`).

Then run these files from this repo in the Supabase SQL Editor, in this order:

1. `sql/app-reviews.sql`: watch history and reviews
2. `sql/app-stats.sql`: stats and year in review. It needs the genre ratings, binge patterns and lifetime wrapped views from the CinePipe database.
3. `sql/app-login.sql`: owner-only access. It removes public (`anon`) access and adds an owner check to every view in `app`.

In the Supabase API settings, add `app` to the exposed schemas. Do **not** add `app_private`.

#### Create the owner account

1. In Supabase Authentication, add a user with your email and a strong password, with the email marked as confirmed.
2. In the Authentication sign-in settings, turn off **Allow new users to sign up**.
3. In the SQL Editor, name that account as the owner (use your email, and don't save it in the repo):

```sql
INSERT INTO app_private.owner (user_id)
SELECT id FROM auth.users WHERE email = 'you@example.com'
ON CONFLICT (only_one) DO UPDATE SET user_id = EXCLUDED.user_id;
```

It should report 1 row. 0 rows means the email didn't match.

4. Run `sql/check-access.sql`. In the first result both numbers should be 0. The second should return no rows. If it lists something, secure it before going online.

> **Re-run `app-login.sql` every time** you re-run `6-app-layer.sql`, `7-app-access.sql`, `app-reviews.sql` or `app-stats.sql`, or add or change a view in `app`. Otherwise a view can lose its owner check, or public access can come back. Then run the checks again.

### 2. Environment

Create a `.env.local` file in the project folder:

```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-publishable-key
```

Git ignores this file. Use the publishable key (`sb_publishable_...`). The older `anon` key also works for now. Never use a secret key (`sb_secret_...`) or the `service_role` key, because `VITE_` values are visible in the browser.

### 3. Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`, or the address shown in the terminal.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build` | Builds the app |
| `npm run preview` | Previews the build on your computer |
| `npm run lint` | Checks the code |

## TMDB credit

Posters come from TMDB, so the app shows their notice in **About & credits**, and in the footer on wider screens. They also ask for one of their approved logos ([TMDB API FAQ](https://developer.themoviedb.org/docs/faq)). Download one from TMDB's logos and attribution page, don't change it, and save it as `public/tmdb-logo.svg`.

## Project structure

```text
sql/            Views added for this app
src/
  screens/      The screens and their larger sections
  *.jsx         Shared components, header, navigation and sign-in
  *.js          Data rules, formatting and the Supabase connection
  App.css       Styles
  index.css     Fonts and colours
```

## How things are counted

**Home**
- Continue lists series with seasons left, most recently watched first. Anything under Currently watching is left out.
- Month totals show last month's until I finish or start something this month. "Started" goes by start date.
- On this day shows up to three titles finished on today's date in earlier years.

**Today's Pick**
- Comes from movies marked Pending and series marked Not Started.
- Favours genres with at least 3 ratings, averaging no lower than your usual. It draws from about the best 20 movies and 10 series, or from everything if none match.
- Weekdays get movies of up to two hours. Weekends get series and longer movies.
- A title sits out for 14 days where there are enough others.
- It changes after midnight (your time), the next time Home loads.

**Stats**
- A watch is dated by its finish date, or its start date if it has none. The Diary does the same.
- Hours count finished watches only. Series hours are episodes times average episode length.
- Top rated uses each movie or season's latest rating. Year in review uses the best rating that year.
- The yearly average includes rewatches. Genre ratings mostly count first watches.
- The busiest month has the most finished movies and seasons.

## Deploying (Vercel)

The app is live on Vercel. To set it up again, only after the login setup and checks above:

1. In Vercel, import this repo. It should detect Vite.
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key). Never add a secret key or the `service_role` key. If you change a variable later, redeploy.
3. Deploy, then check that the site asks you to sign in.

### Add it to your phone

- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the site in Chrome, open the menu, then choose **Add to Home screen** or **Install app**.

It still needs an internet connection. The icons are in `public/`, described by `public/manifest.webmanifest`.

## Next

- [x] Put the app online so I can use it on my phone
- [ ] Log watches, ratings and reviews from the app