import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bytesToAscii,
  bytesToHex,
  formatFileSize,
  formatHexDump,
  getSuggestedDownloadFilename,
  inspectMagicBytes,
} from './magicBytes';

function bytesFromAscii(str: string, padTo = 32): Uint8Array {
  const arr = new Uint8Array(Math.max(padTo, str.length));
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i);
  }
  return arr;
}

test('detects MP4 ftyp brands accurately', () => {
  const mp4 = bytesFromAscii('\x00\x00\x00\x20ftypisom\x00\x00\x02\x00isomiso2avc1mp41');
  const res = inspectMagicBytes(mp4, 1048576);
  assert.equal(res.format, 'MP4');
  assert.equal(res.brand, 'isom');
  assert.equal(res.suggestedExtension, '.mp4');
  assert.equal(res.category, 'playable_video');
  assert.ok(res.compatibleBrands?.includes('avc1'));
});

test('detects QuickTime MOV and 3GP via ftyp brand', () => {
  const mov = bytesFromAscii('\x00\x00\x00\x14ftypqt  \x00\x00\x02\x00qt  ');
  const movRes = inspectMagicBytes(mov, 500000);
  assert.equal(movRes.format, 'MOV');
  assert.equal(movRes.suggestedExtension, '.mov');
  assert.equal(movRes.kind, 'video');

  const g3p = bytesFromAscii('\x00\x00\x00\x18ftyp3gp4\x00\x00\x02\x003gp4isom');
  const g3pRes = inspectMagicBytes(g3p, 200000);
  assert.equal(g3pRes.format, '3GP');
  assert.equal(g3pRes.suggestedExtension, '.3gp');
});

test('distinguishes WebM vs Matroska MKV from EBML header', () => {
  const webm = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84,
    ...Buffer.from('webm', 'ascii'),
  ]);
  const webmRes = inspectMagicBytes(webm, 4096);
  assert.equal(webmRes.format, 'WEBM');
  assert.equal(webmRes.suggestedExtension, '.webm');
  assert.equal(webmRes.playbackSupport, 'native');

  const mkv = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x88,
    ...Buffer.from('matroska', 'ascii'),
  ]);
  const mkvRes = inspectMagicBytes(mkv, 4096);
  assert.equal(mkvRes.format, 'MKV');
  assert.equal(mkvRes.suggestedExtension, '.mkv');
  assert.equal(mkvRes.playbackSupport, 'conditional');
});

test('detects RIFF containers: AVI, WebP, and WAV', () => {
  const avi = bytesFromAscii('RIFF\x00\x10\x00\x00AVI LIST');
  assert.equal(inspectMagicBytes(avi, 2048).format, 'AVI');
  assert.equal(inspectMagicBytes(avi, 2048).suggestedExtension, '.avi');

  const webp = bytesFromAscii('RIFF\x00\x10\x00\x00WEBPVP8 ');
  const webpRes = inspectMagicBytes(webp, 2048);
  assert.equal(webpRes.format, 'WEBP');
  assert.equal(webpRes.kind, 'image');
  assert.equal(webpRes.category, 'other_media');

  const wav = bytesFromAscii('RIFF\x00\x10\x00\x00WAVEfmt ');
  const wavRes = inspectMagicBytes(wav, 2048);
  assert.equal(wavRes.format, 'WAV');
  assert.equal(wavRes.kind, 'audio');
});

test('detects FLV, OGG, MPEG-TS (with 188-byte sync), and MPEG-PS', () => {
  const flv = bytesFromAscii('FLV\x01\x05\x00\x00\x00\x09');
  assert.equal(inspectMagicBytes(flv, 1024).format, 'FLV');

  const ogg = bytesFromAscii('OggS\x00\x02\x00\x00\x00\x00theora');
  assert.equal(inspectMagicBytes(ogg, 1024).format, 'OGG');
  assert.equal(inspectMagicBytes(ogg, 1024).suggestedExtension, '.ogv');

  const tsHeader = new Uint8Array(64);
  tsHeader[0] = 0x47;
  tsHeader[1] = 0x40;
  tsHeader[2] = 0x00;
  tsHeader[3] = 0x10;
  const tsRes = inspectMagicBytes(tsHeader, 564, { at188: 0x47, at376: 0x47 });
  assert.equal(tsRes.format, 'MPEG-TS');
  assert.equal(tsRes.tsAligned, true);

  // Plain ASCII starting with 'G' should NOT be misclassified as MPEG-TS
  const plainText = bytesFromAscii('GET /index.html HTTP/1.1');
  assert.equal(inspectMagicBytes(plainText, 256).format, 'UNKNOWN');

  const ps = new Uint8Array([0x00, 0x00, 0x01, 0xba, 0x44, 0x00, 0x04, 0x00]);
  assert.equal(inspectMagicBytes(ps, 1024).format, 'MPEG-PS');
});

test('detects JPEG, PNG, GIF, empty, and unknown binary files', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.equal(inspectMagicBytes(png, 500).format, 'PNG');

  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.equal(inspectMagicBytes(jpg, 500).format, 'JPEG');

  const gif = bytesFromAscii('GIF89a\x10\x00\x10\x00');
  assert.equal(inspectMagicBytes(gif, 500).format, 'GIF');

  assert.equal(inspectMagicBytes(new Uint8Array(0), 0).format, 'EMPTY');

  const unknown = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x11, 0x22, 0x33, 0x44]);
  const unkRes = inspectMagicBytes(unknown, 512);
  assert.equal(unkRes.format, 'UNKNOWN');
  assert.equal(unkRes.category, 'unknown');
});

test('hex dump, file size formatting, and suggested download filename helpers', () => {
  const sample = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70]);
  assert.equal(bytesToHex(sample, 8), '00 00 00 20 66 74 79 70');
  assert.equal(bytesToAscii(sample, 8), '... ftyp');

  const rows = formatHexDump(sample);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].offset, '0000');
  assert.equal(rows[0].ascii, '... ftyp');

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(1048576 * 3.5), '3.50 MB');

  assert.equal(getSuggestedDownloadFilename('0042', '.mp4'), '0042.mp4');
  assert.equal(getSuggestedDownloadFilename('clip.mp4', '.mp4'), 'clip.mp4');
});
