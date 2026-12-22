import type { ReactNode } from 'react';
import type { ProblemVisual } from '../../types/math';

type Props = Extract<ProblemVisual, { kind: 'round-solid' }> & {
  // The largest size to leave room for. Every size up to it is then drawn at one scale.
  fit?: [number, number];
};
type Anchor = 'start' | 'middle' | 'end';

const CX = 120;
// A circle seen at a slant is drawn as an ellipse this flat
const TILT = 0.3;
// A sphere is drawn a little rounder, so its radius label fits between the radius and the hidden arc
const SPHERE_TILT = 0.4;
// The shorter of diameter and height of a cone is drawn at least this share of the longer
const MIN_RATIO = 0.3;

const labelStyle = {
  fontWeight: 700,
  paintOrder: 'stroke',
  stroke: 'white',
  strokeLinejoin: 'round',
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
// Segments that carry a length label: radius, diameter, height, width of the net
const measure = { stroke: '#d97706', strokeWidth: 2, strokeDasharray: '4 3' } as const;

const ARIA: Record<Props['solid'], string> = {
  cylinder: '원기둥의 겨냥도',
  cone: '원뿔의 겨냥도',
  sphere: '구의 겨냥도',
  'cylinder-net': '원기둥의 전개도',
};

function Label({
  text,
  x,
  y,
  anchor,
  halo = 5,
}: {
  text?: string;
  x: number;
  y: number;
  anchor: Anchor;
  halo?: number;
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
      strokeWidth={halo}
    >
      {text}
    </text>
  );
}

// Radius or diameter drawn across a circle (or the ellipse standing for it) centered on (cx, y)
function Across({
  cx = CX,
  y,
  rx,
  labels,
}: {
  cx?: number;
  y: number;
  rx: number;
  labels: NonNullable<Props['labels']>;
}) {
  if (!labels.radius && !labels.diameter) return null;
  return (
    <>
      <line x1={labels.diameter ? cx - rx : cx} y1={y} x2={cx + rx} y2={y} {...measure} />
      <circle cx={cx} cy={y} r={Math.min(3, rx * 0.2)} fill="#d97706" />
    </>
  );
}

// Half of an ellipse from its left end to its right end, through the bottom (front) or the top (back)
const halfEllipse = (y: number, rx: number, ry: number, front: boolean) =>
  `M ${CX - rx} ${y} A ${rx} ${ry} 0 0 ${front ? 0 : 1} ${CX + rx} ${y}`;

export function RoundSolidDiagram({ solid: kind, size = [3, 5], labels = {}, fit }: Props) {
  const [radius, height] = size;
  const [fitRadius, fitHeight] = fit ?? size;
  const viewHeight = fit ? 220 : 190;
  let shapes: ReactNode;

  if (kind === 'cylinder') {
    const scale = Math.min(
      132 / (fitRadius * 2),
      (viewHeight - 36) / (fitHeight + fitRadius * 2 * TILT),
    );
    const rx = radius * scale;
    const ry = rx * TILT;
    const top = (viewHeight - height * scale) / 2 + 10;
    const bottom = top + height * scale;
    shapes = (
      <>
        <path
          d={`${halfEllipse(bottom, rx, ry, true)} L ${CX + rx} ${top} L ${CX - rx} ${top} Z`}
          fill="#ede9fe"
        />
        {/* The top face covers the hidden arc of a low cylinder */}
        <path d={halfEllipse(bottom, rx, ry, false)} {...dashed} />
        <ellipse cx={CX} cy={top} rx={rx} ry={ry} {...solid} fill="#f5f3ff" />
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
    const longest = Math.max(radius * 2, height);
    const d = Math.max(radius * 2, longest * MIN_RATIO);
    const h = Math.max(height, longest * MIN_RATIO);
    const scale = Math.min(110 / d, 115 / (h + (d * TILT) / 2));
    // The height is written to the left of the sketch, clear of its sides
    const cx = labels.height ? CX + 14 : CX;
    const rx = (d * scale) / 2;
    const ry = rx * TILT;
    const apex = (190 - h * scale - ry) / 2 - 4;
    const base = apex + h * scale;
    const ruler = cx - rx - 12;
    // The sides touch the base ellipse a little behind its widest points
    const up = (ry * ry) / (h * scale);
    const tx = rx * Math.sqrt(1 - (up / ry) ** 2);
    const middle = (apex + base) / 2;
    // Where the right side passes the lower edge of the label written next to its middle
    const beside = cx + (tx * (middle + 6 - apex)) / (base - up - apex);
    const arc = (front: boolean) =>
      `M ${cx - tx} ${base - up} A ${rx} ${ry} 0 ${front ? '1 0' : '0 1'} ${cx + tx} ${base - up}`;
    shapes = (
      <>
        <path d={`${arc(true)} L ${cx} ${apex} Z`} fill="#ede9fe" />
        <path d={arc(false)} {...dashed} />
        <path d={`${arc(true)} L ${cx} ${apex} Z`} {...solid} />
        <Across cx={cx} y={base} rx={rx} labels={labels} />
        {labels.height && (
          <>
            <line x1={cx - 6} y1={apex} x2={ruler - 4} y2={apex} stroke="#d97706" />
            <line x1={cx - rx - 4} y1={base} x2={ruler - 4} y2={base} stroke="#d97706" />
            <line x1={ruler} y1={apex} x2={ruler} y2={base} stroke="#d97706" strokeWidth="2" />
            <line x1={cx} y1={apex} x2={cx} y2={base} {...measure} />
            <path
              d={`M ${cx + 8} ${base} v -8 h -8`}
              fill="none"
              stroke="#d97706"
              strokeWidth="1.5"
            />
            <circle cx={cx} cy={base} r="3" fill="#d97706" />
          </>
        )}
        <Label text={labels.height} x={ruler - 8} y={middle} anchor="end" />
        <Label text={labels.radius} x={cx + rx / 2} y={base + ry + 13} anchor="middle" />
        <Label text={labels.diameter} x={cx} y={base + ry + 13} anchor="middle" />
        <Label text={labels.slant} x={beside + 7} y={middle - 5} anchor="start" />
      </>
    );
  } else if (kind === 'sphere') {
    const r = 75;
    shapes = (
      <>
        <circle cx={CX} cy={95} r={r} {...solid} fill="#ede9fe" />
        <path d={halfEllipse(95, r, r * SPHERE_TILT, false)} {...dashed} />
        <path d={halfEllipse(95, r, r * SPHERE_TILT, true)} {...solid} strokeWidth={2} />
        <Across y={95} rx={r} labels={labels} />
        <Label text={labels.radius} x={CX + r * 0.36} y={83.5} anchor="middle" />
        <Label text={labels.diameter} x={CX} y={83.5} anchor="middle" />
      </>
    );
  } else {
    // Net: the side unrolled into a rectangle (밑면의 둘레 wide), with a base circle above and below
    const room = { left: labels.height ? 49 : 12, bottom: labels.width ? 30 : 6 };
    const scale = Math.min(
      (232 - room.left) / (2 * Math.PI * fitRadius),
      (viewHeight - 6 - room.bottom) / (fitHeight + 4 * fitRadius),
    );
    const pr = radius * scale;
    const width = 2 * Math.PI * pr;
    const cx = (room.left + 232) / 2;
    const left = cx - width / 2;
    const right = cx + width / 2;
    const top = (viewHeight + 6 - room.bottom - height * scale) / 2;
    const bottom = top + height * scale;
    // The width is written on its dimension line, or just under a line too short to hold it
    const onLine = width > (labels.width?.length ?? 0) * 10 + 20;
    const end = bottom + pr * 2 + (onLine ? 16 : 7);
    shapes = (
      <>
        <rect x={left} y={top} width={width} height={height * scale} {...solid} fill="#ede9fe" />
        <circle cx={cx} cy={top - pr} r={pr} {...solid} fill="#f5f3ff" />
        <circle cx={cx} cy={bottom + pr} r={pr} {...solid} fill="#f5f3ff" />
        <Across cx={cx} y={top - pr} rx={pr} labels={labels} />
        <Label
          text={labels.radius ?? labels.diameter}
          x={cx + pr + 7}
          // Next to a tiny circle the label moves up, clear of the rectangle
          y={top - Math.max(pr, 12)}
          anchor="start"
        />
        <Label text={labels.height} x={left - 7} y={(top + bottom) / 2} anchor="end" />
        {labels.width && (
          <>
            <line x1={left} y1={bottom + 4} x2={left} y2={end + 4} stroke="#d97706" />
            <line x1={right} y1={bottom + 4} x2={right} y2={end + 4} stroke="#d97706" />
            <line x1={left} y1={end} x2={right} y2={end} {...measure} />
          </>
        )}
        {/* A wide halo keeps the dashes off the number, where they would read as a minus sign */}
        <Label
          text={labels.width}
          x={cx}
          y={onLine ? end : end + 14}
          anchor="middle"
          halo={onLine ? 11 : 5}
        />
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2">
      <svg viewBox={`0 0 240 ${viewHeight}`} role="img" aria-label={ARIA[kind]} className="w-full">
        {shapes}
      </svg>
    </div>
  );
}
