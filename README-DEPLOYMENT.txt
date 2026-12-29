JAISWAL TRADERS — CUSTOMER + OWNER APP UPDATE

FILES
- customer.html: customer storefront entry point (browse, customer authentication, cart, orders).
- owner.html: separate owner dashboard entry point.
- jaiswal-traders-app.js: shared application logic.
- jaiswal-traders-index.html: customer storefront copy for the existing GitHub Pages homepage.

SHOP START ADDRESS
Sindhora Bazar, Beside Sindhora Indane Gas Agency Office, Varanasi, Uttar Pradesh 221208, India.

DELIVERY
- Fixed rate in application: Rs 50 per road kilometre.
- Distance is calculated from the shop address to the customer's entered address using Nominatim geocoding and the public OSRM driving-route service.
- The distance field is read-only; owner UI does not provide a delivery-rate editor.
- Road routing/geocoding depends on third-party public services and internet availability. Public endpoints are best-effort and have usage policies; for a production/high-volume shop, use a paid routing provider or your own routing service.
- IMPORTANT SECURITY: client-side code alone cannot enforce an unchangeable delivery charge. A technically skilled user can alter browser requests. For tamper-resistant billing, add a Supabase Edge Function/server-side route calculation and validate the delivery charge before inserting orders. Do not treat client calculated charges as a security boundary.

DEPLOYMENT
1. Back up the GitHub repository and Supabase database.
2. Upload jaiswal-traders-app.js and jaiswal-traders-index.html to the repository root, replacing the old copies.
3. Upload owner.html to the repository root.
4. GitHub Pages homepage remains index.html. If your repo homepage is index.html, copy the contents of jaiswal-traders-index.html into index.html (or rename the customer file to index.html).
5. Customer storefront: https://YOUR-GITHUB-PAGES-SITE/ (or /customer.html).
6. Owner dashboard: https://YOUR-GITHUB-PAGES-SITE/owner.html. Share this URL only with the owner.
7. In Supabase, keep owner role restricted to the manually promoted owner account. Customer accounts remain role=customer.
8. Test address routing with multiple real addresses before accepting paid orders. Confirm route distance manually; route services can return different paths.

SEPARATION NOTE
Customer and owner have separate entry pages and separate page visibility. Both still use the same Supabase project and shared JavaScript. Security must continue to be enforced by Supabase RLS, not by hiding a page.

This package does not change your Supabase schema or SQL policies.
