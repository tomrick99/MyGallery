CREATE TABLE music_tracks (
    id uuid PRIMARY KEY,
    title varchar(160) NOT NULL CHECK (length(trim(title)) > 0),
    artist varchar(160) NOT NULL CHECK (length(trim(artist)) > 0),
    enabled boolean NOT NULL DEFAULT false,
    ready boolean NOT NULL DEFAULT false,
    CHECK (ready OR NOT enabled)
);
