import type { ProblemVisual } from '../../types/math';
import {
  NET_FACES,
  NET_FOLDS,
  NET_MIN_RATIO,
  type NetFace,
  type NetSide,
  netLayout,
} from '../../utils/problemGenerators/solids';

type Props = Extract<ProblemVisual, { kind: 'cuboid-net' }> & {
  // Face colors and taps, used by the lab only
  fills?: Partial<Record<NetFace, string>>;
  onSelect?: (face: NetFace) => void;
};
type Rect = { x: number; y: number; width: number; height: number };

const WIDTH = 280;
const HEIGHT = 200;

const labelStyle = {
  fontWeight: 700,
  paintOrder: 'stroke',
  stroke: 'white',
  strokeLinejoin: 'round',
  strokeWidth: 5,
  dominantBaseline: 'middle',
} as const;

function sideLine({ x, y, width, height }: Rect, side: NetSide) {
  const x2 = x + width;
  const y2 = y + height;
  if (side === 'top') return { x1: x, y1: y, x2, y2: y };
  if (side === 'bottom') return { x1: x, y1: y2, x2, y2 };
  if (side === 'left') return { x1: x, y1: y, x2: x, y2 };
  return { x1: x2, y1: y, x2, y2 };
}

// Text just outside the middle of one side of a face
function SideLabel({ rect, side, text }: { rect: Rect; side: NetSide; text?: string }) {
  if (!text) return null;
  const { x1, y1, x2, y2 } = sideLine(rect, side);
  const dx = side === 'left' ? -8 : side === 'right' ? 8 : 0;
  const dy = side === 'top' ? -13 : side === 'bottom' ? 14 : 0;
  return (
    <text
      x={(x1 + x2) / 2 + dx}
      y={(y1 + y2) / 2 + dy}
      fill={text === '?' ? '#4f46e5' : '#0f172a'}
      fontSize={text === '?' ? 18 : 15}
      textAnchor={side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle'}
      {...labelStyle}
    >
      {text}
    </text>
  );
}

// Shown when the net (and the sketch, which has the same limit) cannot be drawn to scale
export function ShortEdgeNote({ size }: Pick<Props, 'size'>) {
  if (Math.min(...size) >= Math.max(...size) * NET_MIN_RATIO) return null;
  return (
    <p className="text-center text-xs text-slate-600">
      아주 짧은 변은 알아보기 쉽게 실제보다 길게 그렸어요.
    </p>
  );
}

export function CuboidNetDiagram({
  size,
  labels = {},
  letters,
  mark,
  fills = {},
  onSelect,
}: Props) {
  const longest = Math.max(...size);
  const [w, d, h] = size.map((edge) => Math.max(edge, longest * NET_MIN_RATIO));
  const scale = Math.min(208 / ((w + d) * 2), 152 / (d * 2 + h));
  // The length labels sit on the left, so the drawing moves right to make room
  const left = (WIDTH - (w + d) * 2 * scale) / 2 + (labels.depth || labels.height ? 12 : 0);
  const top = (HEIGHT - (d * 2 + h) * scale) / 2;
  const faces = netLayout([w * scale, d * scale, h * scale]);
  for (const face of NET_FACES) {
    faces[face].x += left;
    faces[face].y += top;
  }
  const { top: upper, left: first, back: last, bottom: lower } = faces;
  const outline = [
    [upper.x, upper.y],
    [upper.x + upper.width, upper.y],
    [upper.x + upper.width, last.y],
    [last.x + last.width, last.y],
    [last.x + last.width, lower.y],
    [lower.x + lower.width, lower.y],
    [lower.x + lower.width, lower.y + lower.height],
    [lower.x, lower.y + lower.height],
    [lower.x, lower.y],
    [first.x, lower.y],
    [first.x, first.y],
    [upper.x, first.y],
  ];
  const name = size.every((edge) => edge === size[0]) ? '정육면체' : '직육면체';

  return (
    <div className="mx-auto w-full max-w-sm rounded-xl border border-slate-200 bg-white p-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${name}의 전개도`}
        className="w-full"
      >
        {NET_FACES.map((face) => (
          <rect
            key={face}
            {...faces[face]}
            fill={fills[face] ?? '#ede9fe'}
            onClick={onSelect && (() => onSelect(face))}
            className={onSelect && 'cursor-pointer'}
          />
        ))}
        {NET_FOLDS.map(([face, side]) => (
          <line
            key={`${face}-${side}`}
            {...sideLine(faces[face], side)}
            stroke="#7c3aed"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        ))}
        <polygon
          points={outline.map((point) => point.join(',')).join(' ')}
          fill="none"
          stroke="#7c3aed"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {letters &&
          NET_FACES.map((face, i) => (
            <text
              key={face}
              x={faces[face].x + faces[face].width / 2}
              y={faces[face].y + faces[face].height / 2}
              fill="#4c1d95"
              fontSize="16"
              fontWeight="700"
              textAnchor="middle"
              dominantBaseline="central"
              pointerEvents="none"
            >
              {letters[i]}
            </text>
          ))}
        <SideLabel rect={lower} side="bottom" text={labels.width} />
        <SideLabel rect={upper} side="left" text={labels.depth} />
        <SideLabel rect={first} side="left" text={labels.height} />
        {mark && (
          <>
            <line
              {...sideLine(faces[mark.face], mark.side)}
              stroke="#f59e0b"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <SideLabel rect={faces[mark.face]} side={mark.side} text={mark.text} />
          </>
        )}
      </svg>
    </div>
  );
}

const CELL = 24;
const PAD = 3;

export function CubeNetsDiagram({ nets }: Extract<ProblemVisual, { kind: 'cube-nets' }>) {
  // One frame for all, so the squares are the same size in every picture
  const cols = Math.max(...nets.flat().map(([, col]) => col)) + 1;
  const rows = Math.max(...nets.flat().map(([row]) => row)) + 1;
  return (
    <div
      className={`mx-auto grid w-full max-w-xl gap-2 sm:gap-3 ${
        nets.length === 4 ? 'grid-cols-2 sm:grid-cols-4 tablet:grid-cols-2' : 'grid-cols-3'
      }`}
    >
      {nets.map((net, i) => {
        const has = (row: number, col: number) => net.some(([r, c]) => r === row && c === col);
        const dx = PAD + ((cols - 1 - Math.max(...net.map(([, col]) => col))) * CELL) / 2;
        const dy = PAD + ((rows - 1 - Math.max(...net.map(([row]) => row))) * CELL) / 2;
        const number = '①②③④⑤'[i];
        return (
          <figure
            key={number}
            // Four in a row would be as small as on a phone, so a tablet shows two rows, with the
            // number beside the picture to keep them low
            className={`flex min-w-0 flex-col items-center rounded-xl border border-slate-200 bg-white p-2 ${
              nets.length === 4 ? 'tablet:flex-row-reverse tablet:px-4' : ''
            }`}
          >
            <svg
              viewBox={`0 0 ${cols * CELL + PAD * 2} ${rows * CELL + PAD * 2}`}
              role="img"
              aria-label={`${number}번 그림, 정사각형 ${net.length}개를 이어 붙인 모양`}
              className={`h-28 w-full ${nets.length === 4 ? 'tablet:h-32' : 'tablet:h-36'}`}
            >
              {net.map(([row, col]) => (
                <rect
                  key={`${row}-${col}`}
                  x={dx + col * CELL}
                  y={dy + row * CELL}
                  width={CELL}
                  height={CELL}
                  fill="#ede9fe"
                />
              ))}
              {/* Folds first, so the outline covers their ends */}
              {[true, false].flatMap((fold) =>
                net.flatMap(([row, col]) =>
                  (
                    [
                      ['top', -1, 0],
                      ['right', 0, 1],
                      ['bottom', 1, 0],
                      ['left', 0, -1],
                    ] as const
                  ).map(([side, r, c]) => {
                    if (has(row + r, col + c) !== fold) return null;
                    // The neighbor on the right or below draws the same fold
                    if (fold && (side === 'right' || side === 'bottom')) return null;
                    const cell = {
                      x: dx + col * CELL,
                      y: dy + row * CELL,
                      width: CELL,
                      height: CELL,
                    };
                    return (
                      <line
                        key={`${row}-${col}-${side}`}
                        {...sideLine(cell, side)}
                        stroke="#7c3aed"
                        strokeWidth={fold ? 1.5 : 2.5}
                        strokeDasharray={fold ? '4 3' : undefined}
                        strokeLinecap={fold ? undefined : 'round'}
                      />
                    );
                  }),
                ),
              )}
            </svg>
            <figcaption className="mt-1 text-sm font-bold text-slate-700 tablet:text-lg">
              {number}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
