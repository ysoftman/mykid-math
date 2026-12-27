import type React from 'react';
import type {
  ProblemVisual,
  SymmetryFigureId,
  TriangleSideId,
  TriangleVertexId,
} from '../../types/math';
import { AxisGraphDiagram } from './AxisGraphDiagram';
import { BlockDiagram } from './BlockDiagram';
import { CircleDiagram } from './CircleDiagram';
import { CubeNetsDiagram, CuboidNetDiagram } from './CuboidNetDiagram';
import { DecimalGridDiagram } from './DecimalGridDiagram';
import { FigureDiagram } from './FigureDiagram';
import { FractionBarsDiagram } from './FractionBarsDiagram';
import { GraphDiagram } from './GraphDiagram';
import { GridMoveDiagram } from './GridMoveDiagram';
import { NumberLineDiagram } from './NumberLineDiagram';
import { ObjectsDiagram } from './ObjectsDiagram';
import { PlaceValueDiagram } from './PlaceValueDiagram';
import { PrismDiagram } from './PrismDiagram';
import { RoundSolidDiagram } from './RoundSolidDiagram';
import { ShapePatternDiagram } from './ShapePatternDiagram';

// Corners of a regular polygon around (100, cy), the first one at the top
const regularPoints = (n: number, r: number, cy: number) =>
  Array.from({ length: n }, (_, i) => {
    const turn = (2 * Math.PI * i) / n;
    return [100 + r * Math.sin(turn), cy - r * Math.cos(turn)]
      .map((v) => Number(v.toFixed(2)))
      .join(',');
  }).join(' ');

// Each fits a card of 200×180. Their lines of symmetry are counted on the picture, so a shape has to look
// like what its name says and like nothing else: the regular ones are exact, and the 평행사변형 has two
// clearly different sides and no corner near a right angle, or it would pass for a 마름모 or a 직사각형.
const SHAPE_POINTS: Record<SymmetryFigureId, string> = {
  square: '42,30 158,30 158,146 42,146',
  rectangle: '25,55 175,55 175,125 25,125',
  'equilateral-triangle': regularPoints(3, 81, 105),
  'isosceles-triangle': '100,24 150,146 50,146',
  rhombus: '100,35 175,90 100,145 25,90',
  parallelogram: '55,50 185,50 145,130 15,130',
  hexagon: regularPoints(6, 68, 90),
  trapezoid: '42,35 122,35 174,145 30,145',
};

const ShapeCard: React.FC<{ figure: SymmetryFigureId; label: string; alone: boolean }> = ({
  figure,
  label,
  alone,
}) => (
  <figure className="flex min-w-0 flex-col items-center rounded-xl border border-slate-200 bg-white px-2 py-3">
    <svg
      viewBox="0 0 200 180"
      role="img"
      aria-label={`${label} 그림`}
      className={`h-28 w-full max-w-44 ${alone ? 'tablet:h-40' : ''}`}
    >
      <polygon
        points={SHAPE_POINTS[figure]}
        fill="#cffafe"
        stroke="#0891b2"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
    <figcaption className="mt-1 text-center text-xs font-bold leading-snug text-slate-700">
      {label}
    </figcaption>
  </figure>
);

const ShapeSetDiagram: React.FC<Extract<ProblemVisual, { kind: 'shape-set' }>> = ({ shapes }) => (
  <div
    aria-label="문제에 나온 도형 그림"
    className={`mx-auto grid w-full gap-3 ${
      shapes.length === 1 ? 'max-w-xs grid-cols-1' : 'max-w-3xl grid-cols-2 sm:grid-cols-3'
    }`}
  >
    {shapes.map((shape) => (
      <ShapeCard
        key={`${shape.figure}-${shape.label}`}
        figure={shape.figure}
        label={shape.label}
        alone={shapes.length === 1}
      />
    ))}
  </div>
);

// Old wrong notes saved before lengths existed fall back to this shape
const DEFAULT_LENGTHS: [number, number, number] = [5, 6, 7];
// Old wrong notes saved before names existed say ABC and DEF in their question
const DEFAULT_NAMES: [string, string] = ['ABC', 'DEF'];

type Point = { x: number; y: number };

// A, B, C of a triangle with sides AB, BC, CA drawn to scale inside a 192×150 box, its base centered on origin
function trianglePoints(
  [ab, bc, ca]: [number, number, number],
  origin: Point,
  mirror: boolean,
): Point[] {
  const bx = (ab * ab - bc * bc + ca * ca) / (2 * ca);
  const raw = [
    { x: 0, y: 0 },
    { x: bx, y: -Math.sqrt(ab * ab - bx * bx) },
    { x: ca, y: 0 },
  ];
  const minX = Math.min(0, bx);
  const maxX = Math.max(ca, bx);
  const scale = Math.min(192 / (maxX - minX), 150 / -raw[1].y);
  return raw.map(({ x, y }) => {
    const dx = (x - (minX + maxX) / 2) * scale;
    return { x: origin.x + (mirror ? -dx : dx), y: origin.y + y * scale };
  });
}

const TRIANGLES = [
  {
    vertices: 'ABC',
    sides: ['AB', 'BC', 'CA'] as TriangleSideId[],
    mirror: false,
    fill: '#cffafe',
    stroke: '#0891b2',
  },
  {
    vertices: 'DEF',
    sides: ['DE', 'EF', 'FD'] as TriangleSideId[],
    mirror: true,
    fill: '#fef3c7',
    stroke: '#d97706',
  },
];

// Side by side from sm up; stacked on a phone, where side by side would shrink the labels too small to read
const LAYOUTS = [
  {
    viewBox: '0 0 600 260',
    // On a tablet as wide as its box, which can be narrower than the picture at a fixed height
    className:
      'mx-auto hidden h-48 min-w-[460px] max-w-3xl sm:block sm:h-56 tablet:h-auto tablet:w-full tablet:min-w-0 tablet:max-w-xl',
    origins: [
      { x: 150, y: 190 },
      { x: 450, y: 190 },
    ],
    titleGap: 55,
    // On the line of the titles: higher up it would run into the lengths of the sides that face each other
    equals: { x: 300, y: 245 },
  },
  {
    viewBox: '0 0 300 500',
    className: 'mx-auto w-full max-w-xs sm:hidden',
    origins: [
      { x: 150, y: 190 },
      { x: 150, y: 445 },
    ],
    titleGap: 40,
    equals: { x: 150, y: 257 },
  },
];

const labelStyle = {
  fontWeight: 700,
  paintOrder: 'stroke',
  stroke: 'white',
  strokeLinejoin: 'round',
  strokeWidth: 5,
  dominantBaseline: 'middle',
} as const;

const CongruentTrianglesDiagram: React.FC<
  Extract<ProblemVisual, { kind: 'congruent-triangles' }>
> = ({
  names = DEFAULT_NAMES,
  lengths = DEFAULT_LENGTHS,
  firstSides,
  secondSides = {},
  firstAngles = {},
  secondAngles = {},
}) => {
  const sideValues = { ...firstSides, ...secondSides };
  const angleValues = { ...firstAngles, ...secondAngles };

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 sm:p-4 tablet:p-2">
      {LAYOUTS.map(({ viewBox, className, origins, titleGap, equals }) => (
        <svg
          key={viewBox}
          viewBox={viewBox}
          role="img"
          aria-label={`서로 합동인 두 삼각형 ${names.join(', ')}. 변의 길이와 각의 크기`}
          className={className}
        >
          {TRIANGLES.map(({ vertices, sides, mirror, fill, stroke }, t) => {
            const origin = origins[t];
            const points = trianglePoints(lengths, origin, mirror);
            const center = {
              x: (points[0].x + points[1].x + points[2].x) / 3,
              y: (points[0].y + points[1].y + points[2].y) / 3,
            };
            // Pushes a point away from the triangle's center so labels sit outside it
            const outward = (point: Point, distance: number) => {
              const length = Math.hypot(point.x - center.x, point.y - center.y);
              return {
                x: point.x + ((point.x - center.x) / length) * distance,
                y: point.y + ((point.y - center.y) / length) * distance,
              };
            };

            return (
              <g key={vertices}>
                <polygon
                  points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                {points.map((point, index) => {
                  const { x, y } = outward(point, 16);
                  return (
                    <text
                      key={vertices[index]}
                      x={x}
                      y={y}
                      fill="#0f172a"
                      fontSize="17"
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      {names[t][index]}
                    </text>
                  );
                })}
                {points.map((point, index) => {
                  const value = angleValues[vertices[index] as TriangleVertexId];
                  if (!value) return null;
                  // Unit vectors along the two sides meeting at this corner
                  const [u, v] = [points[(index + 1) % 3], points[(index + 2) % 3]].map((other) => {
                    const length = Math.hypot(other.x - point.x, other.y - point.y);
                    return { x: (other.x - point.x) / length, y: (other.y - point.y) / length };
                  });
                  const angle = Math.acos(u.x * v.x + u.y * v.y);
                  // Along the bisector, just far enough in that a label such as "85°" (24 × 14) clears both sides
                  const reach = Math.max(
                    ...[u, v].map((side) => 12 * Math.abs(side.y) + 7 * Math.abs(side.x) + 4.5),
                  );
                  const distance = Math.max(24, reach / Math.sin(angle / 2));
                  const bisector = Math.hypot(u.x + v.x, u.y + v.y);
                  return (
                    <text
                      key={`angle-${vertices[index]}`}
                      x={point.x + ((u.x + v.x) / bisector) * distance}
                      y={point.y + ((u.y + v.y) / bisector) * distance}
                      fill={value === '?' ? '#4f46e5' : '#0f172a'}
                      fontSize={value === '?' ? 16 : 14}
                      className={value === '?' ? undefined : 'tablet:text-[15px]'}
                      textAnchor="middle"
                      {...labelStyle}
                    >
                      {value}
                    </text>
                  );
                })}
                {sides.map((side, index) => {
                  const value = sideValues[side];
                  if (!value) return null;
                  const from = points[index];
                  const to = points[(index + 1) % 3];
                  const dx = to.x - from.x;
                  const dy = to.y - from.y;
                  const length = Math.hypot(dx, dy);
                  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
                  // Normal of the side, flipped to point away from the triangle
                  let normalX = -dy / length;
                  let normalY = dx / length;
                  if (normalX * (middle.x - center.x) + normalY * (middle.y - center.y) < 0) {
                    normalX *= -1;
                    normalY *= -1;
                  }

                  return (
                    <text
                      key={side}
                      x={middle.x + normalX * 14}
                      y={middle.y + normalY * 14}
                      fill={value === '?' ? '#4f46e5' : '#0f172a'}
                      fontSize={value === '?' ? 18 : 15}
                      textAnchor={normalX > 0.35 ? 'start' : normalX < -0.35 ? 'end' : 'middle'}
                      {...labelStyle}
                    >
                      {value}
                    </text>
                  );
                })}
                <text
                  x={origin.x}
                  y={origin.y + titleGap}
                  fill="#475569"
                  fontSize="15"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  삼각형 {names[t]}
                </text>
              </g>
            );
          })}
          <text
            x={equals.x}
            y={equals.y}
            fill="#4f46e5"
            fontSize="21"
            fontWeight="700"
            textAnchor="middle"
          >
            합동
          </text>
        </svg>
      ))}
    </div>
  );
};

// Each edge is drawn at least this share of the longest so a 10 × 2 × 2 box still reads as a box
const MIN_EDGE_RATIO = 0.4;
// Depth recedes up and to the right at 45°, shortened to half like a textbook sketch
const DEPTH_SLANT = 0.5 * Math.SQRT1_2;
// Room kept beside the sketch for a label of up to four characters such as "20cm", more for each one beyond
const labelRoom = (text = '') => 50 + Math.max(0, text.length - 4) * 12;

const CuboidDiagram: React.FC<Extract<ProblemVisual, { kind: 'cuboid' }>> = ({
  size,
  labels = {},
  highlight,
}) => {
  const longest = Math.max(...size);
  const [w, d, h] = size.map((edge) => Math.max(edge, longest * MIN_EDGE_RATIO));
  const slant = d * DEPTH_SLANT;
  const start = labelRoom(labels.height);
  const room = 240 - start - labelRoom(labels.depth);
  const scale = Math.min(room / (w + slant), 130 / (h + slant));
  const left = start + (room - (w + slant) * scale) / 2;
  const bottom = 190 - (190 - (h + slant) * scale) / 2;
  // f = front face, b = back face; each bottom-left, bottom-right, top-right, top-left
  const corner = (x: number, y: number, back: boolean): Point => ({
    x: left + (x + (back ? slant : 0)) * scale,
    y: bottom - (y + (back ? slant : 0)) * scale,
  });
  const f = [corner(0, 0, false), corner(w, 0, false), corner(w, h, false), corner(0, h, false)];
  const b = [corner(0, 0, true), corner(w, 0, true), corner(w, h, true), corner(0, h, true)];
  const path = (points: Point[]) => points.map(({ x, y }) => `${x},${y}`).join(' ');
  const line = (from: Point, to: Point) => ({ x1: from.x, y1: from.y, x2: to.x, y2: to.y });
  const faces = [
    { points: f, fill: '#ede9fe' },
    { points: [f[3], f[2], b[2], b[3]], fill: '#f5f3ff' },
    { points: [f[1], b[1], b[2], f[2]], fill: '#ddd6fe' },
  ];
  // The back-bottom-left corner is the one hidden from view, so its three edges are dashed
  const hidden = [line(b[0], b[1]), line(b[0], b[3]), line(b[0], f[0])];
  const visible = [
    line(f[0], f[1]),
    line(f[1], f[2]),
    line(f[2], f[3]),
    line(f[3], f[0]),
    line(f[3], b[3]),
    line(b[3], b[2]),
    line(b[2], f[2]),
    line(f[1], b[1]),
    line(b[1], b[2]),
  ];
  const marked = {
    top: [f[3], f[2], b[2], b[3]],
    bottom: [f[0], f[1], b[1], b[0]],
  };
  const edgeLabels = [
    { text: labels.width, x: (f[0].x + f[1].x) / 2, y: f[0].y + 16, anchor: 'middle' },
    {
      text: labels.depth,
      x: (f[1].x + b[1].x) / 2 + 8,
      y: (f[1].y + b[1].y) / 2 + 6,
      anchor: 'start',
    },
    { text: labels.height, x: f[0].x - 8, y: (f[0].y + f[3].y) / 2, anchor: 'end' },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2">
      <svg viewBox="0 0 240 190" role="img" aria-label="입체도형의 겨냥도" className="w-full">
        {faces.map(({ points, fill }) => (
          <polygon key={fill} points={path(points)} fill={fill} />
        ))}
        {(highlight === 'top' || highlight === 'bottom') && (
          <polygon points={path(marked[highlight])} fill="#fbbf24" fillOpacity="0.55" />
        )}
        {hidden.map((edge, i) => (
          <line key={i} {...edge} stroke="#7c3aed" strokeWidth="2" strokeDasharray="5 4" />
        ))}
        {visible.map((edge, i) => (
          <line key={i} {...edge} stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" />
        ))}
        {highlight === 'vertex' && (
          <circle cx={f[2].x} cy={f[2].y} r="7" fill="#f59e0b" stroke="white" strokeWidth="2" />
        )}
        {edgeLabels.map(
          ({ text, x, y, anchor }) =>
            text && (
              <text
                key={anchor}
                x={x}
                y={y}
                fill={text === '?' ? '#4f46e5' : '#0f172a'}
                fontSize={text === '?' ? 18 : 15}
                textAnchor={anchor}
                {...labelStyle}
              >
                {text}
              </text>
            ),
        )}
      </svg>
    </div>
  );
};

export const ProblemDiagram: React.FC<{ visual: ProblemVisual }> = ({ visual }) => {
  if (visual.kind === 'shape-set') return <ShapeSetDiagram {...visual} />;
  if (visual.kind === 'cuboid') return <CuboidDiagram {...visual} />;
  if (visual.kind === 'ratio-graph') return <GraphDiagram {...visual} />;
  if (visual.kind === 'band-graphs')
    return (
      <div className="space-y-2">
        {visual.bands.map((band) => (
          <GraphDiagram key={band.title} kind="ratio-graph" type="band" {...band} />
        ))}
      </div>
    );
  if (visual.kind === 'block-stack') return <BlockDiagram {...visual} />;
  if (visual.kind === 'round-solid') return <RoundSolidDiagram {...visual} />;
  if (visual.kind === 'objects') return <ObjectsDiagram {...visual} />;
  if (visual.kind === 'number-line') return <NumberLineDiagram {...visual} />;
  if (visual.kind === 'prism') return <PrismDiagram {...visual} />;
  if (visual.kind === 'circle') return <CircleDiagram {...visual} />;
  if (visual.kind === 'cuboid-net') return <CuboidNetDiagram {...visual} />;
  if (visual.kind === 'cube-nets') return <CubeNetsDiagram {...visual} />;
  if (visual.kind === 'figure') return <FigureDiagram {...visual} />;
  if (visual.kind === 'axis-graph') return <AxisGraphDiagram {...visual} />;
  if (visual.kind === 'grid-move') return <GridMoveDiagram {...visual} />;
  if (visual.kind === 'shape-pattern') return <ShapePatternDiagram {...visual} />;
  if (visual.kind === 'place-value') return <PlaceValueDiagram {...visual} />;
  if (visual.kind === 'fraction-bars') return <FractionBarsDiagram {...visual} />;
  if (visual.kind === 'decimal-grid') return <DecimalGridDiagram {...visual} />;
  return <CongruentTrianglesDiagram {...visual} />;
};
