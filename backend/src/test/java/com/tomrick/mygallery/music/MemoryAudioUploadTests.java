package com.tomrick.mygallery.music;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class MemoryAudioUploadTests {
    private final MemoryAudioSource source = new MemoryAudioSource();

    @Test
    void acceptsLargePcmWavAndPreservesPlayableResponseType() {
        byte[] wav = wav(2 * 1024 * 1024);
        UUID id = UUID.randomUUID();
        source.prepare(id, "full-song.wav", wav.length);
        assertTrue(source.put(id, wav, "audio/wav"));
        assertTrue(source.valid(id));
        assertEquals("audio/wav", source.sample(id).contentType());
        assertArrayEquals(wav, source.sample(id).bytes());
    }

    @Test
    void acceptsMp3FramesAndRejectsFakeOrMismatchedUploads() {
        byte[] mp3 = new byte[834];
        for (int at : new int[]{0,417}) {
            mp3[at] = (byte) 0xff;
            mp3[at + 1] = (byte) 0xfb;
            mp3[at + 2] = (byte) 0x90;
            mp3[at + 3] = 0;
        }
        UUID id = UUID.randomUUID();
        source.prepare(id, "original.mp3", mp3.length);
        assertFalse(source.put(id, mp3, "audio/wav"));
        assertTrue(source.put(id, mp3, "audio/mpeg"));
        assertEquals("audio/mpeg", source.sample(id).contentType());
        assertTrue(source.valid(id));
        source.complete(id);
        assertFalse(source.pending(id));

        UUID fake = UUID.randomUUID();
        source.prepare(fake, "fake.mp3", mp3.length);
        assertFalse(source.put(fake, new byte[mp3.length], "audio/mpeg"));
        assertFalse(source.valid(fake));
    }

    @Test
    void rejectsOversizeAndUnexpectedLengthWithoutStoringAudio() {
        UUID id = UUID.randomUUID();
        source.prepare(id, "song.wav", AudioSource.MAX_BYTES);
        assertFalse(source.put(id, new byte[AudioSource.MAX_BYTES + 1], "audio/wav"));
        assertFalse(source.valid(id));
        assertFalse(source.put(id, wav(4096), "audio/wav"));
    }

    private byte[] wav(int bytes) {
        var result = ByteBuffer.allocate(bytes).order(ByteOrder.LITTLE_ENDIAN);
        result.put(new byte[]{'R','I','F','F'}).putInt(bytes - 8);
        result.put(new byte[]{'W','A','V','E','f','m','t',' '}).putInt(16).putShort((short) 1)
                .putShort((short) 1).putInt(8000).putInt(16000)
                .putShort((short) 2).putShort((short) 16);
        result.put(new byte[]{'d','a','t','a'}).putInt(bytes - 44);
        return result.array();
    }
}
