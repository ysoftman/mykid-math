import type React from 'react';
import { useState } from 'react';
import type { FigureShape } from '../../types/math';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { trianglePoints } from '../../utils/problemGenerators/triangles';
import { GameIcon } from '../GameIcon';
import { FigureDiagram } from '../Quiz/FigureDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const BASE = 6;
const MIN = 30;
// 각 ㄴㄱㄷ stays at 50° or more, so the tallest triangle still fits the picture
const MAX_SUM = 130;
const MAX = MAX_SUM - MIN;
const STEP = 5;
// Room for every triangle above with its labels, so one length is always drawn the same size
const FIT: [[number, number], [number, number]] = [
  [-3, -1.5],
  [9, 7.6],
];

const SIDE_KINDS = ['정삼각형', '이등변삼각형', '세 변의 길이가 모두 다른 삼각형'] as const;
const ANGLE_KINDS = ['예각삼각형', '직각삼각형', '둔각삼각형'] as const;
const SIDE_NAMES = ['변 ㄱㄴ', '변 ㄴㄷ', '변 ㄱㄷ'];
const ANGLE_NAMES = ['각 ㄴㄱㄷ', '각 ㄱㄴㄷ', '각 ㄱㄷㄴ'];
// Keeps "60°로" on one line; without the invisible character it can break after the °
const degrees = (n: number, ending: string) => `${n}°\u2060${ending}`;
const WHY_ANGLE = ['세 각이 모두 예각이에요.', '한 각이 직각이에요.', '한 각이 둔각이에요.'];

// Everything about the triangle with these angles at ㄴ and ㄷ. Equal sides are told from the whole
// degrees of the angles, never from the rounded lengths.
export function triangleOf(left: number, right: number) {
  const angles = [180 - left - right, left, right];
  const sin = (degree: number) => Math.sin((degree * Math.PI) / 180);
  // 변 ㄱㄴ is across from ㄷ, 변 ㄴㄷ from ㄱ and 변 ㄱㄷ from ㄴ
  const across = [angles[2], angles[0], angles[1]];
  const lengths = across.map((a) => Number(((BASE * sin(a)) / sin(angles[0])).toFixed(1)));
  const equalSides = [0, 1, 2].filter((i) => across.some((a, k) => k !== i && a === across[i]));
  const equalAngles = [0, 1, 2].filter((i) => angles.some((a, k) => k !== i && a === angles[i]));
  const largest = Math.max(...angles);
  const shape: FigureShape = {
    points: trianglePoints(left, right, BASE),
    sides: lengths.map((n) => `${n}cm`),
    angles: angles.map((a) => `${a}°`),
    rightAngles: angles.flatMap((a, i) => (a === 90 ? [i] : [])),
    equalSides: equalSides.length ? [equalSides] : [],
  };
  return {
    angles,
    lengths,
    equalSides,
    equalAngles,
    largest,
    shape,
    side: equalSides.length === 3 ? 0 : equalSides.length === 2 ? 1 : 2,
    angle: largest < 90 ? 0 : largest === 90 ? 1 : 2,
  };
}

const EXAMPLES: [string, number, number][] = [
  ['정삼각형', 60, 60],
  ['이등변삼각형, 직각삼각형', 45, 45],
  ['이등변삼각형, 둔각삼각형', 30, 30],
  ['세 변의 길이가 모두 다른 예각삼각형', 50, 60],
];

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 sm:p-4">
    <h4 className="font-extrabold text-emerald-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

const NameCard: React.FC<{ title: string; name: string; children: React.ReactNode }> = ({
  title,
  name,
  children,
}) => (
  <div className="rounded-xl bg-white p-3 shadow-sm">
    <div className="text-xs font-bold text-slate-500">{title}</div>
    <div className="mt-0.5 text-base font-black text-emerald-700">{name}</div>
    <div className="mt-1 text-xs leading-relaxed text-slate-600 tablet:text-sm">{children}</div>
  </div>
);

function MoveCorner() {
  const [[left, right], setAngles] = useState([60, 60]);
  const t = triangleOf(left, right);

  // The angle being changed wins, and the other one makes room for it
  const change = (corner: 0 | 1, value: number) => {
    const next = Math.min(MAX, Math.max(MIN, value));
    const other = Math.min(corner ? left : right, MAX_SUM - next);
    setAngles(corner ? [other, next] : [next, other]);
  };
  const control = (corner: 0 | 1) => {
    const value = corner ? right : left;
    const name = ANGLE_NAMES[corner + 1];
    const stepButton = (by: number) => (
      <button
        type="button"
        aria-label={`${name} ${STEP}° ${by > 0 ? '늘이기' : '줄이기'}`}
        disabled={by > 0 ? value >= MAX : value <= MIN}
        onClick={() => change(corner, value + by)}
        className="h-10 w-10 shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 text-lg font-black text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-40"
      >
        {by > 0 ? '+' : '−'}
      </button>
    );
    return (
      <div className="rounded-xl border border-emerald-100 bg-white p-3 tablet:lg:col-start-2">
        <div className="flex justify-between text-xs font-bold text-emerald-900 tablet:text-sm">
          <span>{name}</span>
          <span>{value}°</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          {stepButton(-STEP)}
          <input
            type="range"
            aria-label={`${name}의 크기`}
            min={MIN}
            max={MAX}
            step={STEP}
            value={value}
            onChange={(e) => change(corner, Number(e.target.value))}
            className="w-full min-w-0 cursor-pointer accent-emerald-600"
          />
          {stepButton(STEP)}
        </div>
      </div>
    );
  };

  const list = (names: string[], picked: number[]) => picked.map((i) => names[i]).join(', ');
  return (
    <Section
      title="1. 꼭짓점을 움직여 봐요"
      intro="변 ㄴㄷ은 6cm로 그대로 두고 양 끝의 각을 바꾸면 꼭짓점 ㄱ이 움직여요. 삼각형의 이름이 언제 바뀌는지 찾아보세요."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {control(0)}
        {control(1)}
        <div className="space-y-1.5 sm:col-span-2 tablet:lg:col-span-1 tablet:lg:col-start-2">
          <p className="text-xs font-bold text-emerald-900">이런 삼각형도 만들어 봐요</p>
          <div role="group" aria-label="삼각형 고르기" className="flex flex-wrap gap-2">
            {EXAMPLES.map(([name, b, c]) => (
              <button
                key={name}
                type="button"
                aria-pressed={left === b && right === c}
                onClick={() => setAngles([b, c])}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  left === b && right === c
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-emerald-200 bg-white text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        {/* A tablet held sideways has the picture on the left of everything that changes it */}
        <div className="self-center tablet:lg:col-start-1 tablet:lg:row-span-3 tablet:lg:row-start-1">
          <FigureDiagram kind="figure" shapes={[{ ...t.shape, names: 'ㄱㄴㄷ' }]} fit={FIT} />
        </div>
        <div className="space-y-2 self-center tablet:lg:col-span-2 tablet:lg:grid tablet:lg:grid-cols-2 tablet:lg:gap-3 tablet:lg:space-y-0">
          <NameCard title="변의 길이에 따른 이름" name={SIDE_KINDS[t.side]}>
            {t.side === 0 && '세 변의 길이가 모두 같아요. 이등변삼각형이라고도 할 수 있어요.'}
            {t.side === 1 && `${list(SIDE_NAMES, t.equalSides)}의 길이가 같아요.`}
            {t.side === 2 && '길이가 같은 변이 없어요.'}
          </NameCard>
          <NameCard title="각의 크기에 따른 이름" name={ANGLE_KINDS[t.angle]}>
            {WHY_ANGLE[t.angle]}
            {t.angle > 0 && ' 나머지 두 각이 예각이어도 예각삼각형이 아니에요.'}
          </NameCard>
        </div>
      </div>
      <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
        <div className="text-xs text-slate-300">세 각의 크기의 합</div>
        <div className="mt-1 whitespace-nowrap text-base font-black text-emerald-300 sm:text-xl">
          {t.angles.map((a) => `${a}°`).join(' + ')} = 180°
        </div>
        <div className="mt-2 text-sm leading-relaxed text-slate-200">
          {t.side === 0 && `정삼각형은 세 각의 크기도 모두 ${degrees(60, '로')} 같아요.`}
          {t.side === 1 &&
            `이등변삼각형은 두 각의 크기도 같아요. ${list(ANGLE_NAMES, t.equalAngles)}의 크기가 ${degrees(t.angles[t.equalAngles[0]], '로')} 같아요.`}
          {t.side === 2 && '세 변의 길이가 모두 다르면 세 각의 크기도 모두 달라요.'}
        </div>
      </div>
      <p className="text-xs text-slate-500">변의 길이는 0.1cm까지만 나타냈어요.</p>
    </Section>
  );
}

// One triangle for each cell that has any
const CARDS = [
  [65, 65],
  [100, 30],
  [45, 45],
  [60, 60],
  [50, 60],
  [30, 30],
  [90, 35],
].map(([left, right]) => triangleOf(left, right));
const isImpossible = (side: number, angle: number) => side === 0 && angle > 0;
const NEVER = [
  '',
  `정삼각형은 세 각이 모두 ${degrees(60, '라서')} 직각이 없어요. 그래서 직각삼각형이면서 정삼각형인 삼각형은 만들 수 없어요.`,
  `정삼각형은 세 각이 모두 ${degrees(60, '라서')} 둔각이 없어요. 그래서 둔각삼각형이면서 정삼각형인 삼각형은 만들 수 없어요.`,
];
const ROW_LABELS = [
  <>
    정<wbr />
    삼각형
  </>,
  <>
    이등변
    <wbr />
    삼각형
  </>,
  '세 변이 모두 다른 삼각형',
];

// All small triangles share one scale
function SmallTriangle({ shape: { points } }: { shape: FigureShape }) {
  const middle = [0, 1].map((axis) => {
    const values = points.map((p) => p[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
  return (
    <svg viewBox="-4.4 -4.4 8.8 8.8" aria-hidden="true" className="mx-auto h-12 w-12">
      <polygon
        points={points.map(([x, y]) => `${x - middle[0]},${middle[1] - y}`).join(' ')}
        fill="#a7f3d0"
        stroke="#047857"
        strokeWidth="0.35"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SortTable() {
  // Cards are placed in order, so the count tells which ones are on the table
  const [placed, setPlaced] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const card = CARDS[placed];
  const done = !card;

  const choose = (side: number, angle: number) => {
    if (isImpossible(side, angle)) {
      setFound((list) => [...new Set([...list, angle])]);
      setMessage(NEVER[angle]);
      return;
    }
    if (!card) {
      setMessage(`${ANGLE_KINDS[angle]}이면서 ${SIDE_KINDS[side]}이에요. ${WHY_ANGLE[angle]}`);
      return;
    }
    if (card.side === side && card.angle === angle) {
      setPlaced(placed + 1);
      setMessage(
        `맞아요! ${['세 변의 길이가 모두 같고', '두 변의 길이가 같고', '세 변의 길이가 모두 다르고'][side]}, ${WHY_ANGLE[angle]}`,
      );
      return;
    }
    setMessage(
      [
        card.side !== side &&
          `세 변의 길이 ${card.lengths.map((n) => `${n}cm`).join(', ')} 중에 같은 것이 몇 개인지 다시 세어 보세요.`,
        card.angle !== angle && `가장 큰 각 ${degrees(card.largest, '를')} 직각과 비교해 보세요.`,
      ]
        .filter(Boolean)
        .join(' '),
    );
  };

  return (
    <Section
      title="2. 삼각형을 표에 놓아 봐요"
      intro="삼각형에 맞는 칸을 누르세요. 정삼각형은 이등변삼각형이라고도 할 수 있지만 여기서는 정삼각형 줄에 놓아요. 어떤 삼각형도 놓을 수 없는 칸도 있어요."
    >
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-center text-sm font-bold text-emerald-900">
            {done ? '삼각형을 모두 놓았어요' : `놓을 삼각형 ${placed + 1} / ${CARDS.length}`}
          </p>
          {card ? (
            <FigureDiagram kind="figure" shapes={[{ ...card.shape, equalSides: [] }]} fit={FIT} />
          ) : (
            <div className="rounded-xl bg-white p-4 text-center text-sm leading-relaxed text-slate-700 shadow-sm">
              <p>
                빈칸으로 남은 두 칸에는 어떤 삼각형도 놓을 수 없어요. 정삼각형은 세 각이 모두{' '}
                {degrees(60, '라서')} 직각이나 둔각이 없기 때문이에요.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPlaced(0);
                  setFound([]);
                  setMessage('');
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800"
              >
                <GameIcon name="uiUndo" />
                다시 하기
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <table className="w-full table-fixed border-separate border-spacing-1 text-center tablet:border-spacing-2">
            <thead>
              <tr className="text-xs font-bold text-emerald-900">
                <td className="tablet:w-19 tablet:lg:w-28" />
                {['예각', '직각', '둔각'].map((name) => (
                  <th key={name} scope="col" className="py-1">
                    {name}
                    <wbr />
                    삼각형
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SIDE_KINDS.map((sideName, side) => (
                <tr key={sideName}>
                  <th scope="row" className="text-xs font-bold leading-snug text-emerald-900">
                    {ROW_LABELS[side]}
                  </th>
                  {ANGLE_KINDS.map((angleName, angle) => {
                    const here = CARDS.slice(0, placed).find(
                      (c) => c.side === side && c.angle === angle,
                    );
                    const never = isImpossible(side, angle) && (done || found.includes(angle));
                    return (
                      <td key={angleName} className="p-0">
                        <button
                          type="button"
                          aria-label={`${sideName}, ${angleName} 칸${here ? ', 삼각형을 놓음' : never ? ', 만들 수 없음' : ''}`}
                          onClick={() => choose(side, angle)}
                          className={`flex h-16 w-full items-center justify-center rounded-lg border text-xs font-bold leading-tight transition-colors ${
                            never
                              ? 'border-slate-300 bg-slate-200 text-slate-600'
                              : 'border-emerald-200 bg-white text-slate-400 hover:bg-emerald-100'
                          }`}
                        >
                          {here && <SmallTriangle shape={here.shape} />}
                          {never && (
                            <span>
                              만들 수<br />
                              없어요
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p
            aria-live="polite"
            className="min-h-16 rounded-xl bg-white p-3 text-sm leading-relaxed text-slate-700 shadow-sm"
          >
            {message || '세 변의 길이와 가장 큰 각을 살펴보고 칸을 골라 보세요.'}
          </p>
        </div>
      </div>
    </Section>
  );
}

export const TrianglesLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicTriangles}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        삼각형 연구실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        변의 길이와 각의 크기에 따라 삼각형의 이름이 어떻게 달라지는지 알아봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '두 변의 길이가 같은 삼각형은 이등변삼각형, 세 변의 길이가 같은 삼각형은 정삼각형이에요.',
        '세 각이 모두 예각이면 예각삼각형, 한 각이 직각이면 직각삼각형, 한 각이 둔각이면 둔각삼각형이에요.',
        '그래서 삼각형 하나에 변에 따른 이름과 각에 따른 이름을 함께 붙일 수 있어요.',
      ]}
      example="두 변의 길이가 같고 한 각이 직각인 삼각형은 이등변삼각형이면서 직각삼각형이에요."
    />

    <LabGuide />
    <MoveCorner />
    <SortTable />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      <p>
        <strong>기억해요:</strong> 이등변삼각형은 두 변의 길이가 같고 두 각의 크기도 같아요.
        정삼각형은 세 변의 길이가 같고 세 각이 모두 {degrees(60, '예요.')} 예각이 있다고 모두
        예각삼각형은 아니고, 세 각이 모두 예각이어야 예각삼각형이에요.
      </p>
    </div>
  </section>
);
