# CinePipe App

My personal movie and series journal, a bit like my own Letterboxd. It's a web app for the [CinePipe database](https://github.com/MariaEgbuna/cinepipe), built with React, Vite and Supabase.

> **Local use only for now.** There is no login yet, so anyone with the project's public (`anon`) key can read the app's views, including my reviews and watch history. Won't deploy it until the login is built and `anon` access is removed.

## Features

| Screen | What it shows |
|---|---|
| **Now** | Series and movies in progress, with episode progress for series |
| **Diary** | Logged watches by month, with year and month filters, ratings and review previews |
| **Library** | Every movie and series as a poster grid, with search |
| **Watchlist** | Pending movies, series not started, and series with more seasons to watch |
| **Rewatch** | How ratings changed on a rewatch, season by season for series |
| **Stats** | Logged totals, favorite genres, binge habits and a year in review |

- Click a poster, or a Diary entry, to see the title's details and my watches and reviews.
- Library, Watchlist and Rewatch show 24 items per page.
- Posters come from TMDB. A title without a poster shows its name instead.
- The app only reads data. Watches are still logged in the database.

## Setup

### You need

- Node.js 22.13 or newer in the 22 series, or Node.js 24 or newer
- A Supabase project with the CinePipe database and its watch logs

### 1. Database

First set up the database from the [CinePipe repo](https://github.com/MariaEgbuna/cinepipe), including its app views (`6-app-layer.sql`) and app access (`7-app-access.sql`).

Then run these files from this repo in the Supabase SQL Editor, in this order:

1. `sql/app-reviews.sql`: watch history and reviews
2. `sql/app-stats.sql`: stats and year in review. It needs the genre ratings, binge patterns and lifetime wrapped views from the CinePipe database.

In the Supabase API settings, add `app` to the exposed schemas.

### 2. Environment

Create a `.env.local` file in the project folder:

```env
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Git ignores this file. Use only the `anon` public key here. Never use the `service_role` key or any other secret key, because `VITE_` values are visible in the browser.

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

## Project structure

```text
sql/                  Views added for this app
src/
  screens/            One file per screen (Year in review has its own)
  App.jsx             Header and tabs
  Poster.jsx          Posters and clickable posters
  TitleDetails.jsx    Details window with watches and reviews
  Pager.jsx           Pagination
  Toggle.jsx          Two-way switch
  fetchAll.js         Loads long lists in batches
  format.js           Formatting helpers
  supabaseClient.js   Supabase connection
```

## How the stats are counted

- In the Diary and Year in review, a watch is dated by its finish date, or its start date if it has none.
- Hours count finished watches only. Series hours are episodes multiplied by average episode length.
- The busiest month has the most finished movies and seasons.
- The yearly average includes every rating from that year, rewatches too.
- Genre ratings mostly count first watches. A genre needs at least 3 ratings to be ranked.

## Next

- [ ] Login for my account only, and remove public access
- [ ] Put the app online so I can use it on my phone
- [ ] Log watches, ratings and reviews from the app