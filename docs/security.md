# Security

Anyone can look around the app. Only the one account named as owner can change anything.

**Public:** everything in the `app` views, including ratings, reviews, watch dates and devices. Anyone can also copy it using the publishable key, so don't add anything private to a view.

## How it is enforced

- **Views:** visitors and signed-in users can read them, and nothing else.
- **Functions:** every function that changes something checks for the owner first. Visitors can't run them.
- **Visitors:** the one function they can run, `recent_daily_picks`, only reads.
- **The owner:** stored in `app_private.owner`. Don't add `app_private` to the exposed schemas.
- **In the app:** editing and sharing controls are hidden from visitors. That is only for clarity; the database does the protecting.

## Keys

The app uses the publishable key, which is visible in the browser. Never use a secret key or the `service_role` key.

## Re-run and check

> Re-run `sql/app-login.sql` every time you add a view or function in `app`.

Then run `sql/check-access.sql`. The [setup page](setup.md#create-the-owner-account) says what each result should be.
