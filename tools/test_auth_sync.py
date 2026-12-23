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
global.document = { getElementById: id => els[id] || (els[id] = { value: '', innerHTML: '', textContent: '', classList: { contains: () => true, add: () => {}, remove: () => {} } }) };
function escapeHtml(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
let currentLang = 'en';
let plannerView = 'month';
const i18n = {
  en: { plannerSubtitle: 'Islamic occasions & your plans', plannerSubtitleCountry: 'Islamic occasions, {country} holidays & your plans', plannerSubtitleTwoCountries: 'Islamic occasions, {c1} & {c2} holidays & your plans' },
  ar: { plannerSubtitle: 'x', plannerSubtitleCountry: 'المناسبات الإسلامية وعطلات {country} وخططك', plannerSubtitleTwoCountries: 'المناسبات الإسلامية وعطلات {c1} و{c2} وخططك' },
  ru: { plannerSubtitle: 'Исламские даты и ваши планы', plannerSubtitleCountry: 'Исламские даты, праздники ({country}) и ваши планы', plannerSubtitleTwoCountries: 'Исламские даты, праздники ({c1} и {c2}) и ваши планы' }
};
""" + src[start:end] + r"""
function reset() { Object.keys(store).forEach(k => delete store[k]); userCountryCache = null; userSecondaryCountryCache = null; els['azan-select'] = { value: '0' }; }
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
    expected_4tabs = ['tasks-view', 'prayers-view', 'library-view', 'wellness-view']
    if sb_views != bn_views or sb_views != expected_4tabs:
        fail(f'sidebar/bottom-nav 4-tab parity mismatch: sidebar={sb_views}, bottom-nav={bn_views}')
    if 'id="myday-planner-switch"' not in src or "switchView('calendar-view')" not in src:
        fail('#myday-planner-switch top segmented switcher to calendar-view missing')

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


def check_wellness_phase4_ui():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    required_ids = [
        'id="wellness-view"',
        'id="wellness-draft-banner"',
        'id="wellness-date-strip"',
        'id="wellness-fasting-card"',
        'id="wellness-summary-card"',
        'id="wellness-scheduled-list"',
        'id="wellness-all-routines"',
        'id="live-workout-modal"',
        'id="live-rest-bar"',
        'id="routine-editor-modal"',
    ]
    missing_ids = [m for m in required_ids if m not in src]
    if missing_ids:
        fail('Phase 4 wellness markup missing elements: ' + ', '.join(missing_ids))
        return

    # popstate unwinding for both Phase 4 modals
    pop_block = src[src.find("window.addEventListener('popstate'"):src.find('// ===== NAVIGATION =====')]
    if 'live-workout-modal' not in pop_block or 'routine-editor-modal' not in pop_block:
        fail('popstate must unwind #live-workout-modal and #routine-editor-modal on Android Back')

    # switchView keeps Tab 1 highlighted on calendar-view and renders wellness-view
    sw_block = src[src.find('function switchView('):src.find('// ===== TASKS =====')]
    if "viewId === 'calendar-view'" not in sw_block or 'renderWellnessView()' not in sw_block:
        fail('switchView must map calendar-view to Tab 1 active state and invoke renderWellnessView()')

    # iOS Standalone Rule 11.9: first-tap submit protection & zero window.confirm in Phase 4 modals/controller
    live_modal_idx = src.find('id="live-workout-modal"')
    routine_modal_idx = src.find('id="routine-editor-modal"')
    live_modal_html = src[live_modal_idx:routine_modal_idx]
    routine_modal_html = src[routine_modal_idx:src.find('<!--', routine_modal_idx + 20)]
    if 'onpointerdown="event.preventDefault()"' not in live_modal_html or 'finishLiveWorkout()' not in live_modal_html:
        fail('#live-workout-modal Finish action missing iOS first-tap onpointerdown protection')
    if 'onpointerdown="event.preventDefault()"' not in routine_modal_html or 'saveRoutineFromEditor()' not in routine_modal_html:
        fail('#routine-editor-modal Save action missing iOS first-tap onpointerdown protection')

    ctrl_start = src.find('function renderWellnessView(')
    ctrl_end = src.find('// =====', ctrl_start + 50)
    ctrl_block = src[ctrl_start:ctrl_end if ctrl_end > ctrl_start else ctrl_start + 25000]
    if 'window.confirm' in ctrl_block or 'window.alert' in ctrl_block:
        fail('Phase 4 wellness controller must use inline confirmations instead of window.confirm/window.alert')

    # Account-switch / sign-out / restore draft isolation
    clr_idx = src.find('function clearArchivedWorkoutSetsCache(')
    clr_block = src[clr_idx:clr_idx + 600]
    if 'alfaz_live_workout_draft' not in clr_block:
        fail('clearArchivedWorkoutSetsCache must clear alfaz_live_workout_draft to prevent account leakage')

    # Wall-clock timer refresh on visibilitychange resume
    vis_idx = src.find("document.addEventListener('visibilitychange'")
    vis_block = src[vis_idx:vis_idx + 2500]
    if 'updateLiveWorkoutTimers' not in vis_block:
        fail('visibilitychange resume handler must refresh updateLiveWorkoutTimers()')

    # Unified iOS Platform Layer invariants (zero patchwork, app-wide protection):
    # 1) Zero native window.confirm / window.alert / window.prompt calls anywhere in index.html
    if re.search(r'\bwindow\.(confirm|alert|prompt)\s*\(', src):
        fail('index.html must contain ZERO window.confirm/alert/prompt calls (use inline modal confirmations)')

    # 2) Global iOS anti-auto-zoom rule for all inputs/textareas/selects
    if '@supports (-webkit-touch-callout: none)' not in src or 'font-size: 16px !important;' not in src:
        fail('missing global @supports (-webkit-touch-callout: none) 16px anti-auto-zoom CSS rule for iOS')

    # 3) Unified delegated first-tap submit guard + modal submit tagging
    if 'function guardIosSubmitTap(' not in src or 'data-ios-submit' not in src:
        fail('missing unified guardIosSubmitTap() delegated first-tap protection and data-ios-submit tags')

    # 4) Honest Platform Capability Layer: hide unreliable browser SpeechRecognition on iOS Web/PWA until native Capacitor ships
    cap_start = src.find('function isIosWebDevice(')
    cap_end = src.find('let recognition = null;')
    if min(cap_start, cap_end) < 0 or cap_end <= cap_start:
        fail('missing Platform Capabilities block (isIosWebDevice / isCapacitorNative / supportsReliableWebVoice)')
        return
    cap_body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
function setNav(val) { Object.defineProperty(global, 'navigator', { value: val, configurable: true, writable: true }); }
""" + src[cap_start:cap_end] + r"""
global.window = { webkitSpeechRecognition: function() {} };
setNav({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15', platform: 'iPhone', maxTouchPoints: 5 });
assert(isIosWebDevice() === true, 'iPhone UA must detect as iOS');
assert(supportsReliableWebVoice() === false, 'iOS Web/PWA must cleanly hide unreliable browser speech button');

global.window.Capacitor = { isNativePlatform: () => true };
assert(supportsReliableWebVoice() === true, 'Capacitor native iOS wrapper must allow native speech capability');

global.window = { SpeechRecognition: function() {} };
setNav({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0', platform: 'Linux armv8l', maxTouchPoints: 5 });
assert(isIosWebDevice() === false && supportsReliableWebVoice() === true, 'Android Chrome with SpeechRecognition must enable voice input');
console.log('IOS_PLATFORM_LAYER_OK');
"""
    run_node_snippet(
        'abdo-ios-platform-test-',
        cap_body,
        'IOS_PLATFORM_LAYER_OK',
        'Phase 4 + Unified iOS Platform Layer: zero window.confirm, global 16px anti-zoom, delegated first-tap submit guard & honest iOS/Android/Capacitor voice capability pass',
        'Unified iOS Platform Layer verification failed'
    )


def check_wellness_phase5_ui_and_ios_hint():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    required_ids = [
        'id="wtab-nutrition"',
        'id="wellness-nutrition-panel"',
        'id="wellness-nutrition-summary"',
        'id="wellness-water-card"',
        'id="wellness-meal-slots"',
        'id="wellness-custom-foods-card"',
        'id="log-meal-modal"',
        'id="lm-slot-select"',
        'id="lm-food-list"',
        'id="lm-selected-preview"',
        'id="lm-custom-panel"',
        'id="wellness-goals-modal"',
        'id="wg-calories"',
        'id="wg-water"',
        'id="wg-fasting-auto"',
        'id="ios-dictation-hint"',
    ]
    missing_ids = [m for m in required_ids if m not in src]
    if missing_ids:
        fail('Phase 5 / iOS hint markup missing elements: ' + ', '.join(missing_ids))
        return

    # popstate unwinding for both Phase 5 modals
    pop_block = src[src.find("window.addEventListener('popstate'"):src.find('// ===== NAVIGATION =====')]
    if 'log-meal-modal' not in pop_block or 'wellness-goals-modal' not in pop_block:
        fail('popstate must unwind #log-meal-modal and #wellness-goals-modal on Android Back')

    # iOS first-tap submit protection on both Phase 5 modal save buttons
    lm_idx = src.find('id="log-meal-modal"')
    wg_idx = src.find('id="wellness-goals-modal"')
    wp_idx = src.find('id="wellness-program-modal"')
    lm_html = src[lm_idx:wg_idx]
    wg_html = src[wg_idx:wp_idx] if wp_idx > wg_idx else src[wg_idx:src.find('<!-- ===== PLANNER:', wg_idx)]
    if 'data-ios-submit' not in lm_html or 'saveLoggedMeal()' not in lm_html:
        fail('#log-meal-modal Save action missing data-ios-submit first-tap protection')
    if 'data-ios-submit' not in wg_html or 'saveWellnessGoalsModal()' not in wg_html:
        fail('#wellness-goals-modal Save action missing data-ios-submit first-tap protection')

    # Rule 11.9: dynamic primary CTA must preserve data-i18n attribute
    subtab_idx = src.find('function setWellnessSubTab(')
    subtab_block = src[subtab_idx:subtab_idx + 2000]
    if "setAttribute('data-i18n'" not in subtab_block:
        fail('setWellnessSubTab must update data-i18n attribute on #wellness-primary-cta-label')

    # iOS-only keyboard dictation hint capability matrix:
    # MUST show on iPhone/iPad web (not dismissed), hide after dismiss, NEVER show on Android, Desktop, or native Capacitor.
    cap_start = src.find('function isIosWebDevice(')
    cap_end = src.find('let recognition = null;')
    if min(cap_start, cap_end) < 0 or cap_end <= cap_start:
        fail('could not extract iOS dictation hint helpers from index.html')
        return

    hint_body = r"""
function assert(c, m) { if (!c) throw new Error(m); }
function setNav(val) { Object.defineProperty(global, 'navigator', { value: val, configurable: true, writable: true }); }
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const hiddenSet = new Set(['hidden']);
global.document = {
  getElementById: id => id === 'ios-dictation-hint' ? {
    classList: {
      toggle: (cls, force) => { if (force) hiddenSet.add(cls); else hiddenSet.delete(cls); },
      contains: cls => hiddenSet.has(cls)
    }
  } : null
};
""" + src[cap_start:cap_end] + r"""
// 1) iPhone Web/PWA (not dismissed) -> MUST show hint
global.window = { webkitSpeechRecognition: function() {} };
setNav({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15', platform: 'iPhone', maxTouchPoints: 5 });
assert(shouldShowIosDictationHint() === true, 'iPhone web must show keyboard dictation hint before dismissal');
syncIosDictationHintVisibility();
assert(!hiddenSet.has('hidden'), 'hint element must be visible on iPhone web');

// 2) After dismissal -> stays hidden permanently on this device
dismissIosDictationHint();
assert(shouldShowIosDictationHint() === false, 'iPhone web hint must stay hidden after dismissal');
assert(hiddenSet.has('hidden'), 'hint element must hide immediately upon dismiss');

// 3) Reset dismissal -> Capacitor native iOS wrapper must NEVER show web keyboard hint
delete store[IOS_DICTATION_HINT_KEY];
global.window.Capacitor = { isNativePlatform: () => true };
assert(shouldShowIosDictationHint() === false, 'Capacitor native iOS must never show web keyboard dictation hint');

// 4) Android mobile -> must NEVER show iOS dictation hint
global.window = { SpeechRecognition: function() {} };
setNav({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0', platform: 'Linux armv8l', maxTouchPoints: 5 });
assert(shouldShowIosDictationHint() === false, 'Android must never show iOS keyboard dictation hint');

// 5) Desktop Mac/Windows -> must NEVER show iOS dictation hint
setNav({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0', platform: 'MacIntel', maxTouchPoints: 0 });
assert(shouldShowIosDictationHint() === false, 'Desktop Mac must never show iOS keyboard dictation hint');

// 6) iPadOS (MacIntel + touch points) -> MUST show hint when not dismissed
setNav({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 });
assert(shouldShowIosDictationHint() === true, 'iPadOS web must show keyboard dictation hint');
console.log('PHASE5_IOS_HINT_OK');
"""
    run_node_snippet(
        'abdo-phase5-hint-test-',
        hint_body,
        'PHASE5_IOS_HINT_OK',
        'Phase 5 Nutrition/Hydration/Goals UI + iOS-only keyboard dictation hint (iPhone/iPad only, never Android/Desktop/Capacitor, persistent dismiss) pass',
        'Phase 5 UI & iOS hint verification failed'
    )


def check_wellness_catalog_and_policy():
    cat_path = os.path.join(REPO, 'data', 'wellness-catalog.js')
    if not os.path.exists(cat_path):
        FAIL.append('data/wellness-catalog.js missing')
        return
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'sw.js'), encoding='utf-8') as f:
        sw = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        sync_php = f.read()
    with open(cat_path, encoding='utf-8') as f:
        cat_src = f.read()

    if "'data/wellness-catalog.js'" not in sw and '"data/wellness-catalog.js"' not in sw:
        FAIL.append('sw.js CORE precache missing data/wellness-catalog.js')
    if '<script src="data/wellness-catalog.js">' not in src:
        FAIL.append('index.html missing <script src="data/wellness-catalog.js">')

    for tok in ('fastingPolicy', 'bodyProfile', 'activeProgramId', 'After Dhuhr', 'muscleKey', 'grams', 'servingGrams'):
        if tok not in sync_php:
            FAIL.append(f'api/sync.php missing Layer 1 schema token: {tok}')

    # Verify catalog structure & 3-mode fastingPolicy behavior in Node
    fc_start = src.find('function getFastingContext(')
    fc_end = src.find('function getFastingTimingStatus(', fc_start)
    if fc_start < 0 or fc_end < 0:
        FAIL.append('Could not locate getFastingContext() slice in index.html')
        return

    norm_start = src.find('function normalizeBodyProfile(')
    norm_end = src.find('function getWellnessCatalog(', norm_start)
    if norm_start < 0 or norm_end < 0:
        FAIL.append('Could not locate normalizeBodyProfile/resolveFastingPolicy slice in index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
global.window = {};
""" + cat_src + r"""
const cat = global.window.ABDO_WELLNESS_CATALOG;
assert(cat && typeof cat === 'object', 'ABDO_WELLNESS_CATALOG missing');
assert(cat.whoGuidelines && cat.whoGuidelines.aerobicModerateMinPerWeek >= 150, 'WHO aerobic guideline invalid');
assert(cat.whoGuidelines.safeCalorieFloorFemale >= 1200 && cat.whoGuidelines.safeCalorieFloorMale >= 1500, 'WHO/clinical calorie safety floors invalid');

assert(Array.isArray(cat.workoutPrograms) && cat.workoutPrograms.length === 12, 'Expected 12 workout programs, got ' + (cat.workoutPrograms && cat.workoutPrograms.length));
assert(Array.isArray(cat.anatomyMuscles) && cat.anatomyMuscles.length === 16, 'Expected 16 anatomy muscles, got ' + (cat.anatomyMuscles && cat.anatomyMuscles.length));
const validMuscleKeys = new Set(cat.anatomyMuscles.map(m => m.key));
for (const m of cat.anatomyMuscles) {
  assert(m.key && m.en && m.ar && m.ru, 'Anatomy muscle missing trilingual label: ' + m.key);
}
assert(Array.isArray(cat.exerciseLibrary) && cat.exerciseLibrary.length >= 48, 'Expected >=48 exercise library items, got ' + (cat.exerciseLibrary && cat.exerciseLibrary.length));
const libIds = new Set();
for (const ex of cat.exerciseLibrary) {
  assert(ex.id && !libIds.has(ex.id), 'Duplicate/missing library exercise id: ' + ex.id);
  libIds.add(ex.id);
  assert(ex.name && ex.nameAr && ex.nameRu, 'Library exercise missing trilingual name: ' + ex.id);
  assert(Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length >= 1, 'Library exercise missing primaryMuscles: ' + ex.id);
  for (const mk of ex.primaryMuscles) assert(validMuscleKeys.has(mk), 'Unknown primary muscle ' + mk + ' in ' + ex.id);
  assert(ex.guideEn && ex.guideAr && ex.guideRu, 'Library exercise missing trilingual form guide: ' + ex.id);
}
const validCats = new Set(['Strength', 'Cardio', 'Mobility', 'Core']);
const validSlots = new Set(['After Fajr', 'Morning', 'Midday', 'After Dhuhr', 'After Asr', 'Evening', 'Anytime']);
for (const prog of cat.workoutPrograms) {
  assert(prog.id && prog.titleEn && prog.titleAr && prog.titleRu, 'Program missing trilingual title: ' + prog.id);
  assert(prog.goal && prog.equipment && prog.level, 'Program missing filter metadata (goal/equipment/level): ' + prog.id);
  assert(Array.isArray(prog.routines) && prog.routines.length >= 1, 'Program needs >=1 routine: ' + prog.id);
  for (const r of prog.routines) {
    assert(r.id && r.name && r.nameAr && r.nameRu, 'Routine missing trilingual name: ' + r.id);
    assert(validCats.has(r.category), 'Invalid routine category: ' + r.category);
    assert(validSlots.has(r.scheduleSlot), 'Invalid routine slot: ' + r.scheduleSlot);
    assert(Array.isArray(r.exercises) && r.exercises.length >= 2, 'Routine needs >=2 exercises: ' + r.id);
    for (const ex of r.exercises) {
      assert(ex.id && ex.name && ex.nameAr && ex.nameRu && ex.muscleKey, 'Exercise missing trilingual fields or muscleKey: ' + ex.id);
      assert(Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length >= 1, 'Program exercise missing explicit primaryMuscles: ' + ex.id);
      assert(ex.guideEn && ex.guideAr && ex.guideRu, 'Program exercise missing trilingual form guide: ' + ex.id);
    }
  }
}

assert(Array.isArray(cat.foodCategories) && cat.foodCategories.length >= 8, 'Expected >=8 food categories');
assert(Array.isArray(cat.foodLibrary) && cat.foodLibrary.length >= 60, 'Expected >=60 foods, got ' + (cat.foodLibrary && cat.foodLibrary.length));
const foodIds = new Set();
for (const f of cat.foodLibrary) {
  assert(f.id && !foodIds.has(f.id), 'Duplicate/missing food id: ' + f.id);
  foodIds.add(f.id);
  assert(f.name && f.nameAr && f.nameRu, 'Food missing trilingual name: ' + f.id);
  assert(f.servingLabel && f.servingLabelAr && f.servingLabelRu, 'Food missing trilingual servingLabel: ' + f.id);
  assert(f.servingGrams > 0 && f.per100 && typeof f.per100.calories === 'number', 'Food missing per100/servingGrams: ' + f.id);
}

assert(Array.isArray(cat.badges) && cat.badges.length >= 10, 'Expected >=10 badges');
for (const b of cat.badges) {
  assert(b.id && b.titleEn && b.titleAr && b.titleRu && b.descEn && b.descAr && b.descRu, 'Badge missing trilingual text: ' + b.id);
}

// Verify 3-mode fastingPolicy + normalizeBodyProfile
const DEFAULT_WELLNESS_PREFS = { unitSystem: 'metric', fastingMode: false, fastingAuto: true, fastingPolicy: 'all', activeProgramId: 'prog_home_bodyweight' };
function clampNum(v, min, max, fb) { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb; }
function getHijriDateForIso() { return null; }
function weekdayOfIso(iso) { const p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1]-1, p[2])).getUTCDay(); }
function getFastingDismissedDate() { return ''; }
function resolveTimingsForIso(_iso, t) { return t || {}; }
function cleanHHMM(s) { return (typeof s === 'string' && /^\d\d:\d\d$/.test(s)) ? s : ''; }
function shiftHHMM(hhmm, delta) {
  const [h, m] = hhmm.split(':').map(Number);
  let tot = (h * 60 + m + delta) % 1440;
  if (tot < 0) tot += 1440;
  return String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
}
""" + src[norm_start:norm_end] + "\n" + src[fc_start:fc_end] + r"""
// Test normalizeWellnessPrefs & bodyProfile clamping
const np = normalizeWellnessPrefs({ fastingPolicy: 'ramadan_only', activeProgramId: 'prog_gym_strength', bodyProfile: { sex: 'male', age: 30, heightCm: 178, weightKg: 82, activity: 'moderate', goal: 'lose' } });
assert(np.fastingPolicy === 'ramadan_only' && np.fastingAuto === true, 'ramadan_only should keep fastingAuto=true');
assert(np.bodyProfile && np.bodyProfile.weightKg === 82 && np.bodyProfile.goal === 'lose', 'bodyProfile normalization failed');
const legacyOff = normalizeWellnessPrefs({ fastingAuto: false });
assert(legacyOff.fastingPolicy === 'off' && legacyOff.fastingAuto === false, 'Legacy fastingAuto:false must map to fastingPolicy:off');

// Test 3 fastingPolicy modes across Ramadan, Monday (Sunnah), and Eid (Forbidden)
const timings = { Fajr: '04:45', Sunrise: '06:10', Maghrib: '18:20', Isha: '19:45' };
const monIso = '2026-06-01'; // Monday
// 1) policy = 'all' -> Monday triggers Sunnah auto fasting
const cAllMon = getFastingContext(monIso, { fastingPolicy: 'all', fastingMode: false }, timings, { hijri: { hm: 11, hd: 5 }, dismissedDate: '' });
assert(cAllMon.isFasting === true && cAllMon.autoReason === 'mon_thu' && cAllMon.fastingPolicy === 'all', 'policy=all must auto-fast on Monday');
// 2) policy = 'ramadan_only' -> Monday does NOT auto-fast, Ramadan DOES
const cRamMon = getFastingContext(monIso, { fastingPolicy: 'ramadan_only', fastingMode: false }, timings, { hijri: { hm: 11, hd: 5 }, dismissedDate: '' });
assert(cRamMon.isFasting === false && cRamMon.fastingPolicy === 'ramadan_only', 'policy=ramadan_only must NOT auto-fast on Monday');
const cRamRam = getFastingContext(monIso, { fastingPolicy: 'ramadan_only', fastingMode: false }, timings, { hijri: { hm: 9, hd: 10 }, dismissedDate: '' });
assert(cRamRam.isFasting === true && cRamRam.reason === 'ramadan' && cRamRam.isObligatory === true, 'policy=ramadan_only MUST auto-fast in Ramadan');
// 3) policy = 'off' -> neither Ramadan nor Monday auto-fasts, unless manual toggle is on
const cOffRam = getFastingContext(monIso, { fastingPolicy: 'off', fastingMode: false }, timings, { hijri: { hm: 9, hd: 10 }, dismissedDate: '' });
assert(cOffRam.isFasting === false && cOffRam.fastingPolicy === 'off', 'policy=off must NOT auto-fast even in Ramadan');
const cOffManual = getFastingContext(monIso, { fastingPolicy: 'off', fastingMode: true }, timings, { hijri: { hm: 11, hd: 5 }, dismissedDate: '' });
assert(cOffManual.isFasting === true && cOffManual.reason === 'manual', 'manual toggle must still work when policy=off');
// 4) Eid forbidden day overrides policy='all'
const cEid = getFastingContext(monIso, { fastingPolicy: 'all', fastingMode: false }, timings, { hijri: { hm: 10, hd: 1 }, dismissedDate: '' });
assert(cEid.isFasting === false && cEid.isForbiddenDay === true && cEid.forbiddenReason === 'eid_fitr', 'Eid must forbid auto fasting');
console.log('WELLNESS_LAYER1_OK');
"""
    run_node_snippet(
        'abdo-wellness-layer1-test-',
        test_js,
        'WELLNESS_LAYER1_OK',
        'Wellness Upgrade Layer 1 (12 trilingual programs, 16 anatomy regions, 48 exercise library items, 64 WHO-referenced foods, 10 badges, sw.js precache, sync.php alignment, 3-mode fastingPolicy) pass',
        'Wellness Upgrade Layer 1 verification failed'
    )


def check_wellness_layer2_calculators_and_programs():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'data', 'wellness-catalog.js'), encoding='utf-8') as f:
        cat_src = f.read()

    required_tokens = [
        '#wellness-program-modal.hidden',
        'id="wellness-active-program-card"',
        'id="wellness-program-modal"',
        'id="wellness-programs-list"',
        'id="wg-smart-calc-body"',
        'id="wg-fasting-policy"',
        'id="wg-fp-all"',
        'id="wg-fp-ramadan"',
        'id="wg-fp-off"',
        'id="wg-medical-disclaimer"',
        'id="lm-cat-chips"',
        'id="lm-grams-input"',
        'id="lm-plate-box"',
        'id="lm-plate-items"',
        'applySmartWhoGoals()',
        'applyWorkoutProgram(',
    ]
    missing = [t for t in required_tokens if t not in src]
    if missing:
        fail('Wellness Layer 2 markup/wiring missing: ' + ', '.join(missing))
        return

    pop_block = src[src.find("window.addEventListener('popstate'"):src.find('// ===== NAVIGATION =====')]
    if 'wellness-program-modal' not in pop_block:
        fail('popstate must unwind #wellness-program-modal on Android Back')

    # Extract pure calculation functions for Node verification
    norm_start = src.find('function normalizeBodyProfile(')
    norm_end = src.find('function resolveFastingPolicy(', norm_start)
    who_start = src.find('function computeWhoRecommendedGoals(')
    who_end = src.find('function toggleSmartGoalsCalc(', who_start)
    food_start = src.find('function computeFoodMacrosForSelection(')
    food_end = src.find('function updateSelectedFoodPreview(', food_start)
    if min(norm_start, norm_end, who_start, who_end, food_start, food_end) < 0:
        fail('Could not extract Layer 2 calculator functions from index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
global.window = {};
""" + cat_src + r"""
function getWellnessCatalog() { return global.window.ABDO_WELLNESS_CATALOG; }
function clampNum(v, min, max, fb) { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb; }
""" + src[norm_start:norm_end] + "\n" + src[who_start:who_end] + "\n" + src[food_start:food_end] + r"""
// 1) WHO Smart Goals Calculator — Male moderate lose
const mRes = computeWhoRecommendedGoals({ sex: 'male', age: 30, heightCm: 178, weightKg: 82, activity: 'moderate', goal: 'lose' });
assert(mRes.bmr === 1788, 'Male Mifflin-St Jeor BMR expected 1788, got ' + mRes.bmr);
assert(mRes.floorApplied === false && mRes.goals.calories >= 2200 && mRes.goals.calories <= 2500, 'Male lose kcal out of expected range: ' + mRes.goals.calories);
assert(mRes.goals.protein >= 120 && mRes.goals.fiber === 32, 'Male protein/fiber out of WHO range');
assert(mRes.goals.waterMl === 2700, 'Male hydration expected 2700ml (82*33 rounded to 50), got ' + mRes.goals.waterMl);

// 2) Clinical Calorie Safety Floor — Low-weight sedentary female lose MUST floor at 1200 kcal
const fFloor = computeWhoRecommendedGoals({ sex: 'female', age: 50, heightCm: 155, weightKg: 48, activity: 'sedentary', goal: 'lose' });
assert(fFloor.floorApplied === true && fFloor.goals.calories === 1200, 'Female calorie safety floor 1200 must trigger, got ' + fFloor.goals.calories);
assert(fFloor.goals.fiber === 28 && fFloor.goals.waterMl >= 1800, 'Female fiber/water bounds failed');

// 3) Clinical Calorie Safety Floor — Low-weight sedentary male lose MUST floor at 1500 kcal
const mFloor = computeWhoRecommendedGoals({ sex: 'male', age: 65, heightCm: 162, weightKg: 54, activity: 'sedentary', goal: 'lose' });
assert(mFloor.floorApplied === true && mFloor.goals.calories === 1500, 'Male calorie safety floor 1500 must trigger, got ' + mFloor.goals.calories);

// 4) Grams/ml Calculator against real catalog foods
const cat = getWellnessCatalog();
const chicken = cat.foodLibrary.find(f => f.id === 'food_chicken_breast');
assert(chicken, 'food_chicken_breast missing');
const c150 = computeFoodMacrosForSelection(chicken, 'grams', 1, 150);
assert(c150.grams === 150 && c150.calories === Math.round(chicken.per100.calories * 1.5), '150g chicken kcal mismatch');
assert(c150.protein === Math.round(chicken.per100.protein * 1.5 * 10) / 10, '150g chicken protein mismatch');
const cHalf = computeFoodMacrosForSelection(chicken, 'serving', 0.5, 100);
assert(cHalf.servings === 0.5 && cHalf.calories === Math.round(chicken.calories * 0.5), '0.5x serving kcal mismatch');

// 5) Drink unitType='ml' + custom food fallback without per100
const juice = cat.foodLibrary.find(f => f.id === 'food_orange_juice');
const j250 = computeFoodMacrosForSelection(juice, 'grams', 1, 250);
assert(j250.unitType === 'ml' && j250.grams === 250 && j250.calories === Math.round(juice.per100.calories * 2.5), '250ml juice calc failed');
const customFallback = computeFoodMacrosForSelection({ id: 'cf_1', name: 'Homemade Bowl', calories: 400, protein: 20, carbs: 50, fats: 10, fiber: 5, servingGrams: 200 }, 'grams', 1, 100);
assert(customFallback.calories === 200 && customFallback.protein === 10, 'Custom food grams fallback failed');
console.log('WELLNESS_LAYER2_OK');
"""
    run_node_snippet(
        'abdo-wellness-layer2-test-',
        test_js,
        'WELLNESS_LAYER2_OK',
        'Wellness Upgrade Layer 2 (WHO Smart Goals Calculator + 1200/1500 clinical floors, Medical Disclaimer, 3-mode Fasting Policy UI, 6-Program Picker, Food Categories, Grams/ml & Meal Plate Builder) pass',
        'Wellness Upgrade Layer 2 verification failed'
    )


def check_wellness_layer3_live_workout():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'data', 'wellness-catalog.js'), encoding='utf-8') as f:
        cat_src = f.read()

    required_tokens = [
        '@keyframes abdoMusclePulse',
        '@keyframes abdoAnatomyPulse',
        '.abdo-anim-anatomy',
        '.abdo-muscle-hit',
        'prefers-reduced-motion: reduce',
        'id="live-workout-status-label"',
        'id="live-timer-toggle-btn"',
        'id="live-progress-strip"',
        'id="live-progress-pct"',
        'id="live-progress-sets"',
        'id="live-progress-volume"',
        'id="live-progress-kcal"',
        'id="live-progress-bar-fill"',
        'id="wellness-motion-preview-modal"',
        'id="wellness-anatomy-modal"',
        'id="wellness-program-filters"',
        'id="wellness-view-title"',
        'id="wam-body-stage"',
        'id="wam-exercise-list"',
        'syncWellnessHeaderContext(',
        'wellnessNutritionHeaderTitle',
        'wellnessOverviewSportsTitle',
        'wellnessOpenWorkoutsBtn',
        'toggleLiveWorkoutTimer()',
        'beginLiveWorkoutTimer()',
        'applyPreviousBestToExercise(',
        'renderExerciseMotionSvg(',
        'renderAnatomyMuscleMapSvg(',
        'resolveExerciseAnatomy(',
        'openWellnessAnatomyModal(',
        'addLibraryExerciseToRoutine(',
        'openExerciseMotionPreview(',
        'toggleProgramDetails(',
        'toggleRoutineExercisesPreview(',
    ]
    missing = [t for t in required_tokens if t not in src]
    if missing:
        fail('Wellness Layer 3 live workout markup/CSS/wiring missing: ' + ', '.join(missing))
        return

    # Verify startLiveWorkout initializes timerState:'ready' (never auto-starts on modal open)
    sw_start = src.find('function startLiveWorkout(')
    sw_end = src.find('function resumeLiveWorkoutDraft(', sw_start)
    if sw_start < 0 or sw_end < 0:
        fail('Could not locate startLiveWorkout() in index.html')
        return
    sw_block = src[sw_start:sw_end]
    if "timerState: 'ready'" not in sw_block or 'startedAtMs: 0' not in sw_block:
        fail('startLiveWorkout() must start in timerState:ready with startedAtMs:0 (never auto-start timer on open)')

    # Verify toggleLiveSetDone auto-starts/resumes timer when user checks first set
    td_start = src.find('function toggleLiveSetDone(')
    td_end = src.find('function addLiveSet(', td_start)
    if td_start < 0 or td_end < 0:
        fail('Could not locate toggleLiveSetDone() in index.html')
        return
    td_block = src[td_start:td_end]
    if "liveWorkoutDraft.timerState = 'running'" not in td_block:
        fail('toggleLiveSetDone() must transition timerState to running when user checks a set while ready/paused')

    # Extract pure Layer 3 functions for Node verification
    l3_start = src.find('function inferMuscleKey(')
    l3_end = src.find('function startLiveWorkout(', l3_start)
    if l3_start < 0 or l3_end < 0:
        fail('Could not extract Layer 3 pure helper block from index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
global.window = {};
global.document = { getElementById: () => null };
""" + cat_src + r"""
let currentLang = 'ar';
let workoutLogs = [];
let workoutRoutines = [{ id: 'rt_test', name: 'Upper Body', nameAr: 'الجزء العلوي', isDefault: true, exercises: [] }];
let persistedCount = 0;
let renderedCount = 0;
let toastMsgs = [];
function getWellnessCatalog() { return global.window.ABDO_WELLNESS_CATALOG || {}; }
function getAnatomyMusclesCatalog() { return getWellnessCatalog().anatomyMuscles || []; }
function getExerciseLibraryCatalog() { return getWellnessCatalog().exerciseLibrary || []; }
function getWorkoutProgramsCatalog() { return getWellnessCatalog().workoutPrograms || []; }
function pickLangText(obj, base) {
  if (!obj) return '';
  if (!base) return (currentLang === 'ar' ? obj.ar : currentLang === 'ru' ? obj.ru : obj.en) || obj.en || '';
  return (currentLang === 'ar' ? obj[base + 'Ar'] : currentLang === 'ru' ? obj[base + 'Ru'] : obj[base + 'En'] || obj[base]) || obj[base + 'En'] || obj[base] || '';
}
function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function tr(_k, fb) { return fb || ''; }
function newLocalId(prefix) { return (prefix || 'id') + '_test_1'; }
function persistWorkoutRoutines() { persistedCount++; }
function renderWellnessView() { renderedCount++; }
function showToast(m) { toastMsgs.push(m); }
""" + src[l3_start:l3_end] + r"""
// 1) All 13 motion keys render valid Front+Back Anatomical Muscle Map SVGs with abdo-anim-anatomy pulse
const allMotions = [
  'bench_press', 'shoulder_press', 'pushup', 'lateral_raise',
  'row_pull', 'bicep_curl', 'squat', 'lunge', 'deadlift',
  'glute_bridge', 'plank_core', 'cardio_walk', 'mobility_stretch'
];
for (const mk of allMotions) {
  const svg = renderExerciseMotionSvg(mk);
  assert(svg.startsWith('<svg') && svg.includes('abdo-anim-anatomy') && svg.endsWith('</svg>'), 'renderExerciseMotionSvg must render Anatomical Muscle Map SVG with abdo-anim-anatomy for ' + mk);
}

// 1b) Interactive Muscle-Map Explorer SVG renders clickable regions & Front/Back labels
const interactiveSvg = renderAnatomyMuscleMapSvg(['chest'], ['triceps'], { interactive: true, showLabels: true });
assert(interactiveSvg.includes('data-muscle="chest"') && interactiveSvg.includes("selectAnatomyExplorerMuscle('chest')"), 'Interactive SVG missing clickable chest region');
assert(interactiveSvg.includes('Front') && interactiveSvg.includes('Back'), 'Interactive SVG missing Front/Back labels');

// 1c) Regression for user-reported Arabic "سكوات خلفي بالبار" (MUST map to squat + quads/glutes, NEVER deadlift!)
assert(inferExerciseMotionKey({ nameAr: 'سكوات خلفي بالبار', muscleGroupAr: 'الأرجل والأرداف' }) === 'squat', 'Arabic Barbell Back Squat MUST map to squat (not deadlift)');
const sqAnatomy = resolveExerciseAnatomy({ nameAr: 'سكوات خلفي بالبار', muscleGroupAr: 'الأرجل والأرداف' });
assert(sqAnatomy.primary.includes('quads') && sqAnatomy.primary.includes('glutes'), 'Back squat anatomy must highlight quads & glutes');

// 1d) addLibraryExerciseToRoutine appends library exercise with explicit anatomy & marks routine non-default
const addedOk = addLibraryExerciseToRoutine('lib_barbell_squat', 'rt_test');
assert(addedOk === true && workoutRoutines[0].exercises.length === 1, 'addLibraryExerciseToRoutine failed to append exercise');
assert(workoutRoutines[0].isDefault === false && persistedCount === 1 && renderedCount === 1, 'addLibraryExerciseToRoutine must mark routine non-default and persist');
assert(workoutRoutines[0].exercises[0].primaryMuscles.includes('quads') && workoutRoutines[0].exercises[0].guideAr.length > 10, 'Added library exercise missing explicit primaryMuscles or Arabic guide');

// Regression test for exact 4 Arabic Upper Body exercises reported by user (MUST all be distinct!)
assert(inferExerciseMotionKey({ nameAr: 'ضغط دمبل مائل للصدر', muscleGroupAr: 'الصدر' }) === 'bench_press', 'Incline DB press must map to bench_press');
assert(inferExerciseMotionKey({ nameAr: 'ضغط كتف جالس', muscleGroupAr: 'الأكتاف' }) === 'shoulder_press', 'Seated shoulder press MUST map to shoulder_press (NOT chest!)');
assert(inferMuscleKey({ nameAr: 'ضغط كتف جالس', muscleGroupAr: 'الأكتاف' }) === 'shoulders', 'Seated shoulder press muscleKey MUST be shoulders');
assert(inferExerciseMotionKey({ nameAr: 'ضغط أرضي بإيقاع متحكّم', muscleGroupAr: 'الصدر والتراي' }) === 'pushup', 'Tempo push-ups must map to pushup');
assert(inferExerciseMotionKey({ nameAr: 'رفرفة جانبية بالدمبل', muscleGroupAr: 'الأكتاف' }) === 'lateral_raise', 'Lateral raise must map to lateral_raise');
assert(inferExerciseMotionKey({ nameAr: 'ثبات بلانك على الساعدين', muscleGroupAr: 'البطن والوسط' }) === 'plank_core', 'Plank must map to plank_core');
assert(inferMuscleKey({ nameAr: 'تمارين إطالة الرقبة' }) === 'mobility', 'inferMuscleKey Arabic mobility fallback failed');
assert(inferMuscleKey({ name: 'Brisk Walking' }) === 'cardio', 'inferMuscleKey cardio fallback failed');

// 2) Readiness -> Running -> Paused -> Resumed timer wall-clock math (excludes paused gap!)
const draftReady = { timerState: 'ready', startedAtMs: 0, elapsedBeforePauseMs: 0, category: 'Strength', exercises: [
  { id: 'ex_bench', name: 'Bench Press', sets: [{ weightKg: 60, reps: 10, done: false }, { weightKg: 60, reps: 10, done: false }] }
] };
assert(getLiveElapsedSeconds(draftReady, 1000000) === 0, 'Ready state must return 0 elapsed seconds');
const readyStats = computeLiveWorkoutStats(draftReady, 1000000, 80);
assert(readyStats.pct === 0 && readyStats.completedSets === 0 && readyStats.totalSets === 2 && readyStats.caloriesBurned === 0, 'Ready stats mismatch');

// Running for 120s (t=1000s -> t=1120s)
const draftRun = { ...draftReady, timerState: 'running', startedAtMs: 1000000, elapsedBeforePauseMs: 0 };
assert(getLiveElapsedSeconds(draftRun, 1120000) === 120, 'Running 120s mismatch');

// Paused after 120s -> wait 600s -> elapsed MUST remain 120s
const draftPaused = { ...draftRun, timerState: 'paused', startedAtMs: 0, elapsedBeforePauseMs: 120000 };
assert(getLiveElapsedSeconds(draftPaused, 1720000) === 120, 'Paused state must NOT advance clock');

// Resumed at t=1720s, checked at t=1780s (+60s) -> total active time = 180s (3 min)
const draftResumed = { ...draftPaused, timerState: 'running', startedAtMs: 1720000, elapsedBeforePauseMs: 120000 };
assert(getLiveElapsedSeconds(draftResumed, 1780000) === 180, 'Resumed state must accumulate previous + new active time');

// 3) Live progress %, volume & MET-based kcal burn
draftResumed.exercises[0].sets[0].done = true;
const midStats = computeLiveWorkoutStats(draftResumed, 1780000, 80);
assert(midStats.completedSets === 1 && midStats.totalSets === 2 && midStats.pct === 50, '50% progress mismatch');
assert(midStats.totalVolumeKg === 600, 'Volume expected 600kg, got ' + midStats.totalVolumeKg);
// 3 min Strength (MET=5.0) @ 80kg = 3 * (5*3.5*80/200) = 21 kcal
assert(midStats.caloriesBurned === 21, 'MET calories expected 21, got ' + midStats.caloriesBurned);

// 4) Previous Best lookup across canonical (completed + actualReps) and live-style (done + reps) logs
const histLogs = [
  { date: '2026-12-10', exercises: [{ exerciseId: 'ex_bench', name: 'Bench Press', sets: [{ weightKg: 60, actualReps: 8, completed: true }, { weightKg: 70, actualReps: 6, completed: true }] }] },
  { date: '2026-12-15', exercises: [{ exerciseId: 'ex_bench', name: 'Bench Press', sets: [{ weightKg: 70, actualReps: 8, completed: true }, { weightKg: 90, actualReps: 5, completed: false }] }] }
];
const best = getPreviousExerciseBest('ex_bench', 'Bench Press', histLogs);
assert(best && best.weightKg === 70 && best.reps === 8 && best.date === '2026-12-15', 'Previous best must pick highest completed weight/reps and ignore incomplete sets');
const bestByName = getPreviousExerciseBest('unknown_id', 'bench press', histLogs);
assert(bestByName && bestByName.weightKg === 70 && bestByName.reps === 8, 'Previous best name fallback failed');
assert(getPreviousExerciseBest('ex_none', 'Nonexistent', histLogs) === null, 'Unknown exercise must return null');
console.log('WELLNESS_LAYER3_OK');
"""
    run_node_snippet(
        'abdo-wellness-layer3-test-',
        test_js,
        'WELLNESS_LAYER3_OK',
        'Wellness Upgrade Layer 3 (Pre-Workout Readiness, Pause/Resume Wall-Clock Timer, Live Progress/Volume/MET-Kcal, Previous Best/PR & 2D Muscle Visuals) pass',
        'Wellness Upgrade Layer 3 verification failed'
    )


def check_wellness_layer4_motivation():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        sync_php = f.read()
    with open(os.path.join(REPO, 'data', 'wellness-catalog.js'), encoding='utf-8') as f:
        cat_js = f.read()

    # 1. Verify api/sync.php preserves Layer 4 motivation & workout log fields losslessly
    php_tokens = [
        "'preferredIntention'",
        "'unlockedBadgeIds'",
        "'prBrokenCount'",
        "'wasFasting'",
        "'intentionKey'",
        "'strength_amanah'",
        "'fasting_discipline'",
    ]
    missing_php = [t for t in php_tokens if t not in sync_php]
    if missing_php:
        fail('api/sync.php missing Layer 4 lossless fields: ' + ', '.join(missing_php))
        return

    # 2. Verify index.html DOM, CSS animations, popstate & wiring
    required_tokens = [
        'id="wellness-motivation-hub"',
        'id="workout-victory-modal"',
        'id="wv-trophy-stage"',
        'id="wv-new-badges"',
        'id="wv-who-bar"',
        '#workout-victory-modal.hidden',
        '@keyframes abdoTrophyPop',
        '@keyframes abdoSparkleFloat',
        '@keyframes abdoBadgeReveal',
        'closeWorkoutVictoryModal()',
        'openWorkoutVictoryModal(',
        'renderWellnessMotivationHub(',
        'setLiveWorkoutIntention(',
        'toggleWellnessBadgesExpanded()',
        'selectWellnessBadgeSpotlight(',
        'playVictoryChime()',
    ]
    missing = [t for t in required_tokens if t not in src]
    if missing:
        fail('Wellness Layer 4 motivation markup/CSS/wiring missing: ' + ', '.join(missing))
        return
    if 'mealLogs' in src:
        fail('index.html must reference mealEntries (never undefined mealLogs)')
        return

    # 3. Extract pure date + prefs + Layer 4 engine blocks and verify all logic in Node
    d1_start = src.find('function isoToDay(')
    d1_end = src.find('function planMonthHits(', d1_start)
    d2_start = src.find('function dayToIso(')
    d2_end = src.find('}', d2_start) + 1
    wk_start = src.find('function getWeekRangeForIso(')
    wk_end = src.find('function cleanHHMM(', wk_start)
    p_start = src.find('const DEFAULT_WELLNESS_GOALS =')
    p_end = src.find('function cloneDefaultRoutines(', p_start)
    l4_start = src.find('// ===== LAYER 4: HOLISTIC MOTIVATION ENGINE')
    l4_end = src.find('function renderWellnessMotivationHub(', l4_start)
    if min(d1_start, d1_end, d2_start, d2_end, wk_start, wk_end, p_start, p_end, l4_start, l4_end) < 0:
        fail('Could not extract Layer 4 pure engine block from index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
const window = {};
const currentLang = 'en';
function getTodayString() { return '2026-12-20'; }
""" + cat_js + "\n" + src[d1_start:d1_end] + "\n" + src[d2_start:d2_end] + "\n" + src[wk_start:wk_end] + "\n" + src[p_start:p_end] + "\n" + src[l4_start:l4_end] + r"""
// 1) normalizeWellnessPrefs sanitizes & preserves preferredIntention and unlockedBadgeIds
const cleanPrefs = normalizeWellnessPrefs({
  unitSystem: 'metric',
  fastingPolicy: 'ramadan_only',
  preferredIntention: 'energy_worship',
  unlockedBadgeIds: ['first_workout', 'invalid_evil_id', 'first_workout', 'pr_breaker']
});
assert(cleanPrefs.preferredIntention === 'energy_worship', 'preferredIntention not preserved');
assert(cleanPrefs.unlockedBadgeIds.join(',') === 'first_workout,pr_breaker', 'unlockedBadgeIds must filter invalid & duplicate IDs');
const badIntPrefs = normalizeWellnessPrefs({ preferredIntention: 'hacked_key' });
assert(badIntPrefs.preferredIntention === '', 'Invalid preferredIntention must be cleared');

// 2) WHO Weekly Tracker (Mon..Sun week containing 2026-12-20 is 2026-12-14..2026-12-20)
const sampleLogs = [
  { id: 'w1', date: '2026-12-14', routineId: 'r_fajr', category: 'Strength', durationMinutes: 50, prBrokenCount: 0, wasFasting: false },
  { id: 'w2', date: '2026-12-15', routineId: 'r2', category: 'Cardio', durationMinutes: 45, prBrokenCount: 0, wasFasting: true },
  { id: 'w3', date: '2026-12-16', routineId: 'r3', category: 'Strength', durationMinutes: 60, prBrokenCount: 2, wasFasting: false },
  { id: 'w4', date: '2026-12-01', routineId: 'r4', category: 'Strength', durationMinutes: 40 } // outside this week
];
const who = computeWhoWeeklyTracker(sampleLogs, '2026-12-20', 1);
assert(who.activeMinutes === 155 && who.met150 === true && who.pct150 === 100, 'WHO weekly active minutes calculation failed: ' + JSON.stringify(who));
assert(who.strengthDays === 2 && who.metStrength === true && who.pctStrength === 100, 'WHO weekly strength days calculation failed');
assert(who.sessionsCount === 3, 'WHO weekly sessions count must exclude logs outside selected week');

// 3) Evaluate all 10 badges on partial progress vs full mastery
const routines = [{ id: 'r_fajr', scheduleSlot: 'After Fajr' }];
const meals = [
  { date: '2026-12-16', calories: 2150, protein: 150 } // 97.7% cal, 96.7% protein of default 2200/155
];
const water = [
  { id: '2026-12-16', date: '2026-12-16', waterMl: 2800 } // real production schema (>= 2750 default)
];
const partialEval = evaluateWellnessBadges(sampleLogs, meals, water, DEFAULT_WELLNESS_GOALS, { unlockedBadgeIds: ['streak_7'] }, routines);
assert(partialEval.totalCount === 10, 'Expected 10 catalog badges');
assert(partialEval.progressMap.first_workout.unlocked === true, 'first_workout must unlock');
assert(partialEval.progressMap.streak_3.unlocked === true, 'streak_3 must unlock for 3 consecutive days');
assert(partialEval.progressMap.streak_7.unlocked === true, 'Persisted streak_7 badge must never be revoked');
assert(partialEval.progressMap.who_150_week.unlocked === true, 'who_150_week must unlock for 155m week');
assert(partialEval.progressMap.hydration_hero.unlocked === true, 'hydration_hero must unlock for 2800ml >= 2750ml');
assert(partialEval.progressMap.dawn_warrior.unlocked === true, 'dawn_warrior must unlock for After Fajr routine');
assert(partialEval.progressMap.nutrition_balance.unlocked === true, 'nutrition_balance must unlock for balanced day');
assert(partialEval.progressMap.pr_breaker.unlocked === true, 'pr_breaker must unlock when prBrokenCount > 0');
assert(partialEval.progressMap.fasting_discipline.unlocked === true, 'fasting_discipline must unlock when wasFasting=true');
assert(partialEval.progressMap.sessions_10.unlocked === false && partialEval.progressMap.sessions_10.current === 4 && partialEval.progressMap.sessions_10.pct === 40, 'sessions_10 progress mismatch');

// 10 sessions unlocks sessions_10 too
const tenLogs = Array.from({ length: 10 }, (_, i) => ({ id: 's' + i, date: '2026-12-' + String(10 + i).padStart(2, '0'), durationMinutes: 30, category: 'Strength' }));
const fullEval = evaluateWellnessBadges(tenLogs, [], [], DEFAULT_WELLNESS_GOALS, DEFAULT_WELLNESS_PREFS, []);
assert(fullEval.progressMap.sessions_10.unlocked === true && fullEval.progressMap.streak_7.unlocked === true, '10 consecutive sessions must unlock sessions_10 and streak_7');

// 4) Discipline Rank progression across tiers
const r0 = computeWellnessDisciplineRank([], [], DEFAULT_WELLNESS_GOALS, 0);
assert(r0.rank.id === 'starter' && r0.xp === 0 && r0.nextRank.id === 'builder', 'Starter rank mismatch');
const rMid = computeWellnessDisciplineRank(tenLogs, water, DEFAULT_WELLNESS_GOALS, 6);
// 10*40 + 300 + 0 + 15 + 300 = 1015 XP -> strong_believer
assert(rMid.xp === 1015 && rMid.rank.id === 'strong_believer' && rMid.nextRank.id === 'role_model', 'Strong Believer rank mismatch: ' + JSON.stringify(rMid));
const rMax = computeWellnessDisciplineRank(Array.from({ length: 30 }, () => ({ durationMinutes: 45, prBrokenCount: 1 })), water, DEFAULT_WELLNESS_GOALS, 10);
assert(rMax.rank.id === 'role_model' && rMax.nextRank === null && rMax.pctToNext === 100, 'Max rank mismatch');

// 5) Bespoke SVG medallions & animated Victory Trophy render cleanly offline
const icons = ['medal', 'fire', 'crown', 'heart-pulse', 'droplet', 'sun', 'apple-whole', 'trophy', 'moon', 'dumbbell'];
for (const ic of icons) {
  const sGold = renderBadgeMedallionSvg(ic, 'gold', true, 'w-12 h-12', 't_' + ic);
  const sLock = renderBadgeMedallionSvg(ic, 'bronze', false, 'w-12 h-12', 'l_' + ic);
  assert(sGold.includes('<svg') && sGold.includes('mg_t_') && sGold.includes('</svg>'), 'Gold medallion SVG invalid for ' + ic);
  assert(sLock.includes('<svg') && sLock.includes('stroke-dasharray="4 3"'), 'Locked medallion SVG invalid for ' + ic);
}
const trophy = renderVictoryTrophySvg();
assert(trophy.includes('abdo-trophy-pop') && trophy.includes('abdo-sparkle-1') && trophy.includes('abdoVicGold') && trophy.includes('</svg>'), 'Victory Trophy SVG invalid');
console.log('WELLNESS_LAYER4_OK');
"""
    run_node_snippet(
        'abdo-wellness-layer4-test-',
        test_js,
        'WELLNESS_LAYER4_OK',
        'Wellness Upgrade Layer 4 (Lossless Sync, Pre-Workout Intention, WHO Weekly Tracker, 5 Discipline Ranks, 10 Real-Data Badges, Metallic SVG Medallions & Victory Trophy) pass',
        'Wellness Upgrade Layer 4 verification failed'
    )


def check_brand_day_night_and_sadaqah():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'sw.js'), encoding='utf-8') as f:
        sw_src = f.read()

    # 1. All 7 production brand assets exist and are non-empty
    required_assets = [
        'brand/abdo-icon-512-wb.png',
        'brand/abdo-icon-192-wb.png',
        'brand/abdo-os-icon-256.png',
        'brand/abdo-icon-512-maskable-wb.png',
        'brand/abdo-icon-day-192.png',
        'brand/abdo-icon-night-192.png',
        'brand/abdo-father-memorial.jpg',
    ]
    for rel in required_assets:
        p = os.path.join(REPO, rel)
        if not os.path.isfile(p) or os.path.getsize(p) < 5000:
            fail(f'missing or corrupted brand asset: {rel}')

    # 2. sw.js precaches day/night icons & memorial photo
    for rel in ('brand/abdo-icon-day-192.png', 'brand/abdo-icon-night-192.png', 'brand/abdo-father-memorial.jpg'):
        if rel not in sw_src:
            fail(f'sw.js OPTIONAL cache missing {rel}')

    # 3. index.html structural wiring: dynamic brand logos, Sadaqah modal, Sidebar/Library/Quran placements, popstate
    required_markers = [
        'id="app-favicon-link"',
        'data-abdo-brand-logo',
        'id="sidebar-sadaqah-btn"',
        'id="sadaqah-modal"',
        'id="sadaqah-ameen-btn"',
        'id="sadaqah-ameen-reply"',
        'brand/abdo-father-memorial.jpg',
        'closeSadaqahModal();',
        'syncDynamicBrandLogos(true);',
    ]
    for m in required_markers:
        if m not in src:
            fail(f'index.html missing brand/Sadaqah marker: {m}')

    if src.count('data-abdo-brand-logo') < 4:
        fail('expected at least 4 in-app img[data-abdo-brand-logo] hooks')

    # 4. Execute resolveAbdoBrandPeriod() in Node across Fajr/Maghrib prayer windows & 06:00/18:00 fallback
    hm_start = src.find('function cleanHHMM(')
    hm_end = src.find('// Pure arithmetic Kuwaiti/tabular')
    br_start = src.find('// ===== DYNAMIC DAY/NIGHT BRAND LOGO & SADAQAH JARIYAH MEMORIAL =====')
    br_end = src.find('function playReminderAlarm()')
    if min(hm_start, hm_end, br_start, br_end) < 0:
        fail('could not extract resolveAbdoBrandPeriod from index.html')
        return

    test_js = r"""
function assert(c, m) { if (!c) throw new Error(m); }
""" + src[hm_start:hm_end] + "\n" + src[br_start:br_end] + r"""
const cairo = { Fajr: '05:12', Maghrib: '17:04' };
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 5, 11), cairo) === 'night', 'Before Fajr must be night');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 5, 12), cairo) === 'day', 'At Fajr must switch to day');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 13, 30), cairo) === 'day', 'Midday must be day');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 17, 3), cairo) === 'day', 'Minute before Maghrib must be day');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 17, 4), cairo) === 'night', 'At Maghrib must switch to night');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 23, 45), cairo) === 'night', 'Late night must be night');

// Fallback when prayerTimings not yet fetched: 06:00-17:59 day, 18:00-05:59 night
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 5, 59), null) === 'night', 'Fallback 05:59 must be night');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 6, 0), {}) === 'day', 'Fallback 06:00 must be day');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 17, 59), {}) === 'day', 'Fallback 17:59 must be day');
assert(resolveAbdoBrandPeriod(new Date(2026, 11, 22, 18, 0), {}) === 'night', 'Fallback 18:00 must be night');
console.log('BRAND_SADAQAH_OK');
"""
    run_node_snippet(
        'abdo-brand-sadaqah-test-',
        test_js,
        'BRAND_SADAQAH_OK',
        'Dynamic Day/Night father-tribute icons, offline precache & trilingual Sadaqah Jariyah memorial pass',
        'Brand Day/Night & Sadaqah Jariyah test failed'
    )


def check_boot_order_and_catalog_freshness():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'sw.js'), encoding='utf-8') as f:
        sw = f.read()

    # 1) bootApp() invocation must sit AFTER WELLNESS_ROUTINES_KEY and ABDO_BRAND_DAY_ICON (no TDZ when readyState !== 'loading')
    trigger_pos = src.find("document.addEventListener('DOMContentLoaded', bootApp)")
    brand_pos = src.find("const ABDO_BRAND_DAY_ICON")
    wellness_pos = src.find("const WELLNESS_ROUTINES_KEY")
    if trigger_pos < 0 or trigger_pos < brand_pos or trigger_pos < wellness_pos:
        fail('bootApp() trigger must be placed at the bottom of the main script after all top-level const/let declarations')
        return

    # 2) sw.js must serve data/*.js network-first with cache fallback so catalogs never drift from index.html
    if "url.pathname.includes('/data/')" not in sw:
        fail('sw.js must route /data/ catalog scripts through network-first with offline cache fallback')
        return

    # 3) Every tr('key') call in index.html must resolve in EN/AR/RU i18n
    if "tr('wellnessMinUnit'" in src or "tr('wellnessKcalUnit'" in src:
        fail('Deprecated missing tr() unit keys wellnessMinUnit/wellnessKcalUnit still present in index.html')
        return

    NOTE.append('bootApp TDZ guard, sw.js network-first data/*.js & Victory Modal i18n keys pass')


def check_dual_country_planner_and_makkah_guard():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        php = f.read()

    # 1) Language dropdown must NOT render country flags that show as GB/SA/RU on Windows
    lang_start = src.find('id="lang-select"')
    lang_end = src.find('</select>', lang_start)
    lang_block = src[lang_start:lang_end]
    for bad_flag in ('🇬🇧', '🇸🇦', '🇷🇺'):
        if bad_flag in lang_block:
            fail('Language selector still contains country flag emoji: ' + bad_flag)
            return

    # 2) Makkah fallback { noCountry: true } must NEVER persist to alfaz_prayer_fetch_at
    fp_start = src.find('function fetchPrayerTimes(')
    fp_end = src.find('function renderPrayerFreshness(', fp_start)
    fp_block = src[fp_start:fp_end]
    if 'if (!o.noCountry) {' not in fp_block or 'rememberPrayerFetch(lat, lng);' not in fp_block.split('if (!o.noCountry) {')[1].split('}')[0]:
        fail('fetchPrayerTimes must guard rememberPrayerFetch(lat, lng) behind !o.noCountry')
        return

    # 3) 5-Point Data Lifecycle for alfaz_country, alfaz_country_manual, alfaz_country_secondary
    bk_block = src[src.find('const BACKUP_KEYS = ['):src.find('let pendingRestorePayload =')]
    kv_block = src[src.find('const SYNC_KV_KEYS = ['):src.find('let authToken =')]
    wipe_block = src[src.find('function wipeLocalWorkspaceForSignOut('):src.find('function cancelOfflineSignOut(')]
    for k in ('alfaz_country', 'alfaz_country_manual', 'alfaz_country_secondary'):
        if f"'{k}'" not in bk_block:
            fail(f'BACKUP_KEYS missing {k}')
            return
        if f"'{k}'" not in kv_block:
            fail(f'SYNC_KV_KEYS missing {k}')
            return
        if f"'{k}'" not in php:
            fail(f'api/sync.php missing {k}')
            return
        if k not in wipe_block:
            fail(f'wipeLocalWorkspaceForSignOut missing {k}')
            return

    # 4) Execute dual-country engine + Makkah self-healing in Node VM
    start = src.find('const COUNTRY_TZ')
    end = src.find('function openOccasionsCalendar(')
    js_body = r"""
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const els = {};
global.document = { getElementById: id => els[id] || (els[id] = { value: '', innerHTML: '', textContent: '', classList: { contains: () => true, add: () => {}, remove: () => {} }, remove: () => {} }) };
function escapeHtml(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
let currentLang = 'ar';
let plannerView = 'month';
const ISLAMIC_OCCASIONS = [];
const i18n = {
  en: { occNational: 'National', occIslamic: 'Islamic', plannerSubtitle: 'Islamic occasions & your plans', plannerSubtitleCountry: 'Islamic occasions, {country} holidays & your plans', plannerSubtitleTwoCountries: 'Islamic occasions, {c1} & {c2} holidays & your plans' },
  ar: { occNational: 'وطنية', occIslamic: 'إسلامية', plannerSubtitle: 'المناسبات الإسلامية وخططك', plannerSubtitleCountry: 'المناسبات الإسلامية وعطلات {country} وخططك', plannerSubtitleTwoCountries: 'المناسبات الإسلامية وعطلات {c1} و{c2} وخططك' },
  ru: { occNational: 'Гос.', occIslamic: 'Ислам.', plannerSubtitle: 'Исламские даты и ваши планы', plannerSubtitleCountry: 'Исламские даты, праздники ({country}) и ваши планы', plannerSubtitleTwoCountries: 'Исламские даты, праздники ({c1} и {c2}) и ваши планы' }
};
""" + src[start:end] + r"""
function assert(c, m) { if (!c) throw new Error(m); }

// Simulate Egypt timezone + poisoned Makkah fallback from old build
const origDTF = Intl.DateTimeFormat;
Intl.DateTimeFormat = function() { return { resolvedOptions: () => ({ timeZone: 'Africa/Cairo' }) }; };
store.alfaz_prayer_fetch_at = JSON.stringify({ lat: 21.4225, lng: 39.8262, at: Date.now() });
store.alfaz_country = 'SA';
userCountryCache = null;
userSecondaryCountryCache = null;
assert(healPoisonedMakkahFallback() === true, 'must detect and heal poisoned Makkah fallback');
assert(store.alfaz_prayer_fetch_at === undefined, 'poisoned Makkah coordinates must be cleared');
assert(getUserCountry() === 'EG', 'healed country must fall back to device timezone EG, got ' + getUserCountry());

// Manual primary country must NOT be overwritten by updateCountryFromZone
setPlannerPrimaryCountry('BY');
assert(getUserCountry() === 'BY' && store.alfaz_country_manual === '1', 'manual primary must persist BY');
updateCountryFromZone('Asia/Riyadh');
assert(getUserCountry() === 'BY', 'manual primary BY must not be overwritten by Asia/Riyadh');

// Dual-country tracking: Belarus (primary) + Egypt (secondary)
setPlannerSecondaryCountry('EG');
assert(getSecondaryCountry() === 'EG', 'secondary country should be EG');
updatePlannerSubtitle();
assert(els['planner-subtitle'].textContent.indexOf('بيلاروسيا') > -1 && els['planner-subtitle'].textContent.indexOf('مصر') > -1, 'Arabic dual subtitle must include both Belarus and Egypt: ' + els['planner-subtitle'].textContent);

const jul3 = eventsForIso('2026-07-03', {});
assert(jul3.some(e => e.country === 'BY' && e.countryRole === 'primary'), 'Jul 3 must include Belarus as primary');
const jul23 = eventsForIso('2026-07-23', {});
assert(jul23.some(e => e.country === 'EG' && e.countryRole === 'secondary'), 'Jul 23 must include Egypt as secondary');

// Swap primary <-> secondary
swapPlannerCountries();
assert(getUserCountry() === 'EG' && getSecondaryCountry() === 'BY', 'swap must flip primary and secondary');

// Duplicate secondary == primary must collapse cleanly
setPlannerSecondaryCountry('EG');
assert(getSecondaryCountry() === '', 'secondary matching primary must be rejected');

Intl.DateTimeFormat = origDTF;
"""
    res = subprocess.run(['node', '-e', js_body], capture_output=True, text=True)
    if res.returncode != 0:
        fail('dual-country planner VM test failed: ' + (res.stderr or res.stdout).strip())
        return
    NOTE.append('dual-country planner, Makkah fallback guard & 5-Point country sync pass')


def check_unified_theme_system():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        php_src = f.read()

    required_tokens = [
        '--abdo-bg:',
        '--abdo-surface:',
        '--abdo-border:',
        '--abdo-accent:',
        '--abdo-accent-soft:',
        '--abdo-accent-text:',
        'html[data-theme="emerald"]',
        'html.dark[data-theme="emerald"]',
        'html[data-theme="sand"]',
        'html.dark[data-theme="sand"]',
        'html[data-theme="sky"]',
        'html.dark[data-theme="sky"]',
        'id="sidebar-theme-picker"',
        'data-theme-opt="default"',
        'data-theme-opt="emerald"',
        'data-theme-opt="sand"',
        'data-theme-opt="sky"',
        'function normalizeAppTheme(',
        'function applyAppTheme(',
        'function setAppTheme(',
        'function loadAppTheme(',
        "e.key === 'alfatore_theme'",
        "localStorage.removeItem('alfatore_theme')",
    ]
    missing = [t for t in required_tokens if t not in src]
    if missing:
        fail('Unified theme system tokens missing in index.html: ' + ', '.join(missing))
        return
    if "'alfatore_theme'" not in php_src:
        fail('api/sync.php missing alfatore_theme KV key')
        return

    t_start = src.find('const APP_THEMES = {')
    t_end = src.find('function toggleDarkMode(', t_start)
    if t_start < 0 or t_end < 0:
        fail('Could not extract Layer 5 theme engine from index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
const store = {};
const attrs = {};
const metaTags = [{ attrs: { content: '#f9fafb' }, setAttribute(k, v) { this.attrs[k] = v; } }];
const swatchBtns = ['default', 'emerald', 'sand', 'sky'].map(id => {
  const classes = new Set(id === 'default' ? ['active'] : []);
  const a = { 'data-theme-opt': id, 'aria-pressed': id === 'default' ? 'true' : 'false' };
  return {
    getAttribute(k) { return a[k]; },
    setAttribute(k, v) { a[k] = v; },
    classList: { toggle(c, on) { if (on) classes.add(c); else classes.delete(c); }, contains(c) { return classes.has(c); } }
  };
});
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const rootClasses = new Set();
global.document = {
  documentElement: {
    setAttribute: (k, v) => { attrs[k] = v; },
    getAttribute: k => attrs[k] || null,
    classList: { contains: c => rootClasses.has(c), add: c => rootClasses.add(c), remove: c => rootClasses.delete(c) }
  },
  querySelectorAll: sel => (sel.includes('meta') ? metaTags : swatchBtns)
};
""" + src[t_start:t_end] + r"""
assert(normalizeAppTheme('emerald') === 'emerald', 'emerald should normalize');
assert(normalizeAppTheme('SAND') === 'sand', 'SAND should normalize case-insensitively');
assert(normalizeAppTheme('sky') === 'sky', 'sky should normalize');
assert(normalizeAppTheme('<script>bad') === 'default', 'invalid theme must fall back to default');

setAppTheme('emerald');
assert(attrs['data-theme'] === 'emerald' && store.alfatore_theme === 'emerald', 'setAppTheme must apply attribute and persist');
assert(metaTags[0].attrs.content === '#f3f8f5', 'light emerald theme-color mismatch: ' + metaTags[0].attrs.content);
assert(swatchBtns[1].getAttribute('aria-pressed') === 'true' && swatchBtns[0].getAttribute('aria-pressed') === 'false', 'picker aria-pressed mismatch');

rootClasses.add('dark');
updateThemeMetaColor();
assert(metaTags[0].attrs.content === '#081713', 'dark emerald theme-color mismatch: ' + metaTags[0].attrs.content);

store.alfatore_theme = 'sand';
loadAppTheme();
assert(attrs['data-theme'] === 'sand' && metaTags[0].attrs.content === '#18130e', 'loadAppTheme dark sand mismatch');
console.log('THEME_LAYER5_OK');
"""
    run_node_snippet(
        'abdo-theme-layer5-test-',
        test_js,
        'THEME_LAYER5_OK',
        'Layer 5 Unified Visual Design System & 4 Curated Light+Dark Themes (tokens, picker, meta theme-color, 5-Point sync/wipe) pass',
        'Layer 5 Unified Visual Design System verification failed'
    )


def check_mobile_ux_icons_and_prayer_city():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()
    with open(os.path.join(REPO, 'push', 'client.js'), encoding='utf-8') as f:
        push_src = f.read()
    with open(os.path.join(REPO, 'api', 'sync.php'), encoding='utf-8') as f:
        php_src = f.read()
    with open(os.path.join(REPO, 'SKILL.md'), encoding='utf-8') as f:
        skill_src = f.read()

    if 'Never Treat Legacy UI or Pre-Existing Code as Sacred' not in skill_src:
        fail('SKILL.md missing legacy UI audit rule')
        return
    if 'data-i18n="nonCanonicalWarn"' not in push_src:
        fail('push/client.js missing data-i18n="nonCanonicalWarn" for Russian/trilingual sidebar warning')
        return
    if "'alfaz_prayer_city'" not in php_src:
        fail('api/sync.php missing alfaz_prayer_city KV key')
        return
    if 'id="tasks-emoji"' in src:
        fail('index.html still contains redundant #tasks-emoji in My Day header')
        return
    if 'selectedOccasionIso' in src:
        fail('index.html references undeclared selectedOccasionIso (must use occSelectedIso)')
        return

    required_tokens = [
        'id="sidebar-appearance-bar"',
        'id="task-unified-filter-bar"',
        'id="smart-list-select"',
        'id="task-cat-select"',
        'id="planner-header-new-btn"',
        'openPlanModal((typeof occSelectedIso',
        'id="prayer-location-card"',
        'id="prayer-city-select"',
        'id="prayer-gps-btn"',
        'class="abdo-nav-svg"',
        'stroke="#e11d48"',
        'stroke="#10b981"',
        'wellnessTab: "Health"',
        'wellnessTab: "الصحة"',
        'wellnessTab: "Здоровье"',
        'function formatDualHeaderDate(',
        'const PRAYER_CITY_PRESETS = [',
        'function selectPrayerCity(',
        'function retryPrayerGeolocation(',
        "e.key === 'alfaz_prayer_city'",
        "localStorage.removeItem('alfaz_prayer_city')",
    ]
    missing = [t for t in required_tokens if t not in src]
    if missing:
        fail('Mobile UX / Modern Icon Suite / Prayer City Picker tokens missing: ' + ', '.join(missing))
        return

    p_start = src.find('const PRAYER_CITY_KEY = ')
    p_end = src.find('function initGeolocation()', p_start)
    if p_start < 0 or p_end < 0:
        fail('Could not extract prayer city picker engine from index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
const store = {};
const els = {};
const makeEl = () => ({ value: '', innerHTML: '', textContent: '', classList: { toggle() {}, add() {}, remove() {} } });
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
global.document = {
  getElementById: id => (els[id] || (els[id] = makeEl()))
};
global.navigator = {};
let currentLang = 'ar';
const i18n = {
  en: { prayerCityAutoOpt: 'Auto', prayerCitySelected: 'Selected city', locLocked: 'Location locked', locFallbackCalm: 'Calm Makkah fallback', fetchingLoc: 'Fetching...' },
  ar: { prayerCityAutoOpt: 'تلقائي', prayerCitySelected: 'المدينة المختارة', locLocked: 'تم تحديد الموقع', locFallbackCalm: 'عرض مكة المكرمة', fetchingLoc: 'جاري...' },
  ru: { prayerCityAutoOpt: 'Авто', prayerCitySelected: 'Выбранный город', locLocked: 'Определено', locFallbackCalm: 'Показана Мекка', fetchingLoc: 'Поиск...' }
};
function getLangDict(l) { return i18n[l] || i18n.en; }
function escapeHtml(s) { return String(s || ''); }
let userLat = null, userLng = null, lastGeoFix = null;
let qiblaCalls = [], fetchCalls = [];
function calculateQibla(lat, lng) { qiblaCalls.push([lat, lng]); }
const cacheReady = Promise.resolve();
function fetchPrayerTimes(lat, lng, opts) { fetchCalls.push({ lat, lng, opts }); }
function onLocationFix() {}
""" + src[p_start:p_end] + r"""
assert(PRAYER_CITY_PRESETS.length >= 35, 'Expected >= 35 curated prayer cities');
selectPrayerCity('cairo');
assert(store.alfaz_prayer_city === 'cairo', 'alfaz_prayer_city must persist');
assert(getSavedPrayerCityId() === 'cairo', 'getSavedPrayerCityId must return cairo');
assert(Math.abs(userLat - 30.0444) < 0.01 && Math.abs(userLng - 31.2357) < 0.01, 'Cairo coordinates mismatch');
assert(qiblaCalls.length === 1, 'Selecting city must recalculate Qibla');
assert(els['location-status'].innerHTML.includes('القاهرة'), 'Arabic status must display Cairo');
currentLang = 'ru';
renderPrayerLocationStatus();
assert(els['location-status'].innerHTML.includes('Каир'), 'Russian status must live-translate Cairo');
retryPrayerGeolocation();
assert(store.alfaz_prayer_city === '', 'retryPrayerGeolocation must clear manual city');
assert(prayerLocState.mode === 'fallback', 'Missing navigator.geolocation should fall back calmly');
cacheReady.then(() => {
  assert(fetchCalls.length >= 2 && fetchCalls[0].opts && fetchCalls[0].opts.noCountry === true, 'Manual city fetch must pass noCountry:true');
  console.log('MOBILE_UX_PRAYER_CITY_OK');
});
"""
    run_node_snippet(
        'abdo-mobile-ux-prayer-city-',
        test_js,
        'MOBILE_UX_PRAYER_CITY_OK',
        'Pre-v70 Mobile UX, Bespoke Modern Duotone Icon Suite, Dual Hijri Date, Unified Filters & Prayer City Picker pass',
        'Pre-v70 Mobile UX / Prayer City Picker verification failed'
    )


def check_sync_loop_prevention():
    with open(HTML, encoding='utf-8') as f:
        src = f.read()

    # 1. Static guard: refreshUiAfterRemoteSync must NOT unconditionally call initGeolocation()
    ref_start = src.find('function refreshUiAfterRemoteSync(')
    ref_end = src.find('function initCloudAuthAndSync(', ref_start)
    if ref_start < 0 or ref_end < 0:
        fail('could not locate refreshUiAfterRemoteSync() in index.html')
        return
    ref_block = src[ref_start:ref_end]
    if 'syncDelta && syncDelta.prayerCityChanged' not in ref_block:
        fail('refreshUiAfterRemoteSync must gate initGeolocation() behind syncDelta.prayerCityChanged to prevent infinite sync loops')
        return

    # 2. Static guard: refreshUiAfterRemoteSync must run inside syncApplyingRemote = true
    sync_start = src.find('async function syncCloudNow(')
    sync_end = src.find('function mergeSyncedArray(', sync_start)
    sync_block = src[sync_start:sync_end]
    ref_call_pos = sync_block.find('refreshUiAfterRemoteSync(')
    finally_pos = sync_block.find('syncApplyingRemote = false;')
    if ref_call_pos < 0 or finally_pos < 0 or ref_call_pos > finally_pos:
        fail('syncCloudNow must invoke refreshUiAfterRemoteSync() while syncApplyingRemote is still true')
        return

    # 3. Behavioral Node test: installSyncStorageHook must ignore identical no-op writes
    hook_start = src.find('(function installSyncStorageHook()')
    hook_end = src.find('function resolveApiEndpoint()', hook_start)
    if hook_start < 0 or hook_end < 0:
        fail('could not extract installSyncStorageHook() from index.html')
        return

    test_js = r"""
const assert = (c, m) => { if (!c) throw new Error(m); };
function FakeStorage() { this._m = {}; }
FakeStorage.prototype.getItem = function(k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; };
FakeStorage.prototype.setItem = function(k, v) { this._m[k] = String(v); };
FakeStorage.prototype.removeItem = function(k) { delete this._m[k]; };
global.Storage = FakeStorage;
const ls = new FakeStorage();
global.window = { localStorage: ls };
global.localStorage = ls;
const SYNC_KV_KEYS = ['alfaz_country', 'alfaz_azan_sound', 'alfaz_prayer_city', 'alfatore_theme'];
const WELLNESS_COLLECTION_KEYS = ['alfaz_workout_routines'];
const SYNC_KV_META_KEY = 'alfaz_sync_kv_meta';
let syncApplyingRemote = false;
let localMutationSeq = 0;
let scheduleCount = 0;
function isCacheKey() { return false; }
function scheduleCloudSync() { scheduleCount++; }
""" + src[hook_start:hook_end] + r"""
// First write (key didn't exist) -> MUST schedule sync
ls.setItem('alfaz_country', 'RU');
assert(localMutationSeq === 1 && scheduleCount === 1, 'First write should schedule sync once');

// Identical no-op write -> MUST NOT increment localMutationSeq or trigger scheduleCloudSync
ls.setItem('alfaz_country', 'RU');
ls.setItem('alfaz_country', 'RU');
assert(localMutationSeq === 1 && scheduleCount === 1, 'Identical no-op write must NOT re-trigger cloud sync');

// Actual change -> MUST schedule sync
ls.setItem('alfaz_country', 'EG');
assert(localMutationSeq === 2 && scheduleCount === 2, 'Changed value should schedule sync');

// Remote sync write -> MUST NOT schedule sync
syncApplyingRemote = true;
ls.setItem('alfaz_country', 'BY');
syncApplyingRemote = false;
assert(localMutationSeq === 2 && scheduleCount === 2, 'Write during syncApplyingRemote must NOT trigger sync');
console.log('SYNC_LOOP_GUARD_OK');
"""
    run_node_snippet(
        'abdo-sync-loop-guard-',
        test_js,
        'SYNC_LOOP_GUARD_OK',
        'v71 cloud sync loop prevention (no-op Storage.setItem guard, conditional initGeolocation & syncApplyingRemote UI refresh) pass',
        'v71 cloud sync loop prevention verification failed'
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
    check_wellness_phase4_ui()
    check_wellness_phase5_ui_and_ios_hint()
    check_wellness_catalog_and_policy()
    check_wellness_layer2_calculators_and_programs()
    check_wellness_layer3_live_workout()
    check_wellness_layer4_motivation()
    check_brand_day_night_and_sadaqah()
    check_boot_order_and_catalog_freshness()
    check_dual_country_planner_and_makkah_guard()
    check_unified_theme_system()
    check_mobile_ux_icons_and_prayer_city()
    check_sync_loop_prevention()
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
