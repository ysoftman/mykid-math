import type React from 'react';
import { useId, useRef, useState } from 'react';
import type { TopicId } from '../types/math';
import { sound } from '../utils/audio';
import { TOPICS, topicGroupOf } from '../utils/problemGenerators';
import { GameIcon } from './GameIcon';
import { GradeButtons } from './GradeButtons';

type View = 'lab' | 'quiz';

interface TopicBarProps {
  view: View;
  topicId: TopicId;
  onSelect: (id: TopicId) => void;
  onSwitchView: () => void;
}

// The unit on show in one line. The 32 units stay folded away, so the lab or the problem below starts high enough
// to be seen whole on a tablet held sideways.
export const TopicBar: React.FC<TopicBarProps> = ({ view, topicId, onSelect, onSwitchView }) => {
  // The view it was opened on, so the list is folded again in the other one
  const [openIn, setOpenIn] = useState<View | null>(null);
  // Looking at another grade leaves the chosen unit alone
  const [group, setGroup] = useState(() => topicGroupOf(topicId));
  const toggleRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const topic = TOPICS.find((t) => t.id === topicId) ?? TOPICS[0];
  const isOpen = openIn === view;

  const close = () => {
    setOpenIn(null);
    // What had the focus goes away with the list
    toggleRef.current?.focus({ preventScroll: true });
  };

  return (
    <div
      className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && isOpen) close();
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src={topic.image}
            alt=""
            className="h-12 w-12 shrink-0 object-contain"
            draggable={false}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-indigo-700">{topic.grade}</div>
            <h2 className="text-base font-black text-slate-800 sm:text-lg">{topic.title}</h2>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <button
            ref={toggleRef}
            type="button"
            onClick={() => {
              sound.playPop();
              setGroup(topicGroupOf(topicId));
              setOpenIn(isOpen ? null : view);
            }}
            aria-expanded={isOpen}
            aria-controls={listId}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-200"
          >
            단원 바꾸기
            <span aria-hidden="true" className="text-xs">
              {isOpen ? '▲' : '▼'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setOpenIn(null);
              onSwitchView();
            }}
            className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
              view === 'lab'
                ? 'bg-indigo-600 text-white shadow hover:bg-indigo-700'
                : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            {view === 'lab' ? '퀴즈 풀기' : '실험실 보기'}
            <GameIcon name={view === 'lab' ? 'tabQuiz' : 'tabLab'} />
          </button>
        </div>
      </div>

      <div id={listId} hidden={!isOpen} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        <GradeButtons group={group} onChange={setGroup} />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {group.topics.map((t) => {
            const isSelected = t.id === topicId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  sound.playPop();
                  onSelect(t.id);
                  close();
                  // On a phone the list is taller than the screen, so go back up to what was chosen
                  window.scrollTo({ top: 0 });
                }}
                aria-pressed={isSelected}
                className={`flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-center text-xs font-bold leading-snug transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-sm scale-102 tablet:scale-100'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <img src={t.image} alt="" className="h-10 w-10 object-contain" draggable={false} />
                <span>{t.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
