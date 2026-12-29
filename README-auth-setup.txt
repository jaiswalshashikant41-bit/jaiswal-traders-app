JAISWAL TRADERS — CUSTOMER + OWNER AUTHENTICATION
===================================================

This project uses Supabase Auth. Public sign-up creates customer accounts only.
Owner access is granted manually in the Supabase profiles table.

OWNER SETUP
1. Create/sign in to the intended owner account through Supabase Auth.
2. Confirm the owner account exists in Authentication > Users.
3. In SQL Editor, promote only that exact account (replace the email below):

   update public.profiles p
   set role = 'owner'
   from auth.users u
   where p.id = u.id
     and lower(u.email) = lower('YOUR-OWNER-EMAIL@example.com');

4. Open owner.html and sign in using that account.
5. Confirm that a normal customer account cannot see the owner dashboard.

DATABASE OBJECTS EXPECTED BY THE FRONTEND
Tables:
- profiles (id, role, full_name, phone)
- products (id, name, brand, description, price, purchase_price, stock, active, hsn_code, gst_rate, hsn_verified, created_at)
- orders (customer_id, customer_name, phone, address, items, total, gst_amount, cgst_amount, sgst_amount, igst_amount, delivery_km, delivery_charge, total_amount, status, payment fields, created_at)
- hsn_master (id, hsn_code, description, gst_rate, verified, active)

View:
- owner_sales_summary (total_sales, today_sales, monthly_sales, total_orders, pending_orders, accepted_orders, rejected_orders)

RPC functions used by the app:
- accept_order_and_reduce_stock
- reject_order_and_restore_stock
- set_customer_order_payment
- track_customer_order
- get_customer_order_history

IMPORTANT DATABASE SAFETY
This ZIP does not include a verified migration for your live Supabase schema. Do not paste a generic policy-replacement script into a production database.
Keep RLS enabled and review policies/grants for every table, view and RPC listed above. A customer must read only their own orders; only an owner-role account may manage products, HSN records and all orders. Customer sign-up must never be able to set role='owner'.
Review all SECURITY DEFINER functions for a fixed search_path and appropriate authorization checks. Ensure order acceptance and stock deduction happen atomically.
The frontend publishable/anon key is public by design. Never expose a service-role key or database password.
