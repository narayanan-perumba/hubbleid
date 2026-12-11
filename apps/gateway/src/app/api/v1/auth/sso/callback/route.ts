import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateReceiptHash, generateCodeChallenge } from '@/lib/utils';
import { saveBindingProfile } from '@/lib/bindingCache';
import crypto from 'crypto';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');

  if (!code || !state) {
    return NextResponse.json({ error: 'Missing OIDC callback parameters' }, { status: 400 });
  }

  // Resolve client-facing base URL to avoid 0.0.0.0 loopbacks
  const hostHeader = request.headers.get('host') || new URL(request.url).host;
  const protocol = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https') ? 'https' : 'http');
  const baseAppUrl = `${protocol}://${hostHeader}`;

  try {
    // 1. Locate the transaction context
    const transaction = await prisma.transaction.findUnique({
      where: { stateNonce: state },
      include: { tenant: true },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'SSO Transaction session not found' }, { status: 404 });
    }

    if (transaction.status !== 'PENDING') {
      const alreadyDoneHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="UTF-8" />
            <title>SSO Session Already Processed</title>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #0d1117; color: #c9d1d9; text-align: center; padding: 24px; }
              h3 { color: #58a6ff; margin-bottom: 8px; }
              p { color: #8b949e; max-width: 420px; font-size: 14px; }
              a { margin-top: 16px; display: inline-block; padding: 10px 18px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; }
            </style>
          </head>
          <body>
            <h3>SSO Session Already Completed</h3>
            <p>This authentication session has already been processed (status: ${transaction.status}). Start a new verification from the home page or close this tab.</p>
            <a href="/">Return to Home</a>
          </body>
        </html>
      `;
      return new NextResponse(alreadyDoneHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' },
      });
    }

    const isMock = process.env.MERIPEHCHAAN_MOCK_MODE !== 'false';
    let tokenData: any;

    // 2. OIDC Code Exchange
    if (isMock) {
      // In-line mock token generation to prevent self-signed certificate rejection by Node.js fetch
      let username = '999912345678';
      if (code && code.startsWith('mock_sso_code_')) {
        try {
          const encoded = code.replace('mock_sso_code_', '');
          username = Buffer.from(encoded, 'base64').toString('utf8');
        } catch (err) {
          console.warn('Failed to parse mock code:', err);
        }
      }

      // Build Mock ID Token
      const header = { alg: 'HS256', typ: 'JWT' };
      const payload = {
        iss: 'https://meripehchaan.gov.in',
        sub: `pehchaan_${username}`,
        aud: process.env.MERIPEHCHAAN_CLIENT_ID || '',
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        name: username === '999912345678' ? 'Aditya Sharma' : 'Custom SSO User',
        phone_number: '+91' + username.slice(-10),
        aadhaar_hash: `hash_${username}`
      };

      const base64UrlEncode = (obj: any) => {
        const str = JSON.stringify(obj);
        return Buffer.from(str)
          .toString('base64')
          .replace(/=/g, '')
          .replace(/\+/g, '-')
          .replace(/\//g, '_');
      };

      const jwt = `${base64UrlEncode(header)}.${base64UrlEncode(payload)}.mock_signature_value`;
      tokenData = {
        access_token: `mock_access_token_${username}`,
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'openid profile',
        id_token: jwt
      };
    } else {
      const tokenRes = await fetch(process.env.MERIPEHCHAAN_TOKEN_URL!, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          grant_type: 'authorization_code',
          client_id: process.env.MERIPEHCHAAN_CLIENT_ID!,
          client_secret: process.env.MERIPEHCHAAN_CLIENT_SECRET!,
          redirect_uri: new URL('/api/v1/auth/sso/callback', baseAppUrl).toString(),
        }),
      });
      tokenData = await tokenRes.json();
      if (!tokenRes.ok) {
        throw new Error(tokenData.error_description || 'SSO token exchange failed');
      }
    }

    // 3. Decode the JWT ID Token payload (claims)
    const jwtParts = tokenData.id_token.split('.');
    if (jwtParts.length < 2) {
      throw new Error('Malformed SSO ID Token');
    }
    const payloadJson = Buffer.from(jwtParts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const claims = JSON.parse(payloadJson);

    const pehchaanId = claims.sub; // Unique National SSO Identifier
    const name = claims.name || 'SSO Verified User';
    const phone = claims.phone_number || '';
    const aadhaarHash = claims.aadhaar_hash || '';

    // 4. Query DB for existing biometric/FIDO2 mapping
    const existingCredential = await prisma.userCredential.findUnique({
      where: { pehchaanId },
    });

    if (existingCredential) {
      // CASE A: User is already bound. Complete flow instantly
      const timestamp = new Date().toISOString();
      const receiptHash = generateReceiptHash(
        transaction.tenant.apiSecret,
        transaction.id,
        timestamp
      );

      // Update transaction status
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: 'COMPLETED',
          receiptHash,
          authMode: 'SSO',
        },
      });

      // Render postMessage redirect to return control to merchant parent window
      const isMockOrSandbox = process.env.DIGILOCKER_ENVIRONMENT === 'mock' || process.env.DIGILOCKER_ENVIRONMENT === 'sandbox';
      const targetOrigin = isMockOrSandbox ? '*' : transaction.tenant.redirectUri;
      const normalizedPayload = {
        verification_id: transaction.id,
        timestamp,
        status: 'VERIFIED',
        auth_mode: 'SSO',
        identity: {
          full_name: name,
          date_of_birth: claims.dob || '01-01-2000',
          gender: claims.gender || 'M',
          digilocker_id: pehchaanId,
          identity_verified_via: 'SSO_PEHCHAAN',
        },
      };

      const htmlResponse = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>SSO Successful</title>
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
            <h3 id="title">SSO Login Successful</h3>
            <p id="msg">Returning to secure merchant window...</p>
            <a id="homeLink" href="/" style="display:none;margin-top:16px;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">Return to Home</a>
            <script>
              try {
                const payload = ${JSON.stringify(normalizedPayload)};
                if (window.opener && !window.opener.closed) {
                  window.opener.postMessage(
                    { source: 'lockerauth-sdk', payload: payload },
                    ${JSON.stringify(targetOrigin)}
                  );
                  setTimeout(() => {
                    window.close();
                  }, 1500);
                } else {
                  document.getElementById('spinner').style.display = 'none';
                  document.getElementById('title').textContent = 'SSO Login Successful';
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
        headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' },
      });
    } else {
      // CASE B: First-time SSO login. Must bind local biometrics (FIDO2 Passkey)
      const mockDigilockerId = pehchaanId;
      const identity = {
        full_name: name,
        date_of_birth: claims.dob || '01-01-2000',
        gender: claims.gender || 'M',
        digilocker_id: mockDigilockerId,
        identity_verified_via: 'SSO_PEHCHAAN',
      };

      const hashInput = `${mockDigilockerId}:${name}:${identity.date_of_birth}:${identity.gender}`;
      const identityHash = crypto.createHash('sha256').update(hashInput).digest('hex');

      let phoneHash: string | undefined;
      if (phone) {
        phoneHash = crypto.createHash('sha256').update(phone.replace(/\+/g, '')).digest('hex');
      }

      // Save user to transient cache, including pehchaanId
      saveBindingProfile(
        state,
        identity,
        identityHash,
        phoneHash,
        aadhaarHash || undefined,
        undefined, // No refresh token needed for SSO checks
        undefined,
        pehchaanId
      );

      // Re-load gateway popup at the register_biometric step
      const codeChallenge = generateCodeChallenge(transaction.codeVerifier);
      const verifyPageUrl = new URL('/verify', baseAppUrl);
      verifyPageUrl.searchParams.set('state', state);
      verifyPageUrl.searchParams.set('code_challenge', codeChallenge);
      verifyPageUrl.searchParams.set('client_id', transaction.tenant.apiKey);
      verifyPageUrl.searchParams.set('step', 'register_biometric');
      verifyPageUrl.searchParams.set('pehchaanId', pehchaanId);

      return NextResponse.redirect(verifyPageUrl.toString());
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal SSO Callback Error' }, { status: 500 });
  }
}
