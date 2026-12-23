# Project Draft — ABDO (`www.abdoapp.com`) Master Strategy & Decisions

> **المرجع الحي المعتمد (Source of Truth) — آخر تحديث: 2026-12-22 (`v70` جاهز للإطلاق)**
> هذا القسم يوثّق كافة القرارات المعمارية والاستراتيجية المتفق عليها حتى لا يضيع أي سياق عبر الجلسات أو الأشهر. أي جلسة تطوير جديدة تقرأ `ACTIVE_BOARD.md` و`SKILL.md` و`AGENTS.md` و`project-draft.md` أولاً قبل اقتراح أو تعديل أي كود.

---

## 1) الرؤية الحالية ومسار النشر (`abdoapp.com` → Play Store & App Store)

- **الهدف المباشر:** بناء `www.abdoapp.com` كـ Web App / PWA متماسك وسريع بمستوى عالمي أولاً، تمهيداً لتغليفه ونشره على **Google Play Store** و **Apple App Store** (عبر Capacitor / TWA).
- **البنية المعتمدة (Zero-Build — لا رجعة عنها):**
  - الواجهة: Plain HTML/CSS/JS + Tailwind CSS v3 (CDN) + Font Awesome 6.4 (بدون React أو Vite أو npm أو Firebase أو Supabase).
  - الخادم وقاعدة البيانات: Hostinger **PHP 8.3 + MySQL (`InnoDB`, `utf8mb4`, `u422954189_abdo_alfa`)** عبر `abdo-api.php` و `api/`.
  - جاهزية المتاجر مبنية مسبقاً في الكود: دعم `safe-area-inset` للموبايل، دعم بروتوكول `capacitor:` في `resolveApiEndpoint()`، ودعم `history.pushState` لزر الرجوع على أندرويد.
- **حماية الإنتاج:** دفع الكود إلى `main` على GitHub يفعّل المزامنة التلقائية مع استضافة Hostinger (`public_html/`) خلال ~30 ثانية؛ لذلك يُختبر كل تغيير محلياً وعبر بوابات الفحص قبل أي رفع على `main`.

---

## 2) قواعد الانضباط الهندسي والصيانة (Engineering Discipline)

1. **العمل طبقة بطبقة (Single-Layer Scope):** تقسيم كل ميزة كبيرة إلى طبقات مستقلة (MySQL/PHP ← التخزين والمزامنة ← المنطق الزمني ← كل شاشة واجهة ← Service Worker) مع تشغيل `python3 tools/gates.py` والاختبارات المرافقة بعد كل خطوة.
2. **مبدأ «الشغل على نظافة» (Fix-As-You-Go):** أي عطل قديم أو اختبار حماية متعثر يُكتشف أثناء العمل يُصلح فوراً في وقته (ولا تُحذف اختبارات الحماية المفيدة، بل تُحدَّث لتعمل بانتظام).
3. **قواعد البنية غير القابلة للتفاوض (`AGENTS.md`):**
   - دعم كامل للغات الثلاث (العربية والإنجليزية والروسية) عبر `const i18n` (`EN = AR = RU` كاملة مع تطابق المتغيرات `{placeholder}` آلياً في `tools/gates.py`) مع خصائص RTL المنطقية (`ms-`/`me-`/`ps-`/`pe-`/`text-start`/`border-e`).
   - كل حسابات التواريخ والأيام تمر حصراً عبر دوال DST-safe (`isoToDay`, `dayToIso`, `getTodayString`, `shiftHHMM`) وتُغطى بحالات في `tools/test_planner_time.py`.
   - كل ميزة تخزّن بيانات للمستخدم تُسجَّل في 5 نقاط بلا استثناء:
     1. `localStorage` (مصدر الحقيقة المحلي)
     2. `BACKUP_KEYS` في `index.html` (لضمان النسخ الاحتياطي والاستعادة)
     3. `installSyncStorageHook()` + `syncCloudNow()` (Delta + Tombstones) و `api/sync.php`
     4. `wipeLocalWorkspaceForSignOut()` في `index.html` (لمنع تسرب البيانات بين الحسابات على نفس الجهاز)
     5. `handle_delete_account()` في `api/auth.php` (حذف كامل لبيانات المستخدم عند حذف الحساب).
   - **قاعدة الإنتاج (لا بيانات وهمية):** القوالب الافتراضية (`DEFAULT_GOALS`, `DEFAULT_ROUTINES`, `DEFAULT_FOOD_LIBRARY`) متاحة كبداية نظيفة، لكن **ممنوع حقن سجلات تمارين أو وجبات وهمية** لمستخدم جديد حتى لا تتزامن إلى MySQL كبيانات حقيقية.
4. **سير العمل الثنائي المعتمد بين البيئتين (AI Studio Build ↔ GitHub ↔ Antigravity → Hostinger):**
   - المستودع على GitHub (`ahmedalfaz/Alfaz-todo` / فرع `main`) هو مصدر الحقيقة الوحيد المرتبط تلقائياً بـ Hostinger (`www.abdoapp.com`) — ولا توجد نسخة خادم محلية يدوية.
   - أثناء البناء والتطوير في AI Studio Build تبقى مزامنة GitHub **متوقفة**، وتُختبر الواجهة والمنطق والبوابات (`tools/gates.py` و`tools/test_planner_time.py` و`tools/test_auth_sync.py`).
   - عند اعتماد دفعة للرفع اللايف: يفعّل المالك مزامنة GitHub لحظياً لنقل الدفعة ثم **يفصل المزامنة فوراً** قبل التسليم، ويُسلّم **Antigravity** أمراً جاهزاً **بالإنجليزية** لحذف ملفات المعاينة المؤقتة (`server.js`, `package.json`, `bun.lock`, `package-lock.json`) من `main` وفحص `php -l` على PHP 8.3 وتشغيل الاختبارات والرفع النظيف.
   - أي إصلاح عاجل يطبّقه Antigravity على `main` يُنسخ فوراً بالمثل داخل بيئة AI Studio Build لمنع أي تضارب أو مسح للإصلاح عند المزامنة القادمة.
5. **بوابة الجودة قبل المزامنة وحماية سمعة المنتج (درس `v67 → v68` الإلزامي):**
   - لأن أي مزامنة إلى `main` تصل للعملاء على `www.abdoapp.com` خلال ~30 ثانية، يُمنع إعلان جاهزية أي دفعة للمزامنة قبل اجتياز تدقيق إلزامي يشمل: (أ) نجاح كل البوابات والاختبارات وتطابق رقم الإصدار في `sw.js` و`index.html` (بما فيها كل روابط `?v=XX`) و`push/client.js`؛ (ب) التحقق من سلوك **النسخة المثبتة على آيفون (iOS Standalone)** (حماية أزرار الحفظ من ضياع النقرة الأولى مع لوحة المفاتيح، إغلاق القائمة الجانبية في كل أداة، عدم تكرار مستمعات الضغط، ثبات أبعاد الشاشة `--app-vh`)؛ (ج) التبديل الفوري للغات الثلاث دون تحديث عبر الحفاظ على `data-i18n` في كل عنصر ديناميكي؛ (د) عدم مسح `alfaz_sync_pending` عند تداخل المزامنة مع تعديل محلي؛ و(هـ) تجهيز أمر التنظيف وفحص PHP 8.3 لـ Antigravity مباشرةً مع المزامنة.
6. **معيار منع الترقيع والطبقة الموحدة لآيفون (قرار المالك المعتمد — 2026-12-21):**
   - **لا ميزات نصف معطلة ولا ترقيع على واجهات متصفح غير مستقرة:** عبر طبقة قدرات المنصة المركزية (`isIosWebDevice` / `isCapacitorNative` / `supportsReliableWebVoice`) يُخفى زر الإملاء الصوتي البرمجي بنظافة على نسخة الويب لآيفون (حيث يمتلك المستخدم ميكروفون الإملاء الأصلي في لوحة مفاتيح آيفون) مع إبقائه على أندرويد والحاسوب، على أن تُقدَّم قدرات آيفون الأصيلة (الإملاء الصوتي، الأذان المستقر، والإشعارات المحلية الكاملة) جذرياً في **المرحلة 7 عبر التغليف الأصلي (Capacitor) لمتجر آبل**.
   - **توحيد حماية آيفون في طبقة واحدة لكل الشاشات (لا شاشة بشاشة):** قاعدة CSS عامة لمنع التكبير التلقائي (`16px` لكل الحقول على WebKit)، توحيد `--app-vh` على كل الحاويات الثابتة، حارس موحّد للنقرة الأولى (`guardIosSubmitTap` + `data-ios-submit`) على جميع نوافذ الحفظ، ومنع تام لـ `window.confirm` و`window.alert` في كامل التطبيق (مفروض آلياً في `tools/test_auth_sync.py`).

---

## 3) معمارية Offline-First والنهج الهجين (Hybrid) + سعة التخزين والداتابيز

### أ) لماذا نحافظ على Offline-First كـ نقطة قوة استراتيجية؟
1. **بيئة الاستخدام الفعلية:** المستخدم يستعمل التطبيق في الجيم (غالباً بدرومات بشبكة ضعيفة)، المسجد، المواصلات، والطائرة. عمل المهام والأذكار والقرآن وتسجيل الـ `sets` والوجبات بدون إنترنت ميزة تنافسية حاسمة.
2. **سرعة فورية (0ms Latency):** الإضافة والتعديل فورية محلياً مما يعطي إحساس التطبيق الأصلي (Native Feel) المطلوب لنجاح التطبيق على Google Play و Apple App Store.
3. **متطلب عملي لـ Apple App Store (Guideline 5.1.1):** إتاحة **Guest Mode** فوري بدون إجبار المستخدم على إنشاء حساب يحمي التطبيق من رفض مراجعة Apple ويرفع معدل التثبيت والاستمرارية.
4. **تخفيف حمل خادم Hostinger:** المزامنة المجمّعة المؤجلة (`Debounced Delta Sync` كل `1200ms`) تقلل استعلامات الخادم بأكثر من 90% مقارنةً بالكتابة المباشرة مع كل نقرة.

### ب) الحقائق الرقمية للتخزين والداتابيز (الفرق بين الجهاز والسيرفر)
- **سقف `localStorage` (~5 ميجابايت / 5 MB) — على هاتف المستخدم فقط:**
  - هذه المساحة محلية على متصفح/جهاز المستخدم **ولا تستهلك بايت واحد من قاعدة بيانات السيرفر**.
  - تكفي لمستخدم نشط يسجّل مهاماً وتمارين ووجبات يومياً نحو **1.5 إلى 3 سنوات**.
  - **خطة التحصين الاستباقية قبل الاقتراب من 5 MB:** إبقاء السجلات النشطة والملخصات (`durationMinutes`, `totalVolumeKg`, `caloriesBurned`) في `localStorage`، مع أرشفة تفاصيل الـ `sets` القديمة جداً (>180 يوماً) في `IndexedDB` (`abdo-cache`) أو الاعتماد على السحابة.
- **سقف العنصر الواحد في `api/sync.php` (`65,535` بايت / 64 KB):**
  - أي سجل أو مفتاح `user_kv` يتجاوز 64 KB يُرفض صمتاً في الخادم.
  - **القرار المعماري:** الإعدادات الصغيرة الثابتة فقط تذهب إلى `user_kv` (`alfaz_wellness_goals`, `alfaz_wellness_prefs`, `alfatore_theme`)؛ أما السجلات اليومية المتنامية فتعيش في جداول مستقلة (كل جلسة تمرين أو وجبة أو يوم ماء = صف مستقل بحجم 0.5–3 KB).
- **السعة الفعلية لقاعدة بيانات MySQL على Hostinger:**
  - متوسط استهلاك المستخدم النصي النشط: **300 KB إلى 1 MB سنوياً** (وللمستخدم المتوسط أقل من 200 KB).
  - قاعدة بيانات Hostinger القياسية (3 GB) تستوعب عملياً **3,000 إلى 10,000+ مستخدم نشط متزامن** (وحتى 15,000–30,000 مستخدم عادي).
  - **عنق الزجاجة الحقيقي أولاً:** عدد الاتصالات المتزامنة (Concurrent MySQL Connections) على الاستضافة المشتركة وليس مساحة القرص — وعند بلوغ بضعة آلاف مستخدم يومي تكون عوائد الاشتراكات كافية تماماً للانتقال إلى VPS.

### ج) القاعدة الهجينة المعتمدة للمستقبل (Hybrid Architecture)
- **بيانات الفرد (Offline-First):** المهام، الخطط، الصلاة، الأذكار، القرآن، اللياقة والتغذية — مصدر الحقيقة المحلي `localStorage` + مزامنة `Last-Write-Wins` عبر `updated_ms` + Tombstones.
- **الميزات الجماعية والمدفوعات (Online-First / Server-Authoritative):** المجموعات والعائلة (`groups_org`)، القوائم المشتركة، والتحقق من اشتراكات المتاجر (Google Play Billing / Apple IAP) — تُدار مباشرة من الخادم لتجنب تضاربات التعديل الجماعي وضمان أمان التحقق من الاشتراك.

---

## 4) استراتيجية الاشتراكات والتحويل إلى Pro (Monetization Blueprint)

- **الجاهزية التقنية الموجودة بالفعل:** جدول `entitlements` في `api/schema.sql` وحقل `authUser.tier` (`free` / `pro`) في `index.html` و `api/bootstrap.php` جاهزان بالفعل، ولن نحتاج لإعادة بناء نظام الصلاحيات عند إطلاق الاشتراكات.
- **الفلسفة العالمية (نموذج Hevy / Strong / Todoist / TickTick):**
  - **Offline-First لا يعطّل الاشتراكات** بل يزيد التعلق اليومي بالتطبيق وتراكم بيانات المستخدم فيه.
  - في تطبيقات النصوص، **لا يُباع «التخزين»** كسبب رئيسي للاشتراك؛ بل تُباع **القيمة المتقدمة والتعاون والتخصيص**:

| المحور | الباقة المجانية (Free) | الباقة المدفوعة (Pro) |
|---|---|---|
| **الاستخدام الأساسي والأوفلاين** | كامل المهام، الصلاة والأذكار والقرآن، تسجيل التمارين والوجبات والماء أوفلاين (Guest Mode) | كل مزايا المجاني |
| **المجموعات والعائلة (`groups_org`)** | غير متاحة *(مجمّدة ومخفية حالياً عمداً لتُطلق كأولى مزايا Pro)* | إنشاء/انضمام لمجموعات عائلية أو فرق، مهام مشتركة، خطط وتحديات جماعية |
| **المزامنة السحابية وتعدد الأجهزة** | جهاز واحد (أو مزامنة أساسية محدودة) | مزامنة سحابية فورية غير محدودة عبر كل الأجهزة (Android / iOS / Web) |
| **قوالب وروتينات التمارين** | حد 3–4 روتينات مخصصة + القوالب الأساسية | روتينات غير محدودة + برامج تدريبية جاهزة متقدمة (رمضان، تنشيف، تضخيم) |
| **التحليلات وسجل التقدم (Analytics)** | التتبع اليومي + ملخص آخر 30–90 يوماً | سجل تاريخي غير محدود + رسوم تطور الأوزان (PRs / Volume) ومتوسطات التغذية الشهرية/السنوية |
| **الثيمات والتخصيص (Phase 6)** | الوضع الفاتح والداكن + الثيم الكلاسيكي | مكتبة ثيمات لونية احترافية (فاتح وداكن لكل ثيم) + تخصيصات وتنبيهات متقدمة |

---

## 5) خارطة التنفيذ الحالية والمراحل المعتمدة (Active Roadmap)

### وحدة التمارين اليومية وأهداف التغذية (`#wellness-view`) + الثيمات المتعددة
- [x] **المرحلة 1 — طبقة MySQL + PHP (`api/schema.sql`, `api/bootstrap.php`, `api/sync.php`, `api/auth.php`, `tools/test_auth_sync.py`)** ✓ *(2026-12-20)*
  - إضافة الجداول الـ 5 (`user_workout_routines`, `user_workout_logs`, `user_meal_entries`, `user_water_logs`, `user_custom_foods`) مع حفظ تفاصيل الـ `sets` كاملة.
  - تحديث `abdo_ensure_schema()` للترقية التلقائية الآمنة على Hostinger.
  - توسيع `api/sync.php` بالتحقق والـ clamping وخريطة الـ Tombstones للـ 8 أنواع + السماح بـ `alfaz_wellness_goals`, `alfaz_wellness_prefs`, و **`alfatore_theme`** + حفظ وتطهير الحقول العربية (`nameAr`, `muscleGroupAr`, `descriptionAr`, `servingLabelAr`) + حماية الـ `exercises` على السيرفر من المسح عند وصول سجل مؤرشف محلياً (`setsArchived`).
  - تحديث `handle_delete_account()` لحذف الجداول الـ 5 داخل Transaction.
- [x] **صيانة فورية + تحصين المراجعة الثانية للمرحلتين 1 و2:** ✓ *(2026-12-20)*
  - إصلاح الـ mocks الناقصة في الاختبارين القدامى بـ `tools/test_auth_sync.py` (`stopVoiceRecording`, `syncInstallButtonVisibility`, `syncSearchClutterVisibility`، وتضمين `localIsoStamp`/`appLaunchUrl`/`timingsForDayOffset` في اختبار Push).
  - إصلاح النقاط الـ 7 المكتشفة في المراجعة الثانية: إضافة `abdo_wlog_sets_` إلى `CACHE_PREFIXES` (لتُحفظ الجولات المؤرشفة في IndexedDB فعلياً وتُحذف عند حذف السجل أو الخروج/تبديل الحساب)، مسح المفاتيح الـ 7 والكاش المؤرشف في `adoptAuthSession()` عند تبديل الحساب، منع القوالب الافتراضية غير المعدّلة (`isUnmodifiedDefaultRoutine`) من الكتابة فوق تعديلات السيرفر، منع الأرشفة المحلية (>180 يوماً) من إعادة رفع `exercises: []` للسيرفر، تضمين التمارين والوجبات في `updateBackupHint()`، إعادة تحميل التبويب النائم في `visibilitychange`، واستثناء `node_modules/` و`server.js` من فحص التكرار في `tools/gates.py`.
- [x] **المرحلة 2 — التخزين الأوفلاين والنسخ الاحتياطي والمزامنة (`index.html`, `tools/test_auth_sync.py`):** ✓ *(2026-12-20)*
  - القوالب الافتراضية (`DEFAULT_WELLNESS_GOALS`, `DEFAULT_WORKOUT_ROUTINES`, `DEFAULT_FOOD_LIBRARY` ثنائية اللغة، بدون بيانات وهمية) + المفاتيح الـ 7 + `BACKUP_KEYS` (`schema: 5`) + أرشفة تفاصيل الـ `sets` الأقدم من 180 يوماً إلى IndexedDB (`abdo-cache`) + ربط `installSyncStorageHook()` و `syncCloudNow()` و `wipeLocalWorkspaceForSignOut()` + اختبارات آلية شاملة في `tools/test_auth_sync.py`.
- [x] **المرحلة 3 — محرك التواريخ والصيام ومواقيت الصلاة (`index.html`, `tools/test_planner_time.py`):** ✓ *(2026-12-20)*
  - تشديد `isoToDay()` لرفض التواريخ المستحيلة (`2026-02-29`/`2026-02-30` مع قبول `2028-02-29` الكبيسة) + ترقية `loadHijriMonth()` للتخزين في `abdo-cache` (`alfaz_hijri_` مضاف إلى `CACHE_PREFIXES`) وعدم تخزين `{}` عند انقطاع الإنترنت.
  - محرك هجري أوفلاين (`computeHijriDateOffline` بـ `islamic-umalqura` مع سلسلة fallback حتى الحساب الجدولي `computeHijriTabular` + معامل `hijriOffset` للرؤية ±1 يوم) + محرك الصيام (`getFastingContext` بأولوية قصوى للأيام المحرّمة: `1 شوال` و`10–13 ذو الحجة` + تجاوز اليوم الواحد `alfaz_fasting_dismissed_date` + عبور منتصف الليل `getFastingTimingStatus`).
  - ربط الـ 6 `scheduleSlot` بمواقيت الصلاة (`resolveScheduleSlotWindow`) مع بدائل آمنة عند غياب المواقيت + دوال `addDaysIso`, `weekdayOfIso`, `getDateStripDays`, `getWeekRangeForIso`, `getScheduledRoutinesForIso`, `computeWorkoutStreak`, `summarizeDayWellness`, `summarizeWeekWorkouts` + اجتياز `43/43` اختباراً في `tools/test_planner_time.py` عبر 5 مناطق زمنية صعبة (`215/215`).
- [x] **الطبقة 1 (مسار التأسيس قبل اللايف) — تحصين الحفظ والاستعادة + توحيد سهولة التنقل (`index.html`, `tools/test_auth_sync.py`, `SKILL.md`):** ✓ *(2026-12-20)*
  - إعادة دمج تفاصيل الجولات المؤرشفة (>180 يوماً) من `abdo-cache` داخل `buildBackupPayload()` عند التصدير دون المساس بـ `localStorage` + بديل `navigator.share` للمشاركة على iOS/WebView.
  - مسح كامل لمفاتيح `BACKUP_KEYS` القديمة ومسودات الجلسات والـ tombstones وكاش الجولات قبل كتابة النسخة المستعادة في `applyRestoredBackupPayload()` + حل صدام السحابة برفع `updated_ms` وتحديث `alfaz_sync_kv_meta` وتصفير `alfaz_sync_fp` وتفعيل `alfaz_sync_pending`.
  - استبدال `window.confirm` ببطاقة تأكيد داخل `#backup-modal` تعرض العدادات الفعلية (مع إظهار التمارين والوجبات بذكاء عند وجودها فقط).
  - توحيد `#sidebar` و `#bottom-nav` (إضافة **المخطط `Planner`** للـ Sidebar) + إعادة `#app-main.scrollTop = 0` عند تغيير الشاشة + إغلاق `#sidebar` أولاً عند زر الرجوع (`popstate`) + تأمين `min-width: 0` و`text-overflow: ellipsis` لأزرار الشريط السفلي.
  - إضافة القسم 10 في `SKILL.md` (المهارات التخصصية الـ 6) والبند الإلزامي لقراءة `SKILL.md` + `AGENTS.md` + `project-draft.md` في بداية كل جلسة.
- [x] **الطبقة 2 (المسار الحالي — قبل الرفع اللايف) — تأسيس معمارية تعدد اللغات (`Multi-Language Foundation` + بيلاروسيا `BY` ودول رابطة الدول المستقلة):** ✓ *(2026-12-20)*
  - بناء سجل لغات مركزي (`SUPPORTED_LANGS`, `LANG_META`, `PRAYER_NAMES_BY_LANG`, `HIJRI_MONTHS_BY_LANG`, `normalizeLang`, `getAppLocale`, `getSpeechLocale`, `getTtsLocale`, `isRtlLang`, `tr`, `pickLangText`, `getPrayerName`, `getHijriMonthName`, `getCountryName`).
  - استبدال جميع المواضع الثنائية (`currentLang === 'ar'`) في `index.html` (المواقيت، الساعة، الغفوة، الأذان، المكتبة، الختمة، المصحف، المخطط، المناسبات، المحرك الهجري الأوفلاين، المزامنة السحابية) مع 21 مفتاحاً جديداً في `i18n` (EN=AR) ودعم الترجمة الفورية للأشهر الهجرية المخزنة مؤقتاً عند تبديل اللغة.
  - إضافة بيانات **بيلاروسيا (`BY` / `Europe/Minsk` — أولوية عالية للمالك)** وروسيا (`RU`) وكازاخستان (`KZ`) وأوزبكستان (`UZ`) وقيرغيزستان (`KG`) وأذربيجان (`AZ`) في `COUNTRY_TZ` و `COUNTRY_NAMES` (بثلاث لغات لـ 25 دولة) و `NATIONAL_HOLIDAYS` (بثلاث لغات) + تعريب وترويس `ISLAMIC_OCCASIONS` و `PLAN_CATEGORIES` + تغطية كاملة بالاختبارات في `tools/test_auth_sync.py` و `tools/test_planner_time.py`.
- [x] **الخطوة 2-أ (المكتبة والموسوعة الخاصة — قبل الروسية واللايف) — موسوعة الأذكار والأدعية الثلاثية الخاصة بالتطبيق (`data/adhkar-catalog.js`, `index.html`, `sw.js`, `SKILL.md`):** ✓ *(2026-12-20)*
  - توثيق ملف طريقة تفكير المؤسس ومبدأ **أولوية البيانات الخاصة وحقوق الملكية + مسار الفحص والتوسعة عبر NotebookLM** في القسم 11 من `SKILL.md`.
  - إنشاء ملف البيانات الخاص والمستقل `data/adhkar-catalog.js` بـ **112 ذكراً ودعاءً وهدف عبادة موثّقاً** بـ 3 لغات (`EN / AR / RU`) مع التخريج الموثّق لكل عنصر (`source_en/ar/ru`) وحفظ جميع المعرّفات الـ 20 القديمة (`m1..m5`, `e1..e5`, `d1..d5`, `q1..q5`) لحماية مهام المستخدمين الحالية:
    - الصباح (18)، المساء (18)، بعد الصلاة (10)، النوم والاستيقاظ (12)، أدعية يومية ومواقف الحياة (44: السفر، الركوب، الخروج والدخول، المسجد، الاستخارة، تيسير الأمور، قضاء الدين، الكرب، الرزق، الشفاء، الطعام، الإفطار، المطر، العلم، الوالدين...)، القرآن والعبادات (10).
  - إضافة التبويبين العالميين الجديدين (**بعد الصلاة** + **النوم والاستيقاظ**) في شاشة المكتبة ونافذة الذكر المخصص + عرض التخريج الموثّق وعداد النتائج + إصلاح خطأ قديم في `finishDhikrReading()` + إضافة `data/adhkar-catalog.js` إلى `CORE` في `sw.js` وتغطيتها آلياً في `tools/test_auth_sync.py`.
- [x] **الخطوة 2-ب (العداد التفاعلي والمسبحة الحرة — قبل الطبقة 3) — العداد الدائري التفاعلي + التنقل المتسلسل + المسبحة الحرة (`index.html`, `api/sync.php`, `tools/test_auth_sync.py`):** ✓ *(2026-12-20)*
  - عداد دائري تفاعلي كبير ومريح للإبهام داخل `#dhikr-reader-modal` (حلقة تقدم SVG، اهتزاز خفيف عند كل نقرة ومميز عند الإتمام، تصفير، مزامنة لحظية مع عداد المهمة وإتمامها تلقائياً عند بلوغ الهدف، وزر **السابق / التالي** للتنقل المتسلسل داخل نفس القسم دون الخروج).
  - نافذة **المسبحة الحرة (`#tasbih-modal`)** من ترويسة المكتبة (8 أذكار جاهزة بـ 3 لغات + أهداف 33 / 100 / 1000 / مفتوح + حلقة تقدم + إحصاءات اليوم والإجمالي مع تصفير يومي آمن عبر `getTodayString()` + شارة عد اليوم على زر المسبحة + دعم زر الرجوع `popstate`).
  - تطبيق دورة حياة البيانات الخماسية كاملةً على `alfaz_tasbih_stats`: التخزين المحلي `localStorage` + `BACKUP_KEYS` + `SYNC_KV_KEYS` وتطهير السيرفر في `api/sync.php` + المسح الكامل عند الخروج وتبديل الحساب + الحذف التلقائي ضمن `user_kv` عند حذف الحساب + اختبارات آلية في `tools/test_auth_sync.py`.
- [x] **الخطوة 2-ج (تنظيف وتدقيق تجربة الموبايل قبل الطبقة 3 — بناءً على الفحص الميداني للمؤسس):** ✓ *(2026-12-20)*
  - إصلاح تمدد القوائم المنسدلة وخروج زر «تجربة» خارج نافذة `#audio-studio-modal` على الهواتف (`min-w-0 w-full truncate` + `flex-shrink-0` + إغلاق بالخلفية + أهداف لمس 44px).
  - إزالة تكرار الأقسام الأربعة في `#sidebar` على الموبايل (`hidden md:block`) لتحويل الدرج الجانبي إلى درج «الحساب والإعدادات والأدوات» بصفوف هادئة منظمة بأيقونات واضحة مع إبقاء التنقل الكامل على الحاسوب.
  - ترقية تجربة النسخ الاحتياطي والاستعادة إلى صيغة `.abdo` الخاصة بالتطبيق (مع فتح قائمة المشاركة الأصلية على الهواتف ودعم استعادة `.abdo` و `.json` القديمة)، إزالة السطر التقني الخاص بالكاش، إبقاء واجهة «يومي» نظيفة تماماً في أول زيارة، إضافة رابط استعادة النسخة للمستخدمين الضيوف داخل نافذة تسجيل الدخول (`login` فقط)، وبناء كاشف ذكي يفرّق بين إنشاء حساب جديد (`verify_email` / `is_new_user: true` في `api/auth.php`) وبين تسجيل دخول لاحق على جهاز جديد فارغ.
  - إنشاء الملف المستقل `/UX_USER_JOURNEY.md` لتوثيق رحلة المستخدم من الألف للياء وسيناريوهات الفيديوهات التعريفية والتسويقية + توثيق فلسفة الابتكار فوق المعيار والتدقيق الشامل في القسم 11.7 من `SKILL.md`.
  - تطوير تجربة التثبيت الذكي عبر الأنظمة (`#top-install-pill` يظهر فقط داخل المتصفح ويختفي تلقائياً في وضع التطبيق المثبّت + نافذة `#install-guide-modal` التفاعلية بدعم 4 أوضاع: دليل 3 خطوات مرئي لآيفون سفاري، كاشف متصفحات واتساب/فيسبوك الداخلية، نافذة تهنئة وإرشاد فتح الأيقونة من الشاشة الرئيسية بعد التثبيت على أندرويد، وإضافة `"id": "./"` في `manifest.json`).
- [x] **الطبقة 3 (مكتملة — جاهزة لفحص المؤسس قبل الرفع اللايف بـ 3 لغات) — اللغة الروسية الكاملة (`ru`) + ترقية `gates.py` + إصدار `v67`:** ✓ *(2026-12-20)*
  - إضافة `🇷🇺 Русский` في `#lang-select` وترجمة كافة مفاتيح `const i18n` (400 مفتاح بـ 3 لغات) + قوالب اللياقة والأطعمة والوجبات الافتراضية (`DEFAULT_WORKOUT_ROUTINES`, `DEFAULT_FOOD_LIBRARY`, `mealSlots`) + دعم الإدخال الطبيعي للتواريخ والأوقات بالروسية (`сегодня`, `завтра`, `послезавтра`, `на следующей неделе`, أيام الأسبوع، `в HH:MM`, `утром/вечером/в полдень/в полночь`, `через N мин/час/полчаса`).
  - تحديث الخادم والإشعارات: قبول `'ru'` في `api/auth.php` (`abdo_clean_lang`) و`api/sync.php` (`alfatore_lang`) + رسائل التحقق وإعادة تعيين كلمة المرور بالروسية في `api/smtp.php` + تعريب وترويس إشعارات الصلاة في `push/client.js`.
  - ترقية `tools/gates.py` لفرض تطابق **`EN = AR = RU`** وتطابق كل `{placeholder}` آلياً عبر Node + إضافة جناح اختبار `check_russian_layer3()` في `tools/test_auth_sync.py` + تحديث `AGENTS.md` و`UX_USER_JOURNEY.md` + رفع `sw.js` و `index.html` إلى `v67`.
- [x] **إصدار الاستقرار `v69` على الإنتاج (مُطابَق بين البيئتين) — الطبقة الموحّدة لآيفون (`index.html`, `sw.js`, `push/client.js`, `tools/test_auth_sync.py`):** ✓ *(2026-12-21)*
  - إزالة الترقيع الصوتي وإخفاء زر الميكروفون البرمجي بنظافة على نسخة الويب لآيفون (`supportsReliableWebVoice`) مع إبقائه على أندرويد والحاسوب، قاعدة CSS عالمية لمنع التكبير التلقائي (`16px` على WebKit)، توحيد `--app-vh`، الحارس الموحّد للنقرة الأولى (`guardIosSubmitTap` + `data-ios-submit`)، وإزالة آخر `window.confirm` نهائياً.
- [x] **المرحلة 4 *(مكتملة محلياً في AI Studio Build — تُرفع مع المرحلة 5 كحزمة متكاملة `v70`)* — واجهة `#wellness-view`: Overview + Workouts + `LiveWorkoutSession` + `RoutineEditorModal` + معيار التنقل الواسع بـ 4 أزرار (`index.html`, `tools/test_auth_sync.py`, `UX_USER_JOURNEY.md`):** ✓ *(2026-12-21)*
  - تطبيق **معيار عبده للتنقل السفلي الواسع بـ 4 أزرار** (`يومي` · `الصلاة` · `المكتبة` · `الرياضة`) مع مفتاح التبديل العلوي (`#myday-planner-switch`: `يومي | المخطط`) وتوحيد القائمة الجانبية على الحاسوب.
  - بناء شاشة `#wellness-view` كاملة بـ 3 لغات (`EN / AR / RU` مع 87 مفتاح `i18n` متطابقة) وRTL و`dark:`: شريط الأيام السبعة التفاعلي، لافتة استئناف مسودة التمرين المقاومة للأعطال، بطاقة الصيام الذكية (مع التجاوز اليومي والتبديل اليدوي وحالة الإفطار/السحور)، حلقة الهدف الأسبوعي SVG وملخص اليوم وإضافة ماء سريعة (`+250ml`)، الروتينات المجدولة المرتبطة بمواقيت الصلاة، وسجل الجلسات.
  - بناء نافذة جلسة التمرين المباشرة (`#live-workout-modal`) بساعة زمنية `wall-clock` ومؤقت راحة `wall-clock` (`-15s/+15s/تخطي`) وتسجيل الجولات وإضافة تمرين سريع وتأكيدات مدمجة بدون `window.confirm`، ونافذة محرر الروتين (`#routine-editor-modal`) مع كامل ضوابط iOS Standalone (`Rule 11.9`).
- [x] **المرحلة 5 *(مكتملة محلياً في AI Studio Build — جاهزة لمراجعة واختبار المالك قبل رفع `v70` مع المرحلة 4)* — واجهة Nutrition + `LogMealModal` + Water + Goals + تلميح الإملاء الحصري لمستخدمي آيفون:**
  - **تلميح الإملاء الحصري لمستخدمي آيفون فقط (`#ios-dictation-hint`):** يظهر بهدوء داخل درج خيارات المهمة لمستخدمي آيفون/آيباد على الويب فقط (`isIosWebDevice() && !isCapacitorNative()`) مع زر إغلاق دائم محلياً (`alfaz_ios_dictation_hint_dismissed`)، ولا يظهر إطلاقاً على أندرويد أو الحاسوب أو تطبيق Capacitor المستقبلي.
  - **واجهة التغذية (`#wellness-nutrition-panel`):** حلقة السعرات اليومية SVG وأشرطة الماكروز (بروتين، كربوهيدرات، دهون، ألياف) والسعرات المحروقة، بطاقة الترطيب والماء الكاملة (`-250 / +250 / +500 / +750 ml` ونافذة الترطيب الليلية في أيام الصيام وإشعار بلوغ الهدف)، 4 فتحات وجبات متكيّفة تلقائياً مع الصيام (السحور/الإفطار/العشاء/سناك ليلي أو الفطور/الغداء/العشاء/وجبة خفيفة)، قسم الأطعمة المخصصة بـ 1 نقرة، وملخص التغذية اليومي السريع داخل بطاقة النظرة العامة.
  - **نافذة تسجيل الوجبات (`#log-meal-modal`) ونافذة الأهداف (`#wellness-goals-modal`):** بحث فوري في مكتبة الأطعمة بـ 3 لغات + الأطعمة المخصصة مع مضاعف الحصص ومعاينة الماكروز الحية، وإدخال وجبة مخصصة مع خيار الحفظ في مكتبة أعمالي، وتعديل كامل أهداف السعرات والماكروز والماء والتمارين الأسبوعية والوحدات والصيام التلقائي مع كامل ضوابط iOS Standalone و 57 مفتاح ترجمة متطابقة (`EN / AR / RU`).
- [x] **الطبقة 5 + ترقية المخطط الثنائي + حزمة تحسينات الموبايل والأيقونات العصرية (`v70` — مكتملة ومختبرة بالكامل 2026-12-22):**
  - **المخطط الذكي الثنائي (Dual-Country Planner):** حماية الدولة الحقيقية من التلوث ببديل مكة المكرمة (`noCountry: true` + إصلاح ذاتي `healPoisonedMakkahFallback`)، استبدال رموز الأعلام المكسورة بـ `🌐 English / العربية / Русский`، ودعم اختيار **الدولة الأساسية (الإقامة)** + **دولة ثانية اختيارية (الوطن/العمل)** مع زر تبديل فوري وشارات عطلات مميزة ومزامنة خماسية كاملة (`alfaz_country`, `alfaz_country_manual`, `alfaz_country_secondary`).
  - **ترقية وحدة الصحة واللياقة (12 برنامجاً + خريطة العضلات التشريحية):** توسيع البرامج إلى **12 برنامجاً تدريبياً** قابلة للتصفية حسب المكان والهدف، استبدال الرسوم العصوية بـ **خريطة عضلات تشريحية أمامية وخلفية SVG** تبرز العضلات الأساسية والثانوية، وإضافة **مستكشف العضلات التفاعلي** بـ 48 تمريناً عبر 16 منطقة عضلية + عناوين سياقية متغيرة لكل تبويب فرعي وصف متوازن لتمرين اليوم في النظرة العامة.
  - **الطبقة 5 — نظام التصميم البصري الموحّد والثيمات الأربعة (`alfatore_theme`):** متغيرات CSS مركزية و**4 ثيمات منتقاة** (`default` الهادئ، `emerald` الزمردي، `sand` الرملي الدافئ، `sky` السماوي) لكل منها نسخة فاتحة وداكنة وتحديث حي لـ `theme-color` ودورة بيانات خماسية كاملة *(وتأجيل الثيمات الموسمية واستوديو الألوان المخصص لما بعد `v70`)*.
  - **حزمة الموبايل والأيقونات العصرية ومُنتقي مدينة الصلاة:** إزالة إيموجي الشمس المكرر من رأس «يومي» لحل قص النص الروسي، عرض **التاريخ الميلادي والهجري معاً**، دمج شريطَي التصفية في صف واحد (`#task-unified-filter-bar`)، دمج المظهر والثيمات الأربعة في صف جانبي واحد مدمج (`#sidebar-appearance-bar`)، ترجمة تنبيه النسخة غير الرسمية في `push/client.js` باللغات الثلاث، استبدال إيموجي المخطط بزر **إضافة خطة**، إعادة التسمية من «الرياضة» إلى **«الصحة»** مع طقم أيقونات SVG عصرية ثنائية الدرجة (يتوسطها **القلب النابض + الورقة الخضراء**)، وإضافة **بطاقة اختيار المدينة لمواقيت الصلاة** (39 مدينة عربية وروسية وعالمية عبر `alfaz_prayer_city` بدورة بيانات خماسية + زر تحديد موقعي بضغطة واحدة).
- [ ] **المرحلة 7 — تجهيز الإطلاق على Google Play & Apple App Store + الثيمات الموسمية + تفعيل باقة Pro و `groups_org`:**
  - تغليف Capacitor/TWA (تقديم الإملاء الصوتي الأصلي لآيفون `SFSpeechRecognizer`، الأذان المستقر `AVAudioSession`، والإشعارات المحلية الكاملة `UNUserNotificationCenter`)، ثيمات رمضان والعيد التلقائية، ربط بوابات الاشتراكات (Google Play Billing / Apple IAP) بجدول `entitlements`، وتفعيل المجموعات (`groups_org`) بنمط Online-First.

---

## 6) نقطة الاستئناف الفورية (Handoff Snapshot)

- **الحالة الحالية (`2026-12-22`):**
  - **الإصدار `v70` مكتمل ومختبَر بالكامل محلياً وجاهز للمزامنة مع GitHub وتسليم Antigravity للإطلاق على `www.abdoapp.com`:**
    - جميع البوابات والاختبارات ناجحة بنسبة 100% (`tools/gates.py` بـ 748 مفتاح ترجمة `EN = AR = RU`، `tools/test_planner_time.py` عبر 5 مناطق زمنية، `tools/test_auth_sync.py` شاملاً كافة طبقات الصحة والمخطط الثنائي والثيمات والأيقونات ومدينة الصلاة، و`node --check`).
    - توثيق قواعد التشغيل الدائمة في `SKILL.md`: (1) **الإطلاق ← التثبيت ← الاختبار وجمع الملاحظات ← التحسين**؛ (2) **عدم التسليم بالعمل القديم كأمر مسلّم به — مراجعته وتحديثه دائماً**.
    - الهوية النهارية/الليلية المستلهمة من صورة **الحاج عبد النبي محمد عبد الرحمن** رحمه الله + منظومة **الصدقة الجارية (`#sadaqah-modal`)** ثلاثية اللغات ومخزّنة أوفلاين بالكامل.
- **الدوال والمتغيرات الجاهزة للاستدعاء مباشرةً في المراحل القادمة (داخل `index.html` و `data/adhkar-catalog.js` و `data/wellness-catalog.js`):**
  - **الهوية النهارية/الليلية والصدقة الجارية:** `ABDO_BRAND_DAY_ICON`, `ABDO_BRAND_NIGHT_ICON`, `resolveAbdoBrandPeriod()`, `syncDynamicBrandLogos()`, `syncSadaqahDuaTranslationVisibility()`, `openSadaqahModal()`, `closeSadaqahModal()`, `confirmSadaqahAmeen()`.
  - **طبقة المنصة الموحّدة وتلميح آيفون:** `isIosWebDevice()`, `isCapacitorNative()`, `supportsReliableWebVoice()`, `shouldShowIosDictationHint()`, `syncIosDictationHintVisibility()`, `dismissIosDictationHint()`, `guardIosSubmitTap()`.
  - **الرياضة والتغذية والأهداف + الطبقات 1 و 2 و 3 و 4:** `window.ABDO_WELLNESS_CATALOG`, `getWellnessCatalog()`, `getWorkoutProgramsCatalog()`, `getFoodLibraryCatalog()`, `getFoodCategoriesCatalog()`, `getWellnessBadgesCatalog()`, `resolveFastingPolicy()`, `normalizeBodyProfile()`, `computeWhoRecommendedGoals()`, `applySmartWhoGoals()`, `selectFastingPolicyMode()`, `openWellnessProgramModal()`, `toggleProgramDetails()`, `applyWorkoutProgram()`, `computeFoodMacrosForSelection()`, `addSelectedFoodToMealPlate()`, `inferMuscleKey()`, `inferExerciseMotionKey()`, `renderExerciseMotionSvg()`, `openExerciseMotionPreview()`, `getLiveElapsedSeconds()`, `computeLiveWorkoutStats()`, `getPreviousExerciseBest()`, `beginLiveWorkoutTimer()`, `pauseLiveWorkoutTimer()`, `toggleLiveWorkoutTimer()`, `applyPreviousBestToExercise()`, `computeWhoWeeklyTracker()`, `computeLongestWorkoutStreak()`, `evaluateWellnessBadges()`, `computeWellnessDisciplineRank()`, `renderBadgeMedallionSvg()`, `renderVictoryTrophySvg()`, `playVictoryChime()`, `setLiveWorkoutIntention()`, `renderWellnessMotivationHub()`, `openWorkoutVictoryModal()`, `closeWorkoutVictoryModal()`, `renderWellnessView()`, `selectWellnessDate()`, `setWellnessSubTab()`, `handleWellnessHeaderPrimaryAction()`, `toggleWellnessManualFasting()`, `dismissFastingForSelectedDate()`, `quickAddWellnessWater()`, `startLiveWorkout()`, `resumeLiveWorkoutDraft()`, `openLiveWorkoutModal()`, `closeLiveWorkoutModal()`, `updateLiveWorkoutTimers()`, `startLiveRestTimer()`, `finishLiveWorkout()`, `openRoutineEditorModal()`, `saveRoutineFromEditor()`, `renderWellnessNutritionPanel()`, `openLogMealModal()`, `closeLogMealModal()`, `saveLoggedMeal()`, `openWellnessGoalsModal()`, `closeWellnessGoalsModal()`, `saveWellnessGoalsModal()`.
  - **الموسوعة والعداد والمسبحة:** `window.ABDO_ADHKAR_CATALOG` (112 عنصراً), `GOLDEN_CATALOG`, `LIB_CAT_I18N_KEY`, `TASBIH_STATS_KEY`, `TASBIH_PRESETS`, `normalizeTasbihStats()`, `loadTasbihStats()`, `saveTasbihStats()`, `recordTasbihIncrement()`, `tapDhikrReaderCounter()`, `resetDhikrReaderCounter()`, `navigateDhikrReader()`, `openTasbihModal()`, `tapFreeTasbih()`.
  - **تعدد اللغات:** `SUPPORTED_LANGS`, `LANG_META`, `PRAYER_NAMES_BY_LANG`, `HIJRI_MONTHS_BY_LANG`, `normalizeLang()`, `getLangMeta()`, `getAppLocale()`, `getSpeechLocale()`, `getTtsLocale()`, `isRtlLang()`, `tr()`, `pickLangText()`, `getPrayerName()`, `getHijriMonthName()`, `getCountryName()`.
  - **الحفظ والاستعادة:** `buildBackupPayload()`, `applyRestoredBackupPayload(payload, nowMs)`, `exportBackup()`, `confirmRestoreBackup()`, `cancelPendingRestore()`.
- **الخطوة التالية المباشرة:** تنفيذ **الطبقة 5 (نظام التصميم البصري الموحّد القابل لإعادة الاستخدام في كامل التطبيق)** باعتماد المالك، ثم رفع الإصدار إلى `v70` ومزامنته نظيفاً عبر Antigravity إلى `main`، وبعدها الانتقال إلى **المرحلة 6 (نظام الثيمات المتعددة)**.
- **قواعد العمل والتواصل المعتمدة مع المالك:**
  - قراءة `SKILL.md` (بما فيه القسم 10 و 11) و `AGENTS.md` و `project-draft.md` في بداية كل جلسة قبل أي تحليل أو اقتراح.
  - بدون مجاملات؛ صراحة تقنية كاملة وشفافية فورية عند أي خطأ أو حدّ تقني.
  - ردود عربية صافية تماماً في الشات مع المالك، بينما تُكتب **أوامر التسليم الجاهزة للنسخ لـ Antigravity باللغة الإنجليزية** بدقة تقنية كاملة.
  - عدم إنشاء أو تعديل أو حذف أي ملف دون إذن صريح، والعمل طبقة بطبقة مع مراجعة استباقية قبل كل طبقة.
  - إبقاء مزامنة GitHub متوقفة أثناء العمل في AI Studio Build، وفصلها فوراً بعد كل مزامنة إصدار قبل تسليم Antigravity للتنظيف وفحص PHP 8.3 والرفع النظيف، مع عكس أي إصلاح عاجل في البيئتين منعاً للتضارب.

---

---

# Historical Archive (2026-07 / 2026-08 — Pre-v55 Supabase Era)

> **تنبيه أرشيفي:** القسم التالي هو المسودة التاريخية المبكرة قبل الترحيل في الإصدار `v55` من Supabase/GitHub Pages إلى Hostinger PHP 8.3 + MySQL (`abdoapp.com`). مُحتفظ به كسجل تاريخي فقط ولا يُعتمد في القرارات التقنية الحالية (المرجع المعتمد هو القسم العلوي + `AGENTS.md`).

## Where We Started
- Personal Islamic task/prayer/Qibla PWA
- Offline-first, single-file HTML app
- Working MVP hosted on GitHub Pages

## Where We're Going
- Minimalize first — match project to current knowledge + database limits
- Start with limited users, test with real people
- Target specific user groups with features they genuinely need daily
- Our focus: infrastructure and innovative features that solve real daily problems
- Grow into a globally competitive model when resources allow

## The Problem We're Solving
- Many apps do the same core: tasks, prayer times, reminders
- What's missing: secure communication + task management in one place
- People need tools for groups, teams, organizations — not just individuals

## What Makes Us Different
- Communication tools (public + private chat)
- Sharing tools (shared tasks, announcements)
- Very secure database and encryption
- Islamic productivity tools built in (prayer, Qibla, azan)
- Community groups with invite system

## Core Feature Ideas (unsorted, evolving)

### Must Have (v1 candidates)
- [x] User accounts + authentication ✓
- [x] Cloud sync (tasks across devices) ✓
- [ ] Groups / organizations
- [ ] Shared task lists
- [ ] Announcements

### Should Have (v1.1+)
- [ ] Public chat
- [ ] Private chat
- [ ] Real-time messaging
- [ ] File/image sharing

### Could Have (v2+)
- [ ] Admin dashboard
- [ ] Role-based permissions
- [ ] Audit logs
- [x] Multi-language support beyond EN/AR ✓
- [ ] Premium features / monetization

### Dream Features (future)
- [ ] Custom branding for organizations
- [ ] API for third-party integrations
- [ ] Mobile app (native)
- [x] Voice notes (researched — Web Speech API viable)

## Technical Direction
- **Backend:** Supabase (auth + database + realtime + storage) ✓
- **Frontend:** CDN-only, no build system (Tailwind, Font Awesome, Supabase JS SDK) ✓
- **PWA:** installable on mobile, works offline after first load ✓
- **Data:** Encrypted at rest (Supabase handles this)
- **Hosting:** GitHub Pages (frontend) + Supabase Cloud (backend)

## Offline Strategy

> **Offline-first reading, online-first writing.** App always works offline for cached data. Writes sync when connection is available.

### Works Offline (no internet needed)
- Personal tasks (localStorage) ✓
- Prayer times (cached after first load) ✓
- Qibla compass (pure math) ✓
- App navigation and UI (service worker) ✓
- Dark mode / language preferences ✓

### Needs Internet (syncs when connected)
- Shared group tasks → Supabase, cached in localStorage
- Announcements → Supabase, cached in localStorage
- Chat messages → Supabase, cached in localStorage
- Login/signup → must be online to authenticate ✓

### Offline UX
- Show "You're offline" banner when no connection
- Changes saved locally, auto-sync when back online
- Last-write-wins for conflicts (simplest for v1)

## Decisions Log

- [2026-07-17] Supabase confirmed as backend (over Hostinger — easier, faster, scales better)
- [2026-07-17] Cloud-first with offline caching (over local-only — app needs internet for team features)
- [2026-07-17] Working as CEO + PM pair — SKILL.md + AGENTS.md govern workflow
- [2026-07-17] Offline-first reading, online-first writing — app works without internet for cached data
- [2026-07-18] Minimalize first — match project to current knowledge + database limits
- [2026-07-18] Target specific user groups with features they genuinely need daily
- [2026-07-18] Start small, learn by building, validate with limited real users, then grow
- [2026-07-18] Azan audio fixed — replaced broken CDN links with real Azan MP3s from Kiwifu/adhan-mp3, stored locally
- [2026-07-18] Supabase key format corrected — was using invalid `sb_publishable_...` format, now using correct JWT
- [2026-07-19] Phase 0 complete — all bugs fixed, auth working, cloud sync verified
- [2026-07-19] Phase 1 complete — Supabase auth + cloud tasks working end-to-end
- [2026-07-19] TickTick research complete — 8 key features identified for inspiration
- [2026-07-19] Voice input researched — Web Speech API viable on Chrome/Edge/Android, limited on iOS
- [2026-07-19] Alert options researched — Notification API + Service Worker viable for reminders
- [2026-07-29] Phase 2 audit complete — 5 of 6 features built (smart lists, recurring tasks, voice input, reminders). Implementing natural language date/time parsing (EN/AR).
- [2026-07-29] Phase 2 COMPLETE — Implemented offline-first natural language date & time parsing for both English and Arabic (RTL-aware, zero external dependencies).
- [2026-07-29] Phase 2.5 defined — Approved 3-Pillar Islamic Library & Audio Architecture: Dedicated Library tab, Golden 20 catalog + Custom Duas Creator, Smart Habit Cards with Tap Counters, and 3-Tier Audio Engine with spoken Adhkar reminder tones.
- [2026-07-29] Phase 2.5 Pillar 1 & 2 complete — Built dedicated Library tab with Golden 20 essential catalog, Custom Duas Creator modal, One-Tap scheduling to My Day, and interactive Tap Counter Badges on task cards.
- [2026-07-29] Phase 2.5 Quran Khatmah Complete — Added 3 Quran Riwayat (Hafs, Warsh, Qalun) and Khatmah setup modal with Classic/Custom plans (30-day, 60-day, 7-day, Custom) and choice of daily tracking (by 5 Prayers or by Page Count).
- [2026-07-29] Phase 2.5 Quran Reader & Bookmark Complete — Built full 114-Surah Quran Reader inside Library with 3 Riwayat (Hafs, Warsh, Qalun), offline static caching, and persistent Bookmark/Resume banner (🔖 mark a pause to resume reading).
- [2026-07-29] Phase 2.5 Dhikr Reader Complete — Built Full-Text Dhikr / Dua Reader Modal (📖 Read & Complete) for Library items and tasks, where clicking 'I Have Finished Reading' completes the task.
- [2026-07-29] Mobile UX & Reader Polish Complete — Added Word/Ayah-level bookmarking in Quran Reader, 100% complete unabridged text for all Adhkar/Duas in catalog, Surah task completion button in Quran Reader, and HTML5 History API popstate handler so Android Back button closes modals without exiting the app.
- [2026-07-29] Phase 2.5 COMPLETE — Implemented 3-Tier Audio Suite with Spoken Adhkar/Quranic reminders via Web Speech API, harmonic chimes via Web Audio API, Audio Tones Studio modal, and 3-Layer Mobile Reminder Architecture.
- [2026-07-29] Mobile Voice & Reminder Fix — Added Arabic-Indic numeral normalization for voice NLP date/time detection, continuous speech listening, and guaranteed task alert firing when due_time is set.
- [2026-08-14] Phase 2.5 close-out — Real Hafs/Warsh/Qalun mushaf text (Quran Complex via quran-api), Quran pause/resume + ayah timestamps, Quranic Adhkar recitation audio. User will live-test azan + task reminders.
- [2026-08-18] Phase 2.5 Step 5 COMPLETE — Mobile Alert System fully enhanced: (1) Screen Wake Lock API keeps screen ON during alerts on locked phones, (2) Vibration patterns distinguish alerts (strong triple pulse for prayer, gentler double for tasks), (3) Enhanced audio autoplay with Web Audio Context unlock + better error handling, (4) Service Worker notification improved with badge icons + smart window focusing, (5) Deployment package ready for Hostinger with comprehensive DEPLOYMENT.md guide. Ready to test on real mobile devices.

## Supabase Free Tier Constraints

| Resource | Limit | Strategy |
|---|---|---|
| Database | 500 MB | Minimal schema, data retention policies |
| File storage | 1 GB | Limit images, text-only chat for v1 |
| Bandwidth | 5 GB/month | Cache aggressively, sync deltas |
| MAU | 50,000 | Generous for first users |
| Realtime | 200 peak | Small groups only for chat |
| Inactivity | 1 week pause | Need keepalive mechanism |
| Free projects | 2 max | Don't waste on experiments |
| Backups | None | We manage our own |

## Development Phases

### Phase 0 (COMPLETE ✓) — Fix Bugs + Learn
- Fix all existing bugs (7 fixed, azan audio FIXED ✓)
- Learn Supabase basics ✓
- Define first user group ✓

### Phase 1 (COMPLETE ✓) — Foundation
- Supabase project setup ✓
- Auth (email + password) ✓
- Database schema (users, tasks) ✓
- Basic cloud sync (personal tasks) ✓

### Phase 2 (COMPLETE ✓) — Personal Productivity
**Goal:** Make the personal experience excellent before adding team features

- [x] Task structure upgrade (due dates, priorities, status) ✓
- [x] Smart lists (Today, Upcoming, Overdue, High Priority) ✓
- [x] Recurring tasks (daily, weekly, monthly) ✓
- [x] Voice input (Web Speech API) ✓
- [x] Natural language parsing (auto-detect dates/times) ✓
- [x] Reminders & alerts (browser notifications) ✓

**Timeline:** ~6 weeks
**Status:** All 6 features built and tested (EN & AR)

### Phase 2.5 (COMPLETE ✓) — Islamic Library & Audio Architecture
**Goal:** Provide an authentic, offline-first Islamic Library (`المكتبة`) and 3-Tier Audio Engine connected to daily tasks and habits.

- [x] **Pillar 1: Dedicated Library Tab (`المكتبة`) & Catalog** ✓
  - "Golden 20" Essential Catalog (5 Morning Adhkar, 5 Evening Adhkar, 5 Daily Duas, 5 Quran/Worship Goals).
  - **Custom Duas Creator:** Let users type and save personal Duas/Adhkar with custom tap counts, cached offline & synced via Supabase.
  - **3 Quran Riwayat & Khatmah Creator:** Choice of 3 Riwayat (*Hafs 'an 'Asim, Warsh 'an Nafi', Qalun 'an Nafi'*), Classic/Custom Pace Plans (30-day, 60-day, 7-day, Custom), and choice of daily tracking (*by 5 Prayers or by Page Count*).
  - **Built-In Quran Reader (`قارئ القرآن الكريم`):** Full 114 Surah reader with choice of 3 Riwayat (*Hafs, Warsh, Qalun*), offline caching for core Surahs, and persistent **🔖 Mark Pause / Resume Bookmark** banner.
- [x] **Pillar 2: Smart Habit Cards & One-Tap Scheduling** ✓
  - **`➕ Add to My Day` button** on every Library item.
  - Interactive **Smart Habit Cards** in My Day with built-in **Tap Counters (`0/33`, `0/3`)** and auto-recurring spiritual reminders.
  - **Full-Text Dhikr & Dua Reader (`📖 Read & Complete`):** Full-text Arabic, Tashkeel, and translation reader modal for Adhkar/Duas where clicking "I Have Finished Reading" completes the task (`t.done = true`).
- [x] **Pillar 3: 3-Tier Audio Engine & Spoken Reminder Tones** ✓
  - **Tier 1 (Prayer Azan):** Full Azan MP3s for the 5 daily prayers.
  - **Tier 2 (Spoken Adhkar & Spiritual Habits):** Gentle spoken Adhkar audio tones (*Bismillah*, *Alhamdulillah*, *Salawat on Prophet ﷺ*, *Takbeer*, *SubhanAllah*) via Web Speech API and calm harmonic spiritual chimes via Web Audio API.
  - **Tier 3 (Work & Personal Tasks):** Subtle, modern productivity chimes for regular tasks.
  - **3-Layer Mobile Reminder Architecture:** Service Worker Notifications + Foreground Audio Studio + Missed Reminder Catch-Up Engine.

**Status:** All 3 Pillars built, tested, and verified on mobile.

### Phase 3 — Team Features
- Groups / organizations
- Shared task lists
- Announcements

### Phase 4 — Communication
- Chat (text-only for v1)
- Real-time updates

### Phase 5+ — Scale
- Paid database when needed
- Advanced features
- Global expansion

## Competitive Landscape
- Todoist, Microsoft To-Do, Google Tasks — personal only, no team features
- Slack, Discord — communication but not task-focused
- Trello, Asana — project management, not personal/Islamic
- **Gap:** No app combines Islamic productivity + team tasks + secure communication

## What We're Learning
- (See SKILL.md Section 6 for technical lessons)

## Open Questions (Partially Answered)

- MVP scope: minimal — whatever the first user group needs daily, nothing more
- Features vs simplicity: simplicity wins. Every feature must prove daily value
- Go-to-market: test with specific community first, grow by word of mouth
- Monetization: decide later. Free for now, premium features when scaling
- Auth methods: start simple (email + password), add Google/phone later
- Group invites: start simple (invite codes), add links/QR later
- Offline conflicts: last-write-wins for v1, revisit when needed
