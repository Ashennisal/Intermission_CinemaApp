CREATE TABLE IF NOT EXISTS users (
  "_id" text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  password text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (lower(email));

CREATE TABLE IF NOT EXISTS movies (
  "_id" text PRIMARY KEY,
  title text NOT NULL,
  genre text NOT NULL,
  duration integer NOT NULL,
  "mediaType" text NOT NULL DEFAULT 'movie'
    CONSTRAINT movies_media_type_check
    CHECK ("mediaType" IN ('movie', 'series')),
  "releaseDate" timestamptz,
  description text,
  "posterUrl" text,
  "backdropUrl" text,
  "streamUrl" text,
  status text NOT NULL DEFAULT 'Coming Soon'
    CHECK (status IN ('Now Showing', 'Coming Soon')),
  "isTrending" boolean NOT NULL DEFAULT false,
  "deletedAt" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE movies
  ADD COLUMN IF NOT EXISTS "mediaType" text NOT NULL DEFAULT 'movie';
ALTER TABLE movies
  ADD COLUMN IF NOT EXISTS "backdropUrl" text,
  ADD COLUMN IF NOT EXISTS "streamUrl" text;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'movies_media_type_check' AND conrelid = 'movies'::regclass
  ) THEN
    ALTER TABLE movies
      ADD CONSTRAINT movies_media_type_check CHECK ("mediaType" IN ('movie', 'series'));
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS showtimes (
  "_id" text PRIMARY KEY,
  movie text NOT NULL REFERENCES movies("_id"),
  date timestamptz NOT NULL,
  time text NOT NULL,
  "screenNumber" integer NOT NULL,
  "availableSeats" integer NOT NULL,
  "totalSeats" integer NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  "_id" text PRIMARY KEY,
  "user" text NOT NULL REFERENCES users("_id"),
  showtime text REFERENCES showtimes("_id") ON DELETE SET NULL,
  seats text[] NOT NULL,
  "totalPrice" numeric NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  "movieRef" text,
  "movieTitle" text,
  "moviePosterUrl" text,
  "movieDuration" integer,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedbacks (
  "_id" text PRIMARY KEY,
  "user" text NOT NULL REFERENCES users("_id"),
  movie text NOT NULL REFERENCES movies("_id"),
  rating numeric NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  "adminReply" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS suggestions (
  "_id" text PRIMARY KEY,
  "user" text NOT NULL REFERENCES users("_id"),
  "movieTitle" text NOT NULL,
  description text,
  votes integer NOT NULL DEFAULT 0,
  "votedBy" text[] NOT NULL DEFAULT ARRAY[]::text[],
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS showtimes_movie_idx ON showtimes (movie);
CREATE INDEX IF NOT EXISTS showtimes_date_idx ON showtimes (date);
CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings ("user");
CREATE INDEX IF NOT EXISTS bookings_showtime_status_idx ON bookings (showtime, status);
CREATE INDEX IF NOT EXISTS feedbacks_movie_idx ON feedbacks (movie);
CREATE INDEX IF NOT EXISTS suggestions_status_votes_idx ON suggestions (status, votes DESC);
