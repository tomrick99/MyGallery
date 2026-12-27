package com.tomrick.mygallery.music;

import java.util.*;
import java.util.concurrent.ConcurrentSkipListMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

@Repository
@Profile("memory")
class MemoryMusicLibrary implements MusicLibrary {
    private final Map<UUID, Track> tracks = new ConcurrentSkipListMap<>();
    private record Assignment(java.time.LocalDate date, UUID id) {}
    private volatile Assignment assignment;
    public UUID assigned(java.time.LocalDate date) {
        var saved = assignment;
        return saved != null && saved.date().equals(date) ? saved.id() : null;
    }
    public synchronized boolean assign(java.time.LocalDate date, UUID id) {
        var track = tracks.get(id);
        if (track == null || !track.ready() || !track.enabled()) return false;
        assignment = new Assignment(date, id);
        return true;
    }
    public synchronized void clear(java.time.LocalDate date) {
        if (assigned(date) != null) assignment = null;
    }
    public List<Track> list() { return List.copyOf(tracks.values()); }
    public boolean add(Track t) { return tracks.putIfAbsent(t.id(), t) == null; }
    public boolean finish(Track t) { return replace(t, false); }
    public boolean update(Track t) { return replace(t, true); }
    private boolean replace(Track t, boolean expectedReady) {
        Track old = tracks.get(t.id());
        return old != null && old.ready() == expectedReady && tracks.replace(t.id(), old, t);
    }
    public boolean remove(UUID id) { return tracks.remove(id) != null; }
}
