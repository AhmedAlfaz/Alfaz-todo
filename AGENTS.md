# AGENTS.md

## Project

Static single-page trilingual (`EN / AR / RU`) offline-first PWA: **ABDO** (`www.abdoapp.com`) — daily tasks, dual-country Hijri & Gregorian planner, prayer reminders with 39-city manual picker & 13 local Azans, 3D Qibla compass, Holy Quran Khatmah reader, 112-item verified Adhkar/Duas encyclopedia + Free Tasbih, and Health/Workouts/Nutrition hub with 4 curated Light+Dark themes. No build system, no bundler, no package manager. Plain HTML/CSS/JS served directly.

## Structure

- `index.html` — main app (HTML, CSS design tokens, bespoke duotone SVG nav icons, inline JS)
- `manifest.json` — PWA manifest (app name, icons, display mode)
- `sw.js` — atomic service worker (versioned caching, Network-First `data/*.js`, offline, notifications)
- `data/` — proprietary trilingual catalogs: `adhkar-catalog.js` (112 verified Adhkar/Duas) & `wellness-catalog.js` (12 workout programs, 16 anatomy regions, 48 exercises, 64 WHO-referenced foods, 10 badges)
- `brand/` — ABDO father-tribute icons (`abdo-icon-192-wb.png`, `abdo-icon-512-wb.png`, `abdo-icon-512-maskable-wb.png`, `abdo-icon-day-192.png`, `abdo-icon-night-192.png`, `abdo-father-memorial.jpg`)
- `audio/` — 13 bundled local MP3 Azan recordings (works 100% offline)
- `push/` — OneSignal web push & non-canonical origin client (`push/client.js`, `site-config.json`)
- `abdo-api.php` & `api/` — Hostinger PHP 8.3 + MySQL auth, SMTP email verification, OAuth (Google/Apple), and delta cloud sync (no Supabase)
- `tools/` — automated QA gates (`gates.py`, `test_planner_time.py`, `test_auth_sync.py`)
- `ACTIVE_BOARD.md`, `SKILL.md`, `project-draft.md`, `UX_USER_JOURNEY.md` — living operational & product docs (read at session start)
- `2/index2.html` — alternate/backup version (**NEVER touch**)

## Tech Stack

- **Tailwind CSS** via CDN (`cdn.tailwindcss.com`) + centralized Layer 5 semantic CSS variables (`--abdo-*`) for 4 curated Light+Dark themes (`data-theme`: `default`, `emerald`, `sand`, `sky`)
- **Bespoke inline duotone SVGs** for primary navigation & anatomical muscle maps + **Font Awesome 6.4** via CDN for utility icons
- **Aladhan API** (`api.aladhan.com`) for prayer times (cached with source timezone + 39-city manual picker `alfaz_prayer_city`)
- **localStorage + Hostinger MySQL Cloud Sync (since v55):** Instant offline-first Guest Mode (`localStorage` + IndexedDB `abdo-cache`) with optional real-email / Google / Apple account sign-in and delta sync via `abdo-api.php` on `abdoapp.com` (never use Supabase)
- No framework, no npm, no build step

## Conventions

- i18n keys use `data-i18n`, `data-i18n-placeholder`, and `data-i18n-aria-label` attributes; translations are in the `i18n` JS object (`en` / `ar` / `ru` with automated `EN = AR = RU` key & placeholder parity in `tools/gates.py`)
- RTL support: `dir` attribute toggled on `<html>` based on language
- Dark mode & Themes: Tailwind `darkMode: 'class'` + `html[data-theme="default|emerald|sand|sky"]` synced via `alfatore_darkmode` & `alfatore_theme`
- All JS is inline in `<script>` tags (with `bootApp()` triggered at the bottom to prevent TDZ errors); verify exact declared identifiers before writing any inline `onclick`/`onchange` handler
- CSS is inline in `<style>` in `<head>`

## Editing

- Open `index.html` directly in a browser to preview — no dev server needed
- CDN dependencies mean changes require internet to render Tailwind/FontAwesome correctly
- Prayer times use calculation method 5 (Umm al-Qura) — don't change without reason
- Azan audio files are 13 local MP3s in `audio/` folder

## Agent Rules

- **Start every session** by reading `ACTIVE_BOARD.md`, `SKILL.md`, `AGENTS.md`, and `project-draft.md`.
- **One file/layer at a time.** Never touch `2/index2.html` unless the user explicitly asks.
- **No silent unrequested edits — BUT proactively audit legacy UI.** Never silently remove, hide, or redesign UI without approval; however, NEVER treat legacy/pre-existing code or UI as sacred — actively surface redundancies, mobile clutter, or outdated patterns and propose cleaner modern solutions for CEO approval first.
- **Plan and confirm first.** Present your proposed change and wait for explicit approval before editing files.
- **Verify after every edit (mobile-first `360px–430px` + desktop).** Run `tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`, and `node --check`; verify zero console errors, zero inline-handler ReferenceErrors, and clean EN/AR/RU + RTL + Dark/Light rendering.
- **RTL-aware.** Use logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`, `text-start`, `border-e`) rather than physical left/right.
- **Dark mode & Themes.** Always add `dark:` variants alongside light-mode Tailwind classes and test across all 4 themes.
- **i18n completeness.** Every user-visible string (including dynamic JS strings in `push/client.js`) must have `en`, `ar`, and `ru` entries with identical `{placeholders}` and `data-i18n*` attributes so language switching is instant with zero reload.
- **No external dependencies.** Don't add npm packages, build tools, or server-side Node code to production files. Everything must work as plain HTML/JS/PHP on Hostinger.

## GitHub & Dual-Agent Release Workflow

- **Canonical Repository & Live Host:** `ahmedalfaz/Alfaz-todo` (`main`) auto-deploys directly to Hostinger (`https://www.abdoapp.com`) within ~30 seconds.
- **Active Build (AI Studio Build):** Keep GitHub Sync **disconnected** while developing and testing layers in preview.
- **Release Sync + Antigravity Cleanup Gate:**
  1. CEO approves release, temporarily connects GitHub Sync in AI Studio Build and selects **Force push to `AhmedAlfaz/Alfaz-todo`** (normal expected prompt upon reconnecting; safe because of the Zero-Drift Mirror Rule — never create throwaway staging repos), then **disconnects GitHub Sync immediately** before handing off to Antigravity.
  2. AI Studio Build provides a precise **English handoff prompt** for **Antigravity** (which holds direct GitHub + PHP 8.3 CLI access) to: remove temporary AI Studio preview files (`server.js`, `package.json`, `bun.lock`, `package-lock.json`) from `main`, run `php -l` on all modified `api/*.php` files, run all verification suites (`tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`), and push cleanly after CEO approval.
  3. Any live hotfix applied by Antigravity on `main` MUST be mirrored back into AI Studio Build before the next sync to prevent drift.
- **Pre-Sync Customer-Trust Gate (`v67 → v68` Lesson):** Never declare a milestone ready to sync until: (a) all automated gates & tests pass (`tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`, `node --check push/client.js`, `node --check sw.js`) with matched version numbers across `sw.js`, `index.html`, and `push/client.js`; (b) every new interactive UI has been audited for **iOS Standalone PWA** (first-tap Save/Add protection against keyboard blur, `closeSidebarIfOpen()` / `ensureMobileMenuBtnVisible()`, no duplicate click handlers, `--app-vh` viewport stability), **instant EN/AR/RU language switching** (preserving `data-i18n` in every dynamic state), **RTL**, **Dark Mode & 4 Themes**, and **in-flight sync safety**; and (c) the English Antigravity cleanup + PHP 8.3 lint handoff prompt is prepared immediately alongside the sync.
- **CEO approves** before each production push — never push without reviewing diffs and test results first.
- After pushing, verify the live site (`https://www.abdoapp.com`) across Android & iOS (both Safari and installed Home Screen PWA).

## File Boundaries

| File | Allowed | Ask First | Never |
|------|---------|-----------|-------|
| `index.html` | Edit with task scope | Major structural changes | Rewrite entire file |
| `sw.js` | Edit with task scope | Change caching strategy | Remove offline support |
| `manifest.json` | Edit with task scope | Change display mode | Remove icons |
| `data/*.js` | Edit/expand trilingual catalogs | Schema breaking changes | Remove legacy item IDs |
| `ACTIVE_BOARD.md` | Update step status (≤ 40 lines) | — | Delete active roadmap |
| `SKILL.md` | Append lessons & standards | Change core rules | Delete sections 1-5 |
| `AGENTS.md` | Update with project changes | Major rewrites | — |
| `project-draft.md` | Add ideas, update status | — | — |
| `UX_USER_JOURNEY.md` | Sync with shipped UX | — | — |
| `2/index2.html` | **NEVER** touch | — | Unless explicitly asked |

## Data Constraints (offline-first + Hostinger MySQL sync, since v55)

- **~5 MB** is the hard `localStorage` ceiling per origin; UTF-16 means ~2.5M characters. Tasks and plans are small; regenerable caches live in IndexedDB (`abdo-cache`).
- **Guest Mode + Cloud Sync + Backup & Restore:** Guest users live only on-device until they sign in; signed-in users sync delta changes (`updated_ms` + tombstones) with Hostinger MySQL (`u422954189_abdo_alfa`), and Backup & Restore in the sidebar remains protected as a portable JSON recovery path. Never commit `api/config.php` to Git.
- Export format is versioned (`schema`), so a future IndexedDB move can still read old backups.
- Anything new and user-owned must be added to `BACKUP_KEYS` in `index.html`, or it will silently miss every backup.
- **Time is the second-biggest hazard after data loss.** Dates are ISO strings (`YYYY-MM-DD`), recurrence maths runs on integer day numbers (`isoToDay`), and prayer times are stored with the zone they belong to then converted to the device clock. Any new date logic goes through those helpers — never `new Date(str)` on a bare date — and gets a case in `tools/test_planner_time.py`.
