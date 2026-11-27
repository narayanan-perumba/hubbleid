import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { decryptToken, encryptToken } from '@/lib/utils';
import {
  DigiLockerAdapterError,
  fetchUserProfile,
  refreshAccessToken,
} from '@hubbleid/digilocker-adapter';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const { credentialId, simulateDrift } = await request.json();

    if (!credentialId) {
      return NextResponse.json({ error: 'Missing credentialId' }, { status: 400 });
    }

    // 1. Fetch user credentials
    const credential = await prisma.userCredential.findUnique({
      where: { credentialId },
    });

    if (!credential) {
      return NextResponse.json({ error: 'Device credential not found' }, { status: 404 });
    }

    // Support timeline simulation travel
    if (simulateDrift === '95_DAYS') {
      const pastSync = new Date(Date.now() - 95 * 24 * 60 * 60 * 1000);
      const pastExpiry = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      
      await prisma.userCredential.update({
        where: { credentialId },
        data: {
          lastSyncAt: pastSync,
          refreshTokenExpiresAt: pastExpiry,
        },
      });
      
      return NextResponse.json({
        success: true,
        message: 'Simulated 95 days drift. Refresh token is expired, background sync offline.',
        lastSyncAt: pastSync.toISOString(),
        refreshTokenExpiresAt: pastExpiry.toISOString(),
      });
    }

    if (simulateDrift === '366_DAYS') {
      const pastSync = new Date(Date.now() - 366 * 24 * 60 * 60 * 1000);
      const pastExpiry = new Date(Date.now() - 276 * 24 * 60 * 60 * 1000);
      const pastIdentity = new Date(Date.now() - 366 * 24 * 60 * 60 * 1000);
      
      await prisma.userCredential.update({
        where: { credentialId },
        data: {
          lastSyncAt: pastSync,
          refreshTokenExpiresAt: pastExpiry,
          identityCreatedAt: pastIdentity,
        },
      });
      
      return NextResponse.json({
        success: true,
        message: 'Simulated 366 days drift. 365-day Identity TTL expired, full re-verification required.',
        lastSyncAt: pastSync.toISOString(),
        refreshTokenExpiresAt: pastExpiry.toISOString(),
      });
    }

    if (!credential.refreshToken) {
      return NextResponse.json({ error: 'No refresh token bound to this device' }, { status: 400 });
    }

    // 2. Check if the refresh token is already expired
    if (credential.refreshTokenExpiresAt && new Date() > credential.refreshTokenExpiresAt) {
      // Clear token since it is expired and unusable
      await prisma.userCredential.update({
        where: { credentialId },
        data: {
          refreshToken: null,
          refreshTokenExpiresAt: null,
        },
      });
      return NextResponse.json({
        success: false,
        error: 'REFRESH_TOKEN_EXPIRED',
        message: 'The 90-day DigiLocker refresh token has expired. Please re-verify via PIN/OTP.'
      }, { status: 401 });
    }

    let decryptedToken: string;
    try {
      decryptedToken = decryptToken(credential.refreshToken);
    } catch (err) {
      return NextResponse.json({ error: 'Failed to decrypt refresh token. Master key mismatch?' }, { status: 500 });
    }

    const envMode = process.env.DIGILOCKER_ENVIRONMENT || 'mock';

    // 3. Process the refresh flow
    if (envMode === 'mock') {
      // Simulate server-to-server call & token rotation
      const newMockRefreshToken = 'mock_refresh_token_rotated_' + crypto.randomBytes(16).toString('hex');
      const newExpiry = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000); // Reset 90 days

      await prisma.userCredential.update({
        where: { credentialId },
        data: {
          refreshToken: encryptToken(newMockRefreshToken),
          refreshTokenExpiresAt: newExpiry,
          lastSyncAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Mock synchronization completed successfully.',
        lastSyncAt: new Date().toISOString(),
        refreshTokenExpiresAt: newExpiry.toISOString(),
      });
    } else {
      // Live Sandbox / Production path
      try {
        let tokenData;
        try {
          tokenData = await refreshAccessToken(
            {
              clientId: process.env.DIGILOCKER_CENTRAL_CLIENT_ID!,
              clientSecret: process.env.DIGILOCKER_CENTRAL_CLIENT_SECRET!,
            },
            decryptedToken
          );
        } catch (err) {
          if (err instanceof DigiLockerAdapterError) {
            // Token is likely revoked or invalid. Clear it from database.
            await prisma.userCredential.update({
              where: { credentialId },
              data: {
                refreshToken: null,
                refreshTokenExpiresAt: null,
              },
            });
            return NextResponse.json({
              success: false,
              error: 'TOKEN_REVOKED',
              message: err.message,
            }, { status: 401 });
          }
          throw err;
        }

        // Token refreshed successfully. Get updated profile.
        try {
          await fetchUserProfile(tokenData.access_token);
        } catch (err) {
          if (err instanceof DigiLockerAdapterError) {
            return NextResponse.json({
              success: false,
              error: 'PROFILE_FETCH_FAILED',
              message: 'Successfully refreshed token but failed to pull updated user details from DigiLocker.',
            }, { status: 502 });
          }
          throw err;
        }

        // Rotates the refresh token if a new one is issued, otherwise updates existing expiry
        const rotatedToken = tokenData.refresh_token ? encryptToken(tokenData.refresh_token) : credential.refreshToken;
        const newExpiry = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

        await prisma.userCredential.update({
          where: { credentialId },
          data: {
            refreshToken: rotatedToken,
            refreshTokenExpiresAt: newExpiry,
            lastSyncAt: new Date(),
          },
        });

        return NextResponse.json({
          success: true,
          message: 'DigiLocker synchronization completed successfully.',
          lastSyncAt: new Date().toISOString(),
          refreshTokenExpiresAt: newExpiry.toISOString(),
        });
      } catch (networkErr: any) {
        return NextResponse.json({
          success: false,
          error: 'NETWORK_ERROR',
          message: networkErr.message || 'Failed to connect to DigiLocker services during synchronization.',
        }, { status: 503 });
      }
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { credentialId } = await request.json();
    if (!credentialId) {
      return NextResponse.json({ error: 'Missing credentialId' }, { status: 400 });
    }

    await prisma.userCredential.deleteMany({
      where: { credentialId },
    });

    return NextResponse.json({
      success: true,
      message: 'Device credential unbound and deleted successfully.',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
