'use client';

import { Category, FilterState } from '@/lib/types';
import { Search } from 'lucide-react';

const CATEGORIES: (Category | 'all')[] = ['all', 'food', 'outdoors', 'culture', 'social', 'fitness'];

interface FilterBarProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  neighborhoods: string[];
}

export default function FilterBar({ filters, onChange, neighborhoods }: FilterBarProps) {
  const chipClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm transition-colors cursor-pointer ${
      active
        ? 'bg-purple-50 text-purple-800 border border-purple-200'
        : 'border border-gray-200 text-gray-500 hover:border-gray-300'
    }`;

  return (
    <div className="space-y-3 px-4 py-3 border-b border-gray-100">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search activities..."
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-full text-sm focus:outline-none focus:border-purple-300"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => onChange({ ...filters, category: cat })}
            className={chipClass(filters.category === cat)}
          >
            {cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onChange({ ...filters, free_only: !filters.free_only })}
          className={chipClass(filters.free_only)}
        >
          Free only
        </button>

        {neighborhoods.length > 0 && (
          <select
            value={filters.neighborhood}
            onChange={(e) => onChange({ ...filters, neighborhood: e.target.value })}
            className="rounded-full px-3 py-1.5 text-sm border border-gray-200 text-gray-500 bg-white focus:outline-none focus:border-purple-300 cursor-pointer"
          >
            <option value="all">All neighborhoods</option>
            {neighborhoods.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}

        <input
          type="number"
          placeholder="Group size"
          min={1}
          max={99}
          value={filters.group_size ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              group_size: e.target.value ? Number(e.target.value) : null,
            })
          }
          className="w-28 rounded-full px-3 py-1.5 text-sm border border-gray-200 text-gray-500 focus:outline-none focus:border-purple-300"
        />
      </div>
    </div>
  );
}
