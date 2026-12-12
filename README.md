# CinePipe

My personal movie and series journal, a bit like my own Letterboxd.

[Live app](https://cinepipe-app.vercel.app/) (owner sign-in only) · [CinePipe database](https://github.com/MariaEgbuna/cinepipe) · [Docs](docs/README.md)

<p align="center">
  <img src="docs/screenshots/home.png" alt="Home on PC" width="78%">
  <img src="docs/screenshots/diary-phone.png" alt="Diary on a phone" width="18.8%">
</p>
<p align="center"><sub>Home on PC · Diary on phone</sub></p>

## What it does

- Log movies and series seasons, with ratings and reviews
- Keep a diary, a library and a rewatch history
- See stats, a year in review, and my best and worst lists
- Make story-size pictures to share

Built with React, Vite and Supabase, and hosted on Vercel.

## Screenshots

<p align="center">
  <img src="docs/screenshots/rankings.png" alt="Rankings" width="47.5%">
  <img src="docs/screenshots/year-in-review.png" alt="Year in review" width="49.6%">
</p>
<p align="center"><sub>Rankings · Year in review</sub></p>

## Share pictures

<table>
  <tr>
    <td width="25%" valign="top"><img src="docs/screenshots/card-movies.png" alt="Top or bottom 10 movies"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/card-series.png" alt="Top or bottom 5 series"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/card-year.png" alt="Year in review picture"></td>
    <td width="25%" valign="top"><img src="docs/screenshots/card-month.png" alt="Monthly picture"></td>
  </tr>
  <tr>
    <td align="center">Top Movies</td>
    <td align="center">Bottom Series</td>
    <td align="center">Year Review</td>
    <td align="center">Monthly Review</td>
  </tr>
</table>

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
| [Security](docs/security.md) | Owner-only access and the checks |
| [Project structure](docs/structure.md) | What lives where in the code |

## Credits

Posters come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.