import { type ReactNode, useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import {
  approximate,
  isInRange,
  METHODS,
  type NumRange,
  naturalsIn,
  rangeMeaning,
  rangeOnLine,
  rangeText,
} from '../../utils/problemGenerators/rounding';
import { GameIcon } from '../GameIcon';
import { NumberLineDiagram } from '../Quiz/NumberLineDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

// The example is the number the second experiment starts with
const CONCEPT = {
  points: [
    '이상과 이하는 그 수도 들어가고(●), 초과와 미만은 그 수가 들어가지 않아요(○).',
    '올림은 구하려는 자리 아래 수를 올리고, 버림은 그 수를 버려요.',
    '반올림은 바로 아래 자리 숫자가 5보다 작으면 버리고, 5와 같거나 크면 올려요.',
  ],
  example: '347을 십의 자리까지 나타내면 올림 350, 버림 340, 반올림 350',
};

const LINE_MAX = 12;
const NATURALS = Array.from({ length: LINE_MAX }, (_, i) => i + 1);

// Numbers are kept as whole numbers and shown as n / scale, so 347 is either 347 or 3.47
const PLACES = [
  { name: '십의 자리', below: '일의 자리', unit: 10, scale: 1 },
  { name: '백의 자리', below: '십의 자리', unit: 100, scale: 1 },
  { name: '일의 자리', below: '소수 첫째 자리', unit: 100, scale: 100 },
  { name: '소수 첫째 자리', below: '소수 둘째 자리', unit: 10, scale: 100 },
];
const MIN_N = 101;
const MAX_N = 899;

// \u00a0 keeps "살 때" and "팔 때" on one line when the text wraps
const METHOD_STYLES = {
  올림: { color: '#e11d48', text: 'text-rose-300', use: '묶음으로만 살\u00a0때 사야 하는 수' },
  버림: { color: '#0284c7', text: 'text-sky-300', use: '묶음으로만 팔\u00a0때 팔 수 있는 수' },
  반올림: { color: '#4d7c0f', text: 'text-lime-300', use: '가장 가까운 눈금 읽기' },
};

function Choice({
  chosen,
  disabled,
  onClick,
  children,
}: {
  chosen: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={chosen}
      onClick={() => onClick()}
      className={`flex-1 rounded-xl px-2 py-2 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 tablet:px-1 ${
        chosen
          ? 'bg-lime-700 text-white shadow-sm'
          : 'text-slate-600 enabled:hover:bg-lime-100 enabled:hover:text-slate-900'
      }`}
    >
      {children}
    </button>
  );
}

export function RoundingLab() {
  const [low, setLow] = useState(3);
  const [high, setHigh] = useState(8);
  const [lowWord, setLowWord] = useState<'이상' | '초과' | null>('이상');
  const [highWord, setHighWord] = useState<'이하' | '미만' | null>('미만');
  const [n, setN] = useState(347);
  const [placeIndex, setPlaceIndex] = useState(0);

  const range: NumRange = {
    low: lowWord ? { value: low, word: lowWord } : undefined,
    high: highWord ? { value: high, word: highWord } : undefined,
  };
  const inside = naturalsIn(range, LINE_MAX);
  const ends = [range.low, range.high].flatMap((end) => (end ? [end.value] : []));

  const { name: place, below, unit, scale } = PLACES[placeIndex];
  const cut = approximate(n, unit, '버림');
  const digit = Math.floor(n / (unit / 10)) % 10;
  const results = METHODS.map((method) => ({
    method,
    value: approximate(n, unit, method) / scale,
    ...METHOD_STYLES[method],
  }));
  const moveBy = (step: number) => setN(n + step);

  const endControl = (
    label: string,
    value: number,
    limits: [number, number],
    setValue: (value: number) => void,
    off: boolean,
    buttons: ReactNode,
  ) => (
    <div className="rounded-xl border border-lime-200 bg-lime-50/60 p-3">
      <label className={`block ${off ? 'opacity-40' : ''}`}>
        <span className="flex justify-between text-xs font-bold text-lime-900">
          {label}
          <span>{off ? '없음' : value}</span>
        </span>
        <input
          type="range"
          min={limits[0]}
          max={limits[1]}
          value={value}
          disabled={off}
          onChange={(e) => setValue(Number(e.target.value))}
          className="mt-1 w-full cursor-pointer accent-lime-700"
        />
      </label>
      <div
        role="group"
        aria-label={`${label} 범위`}
        className="mt-2 flex gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
      >
        {buttons}
      </div>
    </div>
  );

  return (
    <section className="space-y-5 rounded-2xl border border-lime-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicRounding}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          수의 범위와 어림 연구실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          수직선에서 범위의 끝을 바꿔 보고, 같은 수를 올림·버림·반올림하면 어디로 가는지 비교해
          봐요.
        </p>
      </div>

      <LabConcept points={CONCEPT.points} example={CONCEPT.example} />
      <LabGuide />

      <div className="space-y-3">
        <h4 className="font-extrabold text-slate-800">1. 이상, 이하, 초과, 미만</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {endControl(
            '작은 쪽 끝 값',
            low,
            [1, LINE_MAX - 2],
            (value) => {
              setLow(value);
              if (value >= high) setHigh(value + 1);
            },
            !lowWord,
            <>
              {(['이상', '초과'] as const).map((word) => (
                <Choice key={word} chosen={lowWord === word} onClick={() => setLowWord(word)}>
                  {word}
                </Choice>
              ))}
              <Choice chosen={!lowWord} disabled={!highWord} onClick={() => setLowWord(null)}>
                없음
              </Choice>
            </>,
          )}
          {endControl(
            '큰 쪽 끝 값',
            high,
            [2, LINE_MAX - 1],
            (value) => {
              setHigh(value);
              if (value <= low) setLow(value - 1);
            },
            !highWord,
            <>
              {(['이하', '미만'] as const).map((word) => (
                <Choice key={word} chosen={highWord === word} onClick={() => setHighWord(word)}>
                  {word}
                </Choice>
              ))}
              <Choice chosen={!highWord} disabled={!lowWord} onClick={() => setHighWord(null)}>
                없음
              </Choice>
            </>,
          )}
        </div>

        <NumberLineDiagram kind="number-line" min={0} max={LINE_MAX} range={rangeOnLine(range)} />

        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <div className="text-xl font-black text-lime-300 sm:text-2xl">
            {rangeText(range)}인 수
          </div>
          <p className="mt-1 text-sm text-slate-200">{rangeMeaning(range)}</p>
          <ul
            aria-label="범위에 드는 자연수"
            className="mx-auto mt-3 grid max-w-md grid-cols-6 gap-1.5 sm:grid-cols-12"
          >
            {NATURALS.map((value) => (
              <li
                key={value}
                className={`rounded-lg py-1.5 text-sm font-bold ${
                  inside.includes(value)
                    ? 'bg-lime-300 text-lime-950'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {value}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-slate-200">
            {highWord
              ? inside.length > 0
                ? `범위에 드는 자연수: ${inside.join(', ')} → 모두 ${inside.length}개`
                : '범위에 드는 자연수가 없어요.'
              : `범위에 드는 자연수: ${inside.join(', ')}, … → 끝없이 많아요`}
          </p>
          <p className="mt-1 flex flex-wrap justify-center gap-x-4 text-sm font-bold text-lime-200">
            {ends.map((end) => (
              <span key={end}>
                {josa(end, '은')} 범위에{' '}
                {isInRange(range, end) ? '들어가요 ●' : '들어가지 않아요 ○'}
              </span>
            ))}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-extrabold text-slate-800">2. 올림, 버림, 반올림</h4>
        <div
          role="group"
          aria-label="어느 자리까지 나타낼지 선택"
          className="grid grid-cols-2 gap-1 rounded-2xl bg-lime-50 p-1 sm:grid-cols-4 tablet:gap-2"
        >
          {PLACES.map(({ name }, i) => (
            <Choice key={name} chosen={placeIndex === i} onClick={() => setPlaceIndex(i)}>
              {name}까지
            </Choice>
          ))}
        </div>

        {/* Side by side on a tablet held sideways, where stacked they are taller than the screen */}
        <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-2 tablet:lg:items-center tablet:lg:gap-3 tablet:lg:space-y-0">
          <div className="rounded-xl border border-lime-200 bg-lime-50/60 p-3">
            <label className="block">
              <span className="flex items-center justify-between text-xs font-bold text-lime-900">
                어림할 수<span className="text-lg font-black">{n / scale}</span>
              </span>
              <input
                type="range"
                min={MIN_N}
                max={MAX_N}
                value={n}
                onChange={(e) => setN(Number(e.target.value))}
                className="mt-1 w-full cursor-pointer accent-lime-700"
              />
            </label>
            <div className="mt-2 flex gap-2">
              {[-10, -1, 1, 10].map((step) => (
                <button
                  key={step}
                  type="button"
                  disabled={n + step < MIN_N || n + step > MAX_N}
                  onClick={() => moveBy(step)}
                  className="flex-1 rounded-xl border border-lime-300 bg-white py-1.5 text-sm font-bold text-lime-900 enabled:hover:bg-lime-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {step > 0 ? '+' : '-'}
                  {Math.abs(step) / scale}
                </button>
              ))}
            </div>
          </div>

          <NumberLineDiagram
            kind="number-line"
            min={cut / scale}
            max={(cut + unit) / scale}
            step={unit / 10 / scale}
            arrows={{
              from: n / scale,
              rows: results.map(({ method, value, color }) => ({
                label: method,
                to: value,
                color,
              })),
            }}
          />
        </div>

        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <div className="text-xs text-slate-300">
            {josa(n / scale, '을')} {place}까지 나타내면
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {results.map(({ method, value, text, use }) => (
              <div key={method} className="rounded-xl bg-white/10 px-1 py-2">
                <div className="text-xs font-bold text-slate-200">{method}</div>
                <div className={`text-xl font-black sm:text-2xl ${text}`}>{value}</div>
                {/* The uses count whole things, so they do not suit decimals */}
                {scale === 1 && (
                  <div className="mt-1 break-keep text-xs leading-snug text-slate-300 tablet:text-balance">
                    {use}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-200">
            {n % unit === 0
              ? `${place} 아래 수가 0이라서 올림, 버림, 반올림을 해도 모두 그대로예요.`
              : `${below} 숫자 ${josa(digit, '은')} ${
                  digit >= 5
                    ? '5와 같거나 커서 반올림하면 올려요.'
                    : '5보다 작아서 반올림하면 버려요.'
                }`}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 십의 자리까지 반올림할 때는 바로 아래 자리인 일의 자리 숫자를
          살펴봐요. 그래서 ‘반올림하여 십의 자리까지’와 ‘일의 자리에서 반올림’은 같은 뜻이에요. 아래
          수가 모두 0이면 올림을 해도 그대로예요. 300을 올림하여 백의 자리까지 나타내면 300이에요.
        </p>
      </div>
    </section>
  );
}
