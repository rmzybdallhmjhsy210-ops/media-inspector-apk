package com.mediainspector.player;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

public final class MagicBytesDetector {

    public enum MediaKind {
        VIDEO,
        IMAGE,
        AUDIO,
        UNKNOWN,
        EMPTY
    }

    public enum Category {
        PLAYABLE_VIDEO,
        OTHER_MEDIA,
        UNKNOWN
    }

    public static final class DetectionResult {
        public final String format;
        public final String containerLabel;
        public final String brand;
        public final String mimeType;
        public final String suggestedExtension;
        public final MediaKind kind;
        public final Category category;
        public final boolean nativelySupportedCandidate;
        public final String signatureOffset;

        public DetectionResult(
                String format,
                String containerLabel,
                String brand,
                String mimeType,
                String suggestedExtension,
                MediaKind kind,
                Category category,
                boolean nativelySupportedCandidate,
                String signatureOffset
        ) {
            this.format = format;
            this.containerLabel = containerLabel;
            this.brand = brand;
            this.mimeType = mimeType;
            this.suggestedExtension = suggestedExtension;
            this.kind = kind;
            this.category = category;
            this.nativelySupportedCandidate = nativelySupportedCandidate;
            this.signatureOffset = signatureOffset;
        }
    }

    private MagicBytesDetector() {
    }

    public static DetectionResult detect(byte[] header, int length, long fileSize, int byteAt188, int byteAt376) {
        if (fileSize <= 0 || length <= 0) {
            return new DetectionResult(
                    "EMPTY",
                    "Empty / Zero-Byte File",
                    "",
                    "application/octet-stream",
                    "",
                    MediaKind.EMPTY,
                    Category.UNKNOWN,
                    false,
                    "0x00"
            );
        }

        // 1. ISO Base Media File Format ("ftyp" at offset 4..7)
        if (length >= 12 && matchesAscii(header, length, 4, "ftyp")) {
            String rawBrand = readAsciiRaw(header, length, 8, 4);
            String brand = rawBrand.trim();

            if ("qt  ".equalsIgnoreCase(rawBrand)) {
                return new DetectionResult(
                        "MOV",
                        "QuickTime Movie (MOV)",
                        "qt",
                        "video/quicktime",
                        ".mov",
                        MediaKind.VIDEO,
                        Category.PLAYABLE_VIDEO,
                        true,
                        "0x04"
                );
            }
            if (rawBrand.startsWith("3gp") || rawBrand.startsWith("3g2")) {
                return new DetectionResult(
                        "3GP",
                        "3GPP Mobile Video",
                        brand,
                        "video/3gpp",
                        ".3gp",
                        MediaKind.VIDEO,
                        Category.PLAYABLE_VIDEO,
                        true,
                        "0x04"
                );
            }
            if ("M4V ".equalsIgnoreCase(rawBrand)) {
                return new DetectionResult(
                        "M4V",
                        "MPEG-4 Video (M4V)",
                        brand,
                        "video/mp4",
                        ".m4v",
                        MediaKind.VIDEO,
                        Category.PLAYABLE_VIDEO,
                        true,
                        "0x04"
                );
            }
            if ("M4A ".equalsIgnoreCase(rawBrand) || "M4B ".equalsIgnoreCase(rawBrand)) {
                return new DetectionResult(
                        "M4A",
                        "MPEG-4 Audio (M4A)",
                        brand,
                        "audio/mp4",
                        ".m4a",
                        MediaKind.AUDIO,
                        Category.OTHER_MEDIA,
                        true,
                        "0x04"
                );
            }
            if ("avif".equalsIgnoreCase(rawBrand) || "avis".equalsIgnoreCase(rawBrand)) {
                return new DetectionResult(
                        "AVIF",
                        "AVIF Image",
                        brand,
                        "image/avif",
                        ".avif",
                        MediaKind.IMAGE,
                        Category.OTHER_MEDIA,
                        false,
                        "0x04"
                );
            }
            if ("heic".equalsIgnoreCase(rawBrand) || "heix".equalsIgnoreCase(rawBrand) || "mif1".equalsIgnoreCase(rawBrand)) {
                return new DetectionResult(
                        "HEIC",
                        "HEIC / HEIF Image",
                        brand,
                        "image/heic",
                        ".heic",
                        MediaKind.IMAGE,
                        Category.OTHER_MEDIA,
                        false,
                        "0x04"
                );
            }

            return new DetectionResult(
                    "MP4",
                    "MPEG-4 Part 14 (" + (brand.isEmpty() ? "isom" : brand) + ")",
                    brand,
                    "video/mp4",
                    ".mp4",
                    MediaKind.VIDEO,
                    Category.PLAYABLE_VIDEO,
                    true,
                    "0x04"
            );
        }

        // 2. EBML: WebM / Matroska (MKV) -> 0x1A 0x45 0xDF 0xA3 at offset 0
        if (length >= 4
                && (header[0] & 0xFF) == 0x1A
                && (header[1] & 0xFF) == 0x45
                && (header[2] & 0xFF) == 0xDF
                && (header[3] & 0xFF) == 0xA3) {
            String asciiAll = readAsciiRaw(header, length, 0, length).toLowerCase(Locale.US);
            if (asciiAll.contains("webm")) {
                return new DetectionResult(
                        "WEBM",
                        "WebM (EBML)",
                        "webm",
                        "video/webm",
                        ".webm",
                        MediaKind.VIDEO,
                        Category.PLAYABLE_VIDEO,
                        true,
                        "0x00"
                );
            }
            String brand = asciiAll.contains("matroska") ? "matroska" : "ebml";
            return new DetectionResult(
                    "MKV",
                    "Matroska Video (MKV)",
                    brand,
                    "video/x-matroska",
                    ".mkv",
                    MediaKind.VIDEO,
                    Category.PLAYABLE_VIDEO,
                    true,
                    "0x00"
            );
        }

        // 3. RIFF Containers (AVI, WebP, WAV)
        if (length >= 12 && matchesAscii(header, length, 0, "RIFF")) {
            if (matchesAscii(header, length, 8, "AVI ")) {
                return new DetectionResult(
                        "AVI",
                        "Audio Video Interleave (AVI)",
                        "AVI",
                        "video/x-msvideo",
                        ".avi",
                        MediaKind.VIDEO,
                        Category.OTHER_MEDIA,
                        false,
                        "0x00 / 0x08"
                );
            }
            if (matchesAscii(header, length, 8, "WEBP")) {
                return new DetectionResult(
                        "WEBP",
                        "WebP Image",
                        "WEBP",
                        "image/webp",
                        ".webp",
                        MediaKind.IMAGE,
                        Category.OTHER_MEDIA,
                        false,
                        "0x00 / 0x08"
                );
            }
            if (matchesAscii(header, length, 8, "WAVE")) {
                return new DetectionResult(
                        "WAV",
                        "Waveform Audio (WAV)",
                        "WAVE",
                        "audio/wav",
                        ".wav",
                        MediaKind.AUDIO,
                        Category.OTHER_MEDIA,
                        true,
                        "0x00 / 0x08"
                );
            }
        }

        // 4. FLV ("FLV" at offset 0..2)
        if (length >= 3 && matchesAscii(header, length, 0, "FLV")) {
            return new DetectionResult(
                    "FLV",
                    "Flash Video (FLV)",
                    "",
                    "video/x-flv",
                    ".flv",
                    MediaKind.VIDEO,
                    Category.OTHER_MEDIA,
                    false,
                    "0x00"
            );
        }

        // 5. OGG ("OggS" at offset 0..3)
        if (length >= 4 && matchesAscii(header, length, 0, "OggS")) {
            String asciiAll = readAsciiRaw(header, length, 0, length).toLowerCase(Locale.US);
            boolean isAudio = (asciiAll.contains("vorbis") || asciiAll.contains("opus") || asciiAll.contains("flac"))
                    && !asciiAll.contains("theora");
            if (isAudio) {
                return new DetectionResult(
                        "OGG",
                        "Ogg Audio",
                        "",
                        "audio/ogg",
                        ".ogg",
                        MediaKind.AUDIO,
                        Category.OTHER_MEDIA,
                        true,
                        "0x00"
                );
            }
            return new DetectionResult(
                    "OGG",
                    "Ogg Media Container",
                    "",
                    "video/ogg",
                    ".ogv",
                    MediaKind.VIDEO,
                    Category.PLAYABLE_VIDEO,
                    true,
                    "0x00"
            );
        }

        // 6. MPEG-PS (0x00 0x00 0x01 0xBA or 0xB3)
        if (length >= 4
                && (header[0] & 0xFF) == 0x00
                && (header[1] & 0xFF) == 0x00
                && (header[2] & 0xFF) == 0x01
                && (((header[3] & 0xFF) == 0xBA) || ((header[3] & 0xFF) == 0xB3))) {
            return new DetectionResult(
                    "MPEG-PS",
                    "MPEG Program Stream",
                    "",
                    "video/mpeg",
                    ".mpg",
                    MediaKind.VIDEO,
                    Category.OTHER_MEDIA,
                    false,
                    "0x00"
            );
        }

        // 7. Images (PNG, JPEG, GIF, BMP)
        if (length >= 8
                && (header[0] & 0xFF) == 0x89
                && (header[1] & 0xFF) == 0x50
                && (header[2] & 0xFF) == 0x4E
                && (header[3] & 0xFF) == 0x47
                && (header[4] & 0xFF) == 0x0D
                && (header[5] & 0xFF) == 0x0A
                && (header[6] & 0xFF) == 0x1A
                && (header[7] & 0xFF) == 0x0A) {
            return new DetectionResult(
                    "PNG",
                    "PNG Image",
                    "",
                    "image/png",
                    ".png",
                    MediaKind.IMAGE,
                    Category.OTHER_MEDIA,
                    false,
                    "0x00"
            );
        }

        if (length >= 3
                && (header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF) {
            return new DetectionResult(
                    "JPEG",
                    "JPEG Image",
                    "",
                    "image/jpeg",
                    ".jpg",
                    MediaKind.IMAGE,
                    Category.OTHER_MEDIA,
                    false,
                    "0x00"
            );
        }

        if (length >= 6 && (matchesAscii(header, length, 0, "GIF87a") || matchesAscii(header, length, 0, "GIF89a"))) {
            return new DetectionResult(
                    "GIF",
                    "GIF Image",
                    "",
                    "image/gif",
                    ".gif",
                    MediaKind.IMAGE,
                    Category.OTHER_MEDIA,
                    false,
                    "0x00"
            );
        }

        if (length >= 10
                && (header[0] & 0xFF) == 0x42
                && (header[1] & 0xFF) == 0x4D
                && (header[6] & 0xFF) == 0x00
                && (header[7] & 0xFF) == 0x00) {
            return new DetectionResult(
                    "BMP",
                    "Bitmap Image (BMP)",
                    "",
                    "image/bmp",
                    ".bmp",
                    MediaKind.IMAGE,
                    Category.OTHER_MEDIA,
                    false,
                    "0x00"
            );
        }

        // 8. Audio (MP3, FLAC)
        if (length >= 3 && matchesAscii(header, length, 0, "ID3")) {
            return new DetectionResult(
                    "MP3",
                    "MP3 Audio (ID3)",
                    "",
                    "audio/mpeg",
                    ".mp3",
                    MediaKind.AUDIO,
                    Category.OTHER_MEDIA,
                    true,
                    "0x00"
            );
        }

        if (length >= 2 && (header[0] & 0xFF) == 0xFF
                && ((header[1] & 0xFF) == 0xFB || (header[1] & 0xFF) == 0xF3 || (header[1] & 0xFF) == 0xF2)) {
            return new DetectionResult(
                    "MP3",
                    "MP3 Audio Stream",
                    "",
                    "audio/mpeg",
                    ".mp3",
                    MediaKind.AUDIO,
                    Category.OTHER_MEDIA,
                    true,
                    "0x00"
            );
        }

        if (length >= 4 && matchesAscii(header, length, 0, "fLaC")) {
            return new DetectionResult(
                    "FLAC",
                    "FLAC Lossless Audio",
                    "",
                    "audio/flac",
                    ".flac",
                    MediaKind.AUDIO,
                    Category.OTHER_MEDIA,
                    true,
                    "0x00"
            );
        }

        // 9. MPEG-TS (0x47 sync byte at offset 0 + 188-byte alignment check)
        if ((header[0] & 0xFF) == 0x47) {
            boolean periodicSync = (byteAt188 == 0x47) && (fileSize < 377 || byteAt376 == 0x47);
            int b1 = length > 1 ? (header[1] & 0xFF) : 0;
            int b2 = length > 2 ? (header[2] & 0xFF) : 0;
            int b3 = length > 3 ? (header[3] & 0xFF) : 0;
            boolean looksLikeAsciiWord = length >= 4
                    && b1 >= 0x41 && b1 <= 0x7A
                    && b2 >= 0x41 && b2 <= 0x7A
                    && b3 >= 0x20 && b3 <= 0x7E;

            if (periodicSync || (!looksLikeAsciiWord && fileSize >= 188 && length >= 4)) {
                return new DetectionResult(
                        "MPEG-TS",
                        "MPEG Transport Stream",
                        periodicSync ? "188B sync" : "0x47",
                        "video/mp2t",
                        ".ts",
                        MediaKind.VIDEO,
                        Category.OTHER_MEDIA,
                        true,
                        "0x00"
                );
            }
        }

        // 10. Unknown / Encrypted / Corrupt Binary
        return new DetectionResult(
                "UNKNOWN",
                "Unknown / Binary Data",
                "",
                "application/octet-stream",
                "",
                MediaKind.UNKNOWN,
                Category.UNKNOWN,
                false,
                "0x00"
        );
    }

    public static String bytesToHex(byte[] bytes, int length, int limit) {
        int count = Math.min(length, limit);
        StringBuilder sb = new StringBuilder(count * 3);
        for (int i = 0; i < count; i++) {
            if (i > 0) sb.append(' ');
            sb.append(String.format(Locale.US, "%02X", bytes[i] & 0xFF));
        }
        return sb.toString();
    }

    public static String formatHexDump(byte[] bytes, int length) {
        if (length <= 0) return "0000: (0 bytes)";
        StringBuilder sb = new StringBuilder();
        for (int offset = 0; offset < length; offset += 16) {
            if (offset > 0) sb.append('\n');
            sb.append(String.format(Locale.US, "%04X  ", offset));
            int rowEnd = Math.min(length, offset + 16);
            for (int i = offset; i < offset + 16; i++) {
                if (i < rowEnd) {
                    sb.append(String.format(Locale.US, "%02X ", bytes[i] & 0xFF));
                } else {
                    sb.append("   ");
                }
            }
            sb.append(" |");
            for (int i = offset; i < rowEnd; i++) {
                int v = bytes[i] & 0xFF;
                sb.append((v >= 32 && v <= 126) ? (char) v : '.');
            }
            sb.append('|');
        }
        return sb.toString();
    }

    public static String formatFileSize(long bytes) {
        if (bytes <= 0) return "0 B";
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format(Locale.US, "%.1f KB", bytes / 1024.0);
        if (bytes < 1024L * 1024L * 1024L) {
            return String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0));
        }
        return String.format(Locale.US, "%.2f GB", bytes / (1024.0 * 1024.0 * 1024.0));
    }

    private static boolean matchesAscii(byte[] bytes, int length, int offset, String expected) {
        if (offset + expected.length() > length) return false;
        for (int i = 0; i < expected.length(); i++) {
            if ((bytes[offset + i] & 0xFF) != expected.charAt(i)) {
                return false;
            }
        }
        return true;
    }

    private static String readAsciiRaw(byte[] bytes, int length, int offset, int count) {
        int end = Math.min(length, offset + count);
        if (offset >= end) return "";
        return new String(bytes, offset, end - offset, StandardCharsets.US_ASCII);
    }
}
