# CinePipe docs

CinePipe is a private journal for the movies and series I watch: what I watched, when, what I rated it and what I thought.

## How it fits together

| Part | What it does |
|---|---|
| [CinePipe database](https://github.com/MariaEgbuna/cinepipe) | Holds the movies, series and watch logs. It has its own repo. |
| `app` schema (in [`sql/`](../sql)) | The views this app reads, and the functions that log watches |
| This app | React and Vite. Talks to the database through Supabase |
| Supabase | Hosts the database and handles sign-in |
| Vercel | Hosts the app ([live](https://cinepipe-app.vercel.app/)) |

The browser only reads through the views in `app` and only writes through its functions. Both are limited to one account, the owner, except the `guest_` views, which anyone can read.

## Pages

- [Features](features.md)
- [How things are counted](counting.md)
- [Setup](setup.md)
- [Security](security.md)
- [Project structure](structure.md)

[Back to the README](../README.md)
