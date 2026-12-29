# Jaiswal Traders — Customer and Owner Apps

This is a responsive storefront for customers and a separate owner entry page/dashboard.

## Main files
- `index.html` — customer storefront
- `owner.html` — owner-only dashboard entry page
- `jaiswal-traders-app.js` — shared application logic
- `styles.css` — shared responsive styles
- `logo.svg` — Jaiswal Traders brand mark
- `manifest.webmanifest` and `sw.js` — installable PWA and versioned cache

## Main features in the frontend
- Customer account sign-up, sign-in and sign-out
- Owner sign-in with server-side role lookup from Supabase `profiles`
- Customer product search, category filtering, sorting and cart
- Customer order placement, order tracking and history
- Road-distance delivery estimate
- GST/HSN display and owner HSN management
- Owner product management, order management and sales summary
- UPI intent/QR handoff (payment still requires independent verification)

## Deployment
Upload every file from this ZIP into the root of the GitHub Pages repository. Do not upload the enclosing folder as an extra nested directory. Enable GitHub Pages from `main` and `/(root)`.

Customer URL: https://jaiswalshashikant41-bit.github.io/jaiswal-traders-app/  
Owner URL: https://jaiswalshashikant41-bit.github.io/jaiswal-traders-app/owner.html

## Important
The frontend bundle cannot prove that your live Supabase tables, RLS policies, views or RPC functions are correct. Review `README-auth-setup.txt` before live orders. Never place a service-role key or private database credentials in frontend code.


See README-BREVO-SMTP.txt for Brevo SMTP setup and reporting data requirements. Customer registration/order phone fields enforce 10-digit Indian mobile format. Paint-shop background artwork is included in paint-shop-background.png.
