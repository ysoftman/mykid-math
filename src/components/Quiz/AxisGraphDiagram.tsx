import type { CSSProperties, MouseEvent } from 'react';
import type { ProblemVisual } from '../../types/math';

type Props = Extract<ProblemVisual, { kind: 'axis-graph' }> & {
  // Called with the item and the grid line nearest to a press on the squares, so a lab can change the value there
  onPick?: (index: number, value: number) => void;
};

const WIDTH = 240;
// Stays above 10px where the picture is narrowest, about 218px in the wrong notes on a 360px phone
const TEXT = 11.5;
const LINE = 12.5;
const INK = '#475569';
const BAR = '#a5b4fc';
const MARK = '#4338ca';
// Height of the part left out between 0 and `from`
const BREAK = 20;
// Height of the picture on a tablet in rem. With the title and the border it makes 430px, what a tablet held
// sideways has left for it, and 30 lines, the most there are, still lie 10px apart.
const TABLET_HEIGHT = 22.6;
// In a quiz on a tablet held upright, no taller than what the question and the 37rem of the other parts leave of
// the screen, but never so low that the text gets smaller than 11px. On a lower screen than this the answer box
// would not fit even then.
const UPRIGHT =
  'tablet:max-lg:[@media(min-height:1150px)]:max-w-[clamp(12.8rem,(100svh-37rem-var(--question-height,-99rem))*var(--ratio),var(--fit))]';
// Longest line of an item name beside a bar that lies down
const SIDE_ROOM = 60;
// How far past the first and the last grid line a press still counts. The names start 5 away
const PRESS_EDGE = 4;

// Steps such as 0.1 add up to 130.29999999999998
const tidy = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
// A Korean letter is as wide as the text is tall, digits and Latin letters are narrower
const widthOf = (text: string) =>
  [...text].reduce((sum, ch) => sum + (ch > '\u00ff' ? 1 : 0.62), 0) * TEXT;

// Splits a name into lines that fit the room: at its spaces, then into even parts that never cut a number
function wrap(label: string, room: number): string[] {
  if (widthOf(label) <= room) return [label];
  return label.split(' ').flatMap((word) => {
    const letters = word.match(/[\d.]+|[^\d.]/g) ?? [word];
    for (let rows = 1; ; rows++) {
      const size = Math.ceil(letters.length / rows);
      const lines = Array.from({ length: rows }, (_, i) =>
        letters.slice(i * size, (i + 1) * size).join(''),
      ).filter(Boolean);
      if (size === 1 || lines.every((line) => widthOf(line) <= room)) return lines;
    }
  });
}

// 물결선 across the graph: two waves with the paper showing between them
function Wave({
  from,
  to,
  at,
  upright,
}: {
  from: number;
  to: number;
  at: number;
  upright: boolean;
}) {
  const half = (to - from) / Math.round((to - from) / 9);
  const path = (shift: number) => {
    const point = (along: number, across: number) =>
      upright ? `${across} ${along}` : `${along} ${across}`;
    return `M${point(from, at + shift)} q${point(half / 2, -5)} ${point(half, 0)}${` t${point(half, 0)}`.repeat(
      Math.round((to - from) / half) - 1,
    )}`;
  };
  return (
    <g fill="none">
      <path d={path(0)} className="stroke-white" strokeWidth="6" />
      <path d={path(-3)} stroke={INK} strokeWidth="1.2" />
      <path d={path(3)} stroke={INK} strokeWidth="1.2" />
    </g>
  );
}

export function AxisGraphDiagram({
  type,
  title,
  unit,
  itemUnit = '',
  from = 0,
  to,
  step,
  labelEvery = 5,
  items,
  horizontal = false,
  onPick,
}: Props) {
  const count = Math.round((to - from) / step);
  const ticks = Array.from({ length: count + 1 }, (_, i) => tidy(from + i * step));
  const labeled = ticks.filter((_, i) => i % labelEvery === 0);
  const cut = from > 0 ? BREAK : 0;
  const numbers = cut ? [0, ...labeled] : labeled;
  const numberRoom = Math.max(...numbers.map((n) => widthOf(String(n))));

  // The value axis starts at `zero` and has a line every `cell`; the items share the other axis from `start`
  const left =
    8 +
    Math.max(
      widthOf(itemUnit),
      horizontal
        ? Math.max(...items.flatMap((item) => wrap(item.label, SIDE_ROOM).map(widthOf)))
        : numberRoom,
    );
  const right = WIDTH - (horizontal ? Math.max(6, numberRoom / 2 + 2) : 6);
  const top = horizontal ? (itemUnit ? 20 : 6) : 22;
  const cell = horizontal ? (right - left - cut) / count : clamp(150 / count, 7.5, 22);
  const slot = horizontal ? 24 : (right - left) / items.length;
  const bottom = top + (horizontal ? items.length * slot : count * cell + cut);
  const barWidth = Math.min(24, slot * 0.6);

  // Where a value is on its axis, and where the middle of an item is on the other one
  const onAxis = (value: number) => {
    const length = value < from ? 0 : cut + ((value - from) / step) * cell;
    return horizontal ? left + length : bottom - length;
  };
  const middle = (i: number) => (horizontal ? top : left) + slot * (i + 0.5);
  const names = items.map((item) => wrap(item.label, horizontal ? SIDE_ROOM : slot - 2));
  const nameLines = Math.max(...names.map((lines) => lines.length));
  // Under a graph that stands go the names, under one that lies down the numbers and then the unit
  const height = bottom + 5 + LINE * (horizontal ? 2 : nameLines) + 3;

  // A point left out breaks the line, so each run of points in a row is a line of its own
  const runs: string[][] = [[]];
  items.forEach(({ value }, i) => {
    if (value === null) runs.push([]);
    else runs[runs.length - 1].push(`${middle(i)},${onAxis(value)}`);
  });

  const cells = (value: number) => `${cut ? `${from}에서 ` : ''}${tidy((value - from) / step)}칸`;
  const name = type === 'bar' ? '막대그래프' : '꺾은선그래프';
  const label = `${title ? `${title}, ` : ''}${horizontal ? '가로로 누운 ' : ''}${name}. ${
    itemUnit ? `항목은 ${itemUnit}, ` : ''
  }단위는 ${unit}. 눈금 ${labelEvery}칸마다 적힌 수는 ${numbers.join(', ')}. ${
    cut ? `0과 ${from} 사이는 물결선으로 줄였어요. ` : ''
  }${items
    .map((item) => `${item.label} ${item.value === null ? '물음표' : cells(item.value)}`)
    .join(', ')}`;

  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * WIDTH;
    const y = ((e.clientY - box.top) / box.height) * height;
    const index = Math.floor((horizontal ? y - top : x - left) / slot);
    if (index < 0 || index >= items.length) return;
    const along = (horizontal ? x - left : bottom - y) - cut;
    // On a name, a number or the wave line, where there is no value to pick
    if (along < -PRESS_EDGE || along > count * cell + PRESS_EDGE) return;
    onPick?.(index, ticks[clamp(Math.round(along / cell), 0, count)]);
  };

  return (
    // Larger only on a tablet held sideways, where the answer or the table goes beside it and not under it
    <figure className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2 tablet:py-1 tablet:lg:max-w-sm">
      {title && (
        <figcaption className="mb-1 text-center text-xs font-bold text-slate-600 tablet:-mb-3">
          {title}
        </figcaption>
      )}
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={label}
        style={
          {
            '--ratio': WIDTH / height,
            '--fit': `${(TABLET_HEIGHT * WIDTH) / height}rem`,
          } as CSSProperties
        }
        className={`mx-auto w-full tablet:max-w-(--fit) ${UPRIGHT} ${onPick ? 'cursor-pointer' : ''}`}
        onClick={onPick && pick}
      >
        {type === 'bar' &&
          items.map(({ value }, i) => {
            if (value === null) return null;
            const end = onAxis(value);
            const across = middle(i) - barWidth / 2;
            return horizontal ? (
              <rect key={i} x={left} y={across} width={end - left} height={barWidth} fill={BAR} />
            ) : (
              <rect key={i} x={across} y={end} width={barWidth} height={bottom - end} fill={BAR} />
            );
          })}
        {/* Over the bars, so the squares of a bar can be counted like those beside it */}
        <g stroke={INK}>
          {ticks.map((tick, i) => {
            const at = onAxis(tick);
            return (
              <line
                key={tick}
                {...(horizontal
                  ? { x1: at, x2: at, y1: top, y2: bottom }
                  : { x1: left, x2: right, y1: at, y2: at })}
                strokeWidth={i % labelEvery === 0 ? 1 : 0.5}
              />
            );
          })}
          {type === 'line' &&
            items.map((_, i) => (
              <line key={i} x1={middle(i)} x2={middle(i)} y1={top} y2={bottom} strokeWidth="0.5" />
            ))}
          <path
            d={`M${left} ${top}V${bottom}H${right}`}
            fill="none"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
        {cut > 0 && (
          <Wave
            from={(horizontal ? top : left) - 4}
            to={horizontal ? bottom : right}
            at={horizontal ? left + cut / 2 : bottom - cut / 2}
            upright={horizontal}
          />
        )}
        {type === 'line' && (
          <g fill={MARK}>
            {runs.map((run, i) => (
              <polyline
                key={i}
                points={run.join(' ')}
                fill="none"
                stroke={MARK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            ))}
            {items.map(
              ({ value }, i) =>
                value !== null && <circle key={i} cx={middle(i)} cy={onAxis(value)} r="3.2" />,
            )}
          </g>
        )}
        <g fontSize={TEXT} fill={INK}>
          {numbers.map((n) => {
            return horizontal ? (
              <text key={n} x={onAxis(n)} y={bottom + 14} textAnchor="middle">
                {n}
              </text>
            ) : (
              <text key={n} x={left - 5} y={onAxis(n) + 4} textAnchor="end">
                {n}
              </text>
            );
          })}
          {horizontal ? (
            <text x={WIDTH - 3} y={bottom + 14 + LINE} textAnchor="end">
              ({unit})
            </text>
          ) : (
            <text x="2" y="11">
              ({unit})
            </text>
          )}
          {itemUnit && (
            <text x={left - 5} y={horizontal ? 13 : bottom + 15} textAnchor="end">
              {itemUnit}
            </text>
          )}
          {names.map((lines, i) =>
            lines.map((line, row) => (
              <text
                key={`${i}-${row}`}
                x={horizontal ? left - 5 : middle(i)}
                y={
                  horizontal
                    ? middle(i) + 4 + (row - (lines.length - 1) / 2) * LINE
                    : bottom + 15 + row * LINE
                }
                textAnchor={horizontal ? 'end' : 'middle'}
                fontWeight="700"
                fill="#0f172a"
              >
                {line}
              </text>
            )),
          )}
        </g>
        {items.map(
          ({ value }, i) =>
            value === null && (
              <text
                key={i}
                x={horizontal ? left + cut + 11 : middle(i)}
                y={horizontal ? middle(i) + 6 : bottom - cut - 6}
                fontSize="17"
                fontWeight="700"
                textAnchor="middle"
                fill="#4f46e5"
                className="stroke-white"
                strokeWidth="4"
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                ?
              </text>
            ),
        )}
      </svg>
    </figure>
  );
}
