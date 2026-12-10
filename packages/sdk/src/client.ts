import {
  HubbleIDClientOptions,
  NormalizedProfile,
  SessionInitResponse,
  VerifyOptions,
} from './types';

/**
 * Browser-side client for triggering "Verify with HubbleID" popups
 * and receiving Zero-Knowledge verified identity payloads via postMessage.
 */
export class HubbleIDClient {
  private readonly apiKey: string;
  private readonly gatewayUrl: string;
  private readonly defaultPurpose?: string;
  private readonly defaultServiceName?: string;
  private readonly popupWidth: number;
  private readonly popupHeight: number;

  constructor(options: HubbleIDClientOptions) {
    if (!options.apiKey) {
      throw new Error('HubbleIDClient requires an apiKey');
    }
    if (!options.gatewayUrl) {
      throw new Error('HubbleIDClient requires a gatewayUrl');
    }
    this.apiKey = options.apiKey;
    this.gatewayUrl = options.gatewayUrl.replace(/\/+$/, '');
    this.defaultPurpose = options.purpose;
    this.defaultServiceName = options.serviceName;
    this.popupWidth = options.popupWidth ?? 520;
    this.popupHeight = options.popupHeight ?? 680;
  }

  /**
   * Initialize a verification session and open the HubbleID gateway popup.
   * Resolves with the verified NormalizedProfile when the user completes verification.
   */
  public async verify(options?: VerifyOptions): Promise<NormalizedProfile> {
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
      throw new Error(data.error || 'Failed to initialize HubbleID verification session.');
    }

    const left = window.screen.width / 2 - this.popupWidth / 2;
    const top = window.screen.height / 2 - this.popupHeight / 2;

    const popup = window.open(
      data.redirectUrl,
      'HubbleID Verification',
      `width=${this.popupWidth},height=${this.popupHeight},top=${top},left=${left},resizable=yes,scrollbars=yes,status=no`
    );

    if (!popup) {
      throw new Error('Popup blocked. Please allow popups for this site to complete verification.');
    }

    return new Promise<NormalizedProfile>((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        clearInterval(closedCheck);
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== new URL(this.gatewayUrl).origin) {
          return;
        }
        if (event.data && event.data.source === 'lockerauth-sdk') {
          settled = true;
          cleanup();
          resolve(event.data.payload as NormalizedProfile);
        }
      };

      const closedCheck = setInterval(() => {
        if (popup.closed && !settled) {
          settled = true;
          cleanup();
          reject(new Error('Verification cancelled by user.'));
        }
      }, 500);

      window.addEventListener('message', onMessage);
    });
  }
}
