package com.tomrick.mygallery.music;

import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CloudAudioSourceTests {
    private final Map<String,Object> asset = new HashMap<>(Map.of(
            "public_id","test", "resource_type","video", "type","authenticated",
            "format","wav", "bytes",AudioSource.MAX_BYTES));

    @Test void acceptsAudioShapes() {
        asset.put("audio", Map.of("codec","pcm_s16le"));
        assertTrue(CloudAudioSource.matches("test",asset));
        asset.remove("audio");
        asset.put("audio_codec","pcm_s16le");
        asset.put("is_audio",true);
        asset.put("has_video",false);
        assertTrue(CloudAudioSource.matches("test",asset));
        asset.remove("audio_codec");
        asset.put("format","mp3");
        asset.put("video_metadata",Map.of("audio",Map.of("codec","mp3"), "video",Map.of(), "has_video",false));
        assertTrue(CloudAudioSource.matches("test",asset));
    }

    @Test void rejectsMissingAndConflictingEvidence() {
        assertFalse(CloudAudioSource.matches("test",asset));
        asset.put("audio_codec"," ");
        assertFalse(CloudAudioSource.matches("test",asset));
        asset.put("audio_codec","mp3");
        for (var entry : Map.of("video",Map.of("codec","h264"),"has_video",true,
                "is_audio",false,"has_audio",false,"video_metadata",Map.of("has_video",true),
                "bytes",AudioSource.MAX_BYTES+1,"type","upload","public_id","other",
                "format","mp4","resource_type","image").entrySet()) {
            var invalid = new HashMap<>(asset);
            invalid.put(entry.getKey(),entry.getValue());
            assertFalse(CloudAudioSource.matches("test",invalid),entry.getKey());
        }
    }
}
