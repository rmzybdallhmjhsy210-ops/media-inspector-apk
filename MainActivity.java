package com.mediainspector.player;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.documentfile.provider.DocumentFile;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends AppCompatActivity implements SurfaceHolder.Callback {

    private enum FilterMode {
        ALL,
        PLAYABLE_VIDEO,
        OTHER_MEDIA,
        UNKNOWN
    }

    private static final float[] SPEED_STEPS = new float[]{1.0f, 1.25f, 1.5f, 2.0f, 0.5f};
    private static final String PREFS_NAME = "inspector_prefs";
    private static final String KEY_LANG = "app_lang";

    private final List<MediaItem> allItems = new ArrayList<>();
    private final List<MediaItem> filteredItems = new ArrayList<>();
    private final List<String> availableFormats = new ArrayList<>();

    private MediaScannerTask scannerTask;
    private MediaAdapter adapter;
    private MediaPlayer mediaPlayer;
    private final ExecutorService helperExecutor = Executors.newSingleThreadExecutor();
    private final Handler uiHandler = new Handler(Looper.getMainLooper());

    private MediaItem selectedItem;
    private FilterMode currentFilter = FilterMode.ALL;
    private String selectedFormatFilter = "ALL";
    private String searchQuery = "";
    private boolean surfaceReady = false;
    private boolean playerPrepared = false;
    private boolean userSeeking = false;
    private boolean isMuted = false;
    private boolean isFullscreen = false;
    private int speedIndex = 0;

    // Views
    private View topHeaderLayout;
    private View scanProgressCard;
    private ProgressBar progressBarScan;
    private TextView tvScanStatus;
    private TextView tvFolderSummary;
    private Button btnSelectFolder;
    private Button btnLangToggle;

    private View playerCard;
    private FrameLayout playerStageContainer;
    private SurfaceView surfaceView;
    private ImageView ivImagePreview;
    private LinearLayout emptyPlayerOverlay;
    private TextView tvEmptyPlayerHint;
    private LinearLayout audioOverlay;
    private TextView tvAudioLabel;
    private LinearLayout diagnosticBanner;
    private TextView tvDiagnosticTitle;
    private TextView tvDiagnosticMessage;
    private Button btnExportCopy;

    private View playerControlsPanel;
    private TextView tvNowPlayingTitle;
    private TextView tvNowPlayingBadge;
    private SeekBar seekBar;
    private TextView tvCurrentTime;
    private TextView tvTotalTime;
    private ImageButton btnPlayPause;
    private ImageButton btnRewind;
    private ImageButton btnForward;
    private ImageButton btnMute;
    private Button btnSpeed;
    private ImageButton btnFullscreen;

    private View hexInspectorCard;
    private TextView tvInspectorMeta;
    private TextView tvHexDump;

    private View listSectionContainer;
    private EditText etSearch;
    private Button btnFilterAll;
    private Button btnFilterPlayable;
    private Button btnFilterOther;
    private Button btnFilterUnknown;
    private Spinner spinnerFormat;
    private TextView tvResultCount;
    private RecyclerView recyclerView;

    private ActivityResultLauncher<Intent> folderPickerLauncher;
    private ActivityResultLauncher<Intent> createCopyLauncher;

    private final Runnable progressRunnable = new Runnable() {
        @Override
        public void run() {
            if (mediaPlayer != null && playerPrepared && !userSeeking) {
                try {
                    if (mediaPlayer.isPlaying()) {
                        int pos = mediaPlayer.getCurrentPosition();
                        seekBar.setProgress(pos);
                        tvCurrentTime.setText(formatDuration(pos));
                        uiHandler.postDelayed(this, 250);
                        return;
                    }
                } catch (IllegalStateException ignored) {
                }
            }
            uiHandler.postDelayed(this, 400);
        }
    };

    @Override
    protected void attachBaseContext(Context newBase) {
        SharedPreferences prefs = newBase.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String lang = prefs.getString(KEY_LANG, "ar");
        if (!lang.isEmpty()) {
            Locale locale = new Locale(lang);
            Locale.setDefault(locale);
            Configuration config = new Configuration(newBase.getResources().getConfiguration());
            config.setLocale(locale);
            config.setLayoutDirection(locale);
            super.attachBaseContext(newBase.createConfigurationContext(config));
            return;
        }
        super.attachBaseContext(newBase);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        scannerTask = new MediaScannerTask();
        bindViews();
        setupLaunchers();
        setupRecyclerAndFilters();
        setupPlayerControls();
        setupBackNavigation();
        updateFilterButtonStyles();
        updateLangToggleText();
    }

    private void bindViews() {
        topHeaderLayout = findViewById(R.id.topHeaderLayout);
        scanProgressCard = findViewById(R.id.scanProgressCard);
        progressBarScan = findViewById(R.id.progressBarScan);
        tvScanStatus = findViewById(R.id.tvScanStatus);
        tvFolderSummary = findViewById(R.id.tvFolderSummary);
        btnSelectFolder = findViewById(R.id.btnSelectFolder);
        btnLangToggle = findViewById(R.id.btnLangToggle);

        playerCard = findViewById(R.id.playerCard);
        playerStageContainer = findViewById(R.id.playerStageContainer);
        surfaceView = findViewById(R.id.surfaceView);
        ivImagePreview = findViewById(R.id.ivImagePreview);
        emptyPlayerOverlay = findViewById(R.id.emptyPlayerOverlay);
        tvEmptyPlayerHint = findViewById(R.id.tvEmptyPlayerHint);
        audioOverlay = findViewById(R.id.audioOverlay);
        tvAudioLabel = findViewById(R.id.tvAudioLabel);
        diagnosticBanner = findViewById(R.id.diagnosticBanner);
        tvDiagnosticTitle = findViewById(R.id.tvDiagnosticTitle);
        tvDiagnosticMessage = findViewById(R.id.tvDiagnosticMessage);
        btnExportCopy = findViewById(R.id.btnExportCopy);

        playerControlsPanel = findViewById(R.id.playerControlsPanel);
        tvNowPlayingTitle = findViewById(R.id.tvNowPlayingTitle);
        tvNowPlayingBadge = findViewById(R.id.tvNowPlayingBadge);
        seekBar = findViewById(R.id.seekBar);
        tvCurrentTime = findViewById(R.id.tvCurrentTime);
        tvTotalTime = findViewById(R.id.tvTotalTime);
        btnPlayPause = findViewById(R.id.btnPlayPause);
        btnRewind = findViewById(R.id.btnRewind);
        btnForward = findViewById(R.id.btnForward);
        btnMute = findViewById(R.id.btnMute);
        btnSpeed = findViewById(R.id.btnSpeed);
        btnFullscreen = findViewById(R.id.btnFullscreen);

        hexInspectorCard = findViewById(R.id.hexInspectorCard);
        tvInspectorMeta = findViewById(R.id.tvInspectorMeta);
        tvHexDump = findViewById(R.id.tvHexDump);

        listSectionContainer = findViewById(R.id.listSectionContainer);
        etSearch = findViewById(R.id.etSearch);
        btnFilterAll = findViewById(R.id.btnFilterAll);
        btnFilterPlayable = findViewById(R.id.btnFilterPlayable);
        btnFilterOther = findViewById(R.id.btnFilterOther);
        btnFilterUnknown = findViewById(R.id.btnFilterUnknown);
        spinnerFormat = findViewById(R.id.spinnerFormat);
        tvResultCount = findViewById(R.id.tvResultCount);
        recyclerView = findViewById(R.id.recyclerView);

        surfaceView.getHolder().addCallback(this);
    }

    private void setupLaunchers() {
        folderPickerLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                        Uri treeUri = result.getData().getData();
                        if (treeUri != null) {
                            try {
                                final int flags = result.getData().getFlags()
                                        & (Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                getContentResolver().takePersistableUriPermission(
                                        treeUri,
                                        flags != 0 ? flags : Intent.FLAG_GRANT_READ_URI_PERMISSION
                                );
                            } catch (SecurityException ignored) {
                            }
                            startFolderScan(treeUri);
                        }
                    }
                }
        );

        createCopyLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (result.getResultCode() == Activity.RESULT_OK
                            && result.getData() != null
                            && result.getData().getData() != null
                            && selectedItem != null) {
                        copySelectedFileTo(result.getData().getData(), selectedItem.uri);
                    }
                }
        );

        btnSelectFolder.setOnClickListener(v -> openFolderPicker());
        btnLangToggle.setOnClickListener(v -> toggleAppLanguage());
        btnExportCopy.setOnClickListener(v -> promptExportCopy());
    }

    private void setupRecyclerAndFilters() {
        adapter = new MediaAdapter(this::onMediaItemSelected);
        recyclerView.setLayoutManager(new LinearLayoutManager(this));
        recyclerView.setHasFixedSize(true);
        recyclerView.setItemViewCacheSize(24);
        recyclerView.setAdapter(adapter);

        etSearch.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
                searchQuery = s != null ? s.toString().trim().toLowerCase(Locale.US) : "";
                applyFilters();
            }

            @Override
            public void afterTextChanged(Editable s) {
            }
        });

        btnFilterAll.setOnClickListener(v -> {
            currentFilter = FilterMode.ALL;
            updateFilterButtonStyles();
            applyFilters();
        });
        btnFilterPlayable.setOnClickListener(v -> {
            currentFilter = FilterMode.PLAYABLE_VIDEO;
            updateFilterButtonStyles();
            applyFilters();
        });
        btnFilterOther.setOnClickListener(v -> {
            currentFilter = FilterMode.OTHER_MEDIA;
            updateFilterButtonStyles();
            applyFilters();
        });
        btnFilterUnknown.setOnClickListener(v -> {
            currentFilter = FilterMode.UNKNOWN;
            updateFilterButtonStyles();
            applyFilters();
        });

        setupFormatSpinner(new ArrayList<>());
    }

    private void setupFormatSpinner(List<String> formats) {
        availableFormats.clear();
        availableFormats.add(getString(R.string.filter_format_all));
        availableFormats.addAll(formats);

        ArrayAdapter<String> spinnerAdapter = new ArrayAdapter<>(
                this,
                R.layout.item_spinner,
                availableFormats
        );
        spinnerAdapter.setDropDownViewResource(R.layout.item_spinner);
        spinnerFormat.setAdapter(spinnerAdapter);
        spinnerFormat.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                if (view instanceof TextView) {
                    ((TextView) view).setTextColor(ContextCompat.getColor(MainActivity.this, R.color.text_primary));
                }
                if (position == 0) {
                    selectedFormatFilter = "ALL";
                } else if (position < availableFormats.size()) {
                    selectedFormatFilter = availableFormats.get(position);
                }
                applyFilters();
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {
                selectedFormatFilter = "ALL";
                applyFilters();
            }
        });
    }

    private void setupPlayerControls() {
        btnPlayPause.setOnClickListener(v -> togglePlayPause());
        btnRewind.setOnClickListener(v -> seekRelative(-5000));
        btnForward.setOnClickListener(v -> seekRelative(5000));
        btnMute.setOnClickListener(v -> toggleMute());
        btnSpeed.setOnClickListener(v -> cyclePlaybackSpeed());
        btnFullscreen.setOnClickListener(v -> toggleFullscreen());

        seekBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar bar, int progress, boolean fromUser) {
                if (fromUser) {
                    tvCurrentTime.setText(formatDuration(progress));
                }
            }

            @Override
            public void onStartTrackingTouch(SeekBar bar) {
                userSeeking = true;
            }

            @Override
            public void onStopTrackingTouch(SeekBar bar) {
                userSeeking = false;
                if (mediaPlayer != null && playerPrepared) {
                    try {
                        mediaPlayer.seekTo(bar.getProgress());
                    } catch (IllegalStateException ignored) {
                    }
                }
            }
        });
    }

    private void setupBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (isFullscreen) {
                    setFullscreen(false);
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });
    }

    private void openFolderPicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        folderPickerLauncher.launch(intent);
    }

    private void startFolderScan(Uri treeUri) {
        releasePlayer();
        selectedItem = null;
        allItems.clear();
        filteredItems.clear();
        adapter.setItems(filteredItems);
        showIdlePlayerState();

        DocumentFile rootDoc = DocumentFile.fromTreeUri(this, treeUri);
        String folderName = (rootDoc != null && rootDoc.getName() != null) ? rootDoc.getName() : "Folder";

        scanProgressCard.setVisibility(View.VISIBLE);
        progressBarScan.setIndeterminate(true);
        tvScanStatus.setText(getString(R.string.scanning_preparing, folderName));
        tvFolderSummary.setText(folderName);

        scannerTask.cancel();
        scannerTask.startScan(this, treeUri, new MediaScannerTask.ScanCallback() {
            @Override
            public void onProgress(int processed, int total, String currentName) {
                if (total > 0) {
                    progressBarScan.setIndeterminate(false);
                    progressBarScan.setMax(total);
                    progressBarScan.setProgress(processed);
                    tvScanStatus.setText(getString(R.string.scanning_progress, processed, total, currentName));
                } else {
                    progressBarScan.setIndeterminate(true);
                    tvScanStatus.setText(getString(R.string.scanning_preparing, folderName));
                }
            }

            @Override
            public void onComplete(List<MediaItem> items) {
                scanProgressCard.setVisibility(View.GONE);
                allItems.clear();
                allItems.addAll(items);

                int videoCount = 0;
                Set<String> formats = new LinkedHashSet<>();
                for (MediaItem item : allItems) {
                    if (item.detection.kind == MagicBytesDetector.MediaKind.VIDEO) {
                        videoCount++;
                    }
                    formats.add(item.detection.format);
                }

                tvFolderSummary.setText(getString(
                        R.string.folder_summary_format,
                        folderName,
                        allItems.size(),
                        videoCount
                ));

                selectedFormatFilter = "ALL";
                setupFormatSpinner(new ArrayList<>(formats));
                applyFilters();
            }

            @Override
            public void onError(String message) {
                scanProgressCard.setVisibility(View.GONE);
                Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    private void applyFilters() {
        filteredItems.clear();
        for (MediaItem item : allItems) {
            if (currentFilter == FilterMode.PLAYABLE_VIDEO
                    && item.detection.category != MagicBytesDetector.Category.PLAYABLE_VIDEO) {
                continue;
            }
            if (currentFilter == FilterMode.OTHER_MEDIA
                    && item.detection.category != MagicBytesDetector.Category.OTHER_MEDIA) {
                continue;
            }
            if (currentFilter == FilterMode.UNKNOWN
                    && item.detection.category != MagicBytesDetector.Category.UNKNOWN) {
                continue;
            }
            if (!"ALL".equals(selectedFormatFilter)
                    && !item.detection.format.equalsIgnoreCase(selectedFormatFilter)) {
                continue;
            }
            if (!searchQuery.isEmpty()) {
                String haystack = (item.name + " " + item.detection.format + " "
                        + item.detection.containerLabel + " " + item.detection.brand)
                        .toLowerCase(Locale.US);
                if (!haystack.contains(searchQuery)) {
                    continue;
                }
            }
            filteredItems.add(item);
        }

        adapter.setItems(filteredItems);
        tvResultCount.setText(getString(R.string.results_count, filteredItems.size(), allItems.size()));
    }

    private void onMediaItemSelected(MediaItem item) {
        selectedItem = item;
        adapter.setSelectedUri(item.uri);
        updateInspectorCard(item);
        playMediaItem(item);
    }

    private void updateInspectorCard(MediaItem item) {
        hexInspectorCard.setVisibility(View.VISIBLE);
        String meta = item.detection.containerLabel
                + " • " + item.detection.mimeType
                + " • " + getString(R.string.signature_offset_label, item.detection.signatureOffset);
        tvInspectorMeta.setText(meta);
        tvHexDump.setText(MagicBytesDetector.formatHexDump(item.headerBytes, item.headerLength));
    }

    private void playMediaItem(MediaItem item) {
        releasePlayer();

        tvNowPlayingTitle.setText(item.name);
        tvNowPlayingBadge.setText(item.detection.format);
        tvCurrentTime.setText(R.string.time_zero);
        tvTotalTime.setText(R.string.time_zero);
        seekBar.setProgress(0);
        seekBar.setMax(100);

        emptyPlayerOverlay.setVisibility(View.GONE);
        diagnosticBanner.setVisibility(View.GONE);
        ivImagePreview.setVisibility(View.GONE);
        ivImagePreview.setImageBitmap(null);
        audioOverlay.setVisibility(View.GONE);

        if (item.detection.kind == MagicBytesDetector.MediaKind.EMPTY
                || item.detection.kind == MagicBytesDetector.MediaKind.UNKNOWN) {
            surfaceView.setVisibility(View.GONE);
            playerControlsPanel.setVisibility(View.GONE);
            diagnosticBanner.setVisibility(View.VISIBLE);
            btnExportCopy.setVisibility(View.GONE);
            tvDiagnosticTitle.setText(R.string.diag_unknown_title);
            tvDiagnosticMessage.setText(
                    item.detection.kind == MagicBytesDetector.MediaKind.EMPTY
                            ? getString(R.string.diag_empty_body)
                            : getString(R.string.diag_unknown_body, item.hexPreview)
            );
            return;
        }

        if (item.detection.kind == MagicBytesDetector.MediaKind.IMAGE) {
            surfaceView.setVisibility(View.GONE);
            playerControlsPanel.setVisibility(View.GONE);
            ivImagePreview.setVisibility(View.VISIBLE);
            loadDownsampledImage(item.uri);
            return;
        }

        boolean isVideo = item.detection.kind == MagicBytesDetector.MediaKind.VIDEO;
        surfaceView.setVisibility(isVideo ? View.VISIBLE : View.GONE);
        audioOverlay.setVisibility(isVideo ? View.GONE : View.VISIBLE);
        if (!isVideo) {
            tvAudioLabel.setText(item.detection.containerLabel + "\n" + item.name);
        }
        playerControlsPanel.setVisibility(View.VISIBLE);

        startNativeMediaPlayer(item, isVideo);
    }

    private void startNativeMediaPlayer(MediaItem item, boolean isVideo) {
        try {
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setAudioAttributes(
                    new AudioAttributes.Builder()
                            .setContentType(isVideo
                                    ? AudioAttributes.CONTENT_TYPE_MOVIE
                                    : AudioAttributes.CONTENT_TYPE_MUSIC)
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .build()
            );

            if (isVideo && surfaceReady) {
                mediaPlayer.setDisplay(surfaceView.getHolder());
            }

            mediaPlayer.setDataSource(this, item.uri);

            mediaPlayer.setOnPreparedListener(mp -> {
                if (selectedItem == null || !selectedItem.uri.equals(item.uri)) return;
                playerPrepared = true;
                item.playbackStatus = MediaItem.PlaybackStatus.PLAYABLE;
                adapter.refreshItem(item);

                if (isVideo) {
                    adjustSurfaceAspectRatio(mp.getVideoWidth(), mp.getVideoHeight());
                }

                int duration = Math.max(mp.getDuration(), 0);
                seekBar.setMax(duration > 0 ? duration : 100);
                tvTotalTime.setText(formatDuration(duration));

                applyMuteState();
                applyPlaybackSpeed();
                mp.start();
                btnPlayPause.setImageResource(R.drawable.ic_pause);
                uiHandler.removeCallbacks(progressRunnable);
                uiHandler.post(progressRunnable);
            });

            mediaPlayer.setOnVideoSizeChangedListener((mp, width, height) -> {
                if (isVideo) {
                    adjustSurfaceAspectRatio(width, height);
                }
            });

            mediaPlayer.setOnCompletionListener(mp -> {
                btnPlayPause.setImageResource(R.drawable.ic_play);
                if (playerPrepared) {
                    seekBar.setProgress(seekBar.getMax());
                    tvCurrentTime.setText(tvTotalTime.getText());
                }
            });

            mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                handleNativeCodecError(item, what, extra);
                return true;
            });

            mediaPlayer.prepareAsync();
        } catch (Exception e) {
            handleNativeCodecError(item, -1, -1);
        }
    }

    private void handleNativeCodecError(MediaItem item, int what, int extra) {
        releasePlayer();
        item.playbackStatus = MediaItem.PlaybackStatus.CODEC_ERROR;
        item.playbackErrorDetail = "MediaPlayer (" + what + ", " + extra + ")";
        adapter.refreshItem(item);

        surfaceView.setVisibility(View.GONE);
        audioOverlay.setVisibility(View.GONE);
        playerControlsPanel.setVisibility(View.GONE);
        diagnosticBanner.setVisibility(View.VISIBLE);

        tvDiagnosticTitle.setText(getString(R.string.diag_codec_title, item.detection.format));
        tvDiagnosticMessage.setText(getString(
                R.string.diag_codec_body,
                item.detection.containerLabel,
                item.detection.signatureOffset,
                item.getSuggestedFilename()
        ));

        if (item.detection.suggestedExtension != null && !item.detection.suggestedExtension.isEmpty()) {
            btnExportCopy.setVisibility(View.VISIBLE);
            btnExportCopy.setText(getString(R.string.btn_export_copy, item.getSuggestedFilename()));
        } else {
            btnExportCopy.setVisibility(View.GONE);
        }
    }

    private void loadDownsampledImage(Uri imageUri) {
        helperExecutor.execute(() -> {
            try {
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                try (InputStream is1 = getContentResolver().openInputStream(imageUri)) {
                    if (is1 != null) BitmapFactory.decodeStream(is1, null, bounds);
                }

                int sampleSize = 1;
                while ((bounds.outWidth / sampleSize) > 1280 || (bounds.outHeight / sampleSize) > 1280) {
                    sampleSize *= 2;
                }

                BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
                decodeOpts.inSampleSize = sampleSize;
                Bitmap bitmap = null;
                try (InputStream is2 = getContentResolver().openInputStream(imageUri)) {
                    if (is2 != null) bitmap = BitmapFactory.decodeStream(is2, null, decodeOpts);
                }

                final Bitmap finalBmp = bitmap;
                uiHandler.post(() -> {
                    if (selectedItem != null && selectedItem.uri.equals(imageUri) && finalBmp != null) {
                        ivImagePreview.setImageBitmap(finalBmp);
                    }
                });
            } catch (Exception ignored) {
            }
        });
    }

    private void adjustSurfaceAspectRatio(int videoWidth, int videoHeight) {
        if (videoWidth <= 0 || videoHeight <= 0) return;
        playerStageContainer.post(() -> {
            int containerW = playerStageContainer.getWidth();
            int containerH = playerStageContainer.getHeight();
            if (containerW <= 0 || containerH <= 0) return;

            float videoRatio = (float) videoWidth / (float) videoHeight;
            float containerRatio = (float) containerW / (float) containerH;

            int targetW;
            int targetH;
            if (videoRatio > containerRatio) {
                targetW = containerW;
                targetH = Math.round(containerW / videoRatio);
            } else {
                targetH = containerH;
                targetW = Math.round(containerH * videoRatio);
            }

            FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(targetW, targetH, Gravity.CENTER);
            surfaceView.setLayoutParams(params);
        });
    }

    private void togglePlayPause() {
        if (mediaPlayer == null || !playerPrepared) return;
        try {
            if (mediaPlayer.isPlaying()) {
                mediaPlayer.pause();
                btnPlayPause.setImageResource(R.drawable.ic_play);
            } else {
                mediaPlayer.start();
                btnPlayPause.setImageResource(R.drawable.ic_pause);
                uiHandler.removeCallbacks(progressRunnable);
                uiHandler.post(progressRunnable);
            }
        } catch (IllegalStateException ignored) {
        }
    }

    private void seekRelative(int deltaMs) {
        if (mediaPlayer == null || !playerPrepared) return;
        try {
            int duration = Math.max(mediaPlayer.getDuration(), 0);
            int target = Math.max(0, Math.min(duration, mediaPlayer.getCurrentPosition() + deltaMs));
            mediaPlayer.seekTo(target);
            seekBar.setProgress(target);
            tvCurrentTime.setText(formatDuration(target));
        } catch (IllegalStateException ignored) {
        }
    }

    private void toggleMute() {
        isMuted = !isMuted;
        applyMuteState();
    }

    private void applyMuteState() {
        btnMute.setImageResource(isMuted ? R.drawable.ic_volume_off : R.drawable.ic_volume_on);
        if (mediaPlayer != null && playerPrepared) {
            try {
                float vol = isMuted ? 0f : 1f;
                mediaPlayer.setVolume(vol, vol);
            } catch (IllegalStateException ignored) {
            }
        }
    }

    private void cyclePlaybackSpeed() {
        speedIndex = (speedIndex + 1) % SPEED_STEPS.length;
        applyPlaybackSpeed();
    }

    private void applyPlaybackSpeed() {
        float speed = SPEED_STEPS[speedIndex];
        String label = (speed == (int) speed)
                ? String.format(Locale.US, "%dx", (int) speed)
                : String.format(Locale.US, "%.2fx", speed).replaceAll("0+$", "") + "";
        if (speed == 1.0f) label = "1x";
        if (speed == 0.5f) label = "0.5x";
        if (speed == 1.25f) label = "1.25x";
        if (speed == 1.5f) label = "1.5x";
        if (speed == 2.0f) label = "2x";
        btnSpeed.setText(label);

        if (mediaPlayer != null && playerPrepared && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                boolean wasPlaying = mediaPlayer.isPlaying();
                PlaybackParams params = mediaPlayer.getPlaybackParams();
                params.setSpeed(speed);
                mediaPlayer.setPlaybackParams(params);
                if (!wasPlaying) {
                    mediaPlayer.pause();
                }
            } catch (Exception ignored) {
            }
        }
    }

    private void toggleFullscreen() {
        setFullscreen(!isFullscreen);
    }

    private void setFullscreen(boolean enable) {
        isFullscreen = enable;
        topHeaderLayout.setVisibility(enable ? View.GONE : View.VISIBLE);
        scanProgressCard.setVisibility(View.GONE);
        hexInspectorCard.setVisibility(enable || selectedItem == null ? View.GONE : View.VISIBLE);
        listSectionContainer.setVisibility(enable ? View.GONE : View.VISIBLE);

        LinearLayout.LayoutParams stageParams =
                (LinearLayout.LayoutParams) playerStageContainer.getLayoutParams();
        LinearLayout.LayoutParams cardParams =
                (LinearLayout.LayoutParams) playerCard.getLayoutParams();

        if (enable) {
            cardParams.height = ViewGroup.LayoutParams.MATCH_PARENT;
            stageParams.height = 0;
            stageParams.weight = 1f;
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            int px = Math.round(220 * getResources().getDisplayMetrics().density);
            cardParams.height = ViewGroup.LayoutParams.WRAP_CONTENT;
            stageParams.height = px;
            stageParams.weight = 0f;
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
        playerCard.setLayoutParams(cardParams);
        playerStageContainer.setLayoutParams(stageParams);

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            if (enable) {
                controller.hide(WindowInsetsCompat.Type.systemBars());
                controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            } else {
                controller.show(WindowInsetsCompat.Type.systemBars());
            }
        }

        if (mediaPlayer != null && playerPrepared) {
            adjustSurfaceAspectRatio(mediaPlayer.getVideoWidth(), mediaPlayer.getVideoHeight());
        }
    }

    private void promptExportCopy() {
        if (selectedItem == null) return;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(selectedItem.detection.mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, selectedItem.getSuggestedFilename());
        createCopyLauncher.launch(intent);
    }

    private void copySelectedFileTo(Uri destUri, Uri sourceUri) {
        Toast.makeText(this, R.string.exporting_copy, Toast.LENGTH_SHORT).show();
        helperExecutor.execute(() -> {
            boolean ok = false;
            try (InputStream in = getContentResolver().openInputStream(sourceUri);
                 OutputStream out = getContentResolver().openOutputStream(destUri)) {
                if (in != null && out != null) {
                    byte[] buffer = new byte[32768];
                    int len;
                    while ((len = in.read(buffer)) > 0) {
                        out.write(buffer, 0, len);
                    }
                    out.flush();
                    ok = true;
                }
            } catch (IOException ignored) {
            }
            final boolean success = ok;
            uiHandler.post(() -> Toast.makeText(
                    MainActivity.this,
                    success ? R.string.export_success : R.string.export_failed,
                    Toast.LENGTH_LONG
            ).show());
        });
    }

    private void showIdlePlayerState() {
        surfaceView.setVisibility(View.GONE);
        ivImagePreview.setVisibility(View.GONE);
        audioOverlay.setVisibility(View.GONE);
        diagnosticBanner.setVisibility(View.GONE);
        playerControlsPanel.setVisibility(View.GONE);
        hexInspectorCard.setVisibility(View.GONE);
        emptyPlayerOverlay.setVisibility(View.VISIBLE);
        tvEmptyPlayerHint.setText(R.string.player_empty_hint);
    }

    private void releasePlayer() {
        uiHandler.removeCallbacks(progressRunnable);
        playerPrepared = false;
        if (mediaPlayer != null) {
            try {
                mediaPlayer.reset();
            } catch (IllegalStateException ignored) {
            }
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }
        btnPlayPause.setImageResource(R.drawable.ic_play);
    }

    private void updateFilterButtonStyles() {
        styleFilterButton(btnFilterAll, currentFilter == FilterMode.ALL);
        styleFilterButton(btnFilterPlayable, currentFilter == FilterMode.PLAYABLE_VIDEO);
        styleFilterButton(btnFilterOther, currentFilter == FilterMode.OTHER_MEDIA);
        styleFilterButton(btnFilterUnknown, currentFilter == FilterMode.UNKNOWN);
    }

    private void styleFilterButton(Button btn, boolean active) {
        btn.setBackgroundResource(active ? R.drawable.bg_filter_active : R.drawable.bg_filter_idle);
        btn.setTextColor(ContextCompat.getColor(this, active ? R.color.white : R.color.text_secondary));
    }

    private void toggleAppLanguage() {
        Locale current = getResources().getConfiguration().getLocales().get(0);
        String nextLang = "ar".equals(current.getLanguage()) ? "en" : "ar";
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(KEY_LANG, nextLang)
                .apply();
        recreate();
    }

    private void updateLangToggleText() {
        Locale current = getResources().getConfiguration().getLocales().get(0);
        btnLangToggle.setText("ar".equals(current.getLanguage()) ? "EN" : "AR");
    }

    private static String formatDuration(int ms) {
        if (ms <= 0) return "00:00";
        int totalSec = ms / 1000;
        int hours = totalSec / 3600;
        int mins = (totalSec % 3600) / 60;
        int secs = totalSec % 60;
        if (hours > 0) {
            return String.format(Locale.US, "%d:%02d:%02d", hours, mins, secs);
        }
        return String.format(Locale.US, "%02d:%02d", mins, secs);
    }

    @Override
    public void surfaceCreated(@NonNull SurfaceHolder holder) {
        surfaceReady = true;
        if (mediaPlayer != null) {
            try {
                mediaPlayer.setDisplay(holder);
            } catch (IllegalStateException ignored) {
            }
        }
    }

    @Override
    public void surfaceChanged(@NonNull SurfaceHolder holder, int format, int width, int height) {
        if (mediaPlayer != null && playerPrepared) {
            adjustSurfaceAspectRatio(mediaPlayer.getVideoWidth(), mediaPlayer.getVideoHeight());
        }
    }

    @Override
    public void surfaceDestroyed(@NonNull SurfaceHolder holder) {
        surfaceReady = false;
        if (mediaPlayer != null) {
            try {
                mediaPlayer.setDisplay(null);
            } catch (IllegalStateException ignored) {
            }
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (mediaPlayer != null && playerPrepared) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.pause();
                    btnPlayPause.setImageResource(R.drawable.ic_play);
                }
            } catch (IllegalStateException ignored) {
            }
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        releasePlayer();
        if (scannerTask != null) {
            scannerTask.shutdown();
        }
        helperExecutor.shutdownNow();
    }
}
