CREATE TABLE daily_soundtrack (
    play_date date PRIMARY KEY,
    track_id uuid NOT NULL REFERENCES music_tracks(id) ON DELETE CASCADE
);
