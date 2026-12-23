# CinePipe

My personal movie and series journal, a bit like my own Letterboxd.

[Live app](https://cinepipe-app.vercel.app/) (read-only for visitors) · [CinePipe database](https://github.com/MariaEgbuna/cinepipe)

![Home](docs/screenshots/home.jpg)

## What it does

- Log movies and series seasons, with ratings and reviews
- Keep a diary, a library and a rewatch history
- See stats, a year in review, and my best and worst lists
- Make pictures to share as a post or pin

Built with React, Vite and Supabase, and hosted on Vercel.

## How it fits together

| Part | What it does |
|---|---|
| [CinePipe database](https://github.com/MariaEgbuna/cinepipe) | Holds the movies, series and watch logs. It has its own repo. |
| `app` schema (in [`sql/`](sql)) | The views this app reads, and the functions that log watches |
| This app | React and Vite. Talks to the database through Supabase |
| Supabase | Hosts the database and handles sign-in |
| Vercel | Hosts the app ([live](https://cinepipe-app.vercel.app/)) |

The browser only reads through the views in `app` and only writes through its functions. Both are limited to one account, the owner, except the `guest_` views, which anyone can read.

## Quick start

You need Node.js and a Supabase project with the CinePipe database. Do the [full setup](docs/setup.md) first.

```bash
npm install
npm run dev
```

## Docs

| Page | What's in it |
|---|---|
| [Features](docs/features.md) | Every screen |
| [How things are counted](docs/counting.md) | The rules behind Home, Today's Pick and Stats |
| [Setup](docs/setup.md) | Database, owner account, deploying, adding it to your phone |
| [Security](docs/security.md) | What visitors can read, owner-only changes |
| [Project structure](docs/structure.md) | What lives where in the code |

## Credits

Posters come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
