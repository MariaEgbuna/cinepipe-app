# Features

## Visitors

Without signing in, there are two tabs: **Library** (movies and series) and **Rankings**, with my ratings on each title. No Home, Diary, Lists, other stats, statuses, progress, watch dates, reviews or devices. The database allows them nothing more; see [Security](security.md).

![Guest Mode](screenshots/guest.jpg)

## Home

- **Yearly goal:** a card for movies and one for seasons at the top, each with its count, monthly share and a bar, a mark showing where an even pace would be, and how many rewatches I have done. The pencil changes the two targets. Before 2027 it reads "Starts 1 January". The share button makes a picture of it in two sizes, which changes through the year: a kickoff, progress, then a wrap-up. In January the last year's wrap-up can still be shared.
- **Currently watching:** a row of icon buttons on each card: update (>>), resume or finish, then hold (series only), edit and drop. Wide screens show how many series and movies are in progress; phones show which card is showing. The share button beside the heading (mine only) makes a "Now watching" picture, as a Post or Pin, of everything not on hold: the poster, title, season, episodes watched and a progress bar. One show gets a large poster in the middle, two or three get tall rows that fill the picture, and more get small rows across as many pictures as they need.
- **Pick up where you left off:** series with seasons left.
- **This month:** hours, movies and seasons.
- **Today's Pick:** one suggestion a day. When signed in, **Not this one** swaps it for another; skipped titles stay away until tomorrow.
- **On this day:** what was finished on this date in earlier years.

![Home](screenshots/home.jpg)

## Diary

Watches by day, with ratings and reviews. Pick a month, filter by All, Movies or Series, and choose what to show: Everything, Finished, First watch, Rewatch or Dropped. On phones both choices sit in one filter button beside the month, with a dot when either is narrowing the list. A show I am still watching appears in the month I started it, with its episode count and a progress bar; its share picture is on Home. Each day is a card, and a long review is cut to two lines with **more** to read the rest. Wide screens add a calendar with a dot on each day watched, and the month's hours, counts, average rating and favourite. The share button beside the month turns it into a picture of what is selected, as a Post or Pin. Four titles or fewer get a row each, with the reviews; more make a wall of posters. A Post shows up to 10 posters and a Pin up to 15; past that, the last tile counts the rest. Dropped has no picture here.

![Diary](screenshots/diary.jpg)

## Library

A poster grid with a status dot on each poster. Filter by status, genre, country and year, and sort it. On wide screens the four filters sit behind one **Filters** button that shows how many are on, and each applied filter appears beside the count, to be removed with a tap. The country list has only the countries of your titles; a title made by several countries is saved under the first one TMDB lists. A series part way through shows how far, like "2 of 5". On wide screens the details open beside the grid. A title's details show the poster with the title, the year and country, a status tag (a series' "Watched 2 of 5" sits beside it), the channel or director, and the first three genres as small tags (tap the "+2" to see them all, tap "Show less" to fold them back). Under that is one row of icon buttons: the main one (a pencil to log, two arrows to update progress, a tick to finish a movie, a circling arrow to rewatch), Drop while something is in progress (a circle with a line), share, the heart and the list button. Each has a label for screen readers and a hover label. A series' show status (like Ended) sits under the synopsis as a quiet label and value row, and the "My rating" bars only appear once two or more seasons are rated. Under that, My watches lists each watch newest first: "Season 2" in bold, the dates in grey (a movie has no season, so its dates lead the card), a Rewatch tag, and a small status pill beside the name only when it is not Finished (Dropped, In progress, with the episodes for a season). With more than four watches only the latest three show, with "Show all N watches" to open the rest.

![Library](screenshots/library.jpg)

The share button on a title makes a picture as a Post or Pin. The details have the synopsis, with no rating and no date. A movie or a one-season show also has one picture for each review, with that watch's rating and no date. A season of a longer show has "Season 3" under the title, the country and that season's episode count (no year and no totals for the whole show), the rating, the date watched and no synopsis. A show with several rated seasons can also be shared as a whole, with a bar for each season. The poster sits on the left with the facts beside it, and the synopsis or review runs underneath, always on one picture. The season and episode counts share a line if they fit, and otherwise take a line each.

### Lists

![Lists](screenshots/lists-tab.jpg)

A third tab beside Movies and Series. Favorites is always there, and I can make others (like "Marvel"). Each card shows the first five posters, the list's name and how many of its titles are watched, like "12 of 30". Inside a list this reads "12 of 30 watched", with a progress bar. A movie counts once it is finished. A series counts only when every season that is out is finished, so a new season makes it unwatched again. Dropped titles do not count. A series is added as a whole.

A list opens as rows, one title each, in the order I chose: poster, title, year, and its status. The pencil turns on Edit (it becomes a **Done** button with a check) and arranging: drag a row by its handle, or use the up and down arrows. **Add** opens a search box over the Library. On a wide screen a list reads like a double page, like Rankings: the left column down, then the right, twenty to a page. Edit mode goes back to one column so dragging stays simple, and a title opens as a pop-up so the list does not shift. Removing and arranging only happen in Edit mode, so scrolling never moves a row by accident.

![Favourites](screenshots/favourites.jpg)

Every list has a sort button: **Default** (the order I chose), **Newest first**, **Oldest first** and **A to Z**. Titles with no year go last, and titles from the same year go in alphabetical order. On a phone it is an icon beside the pencil and **Add**, with a dot while a sort is on. Favorites also has an **All**, **Movies** and **Series** switch, with its sort button beside it. Sorting and filtering only change what I see: the rows are numbered 1, 2, 3 down what is showing, and the saved order never changes. Arranging only works on Default with All selected.

The share button on the **Lists** back row (mine only) turns a list into pictures: Post or Pin, like the other share pictures. The posters go in the saved order, with no numbers on them. Every picture has the same centred heading: the list name in a serif and "34 of 50 watched" in teal under it. A list with more than one picture shows "2 / 4" at the bottom left. Watched titles are in colour and the rest are dimmed, or **All in colour** shows everything in colour and leaves "34 of 50 watched" out. Each picture is filled before the next one starts: 12 posters on a Post and 16 on a Pin, and only the last picture has empty space (50 titles make 5 Post pictures and 4 Pin), up to 20 pictures. A title with no poster gets its name on a plain card. Nothing loads until I tap the button.

Lists are private: only my login can read or change them. On a title page, the heart adds or removes it from Favorites and the list button (lines with a plus) adds it to any other list. They only load when the Lists tab or a title page opens.

## Stats

Three tabs: **Stats**, **Rankings** and **Rewatch**.

### Stats

One page for all time or a single year. It opens on **All time**; the filter button beside the tabs picks a year, with a teal dot while one is picked.

It has total hours (movies and series), a card each for movies and series (how many, watches, rewatches, average rating and the favorite), screens, how I watch series, top genres, binge habits and rating spread. All time ends with hours by year. A year ends with the months, a comparison with the year before and "Didn't make the cut".

- **Screens:** a pie of watches on the phone, laptop or both, for Movies or Series.
- **How you watch series:** the share of each watch type (binge, casual, daily, batch, live, background), most used first.

Both count watches: each movie log or season log, rewatches included.

![All time](screenshots/all-time.jpg)

The share button beside the filter makes a Post or Pin of what is showing: the hours watched and the overall average rating, then a part for movies and one for series. Each part has the favorite with its poster and rating, how many were watched and rewatched, the average rating, and how many finished watches were on phone, laptop or both (movies count watches, series count seasons). A year is headed "My 2026" and names its busiest month; All time has no heading.

On a year, "Didn't make the cut" lists what was dropped that year, how far I got and my note, with stopped rewatches listed apart. It shows the latest 8 drops, with a button for the rest. It can be shared as a picture of all drops, movies or series, as a Post or Pin, with no drop rate. A Post shows every drop, 12 to a picture across as many pictures as it takes. A Pin shows up to 20 posters on one; past that, the last tile counts the rest.

![Year in review](screenshots/year-in-review.jpg)

![Didn't make the cut](screenshots/dropped.jpg)

### Rankings

Movies and series ranked best or worst, for all time or one year. Page 1 is the top 10; later pages hold as many as fill the same height, 10 on a phone. The share pictures show the posters and ratings of the top 10 of that list, or under Worst up to 10 rated 5.6 or lower, in order, as a 3:4 Post or a tall 9:16 Pin, with a small teal (or red) line over a big serif "Hall of Fame" or "Hall of Shame". Wide screens show both side by side.

![Rankings](screenshots/rankings.jpg)

### Rewatch

How my ratings changed, on a short 0 to 10 line for each title. One button opens a card, as in Rankings, to filter by what changed and sort by the biggest rise or drop. Each choice shows how many titles it has.

![Rewatch](screenshots/rewatch-stats.jpg)

## Logging and search

- Open a movie or series and tap **Log**. For a series, pick a season, then start it or add it as already watched.
- For a season you have not logged before, the number of episodes is filled in from TMDB and can be changed. A rewatch keeps the number from the earlier watch.
- A new season starts with the device and watch type used last for that show. A new show or a movie starts with the device I saved last on any title (and, for a show, the watch type). Finishing keeps the device it was started on. Editing an old watch does not change what is remembered.
- A review or drop note is kept on the device as I type, so closing the sheet or reloading does not lose it. Opening the same form again brings it back, with **Clear it** to start over. Saving removes the draft.
- Search opens from Home, the Library and **+ Log**. It shows recent searches and recently opened movies and series. From the second letter, results from the whole library appear as I type. A search joins the recent ones when I press search or open a result. Capitals, accents and punctuation do not matter ("spiderman" finds "Spider-Man"), and the box that adds titles to a list matches the same way. When I am signed in, a search that finds nothing offers **Look it up on TMDB**, which opens Add with the search already run. Under other results it is a small "Not here?" link.

## Adding and keeping titles up to date

![Logging](screenshots/logging.jpg)

- **Add:** the **+** on the Library searches TMDB and saves a movie or series.
- **Refresh:** (from TMDB) in the "..." menu at the top right of a title's details (beside the close button on wide screens). The result shows under the top bar and stays until I do something else. It updates things such as runtime, release date, poster and new seasons, and lists what changed. It never touches my title, code, watches or ratings, and seasons never go down.
- **Remove:** (from the library) in the same menu, with a confirm step under the top bar. Only for a title with no logged watches. A copy goes to the database's recycle bin.

## Getting around

The account menu has a **System**, **Light** and **Dark** switch. CinePipe starts dark, and **System** follows the phone or computer.

Wide screens have the menu down the left, with my name and total hours at the bottom, and **Sign out** in the menu that opens from it. The arrow above **About & credits** closes the menu to a strip of icons (hover one to see its name) and opens it again. The device remembers which you chose, and the page keeps its width, centred. Phones have four tabs along the bottom, with **Sign out** and **About & credits** under my photo on Home (my initial if there is no photo).