# CinePipe

My personal movie and series journal, a bit like my own Letterboxd.

[Live app](https://cinepipe-app.vercel.app/) (read-only for visitors) · [CinePipe database](https://github.com/MariaEgbuna/cinepipe) · [Docs](docs/README.md)

![Home](docs/screenshots/home.jpg)

## What it does

- Log movies and series seasons, with ratings and reviews
- Keep a diary, a library and a rewatch history
- See stats, a year in review, and my best and worst lists
- Make pictures to share as a post or pin

Built with React, Vite and Supabase, and hosted on Vercel.

## Quick start

You need Node.js and a Supabase project with the CinePipe database. Do the [full setup](docs/setup.md) first.

```bash
npm install
npm run dev
```

## Docs

| Page | What's in it |
|---|---|
| [Overview](docs/README.md) | How the database, app and hosting fit together |
| [Features](docs/features.md) | Every screen |
| [How things are counted](docs/counting.md) | The rules behind Home, Today's Pick and Stats |
| [Setup](docs/setup.md) | Database, owner account, deploying, adding it to your phone |
| [Security](docs/security.md) | What visitors can read, owner-only changes |
| [Project structure](docs/structure.md) | What lives where in the code |

## Credits

Posters come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
