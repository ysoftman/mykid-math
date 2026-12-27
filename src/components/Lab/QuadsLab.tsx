import type React from 'react';
import { useState } from 'react';
import type { FigureShape } from '../../types/math';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { FigureDiagram } from '../Quiz/FigureDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type Vec = [number, number];

const toward = (degree: number): Vec => [
  Math.cos((degree * Math.PI) / 180),
  Math.sin((degree * Math.PI) / 180),
];
// Keeps "60°예요" on one line; without the invisible character it can break after the °
const degrees = (n: number, ending = '') => `${n}°\u2060${ending}`;

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 sm:p-4">
    <h4 className="font-extrabold text-indigo-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

// Controls over the picture and its result. A tablet held sideways has the controls next to the
// picture instead, with the result under the shorter of the two.
const Activity: React.FC<{
  controls: React.ReactNode;
  picture: React.ReactNode;
  result: React.ReactNode;
  resultUnder: 'controls' | 'picture';
}> = ({ controls, picture, result, resultUnder }) => {
  const [left, right, below] =
    resultUnder === 'controls'
      ? ['', 'tablet:lg:row-span-2', 'tablet:lg:col-start-1']
      : ['tablet:lg:row-span-2', '', 'tablet:lg:col-start-2'];
  return (
    <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-[22rem_minmax(0,1fr)] tablet:lg:grid-rows-[auto_1fr] tablet:lg:items-start tablet:lg:gap-3 tablet:lg:space-y-0">
      <div className={`space-y-3 ${left}`}>{controls}</div>
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 tablet:grid-cols-1 tablet:lg:contents">
        <div className={`tablet:lg:col-start-2 tablet:lg:row-start-1 ${right}`}>{picture}</div>
        <div className={below}>{result}</div>
      </div>
    </div>
  );
};

const Slider: React.FC<{
  label: string;
  // Shown for the value and read out by a screen reader
  text: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  // One line with the name, the value and the slider on a tablet held upright, for longer names
  row?: boolean;
  onChange: (value: number) => void;
}> = ({ label, text, value, min, max, step = 1, row = false, onChange }) => (
  <label
    className={`block rounded-xl border border-indigo-100 bg-white p-3 ${
      row ? 'tablet:max-lg:flex tablet:max-lg:items-center tablet:max-lg:gap-4' : ''
    }`}
  >
    <span
      className={`flex justify-between gap-2 text-xs font-bold text-indigo-900 ${
        row ? 'tablet:max-lg:w-64 tablet:max-lg:shrink-0' : ''
      }`}
    >
      {label}
      <span>{text}</span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-valuetext={text}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`mt-1 w-full cursor-pointer accent-indigo-600 tablet:block ${
        row ? 'tablet:max-lg:mt-0 tablet:max-lg:min-w-0 tablet:max-lg:flex-1' : ''
      }`}
    />
  </label>
);

function Choices<T extends string | number>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onPick(id)}
          className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors sm:px-3 sm:text-sm ${
            value === id
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-indigo-200 bg-white text-indigo-900 hover:bg-indigo-100'
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const Result: React.FC<{ title: string; value: React.ReactNode; children: React.ReactNode }> = ({
  title,
  value,
  children,
}) => (
  <div aria-live="polite" className="rounded-2xl bg-slate-900 p-4 text-center text-white">
    <div className="text-xs text-slate-300">{title}</div>
    <div className="mt-1 text-lg font-black text-indigo-300 sm:text-xl">{value}</div>
    <div className="mt-2 text-sm leading-relaxed text-slate-200">{children}</div>
  </div>
);

// The area both lines are drawn in, with 직선 가 on the bottom and the point 직선 나 turns around above it
const END = 5.6;
const TOP = 6.6;
const BOTTOM = -1.5;
const PIVOT = 3.6;
const LINES_FIT: [Vec, Vec] = [
  [-6.2, -1.9],
  [7, 7.8],
];

function linesAt(degree: number): FigureShape {
  const [dx, dy] = toward(degree);
  // From the point to the edge of the area, one way or the other
  const reach = (way: 1 | -1) => {
    const [x, y] = [dx * way, dy * way];
    return Math.min(
      END / Math.abs(x),
      y > 1e-9 ? (TOP - PIVOT) / y : y < -1e-9 ? (BOTTOM - PIVOT) / y : Infinity,
    );
  };
  const at = (t: number): Vec => [dx * t, PIVOT + dy * t];
  const ends: [Vec, Vec] = [at(-reach(-1)), at(reach(1))];
  const lines = [
    { from: [-END, 0] as Vec, to: [END, 0] as Vec, text: '가' },
    { from: ends[0], to: ends[1], text: '나' },
  ];
  const crossing = degree % 180 === 0 ? Infinity : (-PIVOT * dx) / dy;
  // In steps of 10° the lines either cross well inside the picture or stay clearly apart in it
  if (Math.abs(crossing) > END) return { points: [], lines };
  return {
    points: [[END, 0], [crossing, 0], ends[1]],
    open: true,
    angles: [null, `${degree}°`, null],
    rightAngles: degree === 90 ? [1] : [],
    lines,
  };
}

function TurnLine() {
  const [degree, setDegree] = useState(60);
  const shape = linesAt(degree);
  const parallel = degree % 180 === 0;
  const [value, note] = parallel
    ? [
        '서로 평행해요',
        '두 직선은 아무리 길게 늘여도 만나지 않아요. 이렇게 평행한 두 직선을 평행선이라고 해요.',
      ]
    : degree === 90
      ? [
          '서로 수직이에요',
          '두 직선이 직각으로 만나요. 이때 한 직선을 다른 직선에 대한 수선이라고 해요. 직선 나는 직선 가에 대한 수선이에요.',
        ]
      : [
          '수직도 평행도 아니에요',
          shape.points.length
            ? '두 직선은 만나지만 만나서 이루는 각이 직각이 아니에요.'
            : `그림 안에서는 만나지 않지만 ${degree < 90 ? '왼쪽' : '오른쪽'}으로 길게 늘이면 만나요. 그래서 평행하지 않아요.`,
        ];
  return (
    <Section
      title="1. 직선을 돌려 봐요"
      intro="직선 나를 돌리면 직선 가와 이루는 각이 바뀌어요. 언제 수직이 되고 언제 평행이 되는지 찾아보세요."
    >
      <Activity
        resultUnder="controls"
        controls={
          <>
            <Slider
              label="직선 나를 돌린 각도"
              text={`${degree}°`}
              value={degree}
              min={0}
              max={180}
              step={10}
              row
              onChange={setDegree}
            />
            <Choices
              label="각도 고르기"
              options={[
                [0, '평행하게 놓기'],
                [90, '수직으로 놓기'],
                [10, '거의 평행하게 놓기'],
              ]}
              value={degree}
              onPick={setDegree}
            />
          </>
        }
        picture={<FigureDiagram kind="figure" shapes={[shape]} fit={LINES_FIT} />}
        result={
          <Result
            title={parallel ? '두 직선이 만나지 않아요' : `두 직선이 이루는 각 ${degrees(degree)}`}
            value={value}
          >
            {note}
          </Result>
        }
      />
    </Section>
  );
}

// Just enough room for lines 7cm apart, the farthest the slider goes
const DISTANCE_FIT: [Vec, Vec] = [
  [-0.4, -0.45],
  [13.2, 7.45],
];
const SLANT_FROM = 6.6;

function MeasureDistance() {
  const [gap, setGap] = useState(4);
  const [place, setPlace] = useState(2);
  const [lean, setLean] = useState(3);
  const length = Math.hypot(gap, lean);
  const rounded = Number(length.toFixed(1));
  // A length between two marks of the ruler is said with 약
  const slanted = `${Number.isInteger(length) ? '' : '약 '}${rounded}cm`;
  const foot = (x: number, away: 1 | -1): NonNullable<FigureShape['rightMarks']>[number] => ({
    at: [x, 0],
    toward: [
      [x + away, 0],
      [x, 1],
    ],
  });
  const shape: FigureShape = {
    points: [],
    lines: [
      { from: [0, gap], to: [11.4, gap], text: '가' },
      { from: [0, 0], to: [11.4, 0], text: '나' },
      { from: [place, gap], to: [place, 0], text: `${gap}cm`, dashed: true },
      { from: [SLANT_FROM, gap], to: [SLANT_FROM + lean, 0], text: slanted, dashed: true },
    ],
    rightMarks: [foot(place, -1), ...(lean ? [] : [foot(SLANT_FROM, -1)])],
  };
  return (
    <Section
      title="2. 평행선 사이의 거리를 재어 봐요"
      intro="왼쪽 점선은 두 직선과 직각으로 만나는 수선이에요. 자리를 옮겨도 길이가 같은지, 오른쪽 점선을 기울이면 길이가 어떻게 되는지 살펴보세요."
    >
      <Activity
        resultUnder="picture"
        controls={
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 tablet:grid-cols-1">
            <Slider
              label="평행선 사이의 거리"
              text={`${gap}cm`}
              value={gap}
              // Closer lines leave no room for a length beside the slanted segment
              min={4}
              max={7}
              row
              onChange={setGap}
            />
            <Slider
              label="왼쪽 점선의 자리"
              text={`${place}cm`}
              value={place}
              min={1}
              max={5}
              row
              onChange={setPlace}
            />
            <Slider
              label="오른쪽 점선을 기울인 정도"
              text={lean ? `${lean}cm` : '수직'}
              value={lean}
              min={0}
              max={4}
              row
              onChange={setLean}
            />
          </div>
        }
        picture={<FigureDiagram kind="figure" shapes={[shape]} fit={DISTANCE_FIT} />}
        result={
          <Result title="평행선 사이의 거리 = 수선의 길이" value={`${gap}cm`}>
            왼쪽 수선은 어디로 옮겨도 {gap}cm예요.{' '}
            {lean
              ? `비스듬한 오른쪽 점선은 ${slanted}로 수선보다 길어요. 두 직선을 잇는 선분 중에서 수선이 가장 짧아요.`
              : `오른쪽 점선도 수직으로 세우니 수선이 되어 똑같이 ${gap}cm예요.`}
          </Result>
        }
      />
    </Section>
  );
}

const KINDS = ['사다리꼴', '평행사변형', '마름모', '직사각형', '정사각형'] as const;
type Kind = (typeof KINDS)[number];
type View = 'parallel' | 'length' | 'angle';

const VIEWS = [
  ['parallel', '평행한 변'],
  ['length', '변의 길이'],
  ['angle', '각의 크기'],
] as const;
const MEANING: Record<Kind, string> = {
  사다리꼴: '평행한 변이 한 쌍이라도 있는 사각형',
  평행사변형: '마주 보는 두 쌍의 변이 서로 평행한 사각형',
  마름모: '네 변의 길이가 모두 같은 사각형',
  직사각형: '네 각이 모두 직각인 사각형',
  정사각형: '네 변의 길이가 모두 같고 네 각이 모두 직각인 사각형',
};
// 90° is left out: which quadrilaterals are also another kind is not taught, so a shape never turns into one
const SLANTS = [60, 70, 80, 100, 110, 120];
const HEIGHT = 3.6;
// Large enough to write all four angles inside the smallest shape, with room for the names of the largest
const QUAD_FIT: [Vec, Vec] = [
  [-6.9, -4.8],
  [6.9, 4.8],
];
const EQUAL_FIT: [Vec, Vec] = [
  [-6, -5],
  [6, 5],
];
// The names move out when the sides are made longer. Only that view gets more room, because at this scale
// the angles no longer fit inside the smallest shape.
const wider = (fit: [Vec, Vec]) => fit.map(([x, y]): Vec => [x * 1.1, y * 1.1]) as [Vec, Vec];

interface Sizes {
  // 변 ㄴㄷ, 변 ㄱㄴ, 변 ㄱㄹ of the 사다리꼴 and one side of a 마름모 or 정사각형
  base: number;
  side: number;
  top: number;
  all: number;
  slant: number;
}

// Corners ㄱㄴㄷㄹ from the top left counterclockwise, moved so that the middle of the shape stays in place
function cornersOf(kind: Kind, { base, side, top, all, slant }: Sizes): Vec[] {
  const equal = kind === '마름모' || kind === '정사각형';
  const right = kind === '직사각형' || kind === '정사각형';
  const [x, y] = toward(right ? 90 : slant);
  const bottom = equal ? all : base;
  const length = kind === '사다리꼴' ? HEIGHT / y : equal ? all : side;
  const [dx, dy] = [x * length, y * length];
  const upper = kind === '사다리꼴' ? top : bottom;
  const points: Vec[] = [
    [dx, dy],
    [0, 0],
    [bottom, 0],
    [dx + upper, dy],
  ];
  const xs = points.map((p) => p[0]);
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  return points.map(([px, py]) => [px - middle, py - dy / 2]);
}

// The side from a to b made longer at both ends, drawn dashed where it leaves the shape
function longer(a: Vec, b: Vec): NonNullable<FigureShape['lines']> {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  // They start a little away from the corner, which keeps its name outside the shape
  const from = ([x, y]: Vec, way: 1 | -1, by: number): Vec => [
    x + ux * way * by,
    y + uy * way * by,
  ];
  return [
    { from: from(a, -1, 0.2), to: from(a, -1, 1.1), dashed: true },
    { from: from(b, 1, 0.2), to: from(b, 1, 1.1), dashed: true },
  ];
}

function QuadProperties() {
  const [kind, setKind] = useState<Kind>('평행사변형');
  const [view, setView] = useState<View>('parallel');
  const [sizes, setSizes] = useState<Sizes>({ base: 7, side: 5, top: 4, all: 6, slant: 60 });
  const { base, side, top, all, slant } = sizes;
  const points = cornersOf(kind, sizes);
  const [a, b, c, d] = points;
  const trapezoid = kind === '사다리꼴';
  const equal = kind === '마름모' || kind === '정사각형';
  const right = kind === '직사각형' || kind === '정사각형';
  const fit = equal ? EQUAL_FIT : QUAD_FIT;
  const set = (key: keyof Sizes) => (value: number) =>
    setSizes((now) => ({ ...now, [key]: value }));

  const lengths = trapezoid
    ? [null, `${base}cm`, null, `${top}cm`]
    : equal
      ? [0, 1, 2, 3].map(() => `${all}cm`)
      : [`${side}cm`, `${base}cm`, `${side}cm`, `${base}cm`];
  const shape: FigureShape = {
    points,
    names: 'ㄱㄴㄷㄹ',
    ...(view === 'parallel' && {
      lines: [
        ...longer(a, d),
        ...longer(b, c),
        ...(trapezoid ? [] : [...longer(a, b), ...longer(d, c)]),
      ],
    }),
    ...(view === 'length' && {
      sides: lengths,
      equalSides: trapezoid
        ? []
        : equal
          ? [[0, 1, 2, 3]]
          : [
              [0, 2],
              [1, 3],
            ],
    }),
    ...(view === 'angle' && {
      // The square marks already say 90°
      angles: trapezoid
        ? [null, `${slant}°`]
        : right
          ? []
          : [180 - slant, slant, 180 - slant, slant].map((n) => `${n}°`),
      rightAngles: right ? [0, 1, 2, 3] : [],
    }),
  };

  const result: Record<View, [value: React.ReactNode, note: string]> = {
    parallel: trapezoid
      ? [
          '평행한 변이 1쌍',
          '변 ㄱㄹ과 변 ㄴㄷ은 양쪽으로 길게 늘여도 만나지 않아요. 변의 길이나 각을 바꾸어도 두 변은 평행해요.',
        ]
      : [
          '평행한 변이 2쌍',
          '변 ㄱㄴ과 변 ㄹㄷ, 변 ㄱㄹ과 변 ㄴㄷ은 각각 길게 늘여도 만나지 않아요. 마주 보는 두 쌍의 변이 서로 평행해요.',
        ],
    length: trapezoid
      ? [
          `변 ㄱㄹ ${top}cm, 변 ㄴㄷ ${base}cm`,
          '사다리꼴은 평행한 두 변의 길이가 달라도 돼요. 변의 길이에 정해진 규칙이 없어요.',
        ]
      : equal
        ? [
            `네 변이 모두 ${all}cm`,
            `${kind === '마름모' ? '마름모는' : '정사각형은'} 네 변의 길이가 모두 같아요.`,
          ]
        : [
            <>
              <span className="block">변 ㄱㄴ = 변 ㄹㄷ = {side}cm</span>
              <span className="block">변 ㄱㄹ = 변 ㄴㄷ = {base}cm</span>
            </>,
            `${kind}은 마주 보는 변의 길이가 같아요.`,
          ],
    angle: trapezoid
      ? [
          `각 ㄱㄴㄷ = ${degrees(slant)}`,
          '사다리꼴은 각의 크기에 정해진 규칙이 없어요. 각을 바꾸어도 변 ㄱㄹ과 변 ㄴㄷ이 평행하면 사다리꼴이에요.',
        ]
      : right
        ? [`네 각이 모두 ${degrees(90)}`, `${kind}은 네 각이 모두 직각이에요.`]
        : [
            `${degrees(slant)} + ${degrees(180 - slant)} = 180°`,
            `마주 보는 각의 크기가 같아요. 각 ㄱㄴㄷ과 각 ㄱㄹㄷ은 ${degrees(slant, ',')} 각 ㄴㄱㄹ과 각 ㄴㄷㄹ은 ${degrees(180 - slant, '예요.')} 이웃한 두 각의 크기의 합은 180°\u2060예요.`,
          ],
  };
  const cm = (key: 'base' | 'side' | 'top' | 'all', label: string, min: number, max: number) => (
    <Slider
      label={label}
      text={`${sizes[key]}cm`}
      value={sizes[key]}
      min={min}
      max={max}
      onChange={set(key)}
    />
  );

  return (
    <Section
      title="3. 사각형의 성질을 찾아봐요"
      intro="사각형을 고르고 변의 길이와 각을 바꾸어 보세요. 크기와 모양이 바뀌어도 변하지 않는 것이 그 사각형의 성질이에요."
    >
      <Activity
        resultUnder="picture"
        controls={
          <>
            <Choices
              label="사각형 고르기"
              options={KINDS.map((k) => [k, k] as const)}
              value={kind}
              onPick={setKind}
            />
            <p className="rounded-xl bg-white p-3 text-sm text-slate-700 shadow-sm">
              <strong className="text-indigo-700">{kind}</strong>: {MEANING[kind]}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 tablet:lg:grid-cols-1">
              {equal ? (
                cm('all', '한 변의 길이', 5, 7)
              ) : (
                <>
                  {trapezoid ? cm('top', '변 ㄱㄹ', 2, 5) : cm('side', '변 ㄱㄴ', 4, 6)}
                  {cm('base', '변 ㄴㄷ', 7, 9)}
                </>
              )}
              {!right && (
                <Slider
                  label="각 ㄱㄴㄷ"
                  text={`${slant}°`}
                  value={SLANTS.indexOf(slant)}
                  min={0}
                  max={SLANTS.length - 1}
                  onChange={(i) => set('slant')(SLANTS[i])}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-indigo-900">살펴볼 것</span>
              <Choices label="살펴볼 것 고르기" options={VIEWS} value={view} onPick={setView} />
            </div>
          </>
        }
        picture={
          <FigureDiagram
            kind="figure"
            shapes={[shape]}
            fit={view === 'parallel' ? wider(fit) : fit}
          />
        }
        result={
          <Result title={`${kind} ㄱㄴㄷㄹ`} value={result[view][0]}>
            {result[view][1]}
          </Result>
        }
      />
    </Section>
  );
}

export const QuadsLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicQuads}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        사각형 연구실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        직선을 돌려 수직과 평행을 찾고, 여러 가지 사각형의 변과 각을 비교해 봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '두 직선이 직각으로 만나면 서로 수직이라고 해요.',
        '아무리 길게 늘여도 만나지 않는 두 직선은 서로 평행해요.',
        '사각형은 평행한 변이 몇 쌍인지, 변의 길이와 각이 어떤지에 따라 이름이 달라요.',
      ]}
      example="평행한 변이 한 쌍이라도 있으면 사다리꼴, 두 쌍이면 평행사변형이에요."
    />

    <LabGuide />
    <TurnLine />
    <MeasureDistance />
    <QuadProperties />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      {/* One slip for each activity, not the ideas of the card above */}
      <p>
        <strong>기억해요:</strong> 평행해 보이는 두 직선도 길게 늘였을 때 만나면 평행이 아니에요.
        평행선 사이의 거리는 비스듬한 선분이 아니라 수선의 길이로 재요. 평행사변형과 마름모에서
        크기가 같은 각은 마주 보는 각이고, 이웃한 두 각은 크기의 합이 {degrees(180, '예요')}.
      </p>
    </div>
  </section>
);
