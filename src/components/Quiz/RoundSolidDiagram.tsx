import type { ReactNode } from 'react';
import type { ProblemVisual } from '../../types/math';

type Props = Extract<ProblemVisual, { kind: 'round-solid' }>;
type Anchor = 'start' | 'middle' | 'end';

const CX = 120;
// A circle seen at a slant is drawn as an ellipse this flat
const TILT = 0.3;
// The shorter of diameter and height is drawn at least this share of the longer
const MIN_RATIO = 0.4;

const labelStyle = {
  fontWeight: 700,
  paintOrder: 'stroke',
  stroke: 'white',
  strokeLinejoin: 'round',
  strokeWidth: 5,
  dominantBaseline: 'middle',
} as const;
const solid = {
  stroke: '#7c3aed',
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  fill: 'none',
} as const;
const dashed = { stroke: '#7c3aed', strokeWidth: 2, strokeDasharray: '5 4', fill: 'none' } as const;
// Segments that carry a length label: radius, diameter, height
const measure = { stroke: '#d97706', strokeWidth: 2, strokeDasharray: '4 3' } as const;

const ARIA: Record<Props['solid'], string> = {
  cylinder: '원기둥의 겨냥도',
  cone: '원뿔의 겨냥도',
  sphere: '구의 겨냥도',
  'cylinder-net': '원기둥의 전개도',
};

function Label({ text, x, y, anchor }: { text?: string; x: number; y: number; anchor: Anchor }) {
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

// Radius or diameter drawn across a circle (or the ellipse standing for it) centered on (CX, y)
function Across({
  y,
  rx,
  labels,
}: {
  y: number;
  rx: number;
  labels: NonNullable<Props['labels']>;
}) {
  if (!labels.radius && !labels.diameter) return null;
  return (
    <>
      <line x1={labels.diameter ? CX - rx : CX} y1={y} x2={CX + rx} y2={y} {...measure} />
      <circle cx={CX} cy={y} r="3" fill="#d97706" />
    </>
  );
}

// Half of an ellipse from its left end to its right end, through the bottom (front) or the top (back)
const halfEllipse = (y: number, rx: number, ry: number, front: boolean) =>
  `M ${CX - rx} ${y} A ${rx} ${ry} 0 0 ${front ? 0 : 1} ${CX + rx} ${y}`;

export function RoundSolidDiagram({ solid: kind, size = [3, 5], labels = {} }: Props) {
  const [radius, height] = size;
  const longest = Math.max(radius * 2, height);
  const d = Math.max(radius * 2, longest * MIN_RATIO);
  const h = Math.max(height, longest * MIN_RATIO);
  let shapes: ReactNode;

  if (kind === 'cylinder') {
    const scale = Math.min(110 / d, 120 / (h + d * TILT));
    const rx = (d * scale) / 2;
    const ry = rx * TILT;
    const top = (190 - h * scale) / 2 + 6;
    const bottom = top + h * scale;
    shapes = (
      <>
        <path
          d={`${halfEllipse(bottom, rx, ry, true)} L ${CX + rx} ${top} L ${CX - rx} ${top} Z`}
          fill="#ede9fe"
        />
        <ellipse cx={CX} cy={top} rx={rx} ry={ry} {...solid} fill="#f5f3ff" />
        <path d={halfEllipse(bottom, rx, ry, false)} {...dashed} />
        <path d={halfEllipse(bottom, rx, ry, true)} {...solid} />
        <line x1={CX - rx} y1={top} x2={CX - rx} y2={bottom} {...solid} />
        <line x1={CX + rx} y1={top} x2={CX + rx} y2={bottom} {...solid} />
        <Across y={top} rx={rx} labels={labels} />
        <Label text={labels.radius} x={CX + rx / 2} y={top - ry - 11} anchor="middle" />
        <Label text={labels.diameter} x={CX} y={top - ry - 11} anchor="middle" />
        <Label text={labels.height} x={CX - rx - 8} y={(top + bottom) / 2} anchor="end" />
      </>
    );
  } else if (kind === 'cone') {
    const scale = Math.min(110 / d, 115 / (h + (d * TILT) / 2));
    const rx = (d * scale) / 2;
    const ry = rx * TILT;
    const apex = (190 - h * scale - ry) / 2 - 4;
    const base = apex + h * scale;
    // The sides touch the base ellipse a little behind its widest points
    const up = (ry * ry) / (h * scale);
    const tx = rx * Math.sqrt(1 - (up / ry) ** 2);
    const arc = (front: boolean) =>
      `M ${CX - tx} ${base - up} A ${rx} ${ry} 0 ${front ? '1 0' : '0 1'} ${CX + tx} ${base - up}`;
    shapes = (
      <>
        <path d={`${arc(true)} L ${CX} ${apex} Z`} fill="#ede9fe" />
        <path d={arc(false)} {...dashed} />
        <path d={`${arc(true)} L ${CX} ${apex} Z`} {...solid} />
        {labels.height && <line x1={CX} y1={apex} x2={CX} y2={base} {...measure} />}
        <Across y={base} rx={rx} labels={labels} />
        <Label text={labels.height} x={CX - 6} y={apex + h * scale * 0.68} anchor="end" />
        <Label text={labels.radius} x={CX + rx / 2} y={base + ry + 13} anchor="middle" />
        <Label text={labels.diameter} x={CX} y={base + ry + 13} anchor="middle" />
        <Label text={labels.slant} x={CX + rx / 2 + 9} y={(apex + base) / 2 - 5} anchor="start" />
      </>
    );
  } else if (kind === 'sphere') {
    const r = 62;
    shapes = (
      <>
        <circle cx={CX} cy={95} r={r} {...solid} fill="#ede9fe" />
        <path d={halfEllipse(95, r, r * TILT, false)} {...dashed} />
        <path d={halfEllipse(95, r, r * TILT, true)} {...solid} strokeWidth={2} />
        <Across y={95} rx={r} labels={labels} />
        <Label text={labels.radius} x={CX + r / 2} y={95 - r * TILT - 10} anchor="middle" />
        <Label text={labels.diameter} x={CX} y={95 - r * TILT - 12} anchor="middle" />
      </>
    );
  } else {
    // Net: the side unrolled into a rectangle (밑면의 둘레 wide), with a base circle above and below
    const r = Math.max(radius, height * 0.12);
    const side = Math.max(height, r * 0.8);
    const scale = Math.min(150 / (2 * Math.PI * r), 166 / (side + 4 * r));
    const pr = r * scale;
    const width = 2 * Math.PI * pr;
    const left = CX - width / 2;
    const top = (190 - side * scale) / 2;
    const bottom = top + side * scale;
    shapes = (
      <g transform="translate(8 0)">
        <rect x={left} y={top} width={width} height={side * scale} {...solid} fill="#ede9fe" />
        <circle cx={CX} cy={top - pr} r={pr} {...solid} fill="#f5f3ff" />
        <circle cx={CX} cy={bottom + pr} r={pr} {...solid} fill="#f5f3ff" />
        <Across y={top - pr} rx={pr} labels={labels} />
        <Label
          text={labels.radius ?? labels.diameter}
          x={CX + pr + 7}
          y={top - pr}
          anchor="start"
        />
        <Label text={labels.height} x={left - 7} y={(top + bottom) / 2} anchor="end" />
        <Label text={labels.width} x={CX - pr - 6} y={bottom + 13} anchor="end" />
      </g>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2">
      <svg viewBox="0 0 240 190" role="img" aria-label={ARIA[kind]} className="w-full">
        {shapes}
      </svg>
    </div>
  );
}
