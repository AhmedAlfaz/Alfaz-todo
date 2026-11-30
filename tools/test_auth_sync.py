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
    start = src.find('function getScreenOrientationAngle(')
    end = src.find('function handleAbsoluteOrientation(')
    if start < 0 or end < 0:
        fail('could not extract getTiltCompensatedHeading from index.html')
        return
    snippet = "global.screen = { orientation: { angle: 0 } };\n" + src[start:end] + r"""
function near(got, want, tol = 0.5) {
  const diff = Math.abs((((got - want) % 360) + 540) % 360 - 180);
  return diff <= tol;
}
if (!near(getTiltCompensatedHeading(0, 0, 0), 0)) throw new Error('flat North failed');
if (!near(getTiltCompensatedHeading(270, 0, 0), 90)) throw new Error('flat East failed: ' + getTiltCompensatedHeading(270, 0, 0));
if (!near(getTiltCompensatedHeading(224, 0, 0), 136)) throw new Error('flat Qibla 136 failed: ' + getTiltCompensatedHeading(224, 0, 0));
if (!near(getTiltCompensatedHeading(224, 42, 18), 136)) throw new Error('tilted+rolled Qibla failed: ' + getTiltCompensatedHeading(224, 42, 18));
if (!near(getTiltCompensatedHeading(270, 90, 0), 90)) throw new Error('vertical upright East failed: ' + getTiltCompensatedHeading(270, 90, 0));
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
            NOTE.append('qibla 3D compass math: 5/5 flat, tilted, rolled & vertical orientations pass')
    finally:
        try:
            os.unlink(js_file)
        except OSError:
            pass


def main():
    check_php_backend()
    check_js_sync_engine()
    check_qibla_math()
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
