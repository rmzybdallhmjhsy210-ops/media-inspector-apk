export type Language = 'ar' | 'en';

export interface Translations {
  appTitle: string;
  appShort: string;
  selectFolder: string;
  selectFiles: string;
  loadSampleBatch: string;
  clearBatch: string;
  dropHintTitle: string;
  dropHintSubtitle: string;
  emptyTitle: string;
  emptySubtitle: string;
  emptyFeature1: string;
  emptyFeature2: string;
  emptyFeature3: string;
  scanningTitle: string;
  scanningOf: string;
  searchPlaceholder: string;
  filterAll: string;
  filterPlayable: string;
  filterOther: string;
  filterUnknown: string;
  allFormats: string;
  sortByName: string;
  sortBySize: string;
  sortByFormat: string;
  colFile: string;
  colFormat: string;
  colSize: string;
  colHex: string;
  colStatus: string;
  statusReady: string;
  statusPlayable: string;
  statusCodecError: string;
  statusExternalRecommended: string;
  statusPreviewImage: string;
  statusPreviewAudio: string;
  statusUnknown: string;
  noResultsTitle: string;
  noResultsSubtitle: string;
  resetFilters: string;
  pageLabel: string;
  ofLabel: string;
  prevPage: string;
  nextPage: string;
  perPage: string;
  inspectorTitle: string;
  noFileSelected: string;
  noFileSelectedHint: string;
  downloadWithExt: string;
  detectedContainer: string;
  brandLabel: string;
  mimeLabel: string;
  signatureOffsetLabel: string;
  suggestedExtLabel: string;
  fileSizeLabel: string;
  hexInspectorTitle: string;
  hexBytesCaption: string;
  codecErrorTitle: string;
  codecErrorBody: string;
  containerOnlyTitle: string;
  containerOnlyBody: string;
  unknownBinaryTitle: string;
  unknownBinaryBody: string;
  imagePreviewCaption: string;
  audioPreviewCaption: string;
  playBtn: string;
  pauseBtn: string;
  muteBtn: string;
  unmuteBtn: string;
  fullscreenBtn: string;
  speedLabel: string;
  keyboardHints: string;
  installApp: string;
  installIosTitle: string;
  installIosBody: string;
  close: string;
  offlineReady: string;
  offlineBanner: string;
  privacyNote: string;
  statsFiles: string;
  statsPlayable: string;
  statsOther: string;
  statsUnknown: string;
  statsTotalSize: string;
  previousFile: string;
  nextFile: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  ar: {
    appTitle: 'فاحص ومشغل الوسائط المحلي الذكي',
    appShort: 'فاحص الوسائط',
    selectFolder: 'اختيار مجلد',
    selectFiles: 'اختيار ملفات',
    loadSampleBatch: 'تجربة 400 ملف نموذجي',
    clearBatch: 'مسح القائمة',
    dropHintTitle: 'أسقط مجلداً أو ملفات بدون امتداد هنا للفحص الفوري',
    dropHintSubtitle: 'تتم قراءة أول 128 بايت فقط من الترويسة الثنائية محلياً بدون تعديل ملفاتك على القرص.',
    emptyTitle: 'افحص مئات الملفات الرقمية أو عديمة الامتداد بدون إعادة تسمية',
    emptySubtitle: 'اختر مجلداً محلياً أو مجموعة ملفات لتحليل بصمتها الثنائية (Magic Bytes)، واكتشاف الحاوية الحقيقية، والبحث والتصفية، وتشغيل الفيديوهات المدعومة مباشرة.',
    emptyFeature1: 'تحليل فوري لبصمات MP4، MKV، WebM، AVI، FLV، OGG، MPEG-TS/PS والصور',
    emptyFeature2: 'قراءة محلية 100% لأول 128 بايت بدون رفع ملفات أو تعديل أسمائها على القرص',
    emptyFeature3: 'تشغيل مدمج مع تشخيص الترميز وتنزيل نسخة بالامتداد المقترح عند الحاجة',
    scanningTitle: 'جارٍ فحص الترويسات الثنائية...',
    scanningOf: 'من',
    searchPlaceholder: 'ابحث بالاسم أو الرقم أو الصيغة...',
    filterAll: 'الكل',
    filterPlayable: 'فيديو قابل للتشغيل',
    filterOther: 'صيغ أخرى مكتشفة',
    filterUnknown: 'غير معروف',
    allFormats: 'كل الصيغ',
    sortByName: 'ترتيب: الاسم / الرقم',
    sortBySize: 'ترتيب: الحجم',
    sortByFormat: 'ترتيب: الصيغة',
    colFile: 'اسم الملف',
    colFormat: 'الصيغة المكتشفة',
    colSize: 'الحجم',
    colHex: 'ترويسة Hex',
    colStatus: 'الحالة',
    statusReady: 'جاهز للفحص',
    statusPlayable: 'مدعوم للتشغيل',
    statusCodecError: 'ترميز غير مدعوم',
    statusExternalRecommended: 'يتطلب مشغل خارجي',
    statusPreviewImage: 'صورة قابلة للعرض',
    statusPreviewAudio: 'صوت قابل للتشغيل',
    statusUnknown: 'غير معروف / تالف',
    noResultsTitle: 'لا توجد ملفات مطابقة للبحث',
    noResultsSubtitle: 'جرّب مسح نص البحث أو تغيير تصنيف التصفية.',
    resetFilters: 'إعادة ضبط التصفية',
    pageLabel: 'صفحة',
    ofLabel: 'من',
    prevPage: 'السابق',
    nextPage: 'التالي',
    perPage: 'لكل صفحة',
    inspectorTitle: 'المشغل والفحص الثنائي',
    noFileSelected: 'اختر أي ملف من القائمة لبدء التشغيل أو الفحص',
    noFileSelectedHint: 'سيتم إنشاء رابط مؤقت في الذاكرة فقط دون أي تعديل على الملف الأصلي.',
    downloadWithExt: 'تنزيل نسخة بامتداد',
    detectedContainer: 'الحاوية المكتشفة',
    brandLabel: 'العلامة (Brand)',
    mimeLabel: 'نوع MIME',
    signatureOffsetLabel: 'موقع البصمة (Offset)',
    suggestedExtLabel: 'الامتداد المقترح',
    fileSizeLabel: 'حجم الملف',
    hexInspectorTitle: 'معاينة البايتات السحرية (أول 128 بايت)',
    hexBytesCaption: 'عرض ثنائي Hex + ASCII',
    codecErrorTitle: 'تم التعرف على الحاوية لكن المتصفح لا يدعم فك الترميز',
    codecErrorBody: 'تؤكد بصمة الملف أنه حاوية صالحة، ولكن مسار الفيديو أو الصوت بداخله (مثل HEVC أو AC3 أو AVI/MKV) غير مدعوم في محرك التشغيل المدمج بالمتصفح. لم يتم تعديل ملفك الأصلي؛ يمكنك تنزيل نسخة بالامتداد المقترح لفتحها في مشغل خارجي مثل VLC.',
    containerOnlyTitle: 'هذه الحاوية غير مدعومة للتشغيل المباشر في المتصفح',
    containerOnlyBody: 'تم التعرف على البصمة الثنائية للملف بدقة، لكن المتصفحات لا تدعم تشغيل هذه الحاوية أصلياً. نزّل نسخة بالامتداد المقترح لتشغيلها عبر مشغل وسائط خارجي.',
    unknownBinaryTitle: 'ترويسة ثنائية غير معروفة أو ملف مشفر / تالف',
    unknownBinaryBody: 'لا تطابق البايتات الأولى أي بصمة فيديو أو صورة أو صوت قياسية. راجع جدول Hex أدناه للتحقق مما إذا كان الملف مشفراً أو نصياً أو غير مكتمل.',
    imagePreviewCaption: 'تم اكتشاف ملف صورة داخل المجلد وعرضه مباشرة.',
    audioPreviewCaption: 'تم اكتشاف ملف صوتي داخل المجلد.',
    playBtn: 'تشغيل',
    pauseBtn: 'إيقاف مؤقت',
    muteBtn: 'كتم الصوت',
    unmuteBtn: 'إلغاء الكتم',
    fullscreenBtn: 'ملء الشاشة',
    speedLabel: 'السرعة',
    keyboardHints: 'اختصارات: Space للتشغيل · الأسهم للتقديم/الترجيع · M للكتم · F لملء الشاشة',
    installApp: 'تثبيت التطبيق',
    installIosTitle: 'تثبيت التطبيق على iPhone / iPad',
    installIosBody: 'اضغط على زر المشاركة (Share) في Safari ثم اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).',
    close: 'إغلاق',
    offlineReady: 'يعمل بدون إنترنت 100%',
    offlineBanner: 'وضع عدم الاتصال — يعمل الفحص والتشغيل محلياً بالكامل',
    privacyNote: '100% محلي في المتصفح · لا رفع ملفات · لا إعادة تسمية على القرص',
    statsFiles: 'ملف',
    statsPlayable: 'فيديو قابل للتشغيل',
    statsOther: 'صيغ أخرى',
    statsUnknown: 'غير معروف',
    statsTotalSize: 'الحجم الإجمالي',
    previousFile: 'الملف السابق',
    nextFile: 'الملف التالي',
  },
  en: {
    appTitle: 'Smart Local Media Inspector & Player',
    appShort: 'Media Inspector',
    selectFolder: 'Select Folder',
    selectFiles: 'Select Files',
    loadSampleBatch: 'Load 400 Sample Files',
    clearBatch: 'Clear List',
    dropHintTitle: 'Drop a folder or extensionless files here to inspect immediately',
    dropHintSubtitle: 'Only the first 128 bytes of each binary header are read locally—your files on disk are never modified.',
    emptyTitle: 'Inspect hundreds of numeric or extensionless files without renaming',
    emptySubtitle: 'Select a local folder or multiple files to read their Magic Bytes directly in the browser, identify the real container format, filter and search, and play supported videos.',
    emptyFeature1: 'Detects MP4, MOV, 3GP, WebM, MKV, AVI, FLV, OGG, MPEG-TS/PS, images, and audio',
    emptyFeature2: '100% client-side 128-byte header inspection with zero uploads or disk renames',
    emptyFeature3: 'Integrated HTML5 video player with codec diagnostics and suggested-extension export',
    scanningTitle: 'Scanning binary headers...',
    scanningOf: 'of',
    searchPlaceholder: 'Search name, number, or format...',
    filterAll: 'All',
    filterPlayable: 'Playable Video',
    filterOther: 'Detected Other Formats',
    filterUnknown: 'Unknown',
    allFormats: 'All Formats',
    sortByName: 'Sort: Name / Number',
    sortBySize: 'Sort: Size',
    sortByFormat: 'Sort: Format',
    colFile: 'Filename',
    colFormat: 'Detected Format',
    colSize: 'Size',
    colHex: 'Header Hex',
    colStatus: 'Status',
    statusReady: 'Ready',
    statusPlayable: 'Playable',
    statusCodecError: 'Unsupported Codec',
    statusExternalRecommended: 'External Player',
    statusPreviewImage: 'Image Preview',
    statusPreviewAudio: 'Audio Playable',
    statusUnknown: 'Unknown / Corrupt',
    noResultsTitle: 'No matching files found',
    noResultsSubtitle: 'Try clearing your search query or switching the category filter.',
    resetFilters: 'Reset Filters',
    pageLabel: 'Page',
    ofLabel: 'of',
    prevPage: 'Previous',
    nextPage: 'Next',
    perPage: 'per page',
    inspectorTitle: 'Player & Binary Inspector',
    noFileSelected: 'Select any file from the list to inspect or play',
    noFileSelectedHint: 'Creates a temporary in-memory object URL without touching your original file.',
    downloadWithExt: 'Download Copy as',
    detectedContainer: 'Detected Container',
    brandLabel: 'Brand',
    mimeLabel: 'MIME Type',
    signatureOffsetLabel: 'Signature Offset',
    suggestedExtLabel: 'Suggested Extension',
    fileSizeLabel: 'File Size',
    hexInspectorTitle: 'Magic Bytes Inspector (First 128 Bytes)',
    hexBytesCaption: 'Hexadecimal + ASCII view',
    codecErrorTitle: 'Container Identified, Unsupported Browser Codec',
    codecErrorBody: 'The binary signature was identified accurately, but your browser lacks the native codec to decode this stream (e.g., HEVC, AC3, or Matroska audio/video tracks). Your original file remains untouched—download a copy with the suggested extension to play it in VLC or another external player.',
    containerOnlyTitle: 'Container Identified, Native Browser Playback Unavailable',
    containerOnlyBody: 'The file header matches a known media container that browsers do not play natively. Download a copy with the suggested extension for external playback.',
    unknownBinaryTitle: 'Unrecognized, Encrypted, or Corrupt Binary Header',
    unknownBinaryBody: 'The leading bytes do not match a standard video, image, or audio signature. Inspect the hex table below to verify whether the file is encrypted, text, or truncated.',
    imagePreviewCaption: 'Image signature detected inside folder and rendered locally.',
    audioPreviewCaption: 'Audio signature detected inside folder.',
    playBtn: 'Play',
    pauseBtn: 'Pause',
    muteBtn: 'Mute',
    unmuteBtn: 'Unmute',
    fullscreenBtn: 'Fullscreen',
    speedLabel: 'Speed',
    keyboardHints: 'Shortcuts: Space play/pause · Arrows seek · M mute · F fullscreen',
    installApp: 'Install App',
    installIosTitle: 'Install on iPhone / iPad',
    installIosBody: 'Tap Share in Safari, then choose "Add to Home Screen".',
    close: 'Close',
    offlineReady: '100% Offline Capable',
    offlineBanner: 'Offline Mode — Inspection and local playback continue normally',
    privacyNote: '100% Client-Side · Zero Uploads · No Disk Modifications',
    statsFiles: 'files',
    statsPlayable: 'playable video',
    statsOther: 'other media',
    statsUnknown: 'unknown',
    statsTotalSize: 'total size',
    previousFile: 'Previous File',
    nextFile: 'Next File',
  },
};
