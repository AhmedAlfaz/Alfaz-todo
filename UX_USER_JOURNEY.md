# ABDO (`www.abdoapp.com`) — Complete A-to-Z UX/UI User Journey & Content Playbook
> **Living Product, UX/UI & Marketing Reference**  
> **Purpose:** Document the complete end-to-end user experience of **ABDO** from the very first tap on `www.abdoapp.com` through every daily workflow, hidden superpower, and device-transfer scenario — designed specifically to power **onboarding walkthroughs, TikTok/Reels/YouTube explainer videos, store listings, and user education**.  
> **Last Synced With:** `v67` (Full Trilingual `EN / AR / RU` Release: Complete Russian UI, NLP Date Parsing, Emails & Push Notifications + Smart Cross-Platform Install UX + Branded `.abdo` Backup/New-Phone Migration Flow).

---

## 0. Core Product Promise (The One-Sentence Story)
**ABDO** is an **offline-first, multilingual daily companion** that unifies **smart task management, Hijri & Gregorian life planning, accurate Prayer & Azan reminders, 3D Qibla compass, Holy Quran Khatmah reading, a 112-item verified Adhkar & Duas encyclopedia, and an interactive Tasbih counter** — working instantly with zero forced sign-up, zero clutter, and optional cloud sync across all devices.

---

## Stage 1 — First Arrival at `www.abdoapp.com` (0 to 30 Seconds)

### 1.1 Zero-Friction Instant Launch (Guest Mode First)
- **What the user sees immediately:** The app opens straight into **My Day (يومي)** — **no forced login wall, no account form blocking entry, no ads**.
- **Automatic smart defaults on first load:**
  - Supports full trilingual instant switching (**English LTR**, **Arabic RTL**, and **Russian LTR** `🇷🇺 Русский`) with complete `EN = AR = RU` parity across all UI labels, 112 Adhkar/Duas, Tasbih, prayer/Hijri names, emails, push notifications, and natural-language date entry.
  - Automatically loads local time, live Hijri + Gregorian date display, and offline-first storage so every tap is saved immediately on the device with zero internet required.
  - Automatically detects country/timezone (covering 25 countries across MENA, Belarus, Russia & CIS) to configure accurate prayer methods, local holidays, and default Azan voice.

### 1.2 Zero-Clutter First Launch & Smart New-Phone Restoration (Sign-In Flow)
- **Why My Day stays 100% clean on arrival:** A first-time visitor never sees an intimidating "moving from an old phone" banner cluttering their initial workspace — they land directly on a calm, ready-to-use **My Day**.
- **Smart Sign-In & Returning-Account Detector (`#auth-modal` + `adoptAuthSession`):**
  - **Path 1 — Returning User With an Account (Effortless Cloud Restore):** The user taps **Sign In** and enters their Email/Password, Google, or Apple account. ABDO automatically detects whether this is a **brand-new signup** (`verify_email` / OAuth `is_new_user: true`) vs a **returning account signing in on a fresh device**:
    - *Brand-new signup:* Goes straight into the app cleanly with zero backup prompts.
    - *Returning account on a fresh device:* Automatically syncs from ABDO's cloud database. If cloud data exists, it restores instantly with a warm *"Welcome back! Your cloud data has been restored"* confirmation. If the cloud account happens to be empty, ABDO surfaces a single calm, dismissible one-time prompt (`#returning-backup-card`) offering to restore an `.abdo` backup file and automatically upload it to their cloud account!
  - **Path 2 — Guest User With a Backup File (No Account Needed):** Directly inside the **Sign In** dialog (login mode only), a quiet bottom link (*"Have a backup file without an account? Restore from file"*) opens the device file picker immediately to restore any `.abdo` or legacy `.json` backup with full preview confirmation.

### 1.3 Smart Cross-Platform App Installation (`#top-install-pill` + `#install-guide-modal`)
- **Visible ONLY in Browser Mode (Zero Clutter Once Installed):** A compact emerald **Install (تثبيت)** chip appears right in the top bar (plus inside the Settings Drawer) whenever the user opens ABDO in a browser, and **vanishes automatically forever** once opened from the installed Home Screen icon (`standalone` mode).
- **Platform-Smart Guided Experience:**
  - **Android Chrome / Desktop Chrome & Edge:** Tapping **Install** triggers the official native **1-click OS install dialog**. Desktop auto-launches the standalone window immediately; on Android, as soon as installation completes (`appinstalled`), ABDO displays a celebratory confirmation modal with the ABDO app icon guiding the user to close the browser tab and launch ABDO directly from their Home Screen!
  - **iPhone / iPad (Safari):** Tapping **Install** opens an illustrated **3-step visual guide** (*1. Tap Share → 2. Tap Add to Home Screen → 3. Tap Add & open ABDO from Home Screen*) instead of a vanishing toast.
  - **Shared Links Inside Social Apps (WhatsApp / Facebook / Instagram):** Automatically detects in-app mini browsers that block installation and shows a crisp 2-step guide (*Tap corner menu → Open in Chrome / Safari → Tap Install in 1 click*).
- **Why users love this (Great Video Hook):** Full app experience, instant launch, offline reliability, works even on airplanes or in mosques — **without taking hundreds of megabytes of storage**.

---

## Stage 2 — Workspace Layout & Ergonomic Navigation (Mobile vs Desktop)

### 2.1 Viewport-Smart Zero-Duplication Navigation
- **On Smartphones (`< 768px`) — Built for One-Handed Thumb Reach (ABDO 4-Tab Spacious Standard):**
  - **Fixed Bottom Navigation Bar (`#bottom-nav`):** Keeps **4 spacious, uncrowded thumb tabs** at all times:
    1. **My Day (يومي)** — Daily tasks & focus
    2. **Planner (المخطط)** — Hijri/Gregorian calendar, plans & occasions *(Note: In Phase 4 when Sports/Wellness launches, My Day & Planner unify cleanly under Tab 1 via a top segmented switcher `My Day | Planner` so the mobile bar preserves 4 roomy tabs: `My Day · Prayers · Library · Sports` without 5-tab crowding or losing instant Home access on iOS/Android!)*
    3. **Prayer Reminders (الصلاة)** — Live prayer countdown, Azan & 3D Qibla
    4. **Library (المكتبة)** — Quran Khatmah, 112 Adhkar/Duas & Free Tasbih
  - **Slide-Out Drawer (`#sidebar` via Floating Menu Button):** Contains **zero duplicate navigation links** on mobile. Opens directly into a clean **Account, Appearance, Settings & Tools** hub:
    - Live digital clock + ABDO brand mark
    - Account & Cloud Sync status card (Guest Mode CTA or Signed-In Profile + Sync status)
    - Language selector & 1-tap Light / Dark Mode toggle
    - Calm, icon-organized **Settings & Tools** list: Audio Tones Studio, Notifications, Backup & Restore, Share ABDO, Refresh / Update App, and App Version.
  - **Native Android Back Button Support (`popstate`):** Pressing Back smoothly unwinds open drawers → open modals → previous screens instead of abruptly exiting the app.
- **On Desktop / Tablets (`>= 768px`):**
  - Persistent side navigation rail combines Brand, Account, Language/Theme, the 4 Primary Views, and Settings & Tools cleanly on one side, while the mobile bottom bar stays hidden.

### 2.2 Tri-Lingual RTL/LTR & Dual Theme Polish
- Switching between **Arabic (RTL)**, **English (LTR)**, and **Russian (LTR)** flips the entire layout direction, logical spacing, icons, calendar formatting, Hijri/prayer names, and speech engines instantaneously.
- **Dark Mode** applies balanced contrast across every view, modal, card, and input for comfortable night reading (especially Fajr, Maghrib, and bedtime Adhkar).

---

## Stage 3 — Screen 1: My Day — Smart Task & Habit Engine (`#tasks-view`)

### 3.1 Smart Lists & Instant Focus
- **Top Bar:** Dynamic view title + emoji, Search toggle (`#task-search-btn`), quick Account/Sync status pill (`#top-auth-pill`), and live Gregorian/Hijri date.
- **Smart Filter Tabs:**
  - **My Day (يومي):** Today's focus list
  - **Upcoming (القادمة):** Future scheduled tasks
  - **Overdue (المتأخرة):** Missed tasks needing attention
  - **High Priority (أولوية عالية):** Urgent items
  - **All Tasks (الكل):** Full workspace view
- **Instant Live Search:** Collapsible zero-height search bar searches across **task titles, subtasks/steps, categories, and notes** in real time.

### 3.2 Collapsible Smart Composer (Hidden Power Features!)
- **Clean by default:** A single tap expands the composer so the screen stays calm while reviewing tasks.
- **Natural Language Date & Time Parsing (NLP):** Typing phrases like *"tomorrow 5pm"*, *"غداً الساعة 5 مساءً"*, or *"завтра в 18:30"* / *"через 20 мин"* automatically detects and applies the date and reminder time live!
- **One-Tap Quick Chips:** Instant **Today / Tomorrow** buttons + Priority flags + Task Categories (Work, Personal, Worship/Adhkar, Study, etc.) + Recurrence (Daily, Weekly, Monthly, Yearly).
- **Voice Dictation (الإملاء الصوتي):** Built-in continuous microphone dictation in Arabic, English, and Russian (`ru-RU`) — speak tasks hands-free while walking or driving.
- **Inline Subtasks (الخطوات الفرعية):** Break any big goal into checkable steps; on **recurring tasks**, completing a cycle automatically resets all subtasks fresh for the next cycle!

### 3.3 Smart Alarms & Reminders
- Full-screen **Task Reminder Alert Modal** with custom vibration patterns, Screen Wake Lock support, **Complete Task**, **Snooze 15 min**, or **Dismiss**.
- Tasks linked to Adhkar open directly inside the **Interactive Dhikr Reader & Counter** (`Read & Complete`), automatically checking off the task when the user finishes counting!

---

## Stage 4 — Screen 2: Planner — Dual Hijri & Gregorian Life Planner (`#calendar-view`)

### 4.1 Calendar & Long-Term Plans
- Seamless **Gregorian + Hijri** dual calendar view with offline Umm al-Qura calculation and customizable Hijri crescent offset.
- Add personal multi-day or recurring plans (family visits, bills, trips, fasting goals, study milestones) with optional notes and repetition rules.
- **"Up Next" Preview:** Highlights upcoming plans and occasions so nothing sneaks up on the user.

### 4.2 Islamic Occasions & 25-Country Official Holidays
- Built-in verified Islamic calendar events (Ramadan, Laylatul Qadr nights, Eid al-Fitr, Day of Arafah, Eid al-Adha, Ashura, Islamic New Year, White Days) + national/official holidays across **25 supported countries** (Egypt, Saudi Arabia, UAE, Kuwait, Qatar, Jordan, Morocco, Belarus, Russia, Kazakhstan, Uzbekistan, etc.).
- **One-Tap Action:** Tap **"Add to My Day"** on any occasion to turn it into an actionable task instantly.

---

## Stage 5 — Screen 3: Prayer Reminders, Azan Studio & 3D Qibla (`#prayers-view`)

### 5.1 Live Prayer Countdown & Accuracy
- Displays all 5 daily prayers + Sunrise with a **live countdown to the next prayer**, current city/country detection (GPS or manual country selector), and timezone-safe conversion.
- **15-Minute Catch-Up Logic + Lock-Screen Alerts:** Ensures prayers aren't silently missed even if the phone browser throttles background timers.
- **Full-Screen Azan Alert Modal:** Shows prayer name, takbir reminder, **"Listen to Azan"**, **"Stop Azan"**, and **"I Have Prayed"** check-off.

### 5.2 13 Authentic Local MP3 Azans (Works 100% Offline!)
- Bundled locally inside the app (zero broken external links): Makkah, Madinah, Al-Aqsa, Egypt (classic reciters), Turkey, and more.
- **Smart Country Default:** Automatically selects the most familiar Azan style for the user's region while allowing manual override anytime.

### 5.3 Interactive 3D Qibla Compass
- Uses W3C 3D tilt-compensated orientation math (works accurately even when holding the phone upright or tilted — no gimbal lock!) plus World Magnetic Model (WMM) declination correction.
- Smooth low-pass damping prevents needle jitter; explicit iOS Safari compass permission button ensures smooth operation on iPhone.

---

## Stage 6 — Screen 4: Library — Quran, 112-Item Adhkar Encyclopedia & Tasbih (`#library-view`)

### 6.1 Holy Quran Reader & Khatmah Tracker
- Full Quran navigation by Surah with audio playback, **bookmark / pause marker**, and **Full Khatmah Planner**.
- Supports multiple authentic narrations (**Riwayah**): **Hafs 'an 'Asim**, **Warsh 'an Nafi'**, and **Qalun 'an Nafi'** with customizable daily pace.

### 6.2 Proprietary 112-Item Verified Adhkar & Duas Encyclopedia
- **100% copyright-clean, verified ABDO catalog** spanning **6 organized categories**:
  1. **Morning Adhkar (أذكار الصباح)** — 18 items
  2. **Evening Adhkar (أذكار المساء)** — 18 items
  3. **After Prayer (أذكار بعد الصلاة)** — 10 items
  4. **Before Sleep (أذكار النوم)** — 12 items
  5. **Comprehensive Duas (أدعية جامعة)** — 44 items (travel, leaving home, Istikharah, anxiety relief, sustenance, parents, healing, forgiveness, Quranic & Prophetic supplications)
  6. **Selected Quran Verses (آيات مختارة)** — 10 items
- **Instant Live Search & Result Counter:** Search by Arabic text, title, topic, or translation across all 112 items.
- **Verified Authentic Source Badges:** Every item displays its verified source (Sahih al-Bukhari, Sahih Muslim, Sunan, Quran) cleanly.
- **Custom User Adhkar:** Users can add their own personal Duas/Adhkar, synced and backed up alongside their workspace.

### 6.3 Interactive Thumb-Friendly Circular Dhikr Counter (`#dhikr-reader-modal`)
- Tapping any item opens a focused reading & counting sheet:
  - Crisp Arabic script + optional meaning/translation + verified source + audio listen button.
  - **Large Circular Progress Tap Ring:** Tap anywhere on the ring to count down smoothly with gentle haptic vibration on every tap and a celebratory triple pulse upon completion!
  - **Reset Button** + **Sequential Next / Previous Navigation** (`1 / 18`) so users can glide through the entire Morning or Evening Adhkar set effortlessly without closing the reader!
  - **Auto-Completes Linked Tasks:** If opened from a My Day Adhkar task, finishing the count automatically marks the daily task done.

### 6.4 Standalone Free Tasbih (`#tasbih-modal`)
- Accessible in 1 tap from the Library header (with a live badge displaying today's total count).
- **8 Built-in Authentic Presets** (SubhanAllah, Alhamdulillah, Allahu Akbar, La ilaha illallah, Astaghfirullah, Salawat, Hawqalah, etc.).
- **Flexible Targets:** Switch instantly between **33, 100, 1000, or Open (∞)**.
- **Large 160px Ergonomic Tap Pad** with haptic feedback, **Today Counter** (auto-rolls over cleanly at midnight), and **All-Time Lifetime Counter** — fully persisted locally, included in `.abdo` backups, and synced to the user's cloud account!

---

## Stage 7 — Settings, Audio Tones Studio & 3-Layer Data Protection

### 7.1 Audio Tones Studio (`#audio-studio-modal`)
- Separate sound customization for:
  1. **Adhkar & Habit Reminders:** Spoken Arabic Voice, Serene Spiritual Chime (Oriental Hijaz/Bayati/Rast microtonal chimes), or Silent/Banner Only.
  2. **Work & Personal Tasks:** Modern Productivity Chime, Spoken Reminder Voice, or Silent.
  3. **Quick Shortcut to Prayer Azan Studio (13 MP3s).**
- Instant **Test (تجربة)** preview button beside each dropdown — engineered to stay crisp and overflow-free on every Android and iPhone screen size.

### 7.2 3-Layer Data Protection (Zero Data Loss, Zero Confusion)
1. **Layer 1 — Automatic Offline Device Save:** Every single tap saves instantly inside the device's local storage. Works 100% without internet.
2. **Layer 2 — Automatic Cloud Sync (Free Account):** Optional sign-in via Email (with verification), Google, or Apple syncs delta changes automatically to ABDO's cloud database. Switching phones = just sign in and everything appears. Full account controls including **Sync Now**, **Sign Out** (clean local workspace wipe), and permanent **Delete Account**.
3. **Layer 3 — Branded `.abdo` Safety Backup & Mobile Share (`#backup-modal`):**
   - Plain-language reassurance banner confirming automatic offline saving + clear Cloud Sync status.
   - **Save Safety Backup:** Creates a clean branded file (`abdo-backup-YYYY-MM-DD.abdo`). On **smartphones**, triggers the native **System Share Sheet** so users save directly to Files, Google Drive, WhatsApp, or Telegram in one tap. On **desktop**, downloads immediately.
   - **Restore From an Old Device:** Accepts both `.abdo` and legacy `.json` backups, previews exact counts inside the modal before replacing anything, wipes stale leftovers cleanly, and **automatically syncs the restored data up to the user's cloud account** if signed in!

---

## Stage 8 — Marketing & Explainer Video Playbook (Ready for Production)

> **Why this section exists:** ABDO has deep capabilities that casual users might miss in their first 2 minutes. Use these structured storylines to build short-form videos, website demos, and onboarding clips.

### 8.1 Recommended 60-Second Hero Demo Video ("Meet ABDO")
- **0–5s (Hook):** *"Why use 5 separate apps for your tasks, calendar, prayers, Quran, and Adhkar — when one offline app does it all?"*
- **5–15s (Zero Friction):** Open `www.abdoapp.com` → straight into **My Day** with no sign-up wall. Show adding a task by **voice dictation** or typing *"tomorrow 5pm"* and watching the reminder auto-fill.
- **15–28s (Planner & Prayers):** Swipe bottom tab to **Planner** (show Hijri + Gregorian + Ramadan/holidays) → swipe to **Prayers** (show live countdown, 13 Azans, and tilt phone to demonstrate the **3D Qibla Compass**).
- **28–45s (Library & Tasbih WOW Moment):** Swipe to **Library** → show **112 verified Adhkar**, tap one to show the **circular thumb counter with glowing progress ring + Next/Prev glide**, then tap **Free Tasbih** (33/100/1000).
- **45–55s (Offline + Peace of Mind):** Toggle Airplane Mode on → show everything still works instantly → show **Sign In & Cloud Sync** / **`.abdo` 1-tap safety backup**.
- **55–60s (CTA):** *"Try it free right now at `www.abdoapp.com` — add it to your home screen in 5 seconds."*

### 8.2 High-Impact Short-Form Video Series ("Hidden Superpowers of ABDO" — 15–30s Reels / TikToks / Shorts)
1. **Episode 1 — "Talk to Your To-Do List":** Show Arabic/English voice dictation + smart natural-language time auto-detection + auto-resetting recurring subtasks.
2. **Episode 2 — "Morning Adhkar Without Losing Count":** Show the 112-item verified Adhkar library + thumb-friendly circular progress counter + Next/Prev glide + automatic task completion.
3. **Episode 3 — "A Real 3D Qibla Compass Inside Your Browser":** Tilt the phone upright vs flat to show smooth 3D tilt-compensated Qibla pointing + 13 authentic Makkah/Madinah/Egypt Azans offline.
4. **Episode 4 — "Never Lose Your Khatmah or Tasbih Count":** Show Quran Riwayah selector (Hafs/Warsh/Qalun) + Free Tasbih daily & lifetime counter.
5. **Episode 5 — "Switch Phones in 10 Seconds (Smart Sign-In Restore)":** Open ABDO on a brand-new phone → tap Sign In → watch all tasks, plans, Quran bookmarks & Tasbih counts appear automatically from the cloud (or tap *"Restore from file"* right inside Sign In for offline `.abdo` backups).
6. **Episode 6 — "Works 100% on Airplane Mode":** Turn off Wi-Fi and mobile data, open ABDO from the Home Screen, check tasks, count Adhkar, play local Azan, and read saved plans with zero lag.
7. **Episode 7 — "Custom Oriental & Spiritual Reminder Tones":** Open Audio Tones Studio, preview Hijaz/Bayati/Rast spiritual chimes vs spoken Arabic reminders vs work chimes.

### 8.3 Future Living Updates (Keep This Playbook Growing)
Whenever a new phase ships, append a short stage update here:
- **Upcoming — Layer 3:** Full **Russian (`RU`)** UI & Belarus/CIS localized onboarding walkthrough & Russian video scripts.
- **Upcoming — Phase 4:** **Wellness & Sports (`#wellness-view`)** — launches on ABDO's approved **4-Tab Spacious Mobile Standard** (`My Day | Planner` unified under Tab 1 + `Prayers` + `Library` + `Sports / Wellness`): Workout Logger, Rest Timer, Nutrition/Meals, Fasting Companion & Health Insights.
