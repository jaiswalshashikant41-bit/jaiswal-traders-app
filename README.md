# Jaiswal Traders – HSN dropdown fix

This update improves HSN loading and dropdown diagnostics. It fetches HSN rows without relying on the `active = true` database filter, then filters inactive rows in the browser. It accepts boolean `true`, string `"true"`, or numeric `1` for verified records, and displays a useful message if Supabase rejects the read. The service-worker cache version is bumped so browsers fetch the updated app.js.

## Deploy
1. Extract this ZIP.
2. Upload/replace the project files in the GitHub repository used by GitHub Pages.
3. Commit the changes and wait for the Pages deployment to finish.
4. On the phone, open the site, refresh it, or clear the site's cached data if the old version remains.
5. Log in to Owner and click **Refresh HSN records**.

No database rows are deleted or modified by this code update. Keep Supabase RLS enabled and use a SELECT policy appropriate for your app. Never put a Supabase service-role key in browser code.
