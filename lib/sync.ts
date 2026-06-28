import { getDb } from './db';
import { chatCompletion, parseJSON, tvly } from './ai';

const SEARCH_QUERIES = [
  `NYC free events this weekend ${getThisWeekendDateRange()}`,
  `NYC food popups and markets this weekend ${getThisWeekendDateRange()}`,
  `NYC outdoor events and park activities this weekend`,
  `NYC comedy shows live music this weekend`,
  `NYC art gallery openings cultural events this weekend`,
  `NYC free concerts outdoor performances this weekend`,
];

function getThisWeekendDateRange(): string {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const daysUntilSat = (6 - dayOfWeek + 7) % 7 || 7;
  const sat = new Date(now);
  sat.setDate(now.getDate() + daysUntilSat);
  const sun = new Date(sat);
  sun.setDate(sat.getDate() + 1);
  return `${sat.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} - ${sun.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`;
}

const STRUCTURE_PROMPT = `You are an NYC event researcher. You will be given raw search results about NYC events.

Parse these search results and extract real, specific events into a JSON array. Each object must have:
{
  "name": "Specific event name",
  "category": "food" | "outdoors" | "culture" | "social" | "fitness",
  "is_free": true | false,
  "price_range": "$" | "$$" | "$$$" | null,
  "price_details": "e.g. '$20 advance / $25 door' or 'Free with RSVP' or null",
  "neighborhood": "NYC neighborhood",
  "address": "Full address if found",
  "venue": "Venue name",
  "ai_description": "2 sentences. What it is and why it's worth going.",
  "event_date": "YYYY-MM-DD",
  "event_start_time": "HH:MM in 24h or null",
  "booking_url": "Direct link to tickets/RSVP or null",
  "booking_notes": "e.g. 'RSVP required', 'Tickets sell out fast', 'Walk-in welcome'",
  "group_size_min": 1,
  "group_size_max": 99,
  "tags": ["array", "of", "3-5", "tags"],
  "source_name": "Name of website the info came from",
  "source_url": "Direct URL to the listing",
  "external_id": "Unique ID from the source URL or listing (use the URL slug or event ID)"
}

Rules:
- Only include events with confirmed dates this weekend. No maybes.
- Minimum 3 events, maximum 15.
- Prioritize specific, interesting events over generic listings.
- Include a mix of free and paid.
- Return ONLY the JSON array. No preamble, no markdown fences.`;

export async function runSync(): Promise<{ added: number; updated: number; error?: string }> {
  const db = getDb();
  let totalAdded = 0;
  let totalUpdated = 0;

  try {
    for (const query of SEARCH_QUERIES) {
      // Step 1: Search with Tavily
      const searchResults = await tvly.search(query, {
        maxResults: 10,
        searchDepth: 'advanced',
        includeAnswer: true,
      });

      const searchContext = searchResults.results
        .map((r) => `[${r.title}](${r.url})\n${r.content}`)
        .join('\n\n---\n\n');

      // Step 2: Structure with Grok
      const raw = await chatCompletion(
        STRUCTURE_PROMPT,
        [{ role: 'user', content: `Search query: ${query}\n\nSearch results:\n${searchContext}` }],
        4000
      );

      let events: Record<string, unknown>[] = [];
      try {
        events = parseJSON(raw);
      } catch {
        console.error(`Failed to parse events for query: ${query}`);
        continue;
      }

      if (!Array.isArray(events)) continue;

      const upsert = db.prepare(`
        INSERT INTO events (
          name, category, is_free, price_range, price_details, neighborhood, address, venue,
          ai_description, event_date, event_start_time, booking_url, booking_notes,
          group_size_min, group_size_max, tags, source_name, source_url, external_id
        ) VALUES (
          @name, @category, @is_free, @price_range, @price_details, @neighborhood, @address, @venue,
          @ai_description, @event_date, @event_start_time, @booking_url, @booking_notes,
          @group_size_min, @group_size_max, @tags, @source_name, @source_url, @external_id
        )
        ON CONFLICT(source_name, external_id) DO UPDATE SET
          name = excluded.name,
          ai_description = excluded.ai_description,
          booking_url = excluded.booking_url,
          synced_at = datetime('now')
      `);

      for (const event of events) {
        try {
          const result = upsert.run({
            ...event,
            is_free: event.is_free ? 1 : 0,
            tags: JSON.stringify(event.tags || []),
          });
          if (result.changes > 0) {
            if (result.lastInsertRowid) totalAdded++;
            else totalUpdated++;
          }
        } catch (e) {
          console.error('Failed to upsert event:', event.name, e);
        }
      }

      await new Promise((r) => setTimeout(r, 500));
    }

    db.prepare(
      `INSERT INTO sync_log (events_added, events_updated, status) VALUES (?, ?, 'success')`
    ).run(totalAdded, totalUpdated);

    return { added: totalAdded, updated: totalUpdated };
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Unknown error';
    db.prepare(
      `INSERT INTO sync_log (events_added, events_updated, status, error) VALUES (0, 0, 'failed', ?)`
    ).run(errMsg);
    return { added: 0, updated: 0, error: errMsg };
  }
}
