# Unfazed Backend

Unfazed helps therapists in India run a private practice and gives clients a way to find therapists, book sessions, complete intake, buy packages, and stay in touch. This service stores practice and client data in MongoDB, exposes the REST API used by the React application, and runs a Socket.IO server for chat. See the [frontend setup guide](../unfazed-frontend/README.md) to run the web interface.

## Technology stack

| Tool | Used for |
| --- | --- |
| Node.js and Express 5 | HTTP server, REST routes, and middleware |
| MongoDB and Mongoose | Accounts, availability, sessions, client records, payments, notes, messages, and subscription settings |
| JSON Web Tokens, cookie-parser, and bcryptjs | Session cookies and password hashing |
| express-validator and CORS | Request validation and credentialed access from the configured frontend origin |
| date-fns and date-fns-tz | Scheduling and timezone calculations |
| Socket.IO | Real-time chat |
| Razorpay and PDFKit | Test checkout, payment verification, and PDF invoices |
| Nodemailer | SMTP email notifications |
| dotenv and Nodemon | Local configuration and automatic development restarts |
| Node test runner and mongodb-memory-server | Automated tests with isolated MongoDB instances |

## Set up and run locally

1. Install Node.js 24 with npm. In PowerShell, check the installation with `node -v` and `npm.cmd -v`. On macOS or Linux, use `npm` in place of `npm.cmd`.
2. Start a local MongoDB instance on port `27017`, or provision your own MongoDB Atlas database. For Atlas, create a database user, allow access from your development machine, and use your own connection string with a development database name.
3. From the project root, install the locked dependencies and generate a JWT secret.

   ```powershell
   cd unfazed-backend
   npm.cmd ci
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

4. Create or edit `unfazed-backend/.env`. Use the configuration below for local MongoDB, or substitute your own Atlas URI. Replace the JWT placeholder with the generated value.

   ```dotenv
   PORT=5000
   NODE_ENV=development
   MONGO_URI=mongodb://127.0.0.1:27017/unfazed_dev
   JWT_SECRET=replace_with_generated_secret
   JWT_EXPIRES_IN=7d
   FRONTEND_URL=http://localhost:5173
   ```

5. Optionally populate your development database with demo data. The seed writes to the database selected by `MONGO_URI`, so use a dedicated development database. It creates a published Pro therapist, sample clients and sessions, a package, a payment record, and private and shared notes.

   ```powershell
   npm.cmd run seed
   ```

   In the web app, choose the therapist role and sign in with `dr-sharma@unfazed.demo` and `DemoPass123!`. The demo profile slug is `dr-sharma`.

6. Start the API and keep the terminal open.

   ```powershell
   npm.cmd run dev
   ```

7. In a second terminal, confirm that MongoDB connected and the HTTP server started by checking the health endpoint. Expect `success` to be `true` and `data.status` to be `ok`.

   ```powershell
   Invoke-RestMethod http://localhost:5000/api/health | ConvertTo-Json
   ```

8. Start the frontend in a separate terminal using the [frontend setup guide](../unfazed-frontend/README.md).

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP and Socket.IO port. Defaults to `5000`. |
| `NODE_ENV` | Use `development` for local HTTP. Production session cookies require HTTPS. |
| `MONGO_URI` | Required MongoDB connection string. |
| `JWT_SECRET` | Required secret for signing and verifying tokens. Keep it private. |
| `JWT_EXPIRES_IN` | Account token lifetime. Defaults to `7d`. |
| `FRONTEND_URL` | Exact frontend origin for credentialed HTTP and Socket.IO traffic. Defaults to `http://localhost:5173`. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Set both to valid Razorpay test credentials to exercise checkout. |
| `RAZORPAY_WEBHOOK_SECRET` | Set when testing signed webhook delivery to `POST /api/payments/webhook`. |
| `PLATFORM_FEE_PERCENT` | Percentage used in payment calculations. Defaults to `5`. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | Optional SMTP settings. The port defaults to `587` and the transporter uses implicit TLS on port `465`. |

Leave the Razorpay settings unset for development without checkout. Without SMTP credentials, the backend logs notification events locally. The WhatsApp integration is a stub that records intended notifications.

## API and modules

| Base path | Responsibilities |
| --- | --- |
| `/api/health` | Service status |
| `/api/auth` | Therapist and client registration, sign-in, sign-out, and current account |
| `/api/therapists` | Public directory and profiles, therapist settings, and subscription tiers |
| `/api/scheduling` | Weekly availability, date overrides, public slots, booking, and session status |
| `/api/clients` | Intake and consent, therapist client records, and client portal data |
| `/api/notes` | Private and shared session notes, note templates, and client access to shared notes |
| `/api/chat` | Client chat tokens and message history. Socket.IO handles live messages on the same server. |
| `/api/payments` | Packages, Razorpay orders and verification, webhooks, payment history, and invoice downloads |
| `/api/analytics` | Therapist dashboard metrics and reporting |

Therapist endpoints use an HTTP-only session cookie and check access to practice data. Subscription entitlements control feature availability. Public routes cover published profiles, available slots, booking, intake, and package browsing. The browser uses credentialed requests for account sessions.

## Source layout

- `server.js` connects to MongoDB and starts the HTTP and Socket.IO server. `src/app.js` configures Express.
- `src/routes/`, `src/controllers/`, and `src/middleware/` define endpoints, request handlers, validation, and access checks.
- `src/models/` contains Mongoose schemas. `src/services/` implements scheduling, billing, notes, entitlements, and notifications.
- `src/config/` and `src/sockets/` contain integration configuration and chat socket handling.
- `seeds/` contains demo data. `tests/` covers authentication, security, profiles, scheduling, clients, payments, notes, chat, analytics, and feature access.

## Scripts and tests

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Start the API under Nodemon |
| `npm.cmd start` | Start the API directly with Node.js |
| `npm.cmd run seed` | Populate the configured development database with demo data |
| `npm.cmd test` | Run the automated test suite |

Tests use isolated MongoDB instances rather than the database configured in `.env`. The first run can require internet access to obtain a MongoDB binary if it is missing from the local cache.

## Troubleshooting

- **The server exits before listening.** Check `MONGO_URI` and confirm MongoDB is running. For Atlas, check the database user credentials and network access settings.
- **Port 5000 is already in use.** Set a different backend `PORT`, update frontend `VITE_API_BASE_URL`, and restart both services.
- **Browser requests or chat fail while the health endpoint works.** Match `FRONTEND_URL` to the origin printed by Vite, including the port, and restart the API.
- **Checkout cannot create an order.** Check both Razorpay test credentials. If checkout works but webhook processing fails, verify the webhook URL and signing secret.
