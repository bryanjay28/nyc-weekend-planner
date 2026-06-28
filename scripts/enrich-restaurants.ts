import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, '..', 'data', 'nyc-planner.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

const llm = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});
const MODEL = 'llama-3.3-70b-versatile';

interface RestaurantRow {
  id: number;
  name: string;
  cuisine: string | null;
  neighborhood: string | null;
  borough: string | null;
  address: string | null;
}

interface EnrichmentResult {
  name: string;
  ai_description: string;
  tags: string[];
  price_range: string;
  best_time: string;
  group_size_min: number;
  group_size_max: number;
  booking_notes: string;
}

const BATCH_SIZE = 10;

async function enrichBatch(restaurants: RestaurantRow[]): Promise<EnrichmentResult[]> {
  const listing = restaurants
    .map(
      (r, i) =>
        `${i + 1}. "${r.name}" — ${r.cuisine || 'Unknown cuisine'}, ${r.neighborhood || r.borough || 'NYC'}, ${r.address || 'no address'}`
    )
    .join('\n');

  const prompt = `You are a NYC restaurant expert. For each restaurant below, generate a short, helpful description and practical info.

Restaurants:
${listing}

Return a JSON array with one object per restaurant (same order). Each object must have:
- "name": the restaurant name exactly as given
- "ai_description": 2 vivid sentences about why someone should go (mention standout dishes if you know them)
- "tags": array of 3-5 tags (e.g. "date-night", "cheap-eats", "family-friendly", "outdoor-seating", "late-night")
- "price_range": "$", "$$", or "$$$"
- "best_time": when to visit (e.g. "Weekend brunch", "Weekday dinner")
- "group_size_min": minimum suggested group size (number)
- "group_size_max": maximum comfortable group size (number)
- "booking_notes": brief reservation/walk-in info

Return ONLY the JSON array, no other text.`;

  const response = await llm.chat.completions.create({
    model: MODEL,
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
  });

  const raw = response.choices[0]?.message?.content ?? '[]';
  const cleaned = raw.replace(/```json|```/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    console.error('  Failed to parse Groq response, skipping batch');
    return [];
  }
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const toEnrich = db
    .prepare(
      `SELECT id, name, cuisine, neighborhood, borough, address
       FROM restaurants
       WHERE community_recommended = 1 AND enriched_at IS NULL
       ORDER BY community_score DESC`
    )
    .all() as RestaurantRow[];

  console.log(`Found ${toEnrich.length} community-recommended restaurants to enrich\n`);
  if (toEnrich.length === 0) {
    console.log('Nothing to do — run score-restaurants first.');
    db.close();
    return;
  }

  const update = db.prepare(`
    UPDATE restaurants
    SET ai_description = @ai_description,
        price_range = @price_range,
        tags = @tags,
        best_time = @best_time,
        group_size_min = @group_size_min,
        group_size_max = @group_size_max,
        booking_notes = @booking_notes,
        enriched_at = datetime('now')
    WHERE id = @id
  `);

  let enriched = 0;
  const totalBatches = Math.ceil(toEnrich.length / BATCH_SIZE);

  for (let i = 0; i < toEnrich.length; i += BATCH_SIZE) {
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const batch = toEnrich.slice(i, i + BATCH_SIZE);
    console.log(`[Batch ${batchNum}/${totalBatches}] Enriching ${batch.length} restaurants...`);

    try {
      const results = await enrichBatch(batch);

      for (let j = 0; j < Math.min(results.length, batch.length); j++) {
        const r = results[j];
        const dbRow = batch[j];
        if (!r || !r.ai_description) continue;

        update.run({
          id: dbRow.id,
          ai_description: r.ai_description,
          price_range: r.price_range || null,
          tags: JSON.stringify(r.tags || []),
          best_time: r.best_time || null,
          group_size_min: r.group_size_min || 1,
          group_size_max: r.group_size_max || 8,
          booking_notes: r.booking_notes || null,
        });
        enriched++;
      }
      console.log(`  Enriched ${results.length} in this batch`);
    } catch (err) {
      console.error(`  Batch error: ${err instanceof Error ? err.message : err}`);
    }

    await sleep(1000);
  }

  console.log(`\nEnrichment complete!`);
  console.log(`  Total enriched: ${enriched}`);
  console.log(`  Remaining: ${toEnrich.length - enriched}`);

  db.close();
}

main().catch((err) => {
  console.error('Enrichment failed:', err);
  process.exit(1);
});
