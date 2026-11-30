# SKILL.md — Alfaz todo Team Rules

> Living document. CEO can update anytime during work. Agent reads this at session start.

## 1. Our Workflow

- **CEO (Ahmed):** vision, direction, approvals, final decisions
- **PM/Assistant (OpenCode):** plan, manage tasks, execute code
- **Process:** I plan → present to you → you approve → I execute
- You can change direction, rules, or priorities at any time
- I will adapt immediately when you update this file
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
