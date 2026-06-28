'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  X, Copy, Check, ExternalLink, Loader2, ArrowRight,
  RotateCcw, Lock, Calendar, Share2, MapPin, Ticket,
} from 'lucide-react';
import { FeedItem, BookingLink } from '@/lib/types';

interface PlanData {
  plan: string;
  friend_message: string;
  booking_steps: string;
  booking_links: BookingLink[];
  suggested_date: string | null;
}

interface PlanMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface PlanDrawerProps {
  item: FeedItem | null;
  onClose: () => void;
  onPlanSaved?: () => void;
}

const QUICK_EDITS = [
  'Make it an evening plan',
  'Add a dinner spot nearby',
  'Add drinks after',
  'Make it more budget-friendly',
  'Add a backup rain plan',
  'Make it a longer outing',
];

const BOOKING_ICON_COLORS: Record<string, string> = {
  resy: 'text-red-600',
  opentable: 'text-red-500',
  eventbrite: 'text-orange-600',
  google: 'text-blue-600',
  website: 'text-purple-600',
  other: 'text-gray-600',
};

export default function PlanDrawer({ item, onClose, onPlanSaved }: PlanDrawerProps) {
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<PlanMessage[]>([]);
  const [editHistory, setEditHistory] = useState<string[]>([]);
  const [lockedIn, setLockedIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [planDate, setPlanDate] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchPlan = useCallback(async (chatMessages?: PlanMessage[]) => {
    if (!item) return;
    setLoading(true);
    setError(false);

    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity: item,
          messages: chatMessages && chatMessages.length > 0 ? chatMessages : undefined,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setPlan(data);

      if (chatMessages && chatMessages.length > 0) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: JSON.stringify(data) },
        ]);
      } else {
        setMessages([
          { role: 'user', content: `Generate a plan for: ${item.name}` },
          { role: 'assistant', content: JSON.stringify(data) },
        ]);
      }
    } catch {
      setError(true);
    }
    setLoading(false);
  }, [item]);

  useEffect(() => {
    setPlan(null);
    setMessages([]);
    setEditHistory([]);
    setInputValue('');
    setLockedIn(false);
    setPlanDate('');
    fetchPlan();
  }, [fetchPlan]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [plan, loading, editHistory, lockedIn]);

  const handleEdit = async (text: string) => {
    if (!text.trim() || !plan || loading) return;
    setInputValue('');
    setEditHistory((prev) => [...prev, text]);

    const currentPlan = plan;
    const newMessages: PlanMessage[] = [
      ...messages,
      {
        role: 'user',
        content: `Here is the current plan:\n\n${currentPlan.plan}\n\nFriend message: ${currentPlan.friend_message}\nBooking: ${currentPlan.booking_steps}\nBooking links: ${JSON.stringify(currentPlan.booking_links)}\n\nPlease modify it: ${text}`,
      },
    ];
    setMessages(newMessages);
    await fetchPlan(newMessages);
    inputRef.current?.focus();
  };

  const handleCopy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleStartOver = () => {
    setPlan(null);
    setMessages([]);
    setEditHistory([]);
    setInputValue('');
    setLockedIn(false);
    setPlanDate('');
    fetchPlan();
  };

  const handleLockIn = async () => {
    if (!plan || !item) return;
    setSaving(true);
    try {
      const res = await fetch('/api/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity_name: item.name,
          activity_category: item.category,
          neighborhood: item.neighborhood,
          plan_text: plan.plan,
          friend_message: plan.friend_message,
          booking_steps: plan.booking_steps,
          booking_links: plan.booking_links || [],
          plan_date: planDate || null,
        }),
      });
      if (!res.ok) throw new Error();
      setLockedIn(true);
      onPlanSaved?.();
    } catch {
      // ignore
    }
    setSaving(false);
  };

  const buildShareableItinerary = (): string => {
    if (!plan || !item) return '';
    const lines = [
      `${item.name}`,
      planDate ? `Date: ${planDate}` : '',
      item.neighborhood ? `Where: ${item.neighborhood}` : '',
      '',
      plan.plan,
      '',
      '---',
      plan.booking_steps !== 'No booking needed — just show up.' ? `Booking: ${plan.booking_steps}` : '',
      (plan.booking_links || []).length > 0
        ? `Links:\n${plan.booking_links.map((l) => `  ${l.label}: ${l.url}`).join('\n')}`
        : '',
    ];
    return lines.filter(Boolean).join('\n');
  };

  if (!item) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-xl z-50 flex flex-col">
        {/* Header */}
        <div className="shrink-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <h2 className="font-medium text-gray-900 truncate">{item.name}</h2>
            <div className="flex items-center gap-2 mt-0.5">
              {lockedIn && (
                <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                  <Lock size={10} /> Locked in
                </span>
              )}
              {editHistory.length > 0 && !lockedIn && (
                <span className="text-xs text-gray-400">
                  {editHistory.length} edit{editHistory.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {editHistory.length > 0 && !lockedIn && (
              <button
                onClick={handleStartOver}
                className="text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                title="Start over"
              >
                <RotateCcw size={16} />
              </button>
            )}
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 cursor-pointer p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
          {loading && !plan && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 size={24} className="animate-spin text-purple-500" />
              <p className="text-sm text-gray-400">Building your plan...</p>
            </div>
          )}

          {error && !plan && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <p className="text-sm text-gray-500">Something went wrong.</p>
              <button
                onClick={() => fetchPlan()}
                className="text-sm text-purple-700 hover:underline cursor-pointer"
              >
                Try again
              </button>
            </div>
          )}

          {plan && (
            <div className="space-y-5">
              {/* The Plan */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase text-gray-400">The Plan</h3>
                  <button
                    onClick={() => handleCopy(plan.plan, 'plan')}
                    className="text-xs text-gray-400 hover:text-purple-600 cursor-pointer"
                  >
                    {copied === 'plan' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap bg-gray-50 rounded-xl p-4">
                  {plan.plan}
                </div>
              </div>

              {/* Booking Links */}
              {(plan.booking_links || []).length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-gray-400 mb-2">Book It</h3>
                  <div className="space-y-2">
                    {plan.booking_links.map((link, i) => (
                      <a
                        key={i}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 border border-gray-200 rounded-xl hover:border-purple-300 hover:bg-purple-50/50 transition-colors group"
                      >
                        <div className={`shrink-0 ${BOOKING_ICON_COLORS[link.type] || 'text-gray-500'}`}>
                          <Ticket size={18} />
                        </div>
                        <span className="text-sm text-gray-700 group-hover:text-purple-700 flex-1">
                          {link.label}
                        </span>
                        <ExternalLink size={14} className="text-gray-300 group-hover:text-purple-400 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Booking steps (text fallback) */}
              {plan.booking_steps && plan.booking_steps !== 'No booking needed — just show up.' && (plan.booking_links || []).length === 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-gray-400 mb-2">How to Book</h3>
                  <p className="text-sm text-gray-700 leading-relaxed">{plan.booking_steps}</p>
                </div>
              )}

              {/* Date picker — only before locking in */}
              {!lockedIn && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-gray-400 mb-2">When</h3>
                  {plan.suggested_date && !planDate && (
                    <p className="text-xs text-gray-400 mb-1.5">Suggested: {plan.suggested_date}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar size={16} className="text-gray-400 shrink-0" />
                    <input
                      type="date"
                      value={planDate}
                      onChange={(e) => setPlanDate(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-purple-300"
                    />
                  </div>
                </div>
              )}

              {/* Lock it in / Locked in state */}
              {!lockedIn ? (
                <button
                  onClick={handleLockIn}
                  disabled={saving || loading}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-purple-700 text-white rounded-xl text-sm font-medium hover:bg-purple-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Lock size={16} />
                  )}
                  {saving ? 'Saving...' : 'Lock it in'}
                </button>
              ) : (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Check size={16} className="text-green-600" />
                    <span className="text-sm font-medium text-green-800">Plan saved!</span>
                  </div>

                  {/* Share actions */}
                  <div className="space-y-2">
                    <button
                      onClick={() => handleCopy(buildShareableItinerary(), 'itinerary')}
                      className="w-full flex items-center justify-center gap-2 py-2.5 bg-white border border-green-200 rounded-lg text-sm text-green-700 hover:bg-green-50 transition-colors cursor-pointer"
                    >
                      {copied === 'itinerary' ? <Check size={14} /> : <Share2 size={14} />}
                      {copied === 'itinerary' ? 'Copied full itinerary!' : 'Copy full itinerary'}
                    </button>
                    <button
                      onClick={() => handleCopy(plan.friend_message, 'friend')}
                      className="w-full flex items-center justify-center gap-2 py-2.5 bg-white border border-green-200 rounded-lg text-sm text-green-700 hover:bg-green-50 transition-colors cursor-pointer"
                    >
                      {copied === 'friend' ? <Check size={14} /> : <Copy size={14} />}
                      {copied === 'friend' ? 'Copied!' : 'Copy friend message'}
                    </button>
                  </div>

                  {/* Booking links repeated for easy access */}
                  {(plan.booking_links || []).length > 0 && (
                    <div className="mt-3 pt-3 border-t border-green-200">
                      <p className="text-xs text-green-600 font-medium mb-2">Now go book it:</p>
                      <div className="space-y-1.5">
                        {plan.booking_links.map((link, i) => (
                          <a
                            key={i}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-sm text-green-700 hover:text-green-900"
                          >
                            <ExternalLink size={12} />
                            {link.label}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Friend message preview */}
              {!lockedIn && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-gray-400 mb-2">Send to Friends</h3>
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-700">
                    {plan.friend_message}
                  </div>
                  <button
                    onClick={() => handleCopy(plan.friend_message, 'friend')}
                    className="mt-2 flex items-center gap-1.5 text-sm text-purple-700 hover:text-purple-800 cursor-pointer"
                  >
                    {copied === 'friend' ? <Check size={14} /> : <Copy size={14} />}
                    {copied === 'friend' ? 'Copied!' : 'Copy message'}
                  </button>
                </div>
              )}

              {/* Edit history */}
              {editHistory.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-gray-400 mb-2">Changes Made</h3>
                  <div className="space-y-1.5">
                    {editHistory.map((edit, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-gray-500">
                        <span className="text-purple-400 shrink-0 mt-0.5">{i + 1}.</span>
                        <span>{edit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Loading indicator for updates */}
              {loading && (
                <div className="flex items-center gap-2 py-2">
                  <Loader2 size={14} className="animate-spin text-purple-500" />
                  <p className="text-sm text-gray-400">Updating plan...</p>
                </div>
              )}

              {/* Quick edit chips — only before locking in */}
              {!loading && !lockedIn && (
                <div>
                  <h3 className="text-xs font-semibold uppercase text-gray-400 mb-2">Refine Your Plan</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_EDITS.filter((e) => !editHistory.includes(e)).slice(0, 4).map((edit) => (
                      <button
                        key={edit}
                        onClick={() => handleEdit(edit)}
                        className="rounded-full px-3 py-1.5 text-xs border border-gray-200 text-gray-500 hover:border-purple-300 hover:text-purple-600 transition-colors cursor-pointer"
                      >
                        {edit}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Chat input — only before locking in */}
        {plan && !lockedIn && (
          <div className="shrink-0 border-t border-gray-100 bg-white p-4">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleEdit(inputValue);
                }}
                placeholder="Change the plan... e.g. 'add dessert after'"
                disabled={loading}
                className="flex-1 px-4 py-2.5 border border-gray-200 rounded-full text-sm focus:outline-none focus:border-purple-300 disabled:opacity-50"
              />
              <button
                onClick={() => handleEdit(inputValue)}
                disabled={!inputValue.trim() || loading}
                className="w-10 h-10 rounded-full bg-purple-700 text-white flex items-center justify-center hover:bg-purple-800 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
