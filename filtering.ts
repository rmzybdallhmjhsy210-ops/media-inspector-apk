import type { MediaCategory, ScannedMediaFile } from './magicBytes';

export type FilterCategory = 'all' | MediaCategory;
export type SortField = 'name' | 'size' | 'format';

export interface SummaryStats {
  total: number;
  playableVideo: number;
  otherMedia: number;
  unknown: number;
  totalBytes: number;
}

export function computeSummaryStats(items: ScannedMediaFile[]): SummaryStats {
  let playableVideo = 0;
  let otherMedia = 0;
  let unknown = 0;
  let totalBytes = 0;

  for (const item of items) {
    totalBytes += item.size;
    if (item.detection.category === 'playable_video') {
      playableVideo++;
    } else if (item.detection.category === 'other_media') {
      otherMedia++;
    } else {
      unknown++;
    }
  }

  return {
    total: items.length,
    playableVideo,
    otherMedia,
    unknown,
    totalBytes,
  };
}

export function filterAndSortMedia(
  items: ScannedMediaFile[],
  searchQuery: string,
  filter: FilterCategory,
  formatFilter: string,
  sortBy: SortField
): ScannedMediaFile[] {
  const q = searchQuery.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filter !== 'all' && item.detection.category !== filter) {
      return false;
    }
    if (formatFilter !== 'ALL' && item.detection.format !== formatFilter) {
      return false;
    }
    if (q.length > 0) {
      const matchesName = item.name.toLowerCase().includes(q);
      const matchesPath = item.relativePath.toLowerCase().includes(q);
      const matchesFormat = item.detection.format.toLowerCase().includes(q);
      const matchesBrand = item.detection.brand?.toLowerCase().includes(q) ?? false;
      if (!matchesName && !matchesPath && !matchesFormat && !matchesBrand) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'size') {
      return b.size - a.size;
    }
    if (sortBy === 'format') {
      const fmtCmp = a.detection.format.localeCompare(b.detection.format);
      if (fmtCmp !== 0) return fmtCmp;
    }
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  });

  return sorted;
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number
): { items: T[]; totalPages: number; currentPage: number } {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safePageSize;
  return {
    items: items.slice(start, start + safePageSize),
    totalPages,
    currentPage,
  };
}

export function getDistinctFormats(items: ScannedMediaFile[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    set.add(item.detection.format);
  }
  return Array.from(set).sort();
}
