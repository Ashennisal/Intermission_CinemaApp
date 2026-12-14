# Intermission Cinema App

Intermission is a cinema booking application with a React Native/Expo client and an Express API. Customers can browse movies, view showtimes, book seats, review movies they have watched, and suggest movies. Administrators can manage movies and showtimes, respond to feedback, and review suggestions.

For now, run the frontend and API locally. Supabase is used only for the PostgreSQL database; hosting the app is out of scope until later.

## Technology

- **Frontend:** React Native 0.88, Expo 58, React Navigation; supports web and native Expo targets.
- **Backend:** Node.js, Express 5, CommonJS REST API, with interactive Swagger UI documentation.
- **Database:** Supabase-hosted PostgreSQL, accessed by the backend with the `pg` driver and SQL. The project does not use Prisma, EF Core, SQLAlchemy, Supabase Auth, or the Supabase JavaScript client.
- **Authentication:** The API hashes passwords with bcrypt and issues JWTs. The backend, not the frontend, connects to PostgreSQL.

## Repository layout

```text
Intermission_CinemaApp/
├── README.md
├── backend/
│   ├── .env.example             # Backend environment-variable template
│   ├── package.json
│   ├── schema.sql               # Canonical PostgreSQL tables, constraints, and indexes
│   ├── server.js                # Express API entry point (port 5000 by default)
│   ├── config/
│   │   ├── database.js          # PostgreSQL connection pool
│   │   └── db.js                # Applies schema.sql and optionally seeds a dev admin
│   ├── controllers/             # Request handling and SQL for each feature
│   ├── middleware/
│   │   └── auth.js              # JWT authentication and admin authorization
│   ├── routes/                  # REST endpoint definitions
│   ├── scripts/
│   │   ├── findDuplicateEmailsCase.js
│   │   ├── importMongoToPostgres.js
│   │   └── wipeDatabase.js
│   └── utils/                   # Booking snapshots, seat availability, showtime timing
└── frontend/
    ├── .env.example             # Expo API URL template
    ├── App.js                   # App providers and root navigator
    ├── app.json                 # Expo configuration
    ├── package.json
    └── src/
        ├── api/                 # Axios API client
        ├── context/             # Authentication state
        ├── navigation/          # User/admin navigation
        ├── screens/
        │   ├── admin/
        │   ├── auth/
        │   ├── bookings/
        │   ├── feedback/
        │   ├── movies/
        │   ├── showtimes/
        │   └── suggestions/
        └── utils/
```

`node_modules/`, Expo's `.expo/` cache, and local `.env` files are omitted from this tree. The `.env` files are ignored by Git; commit only the `.env.example` templates.

## PostgreSQL schema

The canonical schema is [backend/schema.sql](backend/schema.sql). The backend runs this idempotent SQL during startup, so a new Supabase database gets the required tables and indexes. You can also review or run the same file in Supabase SQL Editor. Preserve the quoted, case-sensitive column names and data types as written.

| Table | Purpose and important columns |
|---|---|
| `users` | Accounts: `_id` (text primary key), name, unique case-insensitive email, bcrypt password hash, role (`user` or `admin`), timestamps. |
| `movies` | Catalog entries: title, genre, duration, media type (`movie` or `series`), optional release date/description/poster, status, trending flag, soft-delete timestamp. |
| `showtimes` | Screening schedule: `movie` references `movies._id`; date/time, screen number, total and available seats. Displayed availability is recalculated from confirmed bookings. |
| `bookings` | User bookings: `user` references `users._id`; `showtime` references `showtimes._id`; seat array, price, status, and movie snapshot fields used for booking history. A deleted showtime sets the booking's `showtime` to null. |
| `feedbacks` | Movie reviews: user and movie references, 1–5 rating, comment, and a JSONB `adminReply` object. |
| `suggestions` | User movie requests: title, description, vote count, voter ID array, and pending/approved/rejected status. |

Primary keys are text rather than PostgreSQL UUID columns so existing MongoDB ObjectId strings can be retained during import. Foreign keys and indexes are defined in the SQL file.

## API areas

The Express API mounts these route groups under `/api`:

- `/auth` — registration and login.
- `/movies` — public movie catalog and admin movie management.
- `/showtimes` — public screening schedules and admin scheduling.
- `/bookings` — seat availability, booking history, cancellations, and watched movies.
- `/feedback` — movie reviews, average ratings, and admin replies.
- `/suggestions` — movie requests, voting, and admin review.

Interactive API documentation is available at `http://localhost:5000/api-docs` while the backend is running. It documents the local API, request shapes, JWT authorization, and admin-only operations.

### Roles and access

- Public registration always creates a `user` account; a client cannot choose `admin` in its request.
- Logging in returns a JWT that includes the account role. The frontend displays the user or admin navigation based on that role.
- Movie and showtime changes, all-booking access/deletion, feedback replies, and suggestion administration require an admin JWT.
- Users can view and update their own bookings and feedback. Requesting another user's booking returns `403`.
- For local development, the first startup seeds `admin@cinema.local` with password `admin123` if the database has no admin. Change these via `SEED_ADMIN_*` in `backend/.env` if needed. Do not rely on the development defaults outside a private local setup.

### Adding movies

Sign in with an administrator account to see the **Add Title** tab. Enter a title, genre, and duration; release date, description, poster URL, and status are optional. Submitting the form writes the entry to the PostgreSQL `movies` table through the API. TV series can be listed for browsing, but cannot have cinema showtimes or bookings. Returning to the catalog refreshes the list. Public registrations are customer accounts and cannot add or edit entries.

To fill a local database with the 23 sample films and their cover images, run `npm run seed:movies` from `backend` after setting `DATABASE_URL`. The script can be run again safely: it skips titles already in the database and never changes existing movie entries. These are sample cinema listings, so an administrator still needs to add showtimes before customers can book them. Cover images are loaded from their external hosts and require an internet connection.

### Slideshow and online playback

The home screen rotates through trending movies with wide backdrop images. Administrators can add a **Wide backdrop image URL** when creating or editing a movie. The app uses a poster if a backdrop is unavailable.

The app also has a video player for HTTPS MP4 or HLS streams. Administrators can enter a **Watch online** URL for a movie they have permission to show. Only signed-in users can request the configured playback URL, and the public movie catalog exposes only whether playback is available. The sample films have no video URLs, so they remain catalog entries until authorized media is provided. A plain media URL is suitable for a prototype; a commercial service would also need licensed distribution rights, protected hosting, access rules, and often DRM. Do not put private storage credentials in the URL field.

## Environment files

Create local files from the examples if they do not already exist:

```powershell
if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
if (-not (Test-Path frontend\.env)) { Copy-Item frontend\.env.example frontend\.env }
```

Set values in `backend/.env`:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Supabase PostgreSQL connection string. Get the value from the Supabase project dashboard; the example is only a placeholder. |
| `DATABASE_SSL` | Keep `true` for Supabase. |
| `JWT_SECRET` | Long, unique secret used to sign API tokens. |
| `PORT` | API port; defaults to `5000`. |
| `NODE_ENV` | Use `development` locally. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` | Optional first-admin account settings. In development, the backend has fallback credentials (`admin@cinema.local` / `admin123`); set your own if you want a different local admin. |
| `MONGO_URI` | Optional, temporary source connection string used only by the MongoDB import script. |

Set `frontend/.env` to `EXPO_PUBLIC_API_URL=http://localhost:5000/api` for local development. **Never put `DATABASE_URL`, a database password, or other server credentials in the frontend environment file or commit a real `.env` file.**

## Create and connect a Supabase database

1. Create a Supabase project and wait for its PostgreSQL database to finish provisioning.
2. In the Supabase dashboard, open **Project Settings → Database → Connection string**. Choose a connection option supported by your network and copy the PostgreSQL URI. Replace the placeholder `DATABASE_URL` in `backend/.env` locally. Do not send the URI or password to Gemini or commit it.
3. Keep `DATABASE_SSL=true`. The application uses the backend's `pg` connection pool; it does not need a Supabase anon key or service-role key.
4. Start the API. It connects to PostgreSQL, applies `backend/schema.sql`, and then listens on the configured port:

   ```powershell
   Set-Location backend
   npm install
   npm run dev
   ```

5. Confirm the startup output says PostgreSQL connected and the server is listening. Open `http://localhost:5000/`; the API health response is `Cinema API running`.
6. Open `http://localhost:5000/api-docs` for the interactive Swagger UI. Use the `POST /api/auth/login` operation to obtain a JWT, then click **Authorize** and enter the token to try protected endpoints.

The API connects directly to PostgreSQL from the backend. Keep the database URI server-side; do not expose it in browser or mobile code. The app implements its own JWT authorization rather than using Supabase Auth.

## Run the frontend

In another terminal:

```powershell
Set-Location frontend
npm install
npm run web
```

Expo prints the local web URL (usually `http://localhost:8081`).

### Test on a phone

1. Start the backend on your computer and find its Wi-Fi IPv4 address with `ipconfig`.
2. In the ignored `frontend/.env`, set `EXPO_PUBLIC_API_URL=http://<computer-ip>:5000/api`. Restart Expo after changing this file. `localhost` on a phone points to the phone, not the computer.
3. Connect the phone and computer to the same Wi-Fi. In the phone's browser, open `http://<computer-ip>:5000/` and confirm it says `Cinema API running`.
4. From `frontend`, run `npx expo start --lan`. On Android, scan the QR code using Expo Go. On iPhone, install the current Expo Go from the App Store and scan the QR code with the Camera app. Sign in to the same Expo account in the CLI and Expo Go if prompted, and allow Expo Go's Local Network permission.
5. In the app, sign in or register, browse a film, open its showtimes, select a seat, and check the booking in **Bookings**.

The app has native Android and iOS targets, but this local setup still requires the computer to run the API. To use an installed app away from the development network, host the backend and set `EXPO_PUBLIC_API_URL` to its reachable HTTPS address before building the app.

## Existing MongoDB data

The backend now uses PostgreSQL. If you have access to the existing MongoDB database and want to retain its records:

1. Add its connection URI as `MONGO_URI` in `backend/.env` locally. Do not upload this secret.
2. Configure `DATABASE_URL` for the new Supabase project.
3. If Supabase is empty, run the one-time importer from the backend directory:

   ```powershell
   npm run import:mongo
   ```

The importer creates the schema if needed and imports users, movies, showtimes, bookings, feedback, and suggestions in relationship order. It refuses to overwrite existing PostgreSQL data. If the only existing row is the known development seed admin, explicitly allow replacing that one row with:

   ```powershell
   npm run import:mongo -- --replace-seed-admin
   ```

The importer only removes that seed account when it is the sole row across all six application tables; the deletion and import happen in one transaction. Resolve duplicate case-insensitive email addresses in MongoDB before importing. If you do not have the source MongoDB URI, the existing records cannot be imported through this script.

## Gemini prompt for Supabase setup

Upload this README together with `backend/schema.sql`, `backend/.env.example`, and `frontend/.env.example`. **Do not upload `backend/.env` or `frontend/.env`**; they may contain private values.

You can ask Gemini:

> Read the uploaded README and `backend/schema.sql` for the Intermission Cinema App. Give me beginner-friendly, step-by-step instructions to create a Supabase project and connect this existing Node.js/Express backend to its PostgreSQL database. Explain where to find the PostgreSQL connection string, which connection option to choose for local development, how to place it safely in `backend/.env`, and how the backend applies `backend/schema.sql`. Describe the six existing tables and their relationships. Do not invent a Prisma, EF Core, SQLAlchemy, Supabase Auth, or Supabase JavaScript setup: this project uses the `pg` driver, SQL, and its own JWT authentication. Do not ask me to paste secrets into chat or put database credentials in frontend files. Finish with safe connection-verification steps and common troubleshooting checks.
