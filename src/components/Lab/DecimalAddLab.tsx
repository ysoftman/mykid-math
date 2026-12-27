import type React from 'react';
import { Fragment, useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import { addGrids, subtractGrids } from '../../utils/problemGenerators/decimalAdd';
import { GameIcon } from '../GameIcon';
import { Fraction } from '../MathText';
import { cellSize, DecimalGridDiagram, Squares } from '../Quiz/DecimalGridDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const Section: React.FC<{ title: React.ReactNode; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-sky-100 bg-sky-50/60 p-4">
    <h4 className="font-extrabold text-sky-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

const ToggleButton: React.FC<{
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ on, onClick, children }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={() => onClick()}
    className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors ${
      on ? 'bg-sky-700 text-white shadow-sm' : 'text-slate-600 hover:bg-sky-100'
    }`}
  >
    {children}
  </button>
);

const StepButton: React.FC<{ label: string; disabled: boolean; onClick: () => void }> = ({
  label,
  disabled,
  onClick,
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={() => onClick()}
    className="h-9 w-9 tablet:h-11 tablet:w-11 rounded-xl border border-sky-200 bg-white text-lg font-black text-sky-800 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-40"
  >
    {label.endsWith('늘리기') ? '+' : '−'}
  </button>
);

// One size for one sheet and for two, so nothing jumps when a second sheet comes in
const TABLET_CELL = 'tablet:@min-[594px]:[--cell:28px]';

// Numbers are counts of 0.01, so 35 is 0.35
const text = (count: number) => String(count / 100);

// 0.1 and 0.01 are set on their own, so each button moves one row or one square
const NumberCard: React.FC<{
  title: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}> = ({ title, value, max, onChange }) => (
  <div role="group" aria-label={title} className="rounded-xl border border-sky-100 bg-white p-3">
    <p className="flex items-baseline justify-between text-sm font-bold text-sky-900">
      {title}
      <span className="text-xl font-black">{text(value)}</span>
    </p>
    {[10, 1].map((unit) => {
      const digit = Math.floor(value / unit) % 10;
      return (
        <div key={unit} className="mt-2 flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-slate-700">
            {unit === 10 ? '0.1 (한 줄)' : '0.01 (한 칸)'}
          </span>
          <span className="flex items-center gap-2">
            <StepButton
              label={`${title}에서 ${text(unit)} 줄이기`}
              disabled={digit === 0 || value - unit < 1}
              onClick={() => onChange(value - unit)}
            />
            <span className="w-9 text-center text-sm font-black text-slate-800">{digit}개</span>
            <StepButton
              label={`${title}에서 ${text(unit)} 늘리기`}
              disabled={digit === 9 || value + unit > max}
              onClick={() => onChange(value + unit)}
            />
          </span>
        </div>
      );
    })}
  </div>
);

// 세로셈 with the points in one column. The small numbers on top are what was carried or borrowed
const Column: React.FC<{ a: number; b: number; adding: boolean }> = ({ a, b, adding }) => {
  const result = adding ? a + b : a - b;
  const digits = (n: number) => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
  const [, a1, a2] = digits(a);
  const [, b1, b2] = digits(b);
  const top = adding
    ? [a1 + b1 + Number(a2 + b2 > 9) > 9 ? '1' : '', a2 + b2 > 9 ? '1' : '', '']
    : ['', a2 < b2 ? String(a1 - 1) : '', a2 < b2 ? '10' : ''];
  const row = (cells: (string | number)[], sign: string, zero: boolean) => (
    <>
      <span>{sign}</span>
      <span>{cells[0]}</span>
      <span>.</span>
      <span>{cells[1]}</span>
      {/* The 0 that is only there to line the places up */}
      <span className={zero ? 'text-slate-400' : undefined}>{cells[2]}</span>
    </>
  );
  return (
    <div
      role="img"
      aria-label={`세로로 쓴 ${adding ? '덧셈' : '뺄셈'}: ${text(a)} ${adding ? '더하기' : '빼기'} ${josa(text(b), '은')} ${text(result)}`}
      className="mx-auto grid w-fit grid-cols-[1.75rem_1.75rem_0.75rem_1.75rem_1.75rem] text-center text-2xl font-black leading-9 text-white"
    >
      <span className="col-span-5 grid grid-cols-subgrid text-sm leading-5 text-amber-300">
        <span />
        <span>{top[0]}</span>
        <span />
        <span>{top[1]}</span>
        <span>{top[2]}</span>
      </span>
      {row(digits(a), '', a2 === 0)}
      {row(digits(b), adding ? '+' : '−', b2 === 0)}
      <span className="col-span-5 my-1 border-t-2 border-slate-300" />
      <span className="col-span-5 grid grid-cols-subgrid text-amber-300">
        {row(digits(result), '', result % 10 === 0)}
      </span>
    </div>
  );
};

function GridSums() {
  const [adding, setAdding] = useState(true);
  const [a, setA] = useState(62);
  const [b, setB] = useState(25);
  const result = adding ? a + b : a - b;
  const sign = adding ? '+' : '-';
  const grids = adding ? addGrids(a, b) : subtractGrids(a, b);
  // No more can be taken away than there is. The smaller number is kept, so it does not grow back with the first
  const change = (add: boolean, first: number) => {
    setAdding(add);
    setA(first);
    if (!add) setB(Math.min(first, b));
  };

  return (
    <Section
      title="1. 모눈을 색칠해 더하고 빼요"
      intro="모눈 한 장이 1이에요. 0.1은 한 줄, 0.01은 한 칸이에요. 단추를 눌러 칸이 어떻게 바뀌는지 살펴봐요."
    >
      {/* On a tablet held sideways the buttons go beside the squares they change */}
      <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-[18rem_minmax(0,1fr)] tablet:lg:gap-3 tablet:lg:space-y-0">
        <div className="space-y-3">
          <div
            role="group"
            aria-label="계산 고르기"
            className="flex w-fit gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
          >
            <ToggleButton on={adding} onClick={() => change(true, a)}>
              더하기
            </ToggleButton>
            <ToggleButton on={!adding} onClick={() => change(false, a)}>
              빼기
            </ToggleButton>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 tablet:lg:grid-cols-1">
            <NumberCard title="처음 수" value={a} max={99} onChange={(n) => change(adding, n)} />
            <NumberCard
              title={adding ? '더하는 수' : '빼는 수'}
              value={b}
              max={adding ? 99 : a}
              onChange={setB}
            />
          </div>
        </div>
        <div className="@container space-y-3 rounded-xl border border-sky-100 bg-white p-3">
          {/* The row and the square are as big as those of the sheets below */}
          <div
            className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-bold text-slate-700 ${cellSize(grids.length)} ${TABLET_CELL}`}
          >
            <span className="flex items-center gap-2">
              <Squares cells={Array(10).fill('empty')} label="모눈 한 줄, 10칸" />
              0.1
            </span>
            <span className="flex items-center gap-2">
              <Squares cells={['empty']} label="모눈 한 칸" />
              0.01
            </span>
          </div>
          <DecimalGridDiagram kind="decimal-grid" grids={grids} tablet={TABLET_CELL} />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl bg-slate-900 p-4 text-center text-white tablet:flex tablet:items-center tablet:gap-4 tablet:space-y-0">
        <Column a={a} b={b} adding={adding} />
        <div className="space-y-3 tablet:min-w-0 tablet:flex-1">
          <p aria-live="polite" className="text-xl font-black text-amber-300 sm:text-2xl">
            {text(a)} {sign} {text(b)} = {text(result)}
          </p>
          <p className="text-sm leading-relaxed text-slate-200">
            0.01이 {a}개{adding ? '와' : '에서'} {b}개{adding ? '라서 모두' : '를 빼면'}{' '}
            <span className="whitespace-nowrap">{result}개예요.</span>
            {result > 0 && result % 10 === 0 && (
              <>
                {' '}
                <span className="whitespace-nowrap">
                  {josa((result / 100).toFixed(2), '은')} {josa(text(result), '과')} 크기가 같아서
                </span>{' '}
                끝자리 0을 생략해요.
              </>
            )}
          </p>
        </div>
      </div>
    </Section>
  );
}

const COLUMNS = ['백', '십', '일', '첫째', '둘째', '셋째'];
const DIGIT_COLORS = ['bg-sky-700', 'bg-rose-700', 'bg-emerald-700'];
// Counts of 0.001
const STARTS = [3250, 400, 6070, 18000];
const MOVES = [
  { times: 10, up: true },
  { times: 100, up: true },
  { times: 10, up: false },
  { times: 100, up: false },
];
const HOW_MANY = ['', '한', '두', '세', '네', '다섯'];

// Digits by column. A digit of the number keeps its color wherever it goes; gray 0s only hold a place
const DigitRow: React.FC<{ title: string; value: number }> = ({ title, value }) => {
  const all = String(value).padStart(COLUMNS.length, '0');
  const first = all.search(/[1-9]/);
  const last = all.length - 1 - [...all].reverse().findIndex((d) => d !== '0');
  return (
    <tr>
      <th scope="row" className="pr-1 text-left text-xs font-bold text-slate-600">
        {title}
      </th>
      {[...all].map((digit, i) => {
        const own = i >= first && i <= last;
        const holds = !own && (i < first ? i >= 2 : i <= 2);
        return (
          <Fragment key={i}>
            {i === 3 && (
              <td className="align-bottom">
                {last > 2 && (
                  <span
                    role="img"
                    aria-label="소수점"
                    className="mx-auto mb-1.5 block h-2 w-2 rounded-full bg-slate-900"
                  />
                )}
              </td>
            )}
            <td className="p-0.5">
              <span
                className={`flex h-10 items-center justify-center rounded-lg text-xl font-black ${
                  own ? `${DIGIT_COLORS[i - first]} text-white` : 'bg-slate-100 text-slate-500'
                }`}
              >
                {own || holds ? digit : ''}
              </span>
            </td>
          </Fragment>
        );
      })}
    </tr>
  );
};

function PlaceMover() {
  const [start, setStart] = useState(STARTS[0]);
  const [value, setValue] = useState(STARTS[0]);
  const zeros = Math.round(Math.log10(value / start));
  const gap = Math.abs(zeros);
  const from = String(start / 1000);
  const to = String(value / 1000);

  return (
    <Section
      title={
        <>
          2. 10배, <Fraction num={1} den={10} />이 되면 숫자가 자리를 옮겨요
        </>
      }
      intro="소수점은 그대로 있고 숫자가 움직여요. 단추를 눌러 처음 수와 지금 수의 자리를 비교해 봐요."
    >
      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
        처음 수
        <div
          role="group"
          aria-label="처음 수 고르기"
          className="flex gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
        >
          {STARTS.map((n) => (
            <ToggleButton
              key={n}
              on={n === start}
              onClick={() => {
                setStart(n);
                setValue(n);
              }}
            >
              {n / 1000}
            </ToggleButton>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-sky-100 bg-white p-2 sm:p-4">
        <table className="mx-auto w-full max-w-lg table-fixed border-collapse text-center">
          <caption className="sr-only">
            처음 수 {from}, 지금 수 {to}의 자릿값 표
          </caption>
          <thead>
            <tr className="text-xs font-bold text-slate-600">
              <th scope="col" className="w-9">
                <span className="sr-only">수</span>
              </th>
              {COLUMNS.map((name, i) => (
                <Fragment key={name}>
                  {i === 3 && <td className="w-3" />}
                  <th scope="col" className="pb-1 leading-tight">
                    {i > 2 && <span className="block">소수</span>}
                    {name}
                  </th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            <DigitRow title="처음" value={start} />
            <DigitRow title="지금" value={value} />
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:flex">
        {MOVES.map(({ times, up }) => (
          <button
            key={`${times}${up}`}
            type="button"
            aria-label={up ? `${times}배 하기` : `${times}분의 1 하기`}
            // Digits may not leave the table on either side
            disabled={up ? value * times >= 1_000_000 : value % times !== 0}
            onClick={() => setValue(up ? value * times : value / times)}
            className="flex h-12 items-center justify-center rounded-xl bg-sky-700 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-20"
          >
            {up ? `${times}배` : <Fraction num={1} den={times} />}
          </button>
        ))}
        <button
          type="button"
          disabled={value === start}
          onClick={() => setValue(start)}
          className="col-span-4 inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-12"
        >
          <GameIcon name="uiUndo" className="h-4 w-4" />
          처음 수로
        </button>
      </div>

      <div aria-live="polite" className="rounded-2xl bg-slate-900 p-4 text-center text-white">
        <p className="text-xl font-black text-amber-300 sm:text-2xl">
          {zeros === 0 ? (
            from
          ) : (
            <>
              {from}의 {zeros > 0 ? `${10 ** gap}배` : <Fraction num={1} den={10 ** gap} />} = {to}
            </>
          )}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          {zeros === 0
            ? '단추를 누르면 숫자가 자리를 옮겨요.'
            : `소수점을 기준으로 숫자가 ${zeros > 0 ? '왼쪽' : '오른쪽'}으로 ${HOW_MANY[gap]} 자리씩 옮겨졌어요.`}
        </p>
      </div>
    </Section>
  );
}

export const DecimalAddLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-sky-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicDecimalAdd}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        소수의 덧셈과 뺄셈 연구실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        모눈을 색칠하며 소수를 더하고 빼 봐요. 숫자가 자리를 옮기면 수가 어떻게 달라지는지도
        알아봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '0.01이 몇 개인지 세면 소수도 자연수처럼 더하고 뺄 수 있어요.',
        '세로로 쓸 때는 소수점끼리 맞추고 같은 자리끼리 계산해요.',
        '10배가 되면 숫자가 왼쪽으로, 1/10이 되면 오른쪽으로 한 자리씩 가요.',
      ]}
      example="0.62 + 0.25는 0.01이 62개와 25개라서 모두 87개, 0.87이에요."
    />

    <LabGuide />
    <GridSums />
    <PlaceMover />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      <p>
        <strong>기억해요:</strong> 자리 수가 다르면 끝에 0을 붙여 자리 수를 같게 해요.{' '}
        <span className="whitespace-nowrap">0.5 + 0.25는</span> 0.5를 0.50으로 생각하면{' '}
        <span className="whitespace-nowrap">0.75예요.</span>
      </p>
    </div>
  </section>
);
