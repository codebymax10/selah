import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AppleRevocationError,
  createAppleClientSecret,
  revokeAppleAuthorization,
  type AppleServerConfig,
} from './apple.ts';

const NOW = 1_800_000_000;

async function makeConfig(): Promise<{
  config: AppleServerConfig;
  publicKey: CryptoKey;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const privateKey = new Uint8Array(await crypto.subtle.exportKey('pkcs8', keyPair.privateKey));
  const pem = [
    '-----BEGIN PRIVATE KEY-----',
    Buffer.from(privateKey).toString('base64').match(/.{1,64}/g)?.join('\n'),
    '-----END PRIVATE KEY-----',
  ].join('\n');

  return {
    config: {
      teamId: 'TEAM123456',
      keyId: 'KEY1234567',
      clientId: 'com.selahbible.reader',
      privateKeyPem: pem,
    },
    publicKey: keyPair.publicKey,
  };
}

function decodeBase64Url(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64url'));
}

function jwt(payload: object): string {
  return [
    Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url'),
    Buffer.from(JSON.stringify(payload)).toString('base64url'),
    '',
  ].join('.');
}

// Mirrors what the iOS client actually produces: expo-crypto digestStringAsync
// defaults to HEX, and that hashed nonce is what Apple echoes into id_token.nonce.
async function nonceClaim(rawNonce: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

test('creates a short-lived, valid ES256 Apple client secret', async () => {
  const { config, publicKey } = await makeConfig();
  const secret = await createAppleClientSecret(config, NOW);
  const [headerPart, payloadPart, signaturePart] = secret.split('.');

  assert.deepEqual(
    JSON.parse(Buffer.from(headerPart, 'base64url').toString()),
    { alg: 'ES256', kid: config.keyId },
  );
  assert.deepEqual(
    JSON.parse(Buffer.from(payloadPart, 'base64url').toString()),
    {
      iss: config.teamId,
      iat: NOW,
      exp: NOW + 300,
      aud: 'https://appleid.apple.com',
      sub: config.clientId,
    },
  );

  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    publicKey,
    new Uint8Array(decodeBase64Url(signaturePart)),
    new TextEncoder().encode(`${headerPart}.${payloadPart}`),
  );
  assert.equal(valid, true);
});

test('exchanges a fresh code, verifies its subject and nonce, then revokes the refresh token', async () => {
  const { config } = await makeConfig();
  const rawNonce = 'a-fresh-random-nonce-for-deletion';
  const calls: { url: string; body: URLSearchParams }[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: new URLSearchParams(String(init?.body ?? '')) });

    if (url.endsWith('/auth/token')) {
      return new Response(JSON.stringify({
        access_token: 'apple-access',
        refresh_token: 'apple-refresh',
        id_token: jwt({
          iss: 'https://appleid.apple.com',
          aud: config.clientId,
          exp: NOW + 600,
          sub: 'apple-user-123',
          nonce: await nonceClaim(rawNonce),
        }),
      }), { status: 200 });
    }
    return new Response('', { status: 200 });
  }) as typeof fetch;

  await revokeAppleAuthorization({
    authorizationCode: 'one-time-code',
    rawNonce,
    expectedSubjects: ['apple-user-123'],
    config,
    fetchImpl,
    nowSeconds: NOW,
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://appleid.apple.com/auth/token');
  assert.equal(calls[0].body.get('code'), 'one-time-code');
  assert.equal(calls[0].body.get('grant_type'), 'authorization_code');
  assert.equal(calls[1].url, 'https://appleid.apple.com/auth/revoke');
  assert.equal(calls[1].body.get('token'), 'apple-refresh');
  assert.equal(calls[1].body.get('token_type_hint'), 'refresh_token');
  assert.ok(calls[0].body.get('client_secret'));
  assert.equal(calls[0].body.get('client_secret'), calls[1].body.get('client_secret'));
});

test('rejects a different Apple account before token revocation', async () => {
  const { config } = await makeConfig();
  const rawNonce = 'a-fresh-random-nonce-for-deletion';
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    return new Response(JSON.stringify({
      access_token: 'apple-access',
      id_token: jwt({
        iss: 'https://appleid.apple.com',
        aud: config.clientId,
        exp: NOW + 600,
        sub: 'different-apple-user',
        nonce: await nonceClaim(rawNonce),
      }),
    }), { status: 200 });
  }) as typeof fetch;

  await assert.rejects(
    revokeAppleAuthorization({
      authorizationCode: 'one-time-code',
      rawNonce,
      expectedSubjects: ['apple-user-123'],
      config,
      fetchImpl,
      nowSeconds: NOW,
    }),
    (error: unknown) =>
      error instanceof AppleRevocationError && error.failure === 'identity_mismatch',
  );
  assert.equal(calls, 1);
});

test('treats an expired or reused authorization code as a reauthentication failure', async () => {
  const { config } = await makeConfig();
  const fetchImpl = (async () =>
    new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 })) as typeof fetch;

  await assert.rejects(
    revokeAppleAuthorization({
      authorizationCode: 'expired-code',
      rawNonce: 'a-fresh-random-nonce-for-deletion',
      expectedSubjects: ['apple-user-123'],
      config,
      fetchImpl,
      nowSeconds: NOW,
    }),
    (error: unknown) =>
      error instanceof AppleRevocationError && error.failure === 'reauthentication',
  );
});

// Regression guard: the server must compare against the SAME nonce form the iOS
// client produces. expo-crypto digestStringAsync defaults to lowercase HEX, and
// Apple echoes that exact string into id_token.nonce. A base64url comparison
// (the original bug) would reject every legitimate Apple deletion.
test('rejects a base64url-encoded nonce claim that does not match the client hex form', async () => {
  const { config } = await makeConfig();
  const rawNonce = 'a-fresh-random-nonce-for-deletion';
  const base64urlNonce = Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce)),
  ).toString('base64url');

  const fetchImpl = (async (input: string | URL | Request) => {
    if (String(input).endsWith('/auth/token')) {
      return new Response(JSON.stringify({
        refresh_token: 'apple-refresh',
        id_token: jwt({
          iss: 'https://appleid.apple.com',
          aud: config.clientId,
          exp: NOW + 600,
          sub: 'apple-user-123',
          nonce: base64urlNonce,
        }),
      }), { status: 200 });
    }
    return new Response('', { status: 200 });
  }) as typeof fetch;

  await assert.rejects(
    revokeAppleAuthorization({
      authorizationCode: 'one-time-code',
      rawNonce,
      expectedSubjects: ['apple-user-123'],
      config,
      fetchImpl,
      nowSeconds: NOW,
    }),
    (error: unknown) =>
      error instanceof AppleRevocationError && error.failure === 'reauthentication',
  );
});

// Apple/the SDK emit lowercase hex; accept it case-insensitively for safety.
test('accepts an uppercase hex nonce claim case-insensitively', async () => {
  const { config } = await makeConfig();
  const rawNonce = 'a-fresh-random-nonce-for-deletion';
  let revoked = false;

  const fetchImpl = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith('/auth/token')) {
      return new Response(JSON.stringify({
        refresh_token: 'apple-refresh',
        id_token: jwt({
          iss: 'https://appleid.apple.com',
          aud: config.clientId,
          exp: NOW + 600,
          sub: 'apple-user-123',
          nonce: (await nonceClaim(rawNonce)).toUpperCase(),
        }),
      }), { status: 200 });
    }
    if (url.endsWith('/auth/revoke')) revoked = true;
    return new Response('', { status: 200 });
  }) as typeof fetch;

  await revokeAppleAuthorization({
    authorizationCode: 'one-time-code',
    rawNonce,
    expectedSubjects: ['apple-user-123'],
    config,
    fetchImpl,
    nowSeconds: NOW,
  });
  assert.equal(revoked, true);
});
