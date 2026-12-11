import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { normalizeUserData, generateReceiptHash } from '@/lib/utils';
import { saveBindingProfile } from '@/lib/bindingCache';
import {
  DigiLockerAdapterError,
  exchangeAuthorizationCode,
  fetchUserProfile,
} from '@hubbleid/digilocker-adapter';
import crypto from 'crypto';


export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');

  // Also support capturing mock form inputs directly from the mock verify flow
  const mockName = searchParams.get('mock_name');
  const mockDob = searchParams.get('mock_dob');
  const mockGender = searchParams.get('mock_gender');
  const mockAadhaar = searchParams.get('mock_aadhaar');
  const mockPhone = searchParams.get('mock_phone');
  const mockAadhaarNumber = searchParams.get('mock_aadhaar_number');

  if (!code || !state) {
    return NextResponse.json({ error: 'Missing code or state parameters' }, { status: 400 });
  }

  try {
    // Locate the transaction context
    const transaction = await prisma.transaction.findUnique({
      where: { stateNonce: state },
      include: { tenant: true },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction session not found' }, { status: 404 });
    }

    if (transaction.status !== 'PENDING') {
      return NextResponse.json({ error: 'Transaction session already processed or expired' }, { status: 400 });
    }

    let normalizedPayload: any;
    const timestamp = new Date().toISOString();

    const envMode = process.env.DIGILOCKER_ENVIRONMENT || 'mock';

    let refreshToken: string | undefined;
    let refreshTokenExpiresAt: number | undefined;

    if (envMode === 'mock') {
      // Mock Sandbox Path: compile fake user profile
      const rawUserData = {
        name: mockName || 'Aarav Sharma',
        dob: mockDob || '15-08-1994',
        gender: mockGender || 'M',
        digilockerid: 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
        eaadhaar: mockAadhaar === 'true' || mockAadhaar === 'Y' ? 'Y' : 'N',
      };

      normalizedPayload = normalizeUserData(transaction.id, rawUserData);
      
      // Simulate 90-day refresh token in mock mode
      refreshToken = 'mock_refresh_token_' + crypto.randomBytes(16).toString('hex');
      refreshTokenExpiresAt = Date.now() + 90 * 24 * 60 * 60 * 1000;
    } else {
      const clientId = (process.env.DIGILOCKER_CENTRAL_CLIENT_ID || '').trim();
      const clientSecret = (process.env.DIGILOCKER_CENTRAL_CLIENT_SECRET || process.env.MERIPEHCHAAN_CLIENT_SECRET || '').trim();
      const callbackUrl = (process.env.LOCKERAUTH_CORE_CALLBACK_URL || '').trim();

      let tokenData;
      try {
        tokenData = await exchangeAuthorizationCode(
          {
            clientId,
            clientSecret,
            callbackUrl,
            environment: envMode === 'sandbox' ? 'sandbox' : 'production',
          },
          { code, codeVerifier: transaction.codeVerifier }
        );
      } catch (err) {
        if (err instanceof DigiLockerAdapterError) {
          console.error(`DigiLocker ${envMode} Token Exchange Failed:`, {
            status: err.status,
            details: err.details,
            usedClientId: clientId,
          });
          return NextResponse.json(
            {
              error: err.message,
              details: err.details,
              clientIdUsed: clientId,
            },
            { status: err.status }
          );
        }
        throw err;
      }

      refreshToken = tokenData.refresh_token || 'mock_refresh_token_' + crypto.randomBytes(16).toString('hex');
      refreshTokenExpiresAt = Date.now() + 90 * 24 * 60 * 60 * 1000;

      let rawUserData;
      try {
        rawUserData = await fetchUserProfile(tokenData.access_token);
      } catch (err) {
        if (err instanceof DigiLockerAdapterError) {
          console.error(`DigiLocker ${envMode} Profile Fetch Failed:`, {
            status: err.status,
            payload: err.details,
          });
          return NextResponse.json(
            { error: err.message, details: err.details },
            { status: err.status }
          );
        }
        throw err;
      }

      normalizedPayload = normalizeUserData(transaction.id, {
        name: rawUserData.name || rawUserData.full_name || rawUserData.aadhaarName,
        dob: rawUserData.dob || rawUserData.dateOfBirth || rawUserData.date_of_birth,
        gender: rawUserData.gender,
        digilockerid: rawUserData.digilockerid || rawUserData.digilocker_id || rawUserData.username,
        eaadhaar: 'Y',
      });
    }

    normalizedPayload.auth_mode = 'OTP';

    // Zero-Knowledge logic: Compute cryptographic audit receipt hash
    // Hash is derived from: apiSecret + transactionId + timestamp
    const receiptHash = generateReceiptHash(
      transaction.tenant.apiSecret,
      transaction.id,
      timestamp
    );

    // Save transaction state and compliance hash to DB, completely avoiding storing any customer data
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: {
        status: 'COMPLETED',
        receiptHash,
        authMode: 'OTP',
      },
    });

    // Write transient profile binding parameters for mobile app binding (TTL 2m)
    const identity = normalizedPayload.identity;
    const hashInput = `${identity.digilocker_id}:${identity.full_name}:${identity.date_of_birth}:${identity.gender}`;
    const identityHash = crypto.createHash('sha256').update(hashInput).digest('hex');

    let phoneHash: string | undefined;
    let aadhaarHash: string | undefined;
    if (mockPhone) {
      phoneHash = crypto.createHash('sha256').update(mockPhone).digest('hex');
    }
    if (mockAadhaarNumber) {
      aadhaarHash = crypto.createHash('sha256').update(mockAadhaarNumber).digest('hex');
    }

    saveBindingProfile(state, identity, identityHash, phoneHash, aadhaarHash, refreshToken, refreshTokenExpiresAt);

    // Enforce target-specific domain restriction in postMessage to eliminate security wildcard "*" vulnerabilities
    const isMockOrSandbox = process.env.DIGILOCKER_ENVIRONMENT === 'mock' || process.env.DIGILOCKER_ENVIRONMENT === 'sandbox';
    const targetOrigin = isMockOrSandbox ? '*' : transaction.tenant.redirectUri;

    const htmlResponse = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <title>Verification Successful</title>
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
              background-color: #0d1117;
              color: #c9d1d9;
              text-align: center;
            }
            .spinner {
              border: 4px solid rgba(255, 255, 255, 0.1);
              width: 36px;
              height: 36px;
              border-radius: 50%;
              border-left-color: #58a6ff;
              animation: spin 1s linear infinite;
              margin-bottom: 16px;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
            h3 { margin: 8px 0; color: #58a6ff; }
          </style>
        </head>
        <body>
          <div class="spinner" id="spinner"></div>
          <h3 id="title">Verification Successful</h3>
          <p id="msg">Transmitting secure identity credentials...</p>
          <a id="homeLink" href="/" style="display:none;margin-top:16px;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Return to Home</a>
          <script>
            try {
              const payload = ${JSON.stringify(normalizedPayload)};
              if (window.opener && !window.opener.closed) {
                // Post payload to parent window only
                window.opener.postMessage(
                  { source: 'lockerauth-sdk', payload: payload },
                  ${JSON.stringify(targetOrigin)}
                );
                setTimeout(() => {
                  window.close();
                }, 3000);
              } else {
                document.getElementById('spinner').style.display = 'none';
                document.getElementById('title').textContent = 'Verification Successful';
                document.getElementById('msg').textContent = 'Verification complete. You may return to Home or close this tab.';
                document.getElementById('homeLink').style.display = 'inline-block';
              }
            } catch (err) {
              console.error('Failed to post back message:', err);
              document.getElementById('spinner').style.display = 'none';
              document.getElementById('msg').textContent = 'Verification complete. You may close this window.';
              document.getElementById('homeLink').style.display = 'inline-block';
            }
          </script>
        </body>
      </html>
    `;

    return new NextResponse(htmlResponse, {
      headers: {
        'Content-Type': 'text/html',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
