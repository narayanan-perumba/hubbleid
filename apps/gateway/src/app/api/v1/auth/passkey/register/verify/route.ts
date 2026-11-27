import { NextResponse } from 'next/server';
import { verifyRegistrationResponse } from '@simplewebauthn/server';
import { prisma } from '@/lib/db';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  try {
    const credentialResponse = await request.json();
    const cookieStore = await cookies();
    const expectedChallenge = cookieStore.get('hubbleid_reg_challenge')?.value;
    const identityHash = cookieStore.get('hubbleid_reg_identity')?.value;

    if (!expectedChallenge || !identityHash) {
      return NextResponse.json({ error: 'Registration session expired or invalid' }, { status: 400 });
    }

    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const proto = request.headers.get('x-forwarded-proto') || (host && (host.includes('localhost') || host.includes('127.0.0.1')) ? 'http' : 'https');
    const expectedRPID = host ? host.split(':')[0] : new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').hostname;
    const expectedOrigin = host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');

    let verification: any;
    try {
      verification = await verifyRegistrationResponse({
        response: credentialResponse,
        expectedChallenge,
        expectedOrigin,
        expectedRPID,
        requireUserVerification: true,
      });
    } catch (verifyErr: any) {
      return NextResponse.json({ error: verifyErr.message || 'Biometric key verification failed' }, { status: 400 });
    }

    const { verified, registrationInfo } = verification;
    if (!verified || !registrationInfo) {
      return NextResponse.json({ error: 'Verification failed' }, { status: 400 });
    }

    const { credential } = registrationInfo;
    const { id, publicKey, counter } = credential;

    const publicKeyBase64 = Buffer.from(publicKey).toString('base64');
    const credentialIdBase64 = id;

    const pehchaanId = cookieStore.get('hubbleid_reg_pehchaan')?.value;

    // Persist the user credential
    await prisma.userCredential.create({
      data: {
        identityHash,
        credentialId: credentialIdBase64,
        publicKey: publicKeyBase64,
        counter,
        transports: JSON.stringify(credentialResponse.response.transports || []),
        pehchaanId: pehchaanId || null,
      },
    });

    const response = NextResponse.json({ success: true, credentialId: credentialIdBase64 });

    // Clear verification session cookies
    response.cookies.delete('hubbleid_reg_challenge');
    response.cookies.delete('hubbleid_reg_identity');
    response.cookies.delete('hubbleid_reg_pehchaan');

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
