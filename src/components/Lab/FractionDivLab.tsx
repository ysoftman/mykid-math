import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula, josa, lcm, simplifyFraction } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { Fraction } from '../MathText';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

// A whole number is written without a denominator
const Num: React.FC<{ num: number; den: number }> = ({ num, den }) =>
  num % den === 0 ? num / den : <Fraction num={num} den={den} />;
// The same number for an aria-label
const say = (num: number, den: number) => (num % den === 0 ? `${num / den}` : `${den}분의 ${num}`);

// A line can break on either side of a stacked fraction, so a mixed number, a fraction with its
// particle and one step of an equation are each kept on one line
const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

// num/den, then its lowest terms and mixed number when they look different
const Result: React.FC<{ num: number; den: number }> = ({ num, den }) => {
  const s = simplifyFraction(num, den);
  return (
    <>
      {s.den !== den && s.den > 1 && (
        <>
          <Keep>
            <Fraction num={num} den={den} /> =
          </Keep>{' '}
        </>
      )}
      <Num num={s.num} den={s.den} />
      {s.den > 1 && s.num > s.den && (
        <span className="ml-1 whitespace-nowrap text-sm">
          (대분수: {Math.floor(s.num / s.den)}
          <Fraction num={s.num % s.den} den={s.den} />)
        </span>
      )}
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
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 w-full cursor-pointer accent-indigo-600"
    />
  </label>
);

const Controls: React.FC<{ title: React.ReactNode; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="rounded-xl border border-indigo-100 bg-white p-3">
    <div className="text-xs font-bold text-indigo-900">{title}</div>
    <div className="mt-2 flex gap-4">{children}</div>
  </div>
);

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  // Two activities have sliders with the same names, so a screen reader also needs the name around them
  <div
    role="group"
    aria-label={title}
    className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4"
  >
    <h4 className="font-extrabold text-indigo-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

const Equation: React.FC<{ note: React.ReactNode; children: React.ReactNode }> = ({
  note,
  children,
}) => (
  <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
    <div className="text-lg font-black leading-loose text-amber-300 sm:text-xl">{children}</div>
    <div className="mt-2 text-sm leading-relaxed text-slate-200">{note}</div>
  </div>
);

// The strips grow on a tablet, but the words in the picture stay no larger than the heading above it
const WIDE_ON_TABLET = 'mx-auto w-full max-w-md tablet:max-w-xl tablet:[&_text]:text-[10px]';

// Takes the divisor away from a strip again and again; over a common denominator the cells just divide
function TakeAway() {
  const [den1, setDen1] = useState(2);
  const [num1, setNum1] = useState(1);
  const [den2, setDen2] = useState(6);
  const [num2, setNum2] = useState(1);
  const [taken, setTaken] = useState(0);

  const cells = lcm(den1, den2);
  const have = num1 * (cells / den1);
  const step = num2 * (cells / den2);
  const times = Math.floor(have / step);
  const rest = have % step;
  const done = taken === times;
  const quotient = simplifyFraction(have, step);
  const cell = 300 / cells;
  const change = (set: (n: number) => void) => (n: number) => {
    set(n);
    setTaken(0);
  };

  return (
    <Section
      title="1. 몇 번 덜어 낼 수 있을까요?"
      intro="띠에서 나누는 수만큼씩 덜어 내요. 덜어 낸 횟수가 바로 몫이에요. 통분해서 칸의 크기를 같게 만들면 칸 수끼리 나누면 돼요."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Controls
          title={
            <>
              나누어지는 수: <Num num={num1} den={den1} />
            </>
          }
        >
          <Slider
            label="분모"
            name="나누어지는 수의 분모"
            value={den1}
            min={2}
            max={6}
            onChange={change((d) => {
              setDen1(d);
              setNum1(Math.min(num1, d));
            })}
          />
          <Slider
            label="분자"
            name="나누어지는 수의 분자"
            value={num1}
            min={1}
            max={den1}
            onChange={change(setNum1)}
          />
        </Controls>
        <Controls
          title={
            <>
              나누는 수: <Num num={num2} den={den2} />
            </>
          }
        >
          <Slider
            label="분모"
            name="나누는 수의 분모"
            value={den2}
            min={2}
            max={6}
            onChange={change((d) => {
              setDen2(d);
              setNum2(Math.min(num2, d - 1));
            })}
          />
          <Slider
            label="분자"
            name="나누는 수의 분자"
            value={num2}
            min={1}
            max={den2 - 1}
            onChange={change(setNum2)}
          />
        </Controls>
      </div>

      <svg
        viewBox="0 0 320 122"
        role="img"
        aria-label={`전체 1을 ${cells}칸으로 나눈 띠에서 ${have}칸이 색칠되어 있고, ${step}칸씩 ${taken}번 덜어 냈어요.`}
        className={WIDE_ON_TABLET}
      >
        <text x="10" y="14" fontSize="13" fontWeight="700" fill="#3730a3">
          나누는 수만큼 {step}칸
        </text>
        {Array.from({ length: step }, (_, i) => (
          <rect
            key={i}
            x={10 + i * cell}
            y={19}
            width={cell}
            height={28}
            fill="#fbbf24"
            stroke="#475569"
            strokeWidth="1"
          />
        ))}
        <text x="10" y="66" fontSize="13" fontWeight="700" fill="#3730a3">
          나누어지는 수만큼 {have}칸 (전체 {cells}칸)
        </text>
        {Array.from({ length: cells }, (_, i) => (
          // Every cell has the same line, so filled and empty cells look the same size
          <rect
            key={i}
            x={10 + i * cell}
            y={72}
            width={cell}
            height={28}
            fill={i >= have ? '#ffffff' : i < taken * step ? '#fef3c7' : '#a5b4fc'}
            stroke="#475569"
            strokeWidth="1"
          />
        ))}
        {Array.from({ length: taken }, (_, i) => (
          <g key={i}>
            <rect
              x={10 + i * step * cell}
              y={72}
              width={step * cell}
              height={28}
              fill="none"
              stroke="#92400e"
              strokeWidth="2"
            />
            <text
              x={10 + (i + 0.5) * step * cell}
              y={90}
              fontSize="13"
              fontWeight="800"
              textAnchor="middle"
              fill="#92400e"
              // The cell color around the number keeps the line between two cells off it
              stroke="#fef3c7"
              strokeWidth="4"
              paintOrder="stroke"
            >
              {i + 1}
            </text>
          </g>
        ))}
        <text x="10" y="116" fontSize="13" fill="#475569">
          0
        </text>
        <text x="310" y="116" fontSize="13" textAnchor="end" fill="#475569">
          1
        </text>
      </svg>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={done}
          onClick={() => setTaken(taken + 1)}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          {step}칸 덜어 내기
        </button>
        <button
          type="button"
          disabled={taken === 0}
          onClick={() => setTaken(0)}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GameIcon name="uiUndo" className="h-4 w-4" />
          처음부터
        </button>
        <p aria-live="polite" className="text-sm font-bold text-indigo-900">
          {taken}번 덜어 냈어요.{' '}
          {!done
            ? `${have - taken * step}칸이 남았어요.`
            : rest === 0
              ? '남은 칸이 없어요!'
              : `남은 ${rest}칸으로는 ${step}칸을 채울 수 없어요.`}
        </p>
      </div>

      <Equation
        note={
          rest === 0 ? (
            <>
              {have}칸에서 {step}칸씩 꼭 {times}번 덜어 낼 수 있어서 몫이 {times}
              {copula(times)}.
            </>
          ) : (
            <>
              {times > 0 && (
                <>
                  {times}번 덜어 내고 {rest}칸이 남아요.{' '}
                </>
              )}
              {rest}칸은 {step}칸의{' '}
              <Keep>
                <Num num={rest} den={step} />
                이니까
              </Keep>{' '}
              {times > 0 && (
                <>
                  모두{' '}
                  <Keep>
                    {times}
                    <Fraction num={rest} den={step} />
                    번,
                  </Keep>{' '}
                </>
              )}
              몫은{' '}
              <Keep>
                <Num num={quotient.num} den={quotient.den} />
                {copula(quotient.num)}.
              </Keep>
            </>
          )
        }
      >
        <Keep>
          <Num num={num1} den={den1} /> ÷ <Num num={num2} den={den2} /> =
        </Keep>{' '}
        {(den1 !== cells || den2 !== cells) && (
          <>
            <Keep>
              <Fraction num={have} den={cells} /> ÷ <Fraction num={step} den={cells} /> =
            </Keep>{' '}
          </>
        )}
        <Keep>
          {have} ÷ {step} =
        </Keep>{' '}
        <Result num={have} den={step} />
      </Equation>
    </Section>
  );
}

// Cuts a shaded area, or each whole square, into n equal parts and keeps one of them
function ShareEqually() {
  const [mode, setMode] = useState<'fraction' | 'natural'>('fraction');
  const [den, setDen] = useState(4);
  const [num, setNum] = useState(3);
  const [wholes, setWholes] = useState(3);
  const [n, setN] = useState(2);

  const [cw, ch] = [240 / den, 120 / n];
  const strip = 48 / n;
  const square = (i: number) => 11 + i * 62;

  return (
    <Section
      title="2. 자연수로 나누기는 똑같이 나누기예요"
      intro="색칠한 부분을 똑같이 나누고 그중 한 몫을 노란색으로 나타냈어요. 한 몫이 전체의 얼마인지 살펴봐요."
    >
      <div
        role="group"
        aria-label="나누는 방법 선택"
        className="flex w-fit gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
      >
        {(
          [
            ['fraction', '분수 ÷ 자연수'],
            ['natural', '자연수 ÷ 자연수'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors ${
              mode === id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-indigo-100 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {mode === 'fraction' ? (
          <Controls
            title={
              <>
                나누어지는 수: <Fraction num={num} den={den} />
              </>
            }
          >
            <Slider
              label="분모"
              name="나누어지는 수의 분모"
              value={den}
              min={2}
              max={6}
              onChange={(d) => {
                setDen(d);
                setNum(Math.min(num, d - 1));
              }}
            />
            <Slider
              label="분자"
              name="나누어지는 수의 분자"
              value={num}
              min={1}
              max={den - 1}
              onChange={setNum}
            />
          </Controls>
        ) : (
          <Controls title={<>나누어지는 수: {wholes}</>}>
            <Slider
              label="자연수"
              name="나누어지는 자연수"
              value={wholes}
              min={1}
              max={5}
              onChange={setWholes}
            />
          </Controls>
        )}
        <Controls title={<>나누는 수: {n}</>}>
          <Slider label="자연수" name="나누는 자연수" value={n} min={2} max={6} onChange={setN} />
        </Controls>
      </div>

      {mode === 'fraction' ? (
        <>
          <svg
            viewBox="0 0 260 140"
            role="img"
            aria-label={`전체를 세로로 ${den}칸, 가로로 ${n}줄로 나누면 ${den * n}칸이고 한 몫은 ${num}칸이에요.`}
            className="mx-auto w-full max-w-sm tablet:max-w-md"
          >
            {Array.from({ length: n }, (_, r) =>
              Array.from({ length: den }, (_, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={10 + c * cw}
                  y={10 + r * ch}
                  width={cw}
                  height={ch}
                  fill={c >= num ? '#ffffff' : r === 0 ? '#fbbf24' : '#c7d2fe'}
                  stroke="#475569"
                  strokeWidth="1"
                />
              )),
            )}
            <rect
              x="10"
              y="10"
              width="240"
              height="120"
              fill="none"
              stroke="#312e81"
              strokeWidth="2"
            />
          </svg>
          <Equation
            note={
              <>
                전체를 {den} × {n} = {den * n}칸으로 나눈 것 중의 {num}칸이에요. ÷ {josa(n, '은')}{' '}
                <Keep>
                  × <Fraction num={1} den={n} />과
                </Keep>{' '}
                같아요.
                {num % n === 0 && (
                  <>
                    {' '}
                    분자 {josa(num, '이')} {n}의 배수라서 분자만 {num} ÷ {n} ={' '}
                    {josa(num / n, '으로')} 계산해도 돼요.
                  </>
                )}
              </>
            }
          >
            <Keep>
              <Fraction num={num} den={den} /> ÷ {n} =
            </Keep>{' '}
            <Keep>
              <Fraction num={num} den={den} /> × <Fraction num={1} den={n} /> =
            </Keep>{' '}
            <Result num={num} den={den * n} />
          </Equation>
        </>
      ) : (
        <>
          <svg
            viewBox="0 0 320 156"
            role="img"
            aria-label={`정사각형 ${wholes}개를 각각 ${n}칸으로 나누어 한 칸씩 모으면 ${n}분의 1이 ${wholes}개예요.`}
            className={WIDE_ON_TABLET}
          >
            <text x="11" y="12" fontSize="13" fontWeight="700" fill="#3730a3">
              1을 {wholes}개 놓고 똑같이 {josa(n, '으로')} 나누기
            </text>
            {Array.from({ length: wholes }, (_, i) =>
              Array.from({ length: n }, (_, k) => (
                <rect
                  key={`${i}-${k}`}
                  x={square(i) + k * strip}
                  y={18}
                  width={strip}
                  height={48}
                  fill={k === 0 ? '#fbbf24' : '#c7d2fe'}
                  stroke="#475569"
                  strokeWidth="1"
                />
              )),
            )}
            <text x="11" y="90" fontSize="13" fontWeight="700" fill="#3730a3">
              한 몫만 모으기
            </text>
            {Array.from({ length: Math.ceil(wholes / n) }, (_, i) =>
              Array.from({ length: n }, (_, k) => (
                <rect
                  key={`${i}-${k}`}
                  x={square(i) + k * strip}
                  y={96}
                  width={strip}
                  height={48}
                  fill={i * n + k < wholes ? '#fbbf24' : '#ffffff'}
                  stroke="#475569"
                  strokeWidth="1"
                />
              )),
            )}
          </svg>
          <Equation
            note={
              <>
                <Keep>
                  1 ÷ {n} = <Fraction num={1} den={n} />
                  이고,
                </Keep>{' '}
                한 몫에는{' '}
                <Keep>
                  <Fraction num={1} den={n} />이
                </Keep>{' '}
                {wholes}개 있어요.
              </>
            }
          >
            <Keep>
              {wholes} ÷ {n} =
            </Keep>{' '}
            <Result num={wholes} den={n} />
          </Equation>
        </>
      )}
    </Section>
  );
}

// c/d of the whole is known, so one cell is ÷ c and the whole is × d
function WhyMultiply() {
  const [amount, setAmount] = useState(6);
  const [den, setDen] = useState(4);
  const [num, setNum] = useState(3);
  const total = simplifyFraction(amount * den, num);

  return (
    <Section
      title="3. 분수로 나눌 때는 왜 분모를 곱하고 분자로 나눌까요?"
      intro="페인트를 조금 써서 벽을 칠했어요. 1L로는 벽을 몇 m² 칠할 수 있는지 한 칸의 크기부터 구해 봐요."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Controls title={<>칠한 벽의 넓이: {amount}m²</>}>
          <Slider
            label="넓이"
            name="칠한 벽의 넓이"
            value={amount}
            min={1}
            max={12}
            onChange={setAmount}
          />
        </Controls>
        <Controls
          title={
            <>
              쓴 페인트:{' '}
              <Keep>
                <Fraction num={num} den={den} />L
              </Keep>
            </>
          }
        >
          <Slider
            label="분모"
            name="쓴 페인트의 분모"
            value={den}
            min={2}
            max={6}
            onChange={(d) => {
              setDen(d);
              setNum(Math.min(num, d - 1));
            }}
          />
          <Slider
            label="분자"
            name="쓴 페인트의 분자"
            value={num}
            min={1}
            max={den - 1}
            onChange={setNum}
          />
        </Controls>
      </div>

      <div
        role="img"
        aria-label={`페인트 1L를 ${den}칸으로 나누면 색칠한 ${num}칸이 ${amount}m²이고, 한 칸은 ${say(amount, num)}m², 전체는 ${say(total.num, total.den)}m²예요.`}
        className="mx-auto max-w-xl text-center text-xs font-bold text-slate-700"
      >
        <div style={{ width: `${(num / den) * 100}%` }} className="min-w-0">
          <div className="whitespace-nowrap text-indigo-800">{amount}m²</div>
          <div className="mt-1 h-2 rounded-t border-2 border-b-0 border-indigo-500" />
        </div>
        <div className="flex h-14 overflow-hidden rounded-lg border-2 border-slate-500">
          {Array.from({ length: den }, (_, i) => (
            <div
              key={i}
              className={`flex min-w-0 flex-1 items-center justify-center border-r-2 border-slate-500 last:border-r-0 ${
                i < num ? 'bg-indigo-300 text-indigo-950' : 'bg-white text-slate-600'
              }`}
            >
              <Num num={amount} den={num} />
            </div>
          ))}
        </div>
        <div className="mb-1 h-2 rounded-b border-2 border-t-0 border-amber-700" />
        <div className="text-amber-800">
          1L로 칠할 수 있는 넓이:{' '}
          <Keep>
            <Num num={total.num} den={total.den} />
            m²
          </Keep>
        </div>
      </div>

      <ol className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
        <li className="rounded-lg bg-white p-3 shadow-sm">
          <strong className="text-indigo-800">분자로 나누기</strong>
          <br />
          색칠한 {num}칸이 {amount}m²라서 한 칸은{' '}
          <Keep>
            {amount} ÷ {num} = <Num num={amount} den={num} />
            m²예요.
          </Keep>
        </li>
        <li className="rounded-lg bg-white p-3 shadow-sm">
          <strong className="text-indigo-800">분모를 곱하기</strong>
          <br />
          1L는 모두 {den}칸이니까{' '}
          <Keep>
            <Num num={amount} den={num} /> × {den} = <Num num={total.num} den={total.den} />
            m²예요.
          </Keep>
        </li>
      </ol>

      <Equation
        note={
          <>
            나누는 수가 1보다 작으니까 몫{' '}
            <Keep>
              <Num num={total.num} den={total.den} />
              {josa(total.num, '이').slice(String(total.num).length)}
            </Keep>{' '}
            나누어지는 수 {amount}보다 커요.
          </>
        }
      >
        <Keep>
          {amount} ÷ <Fraction num={num} den={den} /> =
        </Keep>{' '}
        <Keep>
          {amount} ÷ {num} × {den} =
        </Keep>{' '}
        <Keep>
          {amount} × {num === 1 ? den : <Fraction num={den} den={num} />} =
        </Keep>{' '}
        <Result num={amount * den} den={num} />
      </Equation>
    </Section>
  );
}

export const FractionDivLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicFractionDiv}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        분수의 나눗셈 실험실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        띠를 덜어 내고 그림을 똑같이 나누며 분수의 나눗셈을 왜 그렇게 계산하는지 알아봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '1/2 ÷ 1/6은 1/2 안에 1/6이 몇 번 들어가는지 묻는 거예요.',
        '÷ 2는 똑같이 둘로 나누는 것이라서 × 1/2과 같아요.',
        '÷ 3/4은 3으로 나누고 4를 곱하는 것과 같아요.',
      ]}
      example="8 ÷ 2/3 = 8 ÷ 2 × 3 = 12"
    />
    <LabGuide />
    <TakeAway />
    <ShareEqually />
    <WhyMultiply />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      <p>
        <strong>기억해요:</strong> 분모가 같으면 분자끼리 나눠요. 분모가 다르면 통분하거나, 나누는
        분수의 분모와 분자를 바꾸어 곱해요. 대분수는 먼저 가분수로 바꿔요.
      </p>
    </div>
  </section>
);
