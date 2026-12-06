# Unfazed Frontend

Unfazed is a therapy-practice management platform for therapists in India and their clients. Therapists can publish a profile, manage availability, bookings, client records, clinical notes, messages, packages, payments, and practice analytics. Clients can browse published profiles, book sessions, submit intake information and consent, purchase packages through Razorpay test checkout, and use a portal for their appointments, shared notes, and conversations.

This folder contains the web interface. The [backend setup guide](../unfazed-backend/README.md) covers the Express API, MongoDB, and optional integrations.

## Technology stack

| Tool | Used for |
| --- | --- |
| React 19 and Vite 8 | UI, development server, and production build |
| Tailwind CSS 4 | Styling and responsive layouts |
| React Router | Public pages, client pages, and protected therapist routes |
| Axios | Requests to the Express API with session cookies |
| React Hook Form | Form state and validation |
| React Big Calendar, date-fns, and date-fns-tz | Scheduling and date/time handling |
| TipTap | Rich-text editing for clinical and shared notes |
| Socket.IO client | Real-time chat |
| Recharts | Practice analytics charts |
| Razorpay Checkout | Test-mode package payments |
| Oxlint | Static checks |

## Set up and run locally

Run the commands in PowerShell from the project root unless a step specifies otherwise. Use Node.js 24 and npm. You can check both with `node -v` and `npm.cmd -v`. On macOS or Linux, use `npm` in place of `npm.cmd`.

1. In the first terminal, complete the [backend setup](../unfazed-backend/README.md). Keep the backend running on port `5000` and confirm that [the health endpoint](http://localhost:5000/api/health) returns `status: "ok"` under `data`.
2. In a second terminal, install the frontend dependencies and create the local configuration. If `.env` already exists, edit it directly.

   ```powershell
   cd unfazed-frontend
   npm.cmd ci
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

3. Set `VITE_API_BASE_URL=http://localhost:5000/api` in `.env`. Clear the example `VITE_RAZORPAY_KEY_ID` value if you are skipping checkout. For payment testing, the API normally returns the public key ID with the order. `VITE_RAZORPAY_KEY_ID` is a fallback for that public key. Vite exposes `VITE_*` values to the browser, so keep database credentials, JWT secrets, and the Razorpay key secret in the backend environment.
4. Start Vite and open [http://localhost:5173](http://localhost:5173).

   ```powershell
   npm.cmd run dev
   ```

5. Use **Register** to create a therapist or client account. If you ran the optional backend seed, sign in as a **therapist** with `dr-sharma@unfazed.demo` and `DemoPass123!`. Visit **Therapists** to see the seeded profile. With a fresh database and no seed, publish a therapist profile from the dashboard before testing directory and booking flows.

## Pages and routes

| Audience | Routes and features |
| --- | --- |
| Public | `/` for the landing page, `/therapists` for the directory, and `/:slug` for a published therapist profile |
| Accounts | `/register` and `/login` for therapist and client accounts |
| Client workflows | `/:slug/book` for booking, `/:slug/intake` for the intake and consent form, and `/:slug/pay` for packages and checkout |
| Client portal | `/portal` and `/portal/:slug` for the portal and therapist-specific entry |
| Therapist workspace | `/dashboard` with Schedule, Clients, Notes, Messages, Payments, Analytics, Profile, and Settings |

Replace `:slug` with a therapist’s profile slug, for example `dr-sharma` for the seeded profile.

## Source layout

- `src/pages/` contains the public, authentication, client, and therapist screens.
- `src/routes/` and `src/layouts/` define navigation and page layouts.
- `src/context/`, `src/hooks/`, and `src/api/` handle shared auth state, feature access, and requests.
- `src/components/` contains reusable UI, chat, profile, and note editor components.
- `public/` contains static images and icons. Vite writes production assets to `dist/`.

## Build, lint, and preview

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Start the development server with hot reload |
| `npm.cmd run lint` | Run Oxlint |
| `npm.cmd run build` | Generate the production build in `dist/` |
| `npm.cmd run preview` | Serve the last production build for a local check |

Set the API URL before building for another environment. Configure the static host to serve `index.html` for client routes so direct links and refreshes work. When testing Vite preview, add its displayed origin by setting the backend `FRONTEND_URL` to that origin (normally `http://localhost:4173`) and restarting the API.

## Troubleshooting

- **The API is unreachable.** Check the backend health URL, confirm `VITE_API_BASE_URL` ends with `/api`, and restart Vite after changing `.env`.
- **Sign-in or chat fails when Vite chooses a different port.** Set backend `FRONTEND_URL` to the exact origin shown by Vite, then restart the backend. Use `localhost` consistently for the frontend and API so session cookies work as expected.
- **The directory is empty or there are no bookable slots.** Publish a profile and configure the therapist’s availability, or use the demo seed to populate a published profile.
- **Checkout fails.** Configure valid Razorpay test credentials in the backend and make sure the browser can load Razorpay Checkout.
