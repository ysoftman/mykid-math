import type { ProblemVisual } from '../../types/math';

type Props = Extract<ProblemVisual, { kind: 'circle' }>;
type Anchor = 'start' | 'middle' | 'end';

const labelStyle = {
  fontWeight: 700,
  paintOrder: 'stroke',
  stroke: 'white',
  strokeLinejoin: 'round',
  strokeWidth: 5,
  dominantBaseline: 'middle',
} as const;
const solid = { stroke: '#7c3aed', strokeWidth: 3, strokeLinejoin: 'round' } as const;
// Segments that carry a length label: radius and diameter
const measure = { stroke: '#d97706', strokeWidth: 2, strokeDasharray: '4 3' } as const;

function Label({
  text,
  x,
  y,
  anchor = 'middle',
}: {
  text?: string;
  x: number;
  y: number;
  anchor?: Anchor;
}) {
  if (!text) return null;
  return (
    <text
      x={x}
      y={y}
      fill={text === '?' ? '#4f46e5' : '#0f172a'}
      fontSize={text === '?' ? 18 : 15}
      textAnchor={anchor}
      {...labelStyle}
    >
      {text}
    </text>
  );
}

// Radius from the center (cx, cy) toward the upper right, with its label beside the middle of it
function Radius({ cx, cy, r, text }: { cx: number; cy: number; r: number; text: string }) {
  const [dx, dy] = [r * Math.cos(Math.PI / 4), -r * Math.sin(Math.PI / 4)];
  return (
    <>
      <line x1={cx} y1={cy} x2={cx + dx} y2={cy + dy} {...measure} />
      <Label text={text} x={cx + dx / 2 - 4} y={cy + dy / 2 - 4.5} anchor="end" />
    </>
  );
}

function ariaLabel({ half, outer }: Props) {
  if (half) return '반원';
  if (!outer) return '원';
  const shape =
    outer.shape === 'square' ? '정사각형 안에 꼭 맞게 그린 원' : '중심이 같은 큰 원과 작은 원';
  return outer.shaded ? `${shape}, 원의 바깥 부분을 색칠한 그림` : shape;
}

export function CircleDiagram(props: Props) {
  const { half, labels = {}, outer } = props;
  // A ring moves right to leave room for the label of the bigger radius
  const cx = outer?.shape === 'circle' ? 139 : 120;
  // A half circle sits on its diameter, which is drawn at the bottom
  const cy = half ? 142 : outer?.shape === 'square' ? 86 : 95;
  const bigRadius = 90;
  // A very small inner circle would leave no room for its label
  const r = half
    ? 96
    : outer?.shape === 'circle'
      ? bigRadius * Math.min(0.85, Math.max(0.42, outer.ratio ?? 0.5))
      : 74;
  const fill = outer?.shaded ? 'white' : '#ede9fe';
  const outerStyle = { ...solid, fill: outer?.shaded ? '#fcd34d' : 'white' };

  return (
    <div className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2">
      <svg viewBox="0 0 240 190" role="img" aria-label={ariaLabel(props)} className="w-full">
        {outer?.shape === 'square' && (
          <>
            <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} {...outerStyle} />
            <Label text={outer.label} x={cx} y={cy + r + 16} />
          </>
        )}
        {outer?.shape === 'circle' && <circle cx={cx} cy={cy} r={bigRadius} {...outerStyle} />}
        {half ? (
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy} Z`}
            {...solid}
            fill={fill}
          />
        ) : (
          <circle cx={cx} cy={cy} r={r} {...solid} fill={fill} />
        )}
        {outer?.shape === 'circle' && outer.label && (
          <>
            {/* The bigger radius goes left so it never covers the smaller one */}
            <line x1={cx - bigRadius} y1={cy} x2={cx} y2={cy} {...measure} />
            {/* Outside at the end of its line, where it covers neither circle */}
            <Label text={outer.label} x={cx - bigRadius - 7} y={cy} anchor="end" />
          </>
        )}
        {labels.diameter && !half && (
          <>
            <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} {...measure} />
            <Label text={labels.diameter} x={cx} y={cy + 15} />
          </>
        )}
        {labels.diameter && half && (
          <>
            {/* The diameter is already a side of the half circle, so it is measured below that side */}
            <line x1={cx - r} y1={cy + 4} x2={cx - r} y2={cy + 22} stroke="#d97706" />
            <line x1={cx + r} y1={cy + 4} x2={cx + r} y2={cy + 22} stroke="#d97706" />
            <line x1={cx - r} y1={cy + 18} x2={cx + r} y2={cy + 18} {...measure} />
            <Label text={labels.diameter} x={cx} y={cy + 18} />
          </>
        )}
        {labels.radius && <Radius cx={cx} cy={cy} r={r} text={labels.radius} />}
        <circle cx={cx} cy={cy} r="3.5" fill="#d97706" />
      </svg>
    </div>
  );
}
