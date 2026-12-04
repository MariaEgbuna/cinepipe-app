# CinePipe App

My personal movie and series journal, a bit like my own Letterboxd, live at [cinepipe-app.vercel.app](https://cinepipe-app.vercel.app/) (owner sign-in only). It's a web app for the [CinePipe database](https://github.com/MariaEgbuna/cinepipe), built with React, Vite and Supabase.

> **Private by design.** The app needs a sign-in, and the database returns data only to the one account named as owner. Run the login setup below, and its checks, before putting the app online.

## Features

| Screen | What it shows |
|---|---|
| **Home** | What you're watching, this month's totals (last month's until you finish or start something), the last six finished movies and seasons, Continue for shows with seasons left, and one recommendation a day with its synopsis, and On this day |
| **Diary** | Logged watches by month, with year, month and Movies / Series filters, ratings and review previews |
| **Library** | Every movie and series as a poster grid, with search, filters for genre, year and status, and sorting by title or year |
| **Watchlist** | Pending movies, series not started, and series with more seasons to watch |
| **Rewatch** | One card per title with its rating history, filtered by Changed, Up, Down, Same or No comparison, with sorting; series open to show season by season |
| **Stats** | Logged totals, favorite genres, binge habits, a year in review and your top rated movies and seasons |

- Click a poster, or a Diary entry, to see the title's details and my watches and reviews.
- Library, Watchlist and Rewatch show 24 items per page.
- Posters come from TMDB. A title without a poster shows its name instead.
- You sign in with email and password. **Sign out** and **About & credits** are in the account menu, the round button at the top right.
- On wider screens the tabs sit in a top bar that stays in view. On phones, Home, Diary and Library sit along the bottom, with the rest under **More**.
- The app only reads data. Watches are still logged in the database.

## Look

Dark theme with three fonts from Google Fonts, set in `src/index.css`: Plus Jakarta Sans for headings, titles and ratings, Inter for reading text and buttons, and IBM Plex Mono as a typewriter accent for dates, runtimes, episode counts and other small facts.

Corners are set in the same file: `--radius-control` for buttons, fields, switches and labels, and `--radius-panel` for cards, menus and windows. Posters and the round account button keep their own.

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
sql/                  Views added for this app
src/
  screens/            One file per screen (Year in review has its own)
  rewatchData.js      Rewatch grouping, filters and sorting
  homeData.js         Month totals and recent watches
  recommend.js        Shows to continue and recommendations
  HomeTile.jsx        A poster tile on Home
  dailyPick.js        Chooses the one recommendation for the day
  DailyPick.jsx       Today’s Pick on Home
  libraryData.js      Library filters and sorting
  LibraryFilters.jsx  Library filter and sort controls
  RatedPoster.jsx     A poster with its rating in a circle
  RankedList.jsx      Top three posters, then slim ranked rows
  topRated.js         Ranks your highest-rated movies and seasons
  AuthGate.jsx        Shows the app only to the signed-in owner
  Login.jsx           Sign-in screen
  App.jsx             Puts the screens and menus together
  Header.jsx          Top bar with the tabs
  AccountMenu.jsx     About & credits and Sign out
  BottomNav.jsx       Phone tabs and the More menu
  About.jsx           About & credits window
  TmdbCredit.jsx      TMDB notice and logo
  Brand.jsx           The CinePipe name
  nav.js              The list of tabs
  useDismiss.js       Closes menus
  Poster.jsx          Posters and clickable posters
  CloseButton.jsx     Round close button for pop-up windows
  TitleDetails.jsx    Details window with watches and reviews
  Pager.jsx           Page buttons
  usePages.js         Splits lists into pages
  Toggle.jsx          Two-way switch
  fetchAll.js         Loads long lists in batches
  format.js           Formatting helpers
  supabaseClient.js   Supabase connection
```

## How the stats are counted

- On Home, in the Diary and in Year in review, a watch is dated by its finish date, or its start date if it has none.
- Continue lists series marked Pending (seasons finished, with more to go), most recently watched first. Caught Up, Finished and Dropped series, and anything under Currently watching, are left out.
- Recommendations come only from movies marked Pending and series marked Not Started. Favourite genres are those with at least 3 ratings and an average no lower than your usual across ranked genres (movies and series are worked out separately). A title needs a favourite genre, and scores the average of its ranked genres. Today’s Pick comes from about the best 20 movies and 10 series, more if there are ties. With nothing to match, it can be any of them. Weekdays get movies of up to two hours, weekends get series and longer movies, and a title sits out for 14 days where there are enough others.
- On this day shows up to three movies or seasons finished on today’s date in earlier years, and is hidden when there are none. It changes at midnight (your time) the next time Home loads, and is remembered in the browser for the day.
- In Stats, Top rated counts each movie or season once, using its latest rating. Year in review uses the best rating from that year.
- Home's month totals count movies and seasons finished that month, plus how many you started (by start date, whatever became of them). Until something is finished or started in the new month, last month's totals show.
- Hours count finished watches only. Series hours are episodes multiplied by average episode length.
- The busiest month has the most finished movies and seasons.
- The yearly average includes every rating from that year, rewatches too.
- Genre ratings mostly count first watches. A genre needs at least 3 ratings to be ranked.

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