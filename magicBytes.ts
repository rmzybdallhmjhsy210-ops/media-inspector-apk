export type MediaCategory = 'playable_video' | 'other_media' | 'unknown';

export type MediaKind =
  | 'video'
  | 'image'
  | 'audio'
  | 'unknown'
  | 'empty';

export type PlaybackSupport =
  | 'native'
  | 'conditional'
  | 'unsupported'
  | 'media_preview'
  | 'none';

export interface DetectionResult {
  format: string;
  containerLabel: string;
  brand?: string;
  compatibleBrands?: string[];
  mimeType: string;
  suggestedExtension: string;
  kind: MediaKind;
  category: MediaCategory;
  playbackSupport: PlaybackSupport;
  signatureOffset: string;
  signatureMatch: string;
  confidence: 'exact' | 'heuristic' | 'none';
  tsAligned?: boolean;
}

export interface HexDumpRow {
  offset: string;
  hexBytes: string[];
  ascii: string;
}

export interface ScannedMediaFile {
  id: string;
  file: File;
  name: string;
  relativePath: string;
  size: number;
  lastModified: number;
  headerBytes: Uint8Array;
  hexPreview: string;
  asciiPreview: string;
  detection: DetectionResult;
  playbackStatus: 'untested' | 'playable' | 'error';
  playbackErrorDetail?: string;
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    const b = bytes[i];
    out += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
  }
  return out;
}

function readAsciiRaw(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function hasBytesAt(bytes: Uint8Array, offset: number, pattern: number[]): boolean {
  if (offset + pattern.length > bytes.length) return false;
  for (let i = 0; i < pattern.length; i++) {
    if (bytes[offset + i] !== pattern[i]) return false;
  }
  return true;
}

function containsAsciiCaseInsensitive(bytes: Uint8Array, needle: string): boolean {
  const lowerNeedle = needle.toLowerCase();
  const haystack = readAsciiRaw(bytes, 0, bytes.length).toLowerCase();
  return haystack.includes(lowerNeedle);
}

export function bytesToHex(bytes: Uint8Array, limit = 16): string {
  const count = Math.min(bytes.length, limit);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(' ');
}

export function bytesToAscii(bytes: Uint8Array, limit = 16): string {
  return readAscii(bytes, 0, limit);
}

export function formatHexDump(bytes: Uint8Array): HexDumpRow[] {
  const rows: HexDumpRow[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const slice = bytes.subarray(offset, offset + 16);
    const hexBytes: string[] = [];
    for (let i = 0; i < slice.length; i++) {
      hexBytes.push(slice[i].toString(16).toUpperCase().padStart(2, '0'));
    }
    rows.push({
      offset: offset.toString(16).toUpperCase().padStart(4, '0'),
      hexBytes,
      ascii: readAscii(slice, 0, slice.length),
    });
  }
  return rows;
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function getSuggestedDownloadFilename(originalName: string, suggestedExtension: string): string {
  if (!suggestedExtension) return originalName;
  const normalizedExt = suggestedExtension.startsWith('.') ? suggestedExtension : `.${suggestedExtension}`;
  if (originalName.toLowerCase().endsWith(normalizedExt.toLowerCase())) {
    return originalName;
  }
  return `${originalName}${normalizedExt}`;
}

export interface TsAlignmentBytes {
  at188?: number;
  at376?: number;
}

export function inspectMagicBytes(
  headerBytes: Uint8Array,
  fileSize: number,
  tsAlignment?: TsAlignmentBytes
): DetectionResult {
  if (fileSize === 0 || headerBytes.length === 0) {
    return {
      format: 'EMPTY',
      containerLabel: 'Empty / Zero-Byte File',
      mimeType: 'application/octet-stream',
      suggestedExtension: '',
      kind: 'empty',
      category: 'unknown',
      playbackSupport: 'none',
      signatureOffset: '0x00',
      signatureMatch: '0 bytes',
      confidence: 'exact',
    };
  }

  // 1. ISO Base Media File Format: "ftyp" at offset 4..7
  if (headerBytes.length >= 12 && readAsciiRaw(headerBytes, 4, 4) === 'ftyp') {
    const rawBrand = readAsciiRaw(headerBytes, 8, 4);
    const brand = rawBrand.trim() || rawBrand;
    const compatibleBrands: string[] = [];
    for (let pos = 16; pos + 4 <= Math.min(headerBytes.length, 48); pos += 4) {
      const cb = readAsciiRaw(headerBytes, pos, 4).trim();
      if (cb && /^[A-Za-z0-9_ -]{2,4}$/.test(cb) && !compatibleBrands.includes(cb)) {
        compatibleBrands.push(cb);
      }
    }

    if (rawBrand === 'qt  ' || rawBrand.toLowerCase() === 'qt  ') {
      return {
        format: 'MOV',
        containerLabel: 'QuickTime Movie (MOV)',
        brand: 'qt',
        compatibleBrands,
        mimeType: 'video/quicktime',
        suggestedExtension: '.mov',
        kind: 'video',
        category: 'playable_video',
        playbackSupport: 'conditional',
        signatureOffset: '0x04',
        signatureMatch: `ftyp (${brand})`,
        confidence: 'exact',
      };
    }

    if (rawBrand.startsWith('3gp') || rawBrand.startsWith('3g2')) {
      return {
        format: '3GP',
        containerLabel: '3GPP Mobile Video',
        brand,
        compatibleBrands,
        mimeType: 'video/3gpp',
        suggestedExtension: '.3gp',
        kind: 'video',
        category: 'playable_video',
        playbackSupport: 'conditional',
        signatureOffset: '0x04',
        signatureMatch: `ftyp (${brand})`,
        confidence: 'exact',
      };
    }

    if (rawBrand === 'M4V ' || rawBrand === 'm4v ') {
      return {
        format: 'M4V',
        containerLabel: 'MPEG-4 Video (M4V)',
        brand,
        compatibleBrands,
        mimeType: 'video/mp4',
        suggestedExtension: '.m4v',
        kind: 'video',
        category: 'playable_video',
        playbackSupport: 'native',
        signatureOffset: '0x04',
        signatureMatch: `ftyp (${brand})`,
        confidence: 'exact',
      };
    }

    if (rawBrand === 'M4A ' || rawBrand === 'M4B ') {
      return {
        format: 'M4A',
        containerLabel: 'MPEG-4 Audio (M4A)',
        brand,
        compatibleBrands,
        mimeType: 'audio/mp4',
        suggestedExtension: '.m4a',
        kind: 'audio',
        category: 'other_media',
        playbackSupport: 'media_preview',
        signatureOffset: '0x04',
        signatureMatch: `ftyp (${brand})`,
        confidence: 'exact',
      };
    }

    if (rawBrand === 'avif' || rawBrand === 'avis') {
      return {
        format: 'AVIF',
        containerLabel: 'AVIF Image',
        brand,
        compatibleBrands,
        mimeType: 'image/avif',
        suggestedExtension: '.avif',
        kind: 'image',
        category: 'other_media',
        playbackSupport: 'media_preview',
        signatureOffset: '0x04',
        signatureMatch: `ftyp (${brand})`,
        confidence: 'exact',
      };
    }

    if (rawBrand === 'heic' || rawBrand === 'heix' || rawBrand === 'mif1') {
      return {
        format: 'HEIC',
        containerLabel: 'HEIC / HEIF Image',
        brand,
        compatibleBrands,
        mimeType: 'image/heic',
        suggestedExtension: '.heic',
        kind: 'image',
        category: 'other_media',
        playbackSupport: 'unsupported',
        signatureOffset: '0x04',
        signatureMatch: `ftyp (${brand})`,
        confidence: 'exact',
      };
    }

    return {
      format: 'MP4',
      containerLabel: `MPEG-4 Part 14 (${brand})`,
      brand,
      compatibleBrands,
      mimeType: 'video/mp4',
      suggestedExtension: '.mp4',
      kind: 'video',
      category: 'playable_video',
      playbackSupport: 'native',
      signatureOffset: '0x04',
      signatureMatch: `ftyp (${brand})`,
      confidence: 'exact',
    };
  }

  // 2. EBML: WebM / Matroska (MKV) -> 0x1A 0x45 0xDF 0xA3 at offset 0
  if (hasBytesAt(headerBytes, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    const isWebm = containsAsciiCaseInsensitive(headerBytes, 'webm');
    const isMatroska = containsAsciiCaseInsensitive(headerBytes, 'matroska');

    if (isWebm) {
      return {
        format: 'WEBM',
        containerLabel: 'WebM (EBML)',
        brand: 'webm',
        mimeType: 'video/webm',
        suggestedExtension: '.webm',
        kind: 'video',
        category: 'playable_video',
        playbackSupport: 'native',
        signatureOffset: '0x00',
        signatureMatch: '1A 45 DF A3 (webm)',
        confidence: 'exact',
      };
    }

    return {
      format: 'MKV',
      containerLabel: isMatroska ? 'Matroska Video (MKV)' : 'Matroska / EBML Container',
      brand: isMatroska ? 'matroska' : 'ebml',
      mimeType: 'video/x-matroska',
      suggestedExtension: '.mkv',
      kind: 'video',
      category: 'playable_video',
      playbackSupport: 'conditional',
      signatureOffset: '0x00',
      signatureMatch: '1A 45 DF A3',
      confidence: 'exact',
    };
  }

  // 3. RIFF containers (AVI, WebP, WAV)
  if (headerBytes.length >= 12 && readAsciiRaw(headerBytes, 0, 4) === 'RIFF') {
    const fourCC = readAsciiRaw(headerBytes, 8, 4);
    if (fourCC === 'AVI ') {
      return {
        format: 'AVI',
        containerLabel: 'Audio Video Interleave (AVI)',
        brand: 'AVI',
        mimeType: 'video/x-msvideo',
        suggestedExtension: '.avi',
        kind: 'video',
        category: 'other_media',
        playbackSupport: 'unsupported',
        signatureOffset: '0x00 / 0x08',
        signatureMatch: 'RIFF....AVI ',
        confidence: 'exact',
      };
    }
    if (fourCC === 'WEBP') {
      return {
        format: 'WEBP',
        containerLabel: 'WebP Image',
        brand: 'WEBP',
        mimeType: 'image/webp',
        suggestedExtension: '.webp',
        kind: 'image',
        category: 'other_media',
        playbackSupport: 'media_preview',
        signatureOffset: '0x00 / 0x08',
        signatureMatch: 'RIFF....WEBP',
        confidence: 'exact',
      };
    }
    if (fourCC === 'WAVE') {
      return {
        format: 'WAV',
        containerLabel: 'Waveform Audio (WAV)',
        brand: 'WAVE',
        mimeType: 'audio/wav',
        suggestedExtension: '.wav',
        kind: 'audio',
        category: 'other_media',
        playbackSupport: 'media_preview',
        signatureOffset: '0x00 / 0x08',
        signatureMatch: 'RIFF....WAVE',
        confidence: 'exact',
      };
    }
  }

  // 4. Flash Video (FLV) -> "FLV" at offset 0..2
  if (headerBytes.length >= 3 && readAsciiRaw(headerBytes, 0, 3) === 'FLV') {
    return {
      format: 'FLV',
      containerLabel: 'Flash Video (FLV)',
      mimeType: 'video/x-flv',
      suggestedExtension: '.flv',
      kind: 'video',
      category: 'other_media',
      playbackSupport: 'unsupported',
      signatureOffset: '0x00',
      signatureMatch: '46 4C 56 (FLV)',
      confidence: 'exact',
    };
  }

  // 5. OGG -> "OggS" at offset 0..3
  if (headerBytes.length >= 4 && readAsciiRaw(headerBytes, 0, 4) === 'OggS') {
    const isAudioOnly =
      containsAsciiCaseInsensitive(headerBytes, 'vorbis') ||
      containsAsciiCaseInsensitive(headerBytes, 'opus') ||
      containsAsciiCaseInsensitive(headerBytes, 'flac');
    const isTheora = containsAsciiCaseInsensitive(headerBytes, 'theora');

    if (isAudioOnly && !isTheora) {
      return {
        format: 'OGG',
        containerLabel: 'Ogg Audio',
        mimeType: 'audio/ogg',
        suggestedExtension: '.ogg',
        kind: 'audio',
        category: 'other_media',
        playbackSupport: 'media_preview',
        signatureOffset: '0x00',
        signatureMatch: '4F 67 67 53 (OggS)',
        confidence: 'exact',
      };
    }

    return {
      format: 'OGG',
      containerLabel: 'Ogg Media Container',
      mimeType: 'video/ogg',
      suggestedExtension: '.ogv',
      kind: 'video',
      category: 'playable_video',
      playbackSupport: 'conditional',
      signatureOffset: '0x00',
      signatureMatch: '4F 67 67 53 (OggS)',
      confidence: 'exact',
    };
  }

  // 6. MPEG-PS -> 0x00 0x00 0x01 0xBA or 0x00 0x00 0x01 0xB3
  if (
    hasBytesAt(headerBytes, 0, [0x00, 0x00, 0x01, 0xba]) ||
    hasBytesAt(headerBytes, 0, [0x00, 0x00, 0x01, 0xb3])
  ) {
    const code = headerBytes[3].toString(16).toUpperCase().padStart(2, '0');
    return {
      format: 'MPEG-PS',
      containerLabel: 'MPEG Program Stream',
      mimeType: 'video/mpeg',
      suggestedExtension: '.mpg',
      kind: 'video',
      category: 'other_media',
      playbackSupport: 'unsupported',
      signatureOffset: '0x00',
      signatureMatch: `00 00 01 ${code}`,
      confidence: 'exact',
    };
  }

  // 7. Images: PNG, JPEG, GIF, BMP
  if (hasBytesAt(headerBytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return {
      format: 'PNG',
      containerLabel: 'PNG Image',
      mimeType: 'image/png',
      suggestedExtension: '.png',
      kind: 'image',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: '89 50 4E 47 0D 0A 1A 0A',
      confidence: 'exact',
    };
  }

  if (hasBytesAt(headerBytes, 0, [0xff, 0xd8, 0xff])) {
    return {
      format: 'JPEG',
      containerLabel: 'JPEG Image',
      mimeType: 'image/jpeg',
      suggestedExtension: '.jpg',
      kind: 'image',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: 'FF D8 FF',
      confidence: 'exact',
    };
  }

  if (
    headerBytes.length >= 6 &&
    (readAsciiRaw(headerBytes, 0, 6) === 'GIF87a' || readAsciiRaw(headerBytes, 0, 6) === 'GIF89a')
  ) {
    return {
      format: 'GIF',
      containerLabel: 'GIF Image',
      mimeType: 'image/gif',
      suggestedExtension: '.gif',
      kind: 'image',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: readAsciiRaw(headerBytes, 0, 6),
      confidence: 'exact',
    };
  }

  if (
    headerBytes.length >= 10 &&
    headerBytes[0] === 0x42 &&
    headerBytes[1] === 0x4d &&
    headerBytes[6] === 0x00 &&
    headerBytes[7] === 0x00
  ) {
    return {
      format: 'BMP',
      containerLabel: 'Bitmap Image (BMP)',
      mimeType: 'image/bmp',
      suggestedExtension: '.bmp',
      kind: 'image',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: '42 4D (BM)',
      confidence: 'exact',
    };
  }

  // 8. Audio: MP3 (ID3 / Frame sync), FLAC
  if (headerBytes.length >= 3 && readAsciiRaw(headerBytes, 0, 3) === 'ID3') {
    return {
      format: 'MP3',
      containerLabel: 'MP3 Audio (ID3)',
      mimeType: 'audio/mpeg',
      suggestedExtension: '.mp3',
      kind: 'audio',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: '49 44 33 (ID3)',
      confidence: 'exact',
    };
  }

  if (
    headerBytes.length >= 2 &&
    headerBytes[0] === 0xff &&
    (headerBytes[1] === 0xfb || headerBytes[1] === 0xf3 || headerBytes[1] === 0xf2)
  ) {
    return {
      format: 'MP3',
      containerLabel: 'MP3 Audio Stream',
      mimeType: 'audio/mpeg',
      suggestedExtension: '.mp3',
      kind: 'audio',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: `FF ${headerBytes[1].toString(16).toUpperCase()}`,
      confidence: 'heuristic',
    };
  }

  if (headerBytes.length >= 4 && readAsciiRaw(headerBytes, 0, 4) === 'fLaC') {
    return {
      format: 'FLAC',
      containerLabel: 'FLAC Lossless Audio',
      mimeType: 'audio/flac',
      suggestedExtension: '.flac',
      kind: 'audio',
      category: 'other_media',
      playbackSupport: 'media_preview',
      signatureOffset: '0x00',
      signatureMatch: '66 4C 61 43 (fLaC)',
      confidence: 'exact',
    };
  }

  // 9. MPEG-TS: sync byte 0x47 at offset 0 (with 188-byte alignment check when available)
  if (headerBytes[0] === 0x47) {
    const hasPeriodicSync =
      tsAlignment?.at188 === 0x47 &&
      (fileSize < 377 || tsAlignment?.at376 === 0x47);

    // Avoid false-positive on plain ASCII text starting with 'G' (0x47)
    // unless periodic 188-byte sync was confirmed or packet header bytes look binary
    const byte1 = headerBytes[1] ?? 0;
    const byte3 = headerBytes[3] ?? 0;
    const looksLikeAsciiWord =
      headerBytes.length >= 4 &&
      byte1 >= 0x41 &&
      byte1 <= 0x7a &&
      (headerBytes[2] ?? 0) >= 0x41 &&
      (headerBytes[2] ?? 0) <= 0x7a &&
      byte3 >= 0x20 &&
      byte3 <= 0x7e;

    if (hasPeriodicSync || (!looksLikeAsciiWord && fileSize >= 188 && headerBytes.length >= 4)) {
      return {
        format: 'MPEG-TS',
        containerLabel: 'MPEG Transport Stream',
        mimeType: 'video/mp2t',
        suggestedExtension: '.ts',
        kind: 'video',
        category: 'other_media',
        playbackSupport: 'unsupported',
        signatureOffset: '0x00',
        signatureMatch: hasPeriodicSync ? '0x47 (188-byte aligned)' : '0x47 sync byte',
        confidence: hasPeriodicSync ? 'exact' : 'heuristic',
        tsAligned: hasPeriodicSync,
      };
    }
  }

  // 10. Unknown / Encrypted / Unrecognized Binary
  return {
    format: 'UNKNOWN',
    containerLabel: 'Unknown / Binary Data',
    mimeType: 'application/octet-stream',
    suggestedExtension: '',
    kind: 'unknown',
    category: 'unknown',
    playbackSupport: 'none',
    signatureOffset: '0x00',
    signatureMatch: bytesToHex(headerBytes, 4),
    confidence: 'none',
  };
}

export async function inspectLocalFile(file: File): Promise<ScannedMediaFile> {
  const headerSlice = file.slice(0, 128);
  const buffer = await headerSlice.arrayBuffer();
  const headerBytes = new Uint8Array(buffer);

  let tsAlignment: TsAlignmentBytes | undefined;
  if (headerBytes[0] === 0x47 && file.size >= 189) {
    const sync188 = new Uint8Array(await file.slice(188, 189).arrayBuffer())[0];
    let sync376: number | undefined;
    if (file.size >= 377) {
      sync376 = new Uint8Array(await file.slice(376, 377).arrayBuffer())[0];
    }
    tsAlignment = { at188: sync188, at376: sync376 };
  }

  const detection = inspectMagicBytes(headerBytes, file.size, tsAlignment);
  const relativePath =
    (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;

  return {
    id: `${relativePath}::${file.size}::${file.lastModified}`,
    file,
    name: file.name,
    relativePath,
    size: file.size,
    lastModified: file.lastModified,
    headerBytes,
    hexPreview: bytesToHex(headerBytes, 12),
    asciiPreview: bytesToAscii(headerBytes, 12),
    detection,
    playbackStatus: 'untested',
  };
}
