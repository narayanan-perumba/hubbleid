import { NextResponse } from 'next/server';
import {
  buildAuthorizeUrl,
  DEFAULT_DIGILOCKER_PURPOSE,
  DEFAULT_DIGILOCKER_SERVICE_NAME,
} from '@hubbleid/digilocker-adapter';
import { prisma } from '@/lib/db';

export async function GET(request: Request) {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  try {
    const { searchParams } = new URL(request.url);
    const state = searchParams.get('state');
    const codeChallenge = searchParams.get('code_challenge');

    if (!state || !codeChallenge) {
      return NextResponse.json(
        { error: 'Missing state or code_challenge query parameters.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const clientId = process.env.DIGILOCKER_CENTRAL_CLIENT_ID;
    const callbackUrl = process.env.LOCKERAUTH_CORE_CALLBACK_URL;

    if (!clientId || !callbackUrl) {
      return NextResponse.json(
        { error: 'Server environment misconfigured: Missing DigiLocker Client ID or Callback URL.' },
        { status: 500, headers: corsHeaders }
      );
    }

    const transaction = await prisma.transaction.findUnique({
      where: { stateNonce: state },
      include: { tenant: true },
    });

    const purpose =
      transaction?.purpose ||
      process.env.DIGILOCKER_DEFAULT_PURPOSE ||
      DEFAULT_DIGILOCKER_PURPOSE;
    const serviceName =
      transaction?.serviceName ||
      transaction?.tenant?.companyName ||
      process.env.DIGILOCKER_DEFAULT_SERVICE_NAME ||
      DEFAULT_DIGILOCKER_SERVICE_NAME;

    // Always target the official MeriPehchaan Authorised Partner OAuth portal
    const url = buildAuthorizeUrl({
      clientId,
      callbackUrl,
      state,
      codeChallenge,
      purpose,
      serviceName,
    });

    return NextResponse.json({ url }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
