# CinePipe App

My personal movie and series journal, a bit like my own Letterboxd, live at [cinepipe-app.vercel.app](https://cinepipe-app.vercel.app/) (owner sign-in only). A web app for the [CinePipe database](https://github.com/MariaEgbuna/cinepipe), built with React, Vite and Supabase.

> **Private by design.** The app needs a sign-in, and the database returns data only to the one account named as owner. Run the login setup below, and its checks, before putting the app online.

## Features

| Screen | What it shows |
|---|---|
| **Home** | Currently Watching, the month's totals, Today's Pick, shows to pick up again and On this day |
| **Diary** | Watches by day, a month picker, ratings and reviews, with a calendar and the month's totals beside them on wide screens |
| **Library** | Poster grid with a status dot on each poster, filters and sorting. A series part way through shows how far, like "2 of 5". Details open beside the grid on wide screens |
| **Rewatch** | How each title's rating changed, on a 0 to 10 line, with totals, filters and sorting |
| **Stats** | All time totals, top genres, binge days, hours by year and rating spread, Year in review, and Rankings |

- Tap a poster or a Diary entry for its details, watches and reviews.
- Search opens a page with recent searches and recently opened titles, then Movies and Series results from the whole library. It opens from the search box on Home, the search icon in Library, and **+ Log** (pick a title, then tap Log).
- Posters come from TMDB. A title without one shows its name.
- On wider screens the menu runs down the left. **Sign out** is under **Your profile**, and **About & credits** is at the bottom.
- On phones, all five tabs sit along the bottom. **Sign out** and **About & credits** are under your initial at the top right of Home.
- Watches are logged in the app: open a title and tap Log. For a series, pick a season, then start it or add it as already watched. On Home, each card has Update, Resume or Finish, and ⋯ for hold, edit and drop.

![CinePipe Homepage](public/cinepipe.png)

Dark theme. Fonts, colours and corner sizes are set in `src/index.css`. Titles without a poster get a dark block in a colour picked from the title.

## Setup

### You need

- Node.js 22.13 or newer in the 22 series, or Node.js 24 or newer
- A Supabase project with the CinePipe database and its watch logs

### 1. Database

First set up the database from the [CinePipe repo](https://github.com/MariaEgbuna/cinepipe) (`sql/` files 1 to 4).

Then run these files from this repo in the Supabase SQL Editor, in this order:

1. `sql/app-views.sql`: the `app` schema, which holds the only views the app reads
2. `sql/app-logging.sql`: the owner-only functions that log, change and delete movie watches and series seasons
3. `sql/app-login.sql`: owner-only access. It removes public (`anon`) access, adds an owner check to every view in `app`, and lets your login run the logging functions.

Run the third straight after the others. `app-views.sql` has no owner check of its own.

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

4. Run `sql/check-access.sql`. In the first result both numbers should be 0. The second should return no rows. The third should show 14 functions, not runnable by `anon`, runnable when signed in, each with an owner check. The fourth should list 4 triggers. If something is off, secure it before going online.

> **Re-run `app-login.sql` every time** you re-run `app-views.sql`, or add or change a view in `app`. Otherwise a view can be left without its owner check. Then run the checks again.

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

Posters come from TMDB, so the app shows their notice in **About & credits**, and at the bottom of the menu on wider screens. TMDB also asks for one of their approved logos ([TMDB API FAQ](https://developer.themoviedb.org/docs/faq)): download one, don't change it, and save it as `public/tmdb-logo.svg`.

## Project structure

```text
sql/            Views, logging functions and access rules for this app
src/
  screens/      The screens and their larger sections
  *.jsx         Shared components, sidebar, header, navigation, icons and sign-in
  *.js          Data rules, formatting and the Supabase connection
  App.css       Styles
  LogSheet.css  Styles for the logging sheets
  index.css     Fonts and colours
```

## How things are counted

**Home**
- Currently Watching shows what was updated last first, with anything on hold at the end.
- Pick up where you left off lists series with seasons left, most recently watched first. Anything under Currently Watching is left out.
- Month totals show last month's until I finish or start something this month. "Started" goes by start date.
- On this day shows up to three titles finished on today's date in earlier years.

**Today's Pick**
- Comes from movies marked Pending and series marked Not Started.
- Favours genres with at least 3 ratings, averaging no lower than your usual. It draws from about the best 20 movies and 10 series, or from everything if none match.
- Weekdays get movies of up to two hours. Weekends get series and longer movies.
- A title sits out for 14 days where there are enough others.
- It sits on Home, and changes after midnight (your time), the next time the app loads it.

**Stats**
- A watch is dated by its finish date, or its start date if it has none. The Diary does the same.
- Hours count finished watches only. Series hours are episodes times average episode length.
- Rankings shows your best or worst 10, using each movie or season's latest rating; a series gets the average of its seasons. Picking a year looks only at that year's watches. Rewatches are left out unless you include them. Ratings are coloured by score verdict. Wide screens show movies and series side by side. Each share button makes a 1080 x 1920 picture of 10 movies or 5 series, each with its latest written review.
- Year in review has a tab for each year. Favorites of the year are the best movie and best series by the Rankings rules for that year (rewatches left out, a tie going to the most recent watch). Compared with last year shows when the year before has watches. Share image makes a 1080 x 1920 picture of the year.
- The yearly average includes rewatches. Genre ratings mostly count first watches.
- The busiest month has the most finished movies and seasons.
- Hours by year shows the last six years, counting finished watches only.
- Rating spread rounds every rated watch to a whole number from 1 to 10. Rewatches count too.

## Deploying (Vercel)

The app is live on Vercel. To set it up again, only after the login setup and checks above:

1. In Vercel, import this repo. It should detect Vite.
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key). Never add a secret key or the `service_role` key. If you change a variable later, redeploy.
3. Deploy, then check that the site asks you to sign in.

### Add it to your phone

- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the site in Chrome, open the menu, then choose **Add to Home screen** or **Install app**.

It still needs an internet connection. The icons are in `public/`, described by `public/manifest.webmanifest`.