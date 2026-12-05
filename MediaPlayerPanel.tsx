import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileQuestion,
  Film,
  Image as ImageIcon,
  Maximize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import {
  formatFileSize,
  getSuggestedDownloadFilename,
  type ScannedMediaFile,
} from '../utils/magicBytes';
import { HexInspector } from './HexInspector';

interface MediaPlayerPanelProps {
  selectedFile: ScannedMediaFile | null;
  t: Translations;
  lang: Language;
  onPlaybackResult: (id: string, status: 'playable' | 'error', detail?: string) => void;
  onPrevFile: () => void;
  onNextFile: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MediaPlayerPanel: React.FC<MediaPlayerPanelProps> = ({
  selectedFile,
  t,
  lang,
  onPlaybackResult,
  onPrevFile,
  onNextFile,
  hasPrev,
  hasNext,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [videoError, setVideoError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const selectedFileId = selectedFile?.id ?? null;
  const selectedFileBlob = selectedFile?.file ?? null;

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setVideoError(null);

    if (!selectedFileId || !selectedFileBlob) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFileBlob);
    setObjectUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFileId, selectedFileBlob]);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid || videoError) return;
    if (vid.paused || vid.ended) {
      vid.play().catch(() => {
        // Ignore autoplay rejection
      });
    } else {
      vid.pause();
    }
  };

  const seekBy = (delta: number) => {
    const vid = videoRef.current;
    if (!vid || !Number.isFinite(vid.duration)) return;
    vid.currentTime = Math.min(Math.max(0, vid.currentTime + delta), vid.duration);
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  const handleFullscreen = () => {
    const container = playerContainerRef.current;
    if (!container) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (container.requestFullscreen) {
      container.requestFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (!selectedFile || selectedFile.detection.kind !== 'video') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(lang === 'ar' ? 5 : -5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(lang === 'ar' ? -5 : 5);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleDownloadCopy = () => {
    if (!selectedFile) return;
    const downloadUrl = objectUrl || URL.createObjectURL(selectedFile.file);
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = getSuggestedDownloadFilename(
      selectedFile.name,
      selectedFile.detection.suggestedExtension
    );
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    if (!objectUrl) {
      URL.revokeObjectURL(downloadUrl);
    }
  };

  if (!selectedFile) {
    return (
      <section
        aria-label={t.inspectorTitle}
        className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-[#232B3A] bg-[#121721] p-8 text-center"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#232B3A] bg-[#0B0E14] text-slate-400">
          <Film className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-100">{t.noFileSelected}</h2>
        <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-400">
          {t.noFileSelectedHint}
        </p>
      </section>
    );
  }

  const { detection } = selectedFile;
  const hasPlaybackError = videoError !== null || selectedFile.playbackStatus === 'error';
  const isNativeVideoCandidate =
    detection.kind === 'video' && detection.playbackSupport !== 'unsupported';
  const showCodecOrContainerDiagnostic =
    detection.kind === 'video' &&
    (detection.playbackSupport === 'unsupported' || hasPlaybackError);

  const suggestedName = getSuggestedDownloadFilename(
    selectedFile.name,
    detection.suggestedExtension
  );

  return (
    <section
      aria-label={t.inspectorTitle}
      className="flex flex-col rounded-xl border border-[#232B3A] bg-[#121721] p-4 sm:p-5"
      data-testid="media-inspector-panel"
    >
      {/* Top File Context Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{t.inspectorTitle}</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono text-blue-400">
              {detection.format}
            </span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono tabular-nums">
              {formatFileSize(selectedFile.size)}
            </span>
          </div>
          <h2
            className="mt-1 truncate font-mono text-base font-semibold text-white"
            title={selectedFile.relativePath}
          >
            {selectedFile.name}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrevFile}
            disabled={!hasPrev}
            aria-label={t.previousFile}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#232B3A] bg-[#0B0E14] text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {lang === 'ar' ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onNextFile}
            disabled={!hasNext}
            aria-label={t.nextFile}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#232B3A] bg-[#0B0E14] text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {lang === 'ar' ? (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {detection.suggestedExtension && (
            <button
              type="button"
              onClick={handleDownloadCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 py-2 text-xs font-medium text-blue-300 transition-colors hover:bg-blue-600/25 hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.downloadWithExt}</span>
              <span dir="ltr" className="font-mono">
                {detection.suggestedExtension}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Media Viewport */}
      {isNativeVideoCandidate && !showCodecOrContainerDiagnostic && objectUrl && (
        <div
          ref={playerContainerRef}
          className="overflow-hidden rounded-lg border border-[#232B3A] bg-[#06080C]"
        >
          <div className="relative aspect-video w-full bg-black">
            <video
              ref={videoRef}
              key={objectUrl}
              src={objectUrl}
              playsInline
              preload="metadata"
              onClick={togglePlay}
              onLoadedMetadata={(e) => {
                const vid = e.currentTarget;
                setDuration(vid.duration || 0);
                vid.playbackRate = playbackRate;
                vid.volume = volume;
                vid.muted = isMuted;
                onPlaybackResult(selectedFile.id, 'playable');
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onError={() => {
                const msg = `${detection.format} codec/container unsupported`;
                setVideoError(msg);
                onPlaybackResult(selectedFile.id, 'error', msg);
              }}
              className="h-full w-full cursor-pointer object-contain"
              data-testid="html5-video-player"
            />
          </div>

          {/* Custom Accessible Control Bar */}
          <div dir="ltr" className="border-t border-[#232B3A] bg-[#0B0E14] px-3 py-2.5 space-y-2">
            <div className="flex items-center gap-3">
              <span className="w-11 text-[11px] font-mono text-slate-300 tabular-nums">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.05}
                value={Math.min(currentTime, duration || 0)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (videoRef.current) {
                    videoRef.current.currentTime = val;
                  }
                  setCurrentTime(val);
                }}
                aria-label="Seek video timeline"
                className="h-1.5 flex-1 cursor-pointer accent-blue-500"
              />
              <span className="w-11 text-right text-[11px] font-mono text-slate-400 tabular-nums">
                {formatDuration(duration)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? t.pauseBtn : t.playBtn}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-500"
                >
                  {isPlaying ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isPlaying ? t.pauseBtn : t.playBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => seekBy(-5)}
                  aria-label="Rewind 5 seconds"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#232B3A] bg-[#121721] text-slate-300 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(5)}
                  aria-label="Forward 5 seconds"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#232B3A] bg-[#121721] text-slate-300 hover:text-white"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? t.unmuteBtn : t.muteBtn}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#232B3A] bg-[#121721] text-slate-300 hover:text-white"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    setIsMuted(v === 0);
                    if (videoRef.current) {
                      videoRef.current.volume = v;
                      videoRef.current.muted = v === 0;
                    }
                  }}
                  aria-label="Volume"
                  className="hidden w-20 cursor-pointer accent-blue-500 sm:block"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="playback-speed-select">
                  {t.speedLabel}
                </label>
                <select
                  id="playback-speed-select"
                  value={playbackRate}
                  onChange={(e) => {
                    const rate = Number(e.target.value);
                    setPlaybackRate(rate);
                    if (videoRef.current) {
                      videoRef.current.playbackRate = rate;
                    }
                  }}
                  className="h-9 rounded-md border border-[#232B3A] bg-[#121721] px-2 text-xs font-mono text-slate-200 tabular-nums focus:border-blue-500 focus:outline-none"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2.0x</option>
                </select>

                <button
                  type="button"
                  onClick={handleFullscreen}
                  aria-label={t.fullscreenBtn}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#232B3A] bg-[#121721] text-slate-300 hover:text-white"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              {t.keyboardHints}
            </p>
          </div>
        </div>
      )}

      {/* Unsupported Codec / Container Diagnostic */}
      {showCodecOrContainerDiagnostic && (
        <div
          className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-5"
          data-testid="codec-diagnostic-banner"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="text-sm font-semibold text-amber-200">
                {hasPlaybackError ? t.codecErrorTitle : t.containerOnlyTitle}{' '}
                <span dir="ltr" className="inline-block font-mono">
                  ({detection.format})
                </span>
              </h3>
              <p className="text-xs leading-relaxed text-slate-200">
                {hasPlaybackError ? t.codecErrorBody : t.containerOnlyBody}
              </p>
              {detection.suggestedExtension && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadCopy}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>{t.downloadWithExt}</span>
                    <span dir="ltr" className="font-mono">
                      ({suggestedName})
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Image Preview */}
      {detection.kind === 'image' && objectUrl && (
        <div className="overflow-hidden rounded-lg border border-[#232B3A] bg-[#0B0E14] p-4">
          {detection.playbackSupport === 'media_preview' ? (
            <div className="flex flex-col items-center gap-3">
              <img
                src={objectUrl}
                alt={selectedFile.name}
                className="max-h-64 rounded object-contain"
              />
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ImageIcon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>{t.imagePreviewCaption}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs text-amber-200">
              <span>{t.containerOnlyBody}</span>
              <button
                type="button"
                onClick={handleDownloadCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{suggestedName}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Audio Preview */}
      {detection.kind === 'audio' && objectUrl && (
        <div className="rounded-lg border border-[#232B3A] bg-[#0B0E14] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Music className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span>{t.audioPreviewCaption}</span>
          </div>
          <audio key={objectUrl} src={objectUrl} controls className="w-full" />
        </div>
      )}

      {/* Unknown / Corrupt Binary */}
      {(detection.kind === 'unknown' || detection.kind === 'empty') && (
        <div className="rounded-lg border border-[#232B3A] bg-[#0B0E14] p-5">
          <div className="flex items-start gap-3">
            <FileQuestion className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-200">{t.unknownBinaryTitle}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{t.unknownBinaryBody}</p>
            </div>
          </div>
        </div>
      )}

      {/* Magic Bytes & Container Inspector */}
      <div className="mt-4">
        <HexInspector item={selectedFile} t={t} />
      </div>
    </section>
  );
};
