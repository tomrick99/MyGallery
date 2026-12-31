package com.tomrick.mygallery.collection;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
@Profile("memory")
public class MemoryCollectionRepository implements CollectionRepository {
    private final Map<UUID, Collection> entries = new HashMap<>();

    public MemoryCollectionRepository() {
        save(new Collection(UUID.fromString("30000000-0000-0000-0000-000000000001"),
                "Monochrome", "monochrome", "Studies in black and white.", 0, true, null, Set.of()), true);
    }

    public synchronized List<Collection> list(boolean publishedOnly, String slug) {
        return entries.values().stream()
                .filter(c -> !publishedOnly || c.published())
                .filter(c -> slug == null || slug.equals(c.slug()))
                .sorted(Comparator.comparingInt(Collection::sortOrder).thenComparing(Collection::slug))
                .toList();
    }

    public synchronized void save(Collection c, boolean create) {
        Collection old = entries.get(c.id());
        if (!create && old == null) throw new Missing();
        if (entries.values().stream().anyMatch(e -> !e.id().equals(c.id()) && e.slug().equals(c.slug()))) {
            throw new Conflict();
        }
        Set<UUID> members = create ? Set.of() : old.photoIds();
        if (c.coverPhotoId() != null && !members.contains(c.coverPhotoId())) throw new Conflict();
        entries.put(c.id(), new Collection(c.id(), c.name(), c.slug(), c.description(),
                c.sortOrder(), c.published(), c.coverPhotoId(), members));
    }

    public synchronized boolean delete(UUID id) {
        return entries.remove(id) != null;
    }

    public synchronized void changeMembers(UUID id, Set<UUID> ids, boolean add) {
        Collection c = entries.get(id);
        if (c == null) throw new Missing();
        Set<UUID> members = new HashSet<>(c.photoIds());
        if (add) members.addAll(ids);
        else members.removeAll(ids);
        entries.put(id, new Collection(id, c.name(), c.slug(), c.description(), c.sortOrder(),
                c.published(), members.contains(c.coverPhotoId()) ? c.coverPhotoId() : null, Set.copyOf(members)));
    }

    public synchronized void forgetPhoto(UUID id) {
        for (var c : entries.values()) {
            if (c.photoIds().contains(id)) changeMembers(c.id(), Set.of(id), false);
        }
    }
}
