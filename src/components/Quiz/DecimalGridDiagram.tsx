import type React from 'react';
import type { ProblemVisual } from '../../types/math';

type Visual = Extract<ProblemVisual, { kind: 'decimal-grid' }>;
type Grid = Visual['grids'][number];

// Tailwind only finds whole class names, so they are written out
const CELLS = {
  empty: 'bg-white',
  filled: 'bg-sky-300',
  more: 'bg-amber-300',
  crossed: 'bg-red-100',
};
type Cell = keyof typeof CELLS;

// Squares are a whole number of pixels with lines of exactly 1 pixel, so they never differ in size.
// The widths are those of one sheet, or of two sheets next to each other; below that two sheets stack.
export const cellSize = (sheets: number) =>
  sheets > 1
    ? '[--cell:12px] @min-[191px]:[--cell:18px] @min-[274px]:[--cell:12px] @min-[394px]:[--cell:18px] @min-[534px]:[--cell:25px]'
    : '[--cell:12px] @min-[191px]:[--cell:18px] @min-[261px]:[--cell:25px]';
// A tablet held sideways is only 820 high, so its sheet leaves room for the question above it
const tabletCell = (sheets: number) =>
  sheets > 1
    ? 'tablet:@min-[594px]:[--cell:28px]'
    : 'tablet:max-lg:@min-[361px]:[--cell:35px] tablet:lg:@min-[311px]:[--cell:30px]';

// Squares fill row by row; the ones taken away are the last of the filled squares
const cellAt = ({ filled, more = 0, crossed = 0 }: Grid, i: number): Cell => {
  if (i < filled - crossed) return 'filled';
  if (i < filled) return 'crossed';
  return i < filled + more ? 'more' : 'empty';
};

// Named like the key under the squares; `taking` is whether any sheet has squares taken away
const describe = ({ filled, more = 0, crossed = 0 }: Grid, taking: boolean) => {
  if (filled + more === 0) return '색칠한 칸이 없는 모눈';
  if (taking) {
    const parts = [
      filled > crossed && `남은 칸이 ${filled - crossed}칸`,
      crossed > 0 && `×표로 뺀 칸이 ${crossed}칸`,
    ];
    return `100칸 중 ${parts.filter(Boolean).join(', ')}인 모눈`;
  }
  const parts = [
    filled > 0 && `${filled}칸을 색칠${more > 0 ? '하고' : '한'}`,
    more > 0 && `${more}칸을 더 색칠한`,
  ];
  return `100칸 중 ${parts.filter(Boolean).join(' ')} 모눈`;
};

// Rows of 10 squares, or a single square, --cell wide each
export const Squares: React.FC<{ cells: Cell[]; label?: string }> = ({ cells, label }) => (
  <div
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    className={`grid w-fit shrink-0 gap-px bg-slate-600 p-px ${cells.length > 1 ? 'grid-cols-10' : ''}`}
  >
    {cells.map((cell, i) => (
      <div key={i} className={`size-(--cell) ${CELLS[cell]}`}>
        {cell === 'crossed' && (
          <svg viewBox="0 0 12 12" aria-hidden className="block size-full">
            <path d="M3 3l6 6m0 -6l-6 6" stroke="#b91c1c" strokeWidth="1.5" />
          </svg>
        )}
      </div>
    ))}
  </div>
);

// tablet replaces the squares' size on tablets
export const DecimalGridDiagram: React.FC<Visual & { tablet?: string }> = ({
  grids,
  tablet = tabletCell(grids.length),
}) => {
  const added = grids.some((g) => g.more);
  const crossed = grids.some((g) => g.crossed);
  const keys: [Cell, string][] = [
    ['filled', crossed ? '남은 칸' : '처음 색칠한 칸'],
    crossed ? ['crossed', '뺀 칸'] : ['more', '더 색칠한 칸'],
  ];

  return (
    <div className="@container">
      <div className={`flex flex-wrap justify-center gap-3 ${cellSize(grids.length)} ${tablet}`}>
        {grids.map((grid, g) => (
          <Squares
            key={g}
            cells={Array.from({ length: 100 }, (_, i) => cellAt(grid, i))}
            label={describe(grid, crossed)}
          />
        ))}
      </div>
      {(added || crossed) && (
        <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-bold text-slate-700 [--cell:12px]">
          {keys.map(([cell, text]) => (
            <li key={cell} className="flex items-center gap-1.5">
              <Squares cells={[cell]} />
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
