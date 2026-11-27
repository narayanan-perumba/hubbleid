import { NextResponse } from 'next/server';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { identityHash, pehchaanId } = await request.json();
    if (!identityHash) {
      return NextResponse.json({ error: 'Missing identityHash' }, { status: 400 });
    }

    const rpName = 'hubbleID Identity Gateway';
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const rpID = host ? host.split(':')[0] : new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').hostname;

    // Fetch existing user credentials to prevent re-registering the same authenticator
    const userCredentials = await prisma.userCredential.findMany({
      where: { identityHash },
    });

    const excludeCredentials = userCredentials.map((cred: { credentialId: string }) => ({
      id: cred.credentialId,
      type: 'public-key' as const,
    }));

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userID: Buffer.from(identityHash, 'hex'),
      userName: `user-${identityHash.substring(0, 8)}`,
      userDisplayName: `User (${identityHash.substring(0, 8)})`,
      attestationType: 'none',
      excludeCredentials,
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
        authenticatorAttachment: 'platform', // Force native platform biometrics (TouchID/FaceID/Windows Hello)
      },
    });

    const response = NextResponse.json(options);

    // Store challenge in an HTTP-only secure cookie for validation in the next step
    response.cookies.set('hubbleid_reg_challenge', options.challenge, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 300, // 5 minutes
      path: '/',
    });

    response.cookies.set('hubbleid_reg_identity', identityHash, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 300,
      path: '/',
    });

    if (pehchaanId) {
      response.cookies.set('hubbleid_reg_pehchaan', pehchaanId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 300,
        path: '/',
      });
    }

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
