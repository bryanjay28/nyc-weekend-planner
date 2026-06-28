import { NextResponse } from 'next/server';
import { getAllActivities, createActivity } from '@/lib/db';

export async function GET() {
  const activities = getAllActivities();
  return NextResponse.json(activities);
}

export async function POST(req: Request) {
  const body = await req.json();
  const activity = createActivity(body);
  return NextResponse.json(activity, { status: 201 });
}
