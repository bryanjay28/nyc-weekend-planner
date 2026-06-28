export type Category = 'food' | 'outdoors' | 'culture' | 'social' | 'fitness';
export type PriceRange = '$' | '$$' | '$$$' | null;

export interface Activity {
  id: number;
  name: string;
  category: Category;
  is_free: boolean;
  price_range: PriceRange;
  neighborhood: string | null;
  address: string | null;
  ai_description: string | null;
  my_notes: string | null;
  source: string | null;
  booking_url: string | null;
  booking_notes: string | null;
  best_time: string | null;
  group_size_min: number;
  group_size_max: number;
  tags: string[];
  is_seasonal: boolean;
  season_notes: string | null;
  added_date: string;
  last_updated: string;
  last_refreshed: string | null;
  refresh_notes: string | null;
}

export interface ParsedActivity {
  name: string;
  category: Category;
  is_free: boolean;
  price_range: PriceRange;
  neighborhood: string | null;
  address: string | null;
  ai_description: string;
  booking_notes: string | null;
  best_time: string | null;
  group_size_min: number;
  group_size_max: number;
  tags: string[];
  is_seasonal: boolean;
  season_notes: string | null;
}

export interface LiveEvent {
  id: number;
  name: string;
  category: Category;
  is_free: boolean;
  price_range: PriceRange;
  price_details: string | null;
  neighborhood: string | null;
  address: string | null;
  venue: string | null;
  ai_description: string | null;
  event_date: string;
  event_start_time: string | null;
  event_end_time: string | null;
  booking_url: string | null;
  booking_notes: string | null;
  group_size_min: number;
  group_size_max: number;
  tags: string[];
  source_name: string | null;
  source_url: string | null;
  synced_at: string;
}

export interface SyncStatus {
  synced_at: string;
  events_added: number;
  events_updated: number;
  status: 'success' | 'partial' | 'failed';
  error: string | null;
  sync_type: string;
}

export interface FilterState {
  category: Category | 'all';
  free_only: boolean;
  neighborhood: string | 'all';
  group_size: number | null;
  search: string;
}

export interface Restaurant {
  id: number;
  camis: string;
  name: string;
  cuisine: string | null;
  neighborhood: string | null;
  borough: string | null;
  address: string | null;
  zipcode: string | null;
  phone: string | null;
  health_grade: string | null;
  ai_description: string | null;
  price_range: string | null;
  tags: string[];
  community_score: number;
  community_recommended: boolean;
  booking_url: string | null;
  booking_notes: string | null;
  best_time: string | null;
  group_size_min: number;
  group_size_max: number;
  imported_at: string;
  enriched_at: string | null;
}

export interface SavedPlan {
  id: number;
  activity_name: string;
  activity_category: string;
  neighborhood: string | null;
  plan_text: string;
  friend_message: string;
  booking_steps: string;
  booking_links: BookingLink[];
  plan_date: string | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface BookingLink {
  label: string;
  url: string;
  type: 'resy' | 'opentable' | 'eventbrite' | 'google' | 'website' | 'other';
}

export interface WebResult {
  id: number;
  name: string;
  category: string;
  is_free: boolean;
  price_range: string | null;
  neighborhood: string | null;
  address: string | null;
  ai_description: string | null;
  best_time: string | null;
  group_size_min: number;
  group_size_max: number;
  tags: string[];
  booking_notes: string | null;
  booking_url: string | null;
  source_url: string | null;
  is_seasonal: boolean;
  season_notes: string | null;
  my_notes: string | null;
  source: string | null;
  added_date: string;
  last_updated: string;
  last_refreshed: string | null;
  refresh_notes: string | null;
}

export type FeedItem =
  | (Activity & { record_type: 'activity' })
  | (LiveEvent & { record_type: 'event' })
  | (WebResult & { record_type: 'web_result' });
