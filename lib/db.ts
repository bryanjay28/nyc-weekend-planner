import Database from 'better-sqlite3';
import path from 'path';
import { Activity, LiveEvent, Restaurant, SavedPlan, FeedItem } from './types';

const DB_PATH = path.join(process.cwd(), 'data', 'nyc-planner.db');

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('food', 'outdoors', 'culture', 'social', 'fitness')),
      is_free INTEGER NOT NULL DEFAULT 0,
      price_range TEXT,
      neighborhood TEXT,
      address TEXT,
      ai_description TEXT,
      my_notes TEXT,
      source TEXT,
      booking_url TEXT,
      booking_notes TEXT,
      best_time TEXT,
      group_size_min INTEGER DEFAULT 1,
      group_size_max INTEGER DEFAULT 10,
      tags TEXT DEFAULT '[]',
      is_seasonal INTEGER DEFAULT 0,
      season_notes TEXT,
      added_date TEXT DEFAULT (date('now')),
      last_updated TEXT DEFAULT (datetime('now')),
      last_refreshed TEXT,
      refresh_notes TEXT
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      is_free INTEGER NOT NULL DEFAULT 0,
      price_range TEXT,
      price_details TEXT,
      neighborhood TEXT,
      address TEXT,
      venue TEXT,
      ai_description TEXT,
      event_date TEXT NOT NULL,
      event_start_time TEXT,
      event_end_time TEXT,
      booking_url TEXT,
      booking_notes TEXT,
      group_size_min INTEGER DEFAULT 1,
      group_size_max INTEGER DEFAULT 99,
      tags TEXT DEFAULT '[]',
      source_name TEXT,
      source_url TEXT,
      external_id TEXT,
      synced_at TEXT DEFAULT (datetime('now')),
      UNIQUE(source_name, external_id)
    );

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

    CREATE TABLE IF NOT EXISTS saved_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_name TEXT NOT NULL,
      activity_category TEXT,
      neighborhood TEXT,
      plan_text TEXT NOT NULL,
      friend_message TEXT,
      booking_steps TEXT,
      booking_links TEXT DEFAULT '[]',
      plan_date TEXT,
      status TEXT DEFAULT 'upcoming' CHECK(status IN ('upcoming', 'completed', 'cancelled')),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      synced_at TEXT DEFAULT (datetime('now')),
      events_added INTEGER DEFAULT 0,
      events_updated INTEGER DEFAULT 0,
      status TEXT,
      error TEXT,
      sync_type TEXT DEFAULT 'events'
    );
  `);
}

function deserializeActivity(row: Record<string, unknown>): Activity {
  return {
    ...(row as unknown as Activity),
    is_free: Boolean(row.is_free),
    is_seasonal: Boolean(row.is_seasonal),
    tags: JSON.parse((row.tags as string) || '[]'),
  };
}

function deserializeEvent(row: Record<string, unknown>): LiveEvent {
  return {
    ...(row as unknown as LiveEvent),
    is_free: Boolean(row.is_free),
    tags: JSON.parse((row.tags as string) || '[]'),
  };
}

export function getAllActivities(): Activity[] {
  return getDb()
    .prepare('SELECT * FROM activities ORDER BY added_date DESC')
    .all()
    .map((r) => deserializeActivity(r as Record<string, unknown>));
}

export function getActivityById(id: number): Activity | null {
  const row = getDb().prepare('SELECT * FROM activities WHERE id = ?').get(id);
  return row ? deserializeActivity(row as Record<string, unknown>) : null;
}

export function createActivity(
  data: Omit<Activity, 'id' | 'added_date' | 'last_updated' | 'last_refreshed' | 'refresh_notes'>
): Activity {
  const stmt = getDb().prepare(`
    INSERT INTO activities (name, category, is_free, price_range, neighborhood, address,
      ai_description, my_notes, source, booking_url, booking_notes, best_time,
      group_size_min, group_size_max, tags, is_seasonal, season_notes)
    VALUES (@name, @category, @is_free, @price_range, @neighborhood, @address,
      @ai_description, @my_notes, @source, @booking_url, @booking_notes, @best_time,
      @group_size_min, @group_size_max, @tags, @is_seasonal, @season_notes)
  `);
  const result = stmt.run({
    ...data,
    is_free: data.is_free ? 1 : 0,
    is_seasonal: data.is_seasonal ? 1 : 0,
    tags: JSON.stringify(data.tags),
  });
  return getActivityById(result.lastInsertRowid as number)!;
}

export function updateActivity(id: number, data: Partial<Activity>): Activity | null {
  const fields = Object.keys(data)
    .filter((k) => !['id', 'added_date'].includes(k))
    .map((k) => `${k} = @${k}`)
    .join(', ');
  if (!fields) return getActivityById(id);
  getDb()
    .prepare(`UPDATE activities SET ${fields}, last_updated = datetime('now') WHERE id = @id`)
    .run({
      ...data,
      id,
      is_free: data.is_free !== undefined ? (data.is_free ? 1 : 0) : undefined,
      is_seasonal: data.is_seasonal !== undefined ? (data.is_seasonal ? 1 : 0) : undefined,
      tags: data.tags !== undefined ? JSON.stringify(data.tags) : undefined,
    });
  return getActivityById(id);
}

export function deleteActivity(id: number): void {
  getDb().prepare('DELETE FROM activities WHERE id = ?').run(id);
}

export function getUpcomingEvents(): LiveEvent[] {
  return getDb()
    .prepare(
      `SELECT * FROM events WHERE event_date >= date('now') ORDER BY event_date ASC, event_start_time ASC`
    )
    .all()
    .map((r) => deserializeEvent(r as Record<string, unknown>));
}

export function getMergedFeed(): FeedItem[] {
  const activities = getAllActivities().map(
    (a) => ({ ...a, record_type: 'activity' as const })
  );
  const events = getUpcomingEvents().map(
    (e) => ({ ...e, record_type: 'event' as const })
  );
  return [...events, ...activities];
}

function deserializeRestaurant(row: Record<string, unknown>): Restaurant {
  return {
    ...(row as unknown as Restaurant),
    community_recommended: Boolean(row.community_recommended),
    tags: JSON.parse((row.tags as string) || '[]'),
  };
}

export function searchRestaurants(opts: {
  cuisine?: string;
  neighborhood?: string;
  borough?: string;
  search?: string;
  communityOnly?: boolean;
  limit?: number;
  offset?: number;
}): { restaurants: Restaurant[]; total: number } {
  const conditions: string[] = [];
  const params: Record<string, unknown> = {};

  if (opts.communityOnly !== false) {
    conditions.push('community_recommended = 1');
  }
  if (opts.cuisine && opts.cuisine !== 'all') {
    conditions.push('cuisine = @cuisine');
    params.cuisine = opts.cuisine;
  }
  if (opts.neighborhood && opts.neighborhood !== 'all') {
    conditions.push('neighborhood = @neighborhood');
    params.neighborhood = opts.neighborhood;
  }
  if (opts.borough && opts.borough !== 'all') {
    conditions.push('borough = @borough');
    params.borough = opts.borough;
  }
  if (opts.search) {
    conditions.push('(name LIKE @search OR cuisine LIKE @search OR neighborhood LIKE @search)');
    params.search = `%${opts.search}%`;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = opts.limit || 50;
  const offset = opts.offset || 0;

  const total = (
    getDb().prepare(`SELECT COUNT(*) as count FROM restaurants ${where}`).get(params) as { count: number }
  ).count;

  const rows = getDb()
    .prepare(
      `SELECT * FROM restaurants ${where} ORDER BY community_score DESC, name ASC LIMIT @limit OFFSET @offset`
    )
    .all({ ...params, limit, offset });

  return {
    restaurants: rows.map((r) => deserializeRestaurant(r as Record<string, unknown>)),
    total,
  };
}

export function getRestaurantCuisines(): string[] {
  return getDb()
    .prepare(
      `SELECT DISTINCT cuisine FROM restaurants WHERE community_recommended = 1 AND cuisine IS NOT NULL ORDER BY cuisine`
    )
    .all()
    .map((r) => (r as { cuisine: string }).cuisine);
}

export function getRestaurantNeighborhoods(): string[] {
  return getDb()
    .prepare(
      `SELECT DISTINCT neighborhood FROM restaurants WHERE community_recommended = 1 AND neighborhood IS NOT NULL ORDER BY neighborhood`
    )
    .all()
    .map((r) => (r as { neighborhood: string }).neighborhood);
}

function deserializePlan(row: Record<string, unknown>): SavedPlan {
  return {
    ...(row as unknown as SavedPlan),
    booking_links: JSON.parse((row.booking_links as string) || '[]'),
  };
}

export function savePlan(data: {
  activity_name: string;
  activity_category: string;
  neighborhood: string | null;
  plan_text: string;
  friend_message: string;
  booking_steps: string;
  booking_links: string;
  plan_date: string | null;
}): SavedPlan {
  const stmt = getDb().prepare(`
    INSERT INTO saved_plans (activity_name, activity_category, neighborhood, plan_text, friend_message, booking_steps, booking_links, plan_date)
    VALUES (@activity_name, @activity_category, @neighborhood, @plan_text, @friend_message, @booking_steps, @booking_links, @plan_date)
  `);
  const result = stmt.run(data);
  return getPlanById(result.lastInsertRowid as number)!;
}

export function getPlanById(id: number): SavedPlan | null {
  const row = getDb().prepare('SELECT * FROM saved_plans WHERE id = ?').get(id);
  return row ? deserializePlan(row as Record<string, unknown>) : null;
}

export function getAllPlans(): SavedPlan[] {
  return getDb()
    .prepare("SELECT * FROM saved_plans WHERE status != 'cancelled' ORDER BY created_at DESC")
    .all()
    .map((r) => deserializePlan(r as Record<string, unknown>));
}

export function updatePlanStatus(id: number, status: 'upcoming' | 'completed' | 'cancelled'): void {
  getDb()
    .prepare("UPDATE saved_plans SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, id);
}

export function deletePlan(id: number): void {
  getDb().prepare('DELETE FROM saved_plans WHERE id = ?').run(id);
}
