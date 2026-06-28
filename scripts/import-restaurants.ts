import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { zipToNeighborhood, normalizeBoro } from '../lib/neighborhoods';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, '..', 'data', 'nyc-planner.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    camis TEXT UNIQUE,
    name TEXT NOT NULL,
    cuisine TEXT,
    neighborhood TEXT,
    borough TEXT,
    address TEXT,
    zipcode TEXT,
    phone TEXT,
    health_grade TEXT,
    ai_description TEXT,
    price_range TEXT,
    tags TEXT DEFAULT '[]',
    community_score INTEGER DEFAULT 0,
    community_recommended INTEGER DEFAULT 0,
    booking_url TEXT,
    booking_notes TEXT,
    best_time TEXT,
    group_size_min INTEGER DEFAULT 1,
    group_size_max INTEGER DEFAULT 8,
    imported_at TEXT DEFAULT (datetime('now')),
    enriched_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_restaurants_community ON restaurants(community_recommended);
  CREATE INDEX IF NOT EXISTS idx_restaurants_cuisine ON restaurants(cuisine);
  CREATE INDEX IF NOT EXISTS idx_restaurants_neighborhood ON restaurants(neighborhood);
  CREATE INDEX IF NOT EXISTS idx_restaurants_borough ON restaurants(borough);
`);

interface NYCOpenDataRow {
  camis: string;
  dba: string;
  building: string;
  street: string;
  boro: string;
  zipcode: string;
  phone: string;
  cuisine_description: string;
  grade: string;
}

const ENDPOINT = 'https://data.cityofnewyork.us/resource/43nn-pn8j.json';

async function fetchRestaurants(): Promise<NYCOpenDataRow[]> {
  const params = new URLSearchParams({
    $where: "grade='A'",
    $select: 'camis,dba,building,street,boro,zipcode,phone,cuisine_description,grade',
    $limit: '50000',
    $order: 'camis',
  });

  console.log('Fetching A-grade restaurants from NYC Open Data...');
  const url = `${ENDPOINT}?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NYC Open Data responded with ${res.status}: ${await res.text()}`);
  const data: NYCOpenDataRow[] = await res.json();
  console.log(`  Received ${data.length} inspection records`);
  return data;
}

function deduplicateByCAMIS(rows: NYCOpenDataRow[]): NYCOpenDataRow[] {
  const seen = new Map<string, NYCOpenDataRow>();
  for (const row of rows) {
    if (!row.camis) continue;
    if (!seen.has(row.camis)) {
      seen.set(row.camis, row);
    }
  }
  return Array.from(seen.values());
}

function titleCase(str: string): string {
  return str
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function main() {
  const raw = await fetchRestaurants();
  const unique = deduplicateByCAMIS(raw);
  console.log(`  Deduplicated to ${unique.length} unique restaurants`);

  const insert = db.prepare(`
    INSERT OR IGNORE INTO restaurants (camis, name, cuisine, neighborhood, borough, address, zipcode, phone, health_grade)
    VALUES (@camis, @name, @cuisine, @neighborhood, @borough, @address, @zipcode, @phone, @health_grade)
  `);

  let inserted = 0;
  const batchInsert = db.transaction((rows: typeof unique) => {
    for (const row of rows) {
      const name = titleCase(row.dba || '').trim();
      if (!name) continue;
      const address = [row.building, row.street].filter(Boolean).join(' ').trim() || null;
      const borough = normalizeBoro(row.boro);
      const neighborhood = zipToNeighborhood(row.zipcode);
      const cuisine = row.cuisine_description
        ? titleCase(row.cuisine_description)
        : null;

      const result = insert.run({
        camis: row.camis,
        name,
        cuisine,
        neighborhood,
        borough,
        address,
        zipcode: row.zipcode || null,
        phone: row.phone || null,
        health_grade: row.grade || 'A',
      });
      if (result.changes > 0) inserted++;
    }
  });

  batchInsert(unique);

  const total = (db.prepare('SELECT COUNT(*) as count FROM restaurants').get() as { count: number }).count;
  console.log(`\nImport complete!`);
  console.log(`  New restaurants inserted: ${inserted}`);
  console.log(`  Total restaurants in DB:  ${total}`);

  db.close();
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
