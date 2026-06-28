import { NextResponse } from 'next/server';
import { chatCompletion, parseJSON } from '@/lib/ai';

const SYSTEM_PROMPT = `You are a structured data extractor for a personal NYC activity tracker.

The user will give you a free-text description of an activity — could be a restaurant tip from a friend, 
a park walk they want to remember, a comedy show, a popup, anything.

Extract and return ONLY a valid JSON object with these fields. No preamble, no markdown, no explanation.

{
  "name": "Short, clean name for the activity",
  "category": "food" | "outdoors" | "culture" | "social" | "fitness",
  "is_free": true | false,
  "price_range": "$" | "$$" | "$$$" | null,
  "neighborhood": "NYC neighborhood name or null",
  "address": "Street address if mentioned, otherwise null",
  "ai_description": "2 clean sentences. First: what it is and why it's worth doing. Second: a practical tip (best time, what to order, how to book, etc.)",
  "booking_notes": "How to book if applicable — 'Book via Resy 2 weeks in advance', 'Walk-in only', 'Free, no booking needed', etc.",
  "best_time": "When to go — 'Saturday morning', 'Weekday evenings', 'Any', etc.",
  "group_size_min": 1,
  "group_size_max": 8,
  "tags": ["array", "of", "relevant", "tags"],
  "is_seasonal": true | false,
  "season_notes": "e.g. 'Cherry blossoms peak late April' or null",
  "source": "If a friend name is mentioned, format as 'friend: Name'. Otherwise null.",
  "my_notes": "The original raw text the user typed, preserved as-is for reference."
}

Be specific in the description. If you know the place (e.g. Lilia, Comedy Cellar, The Ramble), use your knowledge to enrich the description beyond what the user said.`;

export async function POST(req: Request) {
  const { text } = await req.json();
  if (!text?.trim()) {
    return NextResponse.json({ error: 'No text provided' }, { status: 400 });
  }

  try {
    const raw = await chatCompletion(SYSTEM_PROMPT, [{ role: 'user', content: text }]);
    const parsed = parseJSON(raw);
    return NextResponse.json(parsed);
  } catch (e) {
    console.error('[parse] Error:', e);
    return NextResponse.json({ error: 'Parse failed' }, { status: 500 });
  }
}
