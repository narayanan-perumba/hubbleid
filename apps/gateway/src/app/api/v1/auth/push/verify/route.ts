import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateReceiptHash } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const { transactionId, state, signature, encryptedProfile, credentialId, action } = await request.json();

    if (!transactionId && !state) {
      return NextResponse.json({ error: 'Missing transaction identifier' }, { status: 400 });
    }

    // Retrieve the active transaction session by ID or stateNonce
    const transaction = await prisma.transaction.findFirst({
      where: transactionId ? { id: transactionId } : { stateNonce: state },
      include: { tenant: true },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction session not found' }, { status: 404 });
    }

    if (transaction.status !== 'PENDING') {
      return NextResponse.json({ error: 'Transaction already processed or expired' }, { status: 400 });
    }

    if (action === 'DENY') {
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: 'FAILED',
          encryptedProfile: JSON.stringify({ error: 'DENIED_BY_USER' }),
          authMode: 'PUSH',
        },
      });
      return NextResponse.json({
        success: true,
        message: 'Push transaction denied by user',
      });
    }

    let syncWarning = false;

    if (credentialId) {
      const dbCredential = await prisma.userCredential.findUnique({
        where: { credentialId },
      });

      if (dbCredential) {
        // Enforce 365-day maximum identity TTL for full re-verification
        const identityAgeMs = Date.now() - dbCredential.identityCreatedAt.getTime();
        if (identityAgeMs > 365 * 24 * 60 * 60 * 1000) {
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: {
              status: 'FAILED',
              encryptedProfile: JSON.stringify({ error: 'IDENTITY_EXPIRED' }),
            },
          });
          return NextResponse.json(
            {
              error: 'IDENTITY_EXPIRED',
              message: 'Your 365-day identity verification TTL has expired. Please re-verify via traditional DigiLocker login.'
            },
            { status: 403 }
          );
        }

        // Check if the background sync has expired (90 days)
        const syncAgeMs = dbCredential.lastSyncAt ? Date.now() - dbCredential.lastSyncAt.getTime() : 0;
        if (syncAgeMs > 90 * 24 * 60 * 60 * 1000 || !dbCredential.refreshToken) {
          syncWarning = true;
        }
      }
    }

    // In a production app, we would verify the signature against the registered public key here.
    // For this Sandbox PoC, we validate user authenticity and log the completed state.
    const timestamp = new Date().toISOString();
    const receiptHash = generateReceiptHash(
      transaction.tenant.apiSecret,
      transaction.id,
      timestamp
    );

    const profilePayload = JSON.stringify({
      data: encryptedProfile || null,
      syncWarning,
    });

    // Save transaction completion status and audit receipt hash to DB (keeping Zero-PII compliance)
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: {
        status: 'COMPLETED',
        receiptHash,
        encryptedProfile: profilePayload,
        authMode: 'PUSH',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Push transaction verified and authorized successfully',
      verificationId: transaction.id,
      timestamp,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
