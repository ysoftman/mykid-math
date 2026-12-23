import type React from 'react';
import type { ProblemVisual } from '../../types/math';

type Point = [number, number];
type Panel = Extract<ProblemVisual, { kind: 'grid-move' }>['panels'][number];

// Side of a square in SVG units, and the space around the grid for half of its outer lines
export const SQUARE = 24;
const EDGE = 1;
// The figure before the move, and after it. The grid lines keep a contrast of 3:1 on both.
export const BEFORE = '#fcd34d';
export const AFTER = '#e98af9';

export const cornersOf = (figure: Point[]) =>
  figure.map(([x, y]) => `${x * SQUARE},${y * SQUARE}`).join(' ');
// Width of a grid in squares, its edges included
const widthOf = (squares: number) => squares + (EDGE * 2) / SQUARE;

// A grid whose lines run over whatever is put on it, so every square looks the same size.
// A point on the border sticks out a little, so the drawing is only cut off 6px outside its box.
export const MoveGrid: React.FC<{
  size: Point;
  label: string;
  // Drawn over the lines, such as points and names
  over?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ size: [w, h], label, over, children }) => (
  <svg
    viewBox={`${-EDGE} ${-EDGE} ${w * SQUARE + EDGE * 2} ${h * SQUARE + EDGE * 2}`}
    role="img"
    aria-label={label}
    className="block w-full overflow-visible [clip-path:inset(-6px)]"
  >
    <rect width={w * SQUARE} height={h * SQUARE} fill="#ffffff" />
    {children}
    <path
      d={[
        ...Array.from({ length: w + 1 }, (_, x) => `M${x * SQUARE} 0V${h * SQUARE}`),
        ...Array.from({ length: h + 1 }, (_, y) => `M0 ${y * SQUARE}H${w * SQUARE}`),
      ].join('')}
      stroke="#475569"
      strokeWidth="1"
      strokeLinecap="square"
    />
    {over}
  </svg>
);

const NAME = {
  fill: '#2a2824',
  fontSize: 15,
  fontWeight: 800,
  textAnchor: 'middle',
  dominantBaseline: 'central',
} as const;

// Whether a point is inside a figure, by the sides crossed on the way to the right
const isInside = (figure: Point[], x: number, y: number) =>
  figure.reduce((inside, [x1, y1], i) => {
    const [x2, y2] = figure[(i + 1) % figure.length];
    const crosses = y1 > y !== y2 > y && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
    return crosses ? !inside : inside;
  }, false);

// The first square that lies in the figure as a whole, so the name does not touch a slanted side
function nameSquare(figure: Point[], [w, h]: Point): Point {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const corners = [0.05, 0.95].flatMap((a) => [0.05, 0.95].map((b) => [x + a, y + b]));
      if (corners.every(([cx, cy]) => isInside(figure, cx, cy))) return [x + 0.5, y + 0.5];
    }
  }
  return figure[0];
}

// A name goes in a square next to its point, clear of the lines and of the other names. A square with another point
// on its corner comes last, since the name would be as close to that point as to its own.
function dotNames(dots: NonNullable<Panel['dots']>, [w, h]: Point): Point[] {
  const taken = new Set<string>();
  return dots.map(({ at: [x, y] }) => {
    const squares: Point[] = [
      [x, y - 1],
      [x - 1, y - 1],
      [x, y],
      [x - 1, y],
    ];
    const free = squares.filter(([c, r]) => c >= 0 && r >= 0 && c < w && r < h);
    const untaken = free.filter((square) => !taken.has(`${square}`));
    const touchesOther = ([c, r]: Point) =>
      dots.some(
        ({ at: [a, b] }) =>
          (a !== x || b !== y) && (a === c || a === c + 1) && (b === r || b === r + 1),
      );
    const [col, row] = untaken.find((square) => !touchesOther(square)) ?? untaken[0] ?? free[0];
    taken.add(`${[col, row]}`);
    return [col + 0.5, row + 0.5];
  });
}

export const Dots: React.FC<{
  dots: NonNullable<Panel['dots']>;
  size: Point;
  // Moves smoothly when a point gets a new place
  glide?: boolean;
}> = ({ dots, size, glide }) => {
  const names = dotNames(dots, size);
  return dots.map(({ at: [x, y], name }, i) => (
    <g
      key={name}
      style={{ transform: `translate(${x * SQUARE}px, ${y * SQUARE}px)` }}
      className={glide ? 'transition-transform duration-300' : undefined}
    >
      <circle r="4.5" fill="#a21caf" />
      <text x={(names[i][0] - x) * SQUARE} y={(names[i][1] - y) * SQUARE} {...NAME}>
        {name}
      </text>
    </g>
  ));
};

const labelOf = ({ title, size: [w, h], figure, before, dots }: Panel) => {
  const on = dots
    ? `점 ${dots.map((d) => d.name).join(', ')}`
    : figure && before
      ? '처음 도형 가와 민 도형 나'
      : '색칠한 도형';
  return `${title ? `${title}: ` : ''}가로 ${w}칸, 세로 ${h}칸인 모눈에 있는 ${on}`;
};

// How many grids stand side by side, and how many squares that is across. Four grids go two by two or all in one row,
// never three and one. Only the choices between figures are wide enough to be larger in two rows,
// which a big tablet held sideways has the height for.
const FOUR = '[--cols:2] [--across:var(--two)]';
// Small grids fit in one row at full size from here on
const FOUR_SMALL = `${FOUR} @min-[382px]:[--cols:4] @min-[382px]:[--across:var(--all)]`;
const FOUR_LARGE = `${FOUR} @min-[560px]:[--cols:4] @min-[560px]:[--across:var(--all)]`;
const TWO_ROWS =
  'tablet:lg:[@media(min-height:900px)]:@max-[800px]:[--cols:2] tablet:lg:[@media(min-height:900px)]:@max-[800px]:[--across:var(--two)]';
// The largest square. On a tablet the grid still leaves room for the question and the answer on one screen.
const LARGEST = '[--largest:28px] tablet:[--largest:min(40px,330px/var(--rows))]';

export const GridMoveDiagram: React.FC<Extract<ProblemVisual, { kind: 'grid-move' }>> = ({
  panels,
}) => {
  const widths = panels.map((p) => widthOf(p.size[0])).sort((a, b) => b - a);
  const sum = (list: number[]) => list.reduce((total, n) => total + n, 0);
  const [two, all] = [sum(widths.slice(0, 2)), sum(widths)];
  const isFour = panels.length > 2;
  // Every grid has squares of one size
  const square = 'min(var(--largest), (100cqw - (var(--cols) - 1) * 0.75rem) / var(--across))';

  return (
    <div className="mx-auto w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-2 sm:p-3 tablet:p-2">
      <div className="@container">
        <div
          style={
            {
              gridTemplateColumns: 'repeat(var(--cols), auto)',
              '--rows': Math.max(...panels.map((p) => p.size[1])),
              '--two': two,
              '--all': all,
              ...(!isFour && { '--cols': panels.length, '--across': all }),
            } as React.CSSProperties
          }
          className={`grid justify-center gap-3 ${LARGEST} ${isFour ? (all > 16 ? `${FOUR_LARGE} ${TWO_ROWS}` : FOUR_SMALL) : ''}`}
        >
          {panels.map((panel, i) => {
            const { title, size, figure, before, dots } = panel;
            return (
              <figure key={i} style={{ width: `calc(${square} * ${widthOf(size[0])})` }}>
                {title && (
                  <figcaption className="mb-1 text-center text-sm font-bold text-slate-700">
                    {title}
                  </figcaption>
                )}
                <MoveGrid
                  size={size}
                  label={labelOf(panel)}
                  over={
                    <>
                      {before &&
                        figure &&
                        [before, figure].map((f, k) => {
                          const [x, y] = nameSquare(f, size);
                          return (
                            <text key={k} x={x * SQUARE} y={y * SQUARE} {...NAME}>
                              {'가나'[k]}
                            </text>
                          );
                        })}
                      {dots && <Dots dots={dots} size={size} />}
                    </>
                  }
                >
                  {before && <polygon points={cornersOf(before)} fill={BEFORE} />}
                  {figure && <polygon points={cornersOf(figure)} fill={AFTER} />}
                </MoveGrid>
              </figure>
            );
          })}
        </div>
      </div>
    </div>
  );
};
