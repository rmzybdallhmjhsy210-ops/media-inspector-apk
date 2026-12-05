import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileUp,
  FolderOpen,
  Layers,
  Languages,
  Search,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { FileListPanel } from './components/FileListPanel';
import { MediaPlayerPanel } from './components/MediaPlayerPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { TRANSLATIONS, type Language } from './i18n/translations';
import {
  computeSummaryStats,
  filterAndSortMedia,
  getDistinctFormats,
  paginateItems,
  type FilterCategory,
  type SortField,
} from './utils/filtering';
import {
  formatFileSize,
  inspectLocalFile,
  type ScannedMediaFile,
} from './utils/magicBytes';
import { generateSampleBatch } from './utils/sampleBatch';

interface ScanProgress {
  active: boolean;
  processed: number;
  total: number;
}

async function collectFilesFromEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    return new Promise((resolve) => {
      (entry as FileSystemFileEntry).file(
        (file) => resolve([file]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const entries: FileSystemEntry[] = [];
    const readBatch = (): Promise<FileSystemEntry[]> =>
      new Promise((resolve) => {
        reader.readEntries(
          (batch) => resolve(batch),
          () => resolve([])
        );
      });

    let batch = await readBatch();
    while (batch.length > 0) {
      entries.push(...batch);
      batch = await readBatch();
    }

    const nested = await Promise.all(entries.map((e) => collectFilesFromEntry(e)));
    return nested.flat();
  }
  return [];
}

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const t = TRANSLATIONS[lang];
  const isOnline = useOnlineStatus();

  const [files, setFiles] = useState<ScannedMediaFile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('all');
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortField>('name');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgress>({
    active: false,
    processed: 0,
    total: 0,
  });

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const scanRunIdRef = useRef(0);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Attach webkitdirectory cleanly for folder selection across browsers
  useEffect(() => {
    const el = folderInputRef.current;
    if (el) {
      el.setAttribute('webkitdirectory', '');
      el.setAttribute('directory', '');
    }
  }, []);

  const processFileList = useCallback(async (rawFiles: File[]) => {
    if (rawFiles.length === 0) return;

    const runId = ++scanRunIdRef.current;
    const total = rawFiles.length;
    setScanProgress({ active: true, processed: 0, total });
    setSearchQuery('');
    setCategoryFilter('all');
    setFormatFilter('ALL');
    setPage(1);

    const CHUNK_SIZE = 32;
    const scanned: ScannedMediaFile[] = [];

    for (let offset = 0; offset < total; offset += CHUNK_SIZE) {
      if (scanRunIdRef.current !== runId) return;

      const slice = rawFiles.slice(offset, offset + CHUNK_SIZE);
      const chunkResults = await Promise.all(slice.map((file) => inspectLocalFile(file)));
      scanned.push(...chunkResults);

      setScanProgress({
        active: true,
        processed: Math.min(offset + CHUNK_SIZE, total),
        total,
      });

      // Yield to browser paint loop so progress bar updates smoothly on 400+ files
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    if (scanRunIdRef.current !== runId) return;

    setFiles(scanned);
    setSelectedId(scanned[0]?.id ?? null);
    setScanProgress({ active: false, processed: total, total });
  }, []);

  const handleInputFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (list.length > 0) {
      void processFileList(list);
    }
  };

  const handleLoadSampleBatch = () => {
    const batch = generateSampleBatch(400);
    void processFileList(batch);
  };

  const handleClearBatch = () => {
    scanRunIdRef.current++;
    setScanProgress({ active: false, processed: 0, total: 0 });
    setFiles([]);
    setSelectedId(null);
    setSearchQuery('');
    setCategoryFilter('all');
    setFormatFilter('ALL');
    setPage(1);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const items = e.dataTransfer.items;
    if (items && items.length > 0) {
      const entries: FileSystemEntry[] = [];
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry?.();
        if (entry) entries.push(entry);
      }
      if (entries.length > 0) {
        const nested = await Promise.all(entries.map((entry) => collectFilesFromEntry(entry)));
        const flattened = nested.flat();
        if (flattened.length > 0) {
          void processFileList(flattened);
          return;
        }
      }
    }

    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length > 0) {
      void processFileList(droppedFiles);
    }
  };

  const handlePlaybackResult = useCallback(
    (id: string, status: 'playable' | 'error', detail?: string) => {
      setFiles((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, playbackStatus: status, playbackErrorDetail: detail }
            : item
        )
      );
    },
    []
  );

  const stats = useMemo(() => computeSummaryStats(files), [files]);
  const distinctFormats = useMemo(() => getDistinctFormats(files), [files]);

  const filteredFiles = useMemo(
    () => filterAndSortMedia(files, searchQuery, categoryFilter, formatFilter, sortBy),
    [files, searchQuery, categoryFilter, formatFilter, sortBy]
  );

  const pagination = useMemo(
    () => paginateItems(filteredFiles, page, pageSize),
    [filteredFiles, page, pageSize]
  );

  useEffect(() => {
    if (page !== pagination.currentPage) {
      setPage(pagination.currentPage);
    }
  }, [page, pagination.currentPage]);

  const selectedFile = useMemo(
    () => files.find((item) => item.id === selectedId) ?? null,
    [files, selectedId]
  );

  const selectedIndexInFiltered = useMemo(
    () => (selectedId ? filteredFiles.findIndex((item) => item.id === selectedId) : -1),
    [filteredFiles, selectedId]
  );

  const handlePrevFile = () => {
    if (selectedIndexInFiltered > 0) {
      setSelectedId(filteredFiles[selectedIndexInFiltered - 1].id);
    }
  };

  const handleNextFile = () => {
    if (selectedIndexInFiltered >= 0 && selectedIndexInFiltered < filteredFiles.length - 1) {
      setSelectedId(filteredFiles[selectedIndexInFiltered + 1].id);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setFormatFilter('ALL');
    setPage(1);
  };

  const scanPct =
    scanProgress.total > 0
      ? Math.round((scanProgress.processed / scanProgress.total) * 100)
      : 0;

  return (
    <div
      className="min-h-screen bg-[#0B0E14] text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* Hidden File Inputs */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        onChange={handleInputFiles}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        data-testid="folder-input"
      />
      <input
        ref={multiFileInputRef}
        type="file"
        multiple
        onChange={handleInputFiles}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        data-testid="files-input"
      />

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="border-b border-[#232B3A] bg-[#0B0E14]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3.5 sm:gap-8 sm:px-6">
          <span className="min-w-0 truncate text-base font-bold tracking-tight text-white whitespace-nowrap sm:text-lg">
            {t.appTitle}
          </span>

          <nav
            aria-label="Primary workspace sections"
            className="hidden items-center gap-6 text-xs font-medium text-slate-400 lg:flex"
          >
            <a href="#workspace" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.privacyNote}
            </a>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-emerald-400 whitespace-nowrap shrink-0">{t.offlineReady}</span>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-400"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              <span>{t.selectFolder}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Action Toolbar */}
      <div id="workspace" className="border-b border-[#232B3A] bg-[#0E131C]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#232B3A] bg-[#121721] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-blue-500/60 hover:text-white whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
              <span>{t.selectFolder}</span>
            </button>

            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#232B3A] bg-[#121721] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-blue-500/60 hover:text-white whitespace-nowrap shrink-0"
            >
              <FileUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{t.selectFiles}</span>
            </button>

            <button
              type="button"
              onClick={handleLoadSampleBatch}
              className="inline-flex items-center gap-2 rounded-lg border border-[#232B3A] bg-[#121721] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-blue-500/60 hover:text-white whitespace-nowrap shrink-0"
            >
              <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{t.loadSampleBatch}</span>
            </button>

            {files.length > 0 && (
              <button
                type="button"
                onClick={handleClearBatch}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#232B3A] bg-[#121721] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.clearBatch}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton t={t} />
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
              aria-label={lang === 'ar' ? 'Switch to English (LTR)' : 'التبديل إلى العربية (RTL)'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#232B3A] bg-[#121721] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-500/60 hover:text-white whitespace-nowrap shrink-0"
            >
              <Languages className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
              <span>{lang === 'ar' ? 'EN · LTR' : 'عربي · RTL'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 space-y-5">
        {/* Offline Mode Notice */}
        {!isOnline && (
          <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {/* Drag Overlay Banner */}
        {isDragging && (
          <div className="rounded-xl border-2 border-dashed border-blue-500 bg-blue-500/10 p-6 text-center">
            <p className="text-sm font-semibold text-blue-200">{t.dropHintTitle}</p>
            <p className="mt-1 text-xs text-slate-300">{t.dropHintSubtitle}</p>
          </div>
        )}

        {/* Scanning Progress Bar */}
        {scanProgress.active && (
          <section
            aria-label={t.scanningTitle}
            className="rounded-xl border border-[#232B3A] bg-[#121721] p-4 sm:p-5"
            data-testid="scan-progress"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">{t.scanningTitle}</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {scanProgress.processed} {t.scanningOf} {scanProgress.total} ({scanPct}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={scanPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B0E14]"
            >
              <div
                className="h-full bg-blue-500 transition-transform duration-150 ease-out origin-left"
                style={{ width: `${scanPct}%` }}
              />
            </div>
          </section>
        )}

        {/* Empty State */}
        {files.length === 0 && !scanProgress.active && (
          <section className="rounded-xl border border-[#232B3A] bg-[#121721] p-6 sm:p-10">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                {t.emptyTitle}
              </h1>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                {t.emptySubtitle}
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <FolderOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{t.selectFolder}</span>
                </button>
                <button
                  type="button"
                  onClick={() => multiFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#232B3A] bg-[#0B0E14] px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  <span>{t.selectFiles}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleBatch}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#232B3A] bg-[#0B0E14] px-5 py-3 text-sm font-medium text-emerald-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-200"
                >
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>{t.loadSampleBatch}</span>
                </button>
              </div>

              <div className="mt-8 rounded-lg border border-dashed border-[#2A3447] bg-[#0B0E14] px-5 py-4">
                <p className="text-xs font-medium text-slate-200">{t.dropHintTitle}</p>
                <p className="mt-1 text-xs text-slate-400">{t.dropHintSubtitle}</p>
              </div>

              <ul className="mt-8 grid gap-4 border-t border-[#232B3A] pt-6 text-start text-xs leading-relaxed text-slate-300 sm:grid-cols-3">
                <li>{t.emptyFeature1}</li>
                <li>{t.emptyFeature2}</li>
                <li>{t.emptyFeature3}</li>
              </ul>
            </div>
          </section>
        )}

        {/* Populated Inspector Workspace */}
        {files.length > 0 && (
          <div className="space-y-4">
            {/* Unboxed Summary Strip (Zero-pill discipline) */}
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#232B3A] pb-3 text-xs text-slate-300 tabular-nums"
              data-testid="batch-summary-stats"
            >
              <span className="font-semibold text-white">
                <span className="font-mono">{stats.total}</span> {t.statsFiles}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-emerald-400">
                <span className="font-mono">{stats.playableVideo}</span> {t.statsPlayable}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-300">
                <span className="font-mono">{stats.otherMedia}</span> {t.statsOther}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-400">
                <span className="font-mono">{stats.unknown}</span> {t.statsUnknown}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-400">
                <span dir="ltr" className="inline-block font-mono">
                  {formatFileSize(stats.totalBytes)}
                </span>{' '}
                {t.statsTotalSize}
              </span>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Segmented Filter Buttons */}
              <div
                role="group"
                aria-label="Filter files by detected type"
                className="flex flex-wrap items-center gap-1 rounded-lg border border-[#232B3A] bg-[#0E131C] p-1"
              >
                {(
                  [
                    { id: 'all', label: t.filterAll, count: stats.total },
                    { id: 'playable_video', label: t.filterPlayable, count: stats.playableVideo },
                    { id: 'other_media', label: t.filterOther, count: stats.otherMedia },
                    { id: 'unknown', label: t.filterUnknown, count: stats.unknown },
                  ] as const
                ).map((tab) => {
                  const active = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(tab.id);
                        setPage(1);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-[#171E2B] hover:text-white'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search, Specific Format, & Sort */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1 sm:w-72 sm:flex-none">
                  <Search
                    className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t.searchPlaceholder}
                    aria-label={t.searchPlaceholder}
                    className="h-9 w-full rounded-lg border border-[#232B3A] bg-[#121721] ps-9 pe-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setPage(1);
                      }}
                      aria-label="Clear search"
                      className="absolute top-1/2 end-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <select
                  value={formatFilter}
                  onChange={(e) => {
                    setFormatFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label={t.allFormats}
                  className="h-9 rounded-lg border border-[#232B3A] bg-[#121721] px-2.5 text-xs font-mono text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="ALL">{t.allFormats}</option>
                  {distinctFormats.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortField)}
                  aria-label={t.sortByName}
                  className="h-9 rounded-lg border border-[#232B3A] bg-[#121721] px-2.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="name">{t.sortByName}</option>
                  <option value="size">{t.sortBySize}</option>
                  <option value="format">{t.sortByFormat}</option>
                </select>
              </div>
            </div>

            {/* Split Workspace: File List + Video Player & Binary Inspector */}
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="lg:col-span-6 xl:col-span-7">
                <FileListPanel
                  items={pagination.items}
                  totalFiltered={filteredFiles.length}
                  selectedId={selectedId}
                  onSelect={(item) => setSelectedId(item.id)}
                  page={pagination.currentPage}
                  totalPages={pagination.totalPages}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                  onResetFilters={resetFilters}
                  t={t}
                  lang={lang}
                />
              </div>

              <div className="lg:sticky lg:top-4 lg:col-span-6 xl:col-span-5">
                <MediaPlayerPanel
                  selectedFile={selectedFile}
                  t={t}
                  lang={lang}
                  onPlaybackResult={handlePlaybackResult}
                  onPrevFile={handlePrevFile}
                  onNextFile={handleNextFile}
                  hasPrev={selectedIndexInFiltered > 0}
                  hasNext={
                    selectedIndexInFiltered >= 0 &&
                    selectedIndexInFiltered < filteredFiles.length - 1
                  }
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
