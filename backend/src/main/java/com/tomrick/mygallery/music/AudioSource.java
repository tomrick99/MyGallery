package com.tomrick.mygallery.music;

import java.util.Map;
import java.util.UUID;

interface AudioSource {
    int MAX_BYTES = 20 * 1024 * 1024;
    record Upload(UUID id, String url, Map<String,String> fields, boolean local) {}
    Upload prepare(UUID id, String filename, long bytes);
    boolean valid(UUID id);
    String playback(UUID id);
    void delete(UUID id);
}
