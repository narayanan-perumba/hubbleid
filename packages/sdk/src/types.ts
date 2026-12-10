export type AuthMode = 'OTP' | 'PASSKEY' | 'SCANNER' | 'PUSH' | 'SSO';

export interface NormalizedIdentity {
  full_name: string;
  date_of_birth: string;
  gender: string;
  digilocker_id: string;
  identity_verified_via: 'AADHAAR' | 'BASIC_PROFILE';
}

export interface NormalizedProfile {
  verification_id: string;
  timestamp: string;
  status: 'VERIFIED' | 'FAILED';
  auth_mode?: AuthMode;
  sync_warning?: boolean;
  identity: NormalizedIdentity;
}

export interface VerifyOptions {
  /** Exact purpose for accessing user documents (max 50 chars, alphanumeric/spaces/underscores) */
  purpose?: string;
  /** Brand or legal name of the requesting service (max 50 chars, alphanumeric/spaces/underscores) */
  serviceName?: string;
  /** Verification flow type */
  flow?: 'login' | 'onboard';
}

export interface HubbleIDClientOptions {
  /** Public B2B Tenant API key (hk_live_...) */
  apiKey: string;
  /** Base URL of your HubbleID Gateway (e.g. https://auth.yourdomain.com) */
  gatewayUrl: string;
  /** Default purpose declared on DigiLocker consent screen (max 50 chars) */
  purpose?: string;
  /** Default service name declared on DigiLocker consent screen (max 50 chars) */
  serviceName?: string;
  /** Popup window width in pixels (default: 520) */
  popupWidth?: number;
  /** Popup window height in pixels (default: 680) */
  popupHeight?: number;
}

export interface HubbleIDServerOptions {
  /** Base URL of your HubbleID Gateway */
  gatewayUrl: string;
  /** Public B2B Tenant API key (hk_live_...) */
  apiKey: string;
  /** Private B2B Tenant API secret (hs_live_...) */
  apiSecret: string;
  /** Default purpose declared on DigiLocker consent screen (max 50 chars) */
  purpose?: string;
  /** Default service name declared on DigiLocker consent screen (max 50 chars) */
  serviceName?: string;
}

export interface SessionInitResponse {
  transactionId: string;
  redirectUrl: string;
  stateNonce?: string;
}

export interface ReceiptVerificationResult {
  verified: boolean;
  transactionId?: string;
  companyName?: string;
  timestamp?: string;
  receiptHash?: string;
  message: string;
}
