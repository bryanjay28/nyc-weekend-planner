import { NextResponse } from 'next/server';
import { runSync } from '@/lib/sync';
import { runActivityRefresh } from '@/lib/activityRefresh';
import { getDb } from '@/lib/db';

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'events';

  if (type === 'activities') {
    const result = await runActivityRefresh();
    return NextResponse.json(result);
  }

  const result = await runSync();
  return NextResponse.json(result);
}

export async function GET() {
  const last = getDb()
    .prepare('SELECT * FROM sync_log ORDER BY synced_at DESC LIMIT 1')
    .get();
  return NextResponse.json(last || null);
}
