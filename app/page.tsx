'use client';

import { useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { Plus, ArrowRight, Loader2, Calendar, MapPin, Copy, Check, Trash2, Share2, ExternalLink } from 'lucide-react';
import ActivityCard from '@/components/ActivityCard';
import ChatThread from '@/components/ChatThread';
import ResultsBar from '@/components/ResultsBar';
import RefineChips from '@/components/RefineChips';
import EmptyState from '@/components/EmptyState';
import FilterBar from '@/components/FilterBar';
import PlanDrawer from '@/components/PlanDrawer';
import SyncStatus from '@/components/SyncStatus';
import RestaurantCard from '@/components/RestaurantCard';
import { FeedItem, FilterState, Restaurant, SavedPlan } from '@/lib/types';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

type ViewMode = 'chat' | 'browse' | 'plans';
type BrowseTab = 'activities' | 'restaurants';

export default function Home() {
  const [viewMode, setViewMode] = useState<ViewMode>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatResults, setChatResults] = useState<FeedItem[]>([]);
  const [refineChips, setRefineChips] = useState<string[]>([]);
  const [activeChips, setActiveChips] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [planItem, setPlanItem] = useState<FeedItem | null>(null);

  // Browse mode state
  const [allActivities, setAllActivities] = useState<FeedItem[]>([]);
  const [browseLoaded, setBrowseLoaded] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    category: 'all',
    free_only: false,
    neighborhood: 'all',
    group_size: null,
    search: '',
  });

  // Restaurant browse state
  const [browseTab, setBrowseTab] = useState<BrowseTab>('activities');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restaurantTotal, setRestaurantTotal] = useState(0);
  const [restaurantCuisines, setRestaurantCuisines] = useState<string[]>([]);
  const [restaurantNeighborhoods, setRestaurantNeighborhoods] = useState<string[]>([]);
  const [restaurantsLoaded, setRestaurantsLoaded] = useState(false);
  const [restaurantFilters, setRestaurantFilters] = useState({
    cuisine: 'all',
    neighborhood: 'all',
    search: '',
  });
  const [restaurantOffset, setRestaurantOffset] = useState(0);

  // Saved plans state
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [plansLoaded, setPlansLoaded] = useState(false);
  const [copiedPlan, setCopiedPlan] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    try {
      const res = await fetch('/api/plans');
      const data = await res.json();
      setSavedPlans(data);
      setPlansLoaded(true);
    } catch {
      // ignore
    }
  }, []);

  const handleDeletePlan = async (id: number) => {
    try {
      await fetch(`/api/plans/${id}`, { method: 'DELETE' });
      setSavedPlans((prev) => prev.filter((p) => p.id !== id));
    } catch {
      // ignore
    }
  };

  const handleCompletePlan = async (id: number) => {
    try {
      await fetch(`/api/plans/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      });
      setSavedPlans((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: 'completed' as const } : p))
      );
    } catch {
      // ignore
    }
  };

  const handleCopyPlanItinerary = async (plan: SavedPlan) => {
    const lines = [
      plan.activity_name,
      plan.plan_date ? `Date: ${plan.plan_date}` : '',
      plan.neighborhood ? `Where: ${plan.neighborhood}` : '',
      '',
      plan.plan_text,
      '',
      plan.booking_steps ? `Booking: ${plan.booking_steps}` : '',
      (plan.booking_links || []).length > 0
        ? `Links:\n${plan.booking_links.map((l) => `  ${l.label}: ${l.url}`).join('\n')}`
        : '',
    ];
    await navigator.clipboard.writeText(lines.filter(Boolean).join('\n'));
    setCopiedPlan(String(plan.id));
    setTimeout(() => setCopiedPlan(null), 2000);
  };

  const loadBrowse = useCallback(async () => {
    if (browseLoaded) return;
    try {
      const res = await fetch('/api/activities');
      const data = await res.json();
      setAllActivities(data.map((a: FeedItem) => ({ ...a, record_type: 'activity' as const })));
      setBrowseLoaded(true);
    } catch {
      // ignore
    }
  }, [browseLoaded]);

  const loadRestaurants = useCallback(async (
    offset = 0,
    append = false,
    filtersOverride?: typeof restaurantFilters
  ) => {
    const f = filtersOverride || restaurantFilters;
    try {
      const params = new URLSearchParams({ limit: '50', offset: String(offset) });
      if (f.cuisine !== 'all') params.set('cuisine', f.cuisine);
      if (f.neighborhood !== 'all') params.set('neighborhood', f.neighborhood);
      if (f.search) params.set('search', f.search);

      const res = await fetch(`/api/restaurants?${params.toString()}`);
      const data = await res.json();
      setRestaurants(append ? (prev) => [...prev, ...data.restaurants] : data.restaurants);
      setRestaurantTotal(data.total);
      if (data.filters) {
        setRestaurantCuisines(data.filters.cuisines || []);
        setRestaurantNeighborhoods(data.filters.neighborhoods || []);
      }
      setRestaurantsLoaded(true);
    } catch {
      // ignore
    }
  }, [restaurantFilters]);

  const handleSaveRestaurantToActivities = async (restaurant: Restaurant) => {
    try {
      await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: restaurant.name,
          category: 'food',
          is_free: false,
          price_range: restaurant.price_range || null,
          neighborhood: restaurant.neighborhood || null,
          address: restaurant.address || null,
          ai_description: restaurant.ai_description || `${restaurant.cuisine || 'Restaurant'} in ${restaurant.neighborhood || restaurant.borough || 'NYC'}`,
          my_notes: null,
          source: `NYC Open Data (${restaurant.cuisine || 'restaurant'})`,
          booking_url: restaurant.booking_url || null,
          booking_notes: restaurant.booking_notes || null,
          best_time: restaurant.best_time || null,
          group_size_min: restaurant.group_size_min,
          group_size_max: restaurant.group_size_max,
          tags: restaurant.tags,
          is_seasonal: false,
          season_notes: null,
        }),
      });
    } catch {
      // ignore
    }
  };

  const handleChatSubmit = async (text: string) => {
    if (!text.trim()) return;
    const userMsg: ChatMessage = { role: 'user', content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInputValue('');
    setIsLoading(true);
    setActiveChips([]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setMessages([...newMessages, { role: 'assistant', content: data.message }]);
      setChatResults(data.activities || []);
      setRefineChips(data.refine_chips || []);
    } catch {
      setMessages([
        ...newMessages,
        { role: 'assistant', content: "Couldn't find results. Try again?" },
      ]);
    }
    setIsLoading(false);
  };

  const handleShuffle = async () => {
    if (chatResults.length === 0) return;
    setIsShuffling(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          exclude_ids: chatResults.map((r) => r.id),
        }),
      });
      const data = await res.json();
      if (!data.error) {
        setChatResults(data.activities || []);
        setRefineChips(data.refine_chips || []);
      }
    } catch {
      // ignore
    }
    setIsShuffling(false);
  };

  const handleChipClick = (chip: string) => {
    const newActive = activeChips.includes(chip)
      ? activeChips.filter((c) => c !== chip)
      : [...activeChips, chip];
    setActiveChips(newActive);

    const refinement = newActive.join(', ');
    if (refinement) {
      handleChatSubmit(`${refinement} — refine from previous results`);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`/api/activities/${id}`, { method: 'DELETE' });
      setChatResults((prev) => prev.filter((a) => a.id !== id));
      setAllActivities((prev) => prev.filter((a) => a.id !== id));
    } catch {
      // ignore
    }
  };

  const handleSaveWebResult = async (item: FeedItem) => {
    try {
      await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: item.name,
          category: item.category,
          is_free: item.is_free,
          price_range: item.price_range,
          neighborhood: item.neighborhood,
          address: item.address || null,
          ai_description: item.ai_description,
          my_notes: null,
          source: 'web search',
          booking_url: ('booking_url' in item ? item.booking_url : null) as string | null,
          booking_notes: ('booking_notes' in item ? item.booking_notes : null) as string | null,
          best_time: ('best_time' in item ? item.best_time : null) as string | null,
          group_size_min: item.group_size_min,
          group_size_max: item.group_size_max,
          tags: item.tags,
          is_seasonal: false,
          season_notes: null,
        }),
      });
    } catch {
      // ignore
    }
  };

  const neighborhoods = useMemo(() => {
    const set = new Set<string>();
    allActivities.forEach((a) => {
      if (a.neighborhood) set.add(a.neighborhood);
    });
    return Array.from(set).sort();
  }, [allActivities]);

  const filteredActivities = useMemo(() => {
    return allActivities.filter((a) => {
      if (filters.category !== 'all' && a.category !== filters.category) return false;
      if (filters.free_only && !a.is_free) return false;
      if (filters.neighborhood !== 'all' && a.neighborhood !== filters.neighborhood) return false;
      if (filters.group_size) {
        if (a.group_size_min > filters.group_size) return false;
        if (a.group_size_max < filters.group_size && a.group_size_max !== 99) return false;
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.ai_description?.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q)) ||
          a.neighborhood?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allActivities, filters]);

  const hasChatContent = messages.length > 0 || chatResults.length > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-100">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-base font-semibold text-gray-900">Weekend planner</h1>
          <div className="flex items-center gap-3">
            <SyncStatus />
            <Link
              href="/add"
              className="flex items-center gap-1 text-sm font-medium text-purple-700 hover:text-purple-800"
            >
              <Plus size={16} />
              Add rec
            </Link>
          </div>
        </div>

        {/* View mode tabs */}
        <div className="max-w-2xl mx-auto px-4 flex gap-0">
          <button
            onClick={() => setViewMode('chat')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              viewMode === 'chat'
                ? 'border-purple-700 text-purple-700'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            Plan
          </button>
          <button
            onClick={() => {
              setViewMode('browse');
              loadBrowse();
            }}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              viewMode === 'browse'
                ? 'border-purple-700 text-purple-700'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            Browse
          </button>
          <button
            onClick={() => {
              setViewMode('plans');
              loadPlans();
            }}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              viewMode === 'plans'
                ? 'border-purple-700 text-purple-700'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            My Plans
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto">
        {viewMode === 'chat' && (
          <>
            {!hasChatContent && <EmptyState onPromptClick={handleChatSubmit} />}

            {hasChatContent && (
              <>
                <ChatThread messages={messages} />

                {isLoading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 size={20} className="animate-spin text-purple-500" />
                  </div>
                )}

                {!isLoading && chatResults.length > 0 && (
                  <>
                    <ResultsBar
                      count={chatResults.length}
                      onShuffle={handleShuffle}
                      isShuffling={isShuffling}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
                      {chatResults.map((item) => (
                        <ActivityCard
                          key={`${item.record_type}-${item.id}`}
                          item={item}
                          onPlan={setPlanItem}
                          onDelete={handleDelete}
                          onSave={handleSaveWebResult}
                        />
                      ))}
                    </div>

                    <RefineChips
                      chips={refineChips}
                      activeChips={activeChips}
                      onChipClick={handleChipClick}
                    />
                  </>
                )}
              </>
            )}

            {/* Chat input */}
            <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4">
              <div className="max-w-2xl mx-auto flex items-center gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleChatSubmit(inputValue);
                  }}
                  placeholder={
                    hasChatContent
                      ? 'make it more outdoors-focused...'
                      : "what are you up to this weekend?"
                  }
                  className="flex-1 px-4 py-2.5 border border-gray-200 rounded-full text-sm focus:outline-none focus:border-purple-300"
                />
                <button
                  onClick={() => handleChatSubmit(inputValue)}
                  disabled={!inputValue.trim() || isLoading}
                  className="w-10 h-10 rounded-full bg-purple-700 text-white flex items-center justify-center hover:bg-purple-800 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}

        {viewMode === 'browse' && (
          <>
            {/* Browse sub-tabs */}
            <div className="flex gap-0 px-4 border-b border-gray-100">
              <button
                onClick={() => setBrowseTab('activities')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                  browseTab === 'activities'
                    ? 'border-purple-500 text-purple-700'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                My Recs
              </button>
              <button
                onClick={() => {
                  setBrowseTab('restaurants');
                  if (!restaurantsLoaded) loadRestaurants();
                }}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                  browseTab === 'restaurants'
                    ? 'border-purple-500 text-purple-700'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                Restaurants
              </button>
            </div>

            {browseTab === 'activities' && (
              <>
                <FilterBar
                  filters={filters}
                  onChange={setFilters}
                  neighborhoods={neighborhoods}
                />

                <div className="px-4 py-2">
                  <p className="text-xs text-gray-400">
                    {filteredActivities.length} activities
                    {filters.free_only ? ' · free only' : ''}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
                  {filteredActivities.map((item) => (
                    <ActivityCard
                      key={`${item.record_type}-${item.id}`}
                      item={item}
                      onPlan={setPlanItem}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>

                {filteredActivities.length === 0 && browseLoaded && (
                  <div className="text-center py-16 text-gray-400 text-sm">
                    No activities match your filters.
                  </div>
                )}
              </>
            )}

            {browseTab === 'restaurants' && (
              <>
                {/* Restaurant filters */}
                <div className="space-y-3 px-4 py-3 border-b border-gray-100">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search restaurants..."
                      value={restaurantFilters.search}
                      onChange={(e) => {
                        setRestaurantFilters({ ...restaurantFilters, search: e.target.value });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setRestaurantOffset(0);
                          loadRestaurants(0, false, restaurantFilters);
                        }
                      }}
                      className="w-full pl-4 pr-3 py-2 border border-gray-200 rounded-full text-sm focus:outline-none focus:border-purple-300"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {restaurantCuisines.length > 0 && (
                      <select
                        value={restaurantFilters.cuisine}
                        onChange={(e) => {
                          const updated = { ...restaurantFilters, cuisine: e.target.value };
                          setRestaurantFilters(updated);
                          setRestaurantOffset(0);
                          loadRestaurants(0, false, updated);
                        }}
                        className="rounded-full px-3 py-1.5 text-sm border border-gray-200 text-gray-500 bg-white focus:outline-none focus:border-purple-300 cursor-pointer"
                      >
                        <option value="all">All cuisines</option>
                        {restaurantCuisines.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    )}

                    {restaurantNeighborhoods.length > 0 && (
                      <select
                        value={restaurantFilters.neighborhood}
                        onChange={(e) => {
                          const updated = { ...restaurantFilters, neighborhood: e.target.value };
                          setRestaurantFilters(updated);
                          setRestaurantOffset(0);
                          loadRestaurants(0, false, updated);
                        }}
                        className="rounded-full px-3 py-1.5 text-sm border border-gray-200 text-gray-500 bg-white focus:outline-none focus:border-purple-300 cursor-pointer"
                      >
                        <option value="all">All neighborhoods</option>
                        {restaurantNeighborhoods.map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    )}

                    <button
                      onClick={() => loadRestaurants()}
                      className="rounded-full px-4 py-1.5 text-sm bg-purple-700 text-white hover:bg-purple-800 transition-colors cursor-pointer"
                    >
                      Search
                    </button>
                  </div>
                </div>

                <div className="px-4 py-2">
                  <p className="text-xs text-gray-400">
                    {restaurantTotal} community-recommended restaurants
                    {restaurants.length < restaurantTotal ? ` · showing ${restaurants.length}` : ''}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
                  {restaurants.map((r) => (
                    <RestaurantCard
                      key={r.id}
                      restaurant={r}
                      onSaveToActivities={handleSaveRestaurantToActivities}
                    />
                  ))}
                </div>

                {restaurants.length < restaurantTotal && (
                  <div className="px-4 pb-6 flex justify-center">
                    <button
                      onClick={() => {
                        const newOffset = restaurantOffset + 50;
                        setRestaurantOffset(newOffset);
                        loadRestaurants(newOffset, true);
                      }}
                      className="rounded-full px-6 py-2 text-sm border border-gray-200 text-gray-600 hover:border-gray-300 transition-colors cursor-pointer"
                    >
                      Load more
                    </button>
                  </div>
                )}

                {restaurants.length === 0 && restaurantsLoaded && (
                  <div className="text-center py-16 text-gray-400 text-sm">
                    No restaurants found. Run the import pipeline first.
                  </div>
                )}
              </>
            )}
          </>
        )}
        {viewMode === 'plans' && (
          <div className="p-4">
            {!plansLoaded && (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={20} className="animate-spin text-purple-500" />
              </div>
            )}

            {plansLoaded && savedPlans.length === 0 && (
              <div className="text-center py-16 text-gray-400 text-sm">
                No plans yet. Find something on the Plan tab and lock it in!
              </div>
            )}

            {plansLoaded && savedPlans.length > 0 && (
              <div className="space-y-4">
                {savedPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`bg-white border rounded-2xl p-5 transition-colors ${
                      plan.status === 'completed'
                        ? 'border-green-200 bg-green-50/30'
                        : 'border-gray-100'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-medium text-gray-900">{plan.activity_name}</h3>
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                          {plan.plan_date && (
                            <span className="flex items-center gap-1">
                              <Calendar size={12} />
                              {new Date(plan.plan_date + 'T00:00:00').toLocaleDateString('en-US', {
                                weekday: 'short', month: 'short', day: 'numeric',
                              })}
                            </span>
                          )}
                          {plan.neighborhood && (
                            <span className="flex items-center gap-1">
                              <MapPin size={12} />
                              {plan.neighborhood}
                            </span>
                          )}
                          {plan.status === 'completed' && (
                            <span className="text-green-600 font-medium">Done</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap bg-gray-50 rounded-xl p-4 mb-3 max-h-48 overflow-y-auto">
                      {plan.plan_text}
                    </div>

                    {/* Booking links */}
                    {(plan.booking_links || []).length > 0 && (
                      <div className="mb-3 space-y-1.5">
                        {plan.booking_links.map((link, i) => (
                          <a
                            key={i}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-sm text-purple-600 hover:text-purple-800"
                          >
                            <ExternalLink size={12} />
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Friend message */}
                    {plan.friend_message && (
                      <div className="bg-purple-50 rounded-lg p-3 mb-3 text-sm text-purple-800">
                        &ldquo;{plan.friend_message}&rdquo;
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopyPlanItinerary(plan)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-600 hover:border-purple-300 hover:text-purple-600 transition-colors cursor-pointer"
                      >
                        {copiedPlan === String(plan.id) ? <Check size={12} /> : <Share2 size={12} />}
                        {copiedPlan === String(plan.id) ? 'Copied!' : 'Share'}
                      </button>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(plan.friend_message);
                          setCopiedPlan(`msg-${plan.id}`);
                          setTimeout(() => setCopiedPlan(null), 2000);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-600 hover:border-purple-300 hover:text-purple-600 transition-colors cursor-pointer"
                      >
                        {copiedPlan === `msg-${plan.id}` ? <Check size={12} /> : <Copy size={12} />}
                        {copiedPlan === `msg-${plan.id}` ? 'Copied!' : 'Friend msg'}
                      </button>
                      {plan.status !== 'completed' && (
                        <button
                          onClick={() => handleCompletePlan(plan.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-green-200 text-green-600 hover:bg-green-50 transition-colors cursor-pointer"
                        >
                          <Check size={12} />
                          Done
                        </button>
                      )}
                      <button
                        onClick={() => handleDeletePlan(plan.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-red-500 hover:border-red-300 hover:bg-red-50 transition-colors cursor-pointer ml-auto"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {planItem && (
        <PlanDrawer
          item={planItem}
          onClose={() => setPlanItem(null)}
          onPlanSaved={() => {
            setPlansLoaded(false);
          }}
        />
      )}
    </div>
  );
}
