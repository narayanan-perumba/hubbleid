export type DigiLockerEnvironment = 'mock' | 'sandbox' | 'production';

export interface DigiLockerConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
  environment?: DigiLockerEnvironment;
  authorizeUrl?: string;
  tokenUrl?: string;
  userUrl?: string;
}

export interface DigiLockerTokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

export interface DigiLockerUserProfile {
  name?: string;
  full_name?: string;
  aadhaarName?: string;
  dob?: string;
  dateOfBirth?: string;
  date_of_birth?: string;
  gender?: string;
  digilockerid?: string;
  digilocker_id?: string;
  username?: string;
  eaadhaar?: string;
}

export class DigiLockerAdapterError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status = 502, details?: unknown) {
    super(message);
    this.name = 'DigiLockerAdapterError';
    this.status = status;
    this.details = details;
  }
}
