# RentLoop

RentLoop is a community rental marketplace with one shared registration and login flow, a common member dashboard, MongoDB-backed listings and rental requests, and server-enforced admin permissions.

## Run in VS Code

1. Install Node.js and MongoDB, and make sure the MongoDB service is running locally.
2. Open this folder in VS Code.
3. If `backend\.env` does not already exist, create your local environment file:

   ```powershell
   if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
   ```

4. Open `backend\.env`. Keep `MONGODB_URI=mongodb://127.0.0.1:27017/RentLoop` for a local MongoDB instance. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to the initial admin's login credentials; the password must have at least 12 characters. Replace `JWT_SECRET` with a random value of at least 32 characters. To generate one:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

5. Install dependencies:

   ```powershell
   Set-Location backend
   npm install
   ```

6. Start the API and frontend server. On startup, RentLoop creates or synchronizes the configured admin account and idempotently seeds 15 Admin-owned sample products:

   ```powershell
   npm run dev
   ```

7. Open [http://localhost:3000](http://localhost:3000). The Express server serves the frontend and API; no separate frontend server is needed.

## Admin login

Set these values in `backend\.env` before starting the server:

```powershell
ADMIN_EMAIL=rentloop-admin@yourdomain.com
ADMIN_PASSWORD=replace-with-a-unique-password-at-least-12-characters
```

RentLoop creates the admin account on startup if the configured email is not in MongoDB. If that email already belongs to a member, the backend promotes that account and applies the configured password. The password is hashed using bcrypt before it is stored. Changing these environment values takes effect the next time the server starts. Public registration always creates a normal member, and the login form is shared by admins and members.

The sample products cover all eight categories and are upserted by stable keys, so server restarts do not create duplicates. The seed command can also be run manually with `npm run seed:products` from `backend`. Sample cards identify their admin owner as “RentLoop Admin”; user listings display the registered owner's actual name.

## Password reset email

Configure SMTP in `backend\.env` before using password recovery:

```text
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
SMTP_FROM=RentLoop <no-reply@example.com>
```

Use the SMTP credentials supplied by your email provider. For port 465 set `SMTP_SECURE=true`; for submission port 587 use `false`. The login page's “Forgot Password?” link sends a one-time link to the address on file. Reset links expire after 15 minutes, are stored only as SHA-256 hashes, and can be used once. Until SMTP is configured, password-reset requests report that email delivery is unavailable.

## Booking, test payments, and returns

Rent requests create a booking and a pending payment record in MongoDB. The owner or an Admin must approve the booking before its renter can run the payment simulation. RentLoop currently supports **test mode only**: it never collects card details or contacts a payment provider, and the UI explicitly says that no money is charged. The “approved” or “declined” test outcome is only a simulation. Admins can record test refunds, which also do not move funds.

Set `PAYMENT_MODE=test` (the default) and optionally `SECURITY_DEPOSIT_AMOUNT=25` in `backend\.env`. The deposit is stored with each booking so future configuration changes do not alter its checkout summary. A successful test simulation activates the booking and marks the listing unavailable. The renter can request a return; an Admin reviews it, then marks the checked item returned to reopen its listing. Active rentals past their expected return date are shown as overdue.

## Included features

- Shared registration, login, profile editing, password changes, and logout.
- Email-verified password reset with SMTP, short-lived one-time tokens, bcrypt password hashing, and rate-limited reset endpoints.
- Password hashing with bcrypt and short-lived, signed JWT authentication.
- Browse/search/filter/sort 15 database-seeded listings; create, edit, and remove your own listings.
- Rental requests with inclusive date and price calculation, overlap checks, owner/Admin approval or decline, cancellation, and rental history.
- Booking-linked test-mode payment records, transaction references, optional deposits, payment history, and Admin test-refund tracking.
- Rental return requests, Admin approval/rejection, returned-item tracking, availability updates, and overdue indicators.
- One responsive dashboard for every member, with backend-protected Admin management for accounts, listings, bookings, payments, and returns.
- Categories: Furniture, Electronics, Fashion, Books, Sports Equipment, Musical Instruments, Rooms and Properties, and Event Supplies.

Product listings and sample listings are stored in MongoDB. Product photos are supplied as image URLs. The landing-page photography, Bootstrap assets, icons, and fonts load from external CDNs.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET/PATCH /api/auth/me`
- `GET/POST /api/products`, `GET/PATCH/DELETE /api/products/:id`, `GET /api/products/mine`
- `GET/POST /api/rentals`, `PATCH /api/rentals/:id/status`
- `GET /api/payments/config`, `GET /api/payments`, `POST /api/payments/:rentalId/simulate`, `GET /api/returns`, `POST /api/returns/:rentalId`
- Admin-only: `/api/admin/users`, `/api/admin/products`, `/api/admin/rentals`, `/api/admin/payments`, `/api/admin/returns`, `/api/admin/activity`
- `GET /api/health`

`backend/.env` is local-only and ignored by Git. Set `FRONTEND_URL` to the exact browser origin when hosting the frontend separately.

## Workflow smoke test

1. Register a normal account from `register.html` and sign in from the common `login.html`.
2. Sign in as the configured Admin using the same login page and confirm the same `dashboard.html` loads with a Management link.
3. Open Browse rentals and confirm the 15 seeded items and “RentLoop Admin” sample owner label. Use any other account's product or a sample item to request dates.
4. As the listing owner or Admin, approve the request from My rental requests or Management → Bookings.
5. As the renter, use **Test payment** and choose the simulated approval or decline. Review the result under Payments & returns; no real charge occurs.
6. For a simulated successful payment, use **Request return** in the booking list. As Admin, approve it and then select **Mark returned** under Management → Returns. Confirm the item becomes available again.
7. Test admin authorization by requesting an `/api/admin/...` route with a normal user's token; the backend must return `403`.
