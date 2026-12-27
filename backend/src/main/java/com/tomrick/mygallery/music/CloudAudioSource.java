package com.tomrick.mygallery.music;

import com.cloudinary.Cloudinary;
import java.time.Instant;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;

@Component
@Profile("cloudinary")
class CloudAudioSource implements AudioSource {
    private final Cloudinary cloud;
    private final String preset;

    CloudAudioSource(Cloudinary cloud, @Value("${MYGALLERY_AUDIO_UPLOAD_PRESET:}") String preset) {
        this.cloud = cloud;
        this.preset = preset;
    }
    private String key(UUID id) { return "mygallery/soundtrack/" + id; }

    public Upload prepare(UUID id, String filename, long bytes) {
        if (preset.isBlank()) throw new IllegalStateException("Audio upload preset not configured");
        Map<String,Object> params = Map.of("public_id", key(id), "type", "authenticated",
                "overwrite", "false", "timestamp", Long.toString(Instant.now().getEpochSecond()),
                "upload_preset", preset, "allowed_formats", "mp3,wav");
        Map<String,String> fields = new HashMap<>();
        params.forEach((k,v) -> fields.put(k, v.toString()));
        fields.put("signature", cloud.apiSignRequest(params, cloud.config.apiSecret, cloud.config.signatureVersion));
        fields.put("api_key", cloud.config.apiKey);
        return new Upload(id, "https://api.cloudinary.com/v1_1/" + cloud.config.cloudName + "/video/upload", fields, false);
    }

    public boolean valid(UUID id) {
        try {
            var r = cloud.api().resource(key(id), Map.of("resource_type","video","type","authenticated","media_metadata",true));
            return matches(key(id), r);
        } catch (com.cloudinary.api.exceptions.NotFound missing) { return false; }
        catch (Exception failure) { throw new IllegalStateException("Audio provider unavailable"); }
    }

    static boolean matches(String expected, Map<?, ?> resource) {
        if (!expected.equals(resource.get("public_id")) || !"authenticated".equals(resource.get("type"))
                || !"video".equals(resource.get("resource_type"))
                || !("mp3".equals(resource.get("format")) || "wav".equals(resource.get("format")))
                || !(resource.get("bytes") instanceof Number size)
                || size.longValue() <= 0 || size.longValue() > MAX_BYTES) return false;

        var nested = resource.get("video_metadata") instanceof Map<?, ?> metadata ? metadata : Map.of();
        return audioOnly(resource) && audioOnly(nested)
                && (hasCodec(resource) || hasCodec(nested));
    }

    private static boolean audioOnly(Map<?, ?> fields) {
        boolean noVideo = fields.get("video") == null || (Boolean.FALSE.equals(fields.get("has_video"))
                && fields.get("video") instanceof Map<?, ?> video && video.isEmpty());
        return noVideo && fields.get("video_codec") == null
                && (!fields.containsKey("has_video") || Boolean.FALSE.equals(fields.get("has_video")))
                && (!fields.containsKey("is_audio") || Boolean.TRUE.equals(fields.get("is_audio")))
                && (!fields.containsKey("has_audio") || Boolean.TRUE.equals(fields.get("has_audio")));
    }

    private static boolean hasCodec(Map<?, ?> fields) {
        return fields.get("audio_codec") instanceof String codec && !codec.isBlank()
                || fields.get("audio") instanceof Map<?, ?> audio
                && audio.get("codec") instanceof String name && !name.isBlank();
    }

    public String playback(UUID id) {
        return cloud.url().secure(true).resourceType("video").type("authenticated").signed(true).generate(key(id));
    }
    public void delete(UUID id) {
        try {
            var result = cloud.uploader().destroy(key(id), Map.of("resource_type","video","type","authenticated","invalidate",true));
            if (!Set.of("ok","not found").contains(result.get("result"))) throw new IllegalStateException();
        } catch (Exception failure) { throw new IllegalStateException("Audio removal unavailable"); }
    }
}
