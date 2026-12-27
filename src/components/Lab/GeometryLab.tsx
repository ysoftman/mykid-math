import type React from 'react';
import { useState } from 'react';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const TABS = [
  {
    id: 'perimeter',
    name: '둘레',
    icon: <rect x="2" y="5" width="16" height="10" fill="none" stroke="#7c3aed" strokeWidth="3" />,
  },
  {
    id: 'unit',
    name: '넓이 단위',
    icon: (
      <>
        <rect x="2" y="2" width="16" height="16" fill="#ede9fe" stroke="#6d28d9" />
        <path d="M 7.3 2 V 18 M 12.7 2 V 18 M 2 7.3 H 18 M 2 12.7 H 18" stroke="#6d28d9" />
      </>
    ),
  },
  {
    id: 'parallelogram',
    name: '평행사변형',
    icon: <polygon points="6,4 19,4 14,16 1,16" fill="#a855f7" stroke="#6d28d9" />,
  },
  { id: 'triangle', name: '삼각형', asset: 'labTriangle' },
  { id: 'trapezoid', name: '사다리꼴', asset: 'labTrapezoid' },
  {
    id: 'rhombus',
    name: '마름모',
    icon: <polygon points="10,1 19,10 10,19 1,10" fill="#a855f7" stroke="#6d28d9" />,
  },
] as const;

// The ideas behind the tab that is open; each example uses the numbers the tab starts with
export const CONCEPTS: Record<(typeof TABS)[number]['id'], { points: string[]; example: string }> =
  {
    perimeter: {
      points: [
        '둘레는 도형의 가장자리를 한 바퀴 돈 길이예요. 모든 변의 길이를 더하면 돼요.',
        '직사각형과 평행사변형은 마주 보는 변의 길이가 같아서 (두 변의 합) × 2예요.',
        '마름모와 정다각형은 변의 길이가 모두 같아서 (한 변의 길이) × (변의 수)예요.',
      ],
      example: '가로 6cm, 세로 4cm인 직사각형의 둘레는 (6 + 4) × 2 = 20cm',
    },
    unit: {
      points: [
        '넓이는 한 변이 1cm인 정사각형(1cm²)이 몇 개 들어가는지로 재요.',
        '넓은 곳은 한 변이 1m인 정사각형(1m²)이나 한 변이 1km인 정사각형(1km²)으로 재요.',
        '1m²에는 1cm²가 한 줄에 100개씩 100줄 들어가요. 그래서 1m² = 10000cm²예요.',
      ],
      example: '3m²는 1m²가 3개니까 3 × 10000 = 30000cm²',
    },
    parallelogram: {
      points: [
        '평행한 두 변이 밑변이고, 두 밑변 사이의 거리가 높이예요.',
        '높이를 따라 잘라 옮겨 붙이면 직사각형이 돼요. 넓이는 그대로예요.',
        '그래서 평행사변형의 넓이는 밑변 × 높이예요. 비스듬한 변의 길이는 쓰지 않아요.',
      ],
      example: '밑변 8cm, 높이 5cm인 평행사변형의 넓이는 8 × 5 = 40cm²',
    },
    triangle: {
      points: [
        '높이는 꼭짓점에서 밑변에 수직으로 그은 선분의 길이예요.',
        '똑같은 삼각형 2개를 붙이면 평행사변형이 돼요. 삼각형은 그 절반이에요.',
        '그래서 삼각형의 넓이는 (밑변 × 높이) ÷ 2예요.',
      ],
      example: '밑변 8cm, 높이 6cm인 삼각형의 넓이는 (8 × 6) ÷ 2 = 24cm²',
    },
    trapezoid: {
      points: [
        '평행한 두 변이 윗변과 아랫변이고, 그 사이의 거리가 높이예요.',
        '똑같은 사다리꼴 2개를 붙이면 밑변이 (윗변 + 아랫변)인 평행사변형이 돼요.',
        '사다리꼴은 그 절반이라서 넓이는 (윗변 + 아랫변) × 높이 ÷ 2예요.',
      ],
      example: '윗변 4cm, 아랫변 8cm, 높이 5cm인 사다리꼴의 넓이는 (4 + 8) × 5 ÷ 2 = 30cm²',
    },
    rhombus: {
      points: [
        '마름모를 꼭 맞게 둘러싼 직사각형의 가로와 세로는 두 대각선의 길이와 같아요.',
        '마름모의 넓이는 그 직사각형 넓이의 절반이에요.',
        '그래서 마름모의 넓이는 (한 대각선 × 다른 대각선) ÷ 2예요.',
      ],
      example: '두 대각선이 8cm, 6cm인 마름모의 넓이는 (8 × 6) ÷ 2 = 24cm²',
    },
  };

// A tablet held sideways shows the drawing next to its controls, so that both stay in view
const PANEL =
  'bg-slate-900 rounded-2xl p-4 sm:p-6 flex flex-col items-center text-white tablet:text-pretty tablet:lg:grid tablet:lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] tablet:lg:gap-6';
const FIGURE = 'w-full max-w-md tablet:max-w-xl';
const SIDE = 'mt-4 flex flex-col items-center gap-3 tablet:lg:mt-0';
const ACTION =
  'px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-all';

const Range: React.FC<{
  label: string;
  // The value as shown next to the label
  text: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}> = ({ label, text, value, min, max, step = 1, onChange }) => (
  <label className="block bg-purple-50/50 p-4 rounded-xl border border-purple-100">
    <span className="text-xs font-bold text-purple-900 block mb-1">
      {label}: {text}
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-purple-600 cursor-pointer"
    />
  </label>
);

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`rounded-xl border px-3 py-1.5 text-sm font-bold ${
            value === id
              ? 'border-purple-600 bg-purple-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

// Squares of 1cm by 1cm with a corner at (x, y). `cmGrid` fills the background and `cmGridDark` goes over a
// coloured shape, where the lighter lines would not stand out.
const CmGrid: React.FC<{ x: number; y: number; cell: number }> = ({ x, y, cell }) => (
  <>
    <defs>
      {[
        ['cmGrid', '#64748b'],
        ['cmGridDark', '#0f0d1a'],
      ].map(([id, stroke]) => (
        <pattern
          key={id}
          id={id}
          x={x - 0.5}
          y={y - 0.5}
          width={cell}
          height={cell}
          patternUnits="userSpaceOnUse"
        >
          <path d={`M 0.5 0 V ${cell} M 0 0.5 H ${cell}`} stroke={stroke} strokeWidth="1" />
        </pattern>
      ))}
    </defs>
    <rect width="320" height="180" fill="url(#cmGrid)" />
  </>
);

// Keeps the grid lines from running through a label
const ON_GRID = {
  paintOrder: 'stroke',
  stroke: 'var(--color-slate-900)',
  strokeWidth: 4,
  strokeLinejoin: 'round',
} as const;

// Sides of a polygon walked counterclockwise from its base, y pointing up. turns[i] is the angle in degrees
// from side i to the next one. Every turn shrinks as `open` goes from 0 (closed) to 1 (one straight line),
// with one half of the sides swinging out to the right and the other half to the left.
export function unrollSides(lengths: number[], turns: number[], open: number) {
  const bend = (i: number) => (turns[i] * (1 - open) * Math.PI) / 180;
  const half = Math.floor(lengths.length / 2);
  const sides = [{ index: 0, x: 0, y: 0, heading: 0, length: lengths[0] }];
  let [x, y, heading] = [lengths[0], 0, 0];
  for (let i = 1; i <= half; i++) {
    heading += bend(i - 1);
    sides.push({ index: i, x, y, heading, length: lengths[i] });
    x += Math.cos(heading) * lengths[i];
    y += Math.sin(heading) * lengths[i];
  }
  [x, y, heading] = [0, 0, 0];
  for (let i = lengths.length - 1; i > half; i--) {
    heading -= bend(i);
    x -= Math.cos(heading) * lengths[i];
    y -= Math.sin(heading) * lengths[i];
    sides.unshift({ index: i, x, y, heading, length: lengths[i] });
  }
  return sides;
}

const PERIMETER_SHAPES = [
  { id: 'rectangle', name: '직사각형' },
  { id: 'parallelogram', name: '평행사변형' },
  { id: 'rhombus', name: '마름모' },
  { id: 'regular', name: '정다각형' },
] as const;
const REGULAR_NAMES = ['정삼각형', '정사각형', '정오각형', '정육각형', '정칠각형', '정팔각형'];

export const PerimeterPanel: React.FC = () => {
  const [shape, setShape] = useState<(typeof PERIMETER_SHAPES)[number]['id']>('rectangle');
  const [first, setFirst] = useState(6);
  const [second, setSecond] = useState(4);
  const [sideCount, setSideCount] = useState(5);
  const [open, setOpen] = useState(0);

  const twoLengths = shape === 'rectangle' || shape === 'parallelogram';
  const count = shape === 'regular' ? sideCount : 4;
  const lengths = Array.from({ length: count }, (_, i) => (twoLengths && i % 2 ? second : first));
  const turns = Array.from({ length: count }, (_, i) =>
    shape === 'regular' ? 360 / count : shape === 'rectangle' ? 90 : i % 2 ? 120 : 60,
  );
  const perimeter = lengths.reduce((sum, length) => sum + length, 0);
  const name =
    shape === 'regular'
      ? REGULAR_NAMES[count - 3]
      : PERIMETER_SHAPES.find((s) => s.id === shape)?.name;
  const sum = lengths.join(' + ');
  const formula = twoLengths ? `(${first} + ${second}) × 2` : `${first} × ${count}`;
  const flat = open === 100;

  // One scale per shape, set by its longest perimeter (9cm sides), so 1cm looks the same for every length and
  // for every step of the unrolling
  const scale = 304 / (9 * count);
  const thick = Math.min(6, scale);
  const sides = unrollSides(lengths, turns, open / 100).map((side) => {
    const [cos, sin] = [Math.cos(side.heading), Math.sin(side.heading)];
    const at = (d: number) => [(side.x + cos * d) * scale, (side.y + sin * d) * scale];
    return { ...side, cos, sin, at };
  });
  const xs = sides.flatMap((side) => [side.at(0)[0], side.at(side.length)[0]]);
  const shift = 160 - (Math.min(...xs) + Math.max(...xs)) / 2;
  const px = (x: number) => Math.round((x + shift) * 100) / 100;
  const py = (y: number) => Math.round((168 - y) * 100) / 100;

  return (
    <div className="space-y-6">
      <Choices label="도형 선택" options={PERIMETER_SHAPES} value={shape} onChange={setShape} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Range
          label={shape === 'rectangle' ? '가로' : '한 변의 길이'}
          text={`${first}cm`}
          value={first}
          min={3}
          max={9}
          onChange={setFirst}
        />
        {twoLengths && (
          <Range
            label={shape === 'rectangle' ? '세로' : '이웃한 변의 길이'}
            text={`${second}cm`}
            value={second}
            min={3}
            max={9}
            onChange={setSecond}
          />
        )}
        {shape === 'regular' && (
          <Range
            label="변의 수"
            text={`${sideCount}개`}
            value={sideCount}
            min={3}
            max={8}
            onChange={setSideCount}
          />
        )}
      </div>

      <div className={PANEL}>
        <svg
          viewBox="0 0 320 200"
          role="img"
          aria-label={
            flat
              ? `${name}의 변을 한 줄로 펼친 모습, 전체 길이 ${perimeter}cm`
              : `${name}, 변의 길이는 차례로 ${lengths.join(', ')}cm`
          }
          className={FIGURE}
        >
          {sides.map(({ index, length, cos, sin, at }) => {
            const [x1, y1] = at(0);
            const [x2, y2] = at(length);
            const [mx, my] = at(length / 2);
            return (
              <g key={index}>
                <line
                  x1={px(x1)}
                  y1={py(y1)}
                  x2={px(x2)}
                  y2={py(y2)}
                  stroke={twoLengths && index % 2 ? '#ec4899' : '#a855f7'}
                  strokeWidth={thick}
                />
                {Array.from({ length: length - 1 }, (_, i) => {
                  const [tx, ty] = at(i + 1);
                  return (
                    <line
                      key={i}
                      x1={px(tx - (sin * thick) / 2)}
                      y1={py(ty + (cos * thick) / 2)}
                      x2={px(tx + (sin * thick) / 2)}
                      y2={py(ty - (cos * thick) / 2)}
                      stroke="#f8fafc"
                      strokeWidth="1"
                    />
                  );
                })}
                <circle cx={px(x1)} cy={py(y1)} r={thick * 0.6} fill="#fbbf24" />
                <circle cx={px(x2)} cy={py(y2)} r={thick * 0.6} fill="#fbbf24" />
                <text
                  x={px(mx + sin * 14)}
                  y={py(my - cos * 14)}
                  fill="#f8fafc"
                  fontSize="14"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {length}
                </text>
              </g>
            );
          })}
          {/* The shortest sides have no room for the unit next to each number */}
          <text x="312" y="20" fill="#cbd5e1" fontSize="14" textAnchor="end">
            (단위: cm)
          </text>
        </svg>

        <div className={`w-full max-w-md tablet:max-w-xl ${SIDE}`}>
          <label className="block w-full text-center text-xs font-bold text-slate-200">
            변 펼치기
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={open}
              onChange={(e) => setOpen(Number(e.target.value))}
              className="mt-1 w-full cursor-pointer accent-amber-400"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              sound.playSwish();
              setOpen(flat ? 0 : 100);
            }}
            className={ACTION}
          >
            <GameIcon name={flat ? 'uiUndo' : 'uiSparkle'} className="h-4 w-4" />{' '}
            {flat ? '다시 도형으로 접기' : '모든 변을 한 줄로 펼치기'}
          </button>
          <div className="text-center">
            <p className="text-sm text-slate-200">
              모든 변의 길이의 합: {sum} = {perimeter}cm
            </p>
            <div className="mt-1 text-lg font-bold text-purple-300">
              둘레 = {formula} = <span className="text-white font-extrabold">{perimeter}</span> cm
            </div>
            <p className="text-xs text-slate-300 mt-1">
              <GameIcon name="uiBulb" className="h-4 w-4" />{' '}
              {twoLengths
                ? `${name}은 마주 보는 변의 길이가 같아서 두 변의 길이를 더한 다음 2배 하면 돼요.`
                : `${name}${shape === 'rhombus' ? '는' : '은'} 변 ${count}개의 길이가 모두 같아서 한 변의 길이에 ${josa(count, '을')} 곱하면 돼요.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const AREA_UNITS = [
  { id: 'm', name: '1m² 살펴보기', big: 'm', small: 'cm', per: 100, step: 5 },
  { id: 'km', name: '1km² 살펴보기', big: 'km', small: 'm', per: 1000, step: 50 },
] as const;

// Lines 2 units apart inside one 20 × 20 cell of the grid
const FINE_LINES = Array.from({ length: 9 }, (_, i) => {
  const at = (i + 1) * 2;
  return `M ${at} 0 V 20 M 0 ${at} H 20`;
}).join(' ');

export const AreaUnitPanel: React.FC = () => {
  const [unitId, setUnitId] = useState<(typeof AREA_UNITS)[number]['id']>('m');
  // Share of the big square covered so far, kept as a fraction so that both units can use it
  const [covered, setCovered] = useState(0.2);
  const [amount, setAmount] = useState(3);

  const { big, small, per, step } = AREA_UNITS.find((u) => u.id === unitId) ?? AREA_UNITS[0];
  const rows = Math.round(covered * per);
  const count = per * rows;
  const rate = per * per;
  const full = rows === per;

  return (
    <div className="space-y-6">
      <Choices label="넓이의 단위 선택" options={AREA_UNITS} value={unitId} onChange={setUnitId} />
      <Range
        label={`한 줄에 1${small}²를 ${per}개씩 놓은 줄 수`}
        text={`${rows}줄`}
        value={rows}
        min={step}
        max={per}
        step={step}
        onChange={(value) => setCovered(value / per)}
      />

      <div className={PANEL}>
        <svg
          viewBox="0 0 300 236"
          role="img"
          aria-label={`한 변이 1${big}인 정사각형에 1${small}²를 한 줄에 ${per}개씩 ${rows}줄 놓은 모습`}
          className="w-full max-w-sm tablet:max-w-md"
        >
          <defs>
            {/* 10 × 10 big cells; in the 1m² each one is split again into 10 × 10 cells of 1cm² */}
            <pattern
              id="areaUnitGrid"
              x="70"
              y="26"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              {per === 100 && (
                <path d={FINE_LINES} stroke="#e9d5ff" strokeWidth="0.4" strokeOpacity="0.7" />
              )}
              <path d="M 20 0 H 0 V 20" fill="none" stroke="#f5f3ff" strokeWidth="1.2" />
            </pattern>
          </defs>
          <rect x="70" y="26" width="200" height="200" fill="#1e293b" />
          <rect x="70" y="26" width="200" height={(200 * rows) / per} fill="#9333ea" />
          <rect
            x="70"
            y="26"
            width="200"
            height="200"
            fill="url(#areaUnitGrid)"
            stroke="#f8fafc"
            strokeWidth="2"
          />
          <text x="170" y="17" fill="#fbbf24" fontSize="14" fontWeight="bold" textAnchor="middle">
            1{big} = {per}
            {small}
          </text>
          <text fill="#fbbf24" fontSize="14" fontWeight="bold" textAnchor="middle">
            <tspan x="34" y="118">
              1{big} =
            </tspan>
            <tspan x="34" y="136">
              {per}
              {small}
            </tspan>
          </text>
        </svg>

        <div className="mt-3 text-center tablet:lg:mt-0">
          <p className="text-xs text-slate-300">
            {per === 100
              ? '가장 작은 칸 하나가 1cm²예요. 굵은 선은 10칸마다 그었어요.'
              : '작은 칸 하나는 가로 100m, 세로 100m예요. 그 안에도 1m²가 10000개나 들어 있어요.'}
          </p>
          <div className="mt-2 text-lg font-bold text-purple-300">
            {per} × {rows} = <span className="text-white font-extrabold">{count}</span>개 → {count}
            {small}²{full && ` = 1${big}²`}
          </div>
          <p className="mt-1 text-xs text-slate-300">
            <GameIcon name="uiBulb" className="h-4 w-4" />{' '}
            {full
              ? `1${big}²를 가득 채웠어요! 한 변의 길이는 1${small}의 ${per}배예요. 넓이는 1${small}²의 ${per} × ${per} = ${rate}배예요.`
              : `${per}줄을 모두 채우면 1${big}²가 돼요. 줄 수를 끝까지 늘려 보세요.`}
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-purple-100 bg-purple-50 p-4">
        <Range
          label="넓이 바꾸어 나타내기"
          text={`${amount}${big}²`}
          value={amount}
          min={1}
          max={9}
          onChange={setAmount}
        />
        <p className="text-center text-base font-extrabold text-purple-900 sm:text-lg">
          {amount}
          {big}² = {amount} × {rate} = {amount * rate}
          {small}²
        </p>
      </div>
    </div>
  );
};

export const ParallelogramPanel: React.FC = () => {
  const [base, setBase] = useState(8);
  const [height, setHeight] = useState(5);
  const [moved, setMoved] = useState(false);

  // The slanted side leans 3cm to the right; the piece cut off along the height is that triangle
  const lean = 45;
  const [width, tall] = [base * 15, height * 15];
  const x = (300 - width - lean) / 2;
  const [top, bottom] = [150 - tall, 150];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Range label="밑변" text={`${base}cm`} value={base} min={5} max={12} onChange={setBase} />
        <Range
          label="높이"
          text={`${height}cm`}
          value={height}
          min={3}
          max={8}
          onChange={setHeight}
        />
      </div>

      <div className={PANEL}>
        <svg
          viewBox="0 0 300 180"
          role="img"
          aria-label={
            moved
              ? `잘라 옮겨 만든 가로 ${base}cm, 세로 ${height}cm인 직사각형`
              : `밑변 ${base}cm, 높이 ${height}cm인 평행사변형`
          }
          className={FIGURE}
        >
          <polygon
            points={`${x + lean},${bottom} ${x + width},${bottom} ${x + width + lean},${top} ${x + lean},${top}`}
            fill="#a855f7"
            fillOpacity="0.8"
            stroke="#d8b4fe"
            strokeWidth="2"
          />
          <polygon
            points={`${x},${bottom} ${x + lean},${bottom} ${x + lean},${top}`}
            fill="#ec4899"
            fillOpacity="0.8"
            stroke="#fbcfe8"
            strokeWidth="2"
            style={{ transform: `translateX(${moved ? width : 0}px)` }}
            className="transition-transform duration-700 motion-reduce:transition-none"
          />
          <line
            x1={x + lean}
            y1={top}
            x2={x + lean}
            y2={bottom}
            stroke="#fbbf24"
            strokeWidth="2"
            strokeDasharray="4"
          />
          <text
            x={x + lean}
            y={top - 8}
            fill="#fbbf24"
            fontSize="15"
            fontWeight="bold"
            textAnchor="middle"
          >
            {moved ? '세로' : '높이'} {height}cm
          </text>
          <text
            x={x + width / 2 + (moved ? lean : 0)}
            y="170"
            fill="#f8fafc"
            fontSize="15"
            fontWeight="bold"
            textAnchor="middle"
          >
            {moved ? '가로' : '밑변'} {base}cm
          </text>
        </svg>

        <div className={SIDE}>
          <button type="button" onClick={() => setMoved(!moved)} className={ACTION}>
            <GameIcon name={moved ? 'uiUndo' : 'uiSparkle'} className="h-4 w-4" />{' '}
            {moved ? '원래 평행사변형으로 되돌리기' : '높이를 따라 잘라 옮겨 붙이기'}
          </button>
          <div className="text-center">
            <div className="text-lg font-bold text-purple-300">
              넓이 = {base} × {height} ={' '}
              <span className="text-white font-extrabold">{base * height}</span> cm²
            </div>
            <p className="text-xs text-slate-300 mt-1">
              <GameIcon name="uiBulb" className="h-4 w-4" /> 잘라 낸 삼각형을 옮겨 붙여도 넓이는
              그대로예요. 직사각형의 가로는 평행사변형의 <strong>밑변</strong>, 세로는{' '}
              <strong>높이</strong>와 같아서 평행사변형의 넓이는 밑변 × 높이예요!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Corners in cm, y pointing up, with the base from (0, 0) to (base, 0). The top corner may lie past either end
// of the base. The twin is the same triangle turned half around, on the side that keeps the drawing narrow.
export function triangleShape(base: number, height: number, apex: number) {
  const right = apex <= base / 2;
  return {
    triangle: [
      [0, 0],
      [base, 0],
      [apex, height],
    ],
    twin: [
      [apex, height],
      [right ? base : 0, 0],
      [right ? apex + base : apex - base, height],
    ],
  };
}

// How far, in cm, the top corner can go past an end of the base
const APEX_OUT = 4;

export const TrianglePanel: React.FC = () => {
  const [base, setBase] = useState(8);
  const [height, setHeight] = useState(6);
  const [apexChoice, setApexChoice] = useState(4);
  const [showTwin, setShowTwin] = useState(false);

  // A shorter base pulls the top corner back within reach
  const apex = Math.min(apexChoice, base + APEX_OUT);
  const outside = apex < 0 || apex > base;
  const place = outside
    ? `밑변의 ${apex < 0 ? '왼쪽' : '오른쪽'} 바깥`
    : apex === 0 || apex === base
      ? `밑변의 ${apex === 0 ? '왼쪽' : '오른쪽'} 끝 위`
      : '밑변 위';
  const { triangle, twin } = triangleShape(base, height, apex);
  const px = (x: number) => 84 + x * 12;
  const py = (y: number) => 150 - y * 12;
  const points = (corners: number[][]) => corners.map(([x, y]) => `${px(x)},${py(y)}`).join(' ');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 tablet:grid-cols-2 tablet:lg:grid-cols-3 gap-4">
        <Range label="밑변" text={`${base}cm`} value={base} min={4} max={12} onChange={setBase} />
        <Range
          label="높이"
          text={`${height}cm`}
          value={height}
          min={3}
          max={10}
          onChange={setHeight}
        />
        {/* A row of its own on an upright tablet: its longest text would wrap and push the drawing down */}
        <div className="tablet:col-span-2 tablet:lg:col-span-1">
          <Range
            label="꼭짓점 옮기기"
            text={place}
            value={apex}
            min={-APEX_OUT}
            max={base + APEX_OUT}
            onChange={setApexChoice}
          />
        </div>
      </div>

      <div className={PANEL}>
        <svg
          viewBox="0 0 320 180"
          role="img"
          aria-label={`밑변 ${base}cm, 높이 ${height}cm인 삼각형${showTwin ? ' 두 개를 이어 붙인 평행사변형' : ''}, 꼭짓점은 ${place}`}
          className={FIGURE}
        >
          <CmGrid x={px(0)} y={py(0)} cell={12} />

          <polygon
            points={points(triangle)}
            fill="#a855f7"
            fillOpacity="0.8"
            stroke="#d8b4fe"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {showTwin && (
            <polygon
              points={points(twin)}
              fill="#ec4899"
              fillOpacity="0.7"
              stroke="#fbcfe8"
              strokeWidth="2"
              strokeDasharray="4"
              strokeLinejoin="round"
            />
          )}
          <polygon points={points(triangle)} fill="url(#cmGridDark)" />
          {showTwin && <polygon points={points(twin)} fill="url(#cmGridDark)" />}

          {/* The line of the base, drawn on to the foot of a height outside the triangle */}
          {outside && (
            <line
              x1={px(apex < 0 ? 0 : base)}
              y1={py(0)}
              x2={px(apex)}
              y2={py(0)}
              stroke="#f8fafc"
              strokeWidth="1.5"
              strokeDasharray="3"
            />
          )}
          <line
            x1={px(apex)}
            y1={py(height)}
            x2={px(apex)}
            y2={py(0)}
            stroke="#fbbf24"
            strokeWidth="2"
            strokeDasharray="4"
          />
          {/* Right angle between the height and the base, on the side of the triangle */}
          <path
            d={`M ${px(apex) + (apex > base / 2 ? -8 : 8)} ${py(0)} v -8 H ${px(apex)}`}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.5"
          />
          <text
            {...ON_GRID}
            x={px(apex)}
            y={py(height) - 8}
            fill="#fbbf24"
            fontSize="15"
            fontWeight="bold"
            textAnchor="middle"
          >
            높이 {height}cm
          </text>
          <text
            {...ON_GRID}
            x={px(base / 2)}
            y="168"
            fill="#f8fafc"
            fontSize="15"
            fontWeight="bold"
            textAnchor="middle"
          >
            밑변 {base}cm
          </text>
        </svg>

        <div className={SIDE}>
          <button type="button" onClick={() => setShowTwin(!showTwin)} className={ACTION}>
            <GameIcon name={showTwin ? 'uiUndo' : 'uiSparkle'} className="h-4 w-4" />{' '}
            {showTwin ? '원래 삼각형만 보기' : '똑같은 삼각형 1개 더 붙여보기 (평행사변형 완성!)'}
          </button>
          <div className="text-center">
            <div className="text-lg font-bold text-purple-300">
              넓이 = ({base} × {height}) ÷ 2 ={' '}
              <span className="text-white font-extrabold">{(base * height) / 2}</span> cm²
            </div>
            <p className="text-xs text-slate-300 mt-1">
              <GameIcon name="uiBulb" className="h-4 w-4" />{' '}
              {outside
                ? '높이가 삼각형 바깥에 있어요. 그래도 밑변과 높이가 그대로라서 넓이도 그대로예요!'
                : '꼭짓점을 옆으로 옮겨 보세요. 모양이 달라져도 밑변과 높이가 같으면 넓이가 같아요.'}
            </p>
            <p className="text-xs text-slate-300 mt-1">
              똑같은 삼각형 2개를 붙이면 평행사변형(밑변 × 높이)이 돼요. 삼각형은 그 절반이라서{' '}
              <strong>반으로 나눠요(÷ 2).</strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const GeometryLab: React.FC = () => {
  const [shape, setShape] = useState<(typeof TABS)[number]['id']>('perimeter');

  // Rhombus state: the two diagonals
  const [diagonal1, setDiagonal1] = useState<number>(8);
  const [diagonal2, setDiagonal2] = useState<number>(6);
  const [showRhombusBox, setShowRhombusBox] = useState<boolean>(false);

  // Trapezoid state
  const [topBase, setTopBase] = useState<number>(4);
  const [bottomBase, setBottomBase] = useState<number>(8);
  const [trapHeight, setTrapHeight] = useState<number>(5);
  const [showTrapTwin, setShowTrapTwin] = useState<boolean>(false);

  // Corners in cm: the left side leans 2cm, and the twin turned half around continues the base
  const trapX = (x: number) => 52 + x * 12;
  const trapY = (y: number) => 150 - y * 12;
  const trapPoints = (corners: number[][]) =>
    corners.map(([x, y]) => `${trapX(x)},${trapY(y)}`).join(' ');
  const trapezoid = trapPoints([
    [0, 0],
    [bottomBase, 0],
    [topBase + 2, trapHeight],
    [2, trapHeight],
  ]);
  const trapTwin = trapPoints([
    [bottomBase, 0],
    [bottomBase + topBase, 0],
    [bottomBase + topBase + 2, trapHeight],
    [topBase + 2, trapHeight],
  ]);

  // The left and top corners stay on the grid; with an odd diagonal the centre falls in the middle of a square
  const rhombusLeft = 160 - Math.floor(diagonal1 / 2) * 15;
  const rhombusTop = 90 - Math.floor(diagonal2 / 2) * 15;
  const [rhombusRight, rhombusBottom] = [rhombusLeft + diagonal1 * 15, rhombusTop + diagonal2 * 15];
  const [rhombusX, rhombusY] = [(rhombusLeft + rhombusRight) / 2, (rhombusTop + rhombusBottom) / 2];
  const rhombus = `${rhombusX},${rhombusTop} ${rhombusRight},${rhombusY} ${rhombusX},${rhombusBottom} ${rhombusLeft},${rhombusY}`;
  const rhombusBox = `${rhombusLeft},${rhombusTop} ${rhombusRight},${rhombusTop} ${rhombusRight},${rhombusBottom} ${rhombusLeft},${rhombusBottom}`;

  const trapArea = ((topBase + bottomBase) * trapHeight) / 2;
  const rhombusArea = (diagonal1 * diagonal2) / 2;

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-purple-100 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <img
              src={GAME_ASSETS.topicGeometry}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />{' '}
            다각형의 둘레와 넓이 실험실
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            변을 펼쳐 둘레를 재고, 도형을 자르고 이어 붙이면서 넓이 구하는 방법이 왜 그런지
            알아봐요.
          </p>
        </div>

        <div
          role="group"
          aria-label="실험 선택"
          className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 sm:flex sm:w-auto sm:flex-wrap tablet:grid tablet:w-full tablet:gap-2 tablet:lg:flex tablet:lg:w-auto"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={shape === tab.id}
              onClick={() => setShape(tab.id)}
              className={`flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-xs font-bold transition-all sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm tablet:justify-center ${
                shape === tab.id
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {'asset' in tab ? (
                <GameIcon name={tab.asset} />
              ) : (
                <svg viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5 shrink-0">
                  {tab.icon}
                </svg>
              )}
              {tab.name}
            </button>
          ))}
        </div>
      </div>

      <LabConcept points={CONCEPTS[shape].points} example={CONCEPTS[shape].example} />
      <LabGuide />

      {shape === 'perimeter' && <PerimeterPanel />}
      {shape === 'unit' && <AreaUnitPanel />}
      {shape === 'parallelogram' && <ParallelogramPanel />}
      {shape === 'triangle' && <TrianglePanel />}

      {shape === 'trapezoid' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100">
              <label className="text-xs font-bold text-purple-900 block mb-1">
                윗변: {topBase} cm
              </label>
              <input
                type="range"
                min="2"
                max="8"
                value={topBase}
                aria-label="윗변"
                onChange={(e) => setTopBase(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
            </div>
            <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100">
              <label className="text-xs font-bold text-purple-900 block mb-1">
                아랫변: {bottomBase} cm
              </label>
              <input
                type="range"
                min="5"
                max="12"
                value={bottomBase}
                aria-label="아랫변"
                onChange={(e) => setBottomBase(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
            </div>
            <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100">
              <label className="text-xs font-bold text-purple-900 block mb-1">
                높이: {trapHeight} cm
              </label>
              <input
                type="range"
                min="3"
                max="8"
                value={trapHeight}
                aria-label="높이"
                onChange={(e) => setTrapHeight(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
            </div>
          </div>

          <div className={PANEL}>
            <svg
              viewBox="0 0 320 180"
              role="img"
              aria-label={`윗변 ${topBase}cm, 아랫변 ${bottomBase}cm, 높이 ${trapHeight}cm인 사다리꼴${showTrapTwin ? ' 두 개를 이어 붙인 평행사변형' : ''}`}
              className={FIGURE}
            >
              <CmGrid x={trapX(0)} y={trapY(0)} cell={12} />

              {/* Main Trapezoid */}
              <polygon
                points={trapezoid}
                fill="#a855f7"
                fillOpacity="0.8"
                stroke="#d8b4fe"
                strokeWidth="2"
              />

              {showTrapTwin && (
                <polygon
                  points={trapTwin}
                  fill="#f43f5e"
                  fillOpacity="0.7"
                  stroke="#fda4af"
                  strokeWidth="2"
                  strokeDasharray="4"
                />
              )}
              <polygon points={trapezoid} fill="url(#cmGridDark)" />
              {showTrapTwin && <polygon points={trapTwin} fill="url(#cmGridDark)" />}

              {/* Labels */}
              <line
                x1={trapX(2)}
                y1={trapY(trapHeight)}
                x2={trapX(2)}
                y2={trapY(0)}
                stroke="#fbbf24"
                strokeWidth="2"
                strokeDasharray="4"
              />
              <text {...ON_GRID} fill="#fbbf24" fontSize="15" textAnchor="end">
                <tspan x={trapX(0) - 2} y={trapY(trapHeight / 2) - 3}>
                  높이
                </tspan>
                <tspan x={trapX(0) - 2} y={trapY(trapHeight / 2) + 14}>
                  {trapHeight}cm
                </tspan>
              </text>
              <text
                {...ON_GRID}
                x={trapX(2 + topBase / 2)}
                y={trapY(trapHeight) - 10}
                fill="#e2e8f0"
                fontSize="15"
                textAnchor="middle"
              >
                윗변 {topBase}cm
              </text>
              <text
                {...ON_GRID}
                x={trapX((showTrapTwin ? bottomBase + topBase : bottomBase) / 2)}
                y="168"
                fill="#e2e8f0"
                fontSize="15"
                textAnchor="middle"
              >
                {showTrapTwin
                  ? `아랫변 ${bottomBase} + 윗변 ${topBase} = ${bottomBase + topBase}cm`
                  : `아랫변 ${bottomBase}cm`}
              </text>
            </svg>

            <div className={SIDE}>
              <button
                onClick={() => setShowTrapTwin(!showTrapTwin)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-all"
              >
                {showTrapTwin ? (
                  <>
                    <GameIcon name="uiUndo" className="h-4 w-4" /> 원래 사다리꼴만 보기
                  </>
                ) : (
                  <>
                    <GameIcon name="uiSparkle" className="h-4 w-4" /> 똑같은 사다리꼴 거꾸로
                    이어붙이기!
                  </>
                )}
              </button>

              <div className="text-center">
                <div className="text-lg font-bold text-purple-300">
                  넓이 = ({topBase} + {bottomBase}) × {trapHeight} ÷ 2 ={' '}
                  <span className="text-white font-extrabold">{trapArea}</span> cm²
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  <GameIcon name="uiBulb" className="h-4 w-4" /> 똑같은 사다리꼴을 거꾸로 붙이면
                  밑변이 <span className="tablet:whitespace-nowrap">(윗변+아랫변),</span> 높이가
                  같은 평행사변형이 돼요. 사다리꼴은 그 절반이라서 <strong>÷2</strong>를 해요!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {shape === 'rhombus' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100">
              <label className="text-xs font-bold text-purple-900 block mb-1">
                한 대각선: {diagonal1} cm
              </label>
              <input
                type="range"
                min="4"
                max="12"
                value={diagonal1}
                aria-label="한 대각선"
                onChange={(e) => setDiagonal1(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
            </div>
            <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-100">
              <label className="text-xs font-bold text-purple-900 block mb-1">
                다른 대각선: {diagonal2} cm
              </label>
              <input
                type="range"
                min="2"
                max="8"
                value={diagonal2}
                aria-label="다른 대각선"
                onChange={(e) => setDiagonal2(Number(e.target.value))}
                className="w-full accent-purple-600 cursor-pointer"
              />
            </div>
          </div>

          <div className={PANEL}>
            <svg
              viewBox="0 0 320 180"
              role="img"
              aria-label={`두 대각선이 ${diagonal1}cm, ${diagonal2}cm인 마름모${showRhombusBox ? '와 이를 둘러싼 직사각형' : ''}`}
              className={FIGURE}
            >
              <CmGrid x={rhombusLeft} y={rhombusTop} cell={15} />

              {/* Rectangle around the rhombus: its sides are the two diagonals */}
              {showRhombusBox && (
                <>
                  <polygon
                    points={rhombusBox}
                    fill="#ec4899"
                    fillOpacity="0.7"
                    stroke="#fbcfe8"
                    strokeWidth="2"
                    strokeDasharray="4"
                  />
                  <polygon points={rhombusBox} fill="url(#cmGridDark)" />
                </>
              )}
              <polygon
                points={rhombus}
                fill="#a855f7"
                fillOpacity="0.8"
                stroke="#d8b4fe"
                strokeWidth="2"
              />
              <polygon points={rhombus} fill="url(#cmGridDark)" />
              <line
                x1={rhombusLeft}
                y1={rhombusY}
                x2={rhombusRight}
                y2={rhombusY}
                stroke="#fbbf24"
                strokeWidth="2"
                strokeDasharray="4"
              />
              <line
                x1={rhombusX}
                y1={rhombusTop}
                x2={rhombusX}
                y2={rhombusBottom}
                stroke="#fbbf24"
                strokeWidth="2"
                strokeDasharray="4"
              />
              {/* Each label sits at one end of its own diagonal */}
              <text {...ON_GRID} fill="#fbbf24" fontSize="14" fontWeight="bold" textAnchor="end">
                <tspan x={rhombusLeft - 6} y={rhombusY - 3}>
                  한 대각선
                </tspan>
                <tspan x={rhombusLeft - 6} y={rhombusY + 14}>
                  {diagonal1}cm
                </tspan>
              </text>
              <text
                {...ON_GRID}
                x={rhombusX}
                y={rhombusTop - 8}
                fill="#fbbf24"
                fontSize="14"
                fontWeight="bold"
                textAnchor="middle"
              >
                다른 대각선 {diagonal2}cm
              </text>
            </svg>

            <div className={SIDE}>
              <button
                onClick={() => setShowRhombusBox(!showRhombusBox)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm transition-all"
              >
                {showRhombusBox ? (
                  <>
                    <GameIcon name="uiUndo" className="h-4 w-4" /> 마름모만 보기
                  </>
                ) : (
                  <>
                    <GameIcon name="uiSparkle" className="h-4 w-4" /> 마름모를 둘러싼 직사각형
                    그려보기
                  </>
                )}
              </button>

              <div className="text-center">
                <div className="text-lg font-bold text-purple-300">
                  넓이 = ({diagonal1} × {diagonal2}) ÷ 2 ={' '}
                  <span className="text-white font-extrabold">{rhombusArea}</span> cm²
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  <GameIcon name="uiBulb" className="h-4 w-4" /> 두 대각선을 가로와 세로로 하는
                  직사각형의 넓이는{' '}
                  <span className="tablet:whitespace-nowrap">
                    {diagonal1} × {diagonal2} = {diagonal1 * diagonal2}cm²예요.
                  </span>{' '}
                  마름모의 넓이는 그 직사각형 넓이의{' '}
                  <strong className="tablet:whitespace-nowrap">절반(÷2)</strong>이에요!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 둘레는 모든 변의 길이의 합이에요. 직사각형의 넓이는 가로 ×
          세로, 평행사변형의 넓이는 밑변 × 높이예요. 삼각형은 (밑변 × 높이) ÷ 2, 사다리꼴은 (윗변 +
          아랫변) × 높이 ÷ 2, 마름모는 (한 대각선 × 다른 대각선) ÷ 2예요. 세 도형은 모두 절반이라서
          ÷ 2를 해요. 1m² = 10000cm², 1km² = 1000000m²예요.
        </p>
      </div>
    </div>
  );
};
