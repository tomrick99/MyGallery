package com.tomrick.mygallery.music;

import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!memory & !cloudinary")
class UnavailableAudioSource implements AudioSource {
    public Upload prepare(UUID id, String filename, long bytes) { throw new IllegalStateException("Audio source unavailable"); }
    public boolean valid(UUID id) { return false; }
    public String playback(UUID id) { throw new IllegalStateException("Audio source unavailable"); }
    public void delete(UUID id) { throw new IllegalStateException("Audio source unavailable"); }
}
