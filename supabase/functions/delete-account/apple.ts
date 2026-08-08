const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_TOKEN_URL = `${APPLE_ISSUER}/auth/token`;
const APPLE_REVOKE_URL = `${APPLE_ISSUER}/auth/revoke`;
const CLIENT_SECRET_TTL_SECONDS = 5 * 60;
const CLOCK_SKEW_SECONDS = 60;

export interface AppleServerConfig {
  teamId: string;
  keyId: string;
  clientId: string;
  privateKeyPem: string;
}

export type AppleRevocationFailure =
  | 'configuration'
  | 'reauthentication'
  | 'identity_mismatch'
  | 'upstream';

export class AppleRevocationError extends Error {
  readonly failure: AppleRevocationFailure;

  constructor(
    failure: AppleRevocationFailure,
    message: string,
  ) {
    super(message);
    this.name = 'AppleRevocationError';
    this.failure = failure;
  }
}

interface AppleTokenResponse {
  access_token?: string;
  expires_in?: number;
  id_token?: string;
  refresh_token?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface AppleIdentityClaims {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  sub?: string;
  nonce?: string;
}

export async function revokeAppleAuthorization({
  authorizationCode,
  rawNonce,
  expectedSubjects,
  config,
  fetchImpl = fetch,
  nowSeconds = Math.floor(Date.now() / 1000),
}: {
  authorizationCode: string;
  rawNonce: string;
  expectedSubjects: string[];
  config: AppleServerConfig;
  fetchImpl?: typeof fetch;
  nowSeconds?: number;
}): Promise<void> {
  validateConfig(config);
  if (!authorizationCode || !rawNonce) {
    throw new AppleRevocationError(
      'reauthentication',
      'A fresh Apple authorization is required.',
    );
  }
  if (expectedSubjects.length === 0) {
    throw new AppleRevocationError(
      'configuration',
      'The Apple identity on this account could not be verified.',
    );
  }

  const clientSecret = await createAppleClientSecret(config, nowSeconds);
  const tokenResponse = await postAppleForm(
    APPLE_TOKEN_URL,
    {
      client_id: config.clientId,
      client_secret: clientSecret,
      code: authorizationCode,
      grant_type: 'authorization_code',
    },
    fetchImpl,
    'token',
  );

  if (!tokenResponse.id_token) {
    throw new AppleRevocationError(
      'upstream',
      'Apple did not return an identity token.',
    );
  }

  const claims = decodeJwtPayload<AppleIdentityClaims>(tokenResponse.id_token);
  await validateAppleIdentityClaims({
    claims,
    rawNonce,
    expectedSubjects,
    clientId: config.clientId,
    nowSeconds,
  });

  const token = tokenResponse.refresh_token ?? tokenResponse.access_token;
  if (!token) {
    throw new AppleRevocationError(
      'upstream',
      'Apple did not return a token that can be revoked.',
    );
  }

  await postAppleForm(
    APPLE_REVOKE_URL,
    {
      client_id: config.clientId,
      client_secret: clientSecret,
      token,
      token_type_hint: tokenResponse.refresh_token ? 'refresh_token' : 'access_token',
    },
    fetchImpl,
    'revoke',
  );
}

export async function createAppleClientSecret(
  config: AppleServerConfig,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  validateConfig(config);

  const header = base64UrlEncodeJson({ alg: 'ES256', kid: config.keyId });
  const payload = base64UrlEncodeJson({
    iss: config.teamId,
    iat: nowSeconds,
    exp: nowSeconds + CLIENT_SECRET_TTL_SECONDS,
    aud: APPLE_ISSUER,
    sub: config.clientId,
  });
  const signingInput = `${header}.${payload}`;

  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey(
      'pkcs8',
      pemToBytes(config.privateKeyPem),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign'],
    );
  } catch {
    throw new AppleRevocationError(
      'configuration',
      'The Apple private key is invalid.',
    );
  }

  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(signingInput),
  );

  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

async function validateAppleIdentityClaims({
  claims,
  rawNonce,
  expectedSubjects,
  clientId,
  nowSeconds,
}: {
  claims: AppleIdentityClaims;
  rawNonce: string;
  expectedSubjects: string[];
  clientId: string;
  nowSeconds: number;
}) {
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  // The client (expo-apple-authentication via expo-crypto digestStringAsync,
  // which defaults to HEX) passes nonce = hex(SHA-256(rawNonce)) into the native
  // Sign in with Apple request, and Apple echoes that exact string into the
  // id_token `nonce` claim. So the server must compare against the lowercase hex
  // SHA-256 of the raw nonce, NOT a base64url digest.
  const expectedNonce = await sha256Hex(rawNonce);
  const tokenNonce = typeof claims.nonce === 'string' ? claims.nonce.toLowerCase() : undefined;

  if (
    claims.iss !== APPLE_ISSUER ||
    !audiences.includes(clientId) ||
    typeof claims.exp !== 'number' ||
    claims.exp < nowSeconds - CLOCK_SKEW_SECONDS ||
    tokenNonce !== expectedNonce
  ) {
    throw new AppleRevocationError(
      'reauthentication',
      'Apple could not verify the fresh authorization.',
    );
  }

  if (!claims.sub || !expectedSubjects.includes(claims.sub)) {
    throw new AppleRevocationError(
      'identity_mismatch',
      'The selected Apple Account does not match this Selah account.',
    );
  }
}

async function postAppleForm(
  url: string,
  fields: Record<string, string>,
  fetchImpl: typeof fetch,
  operation: 'token' | 'revoke',
): Promise<AppleTokenResponse> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(fields).toString(),
    });
  } catch {
    throw new AppleRevocationError(
      'upstream',
      'Apple could not be reached. Please try again.',
    );
  }

  const body = await readAppleResponse(response);
  if (response.ok) return body;

  if (body.error === 'invalid_client') {
    throw new AppleRevocationError(
      'configuration',
      'Apple account deletion is temporarily unavailable.',
    );
  }
  if (operation === 'token' && body.error === 'invalid_grant') {
    throw new AppleRevocationError(
      'reauthentication',
      'The Apple confirmation expired or was already used. Please try again.',
    );
  }

  throw new AppleRevocationError(
    'upstream',
    'Apple could not revoke this authorization. Please try again.',
  );
}

async function readAppleResponse(response: Response): Promise<AppleTokenResponse> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as AppleTokenResponse;
  } catch {
    return {};
  }
}

function validateConfig(config: AppleServerConfig) {
  if (!config.teamId || !config.keyId || !config.clientId || !config.privateKeyPem) {
    throw new AppleRevocationError(
      'configuration',
      'Apple account deletion is not configured.',
    );
  }
}

function decodeJwtPayload<T>(jwt: string): T {
  const payload = jwt.split('.')[1];
  if (!payload) {
    throw new AppleRevocationError(
      'reauthentication',
      'Apple returned an invalid identity token.',
    );
  }

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    return JSON.parse(new TextDecoder().decode(base64ToBytes(padded))) as T;
  } catch {
    throw new AppleRevocationError(
      'reauthentication',
      'Apple returned an invalid identity token.',
    );
  }
}

function pemToBytes(pem: string): ArrayBuffer {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '');
  const decoded = base64ToBytes(base64);
  const bytes = new Uint8Array(decoded.byteLength);
  bytes.set(decoded);
  return bytes.buffer;
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function base64UrlEncodeJson(value: unknown): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(value)));
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
