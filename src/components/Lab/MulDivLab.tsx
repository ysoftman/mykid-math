import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula, josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const LINE = '#475569';
const TENS_COLOR = '#fecdd3';
const ONES_COLOR = '#fde68a';

const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (n: number) => void;
}> = ({ label, value, min, max, step = 1, onChange }) => (
  <label className="block min-w-0 rounded-xl border border-red-100 bg-white p-3">
    <span className="flex justify-between text-xs font-bold text-red-900">
      {label}
      <span>{value}</span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 w-full cursor-pointer accent-red-700"
    />
  </label>
);

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-red-100 bg-red-50/60 p-3 sm:p-4">
    <h4 className="font-extrabold text-red-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

// The controls, the picture and the working in this order. On a tablet held sideways the picture moves to
// the right of the other two, so all three are on the screen at once.
const Activity: React.FC<{
  controls: React.ReactNode;
  picture: React.ReactNode;
  working: React.ReactNode;
}> = ({ controls, picture, working }) => (
  <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-2 tablet:lg:grid-rows-[auto_1fr] tablet:lg:items-start tablet:lg:gap-4 tablet:lg:space-y-0">
    <div className="space-y-3">{controls}</div>
    <div className="space-y-3 tablet:lg:row-span-2">{picture}</div>
    {working}
  </div>
);

// Across is the multiplier, down the number multiplied. Each way has one fixed scale, so the size of a
// cell always stands for the size of its product.
const ACROSS = 6;
const DOWN = 0.6;
const LEFT = 34;
const TOP = 22;

export const AreaModel: React.FC<{ a: number; tens: number; ones: number }> = ({
  a,
  tens,
  ones,
}) => {
  const height = a * DOWN;
  const middle = TOP + height / 2 + 5;
  const cells = [
    { size: tens, x: LEFT, fill: TENS_COLOR },
    { size: ones, x: LEFT + tens * ACROSS, fill: ONES_COLOR },
  ].filter(({ size }) => size > 0);
  return (
    <svg
      viewBox={`0 0 300 ${TOP + height + 6}`}
      role="img"
      aria-label={`세로가 ${a}, 가로가 ${tens + ones}인 직사각형${
        ones
          ? `을 가로 ${josa(tens, '과')} ${josa(ones, '으로')} 나누었어요. 두 칸의 넓이는 ${josa(a * tens, '과')} ${a * ones}`
          : `의 넓이는 ${a * tens}`
      }`}
      className="mx-auto w-full max-w-md"
    >
      <g fontSize="13" fontWeight="800" textAnchor="middle" fill="#1e293b">
        <text x={LEFT - 5} y={middle} textAnchor="end">
          {a}
        </text>
        {cells.map(({ size, x, fill }) => {
          const width = size * ACROSS;
          const product = String(a * size);
          const right = x + width;
          // A narrow cell has its product written beside it
          const fits = width >= product.length * 8 + 6;
          return (
            <g key={fill}>
              <rect
                x={x}
                y={TOP}
                width={width}
                height={height}
                fill={fill}
                stroke={LINE}
                strokeWidth="1.5"
              />
              <text x={x + width / 2} y={TOP - 7}>
                {size}
              </text>
              {fits ? (
                <text x={x + width / 2} y={middle}>
                  {product}
                </text>
              ) : (
                <>
                  <path
                    d={`M${x + width / 2} ${middle - 5}H${right + 9}`}
                    stroke={LINE}
                    strokeWidth="1.5"
                  />
                  <circle cx={x + width / 2} cy={middle - 5} r="2" fill={LINE} />
                  <text x={right + 12} y={middle} textAnchor="start">
                    {product}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
};

function Multiply() {
  const [a, setA] = useState(120);
  const [tens, setTens] = useState(2);
  const [ones, setOnes] = useState(3);
  const b = tens * 10 + ones;
  // In the order of the written method: the ones first
  const parts = [
    { by: ones, color: ONES_COLOR },
    { by: tens * 10, color: TENS_COLOR },
  ].filter(({ by }) => by > 0);

  return (
    <Section
      title="1. 곱하는 수를 몇십과 몇으로 나누어 곱해요"
      intro="직사각형을 두 칸으로 나누면 칸마다 곱을 쉽게 구할 수 있어요. 두 곱을 더하면 전체 곱이 돼요."
    >
      <Activity
        controls={
          <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3 tablet:lg:grid-cols-2">
            <div className="col-span-2 tablet:col-span-1 tablet:lg:col-span-2">
              <Slider
                label="곱해지는 수 (세로)"
                value={a}
                min={100}
                max={250}
                step={10}
                onChange={setA}
              />
            </div>
            <Slider label="십의 자리 숫자" value={tens} min={1} max={3} onChange={setTens} />
            <Slider label="일의 자리 숫자" value={ones} min={0} max={9} onChange={setOnes} />
          </div>
        }
        picture={
          <>
            <AreaModel a={a} tens={tens * 10} ones={ones} />
            <p className="text-center text-xs text-slate-600">
              가로와 세로는 줄인 정도가 달라요. 칸이 넓을수록 곱이 커요.
            </p>
          </>
        }
        working={
          <div className="rounded-2xl bg-slate-900 p-4 text-white">
            <div className="mx-auto grid w-fit grid-cols-[auto_auto] items-center gap-x-3 text-lg font-black tabular-nums tablet:text-2xl">
              <span className="text-right">{a}</span>
              <span />
              <span className="border-b-2 border-slate-400 pb-1 text-right">
                <span className="mr-3">×</span>
                {b}
              </span>
              <span />
              {parts.map(({ by, color }) => (
                <div key={color} className="contents">
                  <span className="pt-1 text-right" style={{ color }}>
                    {a * by}
                  </span>
                  <span className="pt-1 text-sm font-bold tablet:text-base" style={{ color }}>
                    ← {a} × {by}
                  </span>
                </div>
              ))}
              {parts.length > 1 && (
                <>
                  <span className="mt-1 border-t-2 border-slate-400 pt-1 text-right">{a * b}</span>
                  <span className="mt-1 pt-1 text-sm font-bold tablet:text-base">← 두 곱의 합</span>
                </>
              )}
            </div>
            <p className="mt-3 text-center text-xl font-black text-amber-300 tablet:text-2xl">
              {a} × {b} = {a * b}
            </p>
          </div>
        }
      />
    </Section>
  );
}

const DIVISORS = [12, 15, 20, 24, 25, 30];
const CELL = 9;
const GUTTER = 26;
const TAKEN_COLOR = '#fde68a';
const LEFT_COLOR = '#fda4af';

// One square per 1 in rows of `divisor`, so each full row is one time the divisor can be taken away.
// The first `quotient` rows are taken; a guess that is too big shows as rows with empty squares.
export const TakeAwayRows: React.FC<{ total: number; divisor: number; quotient: number }> = ({
  total,
  divisor,
  quotient,
}) => {
  const rows = Math.max(Math.ceil(total / divisor), quotient);
  const wanted = quotient * divisor;
  const over = wanted > total;
  const line = GUTTER + divisor * CELL;
  const bottom = 4 + quotient * CELL;
  // Filled runs of squares: [row, first column, squares, color]
  const runs = Array.from({ length: rows }, (_, row) => {
    const filled = Math.max(0, Math.min(divisor, total - row * divisor));
    const drawn = row < quotient ? divisor : filled;
    return { row, filled, drawn, color: row < quotient ? TAKEN_COLOR : LEFT_COLOR };
  });
  const grid = runs
    .map(({ row, drawn }) => {
      const y = 4 + row * CELL;
      const sides = Array.from(
        { length: drawn + 1 },
        (_, i) => `M${GUTTER + i * CELL} ${y}v${CELL}`,
      ).join('');
      return `M${GUTTER} ${y}h${drawn * CELL}M${GUTTER} ${y + CELL}h${drawn * CELL}${sides}`;
    })
    .join('');
  const labels = [10, 20, 30].filter((row) => row <= quotient - 2);
  if (quotient) labels.push(quotient);

  return (
    <svg
      // Centered, always at the same scale
      viewBox={`${(GUTTER + divisor * CELL - 300) / 2} 0 300 ${rows * CELL + 10}`}
      role="img"
      aria-label={
        `${total}칸을 한 줄에 ${divisor}칸씩 놓았어요. ${quotient}줄은 ${wanted}칸이고, ` +
        (over ? `${wanted - total}칸이 모자라요.` : `${total - wanted}칸이 남았어요.`)
      }
      className="mx-auto w-full max-w-md"
    >
      {runs.map(({ row, filled, drawn, color }) => (
        <g key={row}>
          <rect x={GUTTER} y={4 + row * CELL} width={drawn * CELL} height={CELL} fill="#ffffff" />
          <rect x={GUTTER} y={4 + row * CELL} width={filled * CELL} height={CELL} fill={color} />
        </g>
      ))}
      <path d={grid} stroke={LINE} strokeWidth="0.75" fill="none" />
      {quotient > 0 && (
        <path d={`M${GUTTER - 4} ${bottom}H${line + 4}`} stroke="#991b1b" strokeWidth="2.5" />
      )}
      {labels.map((row) => (
        <text
          key={row}
          x={GUTTER - 6}
          y={4 + row * CELL}
          fontSize="13"
          fontWeight="800"
          textAnchor="end"
          fill={row === quotient ? '#991b1b' : '#475569'}
        >
          {row}
        </text>
      ))}
    </svg>
  );
};

function Divide() {
  const [total, setTotal] = useState(160);
  const [divisor, setDivisor] = useState(25);
  const [quotient, setQuotient] = useState(0);

  const taken = divisor * quotient;
  const left = total - taken;
  const over = left < 0;
  const done = !over && left < divisor;
  const move = (by: number) => () => setQuotient(quotient + by);
  const button = (text: string, by: number, disabled: boolean) => (
    <button
      type="button"
      disabled={disabled}
      onClick={move(by)}
      className={`rounded-xl px-2 py-2 text-sm font-bold shadow-sm transition-colors disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 ${
        by > 0
          ? 'bg-red-700 text-white hover:bg-red-800'
          : 'bg-white text-red-900 ring-1 ring-red-200 ring-inset hover:bg-red-50'
      }`}
    >
      {text}
    </button>
  );
  const legend = [
    over
      ? { label: '나누어지는 수', value: total, color: TAKEN_COLOR }
      : { label: '덜어 낸 수', value: taken, color: TAKEN_COLOR },
    over
      ? { label: '모자란 수', value: -left, color: '#ffffff' }
      : { label: '남은 수', value: left, color: LEFT_COLOR },
  ];

  return (
    <Section
      title="2. 나누는 수만큼 몇 번 덜어 낼 수 있을까요?"
      intro="한 줄에는 나누는 수만큼 칸이 있어요. 먼저 10번씩 크게 덜어 내고, 그다음 1번씩 덜어 내며 남은 수를 살펴봐요."
    >
      <Activity
        controls={
          <>
            <Slider
              label="나누어지는 수"
              value={total}
              min={60}
              max={300}
              step={5}
              onChange={(n) => {
                setTotal(n);
                setQuotient(0);
              }}
            />
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
              나누는 수
              <div
                role="group"
                aria-label="나누는 수 선택"
                className="grid w-full grid-cols-6 gap-1 rounded-2xl bg-white p-1 sm:w-auto tablet:gap-2 tablet:lg:w-full"
              >
                {DIVISORS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={d === divisor}
                    onClick={() => {
                      setDivisor(d);
                      setQuotient(0);
                    }}
                    className={`rounded-xl py-1.5 text-sm font-bold transition-colors sm:px-3 ${
                      d === divisor
                        ? 'bg-red-700 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-red-50 hover:text-slate-900'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 tablet:lg:grid-cols-2">
              {button('10번 덜어 내기', 10, over)}
              {button('1번 덜어 내기', 1, over)}
              {button('10번 되돌리기', -10, quotient < 10)}
              {button('1번 되돌리기', -1, quotient < 1)}
            </div>

            <p
              aria-live="polite"
              className={`min-h-16 rounded-xl border p-3 text-sm font-bold leading-relaxed ${
                over
                  ? 'border-amber-300 bg-amber-100 text-amber-950'
                  : done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {over ? (
                <>
                  <Keep>{`${divisor} × ${quotient} = ${josa(taken, '은')}`}</Keep> {total}보다 커서
                  뺄 수 없어요. 몫을 너무 크게 어림했으니 되돌려 보세요.
                </>
              ) : done ? (
                left === 0 ? (
                  `남은 수가 없어요. ${josa(total, '은')} ${josa(divisor, '으로')} 나누어떨어져요!`
                ) : (
                  `남은 수 ${josa(left, '이')} 나누는 수 ${divisor}보다 작아서 더 덜어 낼 수 없어요. 나머지는 ${left}${copula(left)}.`
                )
              ) : (
                `${quotient ? `${quotient}번 덜어 냈어요. ` : ''}남은 수 ${josa(left, '이')} 나누는 수 ${
                  left === divisor ? josa(divisor, '과') : divisor
                }${left === divisor ? ' 같아서' : '보다 커서'} ${quotient ? '더 ' : ''}덜어 낼 수 있어요.`
              )}
            </p>
          </>
        }
        picture={
          <>
            <TakeAwayRows total={total} divisor={divisor} quotient={quotient} />
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm font-bold text-slate-700">
              {legend.map(({ label, value, color }) => (
                <li key={label} className="flex items-center gap-1.5">
                  <span
                    className="h-4 w-4 border border-slate-600"
                    style={{ backgroundColor: color }}
                    aria-hidden
                  />
                  {label} {value}
                </li>
              ))}
            </ul>
          </>
        }
        working={
          <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
            <p className="text-xl font-black text-amber-300">
              {total} ÷ {divisor} = {done ? `${quotient}${left ? ` ... ${left}` : ''}` : '?'}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {quotient === 0 ? (
                '덜어 내기 단추를 눌러 몫을 찾아봐요.'
              ) : (
                <>
                  <Keep>
                    {divisor} × {quotient} = {taken}
                  </Keep>
                  ,{' '}
                  <Keep>
                    {over
                      ? `${josa(-left, '이')} 모자라요`
                      : !done
                        ? `${total} - ${taken} = ${left}`
                        : left
                          ? `${taken} + ${left} = ${total}`
                          : '나머지가 없어요'}
                  </Keep>
                </>
              )}
            </p>
          </div>
        }
      />
    </Section>
  );
}

export const MulDivLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-red-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicMulDiv}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        곱셈과 나눗셈 연구실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        곱하는 수를 나누어 곱하고, 나누는 수만큼 덜어 내며 몫과 나머지를 찾아봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '곱하는 수를 몇십과 몇으로 나누어 곱한 다음 더해도 곱은 같아요.',
        '몫은 나누는 수를 몇 번 덜어 낼 수 있는지 나타내요.',
        '더 덜어 낼 수 없을 때 남은 수가 나머지이고, 나누는 수보다 작아요.',
      ]}
      example="120 × 23은 120 × 20 = 2400과 120 × 3 = 360을 더한 2760이에요."
    />

    <LabGuide />
    <Multiply />
    <Divide />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      {/* The slip of multiplying by 2 for the 2 of 23, then the check of a division. The size of the remainder is in the card above. */}
      <p>
        <strong>기억해요:</strong> 120 × 23에서 2는 20을 나타내요.{' '}
        <span className="whitespace-nowrap">120 × 2 = 240이</span> 아니라{' '}
        <span className="whitespace-nowrap">120 × 20 = 2400을</span> 더해요. 나눗셈을 한 다음에는
        나누는 수와 몫을 곱한 값에 나머지를 더해서 나누어지는 수가 되는지 확인해요.
      </p>
    </div>
  </section>
);
