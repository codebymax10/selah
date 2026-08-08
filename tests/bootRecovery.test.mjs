import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('a failed scope transition retries and then surfaces a way out', async () => {
  const source = await read('lib/LocalDataScopeGate.tsx');

  assert.match(source, /RETRY_DELAYS_MS\s*=\s*\[/, 'transitions must retry before giving up');
  assert.match(
    source,
    /attempt >= RETRY_DELAYS_MS\.length/,
    'retries must be bounded, then rethrow',
  );

  const failurePath = source.slice(source.indexOf('.catch(error =>'));
  assert.match(failurePath, /setFailed\(true\)/, 'a terminal failure must be recorded');
  assert.match(failurePath, /Sentry\.captureException/, 'a terminal failure must reach Sentry');

  // The gate wraps the navigator that releases the launch splash, so rendering
  // nothing on failure strands the app on the splash forever.
  assert.match(source, /failed \? \(/, 'failure must render a recovery surface');
  assert.match(source, /<RecoveryScreen/, 'failure must render a recovery surface');
  assert.match(source, /setRetryToken\(token => token \+ 1\)/, 'recovery must re-run the effect');
  assert.match(
    source,
    /}, \[authLoading, targetKey, user\?\.id, user\?\.is_anonymous, retryToken\]\)/,
    'the retry token must be an effect dependency',
  );
});

test('the recovery surface always uncovers the native launch screen', async () => {
  const source = await read('components/RecoveryScreen.tsx');
  assert.match(source, /NativeLaunchScreen\.hide\(\)/);
  assert.match(source, /SplashScreen\.hideAsync\(\)/);
});

test('leaving a session never requires the network', async () => {
  for (const path of ['lib/AuthContext.tsx', 'lib/GateContext.tsx']) {
    const source = await read(path);
    const calls = source.match(/supabase\.auth\.signOut\([^)]*\)/g) ?? [];
    assert.ok(calls.length > 0, `${path} must sign out somewhere`);
    for (const call of calls) {
      assert.match(
        call,
        /scope: 'local'/,
        `${path}: ${call} must use local scope so offline sign-out still works`,
      );
    }
  }
});
