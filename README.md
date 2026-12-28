# Jaiswal Traders

Static web/PWA shop using Supabase.

## HSN management updates

- HSN records load from `public.hsn_master` when an owner session is restored or the owner signs in.
- Use **Refresh HSN records** to reload the table from Supabase.
- Search matches both HSN code and description.
- Manual HSN saves update an existing matching code instead of inserting another row.
- Bulk import accepts CSV or JSON. CSV headers: `hsn_code,description,gst_rate,verified`. `hsn`, `code`, `desc`, `gst`, and `tax_rate` aliases are also accepted. GST defaults to 18 when omitted. Rows with invalid codes, missing descriptions, or invalid GST rates are skipped.
- Import updates an existing HSN code and inserts a new one when not found. Do not run multiple imports simultaneously.

Example CSV:

```csv
hsn_code,description,gst_rate,verified
3209,Water based paint,18,true
3208,Non-aqueous paint,18,false
```

## Supabase setup

1. Open the Supabase project connected in `app.js`.
2. Open **SQL Editor** and run `supabase/migrations/20261228_hsn_import_and_products_description.sql`.
3. Confirm the existing Supabase Row Level Security policies allow authenticated owners to select, insert, and update `hsn_master`, and allow the intended product/order operations. Do not disable RLS or put a service-role key in this browser app.
4. Deploy the project files to the same hosting location, then refresh the site. If a service worker serves an old version, clear the site's cached data or update the service-worker cache version before testing.

The public Supabase publishable/anon key is intended for browser use; database access must be controlled by RLS policies.
