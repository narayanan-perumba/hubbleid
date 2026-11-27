import { NextResponse } from 'next/server';
import { prisma, supabase, isSupabaseConfigured } from '@/lib/db';
import { saveBindingProfile } from '@/lib/bindingCache';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const { phoneOrAadhaar, pin, state } = await request.json();

    if (!phoneOrAadhaar || !pin || !state) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // 1. Locate the transaction context
    let transaction: any;
    if (isSupabaseConfigured) {
      const { data: sbTx } = await supabase
        .from('Transaction')
        .select('*')
        .eq('stateNonce', state)
        .maybeSingle();
      if (sbTx) transaction = sbTx;
    }

    if (!transaction) {
      transaction = await prisma.transaction.findUnique({
        where: { stateNonce: state },
      });
    }

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction session not found' }, { status: 404 });
    }

    // 2. Generate a mock profile for this user
    const isAadhaar = phoneOrAadhaar.length === 12;
    const name = 'Aarav Sharma';
    const dob = '15-08-1994';
    const gender = 'M';
    const digilockerId = 'DL-' + Math.floor(10000000 + Math.random() * 90000000);

    const identity = {
      full_name: name,
      date_of_birth: dob,
      gender,
      digilocker_id: digilockerId,
      identity_verified_via: isAadhaar ? 'AADHAAR' : 'MOBILE',
    };

    // 3. Compute stable SHA-256 hashes
    const hashInput = `${digilockerId}:${name}:${dob}:${gender}`;
    const identityHash = crypto.createHash('sha256').update(hashInput).digest('hex');

    let phoneHash: string | undefined;
    let aadhaarHash: string | undefined;

    if (isAadhaar) {
      aadhaarHash = crypto.createHash('sha256').update(phoneOrAadhaar).digest('hex');
    } else {
      phoneHash = crypto.createHash('sha256').update(phoneOrAadhaar).digest('hex');
    }

    // 4. Save to binding cache
    saveBindingProfile(
      state,
      identity,
      identityHash,
      phoneHash,
      aadhaarHash,
      undefined,
      undefined
    );

    // 5. Complete transaction
    if (isSupabaseConfigured) {
      const { error: sbUpdateErr } = await supabase
        .from('Transaction')
        .update({
          status: 'COMPLETED',
          authMode: 'OTP',
        })
        .eq('id', transaction.id);

      if (sbUpdateErr) {
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: {
            status: 'COMPLETED',
            authMode: 'OTP',
          },
        });
      }
    } else {
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: 'COMPLETED',
          authMode: 'OTP',
        },
      });
    }

    return NextResponse.json({ success: true, profile: identity });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
