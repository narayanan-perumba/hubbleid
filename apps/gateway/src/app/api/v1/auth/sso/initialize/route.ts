import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = searchParams.get('state');

  if (!state) {
    return NextResponse.json({ error: 'Missing transaction state parameter' }, { status: 400 });
  }

  // Dynamically resolve client-facing base URL from headers to prevent 0.0.0.0 redirection
  const hostHeader = request.headers.get('host') || new URL(request.url).host;
  const protocol = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https') ? 'https' : 'http');
  const baseAppUrl = `${protocol}://${hostHeader}`;

  const isMock = process.env.MERIPEHCHAAN_MOCK_MODE !== 'false';
  
  if (isMock) {
    // Redirect to local mock MeriPehchaan sandbox authorization page
    const mockAuthUrl = new URL('/sandbox/meripehchaan/authorize', baseAppUrl);
    mockAuthUrl.searchParams.set('redirect_uri', new URL('/api/v1/auth/sso/callback', baseAppUrl).toString());
    mockAuthUrl.searchParams.set('state', state);
    return NextResponse.redirect(mockAuthUrl.toString());
  } else {
    // Redirect to official government MeriPehchaan staging/production OIDC portal
    const officialAuthUrl = new URL(process.env.MERIPEHCHAAN_AUTH_URL || 'https://meripehchaan.gov.in/nsso/oauth/authorize');
    officialAuthUrl.searchParams.set('response_type', 'code');
    officialAuthUrl.searchParams.set('client_id', process.env.MERIPEHCHAAN_CLIENT_ID || '');
    officialAuthUrl.searchParams.set('redirect_uri', new URL('/api/v1/auth/sso/callback', baseAppUrl).toString());
    officialAuthUrl.searchParams.set('state', state);
    officialAuthUrl.searchParams.set('scope', 'openid profile');
    return NextResponse.redirect(officialAuthUrl.toString());
  }
}
