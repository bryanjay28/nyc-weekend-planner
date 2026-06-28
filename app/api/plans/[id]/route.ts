import { NextRequest, NextResponse } from 'next/server';
import { updatePlanStatus, deletePlan, getPlanById } from '@/lib/db';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { status } = await req.json();
    updatePlanStatus(Number(id), status);
    const plan = getPlanById(Number(id));
    return NextResponse.json(plan);
  } catch (e) {
    console.error('[plans] PATCH error:', e);
    return NextResponse.json({ error: 'Failed to update plan' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    deletePlan(Number(id));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[plans] DELETE error:', e);
    return NextResponse.json({ error: 'Failed to delete plan' }, { status: 500 });
  }
}
