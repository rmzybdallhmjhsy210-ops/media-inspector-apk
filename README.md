# Smart Local Media Inspector & Embedded Player (Android Java)

تطبيق أندرويد أصلي مكتوب بلغة **Java** لفحص مجلدات الوسائط ذات الأسماء الرقمية أو بدون امتداد عبر قراءة الترويسة الثنائية (**Magic Bytes**) في الخلفية دون إعادة تسمية أو تعديل الملفات الأصلية، مع مشغل فيديو مدمج (`MediaPlayer` + `SurfaceView`).

## هيكل مشروع Gradle

- `settings.gradle` — إعداد المستودعات وتضمين وحدة `:app`
- `build.gradle` — إعداد Android Gradle Plugin (`8.3.2`)
- `gradle.properties` — إعدادات JVM و AndroidX
- `gradle/wrapper/gradle-wrapper.properties` + `gradlew` / `gradlew.bat` — مشغّل Gradle 8.6
- `.github/workflows/android-apk.yml` — مسار GitHub Actions لبناء ملف `.apk` تلقائياً
- `app/build.gradle` — تبعيات التطبيق (`AppCompat`, `RecyclerView`, `DocumentFile`, `JUnit`)
- `app/src/main/AndroidManifest.xml` — الصلاحيات وإعداد `MainActivity`
- `app/src/main/java/com/mediainspector/player/` — كود Java (`MagicBytesDetector`, `MediaItem`, `MediaScannerTask`, `MediaAdapter`, `MainActivity`)
- `app/src/test/java/com/mediainspector/player/MagicBytesDetectorTest.java` — اختبارات وحدة JUnit 4
- `app/src/main/res/` — الواجهات (`layout`)، الموارد (`values`, `values-ar`)، والأيقونات (`drawable`, `mipmap-*`)

## البناء التلقائي عبر GitHub Actions

1. ارفع الملفات إلى مستودع GitHub على فرع `main` أو `master`.
2. افتح تبويب **Actions** في المستودع (سيعمل مسار `Build Android APK` تلقائياً، أو شغّله يدوياً عبر **Run workflow**).
3. بعد اكتمال البناء، نزّل ملف **`SmartLocalMediaInspector-debug-apk`** من قسم **Artifacts** في أسفل صفحة التشغيل وثبّته على هاتفك الأندرويد.

## البناء محلياً

```bash
./gradlew testDebugUnitTest assembleDebug
```

ستجد ملف التثبيت في:
`app/build/outputs/apk/debug/app-debug.apk`
