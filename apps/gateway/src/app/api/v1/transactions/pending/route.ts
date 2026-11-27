import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// GET /api/v1/transactions/pending?credentialId=<deviceId>
// Called by the Flutter app every ~3 seconds to check for incoming push auth requests.
// Returns the oldest PENDING transaction that has a browserPubKey stored (meaning
// push/initialize was called and the browser is waiting for phone approval).
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const credentialId = searchParams.get('credentialId');

    if (!credentialId) {
      return NextResponse.json({ error: 'Missing credentialId parameter' }, { status: 400 });
    }

    // Fetch the registered device credential
    const credential = await prisma.userCredential.findUnique({
      where: { credentialId },
    });

    if (!credential) {
      return NextResponse.json({ pending: false });
    }

    // Find the latest PENDING transaction that has a browserPubKey stored
    // (encryptedProfile field is reused for temporary browserPubKey storage in push flow).
    const transaction = await prisma.transaction.findFirst({
      where: {
        status: 'PENDING',
        encryptedProfile: { not: null },
        // Restrict to transactions created in the last 5 minutes to avoid stale pushes
        createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
      },
      include: { tenant: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!transaction) {
      return NextResponse.json({ pending: false });
    }

    return NextResponse.json({
      pending: true,
      txId: transaction.stateNonce,
      transactionId: transaction.id,
      tenantName: transaction.tenant?.companyName || 'B2B Client',
      challenge: transaction.challenge || '',
      browserPubKey: transaction.encryptedProfile, // JWK string stored by push/initialize
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
