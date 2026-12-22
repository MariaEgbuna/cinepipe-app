# Project structure

```text
docs/           These pages and the screenshots
public/         Icons, the logo and the web app manifest
sql/
  app-views.sql     The views the app reads
  app-logging.sql   The functions that log, change and delete watches
  app-library.sql   The functions that add, refresh and remove a movie or series
  app-daily-pick.sql  Stores Today's Pick
  app-skip-pick.sql   Titles skipped today
  app-lists.sql     My lists and the functions that change them
  app-login.sql     Owner-only access
  app-guest.sql     What visitors see
  check-access.sql  Read-only checks
src/
  screens/      The screens and their larger sections
  *.jsx         Shared components, navigation and sign-in
  *.js          Data rules, formatting and the Supabase connection
  shareImage.js, shareSizes.js, share*.js   The share pictures
  App.css       Styles
  LogSheet.css  Styles for the logging sheets
  index.css     Fonts and colours
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build` | Builds the app |
| `npm run preview` | Previews the build on this computer |
| `npm run lint` | Checks the code |
