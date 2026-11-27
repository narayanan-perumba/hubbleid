import { NextResponse } from 'next/server';
import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import { prisma } from '@/lib/db';
import { cookies } from 'next/headers';
import { generateReceiptHash } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const { credentialResponse, state } = await request.json();
    const cookieStore = await cookies();
    const expectedChallenge = cookieStore.get('hubbleid_auth_challenge')?.value;

    if (!expectedChallenge) {
      return NextResponse.json({ error: 'Authentication session expired or invalid' }, { status: 400 });
    }

    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const proto = request.headers.get('x-forwarded-proto') || (host && (host.includes('localhost') || host.includes('127.0.0.1')) ? 'http' : 'https');
    const expectedRPID = host ? host.split(':')[0] : new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').hostname;
    const expectedOrigin = host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');

    const credentialId = credentialResponse.id;

    // Find the stored user credential in the database
    const dbCredential = await prisma.userCredential.findUnique({
      where: { credentialId },
    });

    if (!dbCredential) {
      return NextResponse.json({ error: 'Biometric key credential not found on server' }, { status: 404 });
    }

    // Decode public key from base64 back to Uint8Array
    const publicKeyBytes = new Uint8Array(Buffer.from(dbCredential.publicKey, 'base64'));

    let verification: any;
    try {
      verification = await verifyAuthenticationResponse({
        response: credentialResponse,
        expectedChallenge,
        expectedOrigin,
        expectedRPID,
        credential: {
          id: dbCredential.credentialId,
          publicKey: publicKeyBytes,
          counter: dbCredential.counter,
          transports: dbCredential.transports ? JSON.parse(dbCredential.transports) : undefined,
        },
        requireUserVerification: true,
      });
    } catch (verifyErr: any) {
      return NextResponse.json({ error: verifyErr.message || 'Biometric signature verification failed' }, { status: 400 });
    }

    const { verified, authenticationInfo } = verification;
    if (!verified || !authenticationInfo) {
      return NextResponse.json({ error: 'Verification failed' }, { status: 400 });
    }

    // Update the counter to prevent replay cloning attacks
    await prisma.userCredential.update({
      where: { id: dbCredential.id },
      data: { counter: authenticationInfo.newCounter },
    });

    // If state is provided, we associate this biometric authentication with the transaction session
    let transactionInfo = null;
    if (state) {
      const transaction = await prisma.transaction.findUnique({
        where: { stateNonce: state },
        include: { tenant: true },
      });

      if (transaction && transaction.status === 'PENDING') {
        const timestamp = new Date().toISOString();
        const receiptHash = generateReceiptHash(
          transaction.tenant.apiSecret,
          transaction.id,
          timestamp
        );

        await prisma.transaction.update({
          where: { id: transaction.id },
          data: {
            status: 'COMPLETED',
            receiptHash,
            authMode: 'PASSKEY',
          },
        });

        transactionInfo = {
          verificationId: transaction.id,
          timestamp,
          targetOrigin: transaction.tenant.redirectUri,
        };
      }
    }

    const response = NextResponse.json({
      success: true,
      identityHash: dbCredential.identityHash,
      transaction: transactionInfo,
    });

    // Clear verification session cookie
    response.cookies.delete('hubbleid_auth_challenge');

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
