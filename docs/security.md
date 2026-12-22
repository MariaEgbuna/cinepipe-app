# Security

Visitors can look at the Library and Rankings. Only the one account named as owner can read the rest or change anything.

**Public:** the three `guest_` views: title details and my ratings, with the year each was first rated. Anyone can copy them using the publishable key, so don't add anything private to them.

**Private:** reviews, watch dates, devices, statuses, progress, stats, lists and Today's Pick.

## How it is enforced

- **Guest views:** visitors can read these and nothing else.
- **Other views:** each one has an owner check, so it returns nothing to anyone else.
- **Functions:** visitors can't run any. Every function that changes something checks for the owner first.
- **The owner:** stored in `app_private.owner`. Don't add `app_private` to the exposed schemas.
- **In the app:** screens and controls are also hidden from visitors. That is only for clarity; the database does the protecting.

## Keys

The app uses the publishable key, which is visible in the browser. Never use a secret key or the `service_role` key.

## Re-run and check

> Re-run `sql/app-login.sql` every time I add or change a view or function in `app`, and after re-running `app-views.sql` or `app-lists.sql`.

Then run `sql/check-access.sql`. The [setup page](setup.md#create-the-owner-account) says what each result should be.
