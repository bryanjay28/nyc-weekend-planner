'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Sparkles } from 'lucide-react';
import { Category, ParsedActivity } from '@/lib/types';

const CATEGORIES: Category[] = ['food', 'outdoors', 'culture', 'social', 'fitness'];

export default function AddActivityForm() {
  const router = useRouter();
  const [freeText, setFreeText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parsed, setParsed] = useState<(ParsedActivity & { source?: string | null; my_notes?: string | null }) | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showManual, setShowManual] = useState(false);

  const handleParse = async () => {
    if (!freeText.trim()) return;
    setIsParsing(true);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: freeText }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setParsed(data);
    } catch {
      // leave parsed as null, user can retry
    }
    setIsParsing(false);
  };

  const handleSave = async () => {
    if (!parsed) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...parsed,
          my_notes: parsed.my_notes || freeText,
        }),
      });
      if (res.ok) {
        router.push('/');
      }
    } catch {
      // ignore
    }
    setIsSaving(false);
  };

  const startManual = () => {
    setShowManual(true);
    setParsed({
      name: '',
      category: 'food',
      is_free: false,
      price_range: null,
      neighborhood: null,
      address: null,
      ai_description: '',
      booking_notes: null,
      best_time: null,
      group_size_min: 1,
      group_size_max: 8,
      tags: [],
      is_seasonal: false,
      season_notes: null,
      source: null,
      my_notes: null,
    } as ParsedActivity & { source?: string | null; my_notes?: string | null });
  };

  const updateField = (field: string, value: unknown) => {
    if (!parsed) return;
    setParsed({ ...parsed, [field]: value });
  };

  return (
    <div className="max-w-xl mx-auto">
      {!parsed && !showManual && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-400 mb-2">
              What&apos;s the rec?
            </label>
            <textarea
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              placeholder={`e.g. "Maikal told me: Thai dinner at Ugly Baby in Carroll Gardens — put your name down when you arrive, then walk over to 7 Spring (backgammon bar, 4 min away) for ~1hr while you wait."`}
              className="w-full border border-gray-200 rounded-xl p-4 text-sm text-gray-700 resize-none focus:outline-none focus:border-purple-300 min-h-[140px]"
              rows={5}
            />
          </div>

          <button
            onClick={handleParse}
            disabled={!freeText.trim() || isParsing}
            className="w-full bg-purple-700 text-white text-sm py-3 rounded-xl hover:bg-purple-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {isParsing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Parsing...
              </>
            ) : (
              <>
                <Sparkles size={16} />
                Parse with AI
              </>
            )}
          </button>

          <button
            onClick={startManual}
            className="w-full text-sm text-gray-400 hover:text-gray-600 py-2 cursor-pointer"
          >
            Add manually instead
          </button>
        </div>
      )}

      {parsed && (
        <div className="space-y-4 animate-in slide-in-from-bottom-4 fade-in duration-300">
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-100">
              <input
                type="text"
                value={parsed.name}
                onChange={(e) => updateField('name', e.target.value)}
                className="text-base font-medium text-gray-900 bg-transparent w-full focus:outline-none"
                placeholder="Activity name"
              />
              {parsed.source && (
                <p className="text-xs text-gray-400 mt-0.5">
                  {parsed.source}
                </p>
              )}
            </div>

            <div className="divide-y divide-gray-100">
              <Field label="Category">
                <select
                  value={parsed.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className="text-sm text-gray-700 bg-transparent focus:outline-none cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.charAt(0).toUpperCase() + c.slice(1)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Neighborhood">
                <input
                  type="text"
                  value={parsed.neighborhood || ''}
                  onChange={(e) => updateField('neighborhood', e.target.value || null)}
                  className="text-sm text-gray-700 bg-transparent focus:outline-none w-full"
                  placeholder="e.g. Williamsburg"
                />
              </Field>

              <Field label="Address">
                <input
                  type="text"
                  value={parsed.address || ''}
                  onChange={(e) => updateField('address', e.target.value || null)}
                  className="text-sm text-gray-700 bg-transparent focus:outline-none w-full"
                  placeholder="Street address (optional)"
                />
              </Field>

              <Field label="Free?">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      updateField('is_free', !parsed.is_free);
                      if (!parsed.is_free) updateField('price_range', null);
                    }}
                    className={`w-10 h-5 rounded-full transition-colors ${
                      parsed.is_free ? 'bg-green-500' : 'bg-gray-300'
                    } relative cursor-pointer`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        parsed.is_free ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  {!parsed.is_free && (
                    <select
                      value={parsed.price_range || ''}
                      onChange={(e) => updateField('price_range', e.target.value || null)}
                      className="text-sm text-gray-700 bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="">Price range</option>
                      <option value="$">$</option>
                      <option value="$$">$$</option>
                      <option value="$$$">$$$</option>
                    </select>
                  )}
                </div>
              </Field>

              <Field label="Best for">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={parsed.group_size_min}
                    onChange={(e) => updateField('group_size_min', Number(e.target.value))}
                    className="w-14 text-sm text-gray-700 bg-transparent focus:outline-none border-b border-gray-200 text-center"
                    min={1}
                  />
                  <span className="text-gray-400">–</span>
                  <input
                    type="number"
                    value={parsed.group_size_max}
                    onChange={(e) => updateField('group_size_max', Number(e.target.value))}
                    className="w-14 text-sm text-gray-700 bg-transparent focus:outline-none border-b border-gray-200 text-center"
                    min={1}
                  />
                  <span className="text-xs text-gray-400">ppl</span>
                </div>
              </Field>

              <Field label="Best time">
                <input
                  type="text"
                  value={parsed.best_time || ''}
                  onChange={(e) => updateField('best_time', e.target.value || null)}
                  className="text-sm text-gray-700 bg-transparent focus:outline-none w-full"
                  placeholder="e.g. Saturday evening"
                />
              </Field>

              <Field label="Booking">
                <input
                  type="text"
                  value={parsed.booking_notes || ''}
                  onChange={(e) => updateField('booking_notes', e.target.value || null)}
                  className="text-sm text-gray-700 bg-transparent focus:outline-none w-full"
                  placeholder="How to book"
                />
              </Field>

              <Field label="Source">
                <input
                  type="text"
                  value={parsed.source || ''}
                  onChange={(e) => updateField('source', e.target.value || null)}
                  className="text-sm text-gray-700 bg-transparent focus:outline-none w-full"
                  placeholder="e.g. friend: Jake"
                />
              </Field>
            </div>

            <div className="p-4 border-t border-gray-100">
              <label className="block text-xs font-semibold uppercase text-gray-400 mb-1">
                Description
              </label>
              <textarea
                value={parsed.ai_description}
                onChange={(e) => updateField('ai_description', e.target.value)}
                className="w-full text-sm text-gray-700 bg-transparent focus:outline-none resize-none"
                rows={3}
              />
            </div>

            <div className="p-4 border-t border-gray-100">
              <label className="block text-xs font-semibold uppercase text-gray-400 mb-1">
                Your notes
              </label>
              <textarea
                value={parsed.my_notes || freeText}
                onChange={(e) => updateField('my_notes', e.target.value)}
                className="w-full text-sm text-gray-500 bg-transparent focus:outline-none resize-none"
                rows={2}
                placeholder="Your raw notes"
              />
            </div>

            <div className="p-4 border-t border-gray-100">
              <label className="block text-xs font-semibold uppercase text-gray-400 mb-1">
                Tags
              </label>
              <TagInput
                tags={parsed.tags}
                onChange={(tags) => updateField('tags', tags)}
              />
            </div>

            <div className="p-4 border-t border-gray-100">
              <Field label="Seasonal?">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => updateField('is_seasonal', !parsed.is_seasonal)}
                    className={`w-10 h-5 rounded-full transition-colors ${
                      parsed.is_seasonal ? 'bg-pink-500' : 'bg-gray-300'
                    } relative cursor-pointer`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        parsed.is_seasonal ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  {parsed.is_seasonal && (
                    <input
                      type="text"
                      value={parsed.season_notes || ''}
                      onChange={(e) => updateField('season_notes', e.target.value || null)}
                      className="text-sm text-gray-700 bg-transparent focus:outline-none flex-1"
                      placeholder="e.g. Cherry blossoms peak late April"
                    />
                  )}
                </div>
              </Field>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={!parsed.name || isSaving}
            className="w-full bg-purple-700 text-white text-sm py-3 rounded-xl hover:bg-purple-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? 'Saving...' : 'Save to my recs'}
          </button>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <span className="text-sm text-gray-400 shrink-0 w-24">{label}</span>
      <div className="flex-1 text-right">{children}</div>
    </div>
  );
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [input, setInput] = useState('');

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault();
      if (!tags.includes(input.trim())) {
        onChange([...tags, input.trim()]);
      }
      setInput('');
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {tags.map((tag) => (
        <span
          key={tag}
          className="bg-purple-50 text-purple-700 text-xs px-2 py-0.5 rounded-full flex items-center gap-1"
        >
          {tag}
          <button
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            className="text-purple-400 hover:text-purple-700 cursor-pointer"
          >
            ×
          </button>
        </span>
      ))}
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        className="text-sm text-gray-700 bg-transparent focus:outline-none min-w-[80px] flex-1"
        placeholder="Type + enter"
      />
    </div>
  );
}
