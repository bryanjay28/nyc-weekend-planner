import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';
import { tavily } from '@tavily/core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, '..', 'data', 'nyc-planner.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

const llm = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY! });
const MODEL = 'llama-3.3-70b-versatile';

const NEIGHBORHOODS = [
  'Williamsburg', 'Bushwick', 'Park Slope', 'Crown Heights', 'Fort Greene',
  'Greenpoint', 'Bedford-Stuyvesant', 'Carroll Gardens', 'Cobble Hill',
  'Lower East Side', 'East Village', 'West Village', 'SoHo', 'Tribeca',
  'Chelsea', 'Harlem', 'Upper West Side', 'Upper East Side', 'Chinatown',
  'Midtown', 'Murray Hill', 'Gramercy', 'Astoria', 'Long Island City',
  'Jackson Heights', 'Flushing', 'Forest Hills', 'Bay Ridge',
  'Mott Haven', 'Belmont',
];

const CUISINES = [
  'Mexican', 'Italian', 'Thai', 'Japanese', 'Chinese', 'Indian', 'Korean',
  'Ethiopian', 'French', 'Caribbean', 'Middle Eastern', 'Ramen', 'Pizza',
  'Brunch', 'Cocktail bars',
];

const VIBE_QUERIES = [
  'best cheap eats NYC reddit',
  'best date night restaurants NYC reddit',
  'best group dinner NYC reddit',
  'best late night food NYC reddit',
  'best brunch spots NYC reddit',
  'best hidden gem restaurants NYC reddit',
  'best tasting menu under 100 NYC reddit',
  'best outdoor dining NYC reddit',
  'best new restaurants NYC 2025 reddit',
  'best new restaurants NYC 2026 reddit',
  'underrated restaurants Manhattan reddit',
  'underrated restaurants Brooklyn reddit',
  'underrated restaurants Queens reddit',
  'best food hall NYC reddit',
  'best bakery NYC reddit',
  'best dessert NYC reddit',
  'best bar food NYC reddit',
  'best BYOB restaurants NYC reddit',
  'best vegetarian restaurants NYC reddit',
  'best seafood NYC reddit',
];

function buildQueries(): string[] {
  const queries: string[] = [];
  for (const n of NEIGHBORHOODS) {
    queries.push(`best restaurants ${n} NYC reddit`);
  }
  for (const c of CUISINES) {
    queries.push(`best ${c} food NYC reddit recommendations`);
  }
  queries.push(...VIBE_QUERIES);
  return queries;
}

function normalizeForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/[''`]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function extractNames(searchContent: string): Promise<string[]> {
  const prompt = `Extract all restaurant/bar/cafe names mentioned in this text. Return ONLY a JSON array of name strings, nothing else. If no restaurants are mentioned, return [].

Text:
${searchContent.slice(0, 3000)}`;

  try {
    const response = await llm.chat.completions.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
    });
    const raw = response.choices[0]?.message?.content ?? '[]';
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed.filter((n: unknown) => typeof n === 'string') : [];
  } catch {
    return [];
  }
}

function fuzzyMatch(extracted: string, dbName: string): boolean {
  const a = normalizeForMatch(extracted);
  const b = normalizeForMatch(dbName);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const aWords = a.split(' ');
  const bWords = b.split(' ');
  if (aWords.length >= 2 && bWords.length >= 2) {
    const common = aWords.filter((w) => bWords.includes(w));
    if (common.length >= 2) return true;
    if (common.length >= 1 && (common.length / Math.min(aWords.length, bWords.length)) >= 0.5) return true;
  }
  return false;
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const allRestaurants = db
    .prepare('SELECT id, name FROM restaurants')
    .all() as { id: number; name: string }[];
  console.log(`Loaded ${allRestaurants.length} restaurants from DB for matching\n`);

  const nameIndex = allRestaurants.map((r) => ({
    id: r.id,
    name: r.name,
    normalized: normalizeForMatch(r.name),
  }));

  const scoreCounts = new Map<number, number>();
  const queries = buildQueries();
  console.log(`Running ${queries.length} Tavily searches...\n`);

  const incrementScore = db.prepare(
    'UPDATE restaurants SET community_score = community_score + 1 WHERE id = ?'
  );

  for (let i = 0; i < queries.length; i++) {
    const query = queries[i];
    console.log(`[${i + 1}/${queries.length}] ${query}`);

    try {
      const results = await tvly.search(query, {
        searchDepth: 'basic',
        includeDomains: ['reddit.com'],
        maxResults: 5,
      });

      const content = results.results.map((r) => r.content).join('\n\n');
      if (!content.trim()) {
        console.log('  No content found, skipping');
        continue;
      }

      const names = await extractNames(content);
      console.log(`  Extracted ${names.length} restaurant names`);

      let matchCount = 0;
      for (const extracted of names) {
        for (const entry of nameIndex) {
          if (fuzzyMatch(extracted, entry.name)) {
            const current = scoreCounts.get(entry.id) || 0;
            scoreCounts.set(entry.id, current + 1);
            incrementScore.run(entry.id);
            matchCount++;
            break;
          }
        }
      }
      console.log(`  Matched ${matchCount} to DB restaurants`);
    } catch (err) {
      console.error(`  Search error: ${err instanceof Error ? err.message : err}`);
    }

    await sleep(500);
  }

  const flagThreshold = 2;
  const flagged = db.prepare(
    `UPDATE restaurants SET community_recommended = 1 WHERE community_score >= ?`
  ).run(flagThreshold);

  const recommended = (
    db.prepare('SELECT COUNT(*) as count FROM restaurants WHERE community_recommended = 1').get() as { count: number }
  ).count;

  console.log(`\nScoring complete!`);
  console.log(`  Restaurants with community mentions: ${scoreCounts.size}`);
  console.log(`  Flagged as community recommended (score >= ${flagThreshold}): ${recommended}`);

  db.close();
}

main().catch((err) => {
  console.error('Scoring failed:', err);
  process.exit(1);
});
