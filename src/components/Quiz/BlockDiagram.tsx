import type { CSSProperties } from 'react';
import type { ProblemVisual } from '../../types/math';
import {
  blockTotal,
  frontView,
  type Heights,
  sideView,
} from '../../utils/problemGenerators/blocks';

const UNIT = 26;
const SLANT = UNIT / 2;
const PAD = 3;
// Dark enough to stand out from the side face too
const STROKE = '#7c2d12';
const FACE = { top: '#fef3c7', front: '#fcd34d', side: '#f59e0b' };
// Four dashes per side, centered on the corners, so the dashes of neighbors fall on each other
const DASHED = {
  fill: 'none',
  stroke: '#64748b',
  strokeWidth: 1.5,
  strokeDasharray: UNIT / 8,
  strokeDashoffset: UNIT / 16,
};
// Room for the 앞 mark under a top view
const MARK = 20;

// Every picture keeps one size of cube, half as large again on a tablet
const sized = (width: number) => ({
  width,
  style: { '--w': `${width}px` } as CSSProperties,
  className: 'h-auto max-w-full tablet:w-[calc(var(--w)*1.5)]',
});

// Columns of squares standing on the ground, as a grid with the top row first
const silhouette = (view: number[]) =>
  Array.from({ length: Math.max(1, ...view) }, (_, i) =>
    view.map((v) => v >= Math.max(1, ...view) - i),
  );

// Squares on a grid: true is a filled square, a string is written inside it, false is left empty.
// outline tells which empty squares get a dashed line, and front marks the last row as the front.
function Squares({
  cells,
  outline,
  front,
}: {
  cells: (boolean | string)[][];
  outline: boolean[][];
  front?: boolean;
}) {
  const width = cells[0].length * UNIT + PAD * 2;
  const bottom = cells.length * UNIT + PAD * 2;
  const height = bottom + (front ? MARK : 0);
  const squares = cells.flatMap((row, r) =>
    row.map((cell, c) => ({
      cell,
      dashed: cell === false && outline[r][c],
      box: { x: PAD + c * UNIT, y: PAD + r * UNIT, width: UNIT, height: UNIT },
    })),
  );
  return (
    <svg viewBox={`0 0 ${width} ${height}`} {...sized(width)} aria-hidden>
      {/* Empty squares first, so they never cover the border of a filled one */}
      {squares.map(({ dashed, box }, i) => dashed && <rect key={i} {...box} {...DASHED} />)}
      {squares.map(
        ({ cell, box }, i) =>
          cell !== false && (
            <g key={i}>
              <rect {...box} fill={FACE.top} stroke={STROKE} strokeWidth="1.5" />
              {typeof cell === 'string' && (
                <text
                  x={box.x + UNIT / 2}
                  y={box.y + UNIT / 2 + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="800"
                  fill="#334155"
                >
                  {cell}
                </text>
              )}
            </g>
          ),
      )}
      {front && (
        <text
          x={width / 2}
          y={bottom + 13}
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="#334155"
        >
          ↑ 앞
        </text>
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
  // The bare floor, each line once
  const floor = [
    ...Array.from(
      { length: rows + 1 },
      (_, i) => `M${PAD + i * SLANT} ${height - PAD - i * SLANT}h${cols * UNIT}`,
    ),
    ...Array.from(
      { length: cols + 1 },
      (_, i) => `M${PAD + i * UNIT} ${height - PAD}l${rows * SLANT} ${-rows * SLANT}`,
    ),
  ].join('');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} {...sized(width)} aria-hidden>
      {cubes.length > 0 ? cubes : <path d={floor} {...DASHED} />}
    </svg>
  );
}

export function BlockDiagram({
  heights,
  views,
  numbers,
}: Extract<ProblemVisual, { kind: 'block-stack' }>) {
  // With no cube at all, dashed squares keep the empty floor visible
  const empty = blockTotal(heights) === 0;
  const footprint = heights.map((row) => row.map((v) => empty || v > 0));
  const seen = (cells: (boolean | string)[][], front?: boolean) => (
    <Squares cells={cells} outline={cells.map((row) => row.map(() => empty))} front={front} />
  );
  const figures = views.flatMap((view) => {
    if (view === 'iso') return [{ label: '쌓은 모양', art: <Sketch heights={heights} /> }];
    if (view === 'top') {
      const cells = heights.map((row) => row.map((v) => (numbers && v > 0 ? String(v) : v > 0)));
      return [{ label: '위에서 본 모양', art: seen(cells, true) }];
    }
    if (view === 'front') {
      return [{ label: '앞에서 본 모양', art: seen(silhouette(frontView(heights))) }];
    }
    if (view === 'side') {
      return [{ label: '오른쪽 옆에서 본 모양', art: seen(silhouette(sideView(heights))) }];
    }
    return Array.from({ length: Math.max(1, ...heights.flat()) }, (_, i) => ({
      label: `${i + 1}층`,
      art: <Squares cells={heights.map((row) => row.map((v) => v > i))} outline={footprint} />,
    }));
  });

  return (
    <div
      role="img"
      aria-label={`쌓기나무 그림: ${figures.map(({ label }) => label).join(', ')}`}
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
