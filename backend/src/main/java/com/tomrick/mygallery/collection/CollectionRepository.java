package com.tomrick.mygallery.collection;

import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface CollectionRepository {
    record Collection(UUID id, String name, String slug, String description, int sortOrder,
                      boolean published, UUID coverPhotoId, Set<UUID> photoIds) {}

    List<Collection> list(boolean publishedOnly, String slug);
    void save(Collection collection, boolean create);
    boolean delete(UUID id);
    void changeMembers(UUID id, Set<UUID> photoIds, boolean add);

    class Conflict extends RuntimeException {}
    class Missing extends RuntimeException {}
}
