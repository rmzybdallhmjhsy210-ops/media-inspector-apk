package com.mediainspector.player;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;

import androidx.documentfile.provider.DocumentFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class MediaScannerTask {

    public interface ScanCallback {
        void onProgress(int processed, int total, String currentName);

        void onComplete(List<MediaItem> items);

        void onError(String message);
    }

    private static final class FileEntry {
        final Uri uri;
        final String name;
        final long size;

        FileEntry(Uri uri, String name, long size) {
            this.uri = uri;
            this.name = name;
            this.size = size;
        }
    }

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean cancelled = new AtomicBoolean(false);

    public void startScan(final Context context, final Uri treeUri, final ScanCallback callback) {
        cancelled.set(false);
        final Context appContext = context.getApplicationContext();

        executor.execute(() -> {
            try {
                List<FileEntry> entries = collectFilesFast(appContext, treeUri);
                if (entries.isEmpty()) {
                    entries = collectFilesFallback(appContext, treeUri);
                }

                if (cancelled.get()) return;

                final int total = entries.size();
                mainHandler.post(() -> callback.onProgress(0, total, ""));

                ContentResolver resolver = appContext.getContentResolver();
                List<MediaItem> results = new ArrayList<>(total);
                long lastProgressTime = 0L;

                for (int i = 0; i < total; i++) {
                    if (cancelled.get()) return;
                    FileEntry entry = entries.get(i);
                    MediaItem item = inspectSingleFile(resolver, entry);
                    results.add(item);

                    long now = System.currentTimeMillis();
                    if (i == total - 1 || (i % 8 == 0 && (now - lastProgressTime) >= 45)) {
                        lastProgressTime = now;
                        final int processedCount = i + 1;
                        final String currentName = entry.name;
                        mainHandler.post(() -> callback.onProgress(processedCount, total, currentName));
                    }
                }

                Collections.sort(results, NATURAL_NAME_COMPARATOR);

                if (!cancelled.get()) {
                    mainHandler.post(() -> callback.onComplete(results));
                }
            } catch (Exception e) {
                if (!cancelled.get()) {
                    final String msg = e.getMessage() != null ? e.getMessage() : "Scan failed";
                    mainHandler.post(() -> callback.onError(msg));
                }
            }
        });
    }

    public void cancel() {
        cancelled.set(true);
    }

    public void shutdown() {
        cancelled.set(true);
        executor.shutdownNow();
    }

    private List<FileEntry> collectFilesFast(Context context, Uri treeUri) {
        List<FileEntry> entries = new ArrayList<>();
        ContentResolver resolver = context.getContentResolver();

        String rootDocId;
        try {
            rootDocId = DocumentsContract.getTreeDocumentId(treeUri);
        } catch (Exception e) {
            return entries;
        }

        ArrayDeque<String> dirQueue = new ArrayDeque<>();
        dirQueue.add(rootDocId);
        int visitedDirs = 0;

        String[] projection = new String[]{
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE
        };

        while (!dirQueue.isEmpty() && !cancelled.get() && visitedDirs < 64) {
            String dirId = dirQueue.poll();
            visitedDirs++;
            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, dirId);

            try (Cursor cursor = resolver.query(childrenUri, projection, null, null, null)) {
                if (cursor == null) continue;
                int idIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID);
                int nameIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME);
                int mimeIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE);
                int sizeIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE);

                while (cursor.moveToNext() && !cancelled.get()) {
                    if (idIdx < 0) continue;
                    String docId = cursor.getString(idIdx);
                    String name = (nameIdx >= 0 && cursor.getString(nameIdx) != null)
                            ? cursor.getString(nameIdx)
                            : docId;
                    String mime = mimeIdx >= 0 ? cursor.getString(mimeIdx) : "";
                    long size = (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) ? cursor.getLong(sizeIdx) : -1L;

                    if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                        if (!name.startsWith(".")) {
                            dirQueue.add(docId);
                        }
                    } else if (!".nomedia".equalsIgnoreCase(name)) {
                        Uri fileUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
                        entries.add(new FileEntry(fileUri, name, size));
                    }
                }
            } catch (Exception ignored) {
                // Fallback handled outside
            }
        }

        return entries;
    }

    private List<FileEntry> collectFilesFallback(Context context, Uri treeUri) {
        List<FileEntry> entries = new ArrayList<>();
        DocumentFile root = DocumentFile.fromTreeUri(context, treeUri);
        if (root == null || !root.exists()) return entries;

        ArrayDeque<DocumentFile> dirQueue = new ArrayDeque<>();
        dirQueue.add(root);
        int visitedDirs = 0;

        while (!dirQueue.isEmpty() && !cancelled.get() && visitedDirs < 64) {
            DocumentFile dir = dirQueue.poll();
            visitedDirs++;
            DocumentFile[] children = dir.listFiles();
            for (DocumentFile child : children) {
                if (cancelled.get()) break;
                String name = child.getName() != null ? child.getName() : "unnamed";
                if (child.isDirectory()) {
                    if (!name.startsWith(".")) {
                        dirQueue.add(child);
                    }
                } else if (!".nomedia".equalsIgnoreCase(name)) {
                    entries.add(new FileEntry(child.getUri(), name, child.length()));
                }
            }
        }
        return entries;
    }

    private MediaItem inspectSingleFile(ContentResolver resolver, FileEntry entry) {
        byte[] header = new byte[128];
        int bytesRead = 0;
        int byteAt188 = -1;
        int byteAt376 = -1;
        long actualSize = entry.size;

        try (InputStream is = resolver.openInputStream(entry.uri)) {
            if (is != null) {
                bytesRead = readFullyUpTo(is, header, 128);
                if (actualSize < 0) {
                    actualSize = bytesRead;
                }

                // Only inspect 188B / 376B offsets if first byte is MPEG-TS sync byte 0x47
                if (bytesRead >= 4 && (header[0] & 0xFF) == 0x47) {
                    byte[] tail = new byte[260];
                    int tailRead = readFullyUpTo(is, tail, tail.length);
                    int totalRead = bytesRead + tailRead;
                    if (actualSize < totalRead) {
                        actualSize = totalRead;
                    }
                    if (tailRead > (188 - bytesRead)) {
                        byteAt188 = tail[188 - bytesRead] & 0xFF;
                    }
                    if (tailRead > (376 - bytesRead)) {
                        byteAt376 = tail[376 - bytesRead] & 0xFF;
                    }
                }
            }
        } catch (IOException | SecurityException ignored) {
            bytesRead = 0;
        }

        if (actualSize < 0) {
            actualSize = bytesRead;
        }

        MagicBytesDetector.DetectionResult detection = MagicBytesDetector.detect(
                header,
                bytesRead,
                actualSize,
                byteAt188,
                byteAt376
        );

        return new MediaItem(
                entry.uri,
                entry.name,
                actualSize,
                header,
                bytesRead,
                detection
        );
    }

    private static int readFullyUpTo(InputStream is, byte[] buffer, int maxBytes) throws IOException {
        int total = 0;
        while (total < maxBytes) {
            int n = is.read(buffer, total, maxBytes - total);
            if (n < 0) break;
            total += n;
        }
        return total;
    }

    private static final Comparator<MediaItem> NATURAL_NAME_COMPARATOR = (a, b) -> {
        String s1 = a.name != null ? a.name : "";
        String s2 = b.name != null ? b.name : "";
        int i = 0;
        int j = 0;
        while (i < s1.length() && j < s2.length()) {
            char c1 = s1.charAt(i);
            char c2 = s2.charAt(j);
            if (Character.isDigit(c1) && Character.isDigit(c2)) {
                int start1 = i;
                while (i < s1.length() && Character.isDigit(s1.charAt(i))) i++;
                int start2 = j;
                while (j < s2.length() && Character.isDigit(s2.charAt(j))) j++;

                String num1 = stripLeadingZeros(s1.substring(start1, i));
                String num2 = stripLeadingZeros(s2.substring(start2, j));
                if (num1.length() != num2.length()) {
                    return Integer.compare(num1.length(), num2.length());
                }
                int cmp = num1.compareTo(num2);
                if (cmp != 0) return cmp;
            } else {
                char lc1 = Character.toLowerCase(c1);
                char lc2 = Character.toLowerCase(c2);
                if (lc1 != lc2) return Character.compare(lc1, lc2);
                i++;
                j++;
            }
        }
        return Integer.compare(s1.length(), s2.length());
    };

    private static String stripLeadingZeros(String s) {
        int idx = 0;
        while (idx < s.length() - 1 && s.charAt(idx) == '0') idx++;
        return s.substring(idx);
    }
}
