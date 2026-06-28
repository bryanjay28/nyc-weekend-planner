'use client';

import { RefreshCw } from 'lucide-react';

interface ResultsBarProps {
  count: number;
  summary?: string;
  onShuffle: () => void;
  isShuffling: boolean;
}

export default function ResultsBar({ count, summary, onShuffle, isShuffling }: ResultsBarProps) {
  if (count === 0) return null;

  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
      <p className="text-sm text-gray-500">
        <span className="font-medium text-gray-800">{count}</span>{' '}
        {count === 1 ? 'option' : 'options'}
        {summary && <span> · {summary}</span>}
      </p>
      <button
        onClick={onShuffle}
        disabled={isShuffling}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-purple-700 transition-colors cursor-pointer disabled:opacity-50"
      >
        <RefreshCw size={14} className={isShuffling ? 'animate-spin' : ''} />
        Shuffle
      </button>
    </div>
  );
}
