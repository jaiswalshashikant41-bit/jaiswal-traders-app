JAISWAL TRADERS — FIXED CUSTOMER + OWNER APP PACKAGE

UPLOAD THESE FILES TO THE ROOT OF YOUR GITHUB REPOSITORY (same folder as README):
- index.html (customer app homepage)
- owner.html (separate owner dashboard)
- jaiswal-traders-app.js (shared app logic)

IMPORTANT: Do not rename README-DEPLOYMENT.txt to index.html. The website homepage must be the actual index.html supplied here.

DEPLOYMENT
1. Back up your current GitHub repository.
2. Extract this ZIP on your phone/computer.
3. In GitHub, open the repository and upload/replace index.html, owner.html, and jaiswal-traders-app.js in the repository root.
4. Commit the changes.
5. In Settings > Pages, select Deploy from a branch, branch main, folder /(root), then Save.
6. Wait for the Pages deployment to finish. Open the site and refresh it. If an old blank page remains, clear the browser cache or open in an Incognito tab.

URLS
- Customer app: https://jaiswalshashikant41-bit.github.io/jaiswal-traders-app/
- Owner app: https://jaiswalshashikant41-bit.github.io/jaiswal-traders-app/owner.html

SHOP ADDRESS
Sindhora Bazar, Beside Sindhora Indane Gas Agency Office, Varanasi, Uttar Pradesh 221208, India.

DELIVERY
The app calculates delivery at Rs 50 per road kilometre. Routing uses public geocoding/routing services and is best-effort. Client-side calculation alone is not tamper-proof; production billing should validate the route and amount on a trusted server/Edge Function.

SECURITY
Keep Supabase RLS enabled and do not put service-role keys or private payment credentials in browser code. Owner/customer page separation is not a replacement for database authorization.
