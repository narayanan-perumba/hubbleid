import { NextResponse } from 'next/server';
import { getBindingProfile } from '@/lib/bindingCache';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const state = searchParams.get('state');

    if (!state) {
      return NextResponse.json({ error: 'Missing state parameter' }, { status: 400 });
    }

    const cached = getBindingProfile(state);
    if (!cached) {
      return NextResponse.json({ error: 'Binding session expired or not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      profile: cached.profile,
      identityHash: cached.identityHash,
      phoneHash: cached.phoneHash || null,
      aadhaarHash: cached.aadhaarHash || null,
      refreshToken: cached.refreshToken || null,
      refreshTokenExpiresAt: cached.refreshTokenExpiresAt || null,
      pehchaanId: cached.pehchaanId || null,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
