import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { Fraction } from '../MathText';
import { HundredGrid } from './DecimalsLab';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const LEFT = ['0.3', '0.7', '1.2', '2.5', '0.25'];
const RIGHT = ['0.2', '0.4', '0.7', '0.9'];
const placesOf = (text: string) => text.split('.')[1]?.length ?? 0;
const digitsOf = (text: string) => Number(text.replace('.', ''));

export const DecimalMulLab: React.FC = () => {
  const [left, setLeft] = useState('0.3');
  const [right, setRight] = useState('0.7');
  // Sides of the colored rectangle on the grid, in tenths
  const [width, setWidth] = useState(6);
  const [height, setHeight] = useState(4);

  const product = digitsOf(left) * digitsOf(right);
  const places = placesOf(left) + placesOf(right);
  const answer = product / 10 ** places;
  // Pad the product so the point always has a digit in front: 21 with 2 places -> "0.21"
  const padded = String(product).padStart(places + 1, '0');
  const whole = padded.slice(0, padded.length - places);
  const fraction = padded.slice(padded.length - places);
  // left × 10^k from its digits, so 0.25 × 0.1 shows 0.025 without float error
  const shiftLeft = (k: number) => {
    const p = placesOf(left) - k;
    return String(p > 0 ? digitsOf(left) / 10 ** p : digitsOf(left) * 10 ** -p);
  };

  const overlap = width * height;
  const overlapFull = (overlap / 100).toFixed(2);
  const overlapText = String(overlap / 100);

  const slider = (
    label: string,
    value: number,
    set: (tenths: number) => void,
    style: { box: string; text: string; accent: string },
  ) => (
    <label className={`block rounded-xl border p-3 ${style.box}`}>
      <span className={`flex justify-between text-sm font-bold ${style.text}`}>
        {label}: {value / 10}
        <span>{value}칸</span>
      </span>
      <input
        type="range"
        min="1"
        max="9"
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className={`mt-1 w-full cursor-pointer ${style.accent}`}
      />
    </label>
  );

  const chips = (
    values: string[],
    selected: string,
    select: (value: string) => void,
    label: string,
  ) => (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {values.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === selected}
          onClick={() => select(value)}
          className={`rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${
            value === selected
              ? 'border-orange-300 bg-orange-100 text-orange-900'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          {value}
        </button>
      ))}
    </div>
  );

  return (
    <section className="space-y-5 rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicDecimalMul}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          소수의 곱셈 자릿수 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          두 소수를 고르면 자연수처럼 곱한 뒤 소수점을 어디에 찍는지 단계별로 보여 줘요.
        </p>
      </div>

      <LabConcept
        points={[
          '2 × 0.5는 2의 0.5배, 곧 2의 절반을 뜻해요.',
          '1보다 작은 수를 곱하면 곱은 처음 수보다 작아져요.',
          '계산은 자연수처럼 곱한 다음 소수점만 알맞게 찍어요.',
        ]}
        example="0.3 × 0.7은 0.3의 0.7배라서 0.3보다 작은 0.21이에요."
      />

      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50 p-4">
        <GameIcon name="dmExpression" className="h-10 w-20 shrink-0" />
        <p className="text-sm leading-relaxed text-orange-950">
          <strong>소수의 곱셈은 자연수의 곱셈과 똑같이 계산</strong>해요. 그다음 두 소수의 소수점
          아래 자리 수를 더한 만큼 소수점을 왼쪽으로 옮겨요.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {chips(LEFT, left, setLeft, '앞의 수')}
        <span className="text-xl font-black text-slate-500">×</span>
        {chips(RIGHT, right, setRight, '뒤의 수')}
      </div>

      <div className="space-y-4 rounded-2xl bg-slate-900 p-5 text-white">
        {/* A tablet held upright is too narrow for three cards, so each step takes a row there */}
        <div className="grid gap-3 sm:grid-cols-3 tablet:max-lg:grid-cols-1">
          <div className="rounded-xl bg-white/10 p-3 tablet:max-lg:flex tablet:max-lg:items-center tablet:max-lg:justify-between tablet:max-lg:gap-3">
            <p className="text-xs font-bold text-orange-300">1단계 · 자연수처럼 곱하기</p>
            <p className="mt-1 text-lg font-black tablet:max-lg:mt-0">
              {digitsOf(left)} × {digitsOf(right)} = {product}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3 tablet:max-lg:flex tablet:max-lg:items-center tablet:max-lg:justify-between tablet:max-lg:gap-3">
            <p className="text-xs font-bold text-orange-300">2단계 · 소수점 아래 자리 수 더하기</p>
            <p className="mt-1 text-lg font-black tablet:max-lg:mt-0">
              {placesOf(left)}자리 + {placesOf(right)}자리 = {places}자리
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3 tablet:max-lg:flex tablet:max-lg:items-center tablet:max-lg:justify-between tablet:max-lg:gap-3">
            <p className="text-xs font-bold text-orange-300">3단계 · 소수점 찍기</p>
            <p className="mt-1 text-lg font-black tablet:max-lg:mt-0">왼쪽으로 {places}칸 ←</p>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-1"
          aria-label={`소수점을 찍은 결과 ${answer}`}
        >
          {[...whole].map((digit, index) => (
            <span
              key={`w${index}`}
              className="flex h-12 w-10 items-center justify-center rounded-lg bg-slate-700 text-2xl font-black"
            >
              {digit}
            </span>
          ))}
          <span className="text-3xl font-black text-orange-400">.</span>
          {[...fraction].map((digit, index) => (
            <span
              key={`f${index}`}
              className="flex h-12 w-10 items-center justify-center rounded-lg bg-orange-500 text-2xl font-black"
            >
              {digit}
            </span>
          ))}
        </div>

        <p className="flex items-center justify-center gap-2 text-center text-xl font-black text-orange-300 sm:text-2xl">
          <GameIcon name="dmBoard" className="h-9 w-9" />
          {left} × {right} = {answer}
        </p>
      </div>

      <div className="rounded-xl border border-orange-100 bg-orange-50 p-4 text-sm text-orange-950">
        <p>
          <strong>곱의 소수점 위치:</strong> 10, 100을 곱하면 소수점이 0의 개수만큼(한 칸, 두 칸)
          오른쪽으로 옮겨져요. 0.1, 0.01을 곱하면 소수점 아래 자리 수만큼(한 칸, 두 칸) 왼쪽으로
          옮겨져요.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-bold">
          {[10, 100, 0.1, 0.01].map((m, i) => (
            <span key={m} className="whitespace-nowrap">
              {left} × {m} = {shiftLeft([1, 2, -1, -2][i])}
            </span>
          ))}
        </p>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <h4 className="font-extrabold text-slate-800">모눈종이에서 곱 확인하기</h4>
        <p className="text-sm text-slate-600">
          한 변이 1인 정사각형을 100칸으로 나누면 작은 칸 한 개의 넓이는{' '}
          <span className="whitespace-nowrap">0.1 × 0.1 = 0.01이에요.</span> 가로와 세로가 겹친 칸을
          세면 곱을 알 수 있어요.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {slider('가로', width, setWidth, {
            box: 'border-orange-100 bg-orange-50',
            text: 'text-orange-900',
            accent: 'accent-orange-600',
          })}
          {slider('세로', height, setHeight, {
            box: 'border-sky-100 bg-sky-50',
            text: 'text-sky-900',
            accent: 'accent-sky-600',
          })}
        </div>
        <div className="rounded-2xl bg-slate-900 p-5 text-center text-white tablet:[&>svg]:max-w-80">
          <HundredGrid
            label={`가로 ${width}칸, 세로 ${height}칸이 겹쳐 ${overlap}칸이 색칠된 모눈`}
            fill={(row, col) =>
              row < height && col < width
                ? '#fb923c'
                : col < width
                  ? '#fed7aa'
                  : row < height
                    ? '#bae6fd'
                    : '#ffffff'
            }
          />
          <p className="mt-4 text-sm text-slate-200">
            겹친 칸은{' '}
            <span className="whitespace-nowrap">
              {width} × {height} = {overlap}칸
            </span>
            이라서{' '}
            <span className="whitespace-nowrap">
              <Fraction num={overlap} den={100} /> = {overlapFull}
            </span>
            {copula(overlapFull)}.
          </p>
          <p className="mt-1 text-xl font-black text-orange-300 sm:text-2xl">
            {width / 10} × {height / 10} = {overlapText}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="dmCubes" className="mt-0.5 h-8 w-8 shrink-0" />
        <p>
          <strong>기억해요:</strong> 소수 한 자리 수끼리 곱하면 0.01이 몇 개인지 세는 것과 같아서
          소수 두 자리 수가 돼요. 곱의 소수 끝자리에 0이 남으면{' '}
          <span className="whitespace-nowrap">0.5 × 0.4 = 0.20 = 0.2처럼</span> 0을 생략해서 써요.
        </p>
      </div>
    </section>
  );
};
