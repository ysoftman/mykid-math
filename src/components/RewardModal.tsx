import type React from 'react';
import { useEffect, useRef } from 'react';
import { sound } from '../utils/audio';
import confetti from '../utils/confetti';
import { GAME_ASSETS } from '../utils/gameAssets';
import { BADGE_DEFINITIONS, DAILY_MISSION_BONUS, type RewardResult } from '../utils/storage';
import { GameIcon } from './GameIcon';

// A fast second press on the button that brought the reward lands on this modal, so ignore presses this early
const IGNORE_PRESS_MS = 500;

interface RewardModalProps {
  reward: RewardResult | null;
  onClose: () => void;
}

export const RewardModal: React.FC<RewardModalProps> = ({ reward, onClose }) => {
  const show =
    !!reward && (reward.leveledUp || reward.missionCompleted || reward.newBadges.length > 0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shownAtRef = useRef(0);

  // Per reward, because a new one can replace the one on screen
  useEffect(() => {
    if (reward) shownAtRef.current = performance.now();
  }, [reward]);

  useEffect(() => {
    if (!show) return;
    confetti({ particleCount: 160, spread: 100, origin: { y: 0.6 }, zIndex: 60 });
    const t = setTimeout(
      () => confetti({ particleCount: 120, spread: 140, origin: { y: 0.4 }, zIndex: 60 }),
      300,
    );
    // After the sound that came with the reward, of which the end of a game (0.68s) is the longest
    const soundTimer = setTimeout(() => sound.playReward(), 700);
    return () => {
      clearTimeout(t);
      clearTimeout(soundTimer);
    };
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const opener = document.activeElement;
    buttonRef.current?.focus();

    // The Enter that submitted the answer may still be down, and its keypress or repeats would click
    // the button that just got the focus. Block keys until a new press starts.
    let pressed = false;
    const handleKey = (e: KeyboardEvent) => {
      if (e.type === 'keydown' && !e.repeat) pressed = true;
      if (!pressed) {
        e.preventDefault();
      } else if (e.type === 'keydown' && e.key === 'Escape') {
        e.stopPropagation(); // Closes only this modal, not what is open behind it
        buttonRef.current?.click();
      } else if (e.type === 'keydown' && e.key === 'Tab') {
        e.preventDefault(); // The button is the only control in here
        buttonRef.current?.focus();
      }
    };
    // Capture phase: the keydown that opened the modal has already passed it
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('keypress', handleKey, true);

    return () => {
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('keypress', handleKey, true);
      if (opener instanceof HTMLElement && opener !== document.body) opener.focus();
      if (document.activeElement !== document.body) return;
      // The answer box is gone after a boss win or a finished game, so go on from the top of the screen
      const main = document.querySelector('main');
      if (!main) return;
      main.tabIndex = -1;
      main.style.outline = 'none';
      main.focus({ preventScroll: true });
    };
  }, [show]);

  if (!reward || !show) return null;

  const badges = BADGE_DEFINITIONS.filter((b) => reward.newBadges.includes(b.id));
  const image = reward.leveledUp
    ? GAME_ASSETS.gift
    : reward.missionCompleted
      ? GAME_ASSETS.coinChest
      : GAME_ASSETS.gemChest;
  const close = (e: React.MouseEvent) => {
    // detail is 0 for Enter and Esc, which always close
    if (e.detail !== 0 && e.timeStamp - shownAtRef.current < IGNORE_PRESS_MS) return;
    sound.playPop();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="축하해요"
        className="max-h-full w-full max-w-sm space-y-5 overflow-y-auto rounded-2xl border-4 border-amber-300 bg-white p-6 text-center shadow-2xl animate-in fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={image}
          alt=""
          className="mx-auto h-36 w-36 tablet:lg:h-28 tablet:lg:w-28 object-contain drop-shadow-md"
          draggable={false}
        />

        {reward.leveledUp && (
          <div>
            <div className="text-3xl font-extrabold text-indigo-700">레벨 업!</div>
            <div className="mt-1 text-sm font-bold text-slate-600">
              이제 Lv. {reward.updatedStats.level} 수학 탐험가예요!
            </div>
          </div>
        )}

        {reward.missionCompleted && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-lg font-extrabold text-emerald-800">
            오늘의 미션 완료! +{DAILY_MISSION_BONUS}
            <GameIcon name="uiStar" />
          </div>
        )}

        {badges.length > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-bold text-amber-700">새 뱃지를 얻었어요!</div>
            {badges.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-left"
              >
                <GameIcon name={b.image} className="h-12 w-12" />
                <div>
                  <div className="font-extrabold text-slate-800">{b.name}</div>
                  <div className="text-xs text-slate-600">{b.desc}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          ref={buttonRef}
          type="button"
          onClick={close}
          className="w-full rounded-xl bg-indigo-600 py-3 text-base font-bold text-white shadow-sm transition-all hover:bg-indigo-700 active:scale-95"
        >
          좋아요! <GameIcon name="uiCheer" />
        </button>
      </div>
    </div>
  );
};
