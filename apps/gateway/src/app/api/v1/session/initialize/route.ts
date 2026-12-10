import { NextResponse } from 'next/server';
import { prisma, supabase, isSupabaseConfigured } from '@/lib/db';
import crypto from 'crypto';
import { generateCodeVerifier, generateCodeChallenge } from '@/lib/utils';
import {
  DEFAULT_DIGILOCKER_PURPOSE,
  DEFAULT_DIGILOCKER_SERVICE_NAME,
  sanitizeConsentParam,
} from '@hubbleid/digilocker-adapter';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-lockerauth-key',
};

export async function GET() {
  return NextResponse.json(
    {
      status: 'active',
      service: 'HubbleID Session Initialization Service',
      endpoint: '/api/v1/session/initialize',
      method: 'POST',
      description: 'Initializes a secure authentication transaction session.',
      usage: {
        headers: {
          'Content-Type': 'application/json',
          'x-lockerauth-key': '<YOUR_TENANT_API_KEY>',
        },
        body: {
          flow: 'login | onboard (default: login)',
        },
      },
    },
    { headers: corsHeaders }
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const flow = body.flow || 'login';
    const authKey =
      request.headers.get('x-lockerauth-key') ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
      body.apiKey ||
      body.client_id;

    if (!authKey) {
      return NextResponse.json(
        {
          error: 'Missing API Key (x-lockerauth-key)',
          hint: 'Please provide your Tenant API Key via the header "x-lockerauth-key" or request body property "apiKey".',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    let tenant: any;
    if (isSupabaseConfigured) {
      const { data: supabaseTenant } = await supabase
        .from('Tenant')
        .select('*')
        .eq('apiKey', authKey)
        .maybeSingle();
      if (supabaseTenant) tenant = supabaseTenant;
    }

    if (!tenant) {
      tenant = await prisma.tenant.findUnique({
        where: { apiKey: authKey },
      });
    }

    if (!tenant) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid API Key' },
        { status: 403, headers: corsHeaders }
      );
    }

    const stateNonce = crypto.randomBytes(16).toString('hex');
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);
    const challenge = crypto.randomBytes(32).toString('hex');
    const purpose = sanitizeConsentParam(
      typeof body.purpose === 'string' ? body.purpose : undefined,
      process.env.DIGILOCKER_DEFAULT_PURPOSE || DEFAULT_DIGILOCKER_PURPOSE
    );
    const serviceName = sanitizeConsentParam(
      typeof body.serviceName === 'string' ? body.serviceName : tenant.companyName,
      process.env.DIGILOCKER_DEFAULT_SERVICE_NAME || DEFAULT_DIGILOCKER_SERVICE_NAME
    );

    // Save transaction session state in DB
    if (isSupabaseConfigured) {
      const { error: txErr } = await supabase
        .from('Transaction')
        .insert({
          tenantId: tenant.id,
          stateNonce,
          codeVerifier,
          status: 'PENDING',
          challenge,
          purpose,
          serviceName,
        });
      if (txErr) {
        await prisma.transaction.create({
          data: {
            tenantId: tenant.id,
            stateNonce,
            codeVerifier,
            status: 'PENDING',
            challenge,
            purpose,
            serviceName,
          },
        });
      }
    } else {
      await prisma.transaction.create({
        data: {
          tenantId: tenant.id,
          stateNonce,
          codeVerifier,
          status: 'PENDING',
          challenge,
          purpose,
          serviceName,
        },
      });
    }

    // Check the active DigiLocker environment: "mock" | "sandbox" | "production"
    const envMode = process.env.DIGILOCKER_ENVIRONMENT || 'mock';
    const clientId = process.env.DIGILOCKER_CENTRAL_CLIENT_ID;

    // Dynamically resolve appUrl based on incoming request origin (supports localhost, LAN, and production)
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const proto = request.headers.get('x-forwarded-proto') || (host && (host.includes('localhost') || host.includes('127.0.0.1')) ? 'http' : 'https');
    const appUrl = host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');

    const targetUrl = new URL('/verify', appUrl);
    targetUrl.searchParams.append('state', stateNonce);
    targetUrl.searchParams.append('code_challenge', codeChallenge);
    targetUrl.searchParams.append('client_id', tenant.apiKey);
    targetUrl.searchParams.append('flow', flow);
    const redirectUrl = targetUrl.toString();

    return NextResponse.json({ redirectUrl }, { headers: corsHeaders });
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
    headers: corsHeaders,
  });
}
