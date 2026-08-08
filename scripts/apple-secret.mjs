#!/usr/bin/env node
// Generates the Apple "client secret" JWT that Supabase's Apple provider needs for
// the WEB OAuth flow (used by the guest-upgrade linkIdentity path). Zero dependencies.
//
// Apple caps this secret at 6 months — when web Apple sign-in suddenly starts
// failing, it's expired: just re-run this and paste the new value into Supabase.
//
// Usage:
//   node scripts/apple-secret.mjs \
//     --team 7DU2H5L58U \
//     --kid <KEY_ID> \
//     --services com.selahbible.reader.signin \
//     --p8 ~/Downloads/AuthKey_<KEY_ID>.p8
//
// Then paste the printed JWT into:
//   Supabase → Authentication → Sign In / Providers → Apple → "Secret Key (for OAuth)"

import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

const teamId = arg('team');
const keyId = arg('kid');
const servicesId = arg('services');
const p8Path = arg('p8');

if (!teamId || !keyId || !servicesId || !p8Path) {
  console.error(
    'Missing args.\n  node scripts/apple-secret.mjs --team <TEAM_ID> --kid <KEY_ID> --services <SERVICES_ID> --p8 <path-to-.p8>',
  );
  process.exit(1);
}

const privateKey = readFileSync(p8Path.replace(/^~/, process.env.HOME ?? '~'), 'utf8');

const b64url = (input) =>
  Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const now = Math.floor(Date.now() / 1000);
const sixMonths = 60 * 60 * 24 * 180; // Apple's hard max is ~182.5 days; 180 stays safely under.

const header = { alg: 'ES256', kid: keyId };
const payload = {
  iss: teamId,
  iat: now,
  exp: now + sixMonths,
  aud: 'https://appleid.apple.com',
  sub: servicesId,
};

const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;

const signer = createSign('SHA256');
signer.update(signingInput);
signer.end();
// ES256 (per JWS) needs the raw r||s signature, not DER — that's what ieee-p1363 gives.
const signature = signer
  .sign({ key: privateKey, dsaEncoding: 'ieee-p1363' })
  .toString('base64')
  .replace(/=/g, '')
  .replace(/\+/g, '-')
  .replace(/\//g, '_');

const expiry = new Date((now + sixMonths) * 1000).toISOString().slice(0, 10);
console.log(`\nApple client secret (expires ${expiry} — rotate before then):\n`);
console.log(`${signingInput}.${signature}\n`);
