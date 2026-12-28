# Jaiswal Traders – Customer & Owner Authentication

## Included
- `index.html` – refreshed responsive storefront and authentication UI
- `jaiswal-traders-app.js` – customer sign-up/sign-in, owner role verification, and existing shop workflows
- `supabase-auth-rls.sql` – profile trigger, role helper, RLS policies, and secure customer payment-selection RPC

## Setup
1. In Supabase, open **SQL Editor** and run `supabase-auth-rls.sql`.
2. Deploy `index.html` and `jaiswal-traders-app.js` together in the same web directory. Keep your existing `styles.css`, service worker, manifest, and icon files.
3. In Supabase **Authentication → Providers → Email**, configure email confirmation as desired.
4. Create your owner account from the customer registration form (or through Supabase Auth).
5. In SQL Editor, run the owner promotion statement at the bottom of `supabase-auth-rls.sql`, replacing `owner@example.com` with the exact owner email:
   `update public.profiles p set role = 'owner' from auth.users u where p.id = u.id and lower(u.email) = lower('owner@example.com');`
6. Sign in through the **Owner** tab. Other new accounts remain customers.

## Important
- Do not make owner role selectable in public sign-up. The app intentionally does not offer owner self-registration.
- Review existing database functions (`accept_order_and_reduce_stock`, `reject_order_and_restore_stock`, `track_customer_order`, `get_customer_order_history`, and the `owner_sales_summary` view) to ensure they use appropriate `SECURITY DEFINER`/RLS protections.
- The SQL script replaces existing RLS policies on `profiles`, `products`, `orders`, and `hsn_master` with a restrictive baseline. Back up your database and review any custom policies before running it.
- Existing order rows are not automatically assigned to customer accounts. Only orders created after customer sign-in are linked through `customer_id`.
- The app's public Supabase publishable key is intended for browser use; never put a service-role key in frontend code.
