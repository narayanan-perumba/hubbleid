import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const redirectUri = searchParams.get('post_logout_redirect_uri') || '/';

  // Build the OIDC single logout response
  const isMock = process.env.MERIPEHCHAAN_MOCK_MODE !== 'false';
  
  const response = NextResponse.redirect(new URL(redirectUri, request.url).toString());
  
  // Clear any local hubbleID OIDC session cookies
  response.cookies.delete('hubbleid_sso_session');
  
  if (isMock) {
    return response;
  } else {
    // Redirect browser to MeriPehchaan's end session endpoint to sign out globally
    const logoutUrl = new URL(process.env.MERIPEHCHAAN_LOGOUT_URL || 'https://meripehchaan.gov.in/nsso/oauth/logout');
    logoutUrl.searchParams.set('client_id', process.env.MERIPEHCHAAN_CLIENT_ID || '');
    logoutUrl.searchParams.set('post_logout_redirect_uri', new URL(redirectUri, request.url).toString());
    return NextResponse.redirect(logoutUrl.toString());
  }
}
