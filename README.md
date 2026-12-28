# Jaiswal Traders — source fixes

This package contains source-level fixes based on the uploaded project.

## Changes made
- Fixed the out-of-stock cart check so it applies even when the cart is empty.
- Prevented adding more copies of a product than the stock currently shown by the app.
- Disabled the catalogue button for products with no stock.
- Removed checkout debug alerts that exposed purchase-cost data on screen.
- Removed purchase cost from the customer-facing order item payload.
- Validated purchase price before saving a product.
- Corrected delivery-charge updates so the final amount includes product subtotal, GST, and delivery.
- Centralized cart subtotal/GST/delivery calculations and rounded line GST consistently.
- Declared the current order ID explicitly and guarded payment selection.
- Corrected PWA icon paths to match the icon files actually present in the repository.
- Bumped the service-worker cache version so clients can receive the changed files.
- Removed the duplicate Supabase library include.
- Improved small-screen layout and keyboard focus styles.
- Updated owner workspace copy to reflect Supabase authentication already present in the app.

## Important limitations
These changes do not verify or modify your live Supabase database. The following still require database-side review and testing:
- Row Level Security (RLS) policies for products, orders, and HSN records.
- The `accept_order_and_reduce_stock` and `reject_order_and_restore_stock` RPC functions.
- The `track_customer_order` and `get_customer_order_history` RPC functions.
- The `owner_sales_summary` view and its access policy.
- Database constraints, column types, triggers, and race-safe stock deduction.
- UPI payment verification. A UPI deep link or QR code does not prove that payment was received. The owner must verify the bank/UPI receipt or use a verified payment gateway webhook before marking an order paid.

## Deployment
1. Keep a backup of the current GitHub repository.
2. Extract this ZIP and replace the matching project files in the repository.
3. Commit and push the changes to GitHub.
4. Wait for GitHub Pages deployment to complete.
5. Reopen the app and hard-refresh it. The service-worker cache version was bumped to v4.
6. Test with a non-critical sample product/order before using it for live transactions.

## Security
- The Supabase publishable/anon key in a browser app is expected to be public. Its safety depends on correct RLS policies.
- Never put a Supabase service-role key, database password, or private payment credentials in browser code or GitHub.
- Do not assume the customer tracking RPC is safe until its SQL implementation and grants have been reviewed.
