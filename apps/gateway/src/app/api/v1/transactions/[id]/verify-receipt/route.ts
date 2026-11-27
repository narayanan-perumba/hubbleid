import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateReceiptHash } from '@/lib/utils';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const timestamp = searchParams.get('timestamp');
  const secretHeader = request.headers.get('x-lockerauth-secret');

  if (!timestamp) {
    return NextResponse.json({ error: 'Missing timestamp parameter' }, { status: 400 });
  }

  if (!secretHeader) {
    return NextResponse.json({ error: 'Missing client credentials (x-lockerauth-secret)' }, { status: 401 });
  }

  try {
    const transaction = await prisma.transaction.findUnique({
      where: { id },
      include: { tenant: true },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    if (transaction.tenant.apiSecret !== secretHeader) {
      return NextResponse.json({ error: 'Unauthorized credentials' }, { status: 403 });
    }

    if (transaction.status !== 'COMPLETED') {
      return NextResponse.json({ error: 'Transaction is not in COMPLETED status' }, { status: 400 });
    }

    // Recompute target hash
    const expectedHash = generateReceiptHash(
      transaction.tenant.apiSecret,
      transaction.id,
      timestamp
    );

    const isVerified = transaction.receiptHash === expectedHash;

    if (isVerified) {
      return NextResponse.json({
        verified: true,
        transactionId: transaction.id,
        companyName: transaction.tenant.companyName,
        timestamp,
        receiptHash: transaction.receiptHash,
        message: 'Cryptographic receipt successfully verified. Log integrity confirmed.',
      });
    } else {
      return NextResponse.json({
        verified: false,
        message: 'Cryptographic mismatch. The receipt hash or timestamp does not align.',
      }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
