import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { AxisGraphDiagram } from '../Quiz/AxisGraphDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const FRUITS = ['사과', '딸기', '포도', '귤'];
const MOST = 10;

const TREES = [
  { label: '햇살', value: 40 },
  { label: '달빛', value: 20 },
  { label: '별빛', value: 30 },
  { label: '무지개', value: 10 },
];
const TALLEST = Math.max(...TREES.map((tree) => tree.value));
// The paper keeps its 20 squares, so a bigger square makes the same bar shorter
const ROWS = 20;
const SIZES = [2, 5, 10];

const PUZZLES = [
  { labels: ['축구', '야구', '농구', '수영'], values: [16, 8, 10, 12], hidden: 3 },
  { labels: ['축구', '야구', '농구', '수영'], values: [6, 14, 18, 4], hidden: 1 },
  { labels: ['축구', '야구', '농구', '수영'], values: [12, 20, 6, 8], hidden: 2 },
  { labels: ['축구', '야구', '농구', '수영'], values: [18, 10, 14, 16], hidden: 0 },
];
const PUZZLE_STEP = 2;

const add = (values: number[]) => values.reduce((a, b) => a + b, 0);

// Keeps one step of a calculation on one line
const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 sm:p-4">
    <h4 className="font-extrabold text-blue-950">{title}</h4>
    <p className="text-sm leading-relaxed text-slate-600">{intro}</p>
    {children}
  </div>
);

// One choice out of a few, as a row of buttons
function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; text: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
      {label}
      <div
        role="group"
        aria-label={label}
        className="flex gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
      >
        {options.map(({ id, text }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={value === id}
            className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors ${
              value === id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-blue-100 hover:text-slate-900'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const Result: React.FC<{ note: React.ReactNode; children: React.ReactNode }> = ({
  note,
  children,
}) => (
  <div aria-live="polite" className="rounded-2xl bg-slate-900 p-4 text-center">
    <div className="text-lg font-black text-blue-200 sm:text-xl">{children}</div>
    <div className="mt-2 text-sm leading-relaxed text-slate-200 tablet:text-balance">{note}</div>
  </div>
);

// The bars, the table and the total all show the same counts
function BuildGraph() {
  const [counts, setCounts] = useState([8, 6, 10, 3]);
  const [way, setWay] = useState<'up' | 'side'>('up');
  const total = add(counts);
  const [high, low] = [Math.max(...counts), Math.min(...counts)];
  const named = (count: number) => FRUITS.filter((_, i) => counts[i] === count).join(', ');
  const change = (index: number, count: number) =>
    setCounts(counts.map((old, i) => (i === index ? count : old)));

  return (
    <Section
      title="1. 막대를 눌러 막대그래프를 만들어요"
      intro="그래프에서 막대 끝이 올 눈금을 눌러 보세요. 표의 +, − 단추를 눌러도 돼요. 그래프, 표, 합계가 함께 바뀌어요."
    >
      <Choice
        label="막대의 방향"
        options={[
          { id: 'up', text: '세로 막대' },
          { id: 'side', text: '가로 막대' },
        ]}
        value={way}
        onChange={setWay}
      />
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
        <AxisGraphDiagram
          kind="axis-graph"
          type="bar"
          title="좋아하는 과일별 학생 수"
          unit="명"
          itemUnit="과일"
          to={MOST}
          step={1}
          horizontal={way === 'side'}
          items={FRUITS.map((label, i) => ({ label, value: counts[i] }))}
          onPick={change}
        />
        <table className="w-full text-center text-sm">
          <thead>
            <tr className="bg-blue-600 text-white">
              <th className="rounded-tl-lg p-2">과일</th>
              <th className="rounded-tr-lg p-2">학생 수</th>
            </tr>
          </thead>
          <tbody>
            {FRUITS.map((label, i) => (
              <tr key={label} className="border-b border-blue-100 bg-white">
                <td className="p-1 font-bold text-slate-700">{label}</td>
                <td className="p-1">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      aria-label={`${label} 1명 줄이기`}
                      disabled={counts[i] === 0}
                      onClick={() => change(i, counts[i] - 1)}
                      className="w-11 rounded-lg bg-slate-200 text-lg font-bold text-slate-800 hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      −
                    </button>
                    <span className="w-12 font-black text-blue-800">{counts[i]}명</span>
                    <button
                      type="button"
                      aria-label={`${label} 1명 늘리기`}
                      disabled={counts[i] === MOST}
                      onClick={() => change(i, counts[i] + 1)}
                      className="w-11 rounded-lg bg-blue-600 text-lg font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            <tr className="bg-blue-100 font-black text-blue-950">
              <td className="rounded-bl-lg p-2">합계</td>
              <td className="rounded-br-lg p-2">{total}명</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Result
        note={
          high === low ? (
            '모든 막대의 길이가 같아요. 학생 수가 모두 같다는 뜻이에요.'
          ) : (
            <>
              가장 긴 막대는 {named(high)} {high}명, 가장 짧은 막대는 {named(low)} {low}명이에요.
              차는{' '}
              <Keep>
                {high} - {low} = {high - low}명이에요.
              </Keep>
            </>
          )
        }
      >
        {counts.join(' + ')} = {total}명
      </Result>
      <p className="text-sm leading-relaxed text-blue-950">
        {way === 'up'
          ? '세로 막대그래프는 가로에 과일, 세로에 학생 수를 나타내요.'
          : '가로 막대그래프는 가로에 학생 수, 세로에 과일을 나타내요.'}{' '}
        방향이 달라도 막대의 길이는 학생 수를 나타내요.
      </p>
    </Section>
  );
}

// The same four numbers on paper whose squares are worth 2, 5 or 10
function ChangeStep() {
  const [size, setSize] = useState(5);
  return (
    <Section
      title="2. 눈금 한 칸의 크기를 바꿔요"
      intro={`같은 자료를 눈금이 ${ROWS}칸인 종이에 그려요. 눈금 한 칸의 크기를 바꾸면 막대가 몇 칸이 되는지 살펴보세요.`}
    >
      <Choice
        label="눈금 한 칸"
        options={SIZES.map((id) => ({ id, text: `${id}그루` }))}
        value={size}
        onChange={setSize}
      />
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
        <AxisGraphDiagram
          kind="axis-graph"
          type="bar"
          title="마을별 나무 수"
          unit="그루"
          itemUnit="마을"
          to={ROWS * size}
          step={size}
          items={TREES}
        />
        <table className="w-full text-center text-sm">
          <thead>
            <tr className="bg-blue-600 text-white">
              <th className="rounded-tl-lg p-2">마을</th>
              <th className="p-2">나무 수</th>
              <th className="rounded-tr-lg p-2">막대의 칸 수</th>
            </tr>
          </thead>
          <tbody>
            {TREES.map(({ label, value }) => (
              <tr key={label} className="border-b border-blue-100 bg-white">
                <td className="p-2 font-bold text-slate-700">{label}</td>
                <td className="whitespace-nowrap p-2">{value}그루</td>
                <td className="whitespace-nowrap p-2">
                  <span className="text-xs text-slate-500">
                    {value} ÷ {size} ={' '}
                  </span>
                  <strong className="text-blue-800">{value / size}칸</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Result note="눈금 한 칸의 크기가 커지면 막대의 칸 수는 줄어들어요. 하지만 막대가 나타내는 나무 수는 그대로예요.">
        가장 큰 수: {TALLEST} ÷ {size} = {TALLEST / size}칸
      </Result>
      <p className="text-sm leading-relaxed text-blue-950">
        가장 큰 수까지 나타내야 하니까 눈금은 적어도 {TALLEST / size}칸 있어야 해요. 한 칸을 너무
        크게 정하면 막대가 모두 짧아져서 길이를 비교하기 어려워요.
      </p>
    </Section>
  );
}

// One bar is missing; the total tells how long it is
function FindBar() {
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState(0);
  const { labels, values, hidden } = PUZZLES[index];
  const total = add(values);
  const known = values.filter((_, i) => i !== hidden);
  const rest = total - add(known) - guess;
  const name = labels[hidden];

  return (
    <Section
      title="3. 합계로 모르는 막대를 찾아요"
      intro={`어느 초등학교 학생들이 좋아하는 운동을 조사했더니 학생 수의 합계가 ${total}명이었어요. 막대를 움직여 ${josa(name, '을')} 좋아하는 학생 수를 찾아보세요.`}
    >
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
        <AxisGraphDiagram
          kind="axis-graph"
          type="bar"
          title="좋아하는 운동별 학생 수"
          unit="명"
          itemUnit="운동"
          to={20}
          step={PUZZLE_STEP}
          items={labels.map((label, i) => ({
            label,
            value: i === hidden ? guess || null : values[i],
          }))}
        />
        <div className="space-y-3">
          <label className="block rounded-xl border border-blue-100 bg-white p-3">
            <span className="flex justify-between text-sm font-bold text-blue-950">
              {name} 막대
              <span>{guess ? `${guess}명` : '?'}</span>
            </span>
            <input
              type="range"
              min="0"
              max="20"
              step={PUZZLE_STEP}
              value={guess}
              onChange={(e) => setGuess(Number(e.target.value))}
              className="mt-1 w-full cursor-pointer accent-blue-600"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setIndex((index + 1) % PUZZLES.length);
              setGuess(0);
            }}
            className="w-full rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
          >
            다른 자료로 해 보기
          </button>
        </div>
      </div>
      <Result
        note={
          rest === 0 ? (
            <>
              맞아요! 합계에서 그려진 세 막대의 합을 빼면{' '}
              <Keep>
                {total} - {add(known)} = {guess}명이에요.
              </Keep>
            </>
          ) : guess === 0 ? (
            `그려진 세 막대의 수를 모두 더해서 합계 ${total}명에서 빼 보세요.`
          ) : rest > 0 ? (
            `합계 ${total}명보다 적어요. 막대를 더 길게 해 보세요.`
          ) : (
            `합계 ${total}명보다 많아요. 막대를 더 짧게 해 보세요.`
          )
        }
      >
        {known.join(' + ')} + {guess || '□'} = {guess ? `${add(known) + guess}명` : `${total}명`}
      </Result>
    </Section>
  );
}

export const BarGraphsLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicBarGraphs}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        막대그래프 실험실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        막대의 길이와 눈금 한 칸의 크기를 바꾸며 막대그래프를 만들고 읽어 봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '막대그래프는 조사한 수를 막대의 길이로 나타낸 그래프예요.',
        '막대가 길수록 수가 많아서 많고 적음이 한눈에 보여요.',
        '막대의 칸 수에 눈금 한 칸의 크기를 곱하면 막대가 나타내는 수예요.',
      ]}
      example="눈금 한 칸이 2명일 때 5칸인 막대: 5 × 2 = 10명"
    />

    <LabGuide />

    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
      <GameIcon name="grSurvey" className="h-10 w-10 shrink-0" />
      <p className="text-sm leading-relaxed text-blue-950">
        <strong>표</strong>에서는 수와 합계를 바로 알 수 있어요. <strong>막대그래프</strong>에서는
        막대의 길이만 보고도 어느 것이 많고 적은지 한눈에 비교할 수 있어요.
      </p>
    </div>

    <BuildGraph />
    <ChangeStep />
    <FindBar />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      <p>
        <strong>기억해요:</strong> 막대그래프를 읽을 때는 눈금 한 칸의 크기부터 알아봐요. 눈금 한
        칸의 크기를 바꾸면 막대의 칸 수는 달라져도 막대가 나타내는 수는 그대로예요.
      </p>
    </div>
  </section>
);
