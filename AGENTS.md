# AGENTS.md

## Project

Static single-page PWA: **ABDO** — Islamic tasks, prayer reminders, and Qibla compass. No build system, no bundler, no package manager. Plain HTML/CSS/JS served directly.

## Structure

- `index.html` — main app (all HTML, CSS, JS in one file)
- `manifest.json` — PWA manifest (app name, icons, theme)
- `sw.js` — service worker (caching, offline, notifications)
- `brand/` — ABDO app icons: `abdo-icon-192-wb.png`, `abdo-icon-512-wb.png`, `abdo-icon-512-maskable-wb.png` (favicon, PWA manifest, notifications)
- `abdo-api.php` & `api/` — Hostinger PHP 8.3 + MySQL auth, SMTP email verification, OAuth (Google/Apple), and delta cloud sync (no Supabase)
- `2/index2.html` — alternate/backup version of the same app

## Tech Stack

- **Tailwind CSS** via CDN (`cdn.tailwindcss.com`) with inline config — no local Tailwind install
- **Font Awesome 6.4** via CDN for icons
- **Aladhan API** (`api.aladhan.com`) for prayer times — requires internet
- **localStorage + Hostinger MySQL Cloud Sync (since v55):** Instant offline-first Guest Mode (`localStorage` + IndexedDB `abdo-cache`) with optional real-email / Google / Apple account sign-in and delta sync via `abdo-api.php` on `abdoapp.com` (never use Supabase)
- No framework, no npm, no build step

## Conventions

- i18n keys use `data-i18n`, `data-i18n-placeholder`, and `data-i18n-aria-label` attributes; translations are in the `i18n` JS object (`en` / `ar` / `ru` with automated `EN = AR = RU` key & placeholder parity in `tools/gates.py`)
- RTL support: `dir` attribute toggled on `<html>` based on language
- Dark mode: Tailwind `darkMode: 'class'`, toggled via `document.documentElement.classList`
- All JS is inline in a `<script>` tag at the bottom of the HTML file
- CSS is inline in a `<style>` tag in `<head>`

## Editing

- Open `index.html` directly in a browser to preview — no dev server needed
- CDN dependencies mean changes require internet to render correctly
- Prayer times use calculation method 5 (Umm al-Qura) — don't change without reason
- Azan audio files are local MP3s in `audio/` folder (makkah, madinah, alaqsa, egypt, turkey)

## Agent Rules

- **One file at a time.** Never touch `2/index2.html` unless the user explicitly asks.
- **Never make unrequested changes.** Fix strictly what the user reported or requested. Never remove, hide, relocate, or redesign existing UI elements (such as the footer, sidebar, or buttons) or add extra features on your own initiative. If multiple UX approaches exist, ask the user before proposing or changing layout behavior.
- **Plan and confirm first.** Present your proposed change and wait for explicit approval ("Ready to proceed?") before editing files.
- **Verify after every edit.** Open the browser and visually confirm the change before marking it done. Look for broken layout, JS errors in console, missing translations.
- **RTL-aware.** When editing markup, check that your changes work with `dir="rtl"` (Arabic). Use logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) not physical left/right where possible.
- **Dark mode.** Always add `dark:` variants alongside light-mode Tailwind classes. Missing dark variants are a common visual bug.
- **i18n completeness.** If you add a user-visible string, add `en`, `ar`, and `ru` entries in the `i18n` object (keeping `{placeholders}` identical across all 3 languages) and set the correct `data-i18n` / `data-i18n-placeholder` / `data-i18n-aria-label` attribute.
- **No external dependencies.** Don't add npm packages, build tools, or server-side code. Everything must work as plain HTML served from a file or static host.

## GitHub & Dual-Agent Release Workflow

- **Canonical Repository & Live Host:** `ahmedalfaz/Alfaz-todo` (`main`) auto-deploys directly to Hostinger (`https://www.abdoapp.com`) within ~30 seconds.
- **Active Build (AI Studio Build):** Keep GitHub Sync **disconnected** while developing and testing layers in preview.
- **Release Sync + Antigravity Cleanup Gate:**
  1. CEO approves release and temporarily syncs AI Studio Build → GitHub `main`, then **disconnects GitHub Sync immediately** before handing off to Antigravity.
  2. AI Studio Build provides a precise **English handoff prompt** for **Antigravity** (which holds direct GitHub + PHP 8.3 CLI access) to: remove temporary AI Studio preview files (`server.js`, `package.json`, `bun.lock`, `package-lock.json`) from `main`, run `php -l` on all modified `api/*.php` files, run all verification suites (`tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`), and push cleanly after CEO approval.
  3. Any live hotfix applied by Antigravity on `main` MUST be mirrored back into AI Studio Build before the next sync to prevent drift.
- **Pre-Sync Customer-Trust Gate (`v67 → v68` Lesson):** Never declare a milestone ready to sync until: (a) all automated gates & tests pass (`tools/gates.py`, `tools/test_planner_time.py`, `tools/test_auth_sync.py`, `node --check push/client.js`, `node --check sw.js`) with matched version numbers across `sw.js`, `index.html`, and `push/client.js`; (b) every new interactive UI has been audited for **iOS Standalone PWA** (first-tap Save/Add protection against keyboard blur, `closeSidebarIfOpen()` / `ensureMobileMenuBtnVisible()`, no duplicate click handlers, `--app-vh` viewport stability), **instant EN/AR/RU language switching** (preserving `data-i18n` in every dynamic state), **RTL**, **Dark Mode**, and **in-flight sync safety**; and (c) the English Antigravity cleanup + PHP 8.3 lint handoff prompt is prepared immediately alongside the sync.
- **CEO approves** before each production push — never push without reviewing diffs and test results first.
- After pushing, verify the live site (`https://www.abdoapp.com`) across Android & iOS (both Safari and installed Home Screen PWA).

## File Boundaries

| File | Allowed | Ask First | Never |
|------|---------|-----------|-------|
| `index.html` | Edit with task scope | Major structural changes | Rewrite entire file |
| `sw.js` | Edit with task scope | Change caching strategy | Remove offline support |
| `manifest.json` | Edit with task scope | Change display mode | Remove icons |
| `SKILL.md` | Append lessons | Change core rules | Delete sections 1-5 |
| `AGENTS.md` | Update with project changes | Major rewrites | — |
| `project-draft.md` | Add ideas, update status | — | — |
| `2/index2.html` | **NEVER** touch | — | Unless explicitly asked |

## Data Constraints (offline-first + Hostinger MySQL sync, since v55)

- **~5 MB** is the hard `localStorage` ceiling per origin; UTF-16 means ~2.5M characters. Tasks and plans are small; regenerable caches live in IndexedDB (`abdo-cache`).
- **Guest Mode + Cloud Sync + Backup & Restore:** Guest users live only on-device until they sign in; signed-in users sync delta changes (`updated_ms` + tombstones) with Hostinger MySQL (`u422954189_abdo_alfa`), and Backup & Restore in the sidebar remains protected as a portable JSON recovery path. Never commit `api/config.php` to Git.
- Export format is versioned (`schema`), so a future IndexedDB move can still read old backups.
- Anything new and user-owned must be added to `BACKUP_KEYS` in `index.html`, or it will silently miss every backup.
- **Time is the second-biggest hazard after data loss.** Dates are ISO strings (`YYYY-MM-DD`), recurrence maths runs on integer day numbers (`isoToDay`), and prayer times are stored with the zone they belong to then converted to the device clock. Any new date logic goes through those helpers — never `new Date(str)` on a bare date — and gets a case in `tools/test_planner_time.py`.
