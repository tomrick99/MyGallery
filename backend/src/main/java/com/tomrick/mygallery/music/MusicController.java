package com.tomrick.mygallery.music;

import com.tomrick.mygallery.photo.admin.application.UploadSignatureRateLimiter;
import jakarta.servlet.http.*;
import java.util.*;
import java.time.*;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class MusicController {
    private final MusicLibrary library;
    private final AudioSource source;
    private final UploadSignatureRateLimiter limiter;
    MusicController(MusicLibrary library, AudioSource source, UploadSignatureRateLimiter limiter) {
        this.library = library;
        this.source = source;
        this.limiter = limiter;
    }

    record Selection(UUID id, String title, String artist, String url) {}
    record Metadata(String title, String artist, boolean enabled) {
        Track track(UUID id) {
            if (title == null || title.isBlank() || title.length() > 160
                    || artist == null || artist.isBlank() || artist.length() > 160)
                throw new IllegalArgumentException();
            return new Track(id, title.strip(), artist.strip(), enabled, true);
        }
    }
    record Declaration(String filename, long bytes, boolean authorized, String title, String artist) {}

    private LocalDate today() { return LocalDate.now(ZoneOffset.UTC); }

    record Daily(UUID id, String title, String artist, String url, UUID personalId, String date) {}
    record Assignment(UUID id, LocalDate date) {}

    private UUID active(LocalDate date) {
        UUID id = library.assigned(date);
        return library.list().stream().anyMatch(t -> t.id().equals(id) && t.enabled() && t.ready()) ? id : null;
    }

    @GetMapping("/admin/music/today")
    Assignment assignment() {
        var date = today();
        return new Assignment(active(date), date);
    }

    @PutMapping("/admin/music/today/{id}")
    ResponseEntity<Void> designate(@PathVariable UUID id) {
        return library.assign(today(), id) ? ResponseEntity.noContent().build() : ResponseEntity.badRequest().build();
    }

    @DeleteMapping("/admin/music/today")
    ResponseEntity<Void> cancel() {
        library.clear(today());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/music/daily")
    ResponseEntity<Daily> daily(@RequestParam(required=false) UUID current,
                                @RequestParam(required=false) UUID previous,
                                @RequestParam(required=false) UUID older) {
        var date = today();
        var pool = new ArrayList<>(library.list().stream().filter(t -> t.enabled() && t.ready()).toList());
        if (pool.isEmpty()) return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
        var forced = library.assigned(date);
        var selected = pool.stream().filter(t -> t.id().equals(forced)).findFirst();
        var personal = pool.stream().filter(t -> t.id().equals(current)).findFirst().orElseGet(() -> {
            if (pool.size() > 1) pool.removeIf(t -> t.id().equals(previous));
            if (pool.size() > 1) pool.removeIf(t -> t.id().equals(older));
            return pool.get(ThreadLocalRandom.current().nextInt(pool.size()));
        });
        var track = selected.orElse(personal);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new Daily(track.id(), track.title(), track.artist(), source.playback(track.id()),
                        personal.id(), date.toString()));
    }

    @GetMapping("/admin/music")
    List<Track> list() { return library.list(); }

    @GetMapping("/admin/music/{id}/preview")
    ResponseEntity<Selection> preview(@PathVariable UUID id) {
        return library.list().stream().filter(t -> t.ready() && t.id().equals(id)).findFirst()
                .map(t -> ResponseEntity.ok().cacheControl(CacheControl.noStore())
                        .body(new Selection(id, t.title(), t.artist(), source instanceof MemoryAudioSource
                                ? "/api/v1/admin/music/" + id + "/sample" : source.playback(id))))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/admin/music/upload")
    ResponseEntity<AudioSource.Upload> prepare(@RequestBody Declaration d, HttpServletRequest req) {
        if (!d.authorized() || d.filename() == null || !d.filename().toLowerCase(Locale.ROOT).matches(".+\\.(mp3|wav)")
                || d.bytes() <= 0 || d.bytes() > AudioSource.MAX_BYTES) return ResponseEntity.badRequest().build();
        var session = req.getSession();
        if (limiter.acquire(limiter.keyFor(session.getId(), req.getRemoteAddr())).blocked())
            return ResponseEntity.status(429).build();
        var metadata = new Metadata(d.title(), d.artist(), false).track(UUID.randomUUID());
        var ticket = source.prepare(metadata.id(), d.filename(), d.bytes());
        if (!ticket.local() && !library.add(new Track(metadata.id(), metadata.title(), metadata.artist(), false, false)))
            return ResponseEntity.status(409).build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ticket);
    }

    @PostMapping("/admin/music/{id}")
    ResponseEntity<Void> finish(@PathVariable UUID id, @RequestBody Metadata metadata) {
        var track = metadata.track(id);
        if (!((source instanceof MemoryAudioSource memory && memory.pending(id))
                || library.list().stream().anyMatch(t -> t.id().equals(id) && !t.ready())))
            return ResponseEntity.badRequest().build();
        if (!source.valid(id)) return ResponseEntity.unprocessableContent().build();
        boolean saved = source instanceof MemoryAudioSource ? library.add(track) : library.finish(track);
        if (!saved) return ResponseEntity.status(409).build();
        if (source instanceof MemoryAudioSource memory) memory.complete(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/admin/music/{id}")
    ResponseEntity<Void> update(@PathVariable UUID id, @RequestBody Metadata metadata) {
        return library.update(metadata.track(id)) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    @DeleteMapping("/admin/music/{id}")
    ResponseEntity<Void> delete(@PathVariable UUID id) {
        if (library.list().stream().noneMatch(t -> t.id().equals(id))) return ResponseEntity.notFound().build();
        source.delete(id);
        library.remove(id);
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<Void> invalid() { return ResponseEntity.badRequest().build(); }
}
