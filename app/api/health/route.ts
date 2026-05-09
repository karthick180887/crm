import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: 'up', ts: new Date().toISOString() });
  } catch (e: any) {
    return NextResponse.json({ ok: false, db: 'down', error: e?.message }, { status: 500 });
  }
}
