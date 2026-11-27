import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const state = searchParams.get('state');

    if (!state) {
      return NextResponse.json({ error: 'Missing state parameter' }, { status: 400 });
    }

    const transaction = await prisma.transaction.findUnique({
      where: { stateNonce: state },
      include: { tenant: true },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    if (transaction.status === 'COMPLETED') {
      let encryptedProfile = transaction.encryptedProfile;
      let syncWarning = false;

      if (encryptedProfile && encryptedProfile.startsWith('{')) {
        try {
          const parsed = JSON.parse(encryptedProfile);
          encryptedProfile = parsed.data;
          syncWarning = !!parsed.syncWarning;
        } catch (e) {
          // Fallback if not JSON
        }
      }
      
      // Zero-PII compliance: Immediately remove the encrypted profile from database
      if (transaction.encryptedProfile) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { encryptedProfile: null },
        });
      }

      return NextResponse.json({
        status: 'COMPLETED',
        encryptedProfile,
        syncWarning,
        verificationId: transaction.id,
        timestamp: transaction.updatedAt.toISOString(),
        targetOrigin: transaction.tenant.redirectUri,
        authMode: transaction.authMode,
      });
    }

    if (transaction.status === 'FAILED') {
      let error = 'VERIFICATION_FAILED';
      if (transaction.encryptedProfile && transaction.encryptedProfile.startsWith('{')) {
        try {
          const parsed = JSON.parse(transaction.encryptedProfile);
          error = parsed.error || error;
        } catch (e) {}
      }

      if (transaction.encryptedProfile) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { encryptedProfile: null },
        });
      }

      return NextResponse.json({ status: 'FAILED', error });
    }

    if (transaction.status === 'EXPIRED') {
      return NextResponse.json({ status: 'EXPIRED' });
    }

    return NextResponse.json({
      status: 'PENDING',
      challenge: transaction.challenge,
      browserPubKey: transaction.encryptedProfile || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
