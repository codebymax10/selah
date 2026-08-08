import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const ENTRY_POINTS = [
  'app/(auth)/sign-in.tsx',
  'app/onboarding.tsx',
];

test('OAuth entry points keep their page visible until the provider succeeds', async () => {
  for (const path of ENTRY_POINTS) {
    const source = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');
    const handlerStart = source.indexOf("async function handleProvider(provider: 'apple' | 'google')");
    const handlerEnd = source.indexOf('\n  async function ', handlerStart + 1);
    const handler = source.slice(handlerStart, handlerEnd);

    const cover = handler.indexOf('beginAuthHandoff();');
    const openProvider = handler.indexOf("await signInWithApple() : await signInWithGoogle()");

    assert.notEqual(cover, -1, `${path} must start the handoff veil`);
    assert.notEqual(openProvider, -1, `${path} must contain the provider call`);
    assert.ok(openProvider < cover, `${path} must cover the page only after OAuth succeeds`);
  }
});
