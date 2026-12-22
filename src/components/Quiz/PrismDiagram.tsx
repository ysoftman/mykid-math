import type { ReactNode } from 'react';
import type { ProblemVisual } from '../../types/math';
import { joinedFace } from '../../utils/problemGenerators/prisms';

type Props = Extract<ProblemVisual, { kind: 'prism' }>;
type Anchor = 'start' | 'middle' | 'end';
type Point = { x: number; y: number };

const CX = 120;
const VIEW = {
  prism: {
    // The base seen at a slant is drawn this much flatter than it is. The first of these that fits is used.
    tilts: [0.38, 0.3, 0.46],
    // Turning the base by sides, in degrees, keeps front and back edges from falling on one line
    spin: { 3: 15, 4: 20, 5: 8, 6: 10, 7: 6, 8: 11 } as Record<number, number>,
  },
  pyramid: {
    tilts: [0.32],
    spin: { 3: 15, 4: 22, 5: 9.5, 6: 11, 7: 30.5, 8: 13.5 } as Record<number, number>,
  },
} as const;
// The height of a pyramid is drawn between these shares of the width of the base, so extreme sizes still read as a solid
const PYRAMID_RATIO = [0.65, 1.6] as const;

// A prism is drawn to scale unless its height is below this share of the way around the base. Only half of
// what is missing is added then, so a taller prism still looks taller and the longer edge stays the longer one.
const FLAT = 0.1;
const flatLimit = (sides: number, base: number) => base * sides * FLAT;
const prismHeight = (sides: number, [base, height]: readonly [number, number]) =>
  Math.max(height, (height + flatLimit(sides, base)) / 2);

const labelStyle = {
  fontWeight: 700,
  paintOrder: 'stroke',
  stroke: 'white',
  strokeLinejoin: 'round',
  strokeWidth: 5,
  dominantBaseline: 'middle',
} as const;
const solidLine = { stroke: '#7c3aed', strokeWidth: 3, strokeLinecap: 'round' } as const;
const dashed = { stroke: '#7c3aed', strokeWidth: 2, strokeDasharray: '5 4' } as const;
// For edges too short to show two of the longer dashes
const fineDashed = { ...dashed, strokeDasharray: '3 2' } as const;
// Lengths that are not an edge of the drawing: the height of a pyramid, the row of side faces
const measure = { stroke: '#d97706', strokeWidth: 2, strokeDasharray: '4 3' } as const;

const clamp = (n: number, [low, high]: readonly [number, number]) =>
  Math.min(high, Math.max(low, n));
const path = (points: Point[]) => points.map(({ x, y }) => `${x},${y}`).join(' ');
const line = (from: Point, to: Point) => ({ x1: from.x, y1: from.y, x2: to.x, y2: to.y });
const middle = (from: Point, to: Point) => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });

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

// Twice the signed area on screen, positive when the corners go clockwise
const turn = (points: Point[]) =>
  points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length];
    return sum + p.x * next.y - next.x * p.y;
  }, 0);

function Sketch({
  solid,
  sides,
  size: [base, height],
  labels,
}: {
  solid: 'prism' | 'pyramid';
  sides: number;
  size: [number, number];
  labels: NonNullable<Props['labels']>;
}) {
  const isPrism = solid === 'prism';
  const radius = base / (2 * Math.sin(Math.PI / sides));
  const { tilts, spin } = VIEW[solid];
  // A low pyramid with many sides would squeeze its hidden edges against the visible ones
  const low = sides > 5 ? 1 : PYRAMID_RATIO[0];
  const h = isPrism
    ? prismHeight(sides, [base, height])
    : clamp(height, [radius * 2 * low, radius * 2 * PYRAMID_RATIO[1]]);
  // At one height the hidden edge at the back of the base would fall on the front edge of the top
  const half = Math.cos(Math.PI / sides);
  const depth = radius * (sides % 2 ? 1 + half : half * 2);
  const tilt = tilts.find((t) => Math.abs(h - depth * t) > radius * 0.1) ?? tilts[0];
  // Corners of the base go from right to left along the front
  const ring = Array.from({ length: sides }, (_, i) => {
    const angle = Math.PI / 2 + (((i * 2 - 1) * 180) / sides + spin[sides]) * (Math.PI / 180);
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) * tilt };
  });
  const top = isPrism ? ring.map(({ x, y }) => ({ x, y: y - h })) : [{ x: 0, y: -h }];
  const all = [...ring, ...top];
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const scale = Math.min(132 / (maxX - minX), 142 / (maxY - minY));
  // The height of a pyramid is written to the left of the sketch, clear of its edges
  const beside = !isPrism && Boolean(labels.height);
  const centerX = beside ? CX + 14 : CX;
  const centerY = labels.base ? 87 : 95;
  const place = ({ x, y }: Point): Point => ({
    x: centerX + (x - (minX + maxX) / 2) * scale,
    y: centerY + (y - (minY + maxY) / 2) * scale,
  });
  const b = ring.map(place);
  const t = top.map(place);
  const center = place({ x: 0, y: 0 });
  // Upper end of the edge that starts at base corner i
  const up = (i: number) => (isPrism ? t[i % sides] : t[0]);

  const faces = b.map((corner, i) => {
    const next = (i + 1) % sides;
    const points = isPrism ? [corner, b[next], t[next], t[i]] : [corner, b[next], t[0]];
    // Seen from outside, these corners go clockwise. A face turned away shows them the other way round.
    return { points, visible: turn(points) > 0, bottom: middle(corner, b[next]) };
  });
  // An edge shows when at least one of the two faces that share it does. The base underneath never does.
  const edges = b.flatMap((corner, i) => {
    const next = (i + 1) % sides;
    const before = faces[(i + sides - 1) % sides];
    return [
      { ...line(corner, b[next]), visible: faces[i].visible },
      { ...line(corner, up(i)), visible: faces[i].visible || before.visible },
      ...(isPrism ? [{ ...line(t[i], t[next]), visible: true }] : []),
    ];
  });

  const shown = faces.filter((face) => face.visible);
  const front = shown.reduce((a, c) => (c.bottom.y > a.bottom.y ? c : a));
  const left = b.reduce((a, c, i) => (c.x < b[a].x ? i : a), 0);
  const right = b.reduce((a, c, i) => (c.x > b[a].x ? i : a), 0);
  const leftEdge = middle(b[left], up(left));
  const rightEdge = middle(b[right], up(right));
  const ruler = b[left].x - 12;
  const hidden = b[right].x - b[left].x < 40 ? fineDashed : dashed;

  return (
    <>
      {shown.map(({ points, bottom }, i) => (
        <polygon
          key={i}
          points={path(points)}
          fill={bottom.x > centerX + 8 ? '#ddd6fe' : '#ede9fe'}
        />
      ))}
      {isPrism && <polygon points={path(t)} fill="#f5f3ff" />}
      {edges
        .toSorted((e, f) => Number(e.visible) - Number(f.visible))
        .map(({ visible, ...edge }, i) => (
          <line key={i} {...edge} {...(visible ? solidLine : hidden)} />
        ))}
      {beside && (
        <>
          <line x1={t[0].x - 6} y1={t[0].y} x2={ruler - 4} y2={t[0].y} stroke="#d97706" />
          <line x1={center.x} y1={center.y} x2={ruler - 4} y2={center.y} stroke="#d97706" />
          <line x1={ruler} y1={t[0].y} x2={ruler} y2={center.y} stroke="#d97706" strokeWidth="2" />
          <line {...line(t[0], center)} {...measure} />
          <path
            d={`M ${center.x + 8} ${center.y} v -8 h -8`}
            fill="none"
            stroke="#d97706"
            strokeWidth="1.5"
          />
          <circle cx={center.x} cy={center.y} r="3" fill="#d97706" />
        </>
      )}
      <Label text={labels.base} x={front.bottom.x} y={front.bottom.y + 17} anchor="middle" />
      <Label
        text={labels.height}
        x={(beside ? ruler : leftEdge.x) - 8}
        y={beside ? (t[0].y + center.y) / 2 : leftEdge.y}
        anchor="end"
      />
      <Label text={labels.edge} x={rightEdge.x + 9} y={rightEdge.y - 4} anchor="start" />
    </>
  );
}

// Side faces in a row with one base above and one below. Cut edges are solid, folded edges dashed.
function Net({
  sides,
  size,
  labels,
  marks,
}: {
  sides: number;
  size: [number, number];
  labels: NonNullable<Props['labels']>;
  marks: NonNullable<Props['marks']>;
}) {
  const [base] = size;
  const h = prismHeight(sides, size);
  // Corners of a base above the row, starting with the edge it shares with a side face and going right
  const corners: Point[] = [{ x: 0, y: 0 }];
  for (let i = 0; i < sides - 1; i++) {
    const angle = (i * 2 * Math.PI) / sides;
    const last = corners[i];
    corners.push({ x: last.x + base * Math.cos(angle), y: last.y - base * Math.sin(angle) });
  }
  const baseHeight = -Math.min(...corners.map((p) => p.y));
  const room = { left: labels.height ? 52 : 12, bottom: labels.width ? 30 : 6 };
  const scale = Math.min(
    (232 - room.left) / (base * sides),
    (184 - room.bottom) / (h + baseHeight * 2),
  );
  const a = base * scale;
  const left = (room.left + 232 - a * sides) / 2;
  const right = left + a * sides;
  const top = (190 - room.bottom + 6 - h * scale) / 2;
  const bottom = top + h * scale;
  const joined = joinedFace(sides);
  const upper = corners.map(({ x, y }) => ({
    x: left + joined * a + x * scale,
    y: top + y * scale,
  }));
  const lower = upper.map(({ x, y }) => ({ x, y: top + bottom - y }));
  const center = {
    x: left + (joined + 0.5) * a,
    y: upper.reduce((sum, p) => sum + p.y, 0) / sides,
  };
  const baseEdge = (i: number) => [upper[i], upper[(i + 1) % sides]] as const;
  // The upper edge furthest to the left has free space for its length
  const labeled = upper
    .map((_, i) => middle(...baseEdge(i)))
    .slice(1)
    .reduce((best, p) => (p.x + p.y * 0.1 < best.x + best.y * 0.1 ? p : best));
  const end = lower.reduce((y, p) => Math.max(y, p.y), bottom) + 16;

  return (
    <>
      <rect x={left} y={top} width={a * sides} height={bottom - top} fill="#ede9fe" />
      <polygon points={path(upper)} fill="#f5f3ff" />
      <polygon points={path(lower)} fill="#f5f3ff" />
      {Array.from({ length: sides - 1 }, (_, i) => (
        <line
          key={i}
          x1={left + (i + 1) * a}
          y1={top}
          x2={left + (i + 1) * a}
          y2={bottom}
          {...(bottom - top < 24 ? fineDashed : dashed)}
        />
      ))}
      {[upper, lower].map((points, i) => (
        <g key={i} fill="none">
          <line {...line(points[0], points[1])} {...dashed} />
          {/* The outline runs around the base from one end of the folded edge to the other */}
          <polyline
            points={path([...points.slice(1), points[0]])}
            {...solidLine}
            strokeLinejoin="round"
          />
          <polyline
            points={path([
              { x: left, y: (top + bottom) / 2 },
              { x: left, y: points[0].y },
              points[0],
            ])}
            {...solidLine}
            strokeLinejoin="round"
          />
          <polyline
            points={path([
              points[1],
              { x: right, y: points[0].y },
              { x: right, y: (top + bottom) / 2 },
            ])}
            {...solidLine}
            strokeLinejoin="round"
          />
        </g>
      ))}
      {labels.width && (
        <>
          <line x1={left} y1={bottom + 4} x2={left} y2={end + 4} stroke="#d97706" />
          <line x1={right} y1={bottom + 4} x2={right} y2={end + 4} stroke="#d97706" />
          <line x1={left} y1={end} x2={right} y2={end} {...measure} />
        </>
      )}
      {marks.map(({ on, index, text }) => {
        const [from, to] =
          on === 'base'
            ? baseEdge(index)
            : [
                { x: left + index * a, y: top },
                { x: left + (index + 1) * a, y: top },
              ];
        const at = middle(from, to);
        const inside = on === 'base' ? center : { x: at.x, y: bottom };
        const distance = Math.hypot(inside.x - at.x, inside.y - at.y);
        return (
          <g key={text}>
            <line {...line(from, to)} stroke="#d97706" strokeWidth="4" strokeLinecap="round" />
            <text
              x={at.x + ((inside.x - at.x) / distance) * 11}
              y={at.y + ((inside.y - at.y) / distance) * 11}
              fill={text === '㉠' ? '#4f46e5' : '#0f172a'}
              fontSize="14"
              textAnchor="middle"
              {...labelStyle}
              strokeWidth={3}
            >
              {text}
            </text>
          </g>
        );
      })}
      {/* Next to a small base, the length moves up to stay clear of the row */}
      <Label
        text={labels.base}
        x={labeled.x - 7}
        y={Math.min(labeled.y - 2, top - 12)}
        anchor="end"
      />
      <Label text={labels.height} x={left - 7} y={(top + bottom) / 2} anchor="end" />
      <Label text={labels.width} x={(left + right) / 2} y={end} anchor="middle" />
    </>
  );
}

export function PrismDiagram({ solid, sides, size = [4, 7], labels = {}, marks = [] }: Props) {
  const isNet = solid === 'prism-net';
  const shapes: ReactNode = isNet ? (
    <Net sides={sides} size={size} labels={labels} marks={marks} />
  ) : (
    <Sketch solid={solid} sides={sides} size={size} labels={labels} />
  );
  // The name of the solid can be the answer, so it stays out of the label
  return (
    <div className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2">
      <svg
        viewBox="0 0 240 190"
        role="img"
        aria-label={isNet ? '입체도형의 전개도' : '입체도형의 겨냥도'}
        className="w-full"
      >
        {shapes}
      </svg>
      {solid !== 'pyramid' && labels.height && size[1] < flatLimit(sides, size[0]) && (
        <p className="text-center text-xs text-slate-600">
          높이가 아주 낮아서 알아보기 쉽게 실제보다 높게 그렸어요.
        </p>
      )}
    </div>
  );
}
