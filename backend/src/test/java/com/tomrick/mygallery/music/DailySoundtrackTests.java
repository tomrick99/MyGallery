package com.tomrick.mygallery.music;

import com.tomrick.mygallery.photo.admin.application.UploadSignatureRateLimiter;
import org.junit.jupiter.api.Test;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class DailySoundtrackTests {
    private final MusicLibrary library = new MemoryMusicLibrary();
    private final MusicController api = new MusicController(library, new MemoryAudioSource(),
            new UploadSignatureRateLimiter());

    @Test
    void retainsTodaysTrackAndExcludesPreviousTrackAcrossDays() {
        var first = song(true, true);
        var second = song(true, true);
        assertEquals(first.id(), api.daily(first.id(), null, null).getBody().id());
        assertEquals(second.id(), api.daily(null, first.id(), null).getBody().id());
        assertEquals(first.id(), api.daily(null, second.id(), null).getBody().id());
        library.remove(second.id());
        assertEquals(first.id(), api.daily(null, first.id(), null).getBody().id());
    }

    @Test
    void anIncompleteUploadCannotBeEnabledByEditingMetadata() {
        var draft = song(false, false);
        var authorized = new MusicController.Metadata("Title", "Artist", true);
        assertEquals(404, api.update(draft.id(), authorized).getStatusCode().value());
        assertEquals(422, api.finish(draft.id(), authorized).getStatusCode().value());
        assertEquals(204, api.daily(draft.id(), null, null).getStatusCode().value());
    }

    @Test
    void disabledOrDeletedAssignmentsAreReplaced() {
        var unavailable = song(false, true);
        var remaining = song(true, true);
        assertEquals(remaining.id(), api.daily(unavailable.id(), null, null).getBody().id());
        library.remove(remaining.id());
        assertEquals(204, api.daily(remaining.id(), null, null).getStatusCode().value());
    }

    @Test
    void overrideRetainsPersonalSelectionAndExpiresByDate() {
        var a = song(true, true);
        var b = song(true, true);
        var c = song(true, true);
        assertEquals(c.id(), api.daily(null, b.id(), a.id()).getBody().id());
        assertFalse(library.assign(api.assignment().date(), song(false, true).id()));
        api.designate(b.id());
        assertEquals(b.id(), api.daily(a.id(), null, null).getBody().id());
        assertEquals(a.id(), api.daily(a.id(), null, null).getBody().personalId());
        assertNull(library.assigned(api.assignment().date().plusDays(1)));
        api.cancel();
        assertEquals(a.id(), api.daily(a.id(), null, null).getBody().id());
    }

    private Track song(boolean enabled, boolean ready) {
        var track = new Track(UUID.randomUUID(), "Example", "Artist", enabled, ready);
        library.add(track);
        return track;
    }
}
