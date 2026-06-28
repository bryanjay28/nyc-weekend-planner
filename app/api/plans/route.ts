import { NextResponse } from 'next/server';
import { savePlan, getAllPlans } from '@/lib/db';

export async function GET() {
  try {
    const plans = getAllPlans();
    return NextResponse.json(plans);
  } catch (e) {
    console.error('[plans] GET error:', e);
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const plan = savePlan({
      activity_name: body.activity_name,
      activity_category: body.activity_category || 'general',
      neighborhood: body.neighborhood || null,
      plan_text: body.plan_text,
      friend_message: body.friend_message || '',
      booking_steps: body.booking_steps || '',
      booking_links: JSON.stringify(body.booking_links || []),
      plan_date: body.plan_date || null,
    });
    return NextResponse.json(plan);
  } catch (e) {
    console.error('[plans] POST error:', e);
    return NextResponse.json({ error: 'Failed to save plan' }, { status: 500 });
  }
}
