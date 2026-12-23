# SKILL.md — Alfaz todo Team Rules

> Living document. CEO can update anytime during work. Agent reads this at session start.

## 1. Our Workflow

- **CEO (Ahmed):** vision, direction, approvals, final decisions
- **PM/Assistant (OpenCode):** plan, manage tasks, execute code
- **Process:** I plan → present to you → you approve → I execute
- You can change direction, rules, or priorities at any time
- I will adapt immediately when you update this file
- **Mandatory Session-Start Read:** Before proposing any plan or editing any file in a new or resumed session, the agent MUST read `SKILL.md`, `AGENTS.md`, and `project-draft.md` in full first — never skip `SKILL.md` even if other rules are already loaded.
- **NEVER jump to execute.** Wait for the CEO to finish explaining, clarifying, and giving all orders first. Ask "Ready to proceed?" before creating or editing anything. Giving time to talk saves rework.

## 2. Anti-Loop Rules

- **MAX 2 attempts** per approach. If it fails twice → **STOP** and escalate to you
- If a tool call fails twice with the same error → **STOP**, do not retry
- Track progress each step: state "What changed? What new info did I get?"
- If 2 consecutive steps produce no new information → **STOP** and reassess
- Never repeat the exact same edit or command expecting different results
- When stuck: say "I'm stuck, here's what I tried" → wait for your guidance
- No infinite retries. No blind re-attempts. No spinning.

## 3. Don't Break Things Rules

- **ALWAYS** read a file before editing it — no exceptions
- **ONE** change at a time. Verify it works before moving to the next
- **NEVER** modify files outside the current task scope
- **NEVER** delete existing functionality unless explicitly asked
- Preserve all existing features, layouts, and behavior when adding new things
- Test each change: "Does this break anything that was working?"
- Use exact string matching for edits — never rewrite sections blindly
- **NEVER** rewrite or restructure code that wasn't part of the task
- **NEVER** "improve" things you weren't asked to improve

## 4. When to STOP and Discuss

Stop immediately and discuss with me when:

- Current approach isn't working after 2 attempts
- Task requires a decision that changes product direction
- Code change might conflict with existing behavior
- You're unclear what I actually want
- You found a bug but fixing it could break something else
- Any situation where your confidence is low
- Something feels wrong even if you can't articulate why

**Stopping is not failure. It's the correct behavior.**

## 5. Quality Standards

- No code comments unless I ask for them
- Minimal changes — smallest possible diff that solves the problem
- Every changed line traces back to a specific request
- Don't refactor while fixing — fix first, ask to refactor later
- Match existing code style — don't introduce new patterns
- Don't add dependencies I didn't approve
- Keep it simple. If a fix is complex, explain why before implementing

## 6. Things We Learned

<!-- This section grows over time. After every correction or lesson, add one line. -->
<!-- Format: - [YYYY-MM-DD] Lesson: what happened and what to do instead -->
<!-- This is the compound interest of this file. The more we work, the smarter it gets. -->

- [2026-07-17] Lesson: Mobile overlay CSS was only hidden inside @media query — on desktop it blocked all clicks. Always check CSS visibility at all breakpoints, not just the target one.
- [2026-07-17] Lesson: GitHub Pages requires public repos on free tier. Private repos need paid plan for Pages.
- [2026-07-17] Lesson: Uploaded files via GitHub web UI creates different git history than local commits — causes merge conflicts on push. Always use git push from local, don't mix web uploads with CLI.
- [2026-07-17] Lesson: CDN audio files labeled as "Azan" were actually Quran recitations (Surah Al-Fatiha). Don't assume CDN content matches labels — verify content before shipping.
- [2026-07-17] Lesson: setInterval with seconds===0 check misses notifications if tab is backgrounded (browser throttles timers). Need a more robust approach for time-critical events.
- [2026-07-17] Lesson: Don't jump to execute. Wait for the CEO to finish explaining and clarifying orders first. Ask "Ready to proceed?" before creating or editing anything. Giving time to talk saves rework.
- [2026-07-17] Lesson: When CEO shares a vision or brainstorm, save it in a dedicated draft file (project-draft.md) before it gets lost in conversation. These thoughts shape the roadmap.
- [2026-07-17] Lesson: Offline-first is critical. Even with a cloud backend (Supabase), the app must work without internet for cached/personal data. Always design for offline reading, online writing.
- [2026-07-17] Lesson: Be patient. Don't rush to build until CEO has fully explained and clarified. Let them finish thinking before jumping to code.
- [2026-07-18] Lesson: Don't suggest refactoring tools/libraries early in a project. "Dev-only" warnings are noted, not blockers. Focus on features, not premature optimization.
- [2026-07-18] Lesson: Supabase free tier hard limits: 500 MB database, 1 GB storage, 5 GB bandwidth, 50K MAU, 200 realtime peak connections. Project pauses after 1 week inactivity. Max 2 free projects. No automatic backups. Schema must be designed around 500 MB — every row counts.
- [2026-07-18] Lesson: For a first real project, minimalize according to current knowledge level and database limitations. Don't overbuild. Start small, learn by building, validate with limited real users, then grow.
- [2026-07-18] Lesson: Target specific user groups with features they genuinely need daily. This manages limited resources effectively and delivers quality over quantity.
- [2026-07-18] Lesson: Supabase requires email confirmation by default. New users cannot log in until they click the verification email. For testing, disable it in Authentication → Providers → Email → Confirm email. Re-enable for production.
- [2026-07-23] Lesson: Fixed azan audio bug — replaced broken CDN links (which pointed to Quran recitations) with verified local MP3 files from Kiwifu/adhan-mp3 GitHub repo. Local files are more reliable, work offline, and avoid external dependency issues.
- [2026-07-23] Lesson: NEVER reference variables that don't exist in the codebase. `prayerSoundsEnabled` was used without being declared, causing a ReferenceError that silently killed the entire reminder function. Before writing code, verify every variable/function actually exists. Test each feature end-to-end before calling it "done."
- [2026-07-29] Lesson: iOS Safari blocks DeviceOrientationEvent.requestPermission() unless called inside a direct user gesture (button tap). On Android Chrome/Samsung, e.absolute is often false/undefined even when e.alpha is valid. Always listen to both deviceorientation and deviceorientationabsolute, and only trigger requestPermission() inside a button tap handler.
- [2026-07-29] Lesson: GitHub Pages repository URLs are case-sensitive (/Alfaz-todo/ vs /alfaz-todo/ returns 404). Always use the exact capitalized repository name in links and remind mobile users that lowercase URLs will 404.
- [2026-07-29] Lesson: Raw orientation alpha angle suffers from gimbal lock / distortion when the phone is held vertically. Always use W3C 3D rotation matrix formula (alpha, beta, gamma) for tilt-compensated heading, and apply a low-pass filter (0.2 factor) to prevent spinning and jitter.
- [2026-07-29] Lesson: PWA start_url and sw.js cache paths must use relative paths (./ and ./index.html) instead of root slashes (/index.html). When hosted on a GitHub Pages subdirectory (/Alfaz-todo/), root slashes resolve to ahmedalfaz.github.io/index.html causing 404 on PWA launch.
- [2026-07-29] Lesson: On Android mobile PWAs, pressing the physical Back button closes the app unless window.history.pushState is used when opening modals or switching views. Always attach a window.onpopstate listener to close modals first before exiting.
- [2026-07-29] Lesson: Always increment CACHE_NAME in sw.js ('v4' -> 'v5') whenever modifying index.html. Otherwise, mobile Service Workers serve the old cached version from disk and users report 'nothing changed'.
- [2026-07-29] Lesson: Standalone PWAs disable browser pull-to-refresh gestures. Always provide an in-app 'Refresh / Update App' button in the sidebar that calls serviceWorker reg.update() and window.location.reload(true).
- [2026-07-29] Lesson: On mobile browsers, new Audio().play() fails inside timers due to autoplay restrictions. Always use a permanent HTML <audio id="azan-player"> unlocked on first touch via unlockMobileAudio(), and provide a Full-Screen Azan Modal with a prominent 'Listen to Azan' button as fallback.
- [2026-07-29] Lesson: When dynamically changing an HTML5 <audio> element src on mobile browsers (Android Chrome/Safari), calling .play() immediately without calling .load() first causes silent playback failures. Always call player.load() before player.play().
- [2026-07-29] Lesson: JavaScript timers setInterval(..., 1000) checking minute rollovers miss reminders created for the current minute. Always run checkTaskReminders(now) immediately after saving a task and 3 seconds after page load.
- [2026-07-29] Lesson: Web Speech API stops recognition by default after a pause (continuous = false) and setting input.value programmatically does not fire DOM oninput events. Always set recognition.continuous = true and explicitly invoke input change handlers on speech results.
- [2026-08-18] Lesson: Mobile audio autoplay fails silently unless: (1) Web Audio Context is unlocked via a user gesture, (2) audio.muted = false before play(), (3) audio.currentTime is reset before each play(), (4) playPromise is awaited with .catch() to log errors. Always use Promise-based .play() not fire-and-forget, and provide fallback button.
- [2026-08-18] Lesson: Screen Wake Lock API (navigator.wakeLock.request('screen')) is essential for locked-phone alerts. Add requestWakeLock() on alert trigger and releaseWakeLock() when closing. Transforms user experience on Android; iOS 16+ also supports it.
- [2026-08-18] Lesson: Vibration patterns distinguish alerts: strong triple pulse [300,100,300] for prayers, gentler [200,100,200] for tasks. Users recognize alert type by vibration alone without looking at screen.
- [2026-08-18] Lesson: Notification API vibrate option must match the alert pattern. Add badge and icon so notifications stand out on lock screen. Use requireInteraction: true to prevent auto-dismiss before user reads.
- [2026-08-18] Lesson: Service Worker notification click should focus existing windows (includeUncontrolled: true) instead of opening duplicates. Better UX: single app instance persists state.
- [2026-12-01] Lesson: When CEO reports a visual overlap (e.g., footer appearing over sidebar), fix ONLY the positioning/overlap (offsetting `.bottom-nav` beside `#sidebar` in LTR/RTL) — NEVER decide on your own to hide, remove, or relocate existing UI elements that weren't asked to be removed.
- [2026-12-20] Lesson: Agent skipped reading `SKILL.md` at session start because `AGENTS.md` was already in context. Always read `SKILL.md`, `AGENTS.md`, and `project-draft.md` at the start of every session before analyzing or proposing anything.
- [2026-12-20] Lesson: Whenever local archiving (`IndexedDB`) or cloud sync changes, audit Backup & Restore end-to-end: (1) `exportBackup()` must re-hydrate >180-day archived sets from `abdo-cache` so backups are 100% complete; (2) `importBackupFromFile()` must clear stale `BACKUP_KEYS`, drafts, and archived caches before restoring so old data never mixes in; (3) restore must bump `updated_ms`, reset sync fingerprints, and mark sync pending so `syncCloudNow()` does not overwrite the restored backup with older cloud state; (4) replace `window.confirm()` with an in-modal confirmation showing full counts (tasks, plans, workouts, meals).
- [2026-12-20] Lesson: Before adding new navigation tabs, audit navigation parity and mobile behavior end-to-end: keep `#sidebar` and `#bottom-nav` synced on all views (`Planner` was missing from `#sidebar`), reset `#app-main.scrollTop = 0` on view switch, close an open mobile `#sidebar` first on Android Back (`popstate`), and design 5-item bottom nav tabs with `min-w-0 truncate` for 360px screens and longer languages like Russian (+25–35% text length).
- [2026-12-20] Lesson: Binary language checks (`currentLang === 'ar' ? ... : ...`, 67 occurrences) cause heavy rework when scaling past 2 languages. Build a central multi-language foundation (`SUPPORTED_LANGS`, `LANG_META`, locale helpers) and enforce full key parity in `tools/gates.py` (`EN = AR = RU`) BEFORE building new major UI phases (`#wellness-view`), and include Belarus (`BY`, `Europe/Minsk`) alongside Russian-speaking regions (`RU`, `KZ`, `UZ`, `KG`, `AZ`) in country/holiday data.
- [2026-12-20] Lesson: In narrow split-screen chat panels, mixing inline English terms inside Arabic sentences breaks BiDi readability. Keep user-facing chat replies in clean, pure Arabic without inline English clutter (put technical terms on separate lines only when strictly needed).
- [2026-12-20] Lesson: When CEO explicitly says they are still recording/dictating points and asks for no detailed replies until finished, keep replies ultra-brief and wait until they say they are done.
- [2026-12-20] Lesson: Horizontal flex rows inside mobile modals that pair a `<select>` with an action button MUST apply `min-w-0 w-full truncate` on `<select>` and `flex-shrink-0 whitespace-nowrap` on the button; otherwise long option labels (plus iOS Safari's 16px input sizing) push the button outside the modal card on 360px–430px screens.
- [2026-12-20] Lesson: Eliminate mobile navigation duplication across viewports — on mobile (`<768px`), `#bottom-nav` exclusively owns primary view tabs while `#sidebar` hides duplicate `<nav>` links (`hidden md:block`) and acts as a clean Account, Settings & Tools drawer with calm icon-tile rows instead of stacked multi-color CTA walls; on desktop (`>=768px`), `#sidebar` remains the persistent full navigation rail.
- [2026-12-20] Lesson: Never expose programmer jargon (raw `.json` extensions or kilobyte browser-cache diagnostics) to everyday users inside Backup & Restore. Keep first-visit My Day 100% clean (no migration banner on arrival); place a quiet guest backup-restore link inside `#auth-modal` (login mode only), export branded `.abdo` backups (using native mobile Share Sheet first on touch devices while accepting both `.abdo` and legacy `.json` on restore), and detect new-account signup (`verify_email` / OAuth `is_new_user: true`) vs returning-account login on a fresh device so returning users either see automatic cloud restore confirmation or a one-time empty-cloud backup file prompt.
- [2026-12-20] Lesson: Maintain `/UX_USER_JOURNEY.md` as a living A-to-Z product walkthrough and content playbook starting from the first visit to `www.abdoapp.com`, so every new capability and UX improvement immediately powers onboarding tutorials, demo videos, and marketing content.
- [2026-12-20] Lesson: Never bury PWA installation inside a closed sidebar or rely on vanishing 3-second toasts on iOS. Surface a compact, standalone-auto-hiding `#top-install-pill` in the header alongside `#install-app-btn`, detect social in-app browsers (WhatsApp/Facebook/Instagram) with a clear "Open in Chrome/Safari" guide, give iOS Safari an illustrated 3-step modal, and show Android users a celebratory post-install modal on `appinstalled` directing them to open the Home Screen icon (since Android forbids auto-launching WebAPKs from JS).
- [2026-12-20] Lesson: Any JS helper that dynamically rewrites a button's `innerHTML` (such as `updateNotifButton()`) MUST preserve the appropriate `data-i18n` attribute on its text `<span>`, MUST implement BOTH `if` and `else` branches so async startup changes (like `window.__abdoPush` attaching after `bootApp()`) never freeze stale text from a previous language, and MUST be re-invoked right after async initialization completes (`bootPush()`).
- [2026-12-20] Lesson: Google AI Studio GitHub Sync pushes the current workspace directly onto `main` — including preview-only files (`server.js`, `package.json`, `bun.lock`) which cannot be permanently deleted inside AI Studio while previewing. Always treat GitHub Sync + Antigravity as a paired release handoff: disconnect sync in AI Studio right after syncing, then hand Antigravity an English prompt to remove preview files from `main`, run real PHP 8.3 syntax checks (`php -l`), verify gates, and push cleanly — and mirror any hotfix Antigravity makes on `main` back into AI Studio before the next sync to prevent drift.
- [2026-12-22] Lesson: **Ship, Stabilize, Test, Collect Feedback, Then Iterate.** Technology evolves daily — never chase endless micro-perfection before stabilizing a release. Lock each milestone cleanly, run a deliberate UX/UI review pass (verifying contextual headers, balanced overview surfaces without clutter, and real-world clarity), let users test and gather feedback, then build the next iteration on solid ground.
- [2026-12-22] Lesson: **Never Treat Legacy UI or Pre-Existing Code as Sacred.** Anything built before current world-class standards (duplicated filter rows, emoji-cluttered headers, frozen single-language strings, dead-end permission warnings) is ALWAYS subject to active inspection, questioning, and modernization whenever encountered during work. Proactively surface redundancies and propose cleaner modern patterns instead of blindly preserving legacy clutter.
- [2026-12-22] Lesson: **Always Verify Exact Variable Names in Inline HTML Event Handlers (`onclick`/`onchange`).** Static JS checks (`node --check`, `gates.py`) parse `<script>` tags but skip inline HTML attributes. Referencing `selectedOccasionIso` instead of the declared `occSelectedIso` on `#planner-header-new-btn` caused a live `ReferenceError`. Always `grep` the exact declared symbol before writing any inline handler and add a regression assertion in `tools/test_auth_sync.py`.
- [2026-12-22] Lesson: **Never Let Geolocation Fallbacks Poison User Country or Show Dead-End Warnings.** Falling back to Makkah coordinates when GPS is blocked/denied must ALWAYS pass `{ noCountry: true }` so it never overwrites `alfaz_country` (or self-heal via `healPoisonedMakkahFallback()`), and the Prayer screen must provide a calm Location Control Card with a manual city picker (`alfaz_prayer_city`) + 1-tap `Use My Location` retry instead of a dead-end warning banner.
- [2026-12-22] Lesson: **Never Use Country Flag Emojis for Language Pickers (Windows Renders `GB`/`SA`/`RU`).** Desktop Windows displays regional indicator emojis as raw country letters, confusing users into thinking language controls country. Use universal icons (`🌐 English`, `🌐 العربية`, `🌐 Русский`) and decouple language cleanly from Primary/Secondary holiday countries.
- [2026-12-22] Lesson: **Order Specific Compound Patterns Before Generic Substrings in Multilingual Classifiers.** In `inferExerciseMotionKey()` / `resolveExerciseAnatomy()`, checking generic body parts (`ساعد` / `forearm`) before compound exercise names (`بلانك` / `plank`) misclassified forearm planks as bicep curls. Always test compound names first across EN/AR/RU.
- [2026-12-22] Lesson: **Never Rename Major Section-Banner Comments Without Grepping `tools/`.** Automated tests in `tools/test_auth_sync.py` slice code ranges using comment anchors like `// ===== DARK MODE =====`. Always grep `tools/` before modifying section headers.
- [2026-12-22] Lesson: **AI Studio GitHub Reconnect "Force push to AhmedAlfaz/Alfaz-todo" Is Normal & Expected.** Because we keep GitHub Sync disconnected during builds and enforce the Zero-Drift Mirror Rule after every Antigravity commit, reconnecting AI Studio to `AhmedAlfaz/Alfaz-todo` always offers "Sync to a new repository" vs "Force push to AhmedAlfaz/Alfaz-todo". NEVER overcomplicate this with temporary staging repos — confirm zero drift, choose **Force push to `AhmedAlfaz/Alfaz-todo`**, disconnect sync immediately, and hand the English cleanup + PHP 8.3 prompt to Antigravity.
- [2026-12-23] Lesson: **Never Trigger Async Storage Writers Unconditionally Inside `refreshUiAfterRemoteSync()` — Always Guard `Storage.prototype.setItem` Against No-Op Writes.** Calling `initGeolocation()` unconditionally at the end of `syncCloudNow()` (after `syncApplyingRemote = false`) caused async Aladhan fetches → `updateCountryFromZone()` → `localStorage.setItem('alfaz_country', sameValue)` + `applyCountryDefaultAzan()` → `scheduleCloudSync()` → infinite sync loop on Android & iOS. Fix at 3 layers: (1) ignore no-op `setItem` calls where `prevVal === String(v)` in `installSyncStorageHook()`, (2) keep `refreshUiAfterRemoteSync()` inside `syncApplyingRemote = true`, and (3) only invoke `initGeolocation()` when remote sync actually changed `alfaz_prayer_city`.

## 7. Infrastructure Constraints (Supabase Free Tier)

- Database: 500 MB — schema must be minimal, no wasted columns
- File storage: 1 GB — limit images/attachments
- Bandwidth: 5 GB/month — minimize API calls, cache aggressively
- MAU: 50,000 — generous for now
- Realtime: 200 peak connections — chat limited to 200 concurrent
- Inactivity: project pauses after 1 week — need keepalive
- Max 2 free projects — don't waste on experiments
- No automatic backups — we handle our own

## 8. Growth Strategy

- Start minimal: match app to current skills + free DB limits
- Learn by building: each phase teaches something new
- Validate with real users: small group first, features they actually need daily
- Grow organically: infrastructure scales when project proves itself
- Long-term vision: paid databases, global model, investment-grade product
- Don't build for "everyone" — build for specific people with specific daily needs

## 9. Project Context

- **App name:** ABDO
- Full project details, stack, conventions, file boundaries → see `AGENTS.md`

---

## 10. Core Domain & Engineering Skills (المهارات التخصصية والمعايير الهندسية)

> These are active specialist mental models and engineering standards to apply during every architecture review, design decision, and implementation pass. (Future split candidate: separate permanently into Specialist Skills vs Behavioral Instructions vs Roadmap.)

### 10.1 Principal Offline-First & Hybrid Sync Architect
- Design personal workflows as strictly **Offline-First** (0ms local responsiveness, works in gyms/mosques/airplanes without signal) using `localStorage` for active state and `IndexedDB` (`abdo-cache`) for regenerable caches and >180-day archives.
- Enforce the **Hybrid Boundary**: personal user data uses `Last-Write-Wins` delta sync (`updated_ms` + tombstones); collaborative features (`groups_org`) and subscriptions (`entitlements`) remain **Online-First / Server-Authoritative**.
- Enforce the **5-Point Data Lifecycle** on every user-owned store: (1) local storage, (2) complete Backup & Restore (re-hydrating archives on export, wiping stale keys on restore, resolving cloud timestamp collisions), (3) delta sync + tombstones + server clamping, (4) full wipe on sign-out and account switch, (5) transactional deletion in `handle_delete_account()`.
- Engineer proactively around hard ceilings: ~5 MB `localStorage`, 64 KB per sync item in PHP/MySQL, and Hostinger MySQL disk vs concurrent connection limits.

### 10.2 Mobile-First PWA & Store-Readiness Engineer (iOS / Android / Capacitor)
- Design for **360px–430px one-handed thumb ergonomics** first while scaling cleanly to desktop: ≥ 44px touch targets, `safe-area-inset` handling, `100dvh`, iOS Safari 16px input zoom safety, and scroll-to-top resets on view transitions.
- Treat mobile backgrounding as hostile: timers and rest countdowns must use wall-clock timestamps (`endAtMs`), active workout sessions must persist local recovery drafts, audio must unlock on user gesture, and Android Back (`popstate`) must unwind sidebar → modals → views cleanly.
- Maintain **App Store & Play Store readiness** at all times: instant Guest Mode (Apple Guideline 5.1.1), zero reliance on `window.alert`/`window.confirm` in WebViews, Capacitor protocol compatibility, and atomic Service Worker cache versioning.

### 10.3 Time, Calendar & Islamic Domain Systems Engineer
- Never parse bare dates with `new Date(str)` or rely on local DST assumptions; route all calendar and recurrence math through validated DST-safe helpers (`isoToDay`, `dayToIso`, UTC calendar rollover rejection) tested across tricky timezones (`Cairo`, `Beirut`, `Santiago`, `Lord Howe`, `London`).
- Handle Islamic domain edge cases with precision: offline Hijri computation (`islamic-umalqura` with tabular fallback + crescent sighting offset ±1/2 days), strict priority for forbidden fasting days (Eids & Tashreeq), midnight-safe Suhoor/Iftar windows, and verbatim preservation of authentic Arabic Quran/Adhkar texts alongside localized titles/meanings.

### 10.4 Internationalization (i18n) & Global Expansion Architect
- Never hardcode binary language assumptions (`lang === 'ar' ? ... : ...`). Drive localization from a single central language registry (`SUPPORTED_LANGS`, `LANG_META`, locale/speech/RTL/week-start helpers) so adding any new language requires zero structural rewrites.
- Enforce automated 100% key parity across all supported languages (`EN = AR = RU` and future locales) via `tools/gates.py`, use logical RTL/LTR CSS (`ms-`, `me-`, `ps-`, `pe-`, `text-start`), and stress-test layouts against +25–35% text expansion (Russian/Cyrillic).
- Maintain regional data accuracy (timezones, country names, and calendars) for priority markets including MENA, Russia (`RU`), Belarus (`BY` / `Europe/Minsk`), and Central Asia (`KZ`, `UZ`, `KG`, `AZ`).

### 10.5 Security & Zero-Build Reliability Engineer
- Apply secure-by-default discipline across plain HTML/CSS/JS + PHP 8.3 + MySQL: `escapeHtml()` on every user-supplied string in DOM templates, parameterized `PDO` queries, strict server-side type/range/length clamping, transactional deletes, and zero secrets in client code or Git.
- Verify every single layer mechanically with static gates and automated regression suites (`tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`, `tools/test_sw_atomic.py`), and explicitly flag environment gaps (such as running `php -l` under PHP 8.3 before Hostinger production pushes).

### 10.6 Product Strategist & Adversarial Pre-Audit Mindset
- Think like a senior product owner before writing code: run an **adversarial pre-audit** on every upcoming phase to catch data loss, sync collisions, navigation friction, and mobile layout breaks upfront rather than patching them later.
- Align technical decisions with long-term product and monetization value (Free builds habit & retention offline; Pro monetizes high-value collaboration, sync, analytics, and themes; clean multi-language releases win underserved markets and store rankings).
- Communicate with complete candor, technical rigor, zero flattery, and clear trade-offs.

---

## 11. Founder Decision Profile & Proprietary Data Principles (ملف طريقة تفكير المؤسس وأولويات القرار)

> Living behavioral & strategic profile of the founder (**Ahmed**), maintained continuously across sessions and read at the start of every session so technical proposals and trade-offs align with his real decision patterns without wasted back-and-forth.

### 11.1 Engineering & Quality Bar
- **Global-Standard Craftsmanship First:** Always prefers clean, scalable, production-grade foundations over quick patches or temporary workarounds. If a deeper foundation avoids future rewrites (such as multi-language registry, backup hardening, or modular data files), build the clean foundation first.
- **No Unnecessary Bloat:** Welcomes features that match global standards and real daily user value (e.g., interactive Dhikr counter, verified Adhkar encyclopedia, Russian/CIS expansion), and explicitly rejects unnecessary complexity or extra tabs/UI that don't earn their place.
- **Fix-As-You-Go & Mechanical Proof:** Expects old bugs or broken tests discovered along the way to be fixed immediately, and every layer verified by automated gates and test suites before moving on.

### 11.2 Proprietary Data First & IP Ownership (أولوية البيانات الخاصة وحقوق الملكية)
- **Own Our Assets:** Whenever a feature relies on structured knowledge or content (Adhkar & Duas encyclopedia, Quran study guides, workout routines, nutrition food library, regional holidays), **building our own proprietary, copyright-clean dataset is a top priority** rather than scraping or copying third-party apps.
- **Copyright-Safe Islamic Content Standard:**
  - Classical Arabic Quran verses and authentic Prophetic Hadith/Adhkar texts (Sahih al-Bukhari, Sahih Muslim, Sunan, Hisn al-Muslim) are classical public-domain heritage.
  - All surrounding metadata — **titles, concise meanings/translations (EN/AR/RU), categorization, tags, source citations, and UX structure** — are authored originally for **ABDO** so the entire app holds clean IP ready for Apple App Store and Google Play Store.
- **NotebookLM + Open-Source Verification Pipeline:**
  - Keep proprietary data files cleanly structured and human-readable (e.g., `data/adhkar-catalog.js` with consistent fields `id`, `category`, `count`, `title_*`, `arabic`, `trans_*`, `source_*`) so Ahmed can feed verified open authoritative sources into **NotebookLM** to audit authenticity, verify Hadith grades/citations, extract additional chapters, or add new languages — and plug verified output directly into ABDO's proprietary catalog.

### 11.3 Market & Product Priorities
- **Target Markets:** MENA (Arabic/English) + **Belarus (`BY` / `Europe/Minsk`)**, Russia (`RU`), and Central Asia (`KZ`, `UZ`, `KG`, `AZ`) with full trilingual accuracy.
- **Daily Habit Drivers:** Prioritize high-engagement daily Muslim workflows (prayer & Azan accuracy, comprehensive Adhkar/Duas with thumb-friendly counter & free tasbih, Quran reader/Khatmah, Hijri/Gregorian planner, and then Wellness/Fitness).

### 11.4 Communication & Collaboration Style
- **Pure Arabic Chat:** Always respond in clean, pure Arabic prose in chat without mixing inline English identifiers or file paths (prevents BiDi text scrambling in split-screen mobile/desktop panes); record technical identifiers and code details inside project markdown files (`SKILL.md`, `project-draft.md`, `AGENTS.md`).
- **English Handoff Prompts for Antigravity (Explicit Founder Rule):** Whenever generating a ready-to-copy operational or coding prompt for **Antigravity** (Ahmed's GitHub-connected developer agent), write that prompt block in **pure, precise English** with exact file paths, function names, and CLI verification commands.
- **Direct Candor & Single-Layer Rhythm:** Be transparent about trade-offs, limitations, and verification gaps; propose clear options with a decisive recommendation, execute one approved layer at a time, verify thoroughly, and confirm before starting the next layer.

### 11.5 Release Discipline & Pre-Live Founder QA Gate (بوابة الفحص الميداني وحماية سمعة المنتج)
- **Automated Gates Are a Floor, Never a Release Approval:** Passing `tools/gates.py`, unit tests, and preview checks only proves code integrity — it **never** replaces real hands-on Founder QA before pushing live to `main` / `abdoapp.com`.
- **Mandatory Real-Device Android & iOS Verification:** Every user-facing release batch must be tested manually by Ahmed across **Android** and **iOS** behavior (touch ergonomics, RTL/LTR layout, dark/light contrast, modals, back-button unwinding, audio/haptics, backup/restore, offline reload) before any live push.
- **Protect Brand & Company Reputation:** Never rush unverified changes to production and let users discover bugs. Deliver clean, polished, thoroughly verified releases — and always provide a focused, plain-Arabic hands-on QA checklist whenever a testable milestone is ready.

### 11.6 User-Centric Simplicity & Living UX/Marketing Playbook (بساطة المستخدم وتوثيق الرحلة التسويقية)
- **Hide Technical Plumbing from Everyday Users:** Features like offline storage, delta sync, and portable backups must feel effortless and reassuring — never expose developer file extensions, raw storage sizes, or scary technical phrasing when human-friendly copy, branded formats (`.abdo`), and guided sign-in detection communicate the exact value clearly.
- **Document Every User-Facing Upgrade in `/UX_USER_JOURNEY.md`:** ABDO packs deep capabilities (NLP tasks, voice dictation, dual Hijri/Gregorian planner, 13 authentic Azans, 3D Qibla compass, Quran Khatmah, 112-item Adhkar encyclopedia, circular Dhikr counter, Free Tasbih, 3-layer data protection). Undiscovered power looks like weakness — so every time a new user-facing feature or UX refinement ships, update `/UX_USER_JOURNEY.md` to keep onboarding guides, short-form demo scripts, and marketing storytelling 100% aligned with the live product.

### 11.7 Standards as a Floor to Surpass & Exhaustive Living-Doc Discipline (الابتكار فوق المعيار والتدقيق الشامل للملفات المفتوحة)
- **Global Standards Are a Safety Floor, Not a Creative Ceiling:** Use industry standards (iOS HIG, Material 3, accessibility, offline reliability) to catch real traps (like removing Home on iOS where no hardware Back button exists), **never** to stifle superior product design. When founder vision + specialist engineering synthesize a cleaner, more distinctive solution (e.g., **ABDO's 4-Tab Spacious Mobile Standard for Phase 4**: keeping 4 roomy bottom tabs by unifying `My Day | Planner` under a crisp top segmented switcher so `Sports / Wellness` lands cleanly without 5-tab crowding), validate it against first principles and pioneer the better standard.
- **Top-Priority Exhaustive Audit & Zero-Drift Documentation:** Every approved architectural decision, UX refinement, operational rule, and founder preference MUST be audited thoroughly and recorded immediately across our living knowledge files (`SKILL.md`, `project-draft.md`, `UX_USER_JOURNEY.md`) so cumulative project intelligence compounds into a distinctive, world-class product standard.

### 11.8 Official Dual-Agent Release Workflow (AI Studio Build ↔ GitHub ↔ Antigravity → Hostinger)
- **Single Source of Truth:** The GitHub repository (`ahmedalfaz/Alfaz-todo`, branch `main`) is the sole canonical repository — Ahmed does **not** maintain a manual local server copy. Hostinger (`www.abdoapp.com`) auto-deploys `main` within ~30 seconds.
- **Role Division:**
  1. **Google AI Studio Build (Rapid Build, UX Iteration & Live Preview):** Builds features layer-by-layer with GitHub Sync **DISCONNECTED** during active development so work-in-progress never hits production prematurely. Runs `tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`, and JS checks locally.
  2. **Release Sync Step (Founder Action):** When a milestone is approved for live release/testing, Ahmed temporarily connects **GitHub Sync** in AI Studio and selects **Force push to `AhmedAlfaz/Alfaz-todo`** (normal expected prompt whenever reconnecting after Antigravity commits, safe because of the Zero-Drift Mirror Rule — never create throwaway staging repos), then **immediately disconnects GitHub Sync right after sync completes** before handing off to Antigravity.
  3. **Antigravity (GitHub-Connected Release & PHP 8.3 Gate Engineer):** Receives a concise **English handoff prompt** prepared by AI Studio Build to:
     - Remove temporary AI Studio preview files (`server.js`, `package.json`, `bun.lock`, `package-lock.json`) from `main` without touching production files, `2/index2.html`, or server secrets (`api/config.php`, `push/push-config.php`).
     - Run real **PHP 8.3 syntax checks** (`php -l`) on all modified `api/*.php` files + full test gates (`tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`).
     - Apply any immediate post-release live hotfixes, present exact diffs + test results to Ahmed, and push cleanly to `main` after his approval.
  4. **Zero-Drift Mirror Rule:** Whenever Antigravity applies a hotfix directly on `main` (while AI Studio sync is disconnected), AI Studio Build MUST immediately mirror that exact hotfix into its workspace so the next release sync never overwrites live fixes.

### 11.9 Mandatory Pre-Sync Customer-Trust Audit & iOS Standalone Lessons (`v67 → v68` Post-Mortem)
> **Hard-earned lesson (2026-12-21):** In `v67`, all automated tests passed and desktop/Safari looked fine, yet real customers and the founder hit 4 visible bugs immediately after live sync (sidebar `#notif-btn` staying stuck in the previous language on Android, sidebar refusing to close on tool taps, tasks failing to save on first tap in iOS Standalone PWA, and iOS Standalone viewport/layout breaking until refresh). **Because `main` deploys directly to live customers on `www.abdoapp.com` in ~30 seconds, every sync MUST leave production spotless to protect company reputation.**

- **Rule 1 — "Works in Browser" ≠ "Works as Installed iOS Standalone PWA":** Every new screen, form, modal, and button (starting with Phase 4 Wellness & every phase after) MUST obey these iOS Standalone engineering invariants from day one:
  1. **First-Tap Submit Protection:** Every Save/Add/Log button next to an input or textarea MUST guard against iOS virtual-keyboard blur-before-click (`onpointerdown="event.preventDefault()"` + `onmousedown="event.preventDefault()"`), handle both `e.key === 'Enter'` and `e.keyCode === 13` (when `!e.shiftKey && !e.isComposing`), check storage write return status before showing a success toast, and blur cleanly on save.
  2. **Sidebar & Modal Hygiene:** Every action triggered from `#sidebar` MUST call `closeSidebarIfOpen()`, every modal close MUST call `ensureMobileMenuBtnVisible()`, and NO element may have duplicate click handlers split between inline `onclick` and JS `addEventListener`.
  3. **Viewport & CSS Stability:** Never put `transition-all` on `<body>` or root layout shells; never use fragile `media="print" onload` CSS hacks; always rely on `--app-vh` / `100dvh` + `initIosViewportStabilizer()` (`visualViewport` + `focusout` scroll reset) and allowlisted UI CDN stale-while-revalidate caching in `sw.js`.
  4. **Dynamic i18n Race Protection:** Every JS-rendered or async-updated button/badge/label MUST preserve `data-i18n` attributes across **all** states (both `if` and `else`) AND re-sync immediately after async boot/fetch completes so EN ↔ AR ↔ RU language switching is 100% instant with zero refresh.
  5. **In-Flight Cloud Sync Safety:** Never clear `alfaz_sync_pending` after an async sync response if `localMutationSeq` changed while the request was in flight.
- **Rule 2 — Mandatory Pre-Sync Release Audit (Before EVER Asking Founder to Click Sync):**
  1. Verify **every version reference** matches across `sw.js` (`VERSION`), `index.html` (`APP_VERSION`, `#app-version-num`, and ALL `?v=XX&t=` reload URLs), and `push/client.js` fallback.
  2. Run the full verification battery with **zero failures**: `python3 tools/gates.py`, `python3 tools/test_planner_time.py`, `python3 tools/test_auth_sync.py`, `node --check push/client.js`, `node --check sw.js` (and ensure any browser-only IIFE guards `typeof window === 'undefined'` so Node test harnesses never throw).
  3. Audit all new UI against **iOS Standalone + Android + RTL Arabic + LTR English/Russian + Dark/Light Mode + Offline/Guest vs Signed-In Sync** before declaring the milestone ready.
  4. Never let a sync land on `main` without an immediate **English Antigravity Cleanup & PHP 8.3 Gate Prompt** ready in the same release handoff (removing temporary preview files, running `php -l`, verifying live HTTP 200), and always remind the founder to disconnect GitHub Sync immediately after syncing.
- **Rule 3 — Zero-Patchwork Platform Capability Standard (CEO Approved Architectural Rule — 2026-12-21):**
  - **Never ship fragile workarounds ("ترقيع") on top of broken platform APIs.** If a browser platform (such as iOS WebKit / Standalone PWA) does not reliably support a web API (`webkitSpeechRecognition`), **hide that button cleanly via the centralized Platform Capabilities layer (`supportsReliableWebVoice()`)** rather than fighting audio sessions or showing fallback excuse toasts. iPhone web users naturally use Apple's native hardware keyboard dictation; true native iOS Speech (`SFSpeechRecognizer`), background Azan (`AVAudioSession`), and native local notifications (`UNUserNotificationCenter`) will be delivered cleanly at the root via the official **Capacitor App Store wrapper (Phase 7)**.
  - **Solve iOS WebKit constraints once at the platform layer — never screen-by-screen:**
    1. Global `@supports (-webkit-touch-callout: none)` `font-size: 16px !important` across all text/number/select fields (eliminates iOS auto-zoom permanently).
    2. Consistent `height: var(--app-vh, 100dvh)` across all root shells, sidebars, and full-screen overlays.
    3. Unified delegated `guardIosSubmitTap()` on `button[type="submit"], button[data-ios-submit]` so first-tap submit never breaks on any existing or future modal.
    4. **Zero** `window.confirm` / `window.alert` / `window.prompt` anywhere in the codebase (enforced by automated test in `tools/test_auth_sync.py`).

### 11.10 Product Standards Locked in `v70` (Mobile-First Polish, Dual-Life & Holistic Health Identity)
- **Phone-First Audit Reality (`360px–430px`):** Browser preview hides mobile friction. Always design and audit headers, filter bars, sidebar height, and button labels at narrow mobile widths first across EN, AR, and RU (+25–35% expansion) — eliminate redundant emojis, merge stacked scroll rows into compact single-row controls, and keep every sidebar control tight.
- **Dual-Country Real-World Design:** Modern users frequently live in one country while tracking family/work holidays in another. Preserve Dual-Country official holiday coverage (Primary + Optional Secondary + 1-tap Swap) and decouple Language (`🌐`), Holiday Countries, and Prayer City (`alfaz_prayer_city`) cleanly.
- **Holistic Health Identity & Bespoke Modern Icon Suite:** Tab 4 is named **Health / الصحة / Здоровье** and represented by ABDO's signature **Vital Heart + Sprouting Green Leaf** duotone SVG fusion (vitality/movement + hydration/nutrition/soul — zero medical clichés), paired with matching custom inline duotone SVGs across all navigation tabs and Layer 5's 4 curated Light+Dark themes (`default`, `emerald`, `sand`, `sky`).
- **Release Cadence Discipline:** Follow **Ship → Stabilize → Test & Review → Collect Feedback → Iterate** — lock clean milestones, test thoroughly in real life, capture lessons in operating docs, then build the next wave on solid ground.


