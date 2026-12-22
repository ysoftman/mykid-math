import type React from 'react';
import type { ProblemVisual } from '../../types/math';
import { type Cell, ORDINALS } from '../../utils/problemGenerators/relations';

type Props = Extract<ProblemVisual, { kind: 'shape-pattern' }> & {
  // Another color for the squares that the stage before does not have
  showNew?: boolean;
  // The most stages to leave room for, so the squares keep their size while stages are added
  fit?: Cell[][];
};

const UNIT = 20;
const LINE = 1.5;

const across = (cells: Cell[]) => {
  const cols = cells.map(([, col]) => col);
  return cells.length > 0 ? Math.max(...cols) - Math.min(...cols) + 1 : 0;
};

export const ShapePatternDiagram: React.FC<Props> = ({ stages, showNew, fit = stages }) => {
  const label = stages
    .map((cells, i) => `${ORDINALS[i]} ${cells.length ? `${cells.length}개` : '물음표'}`)
    .join(', ');
  return (
    // Every square has one size on the screen, so a wide pattern wraps instead of shrinking.
    // On a tablet the squares are as large as one row of all the stages allows, from 20px to 26px.
    <div
      role="img"
      aria-label={`사각형으로 만든 모양의 배열: ${label}`}
      style={
        {
          '--cols': fit.reduce((n, cells) => n + across(cells), 0),
          // Gaps between the stages, and the box with "?"
          '--rest': `${fit.length * 1.15 + (fit.some((cells) => cells.length === 0) ? 2.75 : 0)}rem`,
        } as React.CSSProperties
      }
      className="@container mx-auto flex w-full max-w-xl flex-wrap items-end justify-center gap-x-3 gap-y-3 rounded-xl border border-slate-200 bg-white p-3 [--cell:13px] sm:gap-x-5 sm:[--cell:20px] tablet:max-w-none tablet:gap-x-4 tablet:[--cell:clamp(20px,(100cqw_-_var(--rest))/var(--cols),26px)]"
    >
      {stages.map((cells, i) => {
        const rows = cells.map(([row]) => row);
        const cols = cells.map(([, col]) => col);
        const [top, left] = [Math.min(...rows), Math.min(...cols)];
        const width = (Math.max(...cols) - left + 1) * UNIT + LINE;
        const height = (Math.max(...rows) - top + 1) * UNIT + LINE;
        const before = new Set((i > 0 ? stages[i - 1] : cells).map(String));
        return (
          <div key={ORDINALS[i]} className="flex flex-col items-center gap-1.5">
            {cells.length > 0 ? (
              <svg
                aria-hidden
                viewBox={`${-LINE / 2} ${-LINE / 2} ${width} ${height}`}
                style={{ width: `calc(var(--cell) * ${width / UNIT})` }}
                className="block max-w-full overflow-visible"
              >
                {cells.map((cell) => (
                  <rect
                    key={String(cell)}
                    x={(cell[1] - left) * UNIT}
                    y={(cell[0] - top) * UNIT}
                    width={UNIT}
                    height={UNIT}
                    fill={showNew && !before.has(String(cell)) ? '#fbbf24' : '#c4b5fd'}
                    stroke="#475569"
                    strokeWidth={LINE}
                  />
                ))}
              </svg>
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-dashed border-violet-400 text-xl font-black text-violet-700">
                ?
              </span>
            )}
            <span className="whitespace-nowrap text-xs font-bold text-slate-700">
              {ORDINALS[i]}
            </span>
          </div>
        );
      })}
    </div>
  );
};
