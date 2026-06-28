import { NextRequest, NextResponse } from 'next/server';
import { searchRestaurants, getRestaurantCuisines, getRestaurantNeighborhoods } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const url = req.nextUrl;
    const cuisine = url.searchParams.get('cuisine') || undefined;
    const neighborhood = url.searchParams.get('neighborhood') || undefined;
    const borough = url.searchParams.get('borough') || undefined;
    const search = url.searchParams.get('search') || undefined;
    const communityOnly = url.searchParams.get('communityOnly') !== 'false';
    const limit = parseInt(url.searchParams.get('limit') || '50', 10);
    const offset = parseInt(url.searchParams.get('offset') || '0', 10);

    const { restaurants, total } = searchRestaurants({
      cuisine,
      neighborhood,
      borough,
      search,
      communityOnly,
      limit,
      offset,
    });

    const cuisines = getRestaurantCuisines();
    const neighborhoods = getRestaurantNeighborhoods();

    return NextResponse.json({
      restaurants,
      total,
      limit,
      offset,
      filters: { cuisines, neighborhoods },
    });
  } catch (err) {
    console.error('Restaurant API error:', err);
    return NextResponse.json({ error: 'Failed to fetch restaurants' }, { status: 500 });
  }
}
