import React from 'react';
import type { Translations } from '../i18n/translations';
import { formatFileSize, formatHexDump, type ScannedMediaFile } from '../utils/magicBytes';

interface HexInspectorProps {
  item: ScannedMediaFile;
  t: Translations;
}

export const HexInspector: React.FC<HexInspectorProps> = ({ item, t }) => {
  const rows = formatHexDump(item.headerBytes);
  const { detection } = item;

  return (
    <div className="space-y-4">
      {/* Structured Technical Properties */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#232B3A] pt-4 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-slate-400">{t.detectedContainer}</dt>
          <dd dir="ltr" className="mt-1 inline-block font-medium text-slate-100">
            {detection.containerLabel}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.brandLabel}</dt>
          <dd dir="ltr" className="mt-1 inline-block font-mono text-slate-100 tabular-nums">
            {detection.brand || '—'}
            {detection.compatibleBrands && detection.compatibleBrands.length > 0
              ? ` (${detection.compatibleBrands.slice(0, 3).join(', ')})`
              : ''}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.signatureOffsetLabel}</dt>
          <dd dir="ltr" className="mt-1 inline-block font-mono text-slate-100 tabular-nums">
            {detection.signatureOffset}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.mimeLabel}</dt>
          <dd dir="ltr" className="mt-1 truncate font-mono text-slate-100">
            {detection.mimeType}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.suggestedExtLabel}</dt>
          <dd dir="ltr" className="mt-1 inline-block font-mono font-medium text-blue-400">
            {detection.suggestedExtension || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.fileSizeLabel}</dt>
          <dd dir="ltr" className="mt-1 inline-block font-mono text-slate-100 tabular-nums">
            {formatFileSize(item.size)}
          </dd>
        </div>
      </dl>

      {/* 128-Byte Hex + ASCII Dump */}
      <div className="border-t border-[#232B3A] pt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-slate-200">{t.hexInspectorTitle}</h4>
          <span className="text-[11px] text-slate-400">{t.hexBytesCaption}</span>
        </div>

        <div
          dir="ltr"
          className="overflow-x-auto rounded-lg border border-[#232B3A] bg-[#0B0E14] p-2.5 font-mono text-[11px] leading-5 text-slate-300 tabular-nums"
          data-testid="hex-dump-view"
        >
          {rows.length === 0 ? (
            <div className="text-slate-500">0000: (0 bytes)</div>
          ) : (
            rows.map((row, rowIndex) => (
              <div
                key={row.offset}
                className="flex items-center gap-2 whitespace-nowrap rounded px-1 hover:bg-[#121721]"
              >
                <span className="w-8 shrink-0 text-[10px] text-slate-500 select-none">
                  {row.offset}
                </span>
                <span className="flex shrink-0 items-center">
                  {row.hexBytes.map((byte, idx) => {
                    const isHeaderHighlight = rowIndex === 0 && idx < 12;
                    return (
                      <span
                        key={idx}
                        className={`inline-block w-[19px] text-center text-[10.5px] ${
                          isHeaderHighlight ? 'font-semibold text-blue-300' : 'text-slate-300'
                        }`}
                      >
                        {byte}
                      </span>
                    );
                  })}
                </span>
                <span className="w-[118px] shrink-0 border-l border-[#232B3A] pl-2 text-[10.5px] text-emerald-300/90">
                  {row.ascii}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
