import type React from 'react';
import type { ProblemVisual } from '../../types/math';
import { digitGroups, PLACES } from '../../utils/problemGenerators/bigNumbers';

type Props = Extract<ProblemVisual, { kind: 'place-value' }> & {
  // With onSelect every place is a button, and the selected one is filled in
  selected?: number;
  onSelect?: (place: number) => void;
};

// Colors of the groups of four digits from the ones up: 일, 만, 억, 조
const GROUPS = [
  { head: 'bg-slate-100 text-slate-700', chosen: 'bg-slate-700 text-white' },
  { head: 'bg-amber-100 text-amber-900', chosen: 'bg-amber-700 text-white' },
  { head: 'bg-sky-100 text-sky-900', chosen: 'bg-sky-700 text-white' },
  { head: 'bg-violet-100 text-violet-900', chosen: 'bg-violet-700 text-white' },
];

export const PlaceValueDiagram: React.FC<Props> = ({ digits, selected, onSelect }) => {
  const groups = digitGroups(digits);
  // Three groups or more do not fit side by side on a phone, so they are stacked there with
  // 천, 백, 십, 일 of every group in line
  const stacked = groups.length > 2;
  // On a tablet the cells share the width up to a largest size. 조 makes 16 of them, which go in two rows
  // of two groups unless the table is wide enough for one.
  const paired = groups.length > 3;
  const label = [...digits]
    .map(
      (digit, i) =>
        `${PLACES[digits.length - 1 - i]}의 자리 ${digit === '?' ? '구할 숫자' : digit}`,
    )
    .join(', ');

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2 sm:p-4 tablet:@container">
      <div
        role={onSelect ? 'group' : 'img'}
        aria-label={`자릿값 표. ${label}`}
        style={{ '--digits': digits.length } as React.CSSProperties}
        className={`mx-auto flex w-fit max-w-full gap-2 ${
          stacked ? 'flex-col items-end md:flex-row' : ''
        } ${
          paired
            ? 'tablet:grid tablet:grid-cols-[auto_auto] tablet:justify-items-end tablet:@min-[760px]:flex tablet:@min-[760px]:w-full'
            : 'tablet:w-full tablet:max-w-[calc(var(--digits)*3.5rem+1rem)] tablet:flex-row'
        }`}
      >
        {groups.map((group, g) => {
          const unit = groups.length - 1 - g;
          return (
            <div
              key={unit}
              style={{ '--cells': group.length } as React.CSSProperties}
              className={`flex min-w-0 ${
                paired
                  ? 'tablet:@min-[760px]:grow-(--cells) tablet:@min-[760px]:basis-0'
                  : 'tablet:grow-(--cells) tablet:basis-0'
              }`}
            >
              {[...group].map((digit, i) => {
                const place = unit * 4 + group.length - 1 - i;
                const chosen = place === selected;
                const cell = (
                  <>
                    <span
                      className={`block border-b border-slate-300 py-1 text-[11px] font-bold leading-tight tablet:text-xs ${
                        chosen ? GROUPS[unit].chosen : GROUPS[unit].head
                      }`}
                    >
                      {PLACES[place]}
                    </span>
                    <span
                      className={`block py-1.5 text-xl font-black leading-tight sm:text-2xl tablet:text-3xl ${
                        digit === '?' ? 'text-indigo-600' : 'text-slate-900'
                      }`}
                    >
                      {digit}
                    </span>
                  </>
                );
                const style = `block border border-slate-300 bg-white text-center ${
                  i > 0 ? 'border-l-0' : ''
                } min-w-0 ${stacked ? 'w-12 md:w-9 lg:w-10' : 'w-8 sm:w-12'} ${
                  paired
                    ? 'tablet:w-14 tablet:@min-[760px]:w-0 tablet:@min-[760px]:grow'
                    : 'tablet:w-0 tablet:grow'
                }`;
                return onSelect ? (
                  <button
                    key={place}
                    type="button"
                    aria-label={`${PLACES[place]}의 자리 숫자 ${digit}`}
                    aria-pressed={chosen}
                    onClick={() => onSelect(place)}
                    className={`cursor-pointer hover:bg-slate-50 ${style}`}
                  >
                    {cell}
                  </button>
                ) : (
                  <span key={place} className={style}>
                    {cell}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
