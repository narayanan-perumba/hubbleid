import {
  DigiLockerAdapterError,
  DigiLockerConfig,
  DigiLockerTokenResponse,
  DigiLockerUserProfile,
} from './types';

export const DEFAULT_DIGILOCKER_AUTHORIZE_URL =
  'https://digilocker.meripehchaan.gov.in/public/oauth2/1/authorize';
export const DEFAULT_DIGILOCKER_TOKEN_URL =
  'https://digilocker.meripehchaan.gov.in/public/oauth2/1/token';
export const DEFAULT_DIGILOCKER_USER_URL =
  'https://digilocker.meripehchaan.gov.in/public/oauth2/1/user';

export const DEFAULT_DIGILOCKER_PURPOSE = 'Digital ID wallet or credential issuance';
export const DEFAULT_DIGILOCKER_SERVICE_NAME = 'HubbleID';
export const MAX_CONSENT_PARAM_LENGTH = 50;

/**
 * Sanitize DigiLocker consent parameters (`purpose` and `service_name`):
 * strips disallowed characters outside [a-zA-Z0-9 _] and enforces the 50-char limit.
 */
export function sanitizeConsentParam(
  value: string | undefined | null,
  fallback: string
): string {
  const cleaned = (value || '')
    .replace(/[^a-zA-Z0-9 _]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CONSENT_PARAM_LENGTH)
    .trim();
  return cleaned || fallback.slice(0, MAX_CONSENT_PARAM_LENGTH);
}

/**
 * Build the DigiLocker OAuth 2.0 + PKCE authorization URL.
 */
export function buildAuthorizeUrl(params: {
  clientId: string;
  callbackUrl: string;
  state: string;
  codeChallenge: string;
  purpose?: string;
  serviceName?: string;
  authorizeUrl?: string;
}): string {
  const targetUrl = new URL(params.authorizeUrl || DEFAULT_DIGILOCKER_AUTHORIZE_URL);
  targetUrl.searchParams.append('response_type', 'code');
  targetUrl.searchParams.append('client_id', params.clientId.trim());
  targetUrl.searchParams.append('redirect_uri', params.callbackUrl.trim());
  targetUrl.searchParams.append('state', params.state);
  targetUrl.searchParams.append('code_challenge', params.codeChallenge);
  targetUrl.searchParams.append('code_challenge_method', 'S256');
  targetUrl.searchParams.append(
    'purpose',
    sanitizeConsentParam(params.purpose, DEFAULT_DIGILOCKER_PURPOSE)
  );
  targetUrl.searchParams.append(
    'service_name',
    sanitizeConsentParam(params.serviceName, DEFAULT_DIGILOCKER_SERVICE_NAME)
  );
  return targetUrl.toString();
}

/**
 * Exchange an authorization code + PKCE code_verifier for DigiLocker tokens.
 */
export async function exchangeAuthorizationCode(
  config: DigiLockerConfig,
  params: { code: string; codeVerifier: string }
): Promise<DigiLockerTokenResponse> {
  const tokenUrl = config.tokenUrl || DEFAULT_DIGILOCKER_TOKEN_URL;
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: params.code,
      grant_type: 'authorization_code',
      client_id: config.clientId.trim(),
      client_secret: config.clientSecret.trim(),
      redirect_uri: config.callbackUrl.trim(),
      code_verifier: params.codeVerifier,
    }),
  });

  const data = (await response.json()) as DigiLockerTokenResponse;
  if (!response.ok) {
    throw new DigiLockerAdapterError(
      data.error_description || data.error || 'DigiLocker token handshake failed',
      502,
      data
    );
  }

  return data;
}

/**
 * Refresh an existing DigiLocker access token using a stored refresh token.
 */
export async function refreshAccessToken(
  config: Pick<DigiLockerConfig, 'clientId' | 'clientSecret' | 'tokenUrl'>,
  refreshToken: string
): Promise<DigiLockerTokenResponse> {
  const tokenUrl = config.tokenUrl || DEFAULT_DIGILOCKER_TOKEN_URL;
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: config.clientId.trim(),
      client_secret: config.clientSecret.trim(),
    }),
  });

  const data = (await response.json()) as DigiLockerTokenResponse;
  if (!response.ok) {
    throw new DigiLockerAdapterError(
      data.error_description || 'DigiLocker token refresh failed. Consent may have been revoked.',
      401,
      data
    );
  }

  return data;
}

/**
 * Fetch the authenticated user's profile from DigiLocker using an access token.
 */
export async function fetchUserProfile(
  accessToken: string,
  userUrl?: string
): Promise<DigiLockerUserProfile> {
  const response = await fetch(userUrl || DEFAULT_DIGILOCKER_USER_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  const data = (await response.json()) as DigiLockerUserProfile;
  if (!response.ok) {
    throw new DigiLockerAdapterError(
      'Failed to retrieve profile data from DigiLocker',
      502,
      data
    );
  }

  return data;
}
