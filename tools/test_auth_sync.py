#!/usr/bin/env python3
import json
import os
import shutil
import subprocess
import sys
import tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = os.path.join(REPO, 'index.html')
FAIL = []
NOTE = []


def fail(msg):
    FAIL.append(msg)


def check_php_backend():
    php = shutil.which('php')
    if not php:
        NOTE.append('php not installed locally; skipped php lint')
        return

    php_files = [
        'abdo-api.php',
        'api/config.example.php',
        'api/bootstrap.php',
        'api/smtp.php',
        'api/oauth.php',
        'api/auth.php',
        'api/sync.php',
        'api/router.php',
    ]
    for rel in php_files:
        p = os.path.join(REPO, rel)
        r = subprocess.run([php, '-l', p], capture_output=True, text=True)
        if r.returncode != 0:
            fail(f'php -l {rel}: {r.stderr or r.stdout}')
    NOTE.append(f'php lint: {len(php_files)} files clean')

    fd, probe = tempfile.mkstemp(suffix='.php', prefix='abdo-probe-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(
                "<?php\n"
                "$_GET['action'] = 'health';\n"
                f"require {json.dumps(os.path.join(REPO, 'abdo-api.php'))};\n"
            )
        r = subprocess.run([php, probe], capture_output=True, text=True)
        data = json.loads(r.stdout.strip())
        if not data.get('ok'):
            fail('health action did not return ok=true')
        else:
            NOTE.append('php health endpoint: ok=true JSON verified')
    except Exception as e:
        fail(f'health probe failed: {e}')
    finally:
        try:
            os.unlink(probe)
        except OSError:
            pass

    fd2, jwk_test = tempfile.mkstemp(suffix='.php', prefix='abdo-jwk-')
    try:
        with os.fdopen(fd2, 'w', encoding='utf-8') as f:
            f.write(
                "<?php\n"
                f"require {json.dumps(os.path.join(REPO, 'api/oauth.php'))};\n"
                "if (!function_exists('openssl_pkey_new')) { echo 'SKIP'; exit(0); }\n"
                "$res = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);\n"
                "if (!$res) { echo 'SKIP'; exit(0); }\n"
                "$det = openssl_pkey_get_details($res);\n"
                "$b64u = fn($b) => rtrim(strtr(base64_encode($b), '+/', '-_'), '=');\n"
                "$pem = abdo_jwk_rsa_to_pem($b64u($det['rsa']['n']), $b64u($det['rsa']['e']));\n"
                "$msg = 'header.payload';\n"
                "openssl_sign($msg, $sig, $res, OPENSSL_ALGO_SHA256);\n"
                "$ok = openssl_verify($msg, $sig, $pem, OPENSSL_ALGO_SHA256);\n"
                "echo ($ok === 1) ? 'PASS' : 'FAIL';\n"
            )
        r2 = subprocess.run([php, jwk_test], capture_output=True, text=True)
        out = r2.stdout.strip()
        if out == 'PASS':
            NOTE.append('apple RS256 JWK->PEM verification: PASS')
        elif out == 'SKIP':
            NOTE.append('apple RS256 JWK->PEM: skipped (local OpenSSL config absent)')
        else:
            fail(f'apple JWK->PEM failed: {out} {r2.stderr}')
    finally:
        try:
            os.unlink(jwk_test)
        except OSError:
            pass


def check_js_sync_engine():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    start = src.find('function itemFingerprint(')
    end = src.find('function scheduleCloudSync(')
    end2_start = src.find('function mergeSyncedArray(')
    end2_end = src.find('function refreshUiAfterRemoteSync(')
    if start < 0 or end < 0 or end2_start < 0 or end2_end < 0:
        fail('could not extract sync helpers from index.html')
        return

    snippet = src[start:end] + '\n' + src[end2_start:end2_end] + r"""
let uidSeq = 0;
function newLocalId(p) { return p + '_gen_' + (++uidSeq); }
const fp = {};
const items = [{ id: 't1', text: 'Fajr adhkar', done: false }, { text: 'No ID yet', done: false }];
const r1 = stampCollectionChanges(items, 't', fp, 0, 1000);
if (r1.delta.length !== 2 || items[1].id !== 't_gen_1' || items[0].updated_ms !== 1000) {
  throw new Error('initial stamp failed: ' + JSON.stringify(r1));
}
const r2 = stampCollectionChanges(items, 't', fp, 1000, 2000);
if (r2.delta.length !== 0) {
  throw new Error('unchanged items should produce empty delta');
}
items[0].done = true;
const r3 = stampCollectionChanges(items, 't', fp, 1000, 3000);
if (r3.delta.length !== 1 || r3.delta[0].id !== 't1' || r3.delta[0].updated_ms !== 3000) {
  throw new Error('mutated item did not advance updated_ms');
}
items.unshift({ id: 't_offline', text: 'Created offline while server clock ahead', done: false, updated_ms: 4000 });
const rSkew = stampCollectionChanges(items, 't', fp, 9000, 5000);
if (rSkew.delta.length !== 1 || rSkew.delta[0].id !== 't_offline' || rSkew.delta[0].updated_ms <= 9000) {
  throw new Error('offline item under server clock skew must still queue in delta: ' + JSON.stringify(rSkew));
}
const merged = mergeSyncedArray(
  [{ id: 'a', text: 'local old', updated_ms: 100 }, { id: 'b', text: 'local newer', updated_ms: 500 }, { id: 'c', text: 'to delete', updated_ms: 200 }],
  [{ id: 'a', text: 'remote newer', updated_ms: 300 }, { id: 'b', text: 'remote older', updated_ms: 400 }, { id: 'd', text: 'remote brand new', updated_ms: 250 }],
  [{ id: 'c', deleted_ms: 250 }, { id: 'b', deleted_ms: 300 }],
  't',
  fp
);
const byId = Object.fromEntries(merged.map(x => [x.id, x]));
if (byId.a.text !== 'remote newer') throw new Error('remote newer should win');
if (byId.b.text !== 'local newer') throw new Error('local newer should survive older delete & older remote');
if (byId.c) throw new Error('deleted item c should be removed');
if (!byId.d || byId.d.text !== 'remote brand new') throw new Error('new remote item d missing');
console.log('SYNC_OK');
"""
    fd, js_file = tempfile.mkstemp(suffix='.js', prefix='abdo-sync-test-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(snippet)
        r = subprocess.run(['node', js_file], capture_output=True, text=True)
        if r.returncode != 0 or 'SYNC_OK' not in r.stdout:
            fail(f'js sync engine test failed: {r.stderr or r.stdout}')
        else:
            NOTE.append('js delta sync & tombstone merge: 8/8 assertions pass')
    finally:
        try:
            os.unlink(js_file)
        except OSError:
            pass


def check_qibla_math():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    decl_start = src.find('const WMM_GH =')
    decl_end = src.find('function renderCompassSensorStatus(')
    start = src.find('function getScreenOrientationAngle(')
    end = src.find('function handleAbsoluteOrientation(')
    if decl_start < 0 or decl_end < 0 or start < 0 or end < 0:
        fail('could not extract 3D Qibla compass functions from index.html')
        return
    snippet = "global.screen = { orientation: { angle: 0 } };\n" + src[decl_start:decl_end] + "\n" + src[start:end] + r"""
function near(got, want, tol = 0.8) {
  const diff = Math.abs((((got - want) % 360) + 540) % 360 - 180);
  return diff <= tol;
}
if (!near(getTiltCompensatedHeading(0, 0, 0), 0)) throw new Error('flat North failed');
if (!near(getTiltCompensatedHeading(270, 0, 0), 90)) throw new Error('flat East failed: ' + getTiltCompensatedHeading(270, 0, 0));
if (!near(getTiltCompensatedHeading(224, 0, 0), 136)) throw new Error('flat Qibla 136 failed: ' + getTiltCompensatedHeading(224, 0, 0));
if (!near(getTiltCompensatedHeading(224, 42, 25), 136)) throw new Error('tilted+rolled Qibla failed: ' + getTiltCompensatedHeading(224, 42, 25));
if (!near(getTiltCompensatedHeading(224, 62, 0), 136)) throw new Error('steep 62deg Qibla failed: ' + getTiltCompensatedHeading(224, 62, 0));
if (!near(getTiltCompensatedHeading(270, 90, 0), 90)) throw new Error('vertical upright East failed: ' + getTiltCompensatedHeading(270, 90, 0));
if (!near(getHeadingFromQuaternion(0, 0, 0, 1), 0)) throw new Error('identity quaternion North failed');
const s45 = Math.SQRT1_2;
if (!near(getHeadingFromQuaternion(0, 0, -s45, s45), 90)) throw new Error('90deg CW Z quaternion East failed: ' + getHeadingFromQuaternion(0, 0, -s45, s45));
global.screen.orientation.angle = 90;
if (!near(getTiltCompensatedHeading(0, 0, 0), 90)) throw new Error('landscape-primary flat heading failed: ' + getTiltCompensatedHeading(0, 0, 0));
const dCairo = getMagneticDeclination(30.04, 31.24);
const dRiyadh = getMagneticDeclination(24.71, 46.68);
const dNY = getMagneticDeclination(40.71, -74.01);
if (!(dCairo > 3.5 && dCairo < 7.0)) throw new Error('Cairo declination out of range: ' + dCairo);
if (!(dRiyadh > 2.0 && dRiyadh < 5.5)) throw new Error('Riyadh declination out of range: ' + dRiyadh);
if (!(dNY < -8.0 && dNY > -15.0)) throw new Error('NY declination out of range: ' + dNY);
console.log('QIBLA_OK');
"""
    fd, js_file = tempfile.mkstemp(suffix='.js', prefix='abdo-qibla-test-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(snippet)
        r = subprocess.run(['node', js_file], capture_output=True, text=True)
        if r.returncode != 0 or 'QIBLA_OK' not in r.stdout:
            fail(f'qibla math test failed: {r.stderr or r.stdout}')
        else:
            NOTE.append('qibla 3D compass math: 12/12 Euler, quaternion, tilt/roll, upright, landscape & WMM declination pass')
    finally:
        try:
            os.unlink(js_file)
        except OSError:
            pass


def run_node_snippet(prefix, body, ok_token, label, fail_label):
    fd, js_file = tempfile.mkstemp(suffix='.js', prefix=prefix)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(body)
        r = subprocess.run(['node', js_file], capture_output=True, text=True)
        if r.returncode != 0 or ok_token not in r.stdout:
            fail(f'{fail_label}: {r.stderr or r.stdout}')
        else:
            NOTE.append(label)
    finally:
        try:
            os.unlink(js_file)
        except OSError:
            pass


def check_country_azan_holidays():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    start = src.find('const COUNTRY_TZ')
    end = src.find('function occTypeLabel(')
    if start < 0 or end < 0:
        fail('could not extract country block from index.html')
        return
    body = r"""
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const els = {};
global.document = { getElementById: id => els[id] || (els[id] = { value: '', textContent: '', classList: { contains: () => true } }) };
let currentLang = 'en';
const i18n = {
  en: { plannerSubtitle: 'Islamic occasions & your plans', plannerSubtitleCountry: 'Islamic occasions, {country} holidays & your plans' },
  ar: { plannerSubtitle: 'x', plannerSubtitleCountry: 'المناسبات الإسلامية وعطلات {country} وخططك' }
};
""" + src[start:end] + r"""
function reset() { Object.keys(store).forEach(k => delete store[k]); userCountryCache = null; els['azan-select'] = { value: '0' }; }
function assert(c, m) { if (!c) throw new Error(m); }

reset();
updateCountryFromZone('Africa/Cairo');
assert(els['azan-select'].value === '3' && store.alfaz_azan_sound === '3', 'Egypt should select egypt.mp3 and persist');
updateCountryFromZone('Asia/Riyadh');
assert(els['azan-select'].value === '0' && store.alfaz_azan_sound === '0', 'Saudi should switch auto choice to makkah');
updateCountryFromZone('Europe/Istanbul');
assert(els['azan-select'].value === '4', 'Turkey should select turkey.mp3');
updateCountryFromZone('Asia/Gaza');
assert(els['azan-select'].value === '2', 'Palestine should select alaqsa.mp3');
updateCountryFromZone('Asia/Dubai');
assert(els['azan-select'].value === '9', 'UAE should select Dubai azan');

store.alfaz_azan_manual = '1';
updateCountryFromZone('Africa/Cairo');
assert(els['azan-select'].value === '9' && store.alfaz_azan_sound === '9', 'manual choice must never be overridden');

reset();
store.alfaz_azan_sound = '5';
updateCountryFromZone('Africa/Cairo');
assert(store.alfaz_azan_sound === '5' && store.alfaz_azan_manual === '1', 'pre-existing non-default choice must be treated as manual');

reset();
updateCountryFromZone('Europe/Berlin');
assert(store.alfaz_country === 'XX' && getUserCountry() === 'XX', 'unsupported zone stored as XX');
assert(store.alfaz_azan_sound === undefined, 'unsupported country must not change azan');
updateCountryFromZone('');
assert(getUserCountry() === 'XX', 'empty zone must not change country');

const has = (cc, m, d) => (NATIONAL_HOLIDAYS[cc] || []).some(h => h.gm === m && h.gd === d);
assert(has('EG', 1, 25) && !has('SA', 1, 25), 'Egypt holidays only for Egypt');
assert(has('SA', 9, 23) && has('SA', 2, 22), 'Saudi National and Founding days');
assert(has('TR', 10, 29) && has('PS', 11, 15), 'Turkey and Palestine dates');
Object.keys(NATIONAL_HOLIDAYS).forEach(cc => {
  assert(COUNTRY_NAMES[cc], 'missing name for ' + cc);
  const ids = new Set();
  NATIONAL_HOLIDAYS[cc].forEach(h => {
    assert(h.gm >= 1 && h.gm <= 12 && h.gd >= 1 && h.gd <= 31 && h.en && h.ar, 'bad holiday ' + cc + ' ' + h.id);
    assert(!ids.has(h.id), 'duplicate id ' + h.id);
    ids.add(h.id);
  });
});
Object.keys(COUNTRY_NAMES).forEach(cc => assert(NATIONAL_HOLIDAYS[cc], 'missing holidays for ' + cc));

reset();
updateCountryFromZone('Africa/Cairo');
currentLang = 'ar'; updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent.indexOf('مصر') > -1, 'Arabic subtitle should name Egypt');
currentLang = 'en'; updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent === 'Islamic occasions, Egypt holidays & your plans', 'English subtitle should name Egypt');
updateCountryFromZone('Europe/Berlin'); updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent === 'Islamic occasions & your plans', 'unsupported country falls back to generic subtitle');
console.log('COUNTRY_OK');
"""
    run_node_snippet('abdo-country-test-', body, 'COUNTRY_OK',
                     'country azan default + national holidays: auto-select, manual lock, persistence, 19 countries pass',
                     'country/azan/holiday test failed')


def check_tone_library():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    start = src.find('const TONE_TIMBRES')
    end = src.find('function toneOpt(')
    if start < 0 or end < 0:
        fail('could not extract tone library from index.html')
        return
    body = r"""
const freqs = [];
let oscCount = 0;
function getUnlockedAudioCtx() {
  return {
    currentTime: 0, destination: {},
    createGain: () => ({ gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }),
    createOscillator: () => { oscCount++; return { type: '', frequency: { setValueAtTime: v => freqs.push(v) }, connect() {}, start() {}, stop() {} }; }
  };
}
""" + src[start:end] + r"""
function assert(c, m) { if (!c) throw new Error(m); }
const ids = Object.keys(TONE_LIBRARY);
assert(ids.length >= 7, 'expected 7+ library tones, got ' + ids.length);
assert(ids.filter(i => TONE_LIBRARY[i].group === 'oriental').length >= 3, 'need 3+ oriental tones');
assert(ids.filter(i => TONE_LIBRARY[i].group === 'western').length >= 3, 'need 3+ western tones');
ids.forEach(id => {
  freqs.length = 0; oscCount = 0;
  assert(playLibraryTone(id) === true, id + ' should play');
  const t = TONE_LIBRARY[id];
  assert(oscCount === t.motif.length * TONE_TIMBRES[t.timbre].partials.length, id + ' oscillator count');
  t.motif.forEach(d => assert(d < t.cents.length, id + ' motif degree out of range'));
});
freqs.length = 0; playLibraryTone('oriental_bayati');
assert(Math.abs(freqs[0] - 293.66) < 0.01, 'bayati tonic');
const bayatiSecond = freqs.find(f => Math.abs(f - 293.66 * Math.pow(2, 150 / 1200)) < 0.05);
assert(bayatiSecond, 'bayati neutral second (150 cents) missing');
freqs.length = 0; playLibraryTone('oriental_hijaz');
assert(freqs.some(f => Math.abs(f - 293.66 * Math.pow(2, 100 / 1200)) < 0.05), 'hijaz minor second');
assert(freqs.some(f => Math.abs(f - 293.66 * Math.pow(2, 400 / 1200)) < 0.05), 'hijaz augmented step to major third');
assert(playLibraryTone('does_not_exist') === false, 'unknown tone must return false');
console.log('TONES_OK');
"""
    run_node_snippet('abdo-tones-test-', body, 'TONES_OK',
                     'audio tone library: 3 oriental (Hijaz/Bayati/Rast) + 4 western tones, microtonal intervals verified',
                     'tone library test failed')


def check_offline_voice_sidebar_azan_push():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'push', 'client.js'), encoding='utf-8') as f:
        push_src = f.read()

    v_start = src.find('function toggleVoiceInput(')
    v_end = src.find('// ===== INIT =====')
    sb_start = src.find('function toggleSidebar(')
    sb_end = src.find('// ===== DARK MODE =====')
    az_start = src.find('function prayerTimeHHMM(')
    az_end = src.find('function triggerAzan(')
    pb_start = push_src.find('function buildEvents(')
    pb_end = push_src.find('function scheduleSync(')
    if min(v_start, v_end, sb_start, sb_end, az_start, az_end, pb_start, pb_end) < 0:
        fail('could not extract voice/sidebar/azan/push blocks')
        return

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const toasts = [];
function showToast(msg, type) { toasts.push({ msg, type }); }
function makeClassList() {
  const s = new Set();
  return {
    add: (...xs) => xs.forEach(x => s.add(x)),
    remove: (...xs) => xs.forEach(x => s.delete(x)),
    toggle: (x, f) => { if (f === undefined ? !s.has(x) : f) { s.add(x); return true; } s.delete(x); return false; },
    contains: x => s.has(x)
  };
}
const els = {};
global.document = {
  getElementById: id => els[id] || (els[id] = { className: '', value: '', classList: makeClassList() })
};
let currentLang = 'ar';
const i18n = {
  en: { voiceOffline: 'Voice offline EN', voiceNotSupported: 'Unsupported' },
  ar: { voiceOffline: 'الإدخال الصوتي يتطلب اتصالاً بالإنترنت', voiceNotSupported: 'غير مدعوم' }
};
let recognitionStarted = false;
let recognition = { start() { recognitionStarted = true; }, stop() {} };
let isRecording = false;
global.navigator = { onLine: false };
let sidebarOpen = false;
const REMINDER_CATCHUP_MIN = 15;
function getTodayString() { return '2026-12-02'; }
let prayerTimings = { Fajr: '05:10', Maghrib: '17:00' };
const azanTriggers = [];
function triggerAzan(p) { azanTriggers.push(p); }
""" + src[v_start:v_end] + "\n" + src[sb_start:sb_end] + "\n" + src[az_start:az_end] + r"""
toggleVoiceInput();
assert(!recognitionStarted, 'recognition must not start while offline');
assert(toasts.length === 1 && toasts[0].msg.indexOf('اتصالاً بالإنترنت') > -1, 'Arabic offline voice toast missing');

toggleSidebar();
assert(sidebarOpen === true && els['mobile-menu-btn'].classList.contains('hidden'), 'mobile menu circle must hide when sidebar opens');
toggleSidebar();
assert(sidebarOpen === false && !els['mobile-menu-btn'].classList.contains('hidden'), 'mobile menu circle must reappear when sidebar closes');

checkPrayerAzanNow(new Date('2026-12-02T17:08:00'));
assert(azanTriggers.length === 1 && azanTriggers[0] === 'Maghrib', 'Azan should catch up within 15m window');
checkPrayerAzanNow(new Date('2026-12-02T17:09:00'));
assert(azanTriggers.length === 1, 'Azan must not double-fire once marked');

const cfg = { leadMinutes: 0, maxEvents: 60 };
const prayerNamesAr = { Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' };
const future = new Date(Date.now() + 45 * 60000);
const fIso = future.getFullYear() + '-' + String(future.getMonth() + 1).padStart(2, '0') + '-' + String(future.getDate()).padStart(2, '0');
const fHm = String(future.getHours()).padStart(2, '0') + ':' + String(future.getMinutes()).padStart(2, '0');
var tasks = [{ id: 't_due_only', text: 'Call Mom', done: false, status: 'pending', due_date: fIso, due_time: fHm, reminder_minutes: null, reminder_fired: false }];
var userPlans = [{ id: 'p_done', title: 'Finished plan', date: fIso, time: fHm, reminder_minutes: 0, status: 'done' }];
function planOccursOnDate(pl, iso) { return pl.date === iso; }
function planDoneOn(pl) { return pl.status === 'done'; }
""" + push_src[pb_start:pb_end] + r"""
const evs = buildEvents();
assert(evs.some(e => e.id === 't:t_due_only'), 'task with due_time and default null reminder_minutes must schedule push at due time');
assert(!evs.some(e => e.id.indexOf('pl:p_done') === 0), 'completed plan must not schedule push');
assert(evs.some(e => e.id.indexOf('p:') === 0 && e.title.indexOf('🕌') === 0 && /الفجر|المغرب/.test(e.title)), 'Arabic prayer push title localized');
console.log('RELIABILITY_OK');
"""
    run_node_snippet(
        'abdo-rel-test-',
        body,
        'RELIABILITY_OK',
        'offline voice guard, sidebar toggle hide, Azan 15m catch-up & push schedule rules pass',
        'reliability unit test failed'
    )


def check_nlp_direct_and_ios():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    h_start = src.find('function getTodayString(')
    h_end = src.find('function formatShortDate(')
    nlp_start = src.find('function normalizeDigits(')
    nlp_end = src.find('function saveCurrentTask(')
    decl_start = src.find('const WMM_GH =')
    decl_end = src.find('function renderCompassSensorStatus(')
    ori_start = src.find('function getScreenOrientationAngle(')
    ori_end = src.find('function renderCompassFrame(')
    if min(h_start, h_end, nlp_start, nlp_end, decl_start, decl_end, ori_start, ori_end) < 0:
        fail('could not extract NLP / iOS orientation blocks from index.html')
        return

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
function makeClassList() {
  const s = new Set(['hidden']);
  return {
    add: (...xs) => xs.forEach(x => s.add(x)),
    remove: (...xs) => xs.forEach(x => s.delete(x)),
    toggle: (x, f) => { if (f === undefined ? !s.has(x) : f) { s.add(x); return true; } s.delete(x); return false; },
    contains: x => s.has(x)
  };
}
const els = {};
global.document = {
  getElementById: id => els[id] || (els[id] = { value: '', textContent: '', className: '', classList: makeClassList() })
};
global.screen = { orientation: { angle: 0 } };
let currentLang = 'en';
const i18n = {
  en: { nlApplied: '✓ Applied: {info}', nlDetected: 'Detected: {info}' },
  ar: { nlApplied: '✓ تم التحديد تلقائياً: {info}', nlDetected: 'تم اكتشاف: {info}' }
};
let compassQuatActive = false, compassSensorAbsolute = false, compassSensorMode = 'ios-prompt', compassIosNeedsCalib = false;
let compassHeading = 0, userLat = 30.04, userLng = 31.24, activeTaskCategory = '';
function renderCompassSensorStatus() {}
function updateCompass() {}
function expandTaskComposer() { els['task-options-drawer'] && els['task-options-drawer'].classList.remove('hidden'); }
""" + src[h_start:h_end] + "\n" + src[nlp_start:nlp_end] + "\n" + src[decl_start:decl_end] + "\n" + src[ori_start:ori_end] + r"""
onTaskInputChanged('Call doctor tomorrow 5pm');
assert(els['task-due-date'].value === getTomorrowString(), 'NLP should directly apply tomorrow into #task-due-date');
assert(els['task-due-time'].value === '17:00', 'NLP should directly apply 17:00 into #task-due-time');
assert(els['task-reminder'].value === '0', 'NLP should directly arm At-time reminder');
assert(els['task-quick-tomorrow'].classList.contains('active'), 'Tomorrow quick chip should activate on NLP');

onTaskInputChanged('Call doctor');
assert(els['task-due-date'].value === '' && els['task-due-time'].value === '' && els['task-reminder'].value === '', 'Erasing NLP tokens should revert auto-applied fields');

currentLang = 'ar';
onTaskInputChanged('صلاة الضحى اليوم 9 ص');
assert(els['task-due-date'].value === getTodayString() && els['task-due-time'].value === '09:00', 'Arabic NLP should directly apply today + 09:00');
assert(els['task-quick-today'].classList.contains('active'), 'Today quick chip should activate on Arabic NLP');

onTaskInputChanged('');
setTaskQuickDate(1);
assert(els['task-due-date'].value === getTomorrowString() && els['task-quick-tomorrow'].classList.contains('active'), 'setTaskQuickDate(1) should select tomorrow');
onTaskInputChanged('Read Surah Mulk');
assert(els['task-due-date'].value === getTomorrowString(), 'Typing plain text must not erase manual quick-date selection');

setEditQuickDate(0);
assert(els['edit-task-date'].value === getTodayString() && els['edit-quick-today'].classList.contains('active'), 'setEditQuickDate(0) should select today in Edit Modal');

handleOrientation({ webkitCompassHeading: 135, webkitCompassAccuracy: -1 });
assert(compassSensorMode === 'absolute' && compassIosNeedsCalib === true, 'iOS uncalibrated webkitCompassHeading must activate compass with calibration hint instead of freezing');
assert(compassHeading > 138 && compassHeading < 143, 'iOS webkitCompassHeading must apply Cairo magnetic declination: ' + compassHeading);
console.log('NLP_IOS_OK');
"""
    run_node_snippet(
        'abdo-nlp-ios-test-',
        body,
        'NLP_IOS_OK',
        'task Today/Tomorrow chips, live direct NLP date/time auto-apply & iOS compass handling pass',
        'NLP/iOS unit test failed'
    )


def check_composer_search_categories_subtasks():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    meta_start = src.find('let activeTaskCategory =')
    meta_end = src.find('// ===== LOCAL DATA HELPERS =====')
    fn_start = src.find('function taskMatchesFilters(')
    fn_end = src.find('function renderTodayView(')
    rec_start = src.find('function toggleTask(i)')
    rec_end = src.find('function deleteTask(i)')
    if min(meta_start, meta_end, fn_start, fn_end, rec_start, rec_end) < 0:
        fail('could not extract composer/search/categories/subtasks blocks from index.html')
        return

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
function makeClassList(init) {
  const s = new Set(init || []);
  return {
    add: (...xs) => xs.forEach(x => s.add(x)),
    remove: (...xs) => xs.forEach(x => s.delete(x)),
    toggle: (x, f) => { if (f === undefined ? !s.has(x) : f) { s.add(x); return true; } s.delete(x); return false; },
    contains: x => s.has(x)
  };
}
const els = {
  'task-options-drawer': { value: '', innerHTML: '', textContent: '', classList: makeClassList(['hidden']) },
  'task-extra-drawer': { value: '', innerHTML: '', textContent: '', classList: makeClassList(['hidden']) },
  'recurrence-picker': { value: '', innerHTML: '', textContent: '', classList: makeClassList(['hidden']) },
  'nl-badge': { value: '', innerHTML: '', textContent: '', classList: makeClassList(['hidden']) },
  'add-task-container': { value: '', innerHTML: '', textContent: '', classList: makeClassList(['p-2.5']) },
  'task-search-bar': { value: '', innerHTML: '', textContent: '', classList: makeClassList(['hidden']) },
  'task-search-btn': { value: '', innerHTML: '', textContent: '', classList: makeClassList([]) },
  'task-search-input': { value: '', focus: () => {}, classList: makeClassList([]) },
  'task-category': { value: '', classList: makeClassList([]) },
  'task-input': { value: '', classList: makeClassList([]) },
  'new-step-input': { value: '', focus: () => {}, classList: makeClassList([]) },
  'pending-subtasks-list': { innerHTML: '', classList: makeClassList([]) },
  'task-steps-count': { textContent: '0', classList: makeClassList(['hidden']) }
};
const catBtns = ['', 'deen', 'work', 'personal', 'shopping', 'health'].map(c => ({
  getAttribute: () => c,
  classList: makeClassList(c === '' ? ['active'] : [])
}));
global.document = {
  getElementById: id => els[id] || (els[id] = { value: '', innerHTML: '', textContent: '', focus: () => {}, classList: makeClassList([]) }),
  querySelectorAll: sel => sel.includes('#task-cat-tabs') ? catBtns : []
};
let currentLang = 'en';
const i18n = {
  en: { catDeen: 'Deen', catWork: 'Work', catPersonal: 'Personal', catShopping: 'Shopping', catHealth: 'Health', noSearchResults: 'No matching tasks found.', addStepPlaceholder: 'Add a step...', addStepBtn: 'Add', readAndCompleteBtn: 'Read & Complete' },
  ar: { catDeen: 'عبادة', catWork: 'عمل', catPersonal: 'شخصي', catShopping: 'تسوق', catHealth: 'صحة', noSearchResults: 'لا توجد مهام مطابقة للبحث.', addStepPlaceholder: 'أضف خطوة...', addStepBtn: 'إضافة', readAndCompleteBtn: 'قراءة وإتمام' }
};
let idSeq = 1;
function newLocalId(p) { return p + '_' + (idSeq++); }
function escapeHtml(s) { return String(s || '').replace(/[&<>"']/g, ''); }
function getTodayString() { return '2026-12-05'; }
function formatDate(d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function formatShortDate(iso) { return iso; }
let persistedCount = 0, renderedCount = 0;
function persistTasks() { persistedCount++; }
function renderActiveSmartList() { renderedCount++; }
let tasks = [];
""" + src[meta_start:meta_end] + "\n" + src[fn_start:fn_end] + "\n" + src[rec_start:rec_end] + r"""
assert(els['task-options-drawer'].classList.contains('hidden'), 'Composer drawer must start hidden');
setTaskCategoryFilter('deen');
assert(activeTaskCategory === 'deen', 'Category filter should set activeTaskCategory=deen');
expandTaskComposer();
assert(!els['task-options-drawer'].classList.contains('hidden'), 'expandTaskComposer must reveal #task-options-drawer');
assert(els['add-task-container'].classList.contains('p-3.5'), 'Expanded composer should switch padding to p-3.5');
assert(els['task-category'].value === 'deen', 'Expanding composer while filtered should preselect active category');
collapseTaskComposer();
assert(els['task-options-drawer'].classList.contains('hidden') && els['add-task-container'].classList.contains('p-2.5'), 'collapseTaskComposer must hide drawer and restore compact p-2.5');

els['new-step-input'].value = 'Make wudu'; addPendingStep();
els['new-step-input'].value = 'Read Surah Kahf'; addPendingStep();
els['new-step-input'].value = 'Send Salawat'; addPendingStep();
assert(pendingSubtasks.length === 3 && els['task-steps-count'].textContent === '3' && !els['task-steps-count'].classList.contains('hidden'), 'Pending steps should update badge to 3');
togglePendingStep(0);
assert(pendingSubtasks[0].done === true, 'togglePendingStep(0) should mark step 0 done');
removePendingStep(2);
assert(pendingSubtasks.length === 2, 'removePendingStep(2) should leave 2 steps');

tasks = [
  { id: 't_1', text: 'Friday Prep', done: false, due_date: '2026-12-05', priority: 2, category: 'deen', note: 'Before Jumuah khutbah', recurrence_type: 'daily', recurrence_interval: 1, subtasks: [
    { id: 'st_1', text: 'Ghusl', done: true },
    { id: 'st_2', text: 'Surah Kahf', done: false },
    { id: 'st_3', text: 'Early arrival', done: false }
  ]},
  { id: 't_2', text: 'Buy groceries', done: false, due_date: '2026-12-05', priority: 1, category: 'shopping', note: 'Milk and dates', subtasks: [
    { id: 'st_4', text: 'Organic milk', done: false }
  ]}
];

assert(taskMatchesFilters(tasks[0]) === true && taskMatchesFilters(tasks[1]) === false, 'Deen category filter should match only deen task');
setTaskCategoryFilter('deen');
assert(activeTaskCategory === '', 'Tapping active category chip again should reset filter to All');
onTaskSearchInput('organic');
assert(taskMatchesFilters(tasks[1]) === true && taskMatchesFilters(tasks[0]) === false, 'Search should match inside subtask text');
onTaskSearchInput('khutbah');
assert(taskMatchesFilters(tasks[0]) === true && taskMatchesFilters(tasks[1]) === false, 'Search should match inside task note');
onTaskSearchInput('عبادة');
assert(taskMatchesFilters(tasks[0]) === true, 'Search should match Arabic category name even in EN mode');
clearTaskSearch(true);
assert(taskSearchQuery === '', 'clearTaskSearch should reset query');

const rowClosed = renderTaskRow(tasks[0]);
assert(rowClosed.includes('1/3') && rowClosed.includes('Before Jumuah khutbah'), 'Task row must render 1/3 steps badge and note preview');
toggleTaskStepsExpand(null, 't_1');
const rowOpen = renderTaskRow(tasks[0]);
assert(rowOpen.includes('Surah Kahf') && rowOpen.includes('toggleInlineSubtask'), 'Expanded task row must render inline checkable steps');
toggleInlineSubtask(null, 0, 1);
assert(tasks[0].subtasks[1].done === true && renderTaskRow(tasks[0]).includes('2/3'), 'toggleInlineSubtask must check step and update badge to 2/3');

toggleTask(0);
assert(tasks.length === 3 && tasks[0].due_date === '2026-12-06', 'Completing recurring task should spawn tomorrow occurrence at index 0');
assert(tasks[0].category === 'deen' && tasks[0].note === 'Before Jumuah khutbah', 'Next recurring task must preserve category and note');
assert(tasks[0].subtasks.length === 3 && tasks[0].subtasks.every(s => s.done === false), 'Next recurring task must reset all subtasks to unchecked');
console.log('COMPOSER_SUBTASKS_OK');
"""
    run_node_snippet(
        'abdo-composer-subtasks-test-',
        body,
        'COMPOSER_SUBTASKS_OK',
        'collapsible composer, search, categories, inline subtasks & recurring step reset pass',
        'composer/search/categories/subtasks unit test failed'
    )


def main():
    check_php_backend()
    check_js_sync_engine()
    check_qibla_math()
    check_country_azan_holidays()
    check_tone_library()
    check_offline_voice_sidebar_azan_push()
    check_nlp_direct_and_ios()
    check_composer_search_categories_subtasks()
    print('ABDO auth & sync tests')
    print('----------------------')
    for n in NOTE:
        print('  · ' + n)
    if FAIL:
        for f in FAIL:
            print('  FAIL ' + f)
        return 1
    print('\n  all auth & sync tests pass')
    return 0


if __name__ == '__main__':
    sys.exit(main())
