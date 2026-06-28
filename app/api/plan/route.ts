import { NextResponse } from 'next/server';
import { chatCompletion } from '@/lib/ai';
import { FeedItem } from '@/lib/types';

const PLAN_SYSTEM_PROMPT = `You are a hands-on NYC weekend planner. You help people plan specific outings by generating detailed, practical itineraries.

When generating or updating a plan, ALWAYS return a JSON object with these fields:
{
  "plan": "The full itinerary as readable text. Include: arrival time, step-by-step with times, food/coffee spots nearby, subway directions, practical tips. Be specific to NYC. 200-300 words.",
  "friend_message": "A casual text to rally friends. Create FOMO, be specific about time/place, mention cost. Max 3 sentences. No emojis. Sound like a real person.",
  "booking_steps": "Step-by-step booking instructions, or 'No booking needed — just show up.'",
  "booking_links": [
    {
      "label": "Human-readable label like 'Reserve on Resy' or 'Buy tickets on Eventbrite'",
      "url": "The actual URL to book/reserve. Use real URLs: resy.com, opentable.com, eventbrite.com, or the venue's own site. If you don't know the exact URL, use a Google search URL like 'https://www.google.com/search?q=book+[venue+name]+nyc'.",
      "type": "resy | opentable | eventbrite | google | website | other"
    }
  ],
  "suggested_date": "A suggested date/time like 'This Saturday around 2pm' or 'Friday evening' — based on the activity's best time."
}

When the user asks to modify the plan:
- Apply their requested changes to the EXISTING plan
- Keep everything else intact unless they ask to change it
- If they add a stop (dinner, drinks, dessert), weave it into the timeline naturally and add booking links for the new stops
- If they change the time, adjust the whole schedule accordingly
- Update the friend_message and booking_links to reflect the latest version
- Be specific — use real NYC restaurant/bar/cafe names, real subway lines, real neighborhoods

You MUST return ONLY a valid JSON object. No text before or after. No markdown fences.`;

function buildInitialPrompt(activity: FeedItem): string {
  const a = activity as unknown as Record<string, unknown>;
  return `Generate a plan for this NYC activity:

Name: ${activity.name || 'Unknown'}
Category: ${activity.category || 'general'}
Neighborhood: ${activity.neighborhood || 'NYC'}
Description: ${activity.ai_description || ''}
Best time: ${a.best_time ?? 'flexible'}
Booking notes: ${a.booking_notes ?? 'none'}
Booking URL: ${a.booking_url ?? 'none'}
Notes: ${a.my_notes ?? 'none'}`;
}

export async function POST(req: Request) {
  const body = await req.json();
  const { activity, messages } = body as {
    activity: FeedItem;
    messages?: { role: 'user' | 'assistant'; content: string }[];
  };

  const chatMessages: { role: 'user' | 'assistant'; content: string }[] = [];

  if (!messages || messages.length === 0) {
    chatMessages.push({ role: 'user', content: buildInitialPrompt(activity) });
  } else {
    chatMessages.push(...messages);
  }

  try {
    const raw = await chatCompletion(PLAN_SYSTEM_PROMPT, chatMessages, 2000);
    const cleaned = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

    let result;
    try {
      result = JSON.parse(cleaned);
    } catch {
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        const a = activity as unknown as Record<string, unknown>;
        result = {
          plan: cleaned,
          friend_message: `Let's go check out ${activity.name} in ${activity.neighborhood || 'NYC'} this weekend.`,
          booking_steps: String(a.booking_notes) || 'No booking needed — just show up.',
          booking_links: [],
          suggested_date: null,
        };
      }
    }

    if (!result.booking_links) result.booking_links = [];
    if (!result.suggested_date) result.suggested_date = null;

    // If the activity has a booking_url and it wasn't included, add it
    const a = activity as unknown as Record<string, unknown>;
    if (a.booking_url && typeof a.booking_url === 'string') {
      const hasMainLink = result.booking_links.some(
        (l: { url: string }) => l.url === a.booking_url
      );
      if (!hasMainLink) {
        result.booking_links.unshift({
          label: `Book ${activity.name}`,
          url: a.booking_url,
          type: 'website',
        });
      }
    }

    return NextResponse.json(result);
  } catch (e) {
    console.error('[plan] Error:', e);
    return NextResponse.json({ error: 'Generation failed' }, { status: 500 });
  }
}
