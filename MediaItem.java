package com.mediainspector.player;

import android.net.Uri;

public class MediaItem {
    public enum PlaybackStatus {
        UNTESTED,
        PLAYABLE,
        CODEC_ERROR
    }

    public final Uri uri;
    public final String name;
    public final long sizeBytes;
    public final byte[] headerBytes;
    public final int headerLength;
    public final String hexPreview;
    public final MagicBytesDetector.DetectionResult detection;
    public PlaybackStatus playbackStatus = PlaybackStatus.UNTESTED;
    public String playbackErrorDetail = "";

    public MediaItem(
            Uri uri,
            String name,
            long sizeBytes,
            byte[] headerBytes,
            int headerLength,
            MagicBytesDetector.DetectionResult detection
    ) {
        this.uri = uri;
        this.name = name;
        this.sizeBytes = sizeBytes;
        this.headerBytes = headerBytes;
        this.headerLength = headerLength;
        this.hexPreview = MagicBytesDetector.bytesToHex(headerBytes, headerLength, 10);
        this.detection = detection;
    }

    public String getSuggestedFilename() {
        String ext = detection.suggestedExtension;
        if (ext == null || ext.isEmpty()) return name;
        if (name.toLowerCase().endsWith(ext.toLowerCase())) return name;
        return name + ext;
    }
}
