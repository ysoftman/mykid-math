import type React from 'react';
import { GameIcon } from './GameIcon';

interface ScratchPadToggleProps {
  isOpen: boolean;
  onToggle: () => void;
  ref?: React.Ref<HTMLButtonElement>;
}

// Stays in the same corner whether the pad is open or closed, so one thumb does both without moving.
// Sits above the pad, whose corner it covers, and below the modals (z-50).
export const ScratchPadToggle: React.FC<ScratchPadToggleProps> = ({ isOpen, onToggle, ref }) => {
  const label = isOpen ? '연습장 닫기' : '연습장 열기';
  return (
    <button
      ref={ref}
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-label={label}
      title={label}
      className={`fixed z-46 right-[calc(env(safe-area-inset-right)+0.75rem)] bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] flex h-12 w-12 tablet:h-14 tablet:w-14 items-center justify-center rounded-full border-2 shadow-lg transition-transform active:scale-95 ${
        isOpen ? 'border-rose-300 bg-rose-50' : 'border-white bg-indigo-600'
      }`}
    >
      <GameIcon name={isOpen ? 'uiCross' : 'uiPencil'} className="h-7 w-7 tablet:h-8 tablet:w-8" />
    </button>
  );
};
