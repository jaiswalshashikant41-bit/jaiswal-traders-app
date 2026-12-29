JAISWAL TRADERS — CUSTOMER + OWNER APP
======================================

APP URLS
Customer: https://jaiswalshashikant41-bit.github.io/jaiswal-traders-app/
Owner:    https://jaiswalshashikant41-bit.github.io/jaiswal-traders-app/owner.html

SHOP
Jaiswal Traders
Sindhora Bazar, Beside Sindhora Indane Gas Agency Office,
Varanasi, Uttar Pradesh 221208, India.

PROJECT FILES
- index.html: customer storefront
- owner.html: separate owner entry page; owner dashboard appears only after owner-role verification
- jaiswal-traders-app.js: shared customer and owner workflows
- styles.css: responsive shared styles
- logo.svg, icon-192.png, icon-512.png: brand and app icons
- manifest.webmanifest: installable web-app settings
- sw.js: versioned service-worker cache

DEPLOY
1. Back up the GitHub repository.
2. Extract this ZIP.
3. Upload ALL extracted project files to the repository root (not inside an extra nested folder).
4. Commit to the main branch.
5. In GitHub Settings > Pages, choose Deploy from a branch, main, /(root).
6. Wait for deployment, then open the customer URL and owner URL above.
7. If an older version remains, close the installed app/browser tab and clear site data/cache, then reopen.

SUPABASE
The browser uses the Supabase publishable key in jaiswal-traders-app.js. This key is intended for browser use; never add a service-role key or private credentials.
Keep Row Level Security enabled. Public sign-up must create customer accounts only. Owner access must be granted manually to the verified owner's profile role in Supabase. The owner page is not a security boundary by itself; database RLS is mandatory.
The app expects the profiles, products, orders, hsn_master tables; owner_sales_summary view; and the RPC functions referenced in jaiswal-traders-app.js. These must match the database schema and policies already configured in your Supabase project. Do not run an unreviewed policy-replacement script over a live database.

ORDER / PAYMENT NOTES
- Customer orders require a signed-in customer account.
- The owner role is checked against the Supabase profiles table.
- UPI handoff/QR generation does not prove payment receipt. The shop must verify payment before marking an order paid.
- Delivery estimate uses ₹50 per road kilometre and public geocoding/routing services. Verify the amount before confirming an order; browser-side calculations are not tamper-proof.

TEST CHECKLIST
[ ] Customer page opens and product list loads.
[ ] Customer can sign up, sign in and sign out.
[ ] Customer details only fill from that customer's own profile.
[ ] Owner account is manually promoted to role='owner' and can sign in at owner.html.
[ ] A non-owner account is denied access to owner dashboard data.
[ ] Owner can add products and manage orders/HSN records.
[ ] Customer can add products to cart and submit an order.
[ ] RLS policies and required RPC functions pass the checks in Supabase.

PRODUCT PHOTOS (UPDATED)
1. In Supabase Dashboard > SQL Editor, run supabase-product-images.sql once.
   It adds products.image_url and creates the public-read product-images bucket.
   Owner-only upload/update/delete policies use profiles.id = auth.uid() and role='owner'.
2. Open owner.html, sign in as the owner, and add a product. Use “Find images on Google”
   to discover a photo, open the image itself and copy its direct HTTPS image address into the
   Product Photography URL field. Preview it, then choose “Import online image to storage”
   to copy a CORS-accessible JPG/PNG/WebP (up to 5 MB) into the public product-images bucket.
   If the image host blocks browser access, save its direct public URL instead. Use a source
   you have permission to publish.
3. Customer catalogue and owner product list both show the saved photo. A missing or
   inaccessible image will not break the product card; the card retains its layout.
4. Re-deploy all files from this folder to the repository root. If the installed PWA
   still shows the previous UI, clear its site data/cache and reopen it.
