/*
# Add google_event_id to events table

1. Changes
- Adds `google_event_id` (text) column to `events` table
- Stores the Google Calendar event ID when synced
*/

DO $$ BEGIN
  ALTER TABLE events ADD COLUMN IF NOT EXISTS google_event_id text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;