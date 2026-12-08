01)GitHub Repository:https://github.com/IT24103356/Intermission_CinemaApp.git

02)Team Details:

Group Number : AI PG - 03
Member 1 - IT24103356 - Kowdu.A.B - Booking & Ticket Management
Member 2 - IT24100024 - Mayureshan.P - Movie Management
Member 3 - IT24610816 - Nisal A.T.H.A - Showtimmes & Scheduling
Member 4 - IT24103747 - Minduli H.B.C - Feedback & Review
Member 5 - IT24101739 - Maddegoda M.V.S - Movie Suggestions / Requests


03) Deployment Details

Backend URL: https://intermissioncinemaapp-production.up.railway.app
Frontend URL: https://heroic-starburst-5d67de.netlify.app/

## Run locally with Supabase PostgreSQL

The backend uses Supabase PostgreSQL. Create a Supabase project, copy its PostgreSQL connection string from **Project Settings → Database**, then:

1. Copy `backend/.env.example` to `backend/.env` and replace `DATABASE_URL` with the Supabase connection string. Set `JWT_SECRET` to a long, unique value.
2. In a terminal, run `cd backend`, `npm install`, then `npm run dev`. The backend creates its tables on startup.
3. In a second terminal, set `frontend/.env` to `EXPO_PUBLIC_API_URL=http://localhost:5000/api`, then run `cd frontend`, `npm install`, and `npm run web`.

To preserve records from the existing MongoDB database, add its connection string as `MONGO_URI` in `backend/.env` and run `npm run import:mongo` from `backend` after configuring Supabase. The import refuses to run if the PostgreSQL tables already contain data. Never commit either `.env` file.
