# Marée Yacht Marketplace

A full-stack yacht sales and rental marketplace built with React/Vite, Express, and SQLite. Visitors browse worldwide yacht listings, request rentals, make purchase offers, and track transactions from their account. Administrators manage listings, customers, offers, bookings, storefront content, and manually verified Bitcoin payments.

## Run locally

```bash
npm install
npm run dev
```

The storefront runs on port **5180** and the API on **5174**. Vite proxies `/api` requests to the API.

Production:

```bash
npm run build
npm run start
```

Run the backend tests with `npm test --workspace server`.

## Customer website

- `/` — yacht-focused homepage
- `/yachts` — worldwide yacht collection
- `/yachts/:slug` — yacht specifications, gallery, purchase options, offers, and rental booking
- `/about`, `/faq`, `/contact` — public information pages and contact form
- `/dashboard` — customer activity overview
- `/dashboard/orders` — purchase and rental status, payment progress, and next steps
- `/dashboard/settings` — account settings

Rental pricing and availability are recalculated by the server. Rental dates use an end-exclusive range; only confirmed bookings block overlapping dates. A customer payment report does not confirm receipt. Purchase offers are separate from reservations and do not complete a sale.

The included yacht listings are sample content. Verify specifications, availability, pricing, images, and image usage rights before publishing real listings. New rental listings use the shared $7,000–$20,000 premium charter range only until each yacht's confirmed daily rate is entered in the admin console.

## Admin and transactions

Sign in at `/admin` using the account configured with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The protected console has sections for **Orders/Bookings, Yachts, Customers, Storefront, and Messages**. Admins can create and edit yacht listings, publish or hide them, review offers, manage transaction milestones, and configure deposits and cancellation terms.

Purchase and rental transactions start as awaiting payment. The default deposit settings are 10% for purchases and 30% for rentals; admins can configure either to a percentage from 1–100%. The remaining balance is arranged separately with the yacht specialist. Rental booking records retain their dates and a snapshot of the cancellation policy and Bitcoin payment address.

Payment status is distinct from deal status. Customers can report that they sent Bitcoin, but an administrator must verify receipt and confirm payment manually. Rental dates become confirmed only after admin payment confirmation. Purchase transactions proceed through reservation, survey, documentation, and handover; an accepted offer alone does not reserve or sell a yacht. Do not treat the application as an escrow or Bitcoin wallet.

The existing Bitcoin payment configuration remains the single source of truth. Admins can update its receiving address in the console; new transactions snapshot the address while existing transaction instructions remain unchanged. **Before enabling live payments, verify that the configured address is the intended receiving wallet.** The app does not detect payments or automatically process refunds. It never requests private keys or seed phrases.

## API overview

- `GET /api/yachts` and `GET /api/yachts/:slug` — public listings, details, and filters
- `GET /api/yachts/:slug/availability` and `GET /api/yachts/policies` — rental availability and public payment/cancellation policies
- `POST /api/yacht-deals` — authenticated purchase or rental request with server-side price calculation
- `GET /api/yacht-deals` and `POST /api/yacht-deals/:id/report-payment` — customer transaction history and payment report
- `POST /api/yacht-offers` and `GET /api/yacht-offers` — customer offers and offer history
- `/api/admin/yachts`, `/api/admin/yacht-deals`, and `/api/admin/yacht-offers` — protected listing, transaction, and offer management
- `GET|PUT /api/admin/payment-info` — existing Bitcoin receiving-address configuration
- `GET|PUT /api/admin/yacht-settings` — deposit and rental cancellation policy

Signed cookie sessions and CSRF checks protect state-changing requests; admin endpoints require the existing administrator role. Admin-uploaded yacht photos use the configured persistent catalog/image storage when available, or local `server/data/yacht-images` in development.

## Deploy to Render

The included `render.yaml` configures one Node web service. Set `ADMIN_EMAIL`, a strong `ADMIN_PASSWORD`, and an `APP_SECRET` of at least 32 characters before production deployment. SQLite data outside the persistent catalog can be lost when an ephemeral service restarts or redeploys, so use persistent hosting/storage and backups before handling real customer accounts or bookings.

### Persisting listing edits and images with Supabase

1. Create a Supabase project and run `server/supabase.sql` in its SQL Editor.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the server environment. Keep the service-role key secret and out of browser code/source control.
3. Keep `SUPABASE_PRODUCT_IMAGE_BUCKET` set to `product-images`.
4. Redeploy after setting the environment values.

The shared catalog storage keeps product/yacht catalog changes and uploaded images across service restarts. Customer accounts, bookings, offers, messages, and other SQLite data still need persistent database storage and backups.

## Database

SQLite is stored at `server/data/site.db` by default. Back it up while the server is stopped. Production uploads require configured persistent image storage; the server rejects uploads rather than silently saving files to ephemeral storage.
