package com.tomrick.mygallery.music;

import java.util.List;
import java.util.UUID;

interface MusicLibrary {
    UUID assigned(java.time.LocalDate date);
    boolean assign(java.time.LocalDate date, UUID id);
    void clear(java.time.LocalDate date);
    List<Track> list();
    boolean add(Track track);
    boolean finish(Track track);
    boolean update(Track track);
    boolean remove(UUID id);
}
