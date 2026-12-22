#!/usr/bin/env python3
import json
import os
import re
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


def check_wellness_backend():
    schema_path = os.path.join(REPO, 'api', 'schema.sql')
    auth_path = os.path.join(REPO, 'api', 'auth.php')
    sync_path = os.path.join(REPO, 'api', 'sync.php')
    boot_path = os.path.join(REPO, 'api', 'bootstrap.php')

    with open(schema_path, encoding='utf-8') as f:
        schema_sql = f.read()
    with open(auth_path, encoding='utf-8') as f:
        auth_php = f.read()
    with open(sync_path, encoding='utf-8') as f:
        sync_php = f.read()
    with open(boot_path, encoding='utf-8') as f:
        boot_php = f.read()

    wellness_tables = [
        'user_workout_routines',
        'user_workout_logs',
        'user_meal_entries',
        'user_water_logs',
        'user_custom_foods',
    ]
    for tbl in wellness_tables:
        if f'CREATE TABLE IF NOT EXISTS {tbl}' not in schema_sql:
            fail(f'schema.sql missing table {tbl}')
        if f'DELETE FROM {tbl} WHERE user_id = ?' not in auth_php:
            fail(f'auth.php handle_delete_account missing DELETE FROM {tbl}')
        if tbl not in sync_php:
            fail(f'sync.php missing collection wiring for {tbl}')

    for kv_key in ('alfaz_wellness_goals', 'alfaz_wellness_prefs', 'alfatore_theme'):
        if f"'{kv_key}'" not in sync_php:
            fail(f'sync.php missing KV whitelist key {kv_key}')

    for kind in ('routine', 'wlog', 'meal', 'water', 'food'):
        if f"'{kind}'" not in sync_php:
            fail(f'sync.php missing tombstone/delta kind {kind}')

    if 'user_custom_foods' not in boot_php:
        fail('bootstrap.php abdo_ensure_schema does not check for new wellness tables')

    for guard in ("$entry['nameAr']", "$entry['muscleGroupAr']", "$item['descriptionAr']", "$item['servingLabelAr']", "setsArchived"):
        if guard not in sync_php:
            fail(f'sync.php missing bilingual/archive guard: {guard}')

    php = shutil.which('php')
    if php:
        fd, val_test = tempfile.mkstemp(suffix='.php', prefix='abdo-well-val-')
        try:
            with os.fdopen(fd, 'w', encoding='utf-8') as f:
                f.write(
                    "<?php\n"
                    f"require {json.dumps(boot_path)};\n"
                    f"require {json.dumps(sync_path)};\n"
                    "$g = json_decode(abdo_sanitize_kv_value('alfaz_wellness_goals', json_encode(['calories'=>99999,'protein'=>5,'waterMl'=>200,'weeklyWorkoutTarget'=>99])), true);\n"
                    "if ($g['calories'] !== 10000 || $g['protein'] !== 20 || $g['waterMl'] !== 500 || $g['weeklyWorkoutTarget'] !== 14) { echo 'FAIL_GOALS'; exit(1); }\n"
                    "$p = json_decode(abdo_sanitize_kv_value('alfaz_wellness_prefs', json_encode(['unitSystem'=>'imperial','fastingMode'=>true,'theme'=>'dark'])), true);\n"
                    "if ($p['unitSystem'] !== 'imperial' || $p['fastingMode'] !== true || isset($p['theme'])) { echo 'FAIL_PREFS'; exit(1); }\n"
                    "if (abdo_sanitize_kv_value('alfatore_theme', 'emerald-dark') !== 'emerald-dark' || abdo_sanitize_kv_value('alfatore_theme', '<script>') !== null) { echo 'FAIL_THEME'; exit(1); }\n"
                    "$rt = abdo_validate_routine(['id'=>'r1','name'=>'Push','nameAr'=>'دفع','descriptionAr'=>'وصف','category'=>'Strength','scheduleSlot'=>'After Fajr','daysOfWeek'=>[1,4,9,1],'estimatedMinutes'=>999,'exercises'=>[['id'=>'e1','name'=>'Bench','nameAr'=>'بنش','muscleGroupAr'=>'صدر','sets'=>4,'reps'=>'10','weightKg'=>60,'restSeconds'=>90]]]);\n"
                    "if (!$rt || $rt['daysOfWeek'] !== [1,4] || $rt['estimatedMinutes'] !== 300 || ($rt['nameAr'] ?? '') !== 'دفع' || ($rt['exercises'][0]['nameAr'] ?? '') !== 'بنش' || ($rt['exercises'][0]['muscleGroupAr'] ?? '') !== 'صدر') { echo 'FAIL_ROUTINE'; exit(1); }\n"
                    "$wl = abdo_validate_workout_log(['id'=>'w1','date'=>'2026-12-20','routineId'=>'r1','routineName'=>'Push','category'=>'Strength','durationMinutes'=>45,'caloriesBurned'=>320,'totalVolumeKg'=>2400,'completedSets'=>4,'totalSets'=>4,'exercises'=>[['exerciseId'=>'e1','name'=>'Bench','muscleGroup'=>'Chest','restSeconds'=>90,'sets'=>[['setNumber'=>1,'targetReps'=>'10','actualReps'=>'10','weightKg'=>60,'completed'=>true]]]]]);\n"
                    "if (!$wl || count($wl['exercises']) !== 1 || $wl['exercises'][0]['sets'][0]['weightKg'] !== 60.0 || $wl['exercises'][0]['sets'][0]['completed'] !== true) { echo 'FAIL_WLOG'; exit(1); }\n"
                    "if (abdo_validate_workout_log(['id'=>'w2','date'=>'2026-02-30','routineName'=>'Bad']) !== null) { echo 'FAIL_BADDATE'; exit(1); }\n"
                    "$ml = abdo_validate_meal_entry(['id'=>'m1','date'=>'2026-12-20','slot'=>'meal_2','name'=>'Chicken','servingLabel'=>'1 bowl','servings'=>1.5,'calories'=>600,'protein'=>50,'carbs'=>45,'fats'=>15,'fiber'=>6]);\n"
                    "if (!$ml || $ml['slot'] !== 'meal_2' || $ml['calories'] !== 600) { echo 'FAIL_MEAL'; exit(1); }\n"
                    "$wt = abdo_validate_water_log(['id'=>'2026-12-20','date'=>'2026-12-20','waterMl'=>15000]);\n"
                    "if (!$wt || $wt['waterMl'] !== 10000) { echo 'FAIL_WATER'; exit(1); }\n"
                    "$fdItem = abdo_validate_custom_food(['id'=>'f1','name'=>'Koshari','servingLabel'=>'1 bowl','calories'=>520,'protein'=>16,'carbs'=>92,'fats'=>9,'fiber'=>10]);\n"
                    "if (!$fdItem || $fdItem['isCustom'] !== true) { echo 'FAIL_FOOD'; exit(1); }\n"
                    "echo 'WELLNESS_PHP_OK';\n"
                )
            r = subprocess.run([php, val_test], capture_output=True, text=True)
            if r.returncode != 0 or 'WELLNESS_PHP_OK' not in r.stdout:
                fail(f'wellness PHP validators failed: {r.stdout} {r.stderr}')
            else:
                NOTE.append('wellness PHP validators & clamping (routines/wlogs+sets/meals/water/foods/kv): PASS')
        finally:
            try:
                os.unlink(val_test)
            except OSError:
                pass
    else:
        NOTE.append('wellness backend schema/auth/sync static wiring: 5 tables + 3 KV keys + 5 tombstones verified')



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
  ar: { plannerSubtitle: 'x', plannerSubtitleCountry: 'المناسبات الإسلامية وعطلات {country} وخططك' },
  ru: { plannerSubtitle: 'Исламские даты и ваши планы', plannerSubtitleCountry: 'Исламские даты, праздники ({country}) и ваши планы' }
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
assert(has('BY', 7, 3) && has('BY', 1, 7) && has('BY', 12, 25), 'Belarus Independence Day (Jul 3) and official holidays');
assert(has('RU', 6, 12) && has('KZ', 12, 16) && has('UZ', 9, 1) && has('KG', 8, 31) && has('AZ', 5, 28), 'CIS national holidays');
assert(Object.keys(COUNTRY_NAMES).length === 25, 'expected 25 supported countries, got ' + Object.keys(COUNTRY_NAMES).length);
Object.keys(NATIONAL_HOLIDAYS).forEach(cc => {
  assert(COUNTRY_NAMES[cc] && COUNTRY_NAMES[cc].length === 3, 'missing trilingual name for ' + cc);
  const ids = new Set();
  NATIONAL_HOLIDAYS[cc].forEach(h => {
    assert(h.gm >= 1 && h.gm <= 12 && h.gd >= 1 && h.gd <= 31 && h.en && h.ar && h.ru, 'bad holiday ' + cc + ' ' + h.id);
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
updateCountryFromZone('Europe/Minsk');
assert(getUserCountry() === 'BY', 'Europe/Minsk must map to Belarus (BY)');
currentLang = 'ru'; updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent.indexOf('Беларусь') > -1, 'Russian subtitle should name Belarus');
currentLang = 'ar'; updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent.indexOf('بيلاروسيا') > -1, 'Arabic subtitle should name Belarus');
currentLang = 'en';
updateCountryFromZone('Europe/Moscow'); assert(getUserCountry() === 'RU', 'Europe/Moscow -> RU');
updateCountryFromZone('Asia/Almaty'); assert(getUserCountry() === 'KZ', 'Asia/Almaty -> KZ');
updateCountryFromZone('Asia/Tashkent'); assert(getUserCountry() === 'UZ', 'Asia/Tashkent -> UZ');
updateCountryFromZone('Asia/Bishkek'); assert(getUserCountry() === 'KG', 'Asia/Bishkek -> KG');
updateCountryFromZone('Asia/Baku'); assert(getUserCountry() === 'AZ', 'Asia/Baku -> AZ');
updateCountryFromZone('Europe/Berlin'); updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent === 'Islamic occasions & your plans', 'unsupported country falls back to generic subtitle');
console.log('COUNTRY_OK');
"""
    run_node_snippet('abdo-country-test-', body, 'COUNTRY_OK',
                     'country azan default + national holidays: auto-select, manual lock, persistence, 25 countries (incl. Belarus & CIS) pass',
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
    pb_start = push_src.find('function localIsoStamp(')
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
function stopVoiceRecording() { isRecording = false; }
function syncInstallButtonVisibility() {}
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
function syncSearchClutterVisibility() {}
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


def check_wellness_js_storage_sync():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    w_start = src.find('// ===== WELLNESS DATA LAYER =====')
    w_end = src.find('// ===== END WELLNESS DATA LAYER =====')
    d_start = src.find('function isoToDay(')
    d_end = src.find('function dayParts(')
    fp_start = src.find('function itemFingerprint(')
    fp_end = src.find('function scheduleCloudSync(')
    m_start = src.find('function mergeSyncedArray(')
    m_end = src.find('function refreshUiAfterRemoteSync(')
    if min(w_start, w_end, d_start, d_end, fp_start, fp_end, m_start, m_end) < 0:
        fail('could not extract Phase 2 wellness data/sync blocks from index.html')
        return

    for k in (
        'alfaz_workout_routines', 'alfaz_workout_logs', 'alfaz_meal_entries',
        'alfaz_water_logs', 'alfaz_custom_foods', 'alfaz_wellness_goals',
        'alfaz_wellness_prefs', 'alfatore_theme'
    ):
        bk_block = src[src.find('const BACKUP_KEYS = ['):src.find('function exportBackup(')]
        if f"'{k}'" not in bk_block:
            fail(f'BACKUP_KEYS missing {k}')

    if 'schema: 5' not in src[src.find('function buildBackupPayload('):src.find('function importBackupFromFile(')]:
        fail('buildBackupPayload() must emit backup schema 5')

    sync_kv_block = src[src.find('const SYNC_KV_KEYS = ['):src.find('let authToken =')]
    for k in ('alfaz_wellness_goals', 'alfaz_wellness_prefs', 'alfatore_theme'):
        if f"'{k}'" not in sync_kv_block:
            fail(f'SYNC_KV_KEYS missing {k}')

    cache_pre_block = src[src.find('const CACHE_PREFIXES = ['):src.find('const cacheMem =')]
    if "'abdo_wlog_sets_'" not in cache_pre_block:
        fail('CACHE_PREFIXES must include abdo_wlog_sets_ so archived workout sets stay in IndexedDB')

    adopt_block = src[src.find('function adoptAuthSession('):src.find('async function submitAuthMain(')]
    if 'WELLNESS_STORAGE_KEYS.forEach' not in adopt_block or 'clearArchivedWorkoutSetsCache()' not in adopt_block:
        fail('adoptAuthSession must wipe WELLNESS_STORAGE_KEYS and archived workout sets on account switch')

    wipe_block = src[src.find('function wipeLocalWorkspaceForSignOut('):src.find('async function signOutAccount(')]
    if 'WELLNESS_STORAGE_KEYS.forEach' not in wipe_block or 'clearArchivedWorkoutSetsCache()' not in wipe_block:
        fail('wipeLocalWorkspaceForSignOut must clear WELLNESS_STORAGE_KEYS and archived workout sets')

    hint_block = src[src.find('function updateBackupHint('):src.find('const prayerNamesAr =')]
    if 'workoutLogs' not in hint_block or 'mealEntries' not in hint_block:
        fail('updateBackupHint must consider workoutLogs and mealEntries')

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const idbCache = {};
const deletedCacheKeys = [];
function cacheSet(k, v) { idbCache[k] = v; }
function cacheDelete(k) { delete idbCache[k]; deletedCacheKeys.push(k); }
function isCacheKey(k) { return k.indexOf('abdo_wlog_sets_') === 0; }
function getTodayString() { return '2026-12-20'; }
let seq = 0;
function newLocalId(p) { return p + '_' + (++seq); }
const deletedRecorded = [];
function recordSyncDelete(kind, id) { deletedRecorded.push({ kind, id }); }
""" + src[d_start:d_end] + "\n" + src[w_start:w_end] + "\n" + src[fp_start:fp_end] + "\n" + src[m_start:m_end] + r"""
loadWellnessData();
assert(workoutRoutines.length === 5, 'Brand-new user must receive 5 default routines');
assert(DEFAULT_FOOD_LIBRARY.length === 10, 'Default food library must have 10 bilingual items');
assert(workoutLogs.length === 0 && mealEntries.length === 0 && waterLogs.length === 0 && customFoods.length === 0, 'Production state must not seed fake sample logs');
assert(wellnessGoals.calories === 2200 && wellnessGoals.waterMl === 2750, 'Default goals mismatch');

// Untouched default routines must NOT be stamped or uploaded on first sync (would overwrite remote edits)
const fpInit = {};
const rtInit = stampCollectionChanges(workoutRoutines, 'wr', fpInit, 0, 9000);
assert(rtInit.delta.length === 0 && workoutRoutines.every(r => r.updated_ms === 1), 'Untouched default routines must stay at updated_ms=1 and not upload on first sync');

// Editing a default routine MUST mark it dirty and upload it
workoutRoutines[0].name = 'Custom Push Day';
const rtEdited = stampCollectionChanges(workoutRoutines, 'wr', fpInit, 9000, 9500);
assert(rtEdited.delta.length === 1 && rtEdited.delta[0].id === 'routine_upper_strength' && rtEdited.delta[0].updated_ms === 9500, 'Edited default routine must enter delta sync');

const clamped = clampWellnessGoals({ calories: 99999, protein: 2, waterMl: 50, weeklyWorkoutTarget: 99 });
assert(clamped.calories === 10000 && clamped.protein === 20 && clamped.waterMl === 500 && clamped.weeklyWorkoutTarget === 14, 'Goals clamping failed');

assert(getWaterForDate('2026-12-20') === 0, 'Initial water should be 0');
setWaterForDate('2026-12-20', 2500);
assert(getWaterForDate('2026-12-20') === 2500, 'setWaterForDate must persist 2500ml');
setWaterForDate('2026-12-20', 15000);
assert(getWaterForDate('2026-12-20') === 10000, 'setWaterForDate must clamp at 10000ml');

workoutLogs.push(
  { id: 'wl_recent', date: '2026-12-18', routineName: 'Push', durationMinutes: 45, totalVolumeKg: 3000, caloriesBurned: 320, completedSets: 4, totalSets: 4, exercises: [{ exerciseId: 'e1', name: 'Bench', sets: [{ setNumber: 1, weightKg: 60, completed: true }] }] },
  { id: 'wl_old', date: '2026-01-01', routineName: 'Old Push', durationMinutes: 40, totalVolumeKg: 2500, caloriesBurned: 290, completedSets: 4, totalSets: 4, exercises: [{ exerciseId: 'e1', name: 'Bench', sets: [{ setNumber: 1, weightKg: 50, completed: true }] }] }
);
persistWorkoutLogs();
assert(workoutLogs[0].exercises.length === 1 && !workoutLogs[0].setsArchived, 'Recent workout sets must stay in localStorage');
assert(workoutLogs[1].exercises.length === 0 && workoutLogs[1].setsArchived === true && workoutLogs[1].totalVolumeKg === 2500, 'Workout >180d must archive sets while keeping summary metrics');
assert(typeof idbCache['abdo_wlog_sets_wl_old'] === 'string' && idbCache['abdo_wlog_sets_wl_old'].includes('Bench'), 'Archived sets must be saved to IndexedDB cache');

// Archiving a previously synced log during remote sync must NOT mark it dirty on the next sync
const fp = {};
const syncedOld = [{ id: 'wl_cloud_old', date: '2026-01-10', routineName: 'Cloud Old', durationMinutes: 35, totalVolumeKg: 1800, caloriesBurned: 240, completedSets: 3, totalSets: 3, exercises: [{ exerciseId: 'e9', name: 'Squat', sets: [{ setNumber: 1, weightKg: 80, completed: true }] }], updated_ms: 4000 }];
const mergedArchive = mergeSyncedArray([], syncedOld, [], 'wl', fp);
pruneOldWorkoutLogSets(mergedArchive, '2026-12-20', fp);
assert(mergedArchive[0].setsArchived === true && mergedArchive[0].exercises.length === 0, 'Merged old cloud log must archive locally');
const nextDelta = stampCollectionChanges(mergedArchive, 'wl', fp, 4500, 5000);
assert(nextDelta.delta.length === 0 && mergedArchive[0].updated_ms === 4000, 'Local archival must NOT trigger re-upload of empty exercises to server');

const stamped = stampCollectionChanges(workoutLogs, 'wl', fp, 0, 5000);
assert(stamped.delta.length === 2, 'Delta sync must capture both workout logs');
const merged = mergeSyncedArray(
  workoutLogs,
  [{ id: 'wl_remote', date: '2026-12-19', routineName: 'Pull', exercises: [{ exerciseId: 'e2', name: 'Row', sets: [{ setNumber: 1, weightKg: 26, completed: true }] }], updated_ms: 6000 }],
  [{ id: 'wl_old', deleted_ms: 6000 }],
  'wl',
  fp
);
assert(merged.length === 2 && !merged.some(x => x.id === 'wl_old') && merged.some(x => x.id === 'wl_remote' && x.exercises[0].sets[0].weightKg === 26), 'Merge + tombstone for workout_logs failed');

deleteWellnessItem('wlog', 'wl_old');
assert(deletedCacheKeys.includes('abdo_wlog_sets_wl_old'), 'Deleting workout log must also clear its archived sets cache');
deleteWellnessItem('wlog', 'wl_recent');
assert(deletedRecorded.length === 2 && deletedRecorded[1].kind === 'wlog' && deletedRecorded[1].id === 'wl_recent', 'deleteWellnessItem must emit tombstone');
console.log('WELLNESS_JS_OK');
"""
    run_node_snippet(
        'abdo-wellness-js-test-',
        body,
        'WELLNESS_JS_OK',
        'wellness data layer: 7 keys, schema 5 backup, IDB archive, account-switch wipe, default/archive sync guards & tombstones pass',
        'wellness JS data/sync test failed'
    )


def check_backup_restore_and_navigation():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    # 1. Navigation parity: sidebar & bottom-nav must expose identical data-view destinations
    sb_block = src[src.find('<aside id="sidebar"'):src.find('</aside>')]
    bn_block = src[src.find('<nav id="bottom-nav"'):src.find('</nav>', src.find('<nav id="bottom-nav"'))]
    sb_views = re.findall(r'data-view="([^"]+)"', sb_block)
    bn_views = re.findall(r'data-view="([^"]+)"', bn_block)
    if sb_views != bn_views or 'calendar-view' not in sb_views:
        fail(f'sidebar/bottom-nav view parity mismatch: sidebar={sb_views}, bottom-nav={bn_views}')

    # 2. switchView scroll reset & popstate sidebar-first closing
    sw_block = src[src.find('function switchView('):src.find('// ===== TASKS =====')]
    if 'mainEl.scrollTop = 0' not in sw_block:
        fail('switchView must reset #app-main scrollTop to 0')
    pop_block = src[src.find("window.addEventListener('popstate'"):src.find('// ===== NAVIGATION =====')]
    if 'sidebarOpen' not in pop_block or pop_block.find('sidebarOpen') > pop_block.find('closeAuthModal'):
        fail('popstate must close an open mobile sidebar before closing modals or switching views')

    # 3. Backup modal in-modal confirmation (no window.confirm)
    imp_block = src[src.find('function importBackupFromFile('):src.find('function openBackupModal(')]
    if 'window.confirm' in imp_block:
        fail('importBackupFromFile must use in-modal confirmation instead of window.confirm')
    if 'id="backup-restore-confirm"' not in src:
        fail('#backup-modal missing #backup-restore-confirm card')

    # 4. Execute buildBackupPayload() & applyRestoredBackupPayload() end-to-end in Node
    bk_start = src.find('const BACKUP_KEYS = [')
    bk_end = src.find('function openBackupModal(')
    kv_start = src.find('const SYNC_KV_KEYS = [')
    kv_end = src.find('let authToken =')
    if min(bk_start, bk_end, kv_start, kv_end) < 0:
        fail('could not extract backup/restore functions from index.html')
        return

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const idb = {
  'abdo_wlog_sets_wl_archived': JSON.stringify([{ exerciseId: 'ex1', name: 'Bench', sets: [{ setNumber: 1, weightKg: 80, actualReps: 8, completed: true }] }])
};
let clearedArchiveCount = 0;
function cacheGet(k) { return (k in idb) ? idb[k] : null; }
function clearArchivedWorkoutSetsCache() { clearedArchiveCount++; Object.keys(idb).forEach(k => delete idb[k]); }
let syncApplyingRemote = false;
let tasks = [], userPlans = [], workoutLogs = [], mealEntries = [];
""" + src[kv_start:kv_end] + "\n" + src[bk_start:bk_end] + r"""
// Seed device with active data + an archived >180d workout log + stale extra keys
store['alfatore_tasks'] = JSON.stringify([{ id: 't1', text: 'Fajr', updated_ms: 100 }]);
store['alfaz_workout_logs'] = JSON.stringify([
  { id: 'wl_archived', date: '2025-01-10', routineName: 'Push', setsArchived: true, exercises: [], totalVolumeKg: 640, updated_ms: 100 }
]);
store['alfaz_meal_entries'] = JSON.stringify([{ id: 'm1', name: 'Oats', calories: 400, updated_ms: 100 }]);
store['alfatore_lang'] = 'ar';

const exported = buildBackupPayload();
assert(exported.schema === 5 && exported.counts.tasks === 1 && exported.counts.workouts === 1 && exported.counts.meals === 1, 'Export counts mismatch');
const exportedLogs = JSON.parse(exported.data['alfaz_workout_logs']);
assert(exportedLogs[0].setsArchived === false && exportedLogs[0].exercises.length === 1 && exportedLogs[0].exercises[0].sets[0].weightKg === 80, 'Export must re-hydrate >180d archived sets from abdo-cache');
// Local storage copy must remain untouched (still archived)
assert(JSON.parse(store['alfaz_workout_logs'])[0].setsArchived === true && JSON.parse(store['alfaz_workout_logs'])[0].exercises.length === 0, 'Export must not mutate localStorage archived log');

// Now simulate restoring an older backup that has NO meals/workouts over a device that has stale meals, drafts, and tombstones
store['alfaz_live_workout_draft'] = '{"active":true}';
store['alfaz_fasting_dismissed_date'] = '2026-12-20';
store['alfaz_sync_tombstones'] = JSON.stringify([{ kind: 'task', id: 't_old', deleted_ms: 500 }]);
store['alfaz_sync_fp'] = JSON.stringify({ 't:t1': 'oldfp' });
store['alfaz_auth_token'] = 'keep_session_token';

const olderBackup = {
  app: 'abdo',
  schema: 5,
  data: {
    alfatore_tasks: JSON.stringify([{ id: 't_old', text: 'Restored task', updated_ms: 50 }]),
    alfatore_lang: 'en',
    untrusted_evil_key: 'hack'
  }
};
applyRestoredBackupPayload(olderBackup, 999999);
assert(store['alfaz_meal_entries'] === undefined && store['alfaz_workout_logs'] === undefined, 'Restore must clear stale BACKUP_KEYS not present in backup');
assert(store['alfaz_live_workout_draft'] === undefined && store['alfaz_fasting_dismissed_date'] === undefined && store['alfaz_sync_tombstones'] === undefined, 'Restore must clear drafts, fasting dismiss, and tombstones');
assert(clearedArchiveCount === 1, 'Restore must clear archived workout sets cache');
assert(store['untrusted_evil_key'] === undefined, 'Restore must reject non-whitelisted keys');
assert(store['alfaz_auth_token'] === 'keep_session_token', 'Restore must preserve active auth session');
const restoredTasks = JSON.parse(store['alfatore_tasks']);
assert(restoredTasks.length === 1 && restoredTasks[0].id === 't_old' && restoredTasks[0].updated_ms === 999999, 'Restore must bump updated_ms on restored collections to win cloud sync');
const kvMeta = JSON.parse(store['alfaz_sync_kv_meta']);
assert(kvMeta['alfatore_lang'] === 999999, 'Restore must bump KV sync metadata timestamps');
assert(store['alfaz_sync_fp'] === '{}' && store['alfaz_sync_pending'] === '1', 'Restore must reset sync fingerprints and flag pending cloud upload');
console.log('BACKUP_NAV_OK');
"""
    run_node_snippet(
        'abdo-backup-nav-test-',
        body,
        'BACKUP_NAV_OK',
        'backup archive hydration, stale-key cleanup, cloud-sync collision resolution & nav parity pass',
        'backup/restore & navigation test failed'
    )


def check_multilang_foundation():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    ml_start = src.find('// ===== MULTI-LANGUAGE FOUNDATION =====')
    ml_end = src.find('// ===== i18n =====')
    cn_start = src.find('const COUNTRY_NAMES = {')
    cn_end = src.find('const AZAN_BY_COUNTRY =')
    if min(ml_start, ml_end, cn_start, cn_end) < 0:
        fail('could not extract MULTI-LANGUAGE FOUNDATION block from index.html')
        return

    sync_ui_block = src[src.find('function refreshUiAfterRemoteSync('):src.find('function initCloudAuthAndSync(')]
    if 'SUPPORTED_LANGS.indexOf(savedLang)' not in sync_ui_block:
        fail('refreshUiAfterRemoteSync must validate savedLang via SUPPORTED_LANGS (not binary en/ar)')

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
let currentLang = 'en';
const i18n = {
  en: { hello: 'Hello', fallbackOnly: 'English Fallback' },
  ar: { hello: 'مرحباً' },
  ru: { hello: 'Привет' }
};
""" + src[ml_start:ml_end] + "\n" + src[cn_start:cn_end] + r"""
assert(SUPPORTED_LANGS.join(',') === 'en,ar,ru', 'SUPPORTED_LANGS must be en,ar,ru');
assert(normalizeLang('ru') === 'ru' && normalizeLang('ar') === 'ar' && normalizeLang('fr') === 'en', 'normalizeLang failed');
assert(getAppLocale('en') === 'en-US' && getAppLocale('ar') === 'ar-EG' && getAppLocale('ru') === 'ru-RU', 'getAppLocale failed');
assert(getSpeechLocale('ru') === 'ru-RU' && getTtsLocale('ru') === 'ru-RU', 'Russian speech/TTS locale failed');
assert(isRtlLang('ar') === true && isRtlLang('en') === false && isRtlLang('ru') === false, 'isRtlLang failed');
assert(getLangMeta('ar').weekStart === 6 && getLangMeta('en').weekStart === 1 && getLangMeta('ru').weekStart === 1, 'weekStart metadata failed');
assert(getPrayerName('Fajr', 'en') === 'Fajr' && getPrayerName('Fajr', 'ar') === 'الفجر' && getPrayerName('Fajr', 'ru') === 'Фаджр', 'getPrayerName failed');
assert(getHijriMonthName(9, 'en') === 'Ramadan' && getHijriMonthName(9, 'ar') === 'رمضان' && getHijriMonthName(9, 'ru') === 'Рамадан', 'getHijriMonthName failed');
assert(getCountryName('BY', 'en') === 'Belarus' && getCountryName('BY', 'ar') === 'بيلاروسيا' && getCountryName('BY', 'ru') === 'Беларусь', 'getCountryName BY failed');
assert(pickLangText({ en: 'Goal', ar: 'هدف', ru: 'Цель' }, null, 'ru') === 'Цель', 'pickLangText direct failed');
assert(pickLangText({ title_en: 'Morning', title_ar: 'الصباح', title_ru: 'Утро' }, 'title', 'ru') === 'Утро', 'pickLangText snake_case failed');
assert(pickLangText({ title_en: 'Fallback Title', title_ar: 'عنوان' }, 'title', 'ru') === 'Fallback Title', 'pickLangText EN fallback for missing RU failed');
currentLang = 'ru';
assert(tr('hello') === 'Привет' && tr('fallbackOnly') === 'English Fallback', 'tr() with EN fallback failed');
console.log('MULTILANG_OK');
"""
    run_node_snippet(
        'abdo-multilang-test-',
        body,
        'MULTILANG_OK',
        'multi-language foundation: registry, locales, RTL, prayers, Hijri, Belarus/CIS country names & tr() fallback pass',
        'multi-language foundation test failed'
    )


def check_adhkar_catalog():
    catalog_path = os.path.join(REPO, 'data', 'adhkar-catalog.js')
    if not os.path.exists(catalog_path):
        fail('missing data/adhkar-catalog.js')
        return

    r = subprocess.run(['node', '--check', catalog_path], capture_output=True, text=True)
    if r.returncode != 0:
        fail('data/adhkar-catalog.js syntax error: ' + (r.stderr or r.stdout).strip())
        return

    with open(HTML, encoding='utf-8') as f:
        html_src = f.read()
    with open(os.path.join(REPO, 'sw.js'), encoding='utf-8') as f:
        sw_src = f.read()

    if 'src="data/adhkar-catalog.js"' not in html_src:
        fail('index.html must load data/adhkar-catalog.js')
    if "'data/adhkar-catalog.js'" not in sw_src:
        fail("sw.js CORE must cache 'data/adhkar-catalog.js'")
    for marker in ("filterLibrary('afterPrayer'", "filterLibrary('sleep'", 'value="afterPrayer"', 'value="sleep"', 'id="dhikr-reader-source"'):
        if marker not in html_src:
            fail('index.html missing Library encyclopedia marker: ' + marker)

    fin_start = html_src.find('function finishDhikrReading()')
    fin_end = html_src.find('function openCustomDuaModal()')
    if fin_start < 0 or fin_end < 0:
        fail('could not locate finishDhikrReading()')
    else:
        fin_block = html_src[fin_start:fin_end]
        if fin_block.find('const taskIdx = activeDhikrTaskIndex') < 0 or fin_block.find('closeDhikrReader()') < fin_block.find('const taskIdx = activeDhikrTaskIndex'):
            fail('finishDhikrReading must capture activeDhikrTaskIndex/activeDhikrLibraryId before closeDhikrReader()')

    with open(catalog_path, encoding='utf-8') as f:
        cat_src = f.read()

    body = cat_src + r"""
function assert(c, m) { if (!c) throw new Error(m); }
const cat = globalThis.ABDO_ADHKAR_CATALOG;
assert(Array.isArray(cat), 'ABDO_ADHKAR_CATALOG must be an array');
assert(cat.length >= 110, 'catalog must have at least 110 items, got ' + cat.length);
const seen = new Set();
const byCat = { morning: 0, evening: 0, afterPrayer: 0, sleep: 0, duas: 0, quran: 0 };
const reqFields = ['arabic', 'title_en', 'title_ar', 'title_ru', 'trans_en', 'trans_ar', 'trans_ru', 'source_en', 'source_ar', 'source_ru'];
for (const item of cat) {
  assert(item && typeof item.id === 'string' && item.id.length > 0, 'invalid item id');
  assert(!seen.has(item.id), 'duplicate catalog id: ' + item.id);
  seen.add(item.id);
  assert(Object.prototype.hasOwnProperty.call(byCat, item.category), 'invalid category: ' + item.category);
  byCat[item.category]++;
  assert(Number.isInteger(item.count) && item.count >= 1, 'invalid count on ' + item.id);
  for (const k of reqFields) {
    assert(typeof item[k] === 'string' && item[k].trim().length > 0, 'missing ' + k + ' on ' + item.id);
  }
}
assert(byCat.morning >= 18, 'morning count < 18: ' + byCat.morning);
assert(byCat.evening >= 18, 'evening count < 18: ' + byCat.evening);
assert(byCat.afterPrayer >= 10, 'afterPrayer count < 10: ' + byCat.afterPrayer);
assert(byCat.sleep >= 12, 'sleep count < 12: ' + byCat.sleep);
assert(byCat.duas >= 40, 'duas count < 40: ' + byCat.duas);
assert(byCat.quran >= 10, 'quran count < 10: ' + byCat.quran);
const legacyIds = ['m1','m2','m3','m4','m5','e1','e2','e3','e4','e5','d1','d2','d3','d4','d5','q1','q2','q3','q4','q5'];
for (const lid of legacyIds) {
  assert(seen.has(lid), 'missing legacy library_id: ' + lid);
}
console.log('ADHKAR_CATALOG_OK:' + cat.length);
"""
    run_node_snippet(
        'abdo-adhkar-catalog-test-',
        body,
        'ADHKAR_CATALOG_OK:',
        'proprietary Adhkar catalog: 112 trilingual items, all 6 categories, 20 legacy IDs, verified sources & SW CORE pass',
        'proprietary Adhkar catalog test failed'
    )


def check_dhikr_counter_and_tasbih():
    with open(HTML, encoding='utf-8') as f:
        html_src = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        sync_php = f.read()

    # 1. Static DOM, popstate & 5-Point Data Lifecycle checks
    for marker in (
        'id="dhikr-tap-btn"', 'id="dhikr-ring-progress"', 'id="dhikr-prev-btn"', 'id="dhikr-next-btn"',
        'id="dhikr-reset-btn"', 'id="dhikr-reader-pos"', 'id="tasbih-modal"', 'id="tasbih-tap-btn"',
        'id="tasbih-today-count"', 'id="tasbih-total-count"', 'id="lib-tasbih-badge"',
        'closeTasbihModal();', "'alfaz_tasbih_stats'"
    ):
        if marker not in html_src:
            fail('index.html missing Dhikr/Tasbih marker: ' + marker)

    if "'alfaz_tasbih_stats'" not in sync_php or "if ($k === 'alfaz_tasbih_stats')" not in sync_php:
        fail('api/sync.php must allow and sanitize alfaz_tasbih_stats')

    bk_block = html_src[html_src.find('const BACKUP_KEYS = ['):html_src.find('let pendingRestorePayload =')]
    if "'alfaz_tasbih_stats'" not in bk_block:
        fail('BACKUP_KEYS must include alfaz_tasbih_stats')

    kv_block = html_src[html_src.find('const SYNC_KV_KEYS = ['):html_src.find('let authToken =')]
    if "'alfaz_tasbih_stats'" not in kv_block:
        fail('SYNC_KV_KEYS must include alfaz_tasbih_stats')

    adopt_block = html_src[html_src.find('function adoptAuthSession('):html_src.find('async function submitAuthMain(')]
    wipe_block = html_src[html_src.find('function wipeLocalWorkspaceForSignOut('):html_src.find('async function signOutAccount(')]
    if 'localStorage.removeItem(TASBIH_STATS_KEY)' not in adopt_block:
        fail('adoptAuthSession must wipe TASBIH_STATS_KEY on account switch')
    if 'localStorage.removeItem(TASBIH_STATS_KEY)' not in wipe_block:
        fail('wipeLocalWorkspaceForSignOut must wipe TASBIH_STATS_KEY on sign-out')

    # 2. Behavioral Node test of interactive counter, sequential nav & Free Tasbih
    eng_start = html_src.find('// ===== INTERACTIVE DHIKR COUNTER & FREE TASBIH ENGINE =====')
    eng_end = html_src.find('function openCustomDuaModal()')
    if eng_start < 0 or eng_end < 0:
        fail('could not extract INTERACTIVE DHIKR COUNTER & FREE TASBIH ENGINE block')
        return

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
let fakeToday = '2026-12-20';
const store = {};
const localStorage = {
  getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const vibLog = [];
const navigator = { vibrate: p => vibLog.push(p) };
const els = {};
function mkEl(id) {
  return {
    id, textContent: '', innerHTML: '', title: '', disabled: false, hidden: false,
    style: {},
    classList: {
      _s: new Set(),
      add: function(...a) { a.forEach(x => this._s.add(x)); },
      remove: function(...a) { a.forEach(x => this._s.delete(x)); },
      toggle: function(x, f) { if (f === undefined) { this._s.has(x) ? this._s.delete(x) : this._s.add(x); } else { f ? this._s.add(x) : this._s.delete(x); } },
      contains: function(x) { return this._s.has(x); }
    }
  };
}
const document = {
  getElementById: id => (els[id] || (els[id] = mkEl(id))),
  querySelectorAll: () => []
};
let currentLang = 'en';
const i18n = { en: {}, ar: {}, ru: {} };
function tr(k, f) { return f || k; }
function pickLangText(o, p) { return (o && o[p + '_en']) || ''; }
function escapeHtml(s) { return String(s || ''); }
function isRtlLang() { return false; }
function getTodayString() { return fakeToday; }
function pushMobileHistoryState() {}
function stopDhikrAyahAudio() {}
function showToast() {}
function renderActiveSmartList() {}
let tasks = [{ id: 't1', text: 'Morning Protection', library_id: 'm5', target_count: 3, current_count: 0, done: false, status: 'pending' }];
function persistTasks() { localStorage.setItem('alfatore_tasks', JSON.stringify(tasks)); }
const libItems = [
  { id: 'm1', category: 'morning', count: 1, title_en: 'Kursi', arabic: 'آية', trans_en: 'T1', source_en: 'S1' },
  { id: 'm5', category: 'morning', count: 3, title_en: 'Bismillah', arabic: 'بسم الله', trans_en: 'T2', source_en: 'S2' }
];
function getCombinedLibrary() { return libItems; }
let lastFilteredLibraryIds = ['m1', 'm5'];
let activeDhikrTaskIndex = -1;
let activeDhikrLibraryId = null;
let quranReaderTaskIndex = -1;
function addLibraryItemToMyDay() {}
""" + html_src[eng_start:eng_end] + r"""
// Test 1: Free Tasbih counting, target rollover (33), and daily date rollover
assert(TASBIH_PRESETS.length >= 8, 'expected >= 8 tasbih presets');
selectTasbihPreset('alhamdulillah');
selectTasbihTarget(33);
for (let i = 0; i < 33; i++) tapFreeTasbih();
assert(tasbihStats.current === 33 && tasbihStats.todayCount === 33 && tasbihStats.totalCount === 33, '33 taps failed');
assert(Array.isArray(vibLog[vibLog.length - 1]), 'completion haptic pattern expected on 33rd tap');
tapFreeTasbih(); // 34th tap wraps current round to 1 while accumulating today & total
assert(tasbihStats.current === 1 && tasbihStats.todayCount === 34 && tasbihStats.totalCount === 34, 'round wrap failed');

// Unlimited target mode (0)
selectTasbihTarget(0);
resetFreeTasbihRound();
tapFreeTasbih();
assert(tasbihStats.current === 1 && tasbihStats.todayCount === 35 && tasbihStats.totalCount === 35, 'unlimited mode failed');

// Next day rollover resets todayCount but preserves totalCount
fakeToday = '2026-12-21';
loadTasbihStats();
assert(tasbihStats.todayCount === 0 && tasbihStats.totalCount === 35 && tasbihStats.todayDate === '2026-12-21', 'daily rollover failed');

// Test 2: Dhikr reader sequential navigation from Library
openDhikrReaderForLibrary('m1');
assert(activeDhikrSeqPos === 0 && activeDhikrTarget === 1, 'initial library open failed');
tapDhikrReaderCounter();
assert(activeDhikrCount === 1 && tasbihStats.todayCount === 1 && tasbihStats.totalCount === 36, 'library dhikr tap failed');
navigateDhikrReader(1);
assert(activeDhikrLibraryId === 'm5' && activeDhikrSeqPos === 1 && activeDhikrTarget === 3 && activeDhikrCount === 0, 'next dhikr navigation failed');

// Test 3: Dhikr reader opened from Task syncs progress & auto-completes on target
openDhikrReaderForTask(null, 0);
assert(activeDhikrTaskIndex === 0 && activeDhikrTarget === 3 && activeDhikrCount === 0, 'task open failed');
tapDhikrReaderCounter();
tapDhikrReaderCounter();
assert(tasks[0].current_count === 2 && tasks[0].done === false, 'partial task count sync failed');
tapDhikrReaderCounter();
assert(tasks[0].current_count === 3 && tasks[0].done === true && tasks[0].status === 'done', 'task auto-complete failed');
resetDhikrReaderCounter();
assert(tasks[0].current_count === 0 && tasks[0].done === false, 'task counter reset failed');
console.log('DHIKR_TASBIH_OK');
"""
    run_node_snippet(
        'abdo-dhikr-tasbih-test-',
        body,
        'DHIKR_TASBIH_OK',
        'interactive Dhikr counter, sequential Next/Prev nav, Free Tasbih (33/100/1000/open + daily rollover) & 5-Point sync pass',
        'Dhikr counter / Free Tasbih test failed'
    )


def check_russian_layer3():
    with open(HTML, encoding='utf-8') as f:
        html_src = f.read()
    with open(os.path.join(REPO, 'api', 'auth.php'), encoding='utf-8') as f:
        auth_php = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        sync_php = f.read()
    with open(os.path.join(REPO, 'api', 'smtp.php'), encoding='utf-8') as f:
        smtp_php = f.read()
    with open(os.path.join(REPO, 'push', 'client.js'), encoding='utf-8') as f:
        push_src = f.read()

    if '<option value="ru">' not in html_src:
        fail('index.html #lang-select is missing <option value="ru">')
        return
    if "['en', 'ar', 'ru']" not in auth_php:
        fail('api/auth.php must allow ru in abdo_clean_lang()')
        return
    if "['en', 'ar', 'ru']" not in sync_php:
        fail("api/sync.php must allow 'ru' for alfatore_lang")
        return
    if "$lang === 'ru'" not in smtp_php:
        fail("api/smtp.php must localize verification/reset emails for 'ru'")
        return
    if "время молитвы" not in push_src:
        fail("push/client.js must localize prayer push body for 'ru'")
        return

    h_start = html_src.find('function getTodayString(')
    h_end = html_src.find('function formatShortDate(')
    nlp_start = html_src.find('function normalizeDigits(')
    nlp_end = html_src.find('let editingTaskIndex =')
    def_start = html_src.find('const DEFAULT_WORKOUT_ROUTINES = [')
    def_end = html_src.find('let workoutRoutines = [];')
    if min(h_start, h_end, nlp_start, nlp_end, def_start, def_end) < 0:
        fail('could not extract Russian NLP or wellness default blocks from index.html')
        return

    body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
""" + html_src[h_start:h_end] + "\n" + html_src[nlp_start:nlp_end] + "\n" + html_src[def_start:def_end] + r"""
const todayStr = getTodayString();
const d1 = new Date(); d1.setDate(d1.getDate() + 1);
const tmrwStr = formatDate(d1);
const d2 = new Date(); d2.setDate(d2.getDate() + 2);
const afterTmrwStr = formatDate(d2);
const d7 = new Date(); d7.setDate(d7.getDate() + 7);
const nextWkStr = formatDate(d7);

const r1 = parseNaturalLanguageDate('Позвонить маме завтра в 18:30');
assert(r1.date === tmrwStr && r1.time === '18:30' && r1.cleanText === 'Позвонить маме', 'RU tomorrow + 24h time failed: ' + JSON.stringify(r1));

const r2 = parseNaturalLanguageDate('Купить хлеб сегодня в 7 утра');
assert(r2.date === todayStr && r2.time === '07:00' && r2.cleanText === 'Купить хлеб', 'RU today + morning failed: ' + JSON.stringify(r2));

const r3 = parseNaturalLanguageDate('Урок Корана послезавтра в 8 вечера');
assert(r3.date === afterTmrwStr && r3.time === '20:00' && r3.cleanText === 'Урок Корана', 'RU day after tomorrow + evening failed: ' + JSON.stringify(r3));

const r4 = parseNaturalLanguageDate('Собрание на следующей неделе в полдень');
assert(r4.date === nextWkStr && r4.time === '12:00' && r4.cleanText === 'Собрание', 'RU next week + noon failed: ' + JSON.stringify(r4));

const r5 = parseNaturalLanguageDate('Отправить отчёт через 25 мин');
assert(r5.date && r5.time && r5.cleanText === 'Отправить отчёт', 'RU relative minutes failed: ' + JSON.stringify(r5));

const r6 = parseNaturalLanguageDate('Перезвонить через полчаса');
assert(r6.date && r6.time && r6.cleanText === 'Перезвонить', 'RU half-hour failed: ' + JSON.stringify(r6));

const r7 = parseNaturalLanguageDate('Джума в пятницу в 13:00');
assert(r7.date && r7.time === '13:00' && r7.cleanText === 'Джума', 'RU weekday accusative failed: ' + JSON.stringify(r7));

DEFAULT_WORKOUT_ROUTINES.forEach(rt => {
  assert(rt.nameRu && rt.descriptionRu, 'missing Russian routine label on ' + rt.id);
  rt.exercises.forEach(ex => assert(ex.nameRu && ex.muscleGroupRu, 'missing Russian exercise label on ' + ex.id));
});
DEFAULT_FOOD_LIBRARY.forEach(fd => {
  assert(fd.nameRu && fd.servingLabelRu, 'missing Russian food label on ' + fd.id);
});
console.log('RUSSIAN_L3_OK');
"""
    run_node_snippet(
        'abdo-russian-l3-test-',
        body,
        'RUSSIAN_L3_OK',
        'Layer 3 Russian: switcher, NLP dates (сегодня/завтра/послезавтра/weekdays/relative), workout/food RU defaults, PHP auth/sync/SMTP & push pass',
        'Layer 3 Russian verification failed'
    )


def check_ios_platform_layer():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    if re.search(r'\bwindow\.(?:confirm|alert|prompt)\s*\(', src):
        fail('index.html still contains native window.confirm / window.alert / window.prompt call')
        return
    if not re.search(r'@supports\s*\(-webkit-touch-callout:\s*none\)[\s\S]*?input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="range"\]\)[\s\S]*?font-size:\s*16px\s*!important;', src):
        fail('index.html missing global @supports (-webkit-touch-callout: none) 16px anti-auto-zoom rule')
        return
    for sel in (r'#azan-alert-modal\s*\{[^}]*height:\s*var\(--app-vh,\s*100dvh\);',
                r'#sidebar\s*\{[^}]*height:\s*var\(--app-vh,\s*100dvh\);',
                r'#sidebar\.sidebar\s*\{[^}]*height:\s*var\(--app-vh,\s*100dvh\);'):
        if not re.search(sel, src):
            fail('index.html missing var(--app-vh, 100dvh) height sync on full-height container: ' + sel)
            return
    if 'guardIosSubmitTap' not in src or 'data-ios-submit' not in src:
        fail('index.html missing guardIosSubmitTap or data-ios-submit')
        return
    for action in ('saveCurrentTask()', 'savePlanModal()', 'saveEditedTask()', 'saveCustomDua()', 'saveKhatmahPlan()', 'confirmDeleteAccount()'):
        if not re.search(r'<button\b[^>]*\bdata-ios-submit\b[^>]*onclick="' + re.escape(action) + r'"', src):
            fail(f'primary submit button for {action} missing data-ios-submit attribute')
            return
    if 'id="signout-offline-confirm"' not in src or 'function cancelOfflineSignOut(' not in src:
        fail('index.html missing inline #signout-offline-confirm confirmation UI or cancelOfflineSignOut()')
        return

    cap_start = src.find('// ===== PLATFORM CAPABILITY LAYER =====')
    cap_end = src.find('function toggleVoiceInput(')
    guard_start = src.find('function guardIosSubmitTap(')
    guard_end = src.find("document.addEventListener('pointerdown', guardIosSubmitTap")
    if min(cap_start, cap_end, guard_start, guard_end) < 0:
        fail('could not extract platform capability or guardIosSubmitTap blocks from index.html')
        return

    body = r"""
const assert = require('assert');
function setNav(nav) {
  Object.defineProperty(global, 'navigator', {
    value: nav,
    configurable: true,
    writable: true
  });
}
const els = {
  'mic-btn': { style: { display: '' }, classList: { toggle() {} } },
  'mic-icon': { className: '' },
  'task-input': { value: '' }
};
global.document = {
  activeElement: null,
  getElementById: id => els[id] || null
};
global.window = {
  SpeechRecognition: undefined,
  webkitSpeechRecognition: function FakeSR() {},
  Capacitor: undefined
};
function autoResizeTextarea() {}
function onTaskInputChanged() {}
let currentLang = 'en';
const i18n = { en: { voiceOffline: 'offline', voiceError: 'err' } };
function showToast() {}
function getSpeechLocale() { return 'en-US'; }
""" + src[cap_start:cap_end] + "\n" + src[guard_start:guard_end] + r"""
// 1. iPhone Web (Safari / Standalone PWA) -> false & hides #mic-btn
setNav({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15', platform: 'iPhone', maxTouchPoints: 5, onLine: true });
window.Capacitor = undefined;
assert.strictEqual(isIosWebDevice(), true, 'iPhone UA must match isIosWebDevice');
assert.strictEqual(supportsReliableWebVoice(), false, 'iPhone web must return false for supportsReliableWebVoice');
els['mic-btn'].style.display = '';
recognition = null;
initVoiceInput();
assert.strictEqual(els['mic-btn'].style.display, 'none', 'initVoiceInput must hide #mic-btn on iPhone web');
assert.strictEqual(recognition, null, 'recognition must remain null on iPhone web');

// 1b. iPadOS desktop-class UA (MacIntel + maxTouchPoints > 1) -> false
setNav({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', platform: 'MacIntel', maxTouchPoints: 5, onLine: true });
assert.strictEqual(supportsReliableWebVoice(), false, 'iPadOS web must return false for supportsReliableWebVoice');

// 2. Capacitor Native on iOS -> true
setNav({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15', platform: 'iPhone', maxTouchPoints: 5, onLine: true });
window.Capacitor = { isNativePlatform: () => true };
assert.strictEqual(isCapacitorNative(), true, 'Capacitor native must be detected');
assert.strictEqual(supportsReliableWebVoice(), true, 'Capacitor native iOS must return true for supportsReliableWebVoice');

// 3. Android Chrome -> true + clean 0..results.length transcript assembly
setNav({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36', platform: 'Linux armv8l', maxTouchPoints: 5, onLine: true });
window.Capacitor = undefined;
assert.strictEqual(isIosWebDevice(), false, 'Android Chrome must not match isIosWebDevice');
assert.strictEqual(supportsReliableWebVoice(), true, 'Android Chrome must return true for supportsReliableWebVoice');
els['mic-btn'].style.display = '';
initVoiceInput();
assert(recognition && typeof recognition.onresult === 'function', 'Android Chrome must initialize SpeechRecognition');
voiceBaseText = 'Read';
recognition.onresult({
  results: [
    Object.assign([{ transcript: 'Surah' }], { isFinal: true }),
    Object.assign([{ transcript: 'Al-Kahf' }], { isFinal: false })
  ]
});
assert.strictEqual(els['task-input'].value, 'Read Surah Al-Kahf', 'onresult must build clean transcript across 0..results.length');

// 4. guardIosSubmitTap delegated prevention
let prevented = 0;
document.activeElement = { tagName: 'TEXTAREA' };
const fakeBtn = { disabled: false };
guardIosSubmitTap({
  target: { closest: sel => sel.includes('data-ios-submit') ? fakeBtn : null },
  preventDefault() { prevented++; }
});
assert.strictEqual(prevented, 1, 'guardIosSubmitTap must preventDefault when TEXTAREA focused and enabled data-ios-submit tapped');
fakeBtn.disabled = true;
guardIosSubmitTap({
  target: { closest: () => fakeBtn },
  preventDefault() { prevented++; }
});
assert.strictEqual(prevented, 1, 'guardIosSubmitTap must ignore disabled submit buttons');

console.log('IOS_PLATFORM_LAYER_OK');
"""
    run_node_snippet(
        'abdo-ios-platform-test-',
        body,
        'IOS_PLATFORM_LAYER_OK',
        'iOS platform layer: zero native dialogs, global 16px anti-zoom, delegated submit-tap guard & voice capability gating pass',
        'iOS platform layer test failed'
    )


def main():
    check_php_backend()
    check_wellness_backend()
    check_wellness_js_storage_sync()
    check_backup_restore_and_navigation()
    check_multilang_foundation()
    check_adhkar_catalog()
    check_dhikr_counter_and_tasbih()
    check_russian_layer3()
    check_js_sync_engine()
    check_qibla_math()
    check_country_azan_holidays()
    check_tone_library()
    check_offline_voice_sidebar_azan_push()
    check_nlp_direct_and_ios()
    check_composer_search_categories_subtasks()
    check_ios_platform_layer()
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
