import type { ProblemVisual } from '../../types/math';

const COLORS = ['#c7d2fe', '#fde68a', '#a7f3d0', '#fecaca', '#e9d5ff', '#bae6fd'];
// Parts narrower than this cannot hold their name and percent, so those go to the legend below
const MIN_LABELED = 15;
// Text sizes stay above 10px where the picture is narrowest, about 218px in the wrong notes on a 360px phone
const BAND = { x: 14, y: 8, width: 300, height: 50, text: 15.2 };
const PIE = { cx: 120, cy: 120, r: 86, text: 12, tick: 11.5 };

// A point on a circle around the pie's center; 0% is 12 o'clock and percent grows clockwise
const onCircle = (percent: number, radius: number) => {
  const angle = (percent / 100) * 2 * Math.PI;
  return { x: PIE.cx + radius * Math.sin(angle), y: PIE.cy - radius * Math.cos(angle) };
};

export function GraphDiagram({
  type,
  title,
  items,
}: Extract<ProblemVisual, { kind: 'ratio-graph' }>) {
  const parts = items
    .filter((item) => item.percent > 0)
    .map((item, i, shown) => ({
      ...item,
      from: shown.slice(0, i).reduce((sum, other) => sum + other.percent, 0),
      color: COLORS[i % COLORS.length],
      caption: item.text ?? `${item.percent}%`,
    }));
  const name = type === 'band' ? '띠그래프' : '원그래프';
  const label = `${title ?? name}: ${parts.map((p) => `${p.label} ${p.caption}`).join(', ')}`;
  // Name over percent, centered on (x, y)
  const caption = (part: (typeof parts)[number], x: number, y: number, size: number) =>
    part.percent >= MIN_LABELED && (
      <g textAnchor="middle" fontWeight="700" fill="#0f172a">
        <text x={x} y={y - size / 3} fontSize={size}>
          {part.label}
        </text>
        <text
          x={x}
          y={y + size}
          fontSize={part.caption === '?' ? size * 1.25 : size}
          fill={part.caption === '?' ? '#4f46e5' : '#0f172a'}
        >
          {part.caption}
        </text>
      </g>
    );

  return (
    <figure
      className={`mx-auto w-full max-w-sm rounded-xl border border-slate-200 bg-white p-2 ${
        // On a tablet the legend of a pie goes beside it, which leaves the height to the pie
        type === 'pie'
          ? 'tablet:flex tablet:max-w-md tablet:flex-wrap tablet:items-center tablet:justify-center tablet:gap-x-4'
          : ''
      }`}
    >
      {title && (
        <figcaption className="mb-1 w-full text-center text-xs font-bold text-slate-600">
          {title}
        </figcaption>
      )}
      {type === 'band' ? (
        <svg viewBox="0 0 328 98" role="img" aria-label={label} className="w-full">
          {parts.map((part) => (
            <g key={part.label}>
              <rect
                x={BAND.x + part.from * (BAND.width / 100)}
                y={BAND.y}
                width={part.percent * (BAND.width / 100)}
                height={BAND.height}
                fill={part.color}
                stroke="#475569"
                strokeWidth="1.5"
              />
              {caption(
                part,
                BAND.x + (part.from + part.percent / 2) * (BAND.width / 100),
                BAND.y + BAND.height / 2,
                BAND.text,
              )}
            </g>
          ))}
          {Array.from({ length: 11 }, (_, i) => {
            const x = BAND.x + i * (BAND.width / 10);
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={BAND.y + BAND.height}
                  x2={x}
                  y2={BAND.y + BAND.height + 5}
                  stroke="#475569"
                />
                <text
                  x={x}
                  y={BAND.y + BAND.height + 19}
                  fontSize={BAND.text}
                  textAnchor="middle"
                  fill="#475569"
                >
                  {i * 10}
                </text>
              </g>
            );
          })}
          <text
            x={BAND.x + BAND.width}
            y={BAND.y + BAND.height + 35}
            fontSize={BAND.text}
            textAnchor="middle"
            fill="#475569"
          >
            (%)
          </text>
        </svg>
      ) : (
        <svg
          viewBox="0 0 240 240"
          role="img"
          aria-label={label}
          className="mx-auto w-full max-w-60 tablet:mx-0 tablet:max-w-64"
        >
          {parts.map((part) => {
            const from = onCircle(part.from, PIE.r);
            const to = onCircle(part.from + part.percent, PIE.r);
            const middle = onCircle(part.from + part.percent / 2, PIE.r * 0.62);
            return (
              <g key={part.label}>
                {part.percent >= 100 ? (
                  <circle cx={PIE.cx} cy={PIE.cy} r={PIE.r} fill={part.color} />
                ) : (
                  <path
                    d={`M${PIE.cx},${PIE.cy} L${from.x},${from.y} A${PIE.r},${PIE.r} 0 ${
                      part.percent > 50 ? 1 : 0
                    } 1 ${to.x},${to.y} Z`}
                    fill={part.color}
                    stroke="#475569"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                )}
                {caption(part, middle.x, middle.y, PIE.text)}
              </g>
            );
          })}
          <circle
            cx={PIE.cx}
            cy={PIE.cy}
            r={PIE.r}
            fill="none"
            stroke="#475569"
            strokeWidth="1.5"
          />
          {Array.from({ length: 20 }, (_, i) => {
            const inner = onCircle(i * 5, PIE.r);
            const outer = onCircle(i * 5, PIE.r + (i % 5 === 0 ? 7 : 4));
            const text = onCircle(i * 5, PIE.r + 18);
            return (
              <g key={i}>
                <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#475569" />
                {i % 5 === 0 && (
                  <text
                    x={text.x}
                    y={text.y}
                    fontSize={PIE.tick}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#475569"
                  >
                    {i * 5}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {parts.some((part) => part.percent < MIN_LABELED) && (
        <ul
          className={`mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs font-bold text-slate-700 ${
            type === 'pie' ? 'tablet:mt-0 tablet:flex-col' : ''
          }`}
        >
          {parts
            .filter((part) => part.percent < MIN_LABELED)
            .map((part) => (
              <li key={part.label} className="flex items-center gap-1 whitespace-nowrap">
                <span
                  className="h-3 w-3 rounded-sm border border-slate-500"
                  style={{ backgroundColor: part.color }}
                />
                {part.label}{' '}
                <span className={part.caption === '?' ? 'text-indigo-600' : ''}>
                  {part.caption}
                </span>
              </li>
            ))}
        </ul>
      )}
    </figure>
  );
}
