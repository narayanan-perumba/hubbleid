import {
  HubbleIDServerOptions,
  ReceiptVerificationResult,
  SessionInitResponse,
  VerifyOptions,
} from './types';

/**
 * Server-side client for initializing HubbleID sessions and verifying
 * cryptographic audit receipts without storing PII.
 */
export class HubbleIDServer {
  private readonly gatewayUrl: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly defaultPurpose?: string;
  private readonly defaultServiceName?: string;

  constructor(options: HubbleIDServerOptions) {
    if (!options.gatewayUrl || !options.apiKey || !options.apiSecret) {
      throw new Error('HubbleIDServer requires gatewayUrl, apiKey, and apiSecret');
    }
    this.gatewayUrl = options.gatewayUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.defaultPurpose = options.purpose;
    this.defaultServiceName = options.serviceName;
  }

  /**
   * Initialize a verification session from your backend.
   */
  public async initializeSession(options?: VerifyOptions): Promise<SessionInitResponse> {
    const response = await fetch(`${this.gatewayUrl}/api/v1/session/initialize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-lockerauth-key': this.apiKey,
      },
      body: JSON.stringify({
        flow: options?.flow ?? 'login',
        purpose: options?.purpose ?? this.defaultPurpose,
        serviceName: options?.serviceName ?? this.defaultServiceName,
      }),
    });

    const data = (await response.json()) as SessionInitResponse & { error?: string };
    if (!response.ok || !data.redirectUrl) {
      throw new Error(data.error || 'Failed to initialize HubbleID session');
    }

    return data;
  }

  /**
   * Verify a cryptographic receipt hash for a completed verification transaction.
   */
  public async verifyReceipt(
    transactionId: string,
    timestamp: string
  ): Promise<ReceiptVerificationResult> {
    const url = new URL(
      `${this.gatewayUrl}/api/v1/transactions/${encodeURIComponent(transactionId)}/verify-receipt`
    );
    url.searchParams.set('timestamp', timestamp);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'x-lockerauth-secret': this.apiSecret,
      },
    });

    const data = (await response.json()) as ReceiptVerificationResult & { error?: string };
    if (!response.ok) {
      return {
        verified: false,
        message: data.message || data.error || 'Receipt verification failed',
      };
    }

    return data;
  }
}
