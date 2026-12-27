# jaiswal-traders-app

## Fix Supabase products.description error

If the app displays `Could not find the 'description' column of 'products' in the schema cache`,
run the SQL in `supabase/migrations/20261228_add_products_description.sql` in the Supabase
Dashboard under SQL Editor. This adds the missing nullable text column and asks PostgREST
to reload its schema cache. Existing product rows are preserved.

After running the SQL, wait briefly and reload the app. If the error remains, check that the
app is connected to the same Supabase project where the SQL was run.
