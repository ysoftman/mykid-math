import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula, josa } from '../../utils/mathHelpers';
import { fractionBars, mixedText } from '../../utils/problemGenerators/fractionAdd';
import { GameIcon } from '../GameIcon';
import { Fraction, MathText } from '../MathText';
import { FractionBarsDiagram } from '../Quiz/FractionBarsDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

// A line can break on either side of a stacked fraction, so one step of an equation stays on one line
const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

// A tablet held sideways puts the controls beside the picture they change; elsewhere it is one column
const SIDE_BY_SIDE =
  'space-y-3 tablet:lg:grid tablet:lg:grid-cols-[22rem_minmax(0,1fr)] tablet:lg:items-start tablet:lg:gap-3 tablet:lg:space-y-0';

// "2", "3/5" or "2 3/5" for this many cells of 1/den
const Mixed: React.FC<{ cells: number; den: number }> = ({ cells, den }) => {
  const [whole, rest] = [Math.floor(cells / den), cells % den];
  return (
    <>
      {(whole > 0 || rest === 0) && whole}
      {rest > 0 && <Fraction num={rest} den={den} />}
    </>
  );
};

const Slider: React.FC<{
  label: string;
  // What a screen reader calls it, for a label that several sliders share
  name?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}> = ({ label, name, value, min, max, onChange }) => (
  <label className="block min-w-0 flex-1">
    <span className="flex justify-between text-xs font-bold text-slate-600">
      {label}
      <span>{value}</span>
    </span>
    <input
      // The browser lowers the value by itself when max drops, and React, not knowing, would then ignore a
      // drag back to the old value. A new max starts a new input.
      key={max}
      type="range"
      aria-label={name}
      min={min}
      max={max}
      value={value}
      // Only one value left, such as 0 wholes to take from 1
      disabled={min === max}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 w-full cursor-pointer accent-indigo-600 tablet:block disabled:cursor-not-allowed disabled:opacity-50"
    />
  </label>
);

const Controls: React.FC<{
  title: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, className = '', children }) => (
  <div className={`rounded-xl border border-indigo-100 bg-white p-3 ${className}`}>
    <div className="text-xs font-bold text-indigo-900 tablet:text-sm">{title}</div>
    <div className="mt-2 flex grow gap-4">{children}</div>
  </div>
);

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
    <h4 className="font-extrabold text-indigo-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

const Equation: React.FC<{ note: string; className?: string; children: React.ReactNode }> = ({
  note,
  className = '',
  children,
}) => (
  <div className={`rounded-2xl bg-slate-900 p-4 text-center text-white ${className}`}>
    <div className="text-lg font-black leading-loose text-amber-300 sm:text-xl">{children}</div>
    <div className="mt-2 text-sm leading-relaxed text-slate-200">
      <MathText text={note} />
    </div>
  </div>
);

// Two proper fractions put end to end; past 1 the cells run on into the next bar
function JoinBars() {
  const [den, setDen] = useState(5);
  const [first, setFirst] = useState(3);
  const [second, setSecond] = useState(4);
  const total = first + second;
  const joined = fractionBars(den, first, { more: second });

  return (
    <Section
      title="1. 띠를 이어 붙여 더해요"
      intro="색칠한 칸을 이어 붙이면 모두 몇 칸인지 세어 봐요. 띠 하나가 가득 차면 1이 되고 남은 칸은 다음 띠로 넘어가요."
    >
      <div className={SIDE_BY_SIDE}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 tablet:lg:grid-cols-1">
          <Controls title="두 분수의 분모">
            <Slider
              label="분모"
              name="두 분수의 분모"
              value={den}
              min={3}
              max={12}
              onChange={(d) => {
                setDen(d);
                setFirst(Math.min(first, d - 1));
                setSecond(Math.min(second, d - 1));
              }}
            />
          </Controls>
          <Controls
            title={
              <>
                첫 번째 분수: <Fraction num={first} den={den} />
              </>
            }
          >
            <Slider
              label="분자"
              name="첫 번째 분수의 분자"
              value={first}
              min={1}
              max={den - 1}
              onChange={setFirst}
            />
          </Controls>
          <Controls
            title={
              <>
                두 번째 분수: <Fraction num={second} den={den} />
              </>
            }
          >
            <Slider
              label="분자"
              name="두 번째 분수의 분자"
              value={second}
              min={1}
              max={den - 1}
              onChange={setSecond}
            />
          </Controls>
        </div>

        <FractionBarsDiagram
          kind="fraction-bars"
          den={den}
          bars={[
            { filled: first, caption: `첫 번째 분수: ${first}칸` },
            { filled: 0, more: second, caption: `두 번째 분수: ${second}칸` },
            ...joined.bars.map((bar, i) =>
              i === 0 ? { ...bar, caption: `이어 붙이면: ${total}칸` } : bar,
            ),
          ]}
          label={`똑같이 ${den}칸으로 나눈 띠에서 ${first}칸과 ${second}칸을 이어 붙이면 ${total}칸이고, 띠 ${joined.bars.length}개에 걸쳐 있어요.`}
        />

        <Equation
          className="tablet:lg:col-span-2"
          note={`한 칸은 언제나 1/${den}이라서 분모는 더하지 않고 칸 수인 분자끼리만 더해요. ${
            total > den
              ? `${den}칸이 모여 1이 되고 ${total - den}칸이 다음 띠로 넘어갔어요.`
              : total === den
                ? `${den}칸이 모두 모여 꼭 1이 되었어요!`
                : `1이 되려면 ${den - total}칸이 더 있어야 해요.`
          }`}
        >
          <Keep>
            <Fraction num={first} den={den} /> + <Fraction num={second} den={den} /> =
          </Keep>{' '}
          <Keep>
            <Fraction num={total} den={den} />
            {total >= den && ' ='}
          </Keep>{' '}
          {total >= den && (
            <Keep>
              <Mixed cells={total} den={den} />
            </Keep>
          )}
        </Equation>
      </div>
    </Section>
  );
}

// Takes a mixed number away; with too few cells one of the wholes has to be cut first
function CutAndTake() {
  const [den, setDen] = useState(5);
  const [whole, setWhole] = useState(3);
  const [num, setNum] = useState(1);
  const [takeWhole, setTakeWhole] = useState(1);
  const [takeNum, setTakeNum] = useState(3);
  const [cut, setCut] = useState(false);
  const [taken, setTaken] = useState(false);

  const have = whole * den + num;
  const take = takeWhole * den + takeNum;
  const left = have - take;
  const mustCut = num < takeNum;
  const wholes = cut ? whole - 1 : whole;
  const cells = cut ? num + den : num;
  const change = (set: (n: number) => void) => (n: number) => {
    set(n);
    setCut(false);
    setTaken(false);
  };

  const pieces = cells > 0 ? fractionBars(den, cells, { crossed: taken ? takeNum : 0 }).bars : [];
  const bars = [
    ...Array.from({ length: wholes }, (_, i) => ({
      filled: den,
      crossed: taken && i < takeWhole ? den : 0,
      uncut: true,
      caption: i === 0 ? `자연수 부분: 1이 ${wholes}개` : undefined,
    })),
    ...pieces.map((bar, i) => ({
      ...bar,
      caption:
        i === 0 ? `분수 부분: ${cut && num > 0 ? `${den} + ${num} = ` : ''}${cells}칸` : undefined,
    })),
  ];

  const status = taken
    ? `남은 수는 ${mixedText(left, den)}${copula(mixedText(left, den))}.`
    : cut
      ? `1을 ${den}칸으로 쪼개서 분수 부분이 ${cells}칸이 되었어요. 이제 ${takeNum}칸을 뺄 수 있어요!`
      : mustCut
        ? `${num > 0 ? `분수 부분 ${num}칸에서는` : '분수 부분이 없어서'} ${takeNum}칸을 뺄 수 없어요. 1을 쪼개 보세요!`
        : `분수 부분 ${num}칸에서 ${takeNum}칸을 바로 뺄 수 있어요. 1을 쪼개지 않아도 돼요.`;

  return (
    <Section
      title="2. 1을 쪼개서 빼요"
      intro="뺄 칸이 모자라면 자연수에서 1을 하나 가져와 똑같은 칸으로 쪼개요. 1을 쪼개도 전체 크기는 그대로예요."
    >
      <div className={SIDE_BY_SIDE}>
        {/* Upright, three cards in a row would leave each of these sliders too short for a finger */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 tablet:grid-cols-2 tablet:lg:grid-cols-1">
          <Controls
            title="두 수의 분모"
            className="tablet:max-lg:col-span-2 tablet:max-lg:flex tablet:max-lg:items-center tablet:max-lg:gap-6"
          >
            <Slider
              label="분모"
              name="두 수의 분모"
              value={den}
              min={3}
              max={12}
              onChange={change((d) => {
                setDen(d);
                setNum(Math.min(num, d - 1));
                setTakeNum(Math.min(takeNum, d - 1));
              })}
            />
          </Controls>
          <Controls
            title={
              <>
                처음 수:{' '}
                <Keep>
                  <Mixed cells={have} den={den} />
                </Keep>
              </>
            }
          >
            <Slider
              label="자연수"
              name="처음 수의 자연수"
              value={whole}
              min={1}
              max={4}
              onChange={change((w) => {
                setWhole(w);
                setTakeWhole(Math.min(takeWhole, w - 1));
              })}
            />
            <Slider
              label="분자"
              name="처음 수의 분자"
              value={num}
              min={0}
              max={den - 1}
              onChange={change(setNum)}
            />
          </Controls>
          <Controls
            title={
              <>
                빼는 수:{' '}
                <Keep>
                  <Mixed cells={take} den={den} />
                </Keep>
              </>
            }
          >
            <Slider
              label="자연수"
              name="빼는 수의 자연수"
              value={takeWhole}
              min={0}
              max={whole - 1}
              onChange={change(setTakeWhole)}
            />
            <Slider
              label="분자"
              name="빼는 수의 분자"
              value={takeNum}
              min={1}
              max={den - 1}
              onChange={change(setTakeNum)}
            />
          </Controls>
        </div>

        <FractionBarsDiagram
          kind="fraction-bars"
          den={den}
          bars={bars}
          label={`쪼개지 않은 1이 ${wholes}개, 1을 ${den}칸으로 나눈 칸이 ${cells}칸 있어요.${
            taken
              ? ` 그중에서 ${takeWhole > 0 ? `1을 ${takeWhole}개, ` : ''}${takeNum}칸을 뺐어요.`
              : ''
          }`}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!mustCut || cut}
            onClick={() => setCut(true)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            1을 {den}칸으로 쪼개기
          </button>
          <button
            type="button"
            disabled={taken || (mustCut && !cut)}
            onClick={() => setTaken(true)}
            className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            <Mixed cells={take} den={den} />
            만큼 빼기
          </button>
          <button
            type="button"
            disabled={!cut && !taken}
            onClick={() => {
              setCut(false);
              setTaken(false);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GameIcon name="uiUndo" className="h-4 w-4" />
            처음부터
          </button>
        </div>
        <div className="space-y-3">
          <p aria-live="polite" className="text-sm font-bold text-indigo-900">
            <MathText text={status} />
          </p>

          <Equation
            note={
              mustCut
                ? `${have > den ? `${mixedText(have, den)}에서 ` : ''}1을 ${josa(`${den}/${den}`, '으로')} 바꾸면 분수끼리 뺄 수 있어요. 자연수 부분이 1만큼 줄어드는 것을 잊지 마세요.`
                : '자연수는 자연수끼리, 분수는 분수끼리 빼요.'
            }
          >
            <Keep>
              <Mixed cells={have} den={den} /> - <Mixed cells={take} den={den} /> =
            </Keep>{' '}
            {cut && (
              <Keep>
                {wholes > 0 && wholes}
                <Fraction num={cells} den={den} /> - <Mixed cells={take} den={den} /> =
              </Keep>
            )}{' '}
            <Keep>
              {taken ? (
                <>
                  <Mixed cells={left} den={den} />
                  {left > den && left % den > 0 && (
                    <>
                      {' = '}
                      <Fraction num={left} den={den} />
                    </>
                  )}
                </>
              ) : (
                '?'
              )}
            </Keep>
          </Equation>
        </div>
      </div>
    </Section>
  );
}

export const FractionAddLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicFractionAdd}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        분수의 덧셈과 뺄셈 실험실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        띠를 이어 붙이고 1을 쪼개며 분모가 같은 분수를 어떻게 더하고 빼는지 알아봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '분모가 같으면 한 칸의 크기가 같아서 칸 수인 분자끼리 더하고 빼요.',
        '분모는 한 칸의 크기라서 더하거나 빼지 않고 그대로 써요.',
        '뺄 칸이 모자라면 자연수 1을 분모와 같은 칸 수로 쪼개요.',
      ]}
      example="3/5 + 4/5 = 7/5 = 1과 2/5"
    />

    <LabGuide />
    <JoinBars />
    <CutAndTake />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      {/* The two slips of this unit, not the ideas of the card above. Taller lines for the stacked fractions. */}
      <p className="leading-relaxed">
        <strong>기억해요:</strong>{' '}
        <MathText text="3/5 + 4/5는 1/5짜리 칸이 7개라서 7/10이 아니라 7/5이에요. 자연수에서 1을 꺼내 쪼갰으면 자연수를 1만큼 줄이는 것을 잊지 마세요." />
      </p>
    </div>
  </section>
);
