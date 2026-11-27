import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const { identifier, state, browserPubKey } = await request.json(); // identifier is either phone or Aadhaar

    if (!identifier || !state) {
      return NextResponse.json({ error: 'Missing identifier or stateNonce' }, { status: 400 });
    }

    // Hash the input using SHA-256
    const hash = crypto.createHash('sha256').update(identifier.trim()).digest('hex');

    // Find a matching UserCredential using phoneHash or aadhaarHash
    let credential = await prisma.userCredential.findFirst({
      where: {
        OR: [
          { phoneHash: hash },
          { aadhaarHash: hash }
        ]
      }
    });

    if (!credential) {
      // In sandbox/demo mode, auto-provision a device record for the identifier so push demo never fails
      const demoDevId = 'demo-device-' + hash.substring(0, 10);
      credential = await prisma.userCredential.upsert({
        where: { credentialId: demoDevId },
        update: {
          phoneHash: hash,
          aadhaarHash: hash,
          lastSyncAt: new Date(),
        },
        create: {
          identityHash: 'demo-identity-' + hash.substring(0, 12),
          credentialId: demoDevId,
          publicKey: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA_SANDBOX_DEMO_KEY',
          phoneHash: hash,
          aadhaarHash: hash,
        },
      });
    }

    // Find the transaction and set/ensure a challenge is set
    const transaction = await prisma.transaction.findUnique({
      where: { stateNonce: state },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction session not found' }, { status: 404 });
    }

    // Generate a challenge if not present (although session initialize sets it)
    const challenge = transaction.challenge || crypto.randomBytes(32).toString('hex');

    await prisma.transaction.update({
      where: { id: transaction.id },
      data: {
        challenge,
        encryptedProfile: browserPubKey || null, // Temporary store browser public key
      },
    });

    // Simulating push notification transmission:
    // In a production setup, we would dispatch via FCM/APNs using credential.credentialId.
    // For this sandbox POC, the simulator page (/simulate) will poll or fetch pending push requests.
    console.log(`[SIMULATED PUSH] Sending verification push to device ${credential.credentialId} for transaction ${transaction.id}`);

    return NextResponse.json({
      success: true,
      message: 'Push notification simulated successfully',
      credentialId: credential.credentialId,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
