-- Only verified new uploads have known sizes. Hashes are advisory admin hints.
CREATE TABLE photo_upload_info (
    photo_id uuid PRIMARY KEY REFERENCES photos(id) ON DELETE CASCADE,
    verified_bytes bigint NOT NULL CHECK (verified_bytes > 0),
    file_hash varchar(64) CHECK (file_hash ~ '^[0-9a-f]{64}$'),
    visual_hash varchar(16) CHECK (visual_hash ~ '^[0-9a-f]{16}$')
);
