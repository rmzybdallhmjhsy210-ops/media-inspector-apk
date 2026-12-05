import React from 'react';
import { ChevronLeft, ChevronRight, SearchX } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import { formatFileSize, type ScannedMediaFile } from '../utils/magicBytes';

interface FileListPanelProps {
  items: ScannedMediaFile[];
  totalFiltered: number;
  selectedId: string | null;
  onSelect: (item: ScannedMediaFile) => void;
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (size: number) => void;
  onResetFilters: () => void;
  t: Translations;
  lang: Language;
}

function getFormatColorClass(item: ScannedMediaFile): string {
  const { category, kind } = item.detection;
  if (category === 'playable_video') return 'text-emerald-400';
  if (kind === 'image' || kind === 'audio') return 'text-sky-400';
  if (category === 'other_media') return 'text-amber-400';
  return 'text-slate-400';
}

function getStatusLabel(item: ScannedMediaFile, t: Translations): { text: string; colorClass: string } {
  if (item.playbackStatus === 'error') {
    return { text: t.statusCodecError, colorClass: 'text-rose-400' };
  }
  if (item.playbackStatus === 'playable') {
    return { text: t.statusPlayable, colorClass: 'text-emerald-400' };
  }
  const { kind, playbackSupport } = item.detection;
  if (kind === 'image') return { text: t.statusPreviewImage, colorClass: 'text-sky-400' };
  if (kind === 'audio') return { text: t.statusPreviewAudio, colorClass: 'text-sky-400' };
  if (kind === 'unknown' || kind === 'empty') {
    return { text: t.statusUnknown, colorClass: 'text-slate-400' };
  }
  if (playbackSupport === 'unsupported') {
    return { text: t.statusExternalRecommended, colorClass: 'text-amber-400' };
  }
  if (playbackSupport === 'conditional') {
    return { text: t.statusReady, colorClass: 'text-amber-300' };
  }
  return { text: t.statusPlayable, colorClass: 'text-emerald-400' };
}

export const FileListPanel: React.FC<FileListPanelProps> = ({
  items,
  totalFiltered,
  selectedId,
  onSelect,
  page,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onResetFilters,
  t,
  lang,
}) => {
  if (totalFiltered === 0) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-[#232B3A] bg-[#121721] p-8 text-center">
        <SearchX className="h-8 w-8 text-slate-500" aria-hidden="true" />
        <h3 className="mt-3 text-sm font-semibold text-slate-200">{t.noResultsTitle}</h3>
        <p className="mt-1 text-xs text-slate-400">{t.noResultsSubtitle}</p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 rounded-lg border border-[#232B3A] bg-[#0B0E14] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-blue-500/60 hover:text-white"
        >
          {t.resetFilters}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[#232B3A] bg-[#121721]">
      {/* Desktop Compact Data Grid */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-[#232B3A] bg-[#0E131C] text-slate-400">
              <th scope="col" className="px-4 py-2.5 font-medium text-start">
                {t.colFile}
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium text-start">
                {t.colFormat}
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium text-end">
                {t.colSize}
              </th>
              <th scope="col" dir="ltr" className="px-3 py-2.5 font-medium text-left">
                {t.colHex}
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium text-start">
                {t.colStatus}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D2432]">
            {items.map((item) => {
              const isSelected = item.id === selectedId;
              const status = getStatusLabel(item, t);
              const fmtColor = getFormatColorClass(item);

              return (
                <tr
                  key={item.id}
                  className={`transition-colors ${
                    isSelected
                      ? 'bg-blue-600/15'
                      : 'hover:bg-[#171E2B]'
                  }`}
                >
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className="flex w-full flex-col text-start focus-visible:outline-2 focus-visible:outline-blue-500 rounded"
                    >
                      <span
                        className={`truncate max-w-[180px] font-mono text-xs font-medium ${
                          isSelected ? 'text-white' : 'text-slate-100'
                        }`}
                      >
                        {item.name}
                      </span>
                      {item.relativePath !== item.name && (
                        <span className="truncate max-w-[180px] text-[11px] text-slate-500">
                          {item.relativePath}
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      dir="ltr"
                      className="text-left font-mono text-xs"
                    >
                      <span className={`font-semibold ${fmtColor}`}>{item.detection.format}</span>
                      {item.detection.brand && (
                        <span className="ml-1.5 text-[11px] text-slate-400">
                          · {item.detection.brand}
                        </span>
                      )}
                    </button>
                  </td>
                  <td
                    dir="ltr"
                    className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap"
                  >
                    {formatFileSize(item.size)}
                  </td>
                  <td className="px-3 py-2.5" dir="ltr">
                    <code className="block max-w-[200px] truncate text-[11px] text-slate-400 tabular-nums">
                      {item.hexPreview}
                    </code>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span className={`text-xs font-medium ${status.colorClass}`}>{status.text}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Clean List Rows */}
      <div className="divide-y divide-[#1D2432] md:hidden">
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          const status = getStatusLabel(item, t);
          const fmtColor = getFormatColorClass(item);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={`flex w-full flex-col gap-1.5 px-4 py-3 text-start transition-colors ${
                isSelected ? 'bg-blue-600/15' : 'hover:bg-[#171E2B]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="truncate font-mono text-sm font-semibold text-white">
                  {item.name}
                </span>
                <span className={`font-mono text-xs font-semibold ${fmtColor}`}>
                  {item.detection.format}
                  {item.detection.brand ? ` · ${item.detection.brand}` : ''}
                </span>
              </div>
              <div className="flex w-full items-center justify-between gap-2 text-xs">
                <span dir="ltr" className="font-mono text-slate-400 tabular-nums">
                  {formatFileSize(item.size)}
                </span>
                <span className={`font-medium ${status.colorClass}`}>{status.text}</span>
              </div>
              <code
                dir="ltr"
                className="block w-full truncate text-[11px] text-slate-500 tabular-nums"
              >
                {item.hexPreview}
              </code>
            </button>
          );
        })}
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#232B3A] bg-[#0E131C] px-4 py-2.5 text-xs text-slate-300">
        <div className="flex items-center gap-2 tabular-nums">
          <span>{t.pageLabel}</span>
          <span className="font-mono font-semibold text-white">{page}</span>
          <span>{t.ofLabel}</span>
          <span className="font-mono font-semibold text-white">{totalPages}</span>
          <span className="text-slate-500">·</span>
          <span className="text-slate-400">
            <span className="font-mono">{totalFiltered}</span> {t.statsFiles}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="page-size-select">
            {t.perPage}
          </label>
          <select
            id="page-size-select"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 rounded-md border border-[#232B3A] bg-[#121721] px-2 text-xs text-slate-200 tabular-nums focus:border-blue-500 focus:outline-none"
          >
            <option value={25}>25 / {t.perPage}</option>
            <option value={50}>50 / {t.perPage}</option>
            <option value={100}>100 / {t.perPage}</option>
          </select>

          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label={t.prevPage}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#232B3A] bg-[#121721] px-2.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {lang === 'ar' ? (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{t.prevPage}</span>
          </button>

          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label={t.nextPage}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#232B3A] bg-[#121721] px-2.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{t.nextPage}</span>
            {lang === 'ar' ? (
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
