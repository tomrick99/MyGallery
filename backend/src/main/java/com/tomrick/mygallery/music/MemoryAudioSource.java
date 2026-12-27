package com.tomrick.mygallery.music;

import java.io.ByteArrayInputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioSystem;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("memory & !cloudinary")
class MemoryAudioSource implements AudioSource {
    record Sample(byte[] bytes, String contentType) {}
    private record Pending(long bytes, String contentType) {}

    private final Map<UUID, Pending> pending = new ConcurrentHashMap<>();
    private final Map<UUID, Sample> samples = new ConcurrentHashMap<>();

    public Upload prepare(UUID id, String filename, long bytes) {
        String contentType = filename.toLowerCase(java.util.Locale.ROOT).endsWith(".mp3")
                ? "audio/mpeg" : "audio/wav";
        pending.put(id, new Pending(bytes, contentType));
        return new Upload(id, "/api/v1/admin/music/" + id + "/sample", Map.of(), true);
    }

    boolean pending(UUID id) { return pending.containsKey(id); }
    void complete(UUID id) { pending.remove(id); }

    boolean put(UUID id, byte[] data, String contentType) {
        Pending expected = pending.get(id);
        if (expected == null || data.length != expected.bytes() || data.length > MAX_BYTES
                || !expected.contentType().equals(contentType)) return false;
        boolean valid = "audio/wav".equals(contentType) ? validWav(data) : validMp3(data);
        return valid && samples.putIfAbsent(id, new Sample(data, contentType)) == null;
    }

    private boolean validWav(byte[] data) {
        if (data.length < 44) return false;
        var header = ByteBuffer.wrap(data);
        if (header.getInt(0) != 0x52494646 || header.getInt(8) != 0x57415645
                || header.order(ByteOrder.LITTLE_ENDIAN).getInt(4) != data.length - 8) return false;
        try (var input = AudioSystem.getAudioInputStream(new ByteArrayInputStream(data))) {
            return AudioFormat.Encoding.PCM_SIGNED.equals(input.getFormat().getEncoding())
                    && input.getFrameLength() > 0;
        } catch (Exception invalid) { return false; }
    }

    private boolean validMp3(byte[] data) {
        if (data.length < 8) return false;
        int offset = 0;
        if (data.length >= 10 && data[0] == 'I' && data[1] == 'D' && data[2] == '3') {
            if ((data[6] | data[7] | data[8] | data[9]) < 0) return false;
            int tagSize = ((data[6] & 127) << 21) | ((data[7] & 127) << 14)
                    | ((data[8] & 127) << 7) | (data[9] & 127);
            offset = 10 + tagSize + ((data[5] & 0x10) != 0 ? 10 : 0);
        }
        // Require two consecutive MPEG Layer III frames. Each length is derived
        // from the frame's version, bitrate, sample rate and padding fields.
        int first = frameLength(data, offset);
        return first > 0 && frameLength(data, offset + first) > 0;
    }

    private int frameLength(byte[] data, int at) {
        if (at < 0 || at + 4 > data.length) return 0;
        int header = ByteBuffer.wrap(data, at, 4).getInt();
        if ((header & 0xffe00000) != 0xffe00000 || (header & 0x00060000) != 0x00020000)
            return 0;
        int version = (header >>> 19) & 3;
        int bitrate = (header >>> 12) & 15;
        int rate = (header >>> 10) & 3;
        if (version == 1 || bitrate == 0 || bitrate == 15 || rate == 3) return 0;
        int[] mpeg1 = {0,32,40,48,56,64,80,96,112,128,160,192,224,256,320};
        int[] mpeg2 = {0,8,16,24,32,40,48,56,64,80,96,112,128,144,160};
        int sampleRate = new int[]{44100,48000,32000}[rate];
        if (version == 2) sampleRate /= 2;
        if (version == 0) sampleRate /= 4;
        int bitsPerSecond = (version == 3 ? mpeg1[bitrate] : mpeg2[bitrate]) * 1000;
        int length = (version == 3 ? 144 : 72) * bitsPerSecond / sampleRate + ((header >>> 9) & 1);
        return at + length <= data.length ? length : 0;
    }

    public boolean valid(UUID id) { return samples.containsKey(id); }
    public String playback(UUID id) { return "/api/v1/music/" + id + "/sample"; }
    public void delete(UUID id) { pending.remove(id); samples.remove(id); }
    Sample sample(UUID id) { return samples.get(id); }
}
