'use client';

interface RefineChipsProps {
  chips: string[];
  activeChips: string[];
  onChipClick: (chip: string) => void;
}

export default function RefineChips({ chips, activeChips, onChipClick }: RefineChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 px-4 py-3">
      {chips.map((chip) => {
        const isActive = activeChips.includes(chip);
        return (
          <button
            key={chip}
            onClick={() => onChipClick(chip)}
            className={`rounded-full px-3 py-1.5 text-sm transition-colors cursor-pointer ${
              isActive
                ? 'bg-purple-50 text-purple-800 border border-purple-200'
                : 'border border-gray-200 text-gray-500 hover:border-gray-300'
            }`}
          >
            {chip}
          </button>
        );
      })}
    </div>
  );
}
