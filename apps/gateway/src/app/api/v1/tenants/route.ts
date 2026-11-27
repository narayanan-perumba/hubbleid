import { NextResponse } from 'next/server';
import { prisma, supabase, isSupabaseConfigured } from '@/lib/db';
import { generateApiKey, generateApiSecret } from '@/lib/utils';

export async function GET() {
  try {
    if (isSupabaseConfigured) {
      const { data: tenants, error } = await supabase
        .from('Tenant')
        .select('*')
        .order('createdAt', { ascending: false });

      if (!error && tenants) {
        return NextResponse.json(tenants);
      }
    }

    const fallbackTenants = await prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(fallbackTenants);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { companyName, redirectUri, requirePin, contactEmail, plan, isActive } = body;

    if (!companyName || !redirectUri) {
      return NextResponse.json(
        { error: 'Missing companyName or redirectUri' },
        { status: 400 }
      );
    }

    const apiKey = generateApiKey();
    const apiSecret = generateApiSecret();

    const tenant = await prisma.tenant.create({
      data: {
        companyName,
        redirectUri,
        requirePin: requirePin !== false,
        contactEmail,
        plan: plan || 'DEVELOPER',
        isActive: isActive !== false,
        apiKey,
        apiSecret,
      },
    });

    return NextResponse.json(tenant, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { id, requirePin, plan, isActive, contactEmail, regenerateSecret } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing tenant id' }, { status: 400 });
    }

    const updateData: any = {};
    if (requirePin !== undefined) updateData.requirePin = !!requirePin;
    if (plan !== undefined) updateData.plan = plan;
    if (isActive !== undefined) updateData.isActive = !!isActive;
    if (contactEmail !== undefined) updateData.contactEmail = contactEmail;
    if (regenerateSecret) updateData.apiSecret = generateApiSecret();

    const tenant = await prisma.tenant.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(tenant);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing tenant id' }, { status: 400 });
    }

    await prisma.tenant.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
