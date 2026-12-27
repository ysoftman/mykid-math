import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula, josa, simplifyFraction } from '../../utils/mathHelpers';
import { Fraction } from '../MathText';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

// 10 × 10 squares, each worth 0.01. fill gives the color of one square; the lines between the
// squares are dark, so use light or bright colors.
export const HundredGrid: React.FC<{
  label: string;
  fill: (row: number, col: number) => string;
}> = ({ label, fill }) => (
  <svg viewBox="0 0 104 104" role="img" aria-label={label} className="mx-auto w-full max-w-64">
    <rect width="104" height="104" rx="3" fill="#334155" />
    {Array.from({ length: 100 }, (_, i) => (
      <rect
        key={i}
        x={2.5 + (i % 10) * 10}
        y={2.5 + Math.floor(i / 10) * 10}
        width="9"
        height="9"
        rx="1"
        fill={fill(Math.floor(i / 10), i % 10)}
      />
    ))}
  </svg>
);

const EMPTY = '#ffffff';
const FRACTIONS = [
  [1, 2],
  [1, 4],
  [3, 4],
  [2, 5],
  [4, 5],
  [7, 10],
  [7, 20],
  [13, 25],
  [31, 50],
];

export const DecimalsLab: React.FC = () => {
  const [cells, setCells] = useState(35);
  const [picked, setPicked] = useState(3);

  // Counting whole squares keeps every number exact; 35 squares are 0.35
  const value = cells / 100;
  const reduced = simplifyFraction(cells, 100);
  const common = 100 / reduced.den;
  const tenths = Math.floor(cells / 10);
  const [num, den] = FRACTIONS[picked];
  const otherCells = (num * 100) / den;
  const other = otherCells / 100;
  const sign = cells > otherCells ? '>' : cells < otherCells ? '<' : '=';

  const change = (next: number) => setCells(Math.min(100, Math.max(1, next)));

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-emerald-100 space-y-5">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <img
            src={GAME_ASSETS.topicDecimals}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />{' '}
          분수와 소수 모눈 실험실
        </h3>
        <p className="text-sm text-slate-500 mt-1">
          모눈에 색칠한 칸 수를 바꿔 보세요. 같은 크기를 소수와 분수로 함께 보여 줘요. 다른 분수와
          크기도 비교해 봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '모눈 한 칸은 1/100이에요. 소수로 쓰면 0.01이에요.',
          '분모를 10, 100으로 고치면 분수를 소수로 쓸 수 있어요.',
          '분수와 소수의 크기는 둘 다 소수로 바꾸어 비교해요.',
        ]}
        example="3/4 = 75/100 = 0.75라서 3/4은 75칸이에요."
      />

      <LabGuide />

      {/* A tablet held sideways has the slider and the choices beside the grids, so that both stay in view */}
      <div className="space-y-5 tablet:lg:grid tablet:lg:grid-cols-[2fr_3fr] tablet:lg:grid-rows-[auto_1fr] tablet:lg:items-start tablet:lg:gap-5 tablet:lg:space-y-0">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
          <label className="block">
            <span className="flex justify-between text-sm font-bold text-emerald-900">
              색칠한 칸 수<span>{cells}칸 / 100칸</span>
            </span>
            <input
              type="range"
              min="1"
              max="100"
              value={cells}
              onChange={(e) => change(Number(e.target.value))}
              className="mt-2 w-full cursor-pointer accent-emerald-600"
            />
          </label>
          <div role="group" aria-label="칸 수 조절" className="mt-2 grid grid-cols-4 gap-2">
            {[-10, -1, 1, 10].map((step) => (
              <button
                key={step}
                type="button"
                aria-label={`${Math.abs(step)}칸 ${step < 0 ? '줄이기' : '늘리기'}`}
                disabled={cells + step < 1 || cells + step > 100}
                onClick={() => change(cells + step)}
                className="rounded-xl border border-emerald-200 bg-white py-2 text-sm font-bold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {step < 0 ? '−' : '+'}
                {Math.abs(step)}칸
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3 tablet:lg:order-last tablet:lg:col-span-2">
          <div className="rounded-xl border border-emerald-100 bg-white p-3">
            <p className="text-xs font-bold text-slate-500">소수</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">{value}</p>
            <p className="mt-1 text-xs text-slate-600">
              0.1이 {tenths}개, 0.01이 {cells % 10}개
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-white p-3">
            <p className="text-xs font-bold text-slate-500">분모가 100인 분수</p>
            <p className="mt-1 text-2xl font-black text-emerald-700">
              <Fraction num={cells} den={100} />
            </p>
            <p className="mt-1 text-xs text-slate-600">100칸 중 {cells}칸</p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-white p-3">
            <p className="text-xs font-bold text-slate-500">
              {reduced.den === 1 ? '자연수' : '기약분수'}
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-700">
              {reduced.den === 1 ? reduced.num : <Fraction num={reduced.num} den={reduced.den} />}
            </p>
            {/* Room for two lines, so the grids stay put when the text wraps */}
            <p className="mt-1 text-xs text-slate-600 tablet:min-h-[2lh] tablet:lg:min-h-0">
              {common === 1
                ? '분모와 분자의 공약수가 1뿐이에요'
                : `분모와 분자를 ${josa(common, '으로')} 나눠요`}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-bold text-slate-700">크기를 비교할 분수를 골라요</p>
          <div role="group" aria-label="비교할 분수" className="flex flex-wrap gap-2">
            {FRACTIONS.map(([n, d], i) => (
              <button
                key={`${n}/${d}`}
                type="button"
                aria-pressed={i === picked}
                onClick={() => setPicked(i)}
                className={`rounded-xl border px-3 py-1.5 font-bold transition-colors ${
                  i === picked
                    ? 'border-sky-300 bg-sky-100 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Fraction num={n} den={d} />
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 p-4 text-white sm:p-6 tablet:lg:col-start-2 tablet:lg:row-span-2 tablet:lg:row-start-1">
          <p className="text-center text-xs text-slate-200">
            큰 정사각형 = 1, 작은 칸 한 개 = 0.01
          </p>
          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
            <figure className="min-w-0 text-center">
              <HundredGrid
                label={`100칸 중 ${cells}칸을 색칠한 모눈`}
                fill={(row, col) =>
                  row < tenths ? '#34d399' : row * 10 + col < cells ? '#a7f3d0' : EMPTY
                }
              />
              <figcaption className="mt-2 text-lg font-black text-emerald-300">{value}</figcaption>
            </figure>
            <span className="pb-9 text-3xl font-black text-amber-300">{sign}</span>
            <figure className="min-w-0 text-center">
              <HundredGrid
                label={`100칸 중 ${otherCells}칸을 색칠한 모눈`}
                fill={(row, col) => (row * 10 + col < otherCells ? '#38bdf8' : EMPTY)}
              />
              <figcaption className="mt-2 text-lg font-black text-sky-300">{other}</figcaption>
            </figure>
          </div>
          <div className="mt-4 space-y-1 text-center text-sm text-slate-200">
            <p>
              비교할 분수:{' '}
              <strong className="whitespace-nowrap text-sky-300">
                <Fraction num={num} den={den} /> = <Fraction num={otherCells} den={100} /> = {other}
              </strong>
            </p>
            <p>
              {cells === otherCells ? (
                <>칸 수가 {cells}칸으로 같아서 두 수의 크기가 같아요.</>
              ) : (
                <>
                  {cells}칸과 {otherCells}칸을 비교하면{' '}
                  <strong className="whitespace-nowrap text-white">
                    {value} {sign} {other}
                  </strong>
                  {copula(other)}.{' '}
                  <span className="whitespace-nowrap">
                    {josa(value, '은')} <Fraction num={num} den={den} />
                    보다 {cells > otherCells ? '커요' : '작아요'}.
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <p>
          <strong>기억해요:</strong> 소수를 분수로 바꿀 때는 먼저 분모가 10, 100인 분수로 써요.
          그다음 약분하면 기약분수가 돼요.
        </p>
        <p className="mt-2">
          <strong>소수점의 이동:</strong> 10, 100을 곱하면 소수점이 0의 개수만큼 오른쪽으로
          옮겨져요. <Fraction num={1} den={10} />, <Fraction num={1} den={100} />을 구하면 왼쪽으로
          옮겨져요.{' '}
          <span className="whitespace-nowrap">
            {value} × 10 = {cells / 10},
          </span>{' '}
          <span className="whitespace-nowrap">
            {value} × 100 = {cells},
          </span>{' '}
          <span className="whitespace-nowrap">
            {value}의 <Fraction num={1} den={10} /> = {cells / 1000}
          </span>
        </p>
      </div>
    </div>
  );
};
