package com.tomrick.mygallery.music;

import java.io.IOException;
import java.util.UUID;
import jakarta.servlet.http.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("memory & !cloudinary")
class MemorySampleController {
    private final MemoryAudioSource source;
    private final MusicLibrary library;
    MemorySampleController(MemoryAudioSource source, MusicLibrary library) {
        this.source = source;
        this.library = library;
    }

    @PutMapping(value="/api/v1/admin/music/{id}/sample", consumes={"audio/wav", "audio/mpeg"})
    ResponseEntity<Void> upload(@PathVariable UUID id, HttpServletRequest request) throws IOException {
        if (!source.pending(id)) return ResponseEntity.badRequest().build();
        byte[] bytes = request.getInputStream().readNBytes(AudioSource.MAX_BYTES + 1);
        return source.put(id, bytes, request.getContentType())
                ? ResponseEntity.noContent().build() : ResponseEntity.badRequest().build();
    }

    @GetMapping("/api/v1/music/{id}/sample")
    ResponseEntity<byte[]> read(@PathVariable UUID id) {
        if (library.list().stream().noneMatch(t -> t.enabled() && t.id().equals(id)))
            return ResponseEntity.notFound().build();
        return audio(id);
    }

    @GetMapping("/api/v1/admin/music/{id}/sample")
    ResponseEntity<byte[]> preview(@PathVariable UUID id) {
        if (library.list().stream().noneMatch(t -> t.ready() && t.id().equals(id)))
            return ResponseEntity.notFound().build();
        return audio(id);
    }

    private ResponseEntity<byte[]> audio(UUID id) {
        var sample = source.sample(id);
        if (sample == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(sample.contentType())).body(sample.bytes());
    }
}
