import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantId = searchParams.get('tenantId');

  try {
    const whereClause = tenantId ? { tenantId } : {};

    const transactions = await prisma.transaction.findMany({
      where: whereClause,
      include: {
        tenant: {
          select: {
            companyName: true,
            apiKey: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50, // Limit to recent 50 transactions
    });

    return NextResponse.json(transactions);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
