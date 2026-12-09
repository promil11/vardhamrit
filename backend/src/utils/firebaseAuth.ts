import jwt, { JwtHeader } from 'jsonwebtoken';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CachedCerts {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CachedCerts | null = null;

export interface VerifiedFirebaseToken {
  uid: string;
  phone_number?: string;
  email?: string;
  auth_time?: number;
  [key: string]: any;
}

/**
 * Fetches and caches Google's public x509 certificates for verifying Firebase ID tokens.
 */
async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() < certCache.expiresAt) {
    return certCache.certs;
  }

  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${response.status})`);
  }

  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  certCache = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSeconds) * 1000,
  };

  return certs;
}

/**
 * Verifies a Firebase Auth ID token using Google's RS256 public certificates.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('Firebase ID token is required');
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || 'vardhamrit').trim();
  const decodedComplete = jwt.decode(idToken, { complete: true }) as {
    header?: JwtHeader;
    payload?: any;
  } | null;

  const kid = decodedComplete?.header?.kid;
  const alg = decodedComplete?.header?.alg;

  if (!kid || alg !== 'RS256') {
    throw new Error('Invalid Firebase token header');
  }

  let certs = await getFirebasePublicCerts();
  let publicCert = certs[kid];

  // Refresh cache once if key rotated
  if (!publicCert) {
    certCache = null;
    certs = await getFirebasePublicCerts();
    publicCert = certs[kid];
  }

  if (!publicCert) {
    throw new Error('Unable to find matching Firebase signing certificate');
  }

  const verified = jwt.verify(idToken, publicCert, {
    algorithms: ['RS256'],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  }) as VerifiedFirebaseToken;

  if (!verified.sub || typeof verified.sub !== 'string') {
    throw new Error('Invalid Firebase token subject');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (verified.auth_time && Number(verified.auth_time) > nowSeconds + 300) {
    throw new Error('Invalid Firebase token auth_time');
  }

  return {
    ...verified,
    uid: verified.sub,
  };
}
