# Security

The app is private. It needs a sign-in, and the database returns data only to the one account named as owner.

## How it is enforced

- **Views:** every view in `app` has an owner check, added by `sql/app-login.sql`.
- **Functions:** each logging function checks for the owner before changing anything.
- **Public access:** removed. Visitors who aren't signed in can read and run nothing in `app`.
- **The owner:** stored in `app_private.owner`. Don't add `app_private` to the exposed schemas.
- **In the app:** a signed-in account that isn't the owner sees a message. That is only for clarity; the database does the protecting.

## Keys

The app uses the publishable key, which is visible in the browser. Never use a secret key or the `service_role` key.

## Re-run and check

> Re-run `sql/app-login.sql` every time you re-run `app-views.sql`, or add or change a view in `app`. Otherwise a view can be left without its owner check.

Then run `sql/check-access.sql`. The [setup page](setup.md#create-the-owner-account) says what each result should be.
