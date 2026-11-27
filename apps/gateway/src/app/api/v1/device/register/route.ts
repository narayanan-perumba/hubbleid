import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { encryptToken } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const {
      identityHash,
      publicKey,
      deviceId,
      phoneHash,
      aadhaarHash,
      refreshToken,
      refreshTokenExpiresAt,
      pehchaanId
    } = await request.json();

    if (!identityHash || !publicKey || !deviceId) {
      return NextResponse.json({ error: 'Missing registration parameters' }, { status: 400 });
    }

    const encryptedToken = refreshToken ? encryptToken(refreshToken) : null;
    const expiresAtDate = refreshTokenExpiresAt ? new Date(Number(refreshTokenExpiresAt)) : null;

    // Check if the device is already registered
    const existing = await prisma.userCredential.findUnique({
      where: { credentialId: deviceId },
    });

    if (existing) {
      // Update the public key/identity reference
      await prisma.userCredential.update({
        where: { credentialId: deviceId },
        data: {
          identityHash,
          publicKey,
          counter: 0,
          phoneHash: phoneHash || null,
          aadhaarHash: aadhaarHash || null,
          refreshToken: encryptedToken,
          refreshTokenExpiresAt: expiresAtDate,
          pehchaanId: pehchaanId || null,
          lastSyncAt: new Date(),
          identityCreatedAt: new Date(), // Reset TTL upon fresh registration/binding
        },
      });
    } else {
      // Create new device credential mapping
      await prisma.userCredential.create({
        data: {
          identityHash,
          credentialId: deviceId,
          publicKey,
          counter: 0,
          phoneHash: phoneHash || null,
          aadhaarHash: aadhaarHash || null,
          refreshToken: encryptedToken,
          refreshTokenExpiresAt: expiresAtDate,
          pehchaanId: pehchaanId || null,
          lastSyncAt: new Date(),
          identityCreatedAt: new Date(),
        },
      });
    }

    return NextResponse.json({ success: true, message: 'Device registered successfully' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
