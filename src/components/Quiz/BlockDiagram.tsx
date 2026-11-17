import type { ProblemVisual } from '../../types/math';
import { frontView, type Heights, sideView } from '../../utils/problemGenerators/blocks';

const UNIT = 26;
const SLANT = UNIT / 2;
const PAD = 3;
const STROKE = '#b45309';
const FACE = { top: '#fef3c7', front: '#fcd34d', side: '#f59e0b' };

// Columns of squares standing on the ground, as a grid with the top row first
const silhouette = (view: number[]) =>
  Array.from({ length: Math.max(1, ...view) }, (_, i) =>
    view.map((v) => v >= Math.max(1, ...view) - i),
  );

// Squares on a grid: true is a filled square, a string is written inside it, false is left empty
function Squares({ cells, outline }: { cells: (boolean | string)[][]; outline?: boolean[][] }) {
  const width = cells[0].length * UNIT + PAD * 2;
  const height = cells.length * UNIT + PAD * 2;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} className="h-auto max-w-full" aria-hidden>
      {cells.flatMap((row, r) =>
        row.map((cell, c) => {
          const x = PAD + c * UNIT;
          const y = PAD + r * UNIT;
          if (cell === false) {
            return outline?.[r][c] ? (
              <rect
                key={`${r}-${c}`}
                x={x}
                y={y}
                width={UNIT}
                height={UNIT}
                fill="none"
                stroke="#cbd5e1"
                strokeDasharray="3 3"
              />
            ) : null;
          }
          return (
            <g key={`${r}-${c}`}>
              <rect
                x={x}
                y={y}
                width={UNIT}
                height={UNIT}
                fill={FACE.top}
                stroke={STROKE}
                strokeWidth="1.5"
              />
              {typeof cell === 'string' && (
                <text
                  x={x + UNIT / 2}
                  y={y + UNIT / 2 + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="800"
                  fill="#334155"
                >
                  {cell}
                </text>
              )}
            </g>
          );
        }),
      )}
    </svg>
  );
}

// Oblique sketch seen from the front, a little from the right and above: front, top and right faces show
function Sketch({ heights }: { heights: Heights }) {
  const rows = heights.length;
  const cols = heights[0].length;
  const tall = Math.max(1, ...heights.flat());
  const width = cols * UNIT + rows * SLANT + PAD * 2;
  const height = tall * UNIT + rows * SLANT + PAD * 2;
  const cubes = [];
  // Back to front, left to right, bottom to top, so nearer cubes are painted over farther ones
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (let z = 0; z < heights[r][c]; z++) {
        const depth = (rows - 1 - r) * SLANT;
        const x = PAD + c * UNIT + depth;
        const y = height - PAD - z * UNIT - depth;
        const points = (list: number[][]) =>
          list.map(([dx, dy]) => `${x + dx},${y - dy}`).join(' ');
        cubes.push(
          <g key={`${r}-${c}-${z}`} stroke={STROKE} strokeWidth="1.5" strokeLinejoin="round">
            <polygon
              fill={FACE.front}
              points={points([
                [0, 0],
                [UNIT, 0],
                [UNIT, UNIT],
                [0, UNIT],
              ])}
            />
            <polygon
              fill={FACE.top}
              points={points([
                [0, UNIT],
                [UNIT, UNIT],
                [UNIT + SLANT, UNIT + SLANT],
                [SLANT, UNIT + SLANT],
              ])}
            />
            <polygon
              fill={FACE.side}
              points={points([
                [UNIT, 0],
                [UNIT + SLANT, SLANT],
                [UNIT + SLANT, UNIT + SLANT],
                [UNIT, UNIT],
              ])}
            />
          </g>,
        );
      }
    }
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} className="h-auto max-w-full" aria-hidden>
      {cubes}
    </svg>
  );
}

export function BlockDiagram({
  heights,
  views,
  numbers,
}: Extract<ProblemVisual, { kind: 'block-stack' }>) {
  const footprint = heights.map((row) => row.map((v) => v > 0));
  const figures = views.flatMap((view) => {
    if (view === 'iso') return [{ label: '쌓은 모양', art: <Sketch heights={heights} /> }];
    if (view === 'top') {
      const cells = heights.map((row) => row.map((v) => (numbers && v > 0 ? String(v) : v > 0)));
      return [{ label: '위', art: <Squares cells={cells} /> }];
    }
    if (view === 'front') {
      return [{ label: '앞', art: <Squares cells={silhouette(frontView(heights))} /> }];
    }
    if (view === 'side') {
      return [{ label: '옆', art: <Squares cells={silhouette(sideView(heights))} /> }];
    }
    return Array.from({ length: Math.max(1, ...heights.flat()) }, (_, i) => ({
      label: `${i + 1}층`,
      art: <Squares cells={heights.map((row) => row.map((v) => v > i))} outline={footprint} />,
    }));
  });

  return (
    <div
      role="img"
      aria-label="쌓기나무로 쌓은 모양 그림"
      className="mx-auto flex w-full max-w-xl flex-wrap items-end justify-center gap-x-5 gap-y-3 rounded-xl border border-slate-200 bg-white p-3"
    >
      {figures.map(({ label, art }) => (
        <figure key={label} className="flex min-w-0 flex-col items-center gap-1">
          {art}
          <figcaption className="text-xs font-bold text-slate-700">{label}</figcaption>
        </figure>
      ))}
    </div>
  );
}
