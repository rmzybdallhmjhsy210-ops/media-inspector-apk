import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSummaryStats,
  filterAndSortMedia,
  getDistinctFormats,
  paginateItems,
} from './filtering';
import type { ScannedMediaFile } from './magicBytes';

function makeItem(
  name: string,
  size: number,
  format: string,
  category: 'playable_video' | 'other_media' | 'unknown',
  brand?: string
): ScannedMediaFile {
  return {
    id: name,
    file: new File([new Uint8Array(4)], name),
    name,
    relativePath: name,
    size,
    lastModified: 1000,
    headerBytes: new Uint8Array(4),
    hexPreview: '00 00 00 00',
    asciiPreview: '....',
    playbackStatus: 'untested',
    detection: {
      format,
      containerLabel: format,
      brand,
      mimeType: 'application/octet-stream',
      suggestedExtension: '.bin',
      kind: 'video',
      category,
      playbackSupport: 'native',
      signatureOffset: '0x00',
      signatureMatch: '00',
      confidence: 'exact',
    },
  };
}

test('filters, searches, sorts, and paginates scanned files deterministically', () => {
  const items = [
    makeItem('0010', 4000, 'MKV', 'playable_video', 'matroska'),
    makeItem('0002', 9000, 'MP4', 'playable_video', 'isom'),
    makeItem('0001', 1200, 'PNG', 'other_media'),
    makeItem('0100', 500, 'UNKNOWN', 'unknown'),
  ];

  const stats = computeSummaryStats(items);
  assert.equal(stats.total, 4);
  assert.equal(stats.playableVideo, 2);
  assert.equal(stats.otherMedia, 1);
  assert.equal(stats.unknown, 1);
  assert.equal(stats.totalBytes, 14700);

  const playable = filterAndSortMedia(items, '', 'playable_video', 'ALL', 'name');
  assert.deepEqual(playable.map((i) => i.name), ['0002', '0010']);

  const searchByNum = filterAndSortMedia(items, '0100', 'all', 'ALL', 'name');
  assert.deepEqual(searchByNum.map((i) => i.name), ['0100']);

  const searchByBrand = filterAndSortMedia(items, 'isom', 'all', 'ALL', 'name');
  assert.deepEqual(searchByBrand.map((i) => i.name), ['0002']);

  const sortBySize = filterAndSortMedia(items, '', 'all', 'ALL', 'size');
  assert.deepEqual(sortBySize.map((i) => i.name), ['0002', '0010', '0001', '0100']);

  const page1 = paginateItems(items, 1, 2);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.items.length, 2);

  const distinct = getDistinctFormats(items);
  assert.deepEqual(distinct, ['MKV', 'MP4', 'PNG', 'UNKNOWN']);
});
