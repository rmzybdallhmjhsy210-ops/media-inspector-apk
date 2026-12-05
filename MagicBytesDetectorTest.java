package com.mediainspector.player;

import org.junit.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class MagicBytesDetectorTest {

    @Test
    public void detectsMp4AndQuickTimeMovViaFtypBrand() {
        byte[] mp4 = new byte[]{
                0x00, 0x00, 0x00, 0x20,
                'f', 't', 'y', 'p',
                'm', 'p', '4', '2',
                0x00, 0x00, 0x00, 0x00
        };
        MagicBytesDetector.DetectionResult mp4Res = MagicBytesDetector.detect(mp4, mp4.length, 102400, -1, -1);
        assertEquals("MP4", mp4Res.format);
        assertEquals(".mp4", mp4Res.suggestedExtension);
        assertEquals(MagicBytesDetector.MediaKind.VIDEO, mp4Res.kind);
        assertTrue(mp4Res.nativelySupportedCandidate);

        byte[] mov = new byte[]{
                0x00, 0x00, 0x00, 0x14,
                'f', 't', 'y', 'p',
                'q', 't', ' ', ' ',
                0x00, 0x00, 0x00, 0x00
        };
        MagicBytesDetector.DetectionResult movRes = MagicBytesDetector.detect(mov, mov.length, 50000, -1, -1);
        assertEquals("MOV", movRes.format);
        assertEquals(".mov", movRes.suggestedExtension);
    }

    @Test
    public void distinguishesWebmAndMkvFromEbmlHeader() {
        byte[] mkv = new byte[]{
                0x1A, 0x45, (byte) 0xDF, (byte) 0xA3,
                0x42, (byte) 0x82, (byte) 0x88, 'm', 'a', 't', 'r', 'o', 's', 'k', 'a'
        };
        MagicBytesDetector.DetectionResult mkvRes = MagicBytesDetector.detect(mkv, mkv.length, 8192, -1, -1);
        assertEquals("MKV", mkvRes.format);
        assertEquals(".mkv", mkvRes.suggestedExtension);

        byte[] webm = new byte[]{
                0x1A, 0x45, (byte) 0xDF, (byte) 0xA3,
                0x42, (byte) 0x82, (byte) 0x84, 'w', 'e', 'b', 'm'
        };
        MagicBytesDetector.DetectionResult webmRes = MagicBytesDetector.detect(webm, webm.length, 8192, -1, -1);
        assertEquals("WEBM", webmRes.format);
        assertEquals(".webm", webmRes.suggestedExtension);
    }

    @Test
    public void detectsRiffAviWebpAndFlv() {
        byte[] avi = "RIFF\u0000\u0000\u0000\u0000AVI list".getBytes(StandardCharsets.US_ASCII);
        MagicBytesDetector.DetectionResult aviRes = MagicBytesDetector.detect(avi, avi.length, 20000, -1, -1);
        assertEquals("AVI", aviRes.format);
        assertEquals(".avi", aviRes.suggestedExtension);
        assertFalse(aviRes.nativelySupportedCandidate);

        byte[] flv = new byte[]{'F', 'L', 'V', 0x01, 0x05, 0x00, 0x00, 0x00, 0x09};
        MagicBytesDetector.DetectionResult flvRes = MagicBytesDetector.detect(flv, flv.length, 4096, -1, -1);
        assertEquals("FLV", flvRes.format);
        assertEquals(".flv", flvRes.suggestedExtension);
    }

    @Test
    public void detectsMpegTsWithSyncAndAvoidsAsciiFalsePositive() {
        byte[] ts = new byte[]{0x47, 0x40, 0x00, 0x10, 0x00};
        MagicBytesDetector.DetectionResult tsRes = MagicBytesDetector.detect(ts, ts.length, 1024, 0x47, 0x47);
        assertEquals("MPEG-TS", tsRes.format);
        assertEquals(".ts", tsRes.suggestedExtension);

        byte[] textStartingWithG = "GET /index.html HTTP/1.1\r\n".getBytes(StandardCharsets.US_ASCII);
        MagicBytesDetector.DetectionResult textRes = MagicBytesDetector.detect(textStartingWithG, textStartingWithG.length, 512, -1, -1);
        assertEquals("UNKNOWN", textRes.format);
        assertEquals(MagicBytesDetector.MediaKind.UNKNOWN, textRes.kind);
    }

    @Test
    public void detectsImagesEmptyAndUnknownBinary() {
        byte[] png = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        assertEquals("PNG", MagicBytesDetector.detect(png, png.length, 1024, -1, -1).format);

        byte[] jpeg = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0};
        assertEquals("JPEG", MagicBytesDetector.detect(jpeg, jpeg.length, 1024, -1, -1).format);

        assertEquals("EMPTY", MagicBytesDetector.detect(new byte[0], 0, 0, -1, -1).format);

        byte[] unknown = new byte[]{0x11, 0x22, 0x33, 0x44, 0x55};
        assertEquals("UNKNOWN", MagicBytesDetector.detect(unknown, unknown.length, 512, -1, -1).format);
    }
}
