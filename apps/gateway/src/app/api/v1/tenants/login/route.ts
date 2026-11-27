import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { apiKey, apiSecret } = body;

    if (!apiKey || !apiSecret) {
      return NextResponse.json(
        { error: 'Missing API Key or API Secret' },
        { status: 400 }
      );
    }

    const tenant = await prisma.tenant.findFirst({
      where: {
        apiKey,
        apiSecret,
      },
    });

    if (!tenant) {
      return NextResponse.json(
        { error: 'Invalid API Key or API Secret' },
        { status: 401 }
      );
    }

    if (!tenant.isActive) {
      return NextResponse.json(
        { error: 'This tenant account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    return NextResponse.json(tenant);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
