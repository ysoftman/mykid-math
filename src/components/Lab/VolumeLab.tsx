import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type Size = [width: number, depth: number, height: number];
type Labels = [width: string, depth: string, height: string];

const MAX_EDGE = 10;
// Depth recedes up and to the right at 45°, shortened to half like a textbook sketch
const SLANT = 0.5 * Math.SQRT1_2;
const INK = '#9a3412';
const WOOD = { top: '#ffedd5', front: '#fdba74', side: '#fb923c' };

// Each pair of congruent faces keeps one color in the sketch, the net and the cards
const PAIRS = [
  { name: '위와 아래', edges: ['가로', '세로'], fill: '#bae6fd' },
  { name: '앞과 뒤', edges: ['가로', '높이'], fill: '#fde68a' },
  { name: '양쪽 옆', edges: ['세로', '높이'], fill: '#fbcfe8' },
];
const PAIR_FILLS = { top: PAIRS[0].fill, front: PAIRS[1].fill, side: PAIRS[2].fill };

const TILE_EDGES = [50, 20, 10, 1];

const textStyle = { fill: '#0f172a', fontSize: 14, fontWeight: 700 } as const;

// A box filled with unit cubes up to `floors`. Only the three visible faces are drawn, with every grid
// line in one path, so a 10 × 10 × 10 box costs the same few elements as a 1 × 1 × 1 box.
export function BoxSketch({
  size: [w, d, h],
  floors = h,
  grid = true,
  colors = WOOD,
  labels,
  maxUnit = 34,
  active,
  title,
}: {
  size: Size;
  floors?: number;
  grid?: boolean;
  colors?: typeof WOOD;
  labels: Labels;
  // Largest drawn edge of one unit, so a small box looks small
  maxUnit?: number;
  // Index in PAIRS of the faces to stress
  active?: number | null;
  title: string;
}) {
  const unit = Math.min(maxUnit, 200 / (w + d * SLANT), 180 / (h + d * SLANT));
  const left = 52 + (200 - (w + d * SLANT) * unit) / 2;
  const bottom = 194 - (180 - (h + d * SLANT) * unit) / 2;
  const at = (x: number, y: number, z: number) =>
    `${(left + (x + y * SLANT) * unit).toFixed(1)} ${(bottom - (z + y * SLANT) * unit).toFixed(1)}`;
  const face = (...points: string[]) => `M${points.join('L')}Z`;
  const line = (from: string, to: string) => `M${from}L${to}`;
  const upTo = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
  const faces = [
    {
      key: 'top',
      pair: 0,
      fill: colors.top,
      d: face(at(0, 0, floors), at(w, 0, floors), at(w, d, floors), at(0, d, floors)),
    },
    {
      key: 'front',
      pair: 1,
      fill: colors.front,
      d: face(at(0, 0, 0), at(w, 0, 0), at(w, 0, floors), at(0, 0, floors)),
    },
    {
      key: 'side',
      pair: 2,
      fill: colors.side,
      d: face(at(w, 0, 0), at(w, d, 0), at(w, d, floors), at(w, 0, floors)),
    },
  ];
  const lines = [
    ...upTo(w).flatMap((x) => [
      line(at(x, 0, 0), at(x, 0, floors)),
      line(at(x, 0, floors), at(x, d, floors)),
    ]),
    ...upTo(d).flatMap((y) => [
      line(at(w, y, 0), at(w, y, floors)),
      line(at(0, y, floors), at(w, y, floors)),
    ]),
    ...upTo(floors).flatMap((z) => [
      line(at(0, 0, z), at(w, 0, z)),
      line(at(w, 0, z), at(w, d, z)),
    ]),
  ];
  // The part of the box still to be filled. Each edge is drawn once: dashes drawn twice fill each other's gaps
  const empty = [
    line(at(0, 0, floors), at(0, 0, h)),
    line(at(w, 0, floors), at(w, 0, h)),
    line(at(w, d, floors), at(w, d, h)),
    line(at(0, 0, h), at(w, 0, h)),
    line(at(w, 0, h), at(w, d, h)),
    line(at(0, d, h), at(w, d, h)),
    line(at(0, 0, h), at(0, d, h)),
  ];
  const span = { x: left + (w * unit) / 2, z: bottom - (h * unit) / 2 };

  return (
    <svg viewBox="0 0 300 220" role="img" aria-label={title} className="mx-auto w-full max-w-sm">
      {faces.map(({ key, pair, fill, d: path }) => (
        <path
          key={key}
          d={path}
          fill={fill}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
          opacity={active == null || active === pair ? 1 : 0.25}
        />
      ))}
      {grid && <path d={lines.join('')} stroke={INK} strokeWidth="1" fill="none" />}
      {floors < h && (
        <path
          d={empty.join('')}
          stroke="#64748b"
          strokeWidth="1.5"
          strokeDasharray="5 4"
          fill="none"
        />
      )}
      <text x={span.x} y={bottom + 19} textAnchor="middle" {...textStyle}>
        {labels[0]}
      </text>
      <text
        x={left + (w + (d * SLANT) / 2) * unit + 7}
        y={bottom - ((d * SLANT) / 2) * unit + 12}
        {...textStyle}
      >
        {labels[1]}
      </text>
      <text x={left - 7} y={span.z + 5} textAnchor="end" {...textStyle}>
        {labels[2]}
      </text>
    </svg>
  );
}

// The box unfolded into a cross: the four side faces in a row, 밑면 above and below the front face
export function PairNet({ size: [w, d, h], active }: { size: Size; active?: number | null }) {
  const unit = Math.min(30, 256 / (2 * (w + d)), 200 / (2 * d + h));
  const left = 48 + (256 - 2 * (w + d) * unit) / 2;
  const top = 8 + (200 - (2 * d + h) * unit) / 2;
  const faces = [
    { name: '위', pair: 0, x: d, y: 0, width: w, height: d },
    { name: '옆', pair: 2, x: 0, y: d, width: d, height: h },
    { name: '앞', pair: 1, x: d, y: d, width: w, height: h },
    { name: '옆', pair: 2, x: d + w, y: d, width: d, height: h },
    { name: '뒤', pair: 1, x: 2 * d + w, y: d, width: w, height: h },
    { name: '아래', pair: 0, x: d, y: d + h, width: w, height: d },
  ].map((face) => ({
    ...face,
    fits: face.height * unit >= 15 && face.width * unit >= face.name.length * 15,
  }));
  const at = (x: number, y: number) => `${left + x * unit} ${top + y * unit}`;
  const cuts = [
    at(d, 0),
    at(d + w, 0),
    at(d + w, d),
    at(2 * (d + w), d),
    at(2 * (d + w), d + h),
    at(d + w, d + h),
    at(d + w, 2 * d + h),
    at(d, 2 * d + h),
    at(d, d + h),
    at(0, d + h),
    at(0, d),
    at(d, d),
  ];
  const folds = [
    [at(d, d), at(d + w, d)],
    [at(d, d + h), at(d + w, d + h)],
    [at(d, d), at(d, d + h)],
    [at(d + w, d), at(d + w, d + h)],
    [at(2 * d + w, d), at(2 * d + w, d + h)],
  ];
  return (
    <>
      <svg
        viewBox="0 0 312 236"
        role="img"
        aria-label={`가로 ${w}cm, 세로 ${d}cm, 높이 ${h}cm인 상자의 전개도. 마주 보는 면끼리 같은 색`}
        className="mx-auto w-full max-w-sm"
      >
        {faces.map(({ name, pair, x, y, width, height, fits }) => {
          const middle = top + (y + height / 2) * unit + 5;
          return (
            <g key={`${x}-${y}`} opacity={active == null || active === pair ? 1 : 0.25}>
              <rect
                x={left + x * unit}
                y={top + y * unit}
                width={width * unit}
                height={height * unit}
                fill={PAIRS[pair].fill}
              />
              {fits ? (
                <text
                  x={left + (x + width / 2) * unit}
                  y={middle}
                  textAnchor="middle"
                  {...textStyle}
                >
                  {name}
                </text>
              ) : (
                // Beside 위 and 아래 the paper is empty, so a name too big for the face goes there, clear of the row
                y !== d && (
                  <text
                    x={left + (x + width) * unit + 6}
                    y={
                      y === 0
                        ? Math.min(middle, top + d * unit - 4)
                        : Math.max(middle, top + y * unit + 15)
                    }
                    {...textStyle}
                  >
                    {name}
                  </text>
                )
              )}
            </g>
          );
        })}
        <path
          d={folds.map((ends) => `M${ends.join('L')}`).join('')}
          stroke={INK}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <path
          d={`M${cuts.join('L')}Z`}
          fill="none"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text
          x={left + (d + w / 2) * unit}
          y={top + (2 * d + h) * unit + 18}
          textAnchor="middle"
          {...textStyle}
        >
          {w}cm
        </text>
        <text x={left + d * unit - 7} y={top + (d * unit) / 2 + 2} textAnchor="end" {...textStyle}>
          {d}cm
        </text>
        <text x={left - 7} y={top + (d + h / 2) * unit + 5} textAnchor="end" {...textStyle}>
          {h}cm
        </text>
      </svg>
      {/* 앞 has a face on every side, so there is no empty place next to it for its name */}
      {faces.some(({ y, fits }) => y === d && !fits) && (
        <p className="mt-1 text-center text-xs text-slate-600">
          가운데 줄은 왼쪽부터 옆, 앞, 옆, 뒤예요.
        </p>
      )}
    </>
  );
}

export function VolumeLab() {
  const [isCube, setIsCube] = useState(false);
  const [edges, setEdges] = useState<Size>([5, 3, 4]);
  const [floors, setFloors] = useState(4);
  const [pair, setPair] = useState<number | null>(null);
  const [tile, setTile] = useState(50);
  const [cubicMeters, setCubicMeters] = useState(2);

  const size: Size = isCube ? [edges[0], edges[0], edges[0]] : edges;
  const [a, b, c] = size;
  const floor = a * b;
  const volume = floor * c;
  const areas = [a * b, a * c, b * c];
  const surface = 2 * (areas[0] + areas[1] + areas[2]);
  const around = 2 * (a + b);
  const lengths: Labels = [`${a}cm`, `${b}cm`, `${c}cm`];
  const perEdge = 100 / tile;

  const changeEdge = (index: number, value: number) => {
    const next = edges.map((edge, i) => (i === index ? value : edge)) as Size;
    setEdges(next);
    setFloors(isCube ? next[0] : next[2]);
  };

  const slider = (label: string, index: number) => (
    <label key={label} className="block rounded-xl border border-orange-100 bg-orange-50/60 p-3">
      <span className="flex justify-between text-xs font-bold text-orange-900">
        {label}
        <span>{edges[index]}cm</span>
      </span>
      <input
        type="range"
        min="1"
        max={MAX_EDGE}
        value={edges[index]}
        onChange={(e) => changeEdge(index, Number(e.target.value))}
        className="mt-1 w-full cursor-pointer accent-orange-700"
      />
    </label>
  );
  const sliders = (display: string) => (
    <div className={`${display} gap-3 ${isCube ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
      {isCube
        ? slider('한 모서리', 0)
        : ['가로', '세로', '높이'].map((label, i) => slider(label, i))}
    </div>
  );
  const choice = (selected: boolean) =>
    `rounded-xl py-2 text-sm font-bold transition-colors ${
      selected
        ? 'bg-orange-700 text-white shadow-sm'
        : 'text-slate-600 hover:bg-white hover:text-slate-900'
    }`;
  const stepButton =
    'rounded-xl bg-orange-700 px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-orange-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500';

  return (
    <section className="space-y-5 rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
            <img
              src={GAME_ASSETS.topicVolume}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />
            부피와 겉넓이 실험실
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            쌓기나무를 층층이 채워 부피를 구하고, 상자를 펼쳐 겉넓이를 구해 봐요.
          </p>
        </div>
        <div
          role="group"
          aria-label="도형 선택"
          className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
        >
          {(
            [
              [false, '직육면체', 'soPrism'],
              [true, '정육면체', 'soCube'],
            ] as const
          ).map(([cube, label, icon]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setFloors(cube ? edges[0] : edges[2]);
                setIsCube(cube);
              }}
              aria-pressed={isCube === cube}
              className={`flex items-center gap-1.5 px-3 ${choice(isCube === cube)}`}
            >
              <GameIcon name={icon} className="h-6 w-6" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {isCube ? (
        <LabConcept
          points={[
            '정육면체는 가로, 세로, 높이가 모두 같은 직육면체예요.',
            '부피는 한 모서리를 세 번 곱해서 구해요.',
            '겉넓이는 똑같은 정사각형 면 6개의 넓이를 더한 값이에요.',
          ]}
          example="한 모서리가 3cm인 정육면체: 부피 3 × 3 × 3 = 27cm³, 겉넓이 3 × 3 × 6 = 54cm²"
        />
      ) : (
        <LabConcept
          points={[
            '부피는 1cm³ 쌓기나무가 몇 개 들어가는지를 나타내요.',
            '한 층의 개수(가로 × 세로)에 층수(높이)를 곱하면 부피예요.',
            '겉넓이는 여섯 면의 넓이를 모두 더한 값이에요.',
          ]}
          example="가로 2cm, 세로 3cm, 높이 4cm인 상자의 부피: 2 × 3 × 4 = 24cm³"
        />
      )}

      <LabGuide />

      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <GameIcon name="soWire" className="h-7 w-7" />
          모서리 길이를 바꿔 보세요. 아래 부피와 겉넓이가 함께 바뀌어요
        </p>
        {sliders('grid')}
      </div>

      <div className="space-y-3 rounded-xl border border-orange-100 bg-orange-50 p-4">
        <h4 className="font-extrabold text-orange-950">부피: 1cm³ 쌓기나무로 채우기</h4>
        <p className="text-sm leading-relaxed text-orange-950">
          한 모서리가 1cm인 정육면체의 부피를 1cm³라 쓰고, 1 세제곱센티미터라고 읽어요. 부피는 1cm³
          쌓기나무가 몇 개 들어가는지로 나타내요.
        </p>
        <div className="rounded-xl border border-slate-200 bg-white p-2">
          <BoxSketch
            size={size}
            floors={floors}
            labels={lengths}
            title={`가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 상자에 쌓기나무를 ${floors}층까지 채운 그림`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={floors <= 1}
            onClick={() => setFloors(floors - 1)}
            className={stepButton}
          >
            한 층 빼기
          </button>
          <span className="order-first w-full text-center text-sm font-black text-orange-950 sm:order-none sm:w-auto">
            {c}층 중 {floors}층
          </span>
          <button
            type="button"
            disabled={floors >= c}
            onClick={() => setFloors(floors + 1)}
            className={stepButton}
          >
            한 층 쌓기
          </button>
        </div>
        <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <div className="text-xs text-slate-300">한 층에 놓인 쌓기나무</div>
              <div className="font-bold text-orange-200">
                {a} × {b} = {floor}개
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-300">{floors}층까지 쌓은 쌓기나무</div>
              <div className="font-bold text-orange-200">
                {floor} × {floors} = {floor * floors}개
              </div>
            </div>
          </div>
          <div className="mt-3 border-t border-slate-700 pt-3 text-xs text-slate-300">
            {isCube ? (
              // On a phone the line is too long; it breaks after the equals sign, not inside the product
              <>
                정육면체의 부피 ={' '}
                <span className="inline-block">한 모서리 × 한 모서리 × 한 모서리</span>
              </>
            ) : (
              '직육면체의 부피 = 가로 × 세로 × 높이 = 밑면의 넓이 × 높이'
            )}
          </div>
          <div className="mt-1 text-xl font-black text-orange-300 sm:text-2xl">
            {a} × {b} × {c} = {volume}cm³
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-orange-100 bg-orange-50 p-4">
        <h4 className="font-extrabold text-orange-950">겉넓이: 여섯 면을 펼쳐 더하기</h4>
        <p className="text-sm leading-relaxed text-orange-950">
          겉넓이는 여섯 면의 넓이를 모두 더한 값이에요. 마주 보는 면끼리는 합동(모양과 크기가{' '}
          {/* The word joiner keeps the line from breaking between the bracket and 이라 */}
          {'같음)\u2060이라'} 같은 색 면이 2개씩 3쌍 있어요. 아래 카드를 누르면 그 쌍만 또렷해져요.
        </p>
        {/* On a tablet the sliders above are more than a screen away from these two pictures */}
        {sliders('hidden tablet:grid')}
        {/* Side by side on the smallest tablet, the names on the faces would be too small to read */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 tablet:max-[800px]:grid-cols-1">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-2">
            <BoxSketch
              size={size}
              grid={false}
              colors={PAIR_FILLS}
              labels={lengths}
              active={pair}
              title={`가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 상자의 겨냥도`}
            />
          </div>
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-2">
            <PairNet size={size} active={pair} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PAIRS.map(({ name, edges: names, fill }, i) => {
            const [m, n] = [
              [a, b],
              [a, c],
              [b, c],
            ][i];
            return (
              <button
                key={name}
                type="button"
                aria-pressed={pair === i}
                onClick={() => setPair(pair === i ? null : i)}
                style={{ backgroundColor: fill }}
                className={`rounded-xl border-2 p-2 text-center text-slate-900 ${
                  pair === i ? 'border-orange-800' : 'border-transparent'
                }`}
              >
                <span className="block text-sm font-black">{name}</span>
                <span className="block text-xs">
                  {isCube ? '한 모서리 × 한 모서리' : names.join(' × ')}
                </span>
                <span className="block text-sm font-bold">
                  {m} × {n} = {areas[i]}cm²
                </span>
              </button>
            );
          })}
        </div>
        <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
          <div className="text-xs text-slate-300">
            {isCube
              ? '정육면체의 겉넓이 = 한 면의 넓이 × 6'
              : '직육면체의 겉넓이 = 한 꼭짓점에서 만나는 세 면의 넓이의 합 × 2'}
          </div>
          {/* The longest sum, (100 + 100 + 100) × 2, has to fit a phone in one piece, so that the line
              breaks before the equals sign and not inside the sum */}
          <div className="mt-1 text-lg font-black text-orange-300 sm:text-2xl">
            <span className="inline-block">
              {isCube ? `${a} × ${a} × 6` : `(${areas.join(' + ')}) × 2`}
            </span>{' '}
            <span className="inline-block">= {surface}cm²</span>
          </div>
          <div className="mt-3 grid gap-2 border-t border-slate-700 pt-3 text-sm sm:grid-cols-2 tablet:grid-cols-[auto_auto]">
            <div>
              <div className="text-xs text-slate-300">옆면의 넓이 = 밑면의 둘레 × 높이</div>
              <div className="font-bold text-orange-200">
                {around} × {c} = {around * c}cm²
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-300">
                겉넓이 = 한 밑면의 넓이 × 2 + 옆면의 넓이
              </div>
              <div className="font-bold text-orange-200">
                {floor} × 2 + {around * c} = {surface}cm²
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-orange-100 bg-orange-50 p-4">
        <h4 className="font-extrabold text-orange-950">1m³는 1cm³가 몇 개일까요?</h4>
        <p className="text-sm leading-relaxed text-orange-950">
          한 모서리가 1m인 정육면체의 부피를 1m³라 쓰고, 1 세제곱미터라고 읽어요. 이 상자를 더 작은
          정육면체로 채워 보세요.
        </p>
        <div
          role="group"
          aria-label="작은 정육면체의 한 모서리 선택"
          className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
        >
          {TILE_EDGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={tile === value}
              onClick={() => setTile(value)}
              className={choice(tile === value)}
            >
              {value}cm
            </button>
          ))}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-2">
          <BoxSketch
            size={Array(3).fill(Math.min(perEdge, 10)) as Size}
            labels={['1m', '1m', '1m']}
            maxUnit={Number.POSITIVE_INFINITY}
            title={`한 모서리가 1m인 정육면체를 한 모서리가 ${tile}cm인 정육면체로 채운 그림`}
          />
          {perEdge > 10 && (
            <p className="mt-1 text-center text-xs text-slate-500">
              1cm마다 선을 그으면 너무 촘촘해서 10cm마다 선을 그었어요.
            </p>
          )}
        </div>
        <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
          <div className="text-xs text-slate-300">
            1m = 100cm라서 한 모서리에 100 ÷ {tile} = {perEdge}개
          </div>
          <div className="mt-1 text-lg font-black text-orange-300 sm:text-2xl">
            {perEdge} × {perEdge} × {perEdge} = {perEdge ** 3}개
          </div>
          <div className="mt-3 border-t border-slate-700 pt-3 text-xs text-slate-300">
            작은 정육면체 1개의 부피 × 개수 = 1m³
          </div>
          <div className="mt-1 text-sm font-bold text-orange-200">
            {tile ** 3}cm³ × {perEdge ** 3} = 1000000cm³
          </div>
        </div>
        <label className="block rounded-xl border border-orange-100 bg-white p-3">
          <span className="flex flex-wrap justify-between gap-x-3 text-sm font-bold text-orange-900">
            m³를 cm³로 바꾸기
            <span>
              {cubicMeters}m³ = {cubicMeters * 1000000}cm³
            </span>
          </span>
          <input
            type="range"
            min="1"
            max="9"
            value={cubicMeters}
            onChange={(e) => setCubicMeters(Number(e.target.value))}
            className="mt-1 w-full cursor-pointer accent-orange-700"
          />
        </label>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 부피는 cm³, m³로, 겉넓이는 cm², m²로 나타내요. 모든 모서리를
          2배로 늘리면 부피는 2 × 2 × 2 = 8배, 겉넓이는 2 × 2 = 4배가 돼요.
        </p>
      </div>
    </section>
  );
}
