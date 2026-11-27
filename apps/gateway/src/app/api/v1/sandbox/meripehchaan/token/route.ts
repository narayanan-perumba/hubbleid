import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || '';
    let code = '';
    
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const text = await request.text();
      const params = new URLSearchParams(text);
      code = params.get('code') || '';
    } else {
      const json = await request.json();
      code = json.code || '';
    }

    // Decode username/Aadhaar from the mock code
    let username = '999912345678';
    if (code && code.startsWith('mock_sso_code_')) {
      try {
        const encoded = code.replace('mock_sso_code_', '');
        username = atob(encoded);
      } catch (err) {
        console.warn('Failed to parse mock code:', err);
      }
    }

    // Build Mock ID Token (JWT format: Header.Payload.Signature)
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
      return btoa(str)
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
    };

    const jwt = `${base64UrlEncode(header)}.${base64UrlEncode(payload)}.mock_signature_value`;

    return NextResponse.json({
      access_token: `mock_access_token_${username}`,
      token_type: 'Bearer',
      expires_in: 3600,
      scope: 'openid profile',
      id_token: jwt
    });
  } catch (error: any) {
    return NextResponse.json({ error: 'invalid_request', error_description: error.message }, { status: 400 });
  }
}
