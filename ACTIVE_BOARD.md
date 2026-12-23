# ABDO — Active Work Board (Live Single Source of Truth)

> **Session Startup Rule (Mandatory):** Read `ACTIVE_BOARD.md` FIRST on every new session or after compaction, alongside `SKILL.md` & `AGENTS.md`. Keep this file **≤ 40 lines**. Update status immediately after every completed step.

## Release Target
- **Current Build:** `v71` (Hotfix: eliminated `v70` cloud sync infinite loop + operating docs audit — Ready for Force-Push Sync → Antigravity Cleanup to `abdoapp.com`)
- **Non-Negotiable Rules:** Pure Arabic chat with Ahmed (English ONLY for Antigravity handoff prompt) | Short focused replies | Never touch `2/index2.html` | `EN = AR = RU` parity | RTL logical CSS + `dark:` variants | Zero `window.alert/confirm/prompt` | 5-Point Data Lifecycle | **Ship → Stabilize → Test & Review → Collect Feedback → Iterate** | **Never treat legacy UI/code as sacred**.

## Pre-v70 Approved Steps
1. `[DONE]` **Live Work Board (`ACTIVE_BOARD.md`)** — Lock scope & prevent dropped items across sessions.
2. `[DONE]` **Planner Country Fix + Language Selector + Dual-Country Holidays**
   - Protected real user country from Makkah fallback (`noCountry: true` + `healPoisonedMakkahFallback`), cleaned `#lang-select` (`🌐 English / العربية / Русский`), added Primary + optional Secondary country official holidays across 25 countries with 5-Point sync.
3. `[DONE]` **Sports & Wellness Major Upgrade + UX Context Polish**
   - 12 filterable WHO/ACSM/NHS workout programs, Front+Back Anatomical Muscle Map SVG, 48-exercise Interactive Muscle Explorer, sub-tab contextual headers & balanced Overview Today's Workout row.
4. `[DONE]` **Layer 5: Unified Visual Design System + 4 Curated Themes**
   - Centralized semantic CSS design tokens & 4 curated Light+Dark themes (`default`, `emerald`, `sand`, `sky`) with dynamic PWA `theme-color` and 5-Point sync (`alfatore_theme`).
4.5. `[DONE]` **Pre-v70 Mobile UX Polish + Bespoke Modern Icon Suite + Prayer City Picker**
   - Locked Legacy UI Audit rule in `SKILL.md`; fixed frozen Arabic sidebar warning in Russian (`nonCanonicalWarn` in `push/client.js`).
   - Upgraded My Day (zero Russian clipping, dual Gregorian+Hijri date, 1-row `#task-unified-filter-bar`), compacted Sidebar appearance to 1 row, replaced Planner emoji with `+ Add Plan`, renamed `Sports` → `Health` (`الصحة`/`Здоровье`) with bespoke **Vital Heart + Sprouting Green Leaf** & modern duotone SVG nav suite, and added 39-city Prayer Location Control Card (`alfaz_prayer_city`, 5-Point sync).
5. `[DONE]` **UX Journey Docs + Full QA Gate + `v70` Release & Antigravity Handoff**
   - Updated `UX_USER_JOURNEY.md` & `project-draft.md`; bumped `v69` → `v70` across `sw.js`, `index.html`, `push/client.js`; verified all gates, tests, build & lint; delivered English Antigravity handoff prompt.

## Recently Completed & Locked (Do Not Regress)
- `[DONE]` Day/Night Father-Tribute Logos (`abdo-icon-day-192.png` / `abdo-icon-night-192.png`) + Sadaqah Jariyah modal (`#sadaqah-modal`).
- `[DONE]` Sports & Nutrition Forensic Fix: moved `bootApp()` trigger to bottom of `<script>`, switched `/data/*` to Network-First in `sw.js`, fixed Victory Modal i18n keys & live language re-renders, added regression guard in `tools/test_auth_sync.py`.
- `[DONE]` `v70` Operating Docs Audit: synced `SKILL.md` (Section 6 lessons + `11.8` Force-Push reconnect + `11.10` `v70` product standards) and modernized `AGENTS.md` (full architecture, legacy-audit balance, mobile-first rules, Force-Push GitHub reconnect).
