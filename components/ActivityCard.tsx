'use client';

import { useState } from 'react';
import { Utensils, TreePine, Palette, PartyPopper, Dumbbell, Trash2, Calendar, Globe, Bookmark, Check } from 'lucide-react';
import { Activity, LiveEvent, Category, FeedItem } from '@/lib/types';

const CATEGORY_ICON: Record<Category, typeof Utensils> = {
  food: Utensils,
  outdoors: TreePine,
  culture: Palette,
  social: PartyPopper,
  fitness: Dumbbell,
};

const CATEGORY_COLOR: Record<Category, string> = {
  food: 'bg-orange-100 text-orange-700',
  outdoors: 'bg-green-100 text-green-700',
  culture: 'bg-purple-100 text-purple-700',
  social: 'bg-pink-100 text-pink-700',
  fitness: 'bg-blue-100 text-blue-700',
};

function formatEventDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

interface ActivityCardProps {
  item: FeedItem;
  onPlan: (item: FeedItem) => void;
  onDelete?: (id: number) => void;
  onSave?: (item: FeedItem) => void;
  highlighted?: boolean;
}

export default function ActivityCard({ item, onPlan, onDelete, onSave, highlighted }: ActivityCardProps) {
  const [showActions, setShowActions] = useState(false);
  const [saved, setSaved] = useState(false);
  const category = item.category as Category;
  const Icon = CATEGORY_ICON[category] || Utensils;
  const colorClass = CATEGORY_COLOR[category] || 'bg-gray-100 text-gray-700';
  const isEvent = item.record_type === 'event';
  const isWebResult = item.record_type === 'web_result';
  const event = isEvent ? (item as LiveEvent & { record_type: 'event' }) : null;
  const activity = item.record_type === 'activity' ? (item as Activity & { record_type: 'activity' }) : null;

  const wasRecentlyRefreshed =
    activity?.refresh_notes &&
    activity.refresh_notes !== 'No changes detected' &&
    activity.last_refreshed &&
    Date.now() - new Date(activity.last_refreshed).getTime() < 7 * 24 * 60 * 60 * 1000;

  const handleSave = async () => {
    if (saved || !onSave) return;
    onSave(item);
    setSaved(true);
  };

  const bestTime = 'best_time' in item ? (item as unknown as Record<string, unknown>).best_time as string | null : null;
  const source = 'source' in item ? (item as unknown as Record<string, unknown>).source as string | null : null;
  const sourceName = 'source_name' in item ? (item as unknown as Record<string, unknown>).source_name as string | null : null;
  const displaySource = source || sourceName;

  return (
    <div
      className={`relative bg-white border rounded-2xl p-4 transition-colors group ${
        highlighted ? 'border-purple-300' : 'border-gray-100 hover:border-gray-300'
      }`}
      onContextMenu={(e) => {
        e.preventDefault();
        setShowActions(!showActions);
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colorClass}`}>
            <Icon size={16} />
          </div>
          <span className="text-xs font-medium text-gray-500 capitalize">{category}</span>
          {item.is_free ? (
            <span className="bg-green-50 text-green-800 text-xs font-medium px-2 py-0.5 rounded-full">
              Free
            </span>
          ) : item.price_range ? (
            <span className="bg-blue-50 text-blue-800 text-xs font-medium px-2 py-0.5 rounded-full">
              {item.price_range}
            </span>
          ) : null}
        </div>

        {isEvent && event?.event_date && (
          <span className="flex items-center gap-1 bg-purple-50 text-purple-700 text-xs font-medium px-2 py-0.5 rounded-full">
            <Calendar size={12} />
            {formatEventDate(event.event_date)}
          </span>
        )}

        {isWebResult && (
          <span className="flex items-center gap-1 bg-sky-50 text-sky-700 text-xs font-medium px-2 py-0.5 rounded-full">
            <Globe size={12} />
            Web
          </span>
        )}

        {wasRecentlyRefreshed && (
          <span className="bg-amber-50 text-amber-700 text-xs font-medium px-2 py-0.5 rounded-full">
            Updated
          </span>
        )}
      </div>

      <h3 className="font-medium text-gray-900 text-base mb-1">{item.name}</h3>

      {item.neighborhood && (
        <p className="text-sm text-gray-500 mb-1">{item.neighborhood}</p>
      )}

      {item.ai_description && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{item.ai_description}</p>
      )}

      <div className="flex items-center gap-3 text-xs text-gray-400 mb-3">
        {isEvent && event?.event_start_time && (
          <span>{event.event_start_time}</span>
        )}
        {bestTime && (
          <span>{bestTime}</span>
        )}
        {displaySource && (
          <span className="text-purple-500">
            via {displaySource.replace('friend: ', '').replace('web search', 'Web').replace(/NYC Open Data \(.*\)/, 'NYC Open Data')}
          </span>
        )}
        <span>
          {item.group_size_min === 1 && item.group_size_max >= 99
            ? 'Any size'
            : item.group_size_min === item.group_size_max
              ? `${item.group_size_min} ppl`
              : `${item.group_size_min}–${item.group_size_max} ppl`}
        </span>
      </div>

      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {item.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="bg-gray-50 text-gray-500 text-xs px-2 py-0.5 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {activity?.is_seasonal && (
        <div className="text-xs text-pink-600 mb-2">
          Seasonal {activity.season_notes ? `· ${activity.season_notes}` : ''}
        </div>
      )}

      <div className={`flex gap-2 ${isWebResult ? '' : ''}`}>
        <button
          onClick={() => onPlan(item)}
          className={`bg-purple-700 text-white text-sm py-2 rounded-lg hover:bg-purple-800 transition-colors cursor-pointer ${isWebResult ? 'flex-1' : 'w-full'}`}
        >
          Plan this
        </button>
        {isWebResult && onSave && (
          <button
            onClick={handleSave}
            disabled={saved}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
              saved
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {saved ? <Check size={14} /> : <Bookmark size={14} />}
            {saved ? 'Saved' : 'Save'}
          </button>
        )}
      </div>

      {showActions && onDelete && !isWebResult && (
        <div className="absolute top-2 right-2 bg-white border border-gray-200 rounded-lg shadow-lg p-1 z-10">
          <button
            onClick={() => {
              onDelete(item.id);
              setShowActions(false);
            }}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded cursor-pointer"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
