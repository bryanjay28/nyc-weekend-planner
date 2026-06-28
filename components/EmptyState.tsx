'use client';

import { MapPin } from 'lucide-react';

const SUGGESTED_PROMPTS = [
  'chill sunday afternoon, 3 friends',
  'something active this weekend',
  'good dinner spot for a group of 5',
];

interface EmptyStateProps {
  onPromptClick: (prompt: string) => void;
}

export default function EmptyState({ onPromptClick }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="w-14 h-14 rounded-full bg-purple-50 flex items-center justify-center mb-4">
        <MapPin size={24} className="text-purple-500" />
      </div>
      <h2 className="text-lg font-medium text-gray-800 mb-1">What are you up to this weekend?</h2>
      <p className="text-sm text-gray-400 mb-6">Describe what you&apos;re looking for and I&apos;ll find the best options.</p>
      <div className="flex flex-col gap-2 w-full max-w-sm">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => onPromptClick(prompt)}
            className="text-left px-4 py-3 rounded-xl border border-gray-200 text-sm text-gray-600 hover:border-purple-300 hover:bg-purple-50 transition-colors cursor-pointer"
          >
            &ldquo;{prompt}&rdquo;
          </button>
        ))}
      </div>
    </div>
  );
}
