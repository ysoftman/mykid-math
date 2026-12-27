import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula, josa } from '../../utils/mathHelpers';
import {
  additions,
  ORDINALS,
  SHAPES,
  type ShapeRule,
} from '../../utils/problemGenerators/relations';
import { GameIcon } from '../GameIcon';
import { ShapePatternDiagram } from '../Quiz/ShapePatternDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type Op = '+' | '-';
type Two = [front: number, back: number];

const OPS = {
  '+': {
    label: '덧셈',
    start: [
      [12, 8],
      [10, 8],
    ] as [Two, Two],
    front: [1, 15],
    back: [1, 15],
    rule: '한 수가 커진 만큼 다른 수가 작아지면 더한 값이 같아요.',
    example: '12 + 8 = 10 + 10 (앞의 수가 2만큼 작아지고 뒤의 수가 2만큼 커졌어요)',
    together: [
      { label: '앞의 수 1 작게, 뒤의 수 1 크게', by: [-1, 1] },
      { label: '앞의 수 1 크게, 뒤의 수 1 작게', by: [1, -1] },
    ],
  },
  '-': {
    label: '뺄셈',
    start: [
      [15, 6],
      [18, 6],
    ] as [Two, Two],
    front: [11, 25],
    back: [1, 10],
    rule: '두 수가 똑같이 커지거나 똑같이 작아지면 뺀 값이 같아요.',
    example: '15 - 6 = 18 - 9 (앞의 수와 뒤의 수가 똑같이 3만큼 커졌어요)',
    together: [
      { label: '두 수 모두 1 크게', by: [1, 1] },
      { label: '두 수 모두 1 작게', by: [-1, -1] },
    ],
  },
};

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-purple-100 bg-purple-50/60 p-4">
    <h4 className="font-extrabold text-purple-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

function Tabs<T extends string>({
  name,
  tabs,
  chosen,
  onChoose,
}: {
  name: string;
  tabs: [T, string][];
  chosen: T;
  onChoose: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={name}
      className="flex w-fit flex-wrap gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
    >
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={chosen === id}
          onClick={() => onChoose(id)}
          className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors ${
            chosen === id
              ? 'bg-purple-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-purple-100 hover:text-slate-900'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const Slider: React.FC<{
  label: string;
  // What a screen reader calls it, for a label that several sliders share
  name?: string;
  value: number;
  text?: string;
  min: number;
  max: number;
  onChange: (n: number) => void;
}> = ({ label, name, value, text, min, max, onChange }) => (
  <label className="block min-w-0 flex-1">
    <span className="flex justify-between text-xs font-bold text-slate-600">
      {label}
      <span>{text ?? value}</span>
    </span>
    <input
      type="range"
      aria-label={name}
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 w-full cursor-pointer accent-purple-600"
    />
  </label>
);

// The heavier side goes down, a little more for every unit up to a limit
function Scale({ texts, sizes }: { texts: [string, string]; sizes: Two }) {
  const gap = sizes[0] - sizes[1];
  const tilt = Math.max(-12, Math.min(12, gap * 2)) * (Math.PI / 180);
  const pivot = { x: 160, y: 98 };
  const [dx, dy] = [100 * Math.cos(tilt), 100 * Math.sin(tilt)];
  const ends = [
    { x: pivot.x - dx, y: pivot.y + dy },
    { x: pivot.x + dx, y: pivot.y - dy },
  ];
  const state =
    gap === 0 ? '어느 쪽으로도 기울지 않았어요' : `${gap > 0 ? '왼쪽' : '오른쪽'}으로 기울었어요`;
  return (
    <svg
      viewBox="0 0 320 146"
      role="img"
      aria-label={`저울의 왼쪽은 ${texts[0]}, 오른쪽은 ${texts[1]}. ${state}.`}
      className="mx-auto w-full max-w-md"
    >
      <path d="M160 98 L136 140 H184 Z" fill="#6b21a8" />
      <line
        x1={ends[0].x}
        y1={ends[0].y}
        x2={ends[1].x}
        y2={ends[1].y}
        stroke="#6b21a8"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx={pivot.x} cy={pivot.y} r="6" fill="#f3e8ff" stroke="#6b21a8" strokeWidth="3" />
      {ends.map(({ x, y }, i) => (
        <g key={i === 0 ? 'left' : 'right'} transform={`translate(${x} ${y})`}>
          <line x1="0" y1="0" x2="0" y2="-12" stroke="#6b21a8" strokeWidth="5" />
          <rect
            x="-36"
            y="-45"
            width="72"
            height="30"
            rx="5"
            fill="#ffffff"
            stroke="#6b21a8"
            strokeWidth="2"
          />
          <line
            x1="-46"
            y1="-13"
            x2="46"
            y2="-13"
            stroke="#6b21a8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <text x="0" y="-24.5" textAnchor="middle" fontSize="16" fontWeight="800" fill="#3b0764">
            {texts[i]}
          </text>
        </g>
      ))}
      <circle cx="160" cy="46" r="21" fill={gap === 0 ? '#047857' : '#be123c'} />
      <text x="160" y="56" textAnchor="middle" fontSize="29" fontWeight="800" fill="#ffffff">
        {gap === 0 ? '=' : '≠'}
      </text>
    </svg>
  );
}

const CELL = 10;
const BAR = 24;

// Both sides as rows of squares of one size; a dashed line marks where the left one ends
function Bars({ op, sides, sizes }: { op: Op; sides: [Two, Two]; sizes: Two }) {
  const names = ['왼쪽', '오른쪽'];
  const tops = [20, 54];
  const texts = sides.map(([a, b], i) => `${names[i]} ${a} ${op} ${b} = ${sizes[i]}`);
  const end = 10 + sizes[0] * CELL;
  return (
    <svg
      viewBox="0 0 320 98"
      role="img"
      aria-label={`같은 크기의 칸으로 나타낸 막대: ${texts.join(', ')}`}
      className="mx-auto w-full max-w-md"
    >
      {sides.map(([a, b], i) => (
        <g key={names[i]}>
          <text x="10" y={i === 0 ? 13 : 93} fontSize="14" fontWeight="700" fill="#581c87">
            {texts[i]}
          </text>
          {Array.from({ length: op === '+' ? a + b : a }, (_, k) => {
            const x = 10 + k * CELL;
            const second = k >= (op === '+' ? a : a - b);
            return (
              <g key={k}>
                <rect
                  x={x}
                  y={tops[i]}
                  width={CELL}
                  height={BAR}
                  fill={!second ? '#c4b5fd' : op === '+' ? '#fbbf24' : '#ffffff'}
                  stroke="#475569"
                  strokeWidth="1"
                />
                {second && op === '-' && (
                  <line
                    x1={x + 2}
                    y1={tops[i] + BAR - 4}
                    x2={x + CELL - 2}
                    y2={tops[i] + 4}
                    stroke="#be123c"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}
        </g>
      ))}
      <line
        x1={end}
        y1={tops[0] - 3}
        x2={end}
        y2={tops[1] + BAR + 3}
        stroke="#be123c"
        strokeWidth="2.5"
        strokeDasharray="4 3"
      />
    </svg>
  );
}

const moved = (by: number, end: '고' | '아요') =>
  `${Math.abs(by)}만큼 ${end === '고' ? (by > 0 ? '크고' : '작고') : by > 0 ? '커요' : '작아요'}`;

// The kind of calculation is chosen here and kept by the lab, whose concept card follows it
function Balance({ op, onOp }: { op: Op; onOp: (op: Op) => void }) {
  const [sides, setSides] = useState(OPS[op].start);
  const { front, back, together, rule } = OPS[op];
  const [left, right] = sides;
  const size = ([a, b]: Two) => (op === '+' ? a + b : a - b);
  const sizes: Two = [size(left), size(right)];
  const gap = sizes[1] - sizes[0];
  const texts = sides.map(([a, b]) => `${a} ${op} ${b}`) as [string, string];
  const same = texts[0] === texts[1];

  const set = (side: number, place: number, value: number) =>
    setSides(
      sides.map((two, i) => (i === side ? two.map((n, k) => (k === place ? value : n)) : two)) as [
        Two,
        Two,
      ],
    );
  const inside = (n: number, [min, max]: number[]) => n >= min && n <= max;

  return (
    <Section
      title="1. 양쪽의 크기가 같을까요?"
      intro="수를 바꾸면 저울이 기울어요. 어느 쪽으로도 기울지 않을 때만 등호(=)를 쓸 수 있어요. ≠는 양쪽의 크기가 같지 않다는 표시예요."
    >
      <Tabs
        name="계산 고르기"
        tabs={[
          ['+', OPS['+'].label],
          ['-', OPS['-'].label],
        ]}
        chosen={op}
        onChoose={(id) => {
          onOp(id);
          setSides(OPS[id].start);
        }}
      />

      {/* A tablet held sideways has the numbers beside the picture they change */}
      <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-2 tablet:lg:items-center tablet:lg:gap-5 tablet:lg:space-y-0">
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 tablet:lg:grid-cols-1">
            {sides.map(([a, b], i) => (
              <div
                key={i === 0 ? 'left' : 'right'}
                className="rounded-xl border border-purple-100 bg-white p-3"
              >
                <div className="text-xs font-bold text-purple-900">
                  {i === 0 ? '왼쪽' : '오른쪽'}: {texts[i]}
                </div>
                <div className="mt-2 flex gap-4">
                  <Slider
                    label="앞의 수"
                    name={`${i === 0 ? '왼쪽' : '오른쪽'} 식의 앞의 수`}
                    value={a}
                    min={front[0]}
                    max={front[1]}
                    onChange={(n) => set(i, 0, n)}
                  />
                  <Slider
                    label="뒤의 수"
                    name={`${i === 0 ? '왼쪽' : '오른쪽'} 식의 뒤의 수`}
                    value={b}
                    min={back[0]}
                    max={back[1]}
                    onChange={(n) => set(i, 1, n)}
                  />
                </div>
              </div>
            ))}
          </div>

          <div>
            <p className="text-sm font-bold text-slate-700">오른쪽의 두 수를 함께 바꾸기</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {together.map(({ label, by }) => {
                const next: Two = [right[0] + by[0], right[1] + by[1]];
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={!inside(next[0], front) || !inside(next[1], back)}
                    onClick={() => setSides([left, next])}
                    className="rounded-xl bg-purple-600 px-3 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <Scale texts={texts} sizes={sizes} />
          <Bars op={op} sides={sides} sizes={sizes} />
        </div>
      </div>

      <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
        <div className="text-xl font-black text-amber-300 sm:text-2xl">
          <span className="whitespace-nowrap">{texts[0]}</span> {gap === 0 ? '=' : '≠'}{' '}
          <span className="whitespace-nowrap">{texts[1]}</span>
        </div>
        <p aria-live="polite" className="mt-2 text-sm leading-relaxed text-slate-200">
          왼쪽은 {sizes[0]}, 오른쪽은 {sizes[1]}
          {copula(sizes[1])}.{' '}
          {gap !== 0
            ? `오른쪽이 ${Math.abs(gap)}만큼 더 ${gap > 0 ? '커서' : '작아서'} 등호를 쓸 수 없어요.`
            : same
              ? "양쪽의 식이 똑같아요. '오른쪽의 두 수를 함께 바꾸기' 단추를 눌러 보세요."
              : `왼쪽과 비교하면 오른쪽은 앞의 수가 ${moved(right[0] - left[0], '고')}, 뒤의 수${op === '+' ? '는' : '도'} ${moved(right[1] - left[1], '아요')}. ${rule}`}
        </p>
      </div>
    </Section>
  );
}

const SHAPE_TABS = [
  ['corner', 'ㄴ자 모양'],
  ['cross', '십자 모양'],
  ['stairs', '계단 모양'],
  ['square', '정사각형 모양'],
] as [keyof typeof SHAPES, string][];
const MAX_STAGE = 6;

function growth(rule: ShapeRule) {
  const [, second, third] = additions(rule, 3);
  return second === third
    ? `한 단계마다 사각형이 ${second}개씩 늘어나요.`
    : `늘어나는 수가 ${second}개, ${third}개처럼 한 단계마다 ${third - second}개씩 많아져요.`;
}

function ShapeStages() {
  const [shape, setShape] = useState<keyof typeof SHAPES>('corner');
  const [stage, setStage] = useState(3);
  const rule = SHAPES[shape];
  const stagesTo = (n: number) => Array.from({ length: n }, (_, i) => rule(i + 1));
  const terms = additions(rule, stage);
  const count = rule(stage).length;
  const fresh = terms[stage - 1];

  return (
    <Section
      title="2. 모양이 어떻게 커질까요?"
      intro="단계를 하나씩 늘려 보세요. 새로 생긴 사각형은 노란색으로 나타나요. 식에는 새로 생긴 사각형의 수가 하나씩 더해져요."
    >
      <div className="space-y-3 tablet:lg:flex tablet:lg:items-center tablet:lg:gap-5 tablet:lg:space-y-0">
        <Tabs name="모양 고르기" tabs={SHAPE_TABS} chosen={shape} onChoose={setShape} />
        <div className="flex-1 rounded-xl border border-purple-100 bg-white p-3">
          <Slider
            label="단계"
            value={stage}
            text={ORDINALS[stage - 1]}
            min={1}
            max={MAX_STAGE}
            onChange={setStage}
          />
        </div>
      </div>

      <ShapePatternDiagram
        kind="shape-pattern"
        stages={stagesTo(stage)}
        fit={stagesTo(MAX_STAGE)}
        showNew
      />
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-bold text-slate-700">
        {[
          ['bg-violet-300', '앞 모양에도 있던 사각형'],
          ['bg-amber-400', '새로 생긴 사각형'],
        ].map(([color, label]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`h-3.5 w-3.5 border border-slate-600 ${color}`} />
            {label}
          </li>
        ))}
      </ul>

      <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
        <div className="text-xs text-slate-300">{ORDINALS[stage - 1]} 모양의 사각형 수</div>
        <div className="mt-1 text-xl font-black sm:text-2xl">
          {terms.map((n, i) => (
            // The number of new squares has their color
            <span key={ORDINALS[i]} className="whitespace-nowrap">
              {i > 0 && <span className="text-slate-300">{' + '}</span>}
              <span className={i > 0 && i === stage - 1 ? 'text-amber-300' : 'text-violet-300'}>
                {n}
              </span>
            </span>
          ))}
          {stage > 1 && <span className="whitespace-nowrap"> = {count}</span>}
        </div>
        <p aria-live="polite" className="mt-2 text-sm leading-relaxed text-slate-200">
          {stage === 1
            ? `첫째 모양은 사각형이 ${count}개예요. 단계를 늘려 보세요.`
            : `${ORDINALS[stage - 1]} 모양은 ${ORDINALS[stage - 2]} 모양보다 사각형이 ${fresh}개 많아요. ${growth(rule)}`}
          {shape === 'square' &&
            stage > 1 &&
            ` ${stage} × ${stage} = ${josa(count, '으로')}도 구할 수 있어요.`}
        </p>
        {stage < MAX_STAGE && (
          <p className="mt-1 text-sm font-bold text-amber-200">
            {ORDINALS[stage]} 모양은 사각형이 몇 개일까요? 먼저 생각해 보고 단계를 늘려 확인해요.
          </p>
        )}
      </div>
    </Section>
  );
}

export const RelationsLab: React.FC = () => {
  const [op, setOp] = useState<Op>('+');
  return (
    <section className="space-y-5 rounded-2xl border border-purple-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicRelations}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          관계와 규칙 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          저울로 등호의 뜻을 알아보고, 모양이 커지는 규칙을 찾아 식으로 나타내 봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '등호(=)는 왼쪽과 오른쪽의 크기가 같을 때만 쓰는 표시예요.',
          `${OPS[op].label}에서는 ${OPS[op].rule}`,
          '규칙은 바로 앞의 것과 비교해서 얼마나 달라졌는지 보면 찾을 수 있어요.',
        ]}
        example={OPS[op].example}
      />
      <LabGuide />
      <Balance op={op} onOp={setOp} />
      <ShapeStages />

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 등호(=) 바로 뒤에 꼭 계산한 답만 오는 것은 아니에요.{' '}
          <span className="whitespace-nowrap">12 + 8 = 10 + 10처럼</span> 크기가 같은 두 식을 이을
          수도 있어요. 찾은 규칙이 맞는지는 다음 모양을 먼저 생각해 보고 확인해요.
        </p>
      </div>
    </section>
  );
};
