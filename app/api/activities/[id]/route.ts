import { NextResponse } from 'next/server';
import { getActivityById, updateActivity, deleteActivity } from '@/lib/db';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const activity = getActivityById(Number(id));
  if (!activity) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(activity);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const activity = updateActivity(Number(id), body);
  return NextResponse.json(activity);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  deleteActivity(Number(id));
  return NextResponse.json({ success: true });
}
