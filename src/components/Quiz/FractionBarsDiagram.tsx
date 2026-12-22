import type React from 'react';
import type { ProblemVisual } from '../../types/math';

type Visual = Extract<ProblemVisual, { kind: 'fraction-bars' }>;
type Bar = Visual['bars'][number] & {
  // Lab only: text above the bar, and a 1 that is not cut into cells yet
  caption?: string;
  uncut?: boolean;
};
type Props = Omit<Visual, 'bars'> & {
  bars: Bar[];
  // Lab only: replaces the description made from the cells
  label?: string;
};

const LEFT = 10;
const WIDTH = 300;
const BAR = 28;
const GAP = 8;
const CAPTION = 20;
// A bigger picture on a tablet would also blow up its words, so they are set a little smaller there
const WORDS = 'tablet:text-[12px]';

const FILLED = '#93c5fd';
const MORE = '#fcd34d';
const CROSSED = '#dbeafe';

const sum = (bars: Bar[], key: 'filled' | 'more' | 'crossed') =>
  bars.reduce((total, bar) => total + (bar[key] ?? 0), 0);

function describe(den: number, bars: Bar[]) {
  const [filled, more, crossed] = [sum(bars, 'filled'), sum(bars, 'more'), sum(bars, 'crossed')];
  const colored = more > 0 ? `파란색 ${filled}칸과 노란색 ${more}칸` : `파란색 ${filled}칸`;
  const cells =
    crossed > 0 ? `${colored} 가운데 ${crossed}칸에 ×표를 했어요.` : `${colored}이 있어요.`;
  return `크기가 1인 띠 ${bars.length}개를 각각 똑같이 ${den}칸으로 나누었어요. ${cells}`;
}

export const FractionBarsDiagram: React.FC<Props> = ({ den, bars, label }) => {
  let bottom = 4 - GAP;
  const rows = bars.map((bar) => {
    const top = bottom + GAP + (bar.caption ? CAPTION : 0);
    bottom = top + BAR;
    return { ...bar, top };
  });
  const ruler = bottom + 14;

  return (
    <div className="mx-auto w-full max-w-md tablet:max-w-lg rounded-xl border border-slate-200 bg-white p-2">
      <svg
        viewBox={`0 0 320 ${ruler + 10}`}
        role="img"
        aria-label={label ?? describe(den, bars)}
        className="w-full"
      >
        {rows.map(({ filled, more = 0, crossed = 0, caption, uncut, top }, row) => {
          const cell = uncut ? WIDTH : WIDTH / den;
          const arm = Math.min(cell, BAR) * 0.27;
          const middle = top + BAR / 2;
          return (
            <g key={row}>
              {caption && (
                <text
                  x={LEFT}
                  y={top - 6}
                  fontSize="14"
                  fontWeight="700"
                  fill="#3730a3"
                  className={WORDS}
                >
                  {caption}
                </text>
              )}
              {Array.from({ length: uncut ? 1 : den }, (_, i) => {
                const removed = i < filled && i >= filled - crossed;
                const center = LEFT + (i + 0.5) * cell;
                return (
                  <g key={i}>
                    {/* Every cell has the same line, so filled and empty cells look the same size */}
                    <rect
                      x={LEFT + i * cell}
                      y={top}
                      width={cell}
                      height={BAR}
                      fill={
                        removed
                          ? CROSSED
                          : i < filled
                            ? FILLED
                            : i < filled + more
                              ? MORE
                              : '#ffffff'
                      }
                      stroke="#475569"
                      strokeWidth="1"
                    />
                    {removed && (
                      <path
                        d={`M ${center - arm} ${middle - arm} l ${arm * 2} ${arm * 2} m 0 ${-arm * 2} l ${-arm * 2} ${arm * 2}`}
                        stroke="#be123c"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    )}
                    {uncut && !removed && (
                      <text
                        x={center}
                        y={middle}
                        dy="0.333em"
                        fontSize="15"
                        fontWeight="800"
                        textAnchor="middle"
                        fill="#1e3a8a"
                        className={WORDS}
                      >
                        1
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        {/* However many bars there are, one of them is 1 */}
        <path
          d={`M ${LEFT} ${ruler - 5} v 10 M ${LEFT + WIDTH} ${ruler - 5} v 10 M ${LEFT} ${ruler} h ${WIDTH / 2 - 12} M ${LEFT + WIDTH} ${ruler} h ${-(WIDTH / 2 - 12)}`}
          stroke="#b45309"
          strokeWidth="1.5"
          fill="none"
        />
        <text
          x={LEFT + WIDTH / 2}
          y={ruler}
          dy="0.357em"
          fontSize="14"
          fontWeight="700"
          textAnchor="middle"
          fill="#92400e"
          className={WORDS}
        >
          1
        </text>
      </svg>
    </div>
  );
};
