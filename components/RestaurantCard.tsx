'use client';

import { useState } from 'react';
import { Utensils, Star, MapPin, Clock, Users, Bookmark, Check, Database } from 'lucide-react';
import { Restaurant } from '@/lib/types';

interface RestaurantCardProps {
  restaurant: Restaurant;
  onSaveToActivities?: (restaurant: Restaurant) => void;
}

export default function RestaurantCard({ restaurant, onSaveToActivities }: RestaurantCardProps) {
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    if (saved || !onSaveToActivities) return;
    onSaveToActivities(restaurant);
    setSaved(true);
  };

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-4 hover:border-gray-300 transition-colors">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-orange-100 text-orange-700">
            <Utensils size={16} />
          </div>
          {restaurant.cuisine && (
            <span className="text-xs font-medium text-gray-500">{restaurant.cuisine}</span>
          )}
          {restaurant.price_range && (
            <span className="bg-blue-50 text-blue-800 text-xs font-medium px-2 py-0.5 rounded-full">
              {restaurant.price_range}
            </span>
          )}
        </div>
        {restaurant.community_score > 0 && (
          <span className="flex items-center gap-1 bg-amber-50 text-amber-700 text-xs font-medium px-2 py-0.5 rounded-full">
            <Star size={12} />
            {restaurant.community_score} mentions
          </span>
        )}
      </div>

      <h3 className="font-medium text-gray-900 text-base mb-1">{restaurant.name}</h3>

      <div className="flex items-center gap-3 text-xs text-gray-400 mb-2">
        {restaurant.neighborhood && (
          <span className="flex items-center gap-1">
            <MapPin size={12} />
            {restaurant.neighborhood}
          </span>
        )}
        {!restaurant.neighborhood && restaurant.borough && (
          <span className="flex items-center gap-1">
            <MapPin size={12} />
            {restaurant.borough}
          </span>
        )}
        {restaurant.best_time && (
          <span className="flex items-center gap-1">
            <Clock size={12} />
            {restaurant.best_time}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Users size={12} />
          {restaurant.group_size_min}–{restaurant.group_size_max}
        </span>
      </div>

      {restaurant.ai_description && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{restaurant.ai_description}</p>
      )}

      {restaurant.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {restaurant.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="bg-gray-50 text-gray-500 text-xs px-2 py-0.5 rounded-full"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {restaurant.address && (
        <p className="text-xs text-gray-400 mb-2 truncate">{restaurant.address}</p>
      )}

      <div className="flex items-center gap-1 text-xs text-gray-300 mb-3">
        <Database size={10} />
        <span>
          NYC Open Data{restaurant.community_recommended ? ' · Reddit' : ''}
          {restaurant.enriched_at ? ' · AI enriched' : ''}
        </span>
      </div>

      {onSaveToActivities && (
        <button
          onClick={handleSave}
          disabled={saved}
          className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
            saved
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-purple-700 text-white hover:bg-purple-800'
          }`}
        >
          {saved ? <Check size={14} /> : <Bookmark size={14} />}
          {saved ? 'Added to my recs' : 'Save to my recs'}
        </button>
      )}
    </div>
  );
}
