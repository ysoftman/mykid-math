import type { ProblemVisual } from '../../types/math';

type Props = Extract<ProblemVisual, { kind: 'number-line' }> & {
  // Lab only: a marked number, and one row above the line per arrow drawn from it
  arrows?: { from: number; rows: { label: string; to: number; color: string }[] };
};

const WIDTH = 320;
const FONT = 14;
const ROW = 24;
const LABEL_GAP = 5;
// Gaps between written numbers, tried from the narrowest that fits
const INTERVALS = [0.05, 0.1, 0.5, 1, 5, 10, 50, 100, 500, 1000];

const tidy = (n: number) => Math.round(n * 1000) / 1000;
const isMultiple = (n: number, of: number) => Math.abs(n / of - Math.round(n / of)) < 1e-6;
const textWidth = (n: number) => String(n).length * FONT * 0.6;

const INK = '#4f46e5';
const text = { fontSize: FONT, fontWeight: 700, textAnchor: 'middle' } as const;

export function NumberLineDiagram({ min, max, step = 1, range = {}, arrows }: Props) {
  const { from, to } = range;
  const left = arrows ? 62 : 24;
  const right = WIDTH - 24;
  const x = (n: number) => left + ((n - min) / (max - min)) * (right - left);
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) =>
    tidy(min + i * step),
  );
  const hasRange = Boolean(from || to);
  const axis = arrows ? 24 + arrows.rows.length * ROW : hasRange ? 50 : 24;
  const band = axis - 28;
  const height = axis + 34;

  // The ends of the range are always written; the rest thin out until no two numbers touch
  const ends = [from, to]
    .filter((end) => end !== undefined)
    .map((end) => ({ value: end.value, at: x(end.value) }));
  if (ends.length === 2) {
    const need = (textWidth(ends[0].value) + textWidth(ends[1].value)) / 2 + LABEL_GAP;
    const push = Math.max(0, need - (ends[1].at - ends[0].at)) / 2;
    ends[0].at -= push;
    ends[1].at += push;
  }
  const spaced = [step, ...INTERVALS.filter((i) => i > step && isMultiple(i, step))]
    .map((i) => ({ i, shown: i === step ? ticks : ticks.filter((t) => isMultiple(t, i)) }))
    .find(
      ({ i, shown }) =>
        shown.length > 1 &&
        x(min + i) - x(min) >= Math.max(...shown.map(textWidth)) + LABEL_GAP - 1e-6,
    );
  const labels = [
    ...ends,
    ...(spaced?.shown ?? [min, max])
      .map((value) => ({ value, at: x(value) }))
      .filter((label) =>
        ends.every(
          (end) =>
            Math.abs(end.at - label.at) >=
            (textWidth(end.value) + textWidth(label.value)) / 2 + LABEL_GAP - 1e-6,
        ),
      ),
  ];

  const dot = (end: { value: number; closed: boolean }) =>
    `${end.value}에 ${end.closed ? '속이 찬 점' : '속이 빈 점'}`;
  const aria = [
    `${min}부터 ${max}까지 나타낸 수직선`,
    from && to && `${dot(from)}, ${dot(to)}이 있고 두 점 사이에 선을 그었어요`,
    from && !to && `${dot(from)}이 있고 오른쪽으로 선을 그었어요`,
    to && !from && `${dot(to)}이 있고 왼쪽으로 선을 그었어요`,
    arrows &&
      `${arrows.from}에서 ${arrows.rows.map((row) => `${row.label}하면 ${row.to}`).join(', ')}`,
  ]
    .filter(Boolean)
    .join('. ');

  const start = from ? x(from.value) : 6;
  const end = to ? x(to.value) : WIDTH - 6;

  return (
    <div className="mx-auto w-full max-w-lg rounded-xl border border-slate-200 bg-white p-2">
      <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={aria} className="w-full">
        {hasRange && (
          <>
            <rect x={start} y={band} width={end - start} height={axis - band} fill="#e0e7ff" />
            <line x1={start} y1={band} x2={end} y2={band} stroke={INK} strokeWidth="4" />
            {!from && <polygon points={`0,${band} 11,${band - 7} 11,${band + 7}`} fill={INK} />}
            {!to && (
              <polygon
                points={`${WIDTH},${band} ${WIDTH - 11},${band - 7} ${WIDTH - 11},${band + 7}`}
                fill={INK}
              />
            )}
          </>
        )}

        <line
          x1={arrows ? left - 10 : 4}
          y1={axis}
          x2={WIDTH - 4}
          y2={axis}
          stroke="#334155"
          strokeWidth="2"
        />
        {ticks.map((t) => {
          const long = labels.some((label) => label.value === t) ? 6 : 4;
          return (
            <line
              key={t}
              x1={x(t)}
              y1={axis - long}
              x2={x(t)}
              y2={axis + long}
              stroke="#334155"
              strokeWidth="1.5"
            />
          );
        })}
        {labels.map(({ value, at }) => (
          <text
            key={value}
            x={at}
            y={axis + 22}
            fill={ends.some((e) => e.value === value) ? INK : '#334155'}
            {...text}
          >
            {value}
          </text>
        ))}

        {[from, to].map(
          (point, i) =>
            point && (
              <g key={i}>
                <line
                  x1={x(point.value)}
                  y1={band}
                  x2={x(point.value)}
                  y2={axis}
                  stroke={INK}
                  strokeWidth="2"
                />
                <circle
                  cx={x(point.value)}
                  cy={band}
                  r="6"
                  fill={point.closed ? INK : 'white'}
                  stroke={INK}
                  strokeWidth="3"
                />
              </g>
            ),
        )}

        {arrows && (
          <>
            <line
              x1={x(arrows.from)}
              y1={18}
              x2={x(arrows.from)}
              y2={axis}
              stroke="#d97706"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x={x(arrows.from)} y={13} fill="#b45309" {...text}>
              {arrows.from}
            </text>
            <circle cx={x(arrows.from)} cy={axis} r="4.5" fill="#d97706" />
            {arrows.rows.map(({ label, to: target, color }, i) => {
              const y = 32 + i * ROW;
              const [a, b] = [x(arrows.from), x(target)];
              const side = Math.sign(b - a);
              // On a short way the head shrinks, so that it never starts behind the marked number
              const head = Math.min(8, Math.abs(b - a));
              return (
                <g key={label}>
                  <text x={4} y={y + 5} fill={color} {...text} textAnchor="start">
                    {label}
                  </text>
                  {side === 0 ? (
                    <circle cx={a} cy={y} r="4.5" fill={color} />
                  ) : (
                    <>
                      {head === 8 && (
                        <line
                          x1={a}
                          y1={y}
                          x2={b - side * 6}
                          y2={y}
                          stroke={color}
                          strokeWidth="3"
                        />
                      )}
                      <polygon
                        points={`${b},${y} ${b - side * head},${y - 6} ${b - side * head},${y + 6}`}
                        fill={color}
                        // An outline keeps the narrowest heads in sight
                        stroke={color}
                        strokeWidth={head < 8 ? 1.5 : 0}
                        strokeLinejoin="round"
                      />
                    </>
                  )}
                </g>
              );
            })}
          </>
        )}
      </svg>
    </div>
  );
}
