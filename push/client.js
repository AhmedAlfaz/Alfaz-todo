// ABDO push notifications — client side.
//
// Everything here is inert unless `push-config.json` exists on the origin and contains an appId.
// That is deliberate: the app behaves exactly as it did before push existed when the file is
// missing, on a fresh checkout, in a sandbox, or if OneSignal's CDN is blocked (a CDN failure is
// what silently killed sign-in once, on phone networks).
//
// The OneSignal page SDK is loaded by index.html with `defer`; our init is queued through
// OneSignalDeferred so correctness never depends on network script order.
(function () {
  'use strict';

  var STATE_KEY = 'alfaz_push_state';   // unset = never decided | 'on' | 'off'
  var SNOOZE_KEY = 'alfaz_push_snooze'; // timestamp: "ask me later"
  var ASKED_KEY = 'alfaz_push_asked';   // we raise the soft-ask at most once per install
  var UID_KEY = 'alfaz_push_uid';
  var SNOOZE_DAYS = 30;
  var cfg = null;
  var osReady = false;
  var lastSynced = 0;
  var pendingSyncTimer = null;
  var pendingSyncReason = '';
  var MIN_SYNC_GAP_MS = 4000;
  var lastKnownTz = '';

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }
  // Unset must not mean "refused": if it did, a user who dismissed the ask once could be
  // re-asked forever, and a user who never saw it would be treated as opted out.
  function state() { return ls(STATE_KEY) || 'off'; }
  function setState(s) { ls(STATE_KEY, s); }
  function decided() { var v = ls(STATE_KEY); return v === 'on' || v === 'off'; }
  function snoozed() {
    var sn = parseInt(ls(SNOOZE_KEY) || '0', 10);
    return !!(sn && Date.now() < sn);
  }

  // A guest has no uid, so the device gets one that its own queue can be addressed by. It is
  // dropped on sign-out so one person's device id cannot keep carrying another's prayer times.
  function pushUid() {
    try { if (window.currentUser && currentUser.id) return String(currentUser.id); } catch (e) {}
    var id = ls(UID_KEY);
    if (!id) {
      id = 'dev' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      ls(UID_KEY, id);
    }
    return id;
  }
  function clearOnSignOut() {
    try { localStorage.removeItem(UID_KEY); localStorage.removeItem('alfaz_push_player'); } catch (e) {}
    syncPush('signout');
  }

  function canPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    if (!window.isSecureContext) return false;
    return true;
  }

  function isIOSDeviceUA() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }
  function isStandaloneMode() {
    try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; }
  }
  function currentTimezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  }
  function pushLooksImpossible() {
    if (!isIOSDeviceUA()) return false;
    return !isStandaloneMode();
  }
  function resolveSwPaths() {
    var basePath = location.pathname.replace(/[^/]*$/, '');
    if (!basePath.startsWith('/')) basePath = '/' + basePath;
    var rawSw = (cfg && cfg.swPath) || 'push/onesignal/OneSignalSDKWorker.js';
    var rawScope = (cfg && cfg.swParam && cfg.swParam.scope) || 'push/onesignal/';
    var swPath = rawSw.startsWith('/') ? rawSw.slice(1) : rawSw;
    var scopePath = rawScope.startsWith('/') ? rawScope : (basePath + rawScope);
    if (!scopePath.endsWith('/')) scopePath += '/';
    return { swPath: swPath, swParam: { scope: scopePath } };
  }
  function readSubIdSync(OS) {
    try {
      if (OS && OS.User && OS.User.pushSubscription) {
        if (OS.User.pushSubscription.id) return String(OS.User.pushSubscription.id);
        if (typeof OS.User.pushSubscription.get === 'function') {
          var s = OS.User.pushSubscription.get();
          if (s && s.id) return String(s.id);
        }
      }
    } catch (e) {}
    return '';
  }
  function waitSubscriptionId(OS, timeoutMs) {
    var immediate = readSubIdSync(OS);
    if (immediate) return Promise.resolve(immediate);
    var p = Promise.resolve('');
    try {
      if (OS && OS.User && OS.User.pushSubscription && typeof OS.User.pushSubscription.getIdAsync === 'function') {
        p = Promise.resolve(OS.User.pushSubscription.getIdAsync()).catch(function () { return ''; });
      }
    } catch (e) {}
    return p.then(function (id) {
      if (id) return String(id);
      return new Promise(function (resolve) {
        var deadline = Date.now() + (timeoutMs || 2400);
        var tick = function () {
          var cur = readSubIdSync(OS);
          if (cur || Date.now() >= deadline) { resolve(cur || ''); return; }
          setTimeout(tick, 200);
        };
        setTimeout(tick, 180);
      });
    });
  }

  // ---- OneSignal init ----
  function initOneSignal() {
    lastKnownTz = currentTimezone();
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(function (OneSignal) {
      var swCfg = resolveSwPaths();
      var initPromise;
      try {
        initPromise = Promise.resolve(OneSignal.init({
          appId: cfg.appId,
          serviceWorkerPath: swCfg.swPath,
          serviceWorkerParam: swCfg.swParam,
          autoPrompt: false,
          pageViewsEnabled: false,
          welcomeNotification: { disable: true },
          notify: true
        }));
      } catch (e) { osReady = false; return; }
      window.addEventListener('error', function (ev) {
        var m = ev && ev.message || '';
        if (/Can only be used on|AppID doesn't match existing apps|OneSignal/i.test(m)) {
          osReady = false;
          try { if (window.__abdoTrace) window.__abdoTrace.push(['onesignal refused', m.slice(0, 60)]); } catch (e2) {}
          ev.preventDefault();
        }
      }, true);
      initPromise.then(function () {
        osReady = true;
        try {
          if (OneSignal.User && OneSignal.User.pushSubscription && typeof OneSignal.User.pushSubscription.addEventListener === 'function') {
            OneSignal.User.pushSubscription.addEventListener('change', function (ev) {
              var nextId = (ev && ev.current && ev.current.id) || readSubIdSync(OneSignal);
              if (nextId && nextId !== ls('alfaz_push_player')) {
                ls('alfaz_push_player', String(nextId));
                try { reportState(); } catch (e0) {}
                if (state() === 'on') syncPush('sub-change');
              }
            });
          }
        } catch (e) {}
        try { reportState(); } catch (e) {}
        if (state() === 'on') {
          var existingId = readSubIdSync(OneSignal);
          if (existingId) ls('alfaz_push_player', existingId);
          try { if (typeof OneSignal.login === 'function') OneSignal.login(pushUid()); } catch (e) {}
          syncPush('boot');
        } else {
          maybeAsk();
        }
      }).catch(function () {
        osReady = false;
        try { reportState(); } catch (e) {}
      });
    });
  }

  function playerId() { return ls('alfaz_push_player'); }

  // Derive this device's queue-write token: HMAC-SHA256(uid + ':' + appId) with a PUBLIC
  // constant, base64url - byte-for-byte what push-lib.php's push_token_for() computes with the
  // server secret. Deliberate: no write credential is ever copy-pasted into a public config file.
  // Deliberately NOT keyed on any secret: this value is computed in the browser, so anything it
  // depends on is public by definition. Its job is binding (only the holder of a uid can rewrite
  // that uid's queue), not authentication - unguessable uid + knowledge-of-uid is the real gate.
  // A secret here would be theatre: site-config.json is a public file.
  function deriveToken(uid, appId) {
    var secret = '';
    if (!window.crypto || !crypto.subtle) return Promise.resolve('');
    return crypto.subtle.importKey('raw', new TextEncoder().encode(appId), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      .then(function (k) { return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(uid + ':' + secret)); })
      .then(function (sig) {
        var raw = String.fromCharCode.apply(null, new Uint8Array(sig));
        var mac = encodeURIComponent(btoa(raw));                 // matches PHP base64_encode + rawurlencode
        return btoa(uid + ':' + appId + ':' + mac).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      })
      .catch(function () { return ''; });
  }

  function enable(silent) {
    if (!osReady || !window.OneSignal) return Promise.reject(new Error('OneSignal not ready'));
    var OS = window.OneSignal;
    var permStep = Promise.resolve(true);
    if (!silent) {
      try {
        if (OS.Notifications && typeof OS.Notifications.requestPermission === 'function' && ('Notification' in window) && Notification.permission === 'default') {
          permStep = Promise.resolve(OS.Notifications.requestPermission());
        } else if (('Notification' in window) && Notification.permission === 'default') {
          permStep = Notification.requestPermission().then(function (p) { return p === 'granted'; });
        }
      } catch (e) {}
    }
    return permStep
      .then(function () {
        if (('Notification' in window) && Notification.permission === 'denied') {
          throw new Error('Notification permission denied');
        }
        try { if (typeof OS.login === 'function') OS.login(pushUid()); } catch (e) {}
        return Promise.resolve(OS.User.pushSubscription.optIn());
      })
      .then(function () { return waitSubscriptionId(OS, 2800); })
      .then(function (id) {
        if (id) ls('alfaz_push_player', id);
        setState('on'); try { reportState(); } catch (e) {}
        if (typeof updateNotifButton === 'function') { try { updateNotifButton(); } catch (e) {} }
        if (!silent) { try { showToast(i18n[currentLang].pushOnToast || '🔔 Alerts are on', 'success'); } catch (e) {} }
        return syncPush('enable');
      })
      .catch(function (err) {
        if (!silent) { try { showToast(i18n[currentLang].pushFailToast || 'Could not turn on alerts', 'error'); } catch (e) {} }
        throw err;
      });
  }

  function requestAndEnable() {
    if (osReady && window.OneSignal) return enable(false);
    if ('Notification' in window && Notification.permission === 'default') {
      return Notification.requestPermission().then(function (p) {
        if (p !== 'granted') throw new Error('Permission not granted');
        if (osReady && window.OneSignal) return enable(true);
        setState('on');
        return null;
      });
    }
    if ('Notification' in window && Notification.permission === 'granted') {
      setState('on');
      if (osReady && window.OneSignal) return enable(true);
      return Promise.resolve(null);
    }
    return Promise.reject(new Error('Push unavailable'));
  }

  function disable() {
    setState('off');
    if (osReady && window.OneSignal) { try { window.OneSignal.User.pushSubscription.optOut(); } catch (e) {} }
    return syncPush('disable');
  }

  // ---- schedule, from the data the app already has ----
  // Prayer times come from the app's own fetch (today only), so days 2..7 reuse today's times
  // until a later tier computes them locally. A few minutes of drift on a "time to pray" nudge
  // beats no nudge; exact times for tasks and plans are not approximated at all.
  function localIsoStamp(d) {
    return isoDay(d) + 'T' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':00';
  }
  function appLaunchUrl() {
    try { return location.origin + location.pathname.replace(/[^/]*$/, ''); } catch (e) { return './'; }
  }
  function timingsForDayOffset(d, now) {
    try {
      if (typeof prayerTimings !== 'object' || !prayerTimings) return null;
      var target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      var ds = ('0' + target.getDate()).slice(-2) + '-' + ('0' + (target.getMonth() + 1)).slice(-2) + '-' + target.getFullYear();
      if (typeof cacheGetSync === 'function' && typeof prayerTimesInDeviceClock === 'function') {
        var raw = cacheGetSync('alfatore_prayers_' + ds);
        if (raw) {
          var parsed = JSON.parse(raw);
          var conv = prayerTimesInDeviceClock(parsed, ds);
          if (conv && conv.Fajr) return conv;
        }
      }
    } catch (e) {}
    return (typeof prayerTimings === 'object' && prayerTimings) ? prayerTimings : null;
  }

  function buildEvents() {
    var ev = [], now = new Date();
    var ar = (typeof currentLang === 'string' && currentLang === 'ar');
    var ru = (typeof currentLang === 'string' && currentLang === 'ru');
    var prayerNamesRu = { Fajr: 'Фаджр', Dhuhr: 'Зухр', Asr: 'Аср', Maghrib: 'Магриб', Isha: 'Иша' };
    var linkUrl = appLaunchUrl();
    var cap = (cfg && cfg.maxEvents) || 120;
    try {
      var keep = { Fajr: 1, Dhuhr: 1, Asr: 1, Maghrib: 1, Isha: 1 };
      for (var d = 0; d < 7; d++) {
        var dayTimings = timingsForDayOffset(d, now);
        if (!dayTimings) continue;
        for (var p in dayTimings) {
          if (!keep[p]) continue;
          var t = String(dayTimings[p] || '').match(/(\d{1,2}):(\d{2})/);
          if (!t) continue;
          var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d,
                             +t[1], +t[2] - ((cfg && cfg.leadMinutes) || 0), 0, 0);
          if (day.getTime() < Date.now() - 60000) continue;
          if (ev.length >= cap) break;
          var pDisp = (typeof getPrayerName === 'function')
            ? getPrayerName(p, currentLang)
            : (ar && typeof prayerNamesAr === 'object' && prayerNamesAr && prayerNamesAr[p]
              ? prayerNamesAr[p]
              : (ru && prayerNamesRu[p] ? prayerNamesRu[p] : p));
          ev.push({ id: 'p:' + p + ':' + isoDay(day),
                    send_at: Math.floor(day.getTime() / 1000),
                    local_iso: localIsoStamp(day),
                    title: '🕌 ' + pDisp,
                    body: pDisp + ' — ' + (ar ? 'حان وقت الصلاة' : (ru ? 'время молитвы' : 'time to pray')),
                    link: linkUrl });
        }
      }
      if (typeof tasks === 'object' && tasks) {
        for (var i = 0; i < tasks.length && ev.length < cap; i++) {
          var tk = tasks[i];
          if (!tk || tk.completed || tk.done || tk.status === 'cancelled') continue;
          if (tk.reminder_fired && !tk.snooze_until) continue;
          var at = taskFireTime(tk);
          if (!at || at.getTime() < Date.now() - 60000) continue;
          var tid = tk.id ? String(tk.id) : (tk.due_date + ':' + String(tk.text || '').slice(0, 24));
          ev.push({ id: 't:' + tid,
                    send_at: Math.floor(at.getTime() / 1000),
                    local_iso: localIsoStamp(at),
                    title: '✅',
                    body: String(tk.text || '').slice(0, 120), link: linkUrl });
        }
      }
      if (typeof userPlans === 'object' && userPlans) {
        for (var j = 0; j < userPlans.length && ev.length < cap; j++) {
          var pl = userPlans[j];
          if (!pl || !pl.date || !pl.time) continue;
          var plRem = (pl.reminder_minutes !== null && pl.reminder_minutes !== undefined) ? (+pl.reminder_minutes) : 0;
          for (var k = 0; k < 7; k++) {
            var dd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
            var iso = isoDay(dd);
            if (typeof planOccursOnDate === 'function' && !planOccursOnDate(pl, iso)) continue;
            if (typeof planDoneOn === 'function' && planDoneOn(pl, iso)) continue;
            var hm = String(pl.time).match(/(\d{1,2}):(\d{2})/);
            if (!hm) continue;
            var fire = new Date(dd.getFullYear(), dd.getMonth(), dd.getDate(),
                                +hm[1], +hm[2] - plRem, 0, 0);
            if (fire.getTime() < Date.now() - 60000) continue;
            if (ev.length >= cap) break;
            ev.push({ id: 'pl:' + pl.id + ':' + iso,
                      send_at: Math.floor(fire.getTime() / 1000),
                      local_iso: localIsoStamp(fire),
                      title: '📅', body: String(pl.title || '').slice(0, 120), link: linkUrl });
          }
        }
      }
    } catch (e) {}
    return ev;
  }

  function isoDay(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function taskFireTime(tk) {
    try {
      if (tk.snooze_until) {
        var sm = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(tk.snooze_until));
        if (sm) return new Date(+sm[1], +sm[2] - 1, +sm[3], +sm[4], +sm[5], 0, 0);
      }
      if (!tk.due_date || !tk.due_time) return null;
      var rm = (tk.reminder_minutes !== null && tk.reminder_minutes !== undefined) ? (+tk.reminder_minutes) : 0;
      var parts = String(tk.due_date).split('-');
      var t = String(tk.due_time).match(/(\d{1,2}):(\d{2})/);
      if (parts.length < 3 || !t) return null;
      var base = new Date(+parts[0], +parts[1] - 1, +parts[2], +t[1], +t[2], 0, 0);
      base.setMinutes(base.getMinutes() - rm);
      return base;
    } catch (e) { return null; }
  }

  var PRIORITY_REASONS = {
    enable: 1, disable: 1, signout: 1, 'sub-change': 1,
    prayers: 1, location: 1, method: 1, azan: 1, lang: 1, timezone: 1, online: 1, flush: 1
  };
  function scheduleSync(reason) {
    if (!cfg || !cfg.syncUrl || state() !== 'on') return;
    pendingSyncReason = reason || pendingSyncReason || 'scheduled';
    if (pendingSyncTimer) clearTimeout(pendingSyncTimer);
    var isPriority = !!PRIORITY_REASONS[pendingSyncReason];
    var elapsed = Date.now() - lastSynced;
    var waitMs = isPriority ? 350 : (elapsed < MIN_SYNC_GAP_MS ? Math.max(800, MIN_SYNC_GAP_MS - elapsed + 100) : 800);
    pendingSyncTimer = setTimeout(function () {
      var r = pendingSyncReason;
      pendingSyncTimer = null;
      pendingSyncReason = '';
      syncPush(r || 'scheduled');
    }, waitMs);
  }

  function syncPush(reason, useKeepalive) {
    if (!cfg || !cfg.syncUrl) return Promise.resolve(null);
    var isClear = (reason === 'disable' || reason === 'signout');
    if (!isClear && state() !== 'on') return Promise.resolve(null);
    var urgent = isClear || !!PRIORITY_REASONS[reason];
    if (!urgent && Date.now() - lastSynced < MIN_SYNC_GAP_MS) {
      scheduleSync(reason);
      return Promise.resolve(null);
    }
    if (pendingSyncTimer) { clearTimeout(pendingSyncTimer); pendingSyncTimer = null; pendingSyncReason = ''; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.resolve(null);
    }
    var liveSubId = readSubIdSync(window.OneSignal) || playerId() || '';
    if (liveSubId && liveSubId !== playerId()) ls('alfaz_push_player', liveSubId);
    var ev = [];
    if (!isClear) {
      try { ev = buildEvents(); } catch (e) {}
    }
    var tz = currentTimezone();
    lastKnownTz = tz;
    var body = {
      uid: pushUid(),
      token: '',
      player: liveSubId || pushUid(),
      sub_id: liveSubId,
      tz: tz,
      tz_offset: -new Date().getTimezoneOffset(),
      method: parseInt(ls('alfaz_calc_method') || '5', 10) || 5,
      azan: ls('alfaz_azan_sound') || '0',
      events: ev
    };
    lastSynced = Date.now();
    var prep = deriveToken(body.uid, cfg.appId).then(function (t) { body.token = t; return body; });
    return prep.then(function (payload) {
      return fetch(cfg.syncUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: !!useKeepalive
      });
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { try { window.__abdoPush.lastSync = j; } catch (e) {} return j; })
      .catch(function () { return null; });
  }

  // The prompt is earned, never assumed: at most once per install, never while snoozed, never
  // after a decision, and only when the user already asked for a reminder of their own.
  function maybeAsk() {
    if (decided() || ls(ASKED_KEY) || snoozed()) return;
    var hasReason = false;
    try {
      hasReason = !!(document.getElementById('plan-reminder') && document.getElementById('plan-reminder').value) ||
                  (typeof tasks === 'object' && tasks && tasks.some(function (t) {
                    return t && ((t.reminder_minutes !== undefined && t.reminder_minutes !== null) || !!t.due_time) && !t.done;
                  }));
    } catch (e) {}
    if (!hasReason) return;
    softAsk();
  }
  function markInterested() { try { if (!decided() && !ls(ASKED_KEY)) maybeAsk(); } catch (e) {} }

  function softAsk() {
    if (document.getElementById('push-ask-modal')) return;
    var ar = currentLang === 'ar';
    var wrap = document.createElement('div');
    wrap.id = 'push-ask-modal';
    wrap.className = 'hidden fixed inset-0 bg-black/80 z-[96] flex items-center justify-center p-4';
    wrap.innerHTML =
      '<div class="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl">' +
      '<h3 class="text-lg font-bold text-gray-800 dark:text-white mb-2">' + (ar ? 'تذكيرات العبادة' : 'Prayer & task alerts') + '</h3>' +
      '<p class="text-sm text-gray-600 dark:text-gray-300 mb-5">' +
      (ar ? 'نرسل تنبيهًا عند وقت الصلاة وعند مهامك وخططك. بدون إعلانات ولا تتبّع، ويمكنك إيقافها في أي وقت.'
          : 'One alert at prayer time, and one for the tasks and plans you scheduled. No ads, no tracking, and you can switch it off any time.') +
      '</p>' +
      '<div class="space-y-2">' +
      '<button onclick="abdoPushAccept()" class="w-full bg-green-600 hover:bg-green-700 text-white py-3 px-4 rounded-lg font-semibold transition">' + (ar ? 'نعم، فعّل التنبيهات' : 'Yes, turn alerts on') + '</button>' +
      '<button onclick="abdoPushLater()" class="w-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 py-3 px-4 rounded-lg font-medium transition">' + (ar ? 'لاحقًا' : 'Maybe later') + '</button>' +
      '<button onclick="abdoPushNever()" class="w-full text-gray-500 dark:text-gray-400 py-2 px-4 text-sm">' + (ar ? 'لا، شكرًا' : 'No thanks') + '</button>' +
      '</div></div>';
    document.body.appendChild(wrap);
    wrap.classList.remove('hidden');
  }

  window.abdoPushAccept = function () {
    closeAsk();
    try { requestAndEnable().catch(function () {}); } catch (e) {}
  };
  window.abdoPushLater = function () {
    closeAsk();
    try { ls(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86400000)); ls(ASKED_KEY, '1'); } catch (e) {}
  };
  window.abdoPushNever = function () {
    closeAsk();
    setState('off'); try { reportState(); } catch (e) {}
    try { ls(ASKED_KEY, '1'); } catch (e) {}
  };
  function closeAsk() { var m = document.getElementById('push-ask-modal'); if (m) m.remove(); }

  window.abdoPushDisable = disable;   // Settings toggle can call this later

  // ---- config load, with fallbacks the app's own service worker cannot break ----
  // `cache: 'no-store'` guarantees a miss never lands in HTTP cache; offline, it simply fails.
  // So we also try the shell copy our sw.js pre-caches, then the plain cached response.
  // Without this, an offline launch would quietly lose push while keeping the UI that claims it.
  function loadSiteConfig(cb) {
    // Trace only where a developer can see it: never for real users, and only on loopback.
    var trace = null;
    try {
      var h = location.hostname;
      if (h === 'localhost' || h === '127.0.0.1') {
        trace = window.__abdoTrace = window.__abdoTrace || [];
        trace.push(['start', Date.now()]);
      }
    } catch (e) {}
    var done = function (j) { try { if (trace) trace.push(['resolved', j ? 'ok' : 'null']); } catch (e) {} cb(j); };
    var settled = false;
    var finish = function (j) { if (!settled) { settled = true; done(j); } };
    void trace;
    var fromCache = function () {
      try {
        if (!('caches' in window)) return fetch('site-config.json').then(function (r) { return r.ok ? r.json() : null; });
        return caches.match('site-config.json').then(function (hit) {
          if (hit) return hit.json();
          return fetch('site-config.json').then(function (r) { return r.ok ? r.json() : null; });
        });
      } catch (e) { return Promise.resolve(null); }
    };
    fetch('site-config.json', { cache: 'no-store' })
      .then(function (r) { try { if (trace) trace.push(['no-store', r.status]); } catch (e) {} return r.ok ? r.json() : null; })
      .then(function (j) { if (j) { finish(j); return; } return fromCache().then(function (k) { try { if (trace) trace.push(['fallback', k ? 'hit' : 'miss']); } catch (e) {} finish(k); }); })
      .catch(function (e) { try { if (trace) trace.push(['no-store threw', String(e && e.name || e)]); } catch (e2) {} fromCache().then(finish); });
  }

  // ---- canonical install link ----
  // Two hosting links = two apps as far as the browser (and push) is concerned. Rather than
  // pretend, one link is declared canonical and everything users are asked to share uses it.
  function canonicalUrl(j) {
    var here = location.origin + location.pathname.replace(/[^/]*$/, '');
    return (j && j.installUrl) || here;
  }
  function showWorkshopFlag() {
    try {
      var f = document.getElementById('workshop-flag');
      if (f) f.classList.remove('hidden');
    } catch (e) {}
  }

  function setupShare() {
    loadSiteConfig(function (j) {
      var url = canonicalUrl(j);
      try { window.__abdoSite = { installUrl: url, canonical: sameOrigin(url) }; } catch (e) {}
      // On a non-canonical origin, send installs to the one that can do push - as one button,
      // not a banner, so nobody is nagged on open.
      var nonCanonical = !!j.installUrl && !sameOrigin(j.installUrl);
      // On the canonical origin a "share this app" button is pointless - you are already there.
      var sb = document.getElementById('share-app-btn');
      if (sb && !nonCanonical) sb.classList.add('hidden');
      if (nonCanonical) showWorkshopFlag();
      var warn = document.getElementById('noncanonical-warn');
      if (warn && nonCanonical) {
        var msg = (typeof i18n !== 'undefined' && i18n[currentLang] && i18n[currentLang].nonCanonicalWarn) ||
          (currentLang === 'ar' ? 'لأفضل تجربة وللتذكيرات، ثبّت من الرابط الرئيسي' :
           currentLang === 'ru' ? 'Для установки и напоминаний откройте основную ссылку' :
           'For install prompts and reminders, use the main link');
        warn.innerHTML = '<i class="fas fa-info-circle me-1"></i><span data-i18n="nonCanonicalWarn">' + msg + '</span>';
        warn.classList.remove('hidden');
        warn.addEventListener('click', function () { shareApp(); });
      }
    });
  }
  function sameOrigin(u) {
    try { return new URL(u, location.href).origin === location.origin; } catch (e) { return true; }
  }
  window.shareApp = function () {
    try { if (typeof closeSidebarIfOpen === 'function') closeSidebarIfOpen(); } catch (e) {}
    var fire = function (u) {
      if (navigator.share) { navigator.share({ title: appDisplayName(currentLang), url: u }).catch(function () {}); return; }
      var done = function () { try { showToast('🔗 ' + (i18n[currentLang].copiedLink || 'Link copied'), 'success'); } catch (e) {} };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, function () { fallbackCopy(u); done(); });
      else { fallbackCopy(u); done(); }
    };
    if (window.__abdoSite && window.__abdoSite.installUrl) return fire(window.__abdoSite.installUrl);
    loadSiteConfig(function (j) { fire(canonicalUrl(j)); });
  };
  function fallbackCopy(u) {
    try {
      var ta = document.createElement('textarea');
      ta.value = u; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    } catch (e) {}
  }

  // The version label reads the service worker's own cache name. Deriving it there means it can
  // never drift out of sync with reality the way a hardcoded string in index.html would - and this
  // whole debug loop happened because 'is my phone on the new build?' was unanswerable from the app.
  // One always-populated line. An earlier version only wrote text when it happened to find a
  // matching cache entry, so any unexpected state left the '…' placeholder on screen and told us
  // nothing. A diagnostic that can stay silent is worse than none.
  function reportState() {
    try {
      var el = document.getElementById('app-version-num');
      if (!el) return;
      var ver = (window.__abdoPushVersion || window.ABDO_APP_VERSION || 'v70');
      var state = ls(STATE_KEY);
      var label = state === 'on' ? 'alerts ON' : (state === 'off' ? 'alerts OFF' : 'not asked');
      var sdk = !cfg ? 'no config here' : (!window.OneSignal ? 'sdk missing' : 'sdk loading');
      try {
        if (window.OneSignal && window.OneSignal.User && window.OneSignal.User.pushSubscription) {
          var sub = null;
          try { sub = window.OneSignal.User.pushSubscription.get(); } catch (e0) {}
          sdk = (sub && sub.id) ? 'id ok' : 'no id yet';
        }
      } catch (e) {}
      var perm = 'n/a';
      try { perm = ('Notification' in window) ? Notification.permission : 'unsupported'; } catch (e) {}
      var extra = label + '  ·  ' + sdk + '  ·  ' + perm;
      if (state === 'on') {
        try { extra = label + '  ·  ' + (ls('alfaz_push_player') ? 'queued' : 'not synced') + '  ·  ' + perm; } catch (e) {}
      }
      el.textContent = ver + '  ·  ' + extra;
      try { el.parentNode.title = 'uid ' + pushUid(); } catch (e) {}
    } catch (e) {
      try { document.getElementById('app-version-num').textContent = 'report failed'; } catch (e2) {}
    }
  }

  // ---- boot ----
  function bootPush(pc) {
    try { if (window.__abdoTrace) window.__abdoTrace.push(['bootPush', pc ? (pc.enabled === false ? 'disabled' : 'enabled') : 'no-push-node']); } catch (e) {}
    // Disabled here (e.g. GitHub Pages reusing the Hostinger appId) must not even load
    // OneSignal: their SDK would throw a visible console error for zero benefit.
    if (!pc || !pc.appId || pc.enabled === false) return;
    cfg = pc;
    try {
      window.__abdoPush = { cfg: cfg, state: state, decided: decided, buildEvents: buildEvents,
                            sync: syncPush, scheduleSync: scheduleSync, uid: pushUid, markInterested: markInterested,
                            maybeAsk: maybeAsk, enable: enable, disable: disable, requestAndEnable: requestAndEnable,
                            isIOSNonStandalone: function () { return isIOSDeviceUA() && !isStandaloneMode(); } };
    } catch (e) {}
    if (typeof updateNotifButton === 'function') { try { updateNotifButton(); } catch (e) {} }
    initOneSignal();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (pendingSyncTimer && state() === 'on') {
          syncPush('flush', true);
        }
      } else if (state() === 'on') {
        var nowTz = currentTimezone();
        if (nowTz && lastKnownTz && nowTz !== lastKnownTz) {
          lastKnownTz = nowTz;
          scheduleSync('timezone');
        }
      }
    });
    window.addEventListener('pagehide', function () {
      if (pendingSyncTimer && state() === 'on') {
        syncPush('flush', true);
      }
    });
  }

  function start() {
    try { if (window.__abdoTrace) window.__abdoTrace.push(['gates', canPush() ? 'canPush' : 'no-push', pushLooksImpossible() ? 'impossible' : 'possible']); } catch (e) {}
    if (!canPush() || pushLooksImpossible()) { setupShare(); return; }   // no config paid for by devices that cannot use it
    var host = location.hostname || '';
    if (host === 'localhost' || host === '127.0.0.1') {
      var q = new URLSearchParams(location.search);
      if (!q.get('pushApp')) return;                   // local dev opts in explicitly
    }
    loadSiteConfig(function (j) {
      setupShare();
      try { reportState(); } catch (e) {}
      bootPush(j && j.push ? j.push : null);
    });
  }

  // The version is read from the service worker's own cache name so it can never drift from
  // what is actually deployed; the label falls back to 'v?' rather than staying blank.
  function readVersion() {
    try {
      if (window.ABDO_APP_VERSION && !window.__abdoPushVersion) {
        window.__abdoPushVersion = window.ABDO_APP_VERSION;
      }
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller && typeof MessageChannel !== 'undefined') {
        try {
          var ch = new MessageChannel();
          ch.port1.onmessage = function (ev) {
            if (ev && ev.data && ev.data.version) {
              window.__abdoPushVersion = String(ev.data.version);
              reportState();
            }
          };
          navigator.serviceWorker.controller.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
        } catch (e0) {}
      }
      if (!('caches' in window)) { reportState(); return; }
      caches.keys().then(function (ks) {
        var maxNum = -1;
        for (var i = 0; i < ks.length; i++) {
          var m = /^alfaz-todo-v(\d+)$/.exec(ks[i]);
          if (m && (+m[1]) > maxNum) maxNum = +m[1];
        }
        if (maxNum > 0) window.__abdoPushVersion = 'v' + maxNum;
      }).catch(function () {}).then(function () { reportState(); });
    } catch (e) { reportState(); }
  }
  window.__abdoRefreshVersion = readVersion;

  window.addEventListener('load', function () {
    readVersion();
    reportState();
    if ('serviceWorker' in navigator) {
      try { navigator.serviceWorker.ready.then(function () { readVersion(); }).catch(function () {}); } catch (e) {}
      try { navigator.serviceWorker.addEventListener('controllerchange', readVersion); } catch (e) {}
    }
    start();
    document.addEventListener('signout', clearOnSignOut);
  });
})();
