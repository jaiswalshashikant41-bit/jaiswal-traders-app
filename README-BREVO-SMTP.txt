JAISWAL TRADERS — BREVO SMTP SETUP AND DEPLOYMENT NOTES

BREVO SMTP MUST BE CONFIGURED IN SUPABASE; it cannot be activated by static website files. Never put a Brevo SMTP key in this repository or browser JavaScript.

1. In Brevo, verify the sender domain and authenticate its DNS records. Create an SMTP key (not an API key).
2. In Supabase Dashboard, open Authentication -> SMTP Settings / Email provider settings. Enable custom SMTP.
3. SMTP host: smtp-relay.brevo.com
   Port: 587 (STARTTLS)
   Username: the SMTP login shown in Brevo (often the Brevo account/login address)
   Password: the generated Brevo SMTP key
   Sender email: an address on the verified sender domain
   Sender name: Jaiswal Traders
4. Save, then use Supabase Authentication -> Email Templates to review confirmation and password-reset messages.
5. Review Authentication -> Rate Limits and set sensible limits for your plan. Do not disable abuse protection.
6. Test sign-up, confirmation, sign-in, resend confirmation, and password reset using a test address.

MOBILE VALIDATION
Customer sign-up and order placement require exactly 10 digits, first digit 6–9. Browser constraints improve input UX; JavaScript validates before sending. For production-grade enforcement, mirror this validation in a trusted Supabase Edge Function/database constraint.

IMPORTANT REPORTING LIMITATION
Existing app reads owner_sales_summary and order records. Daily/monthly/yearly totals can be derived from timestamped orders, but a reliable historical profit-and-loss report needs immutable item purchase-cost snapshots on every order and an expenses ledger/table. Current order item snapshots contain selling prices only. Do not treat sales as profit or present an invented P&L. Add a secure expenses table and cost snapshots via reviewed Supabase migration before enabling P&L.

DEPLOYMENT
Upload the contents of this folder to the repository root and commit to main. GitHub Pages then serves index.html (customer) and owner.html (owner). Clear/reload the PWA after deployment because the service worker cache version was bumped.
