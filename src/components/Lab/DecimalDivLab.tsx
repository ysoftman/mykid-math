import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const UNITS = [
  { text: '0.1', scale: 10 },
  { text: '0.01', scale: 100 },
];

// Numbers as their digits and decimal places, so 1.56 ÷ 1.2 is worked in whole numbers
const EXPRESSIONS = [
  { a: 48, aPlaces: 1, b: 6, bPlaces: 1 },
  { a: 84, aPlaces: 2, b: 7, bPlaces: 2 },
  { a: 156, aPlaces: 2, b: 12, bPlaces: 1 },
  { a: 36, aPlaces: 1, b: 15, bPlaces: 2 },
  { a: 6, aPlaces: 0, b: 15, bPlaces: 1 },
];

// digits / 10^places after multiplying by 10 `shift` times
const shifted = (digits: number, places: number, shift: number) =>
  String(shift >= places ? digits * 10 ** (shift - places) : digits / 10 ** (places - shift));

const GROUP_COLORS = ['#14b8a6', '#f59e0b'];

// Height of the inside of a bottle, and of one row of bottles with their labels
const BOTTLE = 60;
const BOTTLE_ROW = 88;

const Heading: React.FC<{ step: number; children: React.ReactNode }> = ({ step, children }) => (
  <h4 className="flex items-center gap-2 font-extrabold text-slate-800">
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm text-white">
      {step}
    </span>
    {children}
  </h4>
);

const chipClass = (selected: boolean) =>
  `rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${
    selected
      ? 'border-teal-300 bg-teal-100 text-teal-900'
      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
  }`;

// One number as digit tiles with its decimal point; the last `added` digits are 0s filled in by moving the point
const DigitTiles: React.FC<{ text: string; added: number }> = ({ text, added }) => (
  <span className="inline-flex items-end gap-0.5" role="img" aria-label={text}>
    {[...text].map((ch, i) =>
      ch === '.' ? (
        <span key={i} className="text-3xl font-black leading-none text-amber-400">
          .
        </span>
      ) : (
        <span
          key={i}
          className={`flex h-10 w-7 items-center justify-center rounded-lg text-xl font-black sm:h-12 sm:w-9 sm:text-2xl ${
            i >= text.length - added ? 'bg-amber-500 text-slate-900' : 'bg-slate-700'
          }`}
        >
          {ch}
        </span>
      ),
    )}
  </span>
);

export const DecimalDivLab: React.FC = () => {
  // 1. counting 0.1 or 0.01
  const [unitIndex, setUnitIndex] = useState(0);
  const [size, setSize] = useState(4);
  const [groups, setGroups] = useState(6);
  // 2. moving both decimal points
  const [picked, setPicked] = useState(2);
  const [shift, setShift] = useState(0);
  // 3. sharing out water, in tenths of a liter
  const [totalTenths, setTotalTenths] = useState(134);
  const [each, setEach] = useState(3);

  const unit = UNITS[unitIndex];
  const count = size * groups;
  const dividend = count / unit.scale;
  const divisor = size / unit.scale;

  const { a, aPlaces, b, bPlaces } = EXPRESSIONS[picked];
  const quotient = (a * 10 ** bPlaces) / (b * 10 ** aPlaces);
  const left = shifted(a, aPlaces, shift);
  const right = shifted(b, bPlaces, shift);

  const total = totalTenths / 10;
  const bottles = Math.floor(totalTenths / (each * 10));
  const restTenths = totalTenths - bottles * each * 10;
  const rest = restTenths / 10;
  const bottleCount = bottles + (restTenths > 0 ? 1 : 0);
  const rows = Math.ceil(bottleCount / 5);
  // Both drawings sit in the middle of their fixed width
  const groupsLeft = (236 - (44 + size * 21)) / 2;
  const bottlesLeft = (280 - Math.min(5, bottleCount) * 56) / 2;

  const slider = (
    label: string,
    shown: string,
    value: number,
    [min, max]: [number, number],
    set: (n: number) => void,
  ) => (
    <label className="block rounded-xl border border-teal-100 bg-teal-50/60 p-3">
      <span className="flex justify-between gap-2 text-sm font-bold text-teal-900">
        {label}
        <span className="whitespace-nowrap">{shown}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-1 w-full cursor-pointer accent-teal-600"
      />
    </label>
  );

  return (
    <section className="space-y-6 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicDecimalDiv}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          소수의 나눗셈 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          소수의 나눗셈을 자연수의 나눗셈으로 바꾸어 풀고, 나누어 담고 남는 양까지 알아봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '2.4 ÷ 0.4는 2.4 안에 0.4가 몇 번 들어가는지 구하는 거예요.',
          '두 수에 똑같이 10이나 100을 곱해도 몫은 변하지 않아요.',
          '그래서 나누는 수를 자연수로 만든 다음 자연수처럼 나눠요.',
        ]}
        example="2.4 ÷ 0.4는 두 수에 10을 곱한 24 ÷ 4와 몫이 같아서 6이에요."
      />

      <LabGuide />

      <div className="space-y-3">
        <Heading step={1}>0.1, 0.01이 몇 개인지 세어 나누기</Heading>
        <div role="group" aria-label="세는 단위" className="flex flex-wrap gap-2">
          {UNITS.map((u, i) => (
            <button
              key={u.text}
              type="button"
              aria-pressed={i === unitIndex}
              onClick={() => setUnitIndex(i)}
              className={chipClass(i === unitIndex)}
            >
              {josa(u.text, '으로')} 세기
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {slider('나누어지는 수', String(dividend), groups, [2, 8], setGroups)}
          {slider('나누는 수', String(divisor), size, [2, 9], setSize)}
        </div>
        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <svg
            viewBox={`0 0 236 ${groups * 22}`}
            role="img"
            aria-label={`${unit.text} ${count}개를 ${size}개씩 묶으면 ${groups}묶음`}
            className="mx-auto w-full max-w-sm"
          >
            {Array.from({ length: groups }, (_, row) => (
              <g key={row}>
                <text
                  x={groupsLeft}
                  y={row * 22 + 15}
                  fontSize="11"
                  fontWeight="700"
                  fill="#cbd5e1"
                >
                  {row + 1}묶음
                </text>
                {Array.from({ length: size }, (_, col) => (
                  <rect
                    key={col}
                    x={groupsLeft + 44 + col * 21}
                    y={row * 22 + 2}
                    width="18"
                    height="18"
                    rx="3"
                    fill={GROUP_COLORS[row % 2]}
                  />
                ))}
              </g>
            ))}
          </svg>
          <p className="mt-2 text-xs text-slate-300">작은 칸 한 개 = {unit.text}</p>
          <p className="mt-3 text-sm text-slate-200">
            <span className="whitespace-nowrap">
              {josa(dividend, '은')} {unit.text}이 {count}개,
            </span>{' '}
            <span className="whitespace-nowrap">
              {josa(divisor, '은')} {unit.text}이 {size}개라서
            </span>{' '}
            <span className="whitespace-nowrap">
              {count} ÷ {josa(size, '과')} 몫이 같아요.
            </span>
          </p>
          <p className="mt-1 text-xl font-black text-teal-300 sm:text-2xl">
            {dividend} ÷ {divisor} = {groups}
          </p>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <Heading step={2}>두 수의 소수점을 똑같이 옮기기</Heading>
        <div role="group" aria-label="나눗셈식 고르기" className="flex flex-wrap gap-2">
          {EXPRESSIONS.map((e, i) => {
            const text = `${shifted(e.a, e.aPlaces, 0)} ÷ ${shifted(e.b, e.bPlaces, 0)}`;
            return (
              <button
                key={text}
                type="button"
                aria-pressed={i === picked}
                onClick={() => {
                  setPicked(i);
                  setShift(0);
                }}
                className={chipClass(i === picked)}
              >
                {text}
              </button>
            );
          })}
        </div>
        <div className="space-y-4 rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-2">
            <DigitTiles text={left} added={Math.max(0, shift - aPlaces)} />
            <span className="text-2xl font-black text-slate-300">÷</span>
            <DigitTiles text={right} added={Math.max(0, shift - bPlaces)} />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={shift >= 2}
              onClick={() => setShift(shift + 1)}
              className="rounded-xl bg-teal-500 px-4 py-2 text-sm font-bold text-slate-900 transition-colors hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              두 수에 10을 곱하기
            </button>
            <button
              type="button"
              disabled={shift === 0}
              onClick={() => setShift(0)}
              className="rounded-xl border border-slate-500 px-4 py-2 text-sm font-bold text-slate-200 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              처음으로
            </button>
          </div>
          <ol className="mx-auto max-w-sm space-y-1.5 text-left text-sm">
            {Array.from({ length: shift + 1 }, (_, k) => (
              <li
                key={k}
                className={`flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-3 py-2 ${
                  k === bPlaces ? 'bg-teal-500/25 ring-1 ring-teal-400' : 'bg-white/10'
                }`}
              >
                <span className="text-xs font-bold text-slate-300">
                  {k === 0 ? '처음 식' : `두 수에 × ${10 ** k}`}
                </span>
                <span className="whitespace-nowrap font-black">
                  {shifted(a, aPlaces, k)} ÷ {shifted(b, bPlaces, k)} = {quotient}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm font-bold text-teal-200">
            {shift < bPlaces
              ? shift === 0
                ? '나누는 수가 소수예요. 두 수에 10을 곱해 보세요.'
                : '나누는 수가 아직 소수예요. 두 수에 10을 한 번 더 곱해 보세요.'
              : shift === bPlaces
                ? `나누는 수가 자연수 ${josa(right, '이')} 되었어요. 이제 ${left} ÷ ${josa(right, '을')} 계산하면 돼요.`
                : '나누는 수가 이미 자연수라서 더 옮기지 않아도 돼요. 더 옮겨도 몫은 같아요.'}
          </p>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <Heading step={3}>나누어 담고 남는 양 구하기</Heading>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {slider('전체 물의 양', `${total}L`, totalTenths, [50, 200], setTotalTenths)}
          {slider('한 통에 담는 양', `${each}L`, each, [2, 5], setEach)}
        </div>
        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <svg
            viewBox={`0 0 280 ${rows * BOTTLE_ROW}`}
            role="img"
            aria-label={`물 ${total}L를 ${each}L씩 담으면 ${bottles}통이 차고 ${rest > 0 ? `${rest}L가 남음` : '남는 물이 없음'}`}
            className="mx-auto w-full max-w-md"
          >
            {Array.from({ length: bottleCount }, (_, i) => {
              const full = i < bottles;
              const x = bottlesLeft + (i % 5) * 56 + 8;
              const y = Math.floor(i / 5) * BOTTLE_ROW + 4;
              const level = full ? BOTTLE : (BOTTLE * restTenths) / (each * 10);
              const surface = y + BOTTLE - level;
              return (
                <g key={i}>
                  <rect x={x} y={y} width="40" height={BOTTLE} fill="#1e293b" />
                  <rect
                    x={x}
                    y={surface}
                    width="40"
                    height={level}
                    fill={full ? '#14b8a6' : '#f59e0b'}
                  />
                  {/* The wall is drawn around the inside, so it never hides a little water or a little space */}
                  <rect
                    x={x - 1}
                    y={y - 1}
                    width="42"
                    height={BOTTLE + 2}
                    rx="3"
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="2"
                  />
                  {/* Points at the water level of the bottle that is not full */}
                  {!full && <path d={`M ${x + 42.5} ${surface} l 5.5 -4 v 8 Z`} fill="#fcd34d" />}
                  <text
                    x={x + 20}
                    y={y + BOTTLE + 17}
                    fontSize="12"
                    fontWeight="700"
                    textAnchor="middle"
                    fill={full ? '#99f6e4' : '#fcd34d'}
                  >
                    {full ? each : rest}L
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="mt-3 text-sm text-slate-200">
            {total} ÷ {each}의 몫을 자연수까지 구하면{' '}
            <strong className="text-teal-300">{bottles}</strong>
          </p>
          <p className="mt-1 text-xl font-black text-amber-300 sm:text-2xl">
            {bottles}통에 담고 {rest > 0 ? `${rest}L가 남아요` : '남는 물이 없어요'}
          </p>
          <p className="mt-2 text-sm text-slate-300">
            확인하기:{' '}
            <span className="whitespace-nowrap">
              {each} × {bottles}
              {rest > 0 && ` + ${rest}`} = {total}
            </span>
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 나누는 수와 나누어지는 수에 똑같은 수를 곱해도 몫은 변하지
          않아요. 남는 양은 나누어지는 수와 소수점 자리를 맞추어 써요. 13.4L를 3L씩 담으면 14L가
          아니라 1.4L가 남아요.
        </p>
      </div>
    </section>
  );
};
