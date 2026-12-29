JAISWAL TRADERS - SEPARATE PAGE NAVIGATION

Customer app
- Customer account page is the landing page.
- After customer sign-in, navigation opens Shop, My Cart, Checkout, and My Orders & Tracking.
- Customer navigation is hidden in the owner app.

Owner app
- Owner sign-in remains protected by the Supabase profiles.role = 'owner' check.
- After successful owner verification, navigation opens Overview, Products & Stock, HSN & GST, Orders, and Delivery & Settings.
- Owner navigation is hidden in the customer app.

Deployment
1. Extract this ZIP.
2. Upload the CONTENTS of jaiswal-traders-app-main to the root of the GitHub repository, replacing existing files.
3. Commit to main and wait for GitHub Pages to deploy.
4. Close the installed PWA fully and reopen it. If an old version persists, clear the site's cached data in Chrome.

Notes
- This update organizes existing controls into separate pages and preserves their IDs so existing application handlers continue to work.
- It does not activate Brevo SMTP. SMTP credentials must be configured in Supabase Authentication settings and must never be added to frontend files.
- Daily/monthly/yearly sales analytics, accounting-grade profit/loss, expenses, and dedicated accepted/rejected order reports require additional database schema and tested query logic. They are not represented as completed in this navigation-only update.
