CREATE TABLE collections (
    id uuid PRIMARY KEY,
    name varchar(120) NOT NULL CHECK (btrim(name) <> ''),
    slug varchar(100) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    description varchar(2000),
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999999),
    published boolean NOT NULL DEFAULT false
);

CREATE TABLE collection_photos (
    collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    photo_id uuid NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    is_cover boolean NOT NULL DEFAULT false,
    PRIMARY KEY (collection_id, photo_id)
);
CREATE UNIQUE INDEX collection_one_cover ON collection_photos (collection_id) WHERE is_cover;
CREATE INDEX collection_memberships ON collection_photos (photo_id);

INSERT INTO collections (id, name, slug, description, published)
VALUES ('30000000-0000-0000-0000-000000000001', 'Monochrome', 'monochrome',
        'Studies in black and white.', true);
