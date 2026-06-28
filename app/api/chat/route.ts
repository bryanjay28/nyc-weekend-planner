import { NextResponse } from 'next/server';
import { chatCompletion, parseJSON, tvly } from '@/lib/ai';
import { getMergedFeed, searchRestaurants } from '@/lib/db';
import { FeedItem, Restaurant } from '@/lib/types';

const DB_SYSTEM_PROMPT = `You are a personal NYC weekend planner. The user will describe what they're looking for.

You will be given a JSON array of the user's saved activities and events. Your job is to find the best matches from ONLY this list.

Return a JSON object with exactly these fields:
{
  "message": "1–2 sentence conversational response.",
  "activity_ids": [1, 4, 7, 12],
  "refine_chips": ["Outdoors", "Free only", "Evening", "Bigger group", "Walking distance"],
  "needs_web_search": false
}

CRITICAL RULES:

1. ONLY return activities that genuinely match what the user asked for. Do NOT return unrelated activities just to fill the list.
2. If nothing in the list matches the user's request, set "needs_web_search" to true, return an empty activity_ids array, and write a brief message like "Searching the web for Mexican food near UWS..."
3. NEVER claim you found what the user asked for if you didn't.
4. It's better to return 1-2 genuine matches than 6 bad ones.
5. Set "needs_web_search" to true ONLY when the database has no relevant matches. If you found even 1-2 decent matches, set it to false.

Matching rules:
- Match by specifics first: cuisine type, specific activity, neighborhood
- Prioritize friend recs (source field contains a name) when the user seems open to suggestions
- For group size: match group_size_min/max to what they asked for
- For timing: match best_time to what they described (afternoon, evening, morning)
- For vibe: "chill" = outdoors or casual food; "active" = fitness or walking; "social" = bars/shows/events
- Mix free and paid unless they specified
- Live events (record_type = 'event') should be prioritized when they match — they're time-sensitive
- IMPORTANT: If the user asks about a specific day (e.g. "Saturday"), ONLY suggest things for that day. Do NOT suggest plans for other days unless the user explicitly asks for a multi-day plan. Your message should reference only the day they mentioned.

The refine_chips should be 3-5 suggestions to help the user explore further.

You MUST return ONLY a valid JSON object. No text before or after. No markdown.`;

const WEB_SYSTEM_PROMPT = `You are an NYC activity recommender. You will be given web search results about a specific query.

Extract the best 3-6 real, specific places or activities from the search results. Return a JSON object:
{
  "message": "1-2 sentence response confirming what you found from the web. Be specific.",
  "activities": [
    {
      "name": "Place name",
      "category": "food",
      "is_free": false,
      "price_range": "$$",
      "neighborhood": "Upper West Side",
      "ai_description": "2 sentences about the place and a practical tip.",
      "best_time": "When to go",
      "group_size_min": 1,
      "group_size_max": 8,
      "tags": ["tag1", "tag2", "tag3"],
      "booking_notes": "Walk-in or reservation info",
      "booking_url": "URL if found, or null",
      "source_url": "URL where you found this info"
    }
  ],
  "refine_chips": ["Chip1", "Chip2", "Chip3"]
}

Rules:
- Only include places you can confirm exist from the search results
- Be specific with neighborhoods and descriptions
- Include a mix if possible (different price ranges, vibes)
- Return ONLY valid JSON. No text outside the JSON.`;

export async function POST(req: Request) {
  const { messages, exclude_ids } = await req.json();

  const feed = getMergedFeed();

  let systemPrompt = DB_SYSTEM_PROMPT;
  systemPrompt += `\n\nAvailable activities:\n${JSON.stringify(
    feed.map((a) => ({
      id: a.id,
      record_type: a.record_type,
      name: a.name,
      category: a.category,
      is_free: a.is_free,
      price_range: a.price_range,
      neighborhood: a.neighborhood,
      ai_description: a.ai_description,
      best_time: 'best_time' in a ? a.best_time : null,
      group_size_min: a.group_size_min,
      group_size_max: a.group_size_max,
      source: 'source' in a ? a.source : null,
      tags: a.tags,
      event_date: 'event_date' in a ? a.event_date : null,
    }))
  )}`;

  if (exclude_ids?.length) {
    systemPrompt += `\n\nDo NOT return any of these IDs: [${exclude_ids.join(',')}]. Find genuinely different options.`;
  }

  try {
    const raw = await chatCompletion(systemPrompt, messages, 500);

    let dbResult: {
      message: string;
      activity_ids: number[];
      refine_chips: string[];
      needs_web_search?: boolean;
    };
    try {
      dbResult = parseJSON(raw);
    } catch {
      dbResult = {
        message: raw.slice(0, 200),
        activity_ids: [],
        refine_chips: [],
        needs_web_search: true,
      };
    }

    const dbActivities = (dbResult.activity_ids || [])
      .map((id) => feed.find((a) => a.id === id))
      .filter(Boolean);

    if (dbResult.needs_web_search || dbActivities.length === 0) {
      const lastUserMessage = [...messages].reverse().find((m: { role: string }) => m.role === 'user');
      if (lastUserMessage) {
        // Try restaurants table first
        try {
          const restaurantResults = searchRestaurantsForChat(lastUserMessage.content);
          if (restaurantResults.length > 0) {
            return NextResponse.json({
              message: `Found ${restaurantResults.length} community-recommended restaurants matching your request:`,
              activities: restaurantResults,
              refine_chips: dbResult.refine_chips || ['Different cuisine', 'Cheaper options', 'Different neighborhood'],
              from_web: false,
              from_restaurants: true,
            });
          }
        } catch (e) {
          console.error('[chat] Restaurant search failed:', e);
        }

        // Fall back to live web search
        try {
          const webResults = await searchAndStructure(lastUserMessage.content);
          if (webResults) {
            return NextResponse.json({
              message: webResults.message,
              activities: webResults.activities,
              refine_chips: webResults.refine_chips,
              from_web: true,
            });
          }
        } catch (e) {
          console.error('[chat] Web search fallback failed:', e);
        }
      }
    }

    return NextResponse.json({
      message: dbResult.message,
      activities: dbActivities,
      refine_chips: dbResult.refine_chips || [],
      from_web: false,
    });
  } catch (e) {
    console.error('[chat] Error:', e);
    return NextResponse.json({ error: 'Chat query failed' }, { status: 500 });
  }
}

function searchRestaurantsForChat(query: string): FeedItem[] {
  const terms = query.toLowerCase();
  const { restaurants } = searchRestaurants({
    search: terms,
    communityOnly: true,
    limit: 6,
  });

  if (restaurants.length === 0) {
    const cuisineGuess = terms.split(' ').find((w) => w.length > 3);
    if (cuisineGuess) {
      const { restaurants: byCuisine } = searchRestaurants({
        search: cuisineGuess,
        communityOnly: true,
        limit: 6,
      });
      if (byCuisine.length > 0) {
        return byCuisine.map(restaurantToFeedItem);
      }
    }
    return [];
  }

  return restaurants.map(restaurantToFeedItem);
}

function restaurantToFeedItem(r: Restaurant): FeedItem {
  return {
    id: r.id,
    record_type: 'activity',
    name: r.name,
    category: 'food',
    is_free: false,
    price_range: (r.price_range as '$' | '$$' | '$$$') || null,
    neighborhood: r.neighborhood,
    address: r.address,
    ai_description: r.ai_description || `${r.cuisine || 'Restaurant'} in ${r.neighborhood || r.borough || 'NYC'}. Community recommended with ${r.community_score} mentions.`,
    best_time: r.best_time,
    group_size_min: r.group_size_min,
    group_size_max: r.group_size_max,
    tags: r.tags,
    booking_notes: r.booking_notes,
    booking_url: r.booking_url,
    is_seasonal: false,
    season_notes: null,
    my_notes: null,
    source: `NYC Open Data (${r.cuisine || 'restaurant'})`,
    added_date: r.imported_at,
    last_updated: r.enriched_at || r.imported_at,
    last_refreshed: null,
    refresh_notes: null,
  } as unknown as FeedItem;
}

async function searchAndStructure(
  query: string
): Promise<{ message: string; activities: FeedItem[]; refine_chips: string[] } | null> {
  const searchQuery = `NYC ${query} recommendations`;
  const searchResults = await tvly.search(searchQuery, {
    maxResults: 8,
    searchDepth: 'advanced',
  });

  if (!searchResults.results.length) return null;

  const searchContext = searchResults.results
    .map((r) => `[${r.title}](${r.url})\n${r.content}`)
    .join('\n\n---\n\n');

  const raw = await chatCompletion(
    WEB_SYSTEM_PROMPT,
    [{ role: 'user', content: `Query: ${query}\n\nSearch results:\n${searchContext}` }],
    2000
  );

  let result: {
    message: string;
    activities: Record<string, unknown>[];
    refine_chips: string[];
  };
  try {
    result = parseJSON(raw);
  } catch {
    return null;
  }

  // Shape web results to look like FeedItems so the UI can render them
  const activities = (result.activities || []).map((a, i) => ({
    id: -(i + 1), // negative IDs to distinguish from DB records
    record_type: 'web_result' as const,
    name: a.name as string,
    category: (a.category as string) || 'food',
    is_free: Boolean(a.is_free),
    price_range: (a.price_range as string) || null,
    neighborhood: (a.neighborhood as string) || null,
    address: (a.address as string) || null,
    ai_description: (a.ai_description as string) || null,
    best_time: (a.best_time as string) || null,
    group_size_min: (a.group_size_min as number) || 1,
    group_size_max: (a.group_size_max as number) || 8,
    tags: (a.tags as string[]) || [],
    booking_notes: (a.booking_notes as string) || null,
    booking_url: (a.booking_url as string) || null,
    source_url: (a.source_url as string) || null,
    is_seasonal: false,
    season_notes: null,
    my_notes: null,
    source: 'web search',
    added_date: new Date().toISOString().split('T')[0],
    last_updated: new Date().toISOString(),
    last_refreshed: null,
    refresh_notes: null,
  })) as unknown as FeedItem[];

  return {
    message: result.message || 'Here are some options I found online:',
    activities,
    refine_chips: result.refine_chips || [],
  };
}
