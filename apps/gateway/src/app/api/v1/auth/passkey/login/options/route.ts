import { NextResponse } from 'next/server';
import { generateAuthenticationOptions } from '@simplewebauthn/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const credentialId = searchParams.get('credentialId');

    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const rpID = host ? host.split(':')[0] : new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').hostname;

    const allowCredentials = credentialId ? [{
      id: credentialId,
      type: 'public-key' as const,
    }] : undefined;

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      allowCredentials,
    });

    const response = NextResponse.json(options);

    // Save auth challenge in an HTTP-only secure cookie
    response.cookies.set('hubbleid_auth_challenge', options.challenge, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 300, // 5 minutes
      path: '/',
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
