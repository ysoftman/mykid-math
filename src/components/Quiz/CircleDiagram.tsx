import type { ProblemVisual } from '../../types/math';

type Props = Extract<ProblemVisual, { kind: 'circle' }>;
type Anchor = 'start' | 'middle' | 'end';

const CX = 120;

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

// Radius from the center (CX, cy) toward the upper right, with its label beside the middle of it
function Radius({ cy, r, text }: { cy: number; r: number; text: string }) {
  const [dx, dy] = [r * Math.cos(Math.PI / 4), -r * Math.sin(Math.PI / 4)];
  return (
    <>
      <line x1={CX} y1={cy} x2={CX + dx} y2={cy + dy} {...measure} />
      <Label text={text} x={CX + dx / 2 - 8} y={cy + dy / 2 - 8} anchor="end" />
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
  // A half circle sits on its diameter, which is drawn at the bottom
  const cy = half ? 142 : outer?.shape === 'square' ? 86 : 95;
  const bigRadius = 84;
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
            <rect x={CX - r} y={cy - r} width={r * 2} height={r * 2} {...outerStyle} />
            <Label text={outer.label} x={CX} y={cy + r + 16} />
          </>
        )}
        {outer?.shape === 'circle' && <circle cx={CX} cy={cy} r={bigRadius} {...outerStyle} />}
        {half ? (
          <path
            d={`M ${CX - r} ${cy} A ${r} ${r} 0 0 1 ${CX + r} ${cy} Z`}
            {...solid}
            fill={fill}
          />
        ) : (
          <circle cx={CX} cy={cy} r={r} {...solid} fill={fill} />
        )}
        {outer?.shape === 'circle' && outer.label && (
          <>
            {/* The bigger radius goes left so it never covers the smaller one */}
            <line x1={CX - bigRadius} y1={cy} x2={CX} y2={cy} {...measure} />
            {/* A thin ring has no room for the label, so it moves inside the smaller circle */}
            <Label
              text={outer.label}
              x={CX - (r < bigRadius * 0.62 ? bigRadius + r : r) / 2}
              y={cy + 14}
            />
          </>
        )}
        {labels.diameter && (
          <>
            <line x1={CX - r} y1={cy} x2={CX + r} y2={cy} {...measure} />
            <Label text={labels.diameter} x={CX} y={half ? cy + 17 : cy + 15} />
          </>
        )}
        {labels.radius && <Radius cy={cy} r={r} text={labels.radius} />}
        <circle cx={CX} cy={cy} r="3.5" fill="#d97706" />
      </svg>
    </div>
  );
}
