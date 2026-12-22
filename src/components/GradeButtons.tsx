import type React from 'react';
import { sound } from '../utils/audio';
import { TOPIC_GROUPS } from '../utils/problemGenerators';

export type TopicGroup = (typeof TOPIC_GROUPS)[number];

interface GradeButtonsProps {
  group: TopicGroup;
  // Only called for the other grade, so pressing the current one never changes the unit
  onChange: (group: TopicGroup) => void;
}

export const GradeButtons: React.FC<GradeButtonsProps> = ({ group, onChange }) => (
  <div role="group" aria-label="학년 선택" className="flex gap-2">
    {TOPIC_GROUPS.map((g) => (
      <button
        key={g.title}
        type="button"
        onClick={() => {
          sound.playPop();
          if (g !== group) onChange(g);
        }}
        aria-pressed={group === g}
        className={`min-w-14 px-3 py-2 rounded-xl border text-sm font-bold transition-all ${
          group === g
            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
        }`}
      >
        {g.title}
      </button>
    ))}
  </div>
);
