import { getDb } from './db';
import { Activity } from './types';
import { chatCompletion, parseJSON, tvly } from './ai';

const REFRESH_SYSTEM_PROMPT = `You are verifying whether a saved NYC activity is still accurate.

You will be given a JSON object representing a saved activity, along with fresh search results about that place.

Based on the search results, check:
- Is it still open / operating?
- Have hours, prices, or booking methods changed?
- Is there anything meaningfully new worth knowing?
- Is the booking URL still valid?

Return a JSON object with ONLY the fields that need updating, plus a "refresh_notes" string summarizing what changed.
If nothing has changed, return: { "refresh_notes": "No changes detected" }

Never remove fields the user manually added (my_notes, source). Only update factual/operational fields.
Return ONLY valid JSON. No preamble, no markdown.

Example response if something changed:
{
  "price_range": "$$",
  "booking_notes": "Now requires reservation via Resy, walk-ins no longer accepted",
  "booking_url": "https://resy.com/cities/ny/lilia",
  "ai_description": "Updated description reflecting current status...",
  "refresh_notes": "Price range increased, booking now required via Resy"
}`;

export async function runActivityRefresh(): Promise<{
  refreshed: number;
  updated: number;
  errors: number;
}> {
  const db = getDb();

  const stale = db
    .prepare(
      `SELECT * FROM activities
       WHERE last_refreshed IS NULL
          OR last_refreshed < datetime('now', '-30 days')
       ORDER BY last_refreshed ASC NULLS FIRST
       LIMIT 10`
    )
    .all() as Record<string, unknown>[];

  let refreshed = 0;
  let updated = 0;
  let errors = 0;

  for (const row of stale) {
    const activity: Activity = {
      ...(row as unknown as Activity),
      is_free: Boolean(row.is_free),
      is_seasonal: Boolean(row.is_seasonal),
      tags: JSON.parse((row.tags as string) || '[]'),
    };

    try {
      // Step 1: Search for current info via Tavily
      const searchQuery = `${activity.name} ${activity.neighborhood || 'NYC'} hours prices booking`;
      const searchResults = await tvly.search(searchQuery, { maxResults: 5 });

      const searchContext = searchResults.results
        .map((r) => `[${r.title}](${r.url})\n${r.content}`)
        .join('\n\n---\n\n');

      // Step 2: Ask Grok to analyze
      const activityData = JSON.stringify({
        name: activity.name,
        category: activity.category,
        neighborhood: activity.neighborhood,
        address: activity.address,
        booking_url: activity.booking_url,
        booking_notes: activity.booking_notes,
        price_range: activity.price_range,
        ai_description: activity.ai_description,
      }, null, 2);

      const raw = await chatCompletion(
        REFRESH_SYSTEM_PROMPT,
        [{
          role: 'user',
          content: `Verify this saved activity:\n${activityData}\n\nCurrent search results:\n${searchContext}`,
        }],
        1000
      );

      let changes: Record<string, unknown> = {};
      try {
        changes = parseJSON(raw);
      } catch {
        errors++;
        continue;
      }

      const { refresh_notes, ...fieldUpdates } = changes;
      const hasChanges = Object.keys(fieldUpdates).length > 0;

      if (hasChanges) {
        const setClauses = Object.keys(fieldUpdates)
          .map((k) => `${k} = ?`)
          .join(', ');
        db.prepare(
          `UPDATE activities
           SET last_refreshed = datetime('now'),
               refresh_notes = ?,
               last_updated = datetime('now'),
               ${setClauses}
           WHERE id = ?`
        ).run(
          refresh_notes || 'Fields updated',
          ...Object.values(fieldUpdates),
          activity.id
        );
      } else {
        db.prepare(
          `UPDATE activities SET last_refreshed = datetime('now'), refresh_notes = ? WHERE id = ?`
        ).run((refresh_notes as string) || 'No changes detected', activity.id);
      }

      refreshed++;
      if (hasChanges) updated++;

      await new Promise((r) => setTimeout(r, 1000));
    } catch (e) {
      console.error(`Failed to refresh activity: ${activity.name}`, e);
      errors++;
    }
  }

  db.prepare(
    `INSERT INTO sync_log (events_added, events_updated, status, sync_type) VALUES (0, ?, 'success', 'activities')`
  ).run(updated);

  return { refreshed, updated, errors };
}
