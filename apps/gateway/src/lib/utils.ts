import crypto from 'crypto';

// Helper to encode a buffer to base64url (RFC 4648)
export const base64UrlEncode = (buf: Buffer): string => {
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
};

// PKCE Code Verifier generation (32 bytes high entropy)
export const generateCodeVerifier = (): string => {
  return base64UrlEncode(crypto.randomBytes(32));
};

// PKCE Code Challenge generation (S256)
export const generateCodeChallenge = (verifier: string): string => {
  const hash = crypto.createHash('sha256').update(verifier).digest();
  return base64UrlEncode(hash);
};

// Generate random developer credentials
export const generateApiKey = (): string => {
  return 'hk_live_' + crypto.randomBytes(16).toString('hex');
};

export const generateApiSecret = (): string => {
  return 'hs_live_' + crypto.randomBytes(24).toString('hex');
};

// Generate a secure, deterministic receipt hash for audits (no PII persisted)
export const generateReceiptHash = (
  apiSecret: string,
  transactionId: string,
  timestamp: string
): string => {
  return crypto
    .createHash('sha256')
    .update(`${apiSecret}:${transactionId}:${timestamp}`)
    .digest('hex');
};

// Normalize government profile payload
export interface NormalizedProfile {
  verification_id: string;
  timestamp: string;
  status: 'VERIFIED' | 'FAILED';
  auth_mode?: 'OTP' | 'PASSKEY' | 'SCANNER' | 'PUSH' | 'SSO';
  identity: {
    full_name: string;
    date_of_birth: string;
    gender: string;
    digilocker_id: string;
    identity_verified_via: 'AADHAAR' | 'BASIC_PROFILE';
  };
}

export const normalizeUserData = (
  transactionId: string,
  rawUserData: any
): NormalizedProfile => {
  return {
    verification_id: transactionId,
    timestamp: new Date().toISOString(),
    status: 'VERIFIED',
    identity: {
      full_name: rawUserData.name || 'John Doe',
      date_of_birth: rawUserData.dob || '01-01-2000',
      gender: rawUserData.gender || 'M',
      digilocker_id: rawUserData.digilockerid || 'digilocker-mock-id',
      identity_verified_via: rawUserData.eaadhaar === 'Y' ? 'AADHAAR' : 'BASIC_PROFILE',
    },
  };
};

// Cryptographic helpers for securing tokens in database (Zero-PII compliance)
const getEncryptionKey = (): Buffer => {
  const envKey = process.env.TOKEN_ENCRYPTION_KEY;
  if (!envKey) {
    throw new Error(
      'TOKEN_ENCRYPTION_KEY environment variable is required. Generate one with: openssl rand -hex 32'
    );
  }
  return Buffer.from(envKey.padEnd(32, '0').slice(0, 32), 'utf8');
};

export const encryptToken = (text: string): string => {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
};

export const decryptToken = (encryptedText: string): string => {
  const parts = encryptedText.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted token format');
  }
  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encrypted = parts[2];
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};
