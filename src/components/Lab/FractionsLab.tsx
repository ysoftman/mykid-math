import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa, lcm, simplifyFraction } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { Fraction } from '../MathText';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const TABS = [
  { id: 'addition', name: '통분과 덧셈', sign: 'M 10 5.5 V 14.5 M 5.5 10 H 14.5', fill: '#ec4899' },
  { id: 'subtraction', name: '통분과 뺄셈', sign: 'M 5.5 10 H 14.5', fill: '#10b981' },
  { id: 'multiplication', name: '곱셈 (면적 모델)', asset: 'labFractionMul' },
] as const;

// The ideas each tab shows, for the card above the experiment. This unit does not divide yet.
export const CONCEPTS: Record<(typeof TABS)[number]['id'], { points: string[]; example: string }> =
  {
    addition: {
      points: [
        '분모가 다르면 조각의 크기가 달라서 바로 더할 수 없어요.',
        '통분은 두 분수의 분모를 같게 만드는 거예요.',
        '분모가 같아지면 분모는 그대로 두고 분자끼리 더해요.',
      ],
      example: '1/2 + 1/3 = 3/6 + 2/6 = 5/6',
    },
    subtraction: {
      points: [
        '분모가 다르면 조각의 크기가 달라서 바로 뺄 수 없어요.',
        '통분해서 분모를 같게 만든 다음 분자끼리 빼요.',
        '분모가 같으면 분자가 큰 분수가 더 큰 분수예요.',
      ],
      example: '1/2 - 1/3 = 3/6 - 2/6 = 1/6',
    },
    multiplication: {
      points: [
        '분수의 곱셈은 분자는 분자끼리, 분모는 분모끼리 곱해요.',
        '분모끼리 곱한 수는 전체 칸 수, 분자끼리 곱한 수는 겹친 칸 수예요.',
        '1보다 작은 분수를 곱하면 처음 수보다 작아져요.',
      ],
      example: '2/3 × 3/4 = 6/12 = 1/2',
    },
  };

// The bar draws its top, bottom and left lines and every cell its right one, so all cells are the same size
const BAR = 'flex h-9 w-full border-y border-l border-slate-600 tablet:h-11';
const CELL =
  'flex min-w-0 flex-1 items-center justify-center border-r border-slate-600 text-xs font-bold transition-colors duration-300 tablet:text-sm';
const FIRST = 'bg-blue-300 text-blue-950';
const SECOND = 'bg-amber-300 text-amber-950';
const EMPTY = 'bg-white text-slate-600';

export const FractionsLab: React.FC = () => {
  const [mode, setMode] = useState<'addition' | 'subtraction' | 'multiplication'>('addition');

  // Addition and subtraction share these two fractions
  const [den1, setDen1] = useState<number>(2);
  const [num1, setNum1] = useState<number>(1);
  const [den2, setDen2] = useState<number>(3);
  const [num2, setNum2] = useState<number>(1);
  const [isUnified, setIsUnified] = useState<boolean>(false);

  // Multiplication mode state
  const [mDen1, setMDen1] = useState<number>(3);
  const [mNum1, setMNum1] = useState<number>(2);
  const [mDen2, setMDen2] = useState<number>(4);
  const [mNum2, setMNum2] = useState<number>(3);

  // Addition and subtraction calculations
  const isAdd = mode === 'addition';
  const commonDen = lcm(den1, den2);
  const unifiedNum1 = num1 * (commonDen / den1);
  const unifiedNum2 = num2 * (commonDen / den2);
  // With a common denominator the numerators alone compare
  const comparison = unifiedNum1 > unifiedNum2 ? '>' : unifiedNum1 < unifiedNum2 ? '<' : '=';
  // Subtraction always takes the smaller fraction from the bigger one
  const swap = !isAdd && unifiedNum1 < unifiedNum2;
  const [left, right] = swap
    ? [
        { num: num2, den: den2, unified: unifiedNum2 },
        { num: num1, den: den1, unified: unifiedNum1 },
      ]
    : [
        { num: num1, den: den1, unified: unifiedNum1 },
        { num: num2, den: den2, unified: unifiedNum2 },
      ];
  const op = isAdd ? '+' : '-';
  const resultNum = isAdd ? left.unified + right.unified : left.unified - right.unified;
  const simplifiedResult = simplifyFraction(resultNum, commonDen);
  // Below the lg breakpoint a bar of more than 12 cells is too narrow for each 1/n label
  const cellLabel = (cells: number) => (cells > 12 ? 'hidden lg:inline' : undefined);
  // The × would shrink and run together in cells that narrow, so a slash crosses each cell out
  const slash = commonDen > 12;

  // Multiplication calculations
  const productNum = mNum1 * mNum2;
  const productDen = mDen1 * mDen2;
  const simplifiedProduct = simplifyFraction(productNum, productDen);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-blue-100 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <img
              src={GAME_ASSETS.topicFractions}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />{' '}
            분수 시각화 실험실
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            분수 막대를 쪼개고 이어 붙이며 통분, 덧셈과 뺄셈, 크기 비교, 곱셈을 눈으로 확인해요.
          </p>
        </div>

        <div className="flex flex-wrap bg-slate-100 p-1 rounded-2xl gap-1 tablet:gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                mode === tab.id
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {'asset' in tab ? (
                <GameIcon name={tab.asset} />
              ) : (
                <svg viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5 shrink-0">
                  <rect
                    x="1"
                    y="1"
                    width="18"
                    height="18"
                    rx="5"
                    fill={tab.fill}
                    stroke="#1e293b"
                  />
                  <path d={tab.sign} stroke="#1e293b" strokeWidth="5.5" strokeLinecap="round" />
                  <path d={tab.sign} stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              )}
              {tab.name}
            </button>
          ))}
        </div>
      </div>

      <LabConcept points={CONCEPTS[mode].points} example={CONCEPTS[mode].example} />
      <LabGuide />

      {mode !== 'multiplication' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Fraction 1 Controls */}
            <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100">
              <span className="text-xs font-bold text-blue-800">
                첫 번째 분수: <Fraction num={num1} den={den1} />
              </span>
              <div className="mt-2 flex gap-4 items-center">
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분모: {den1}</div>
                  <input
                    type="range"
                    min="2"
                    max="6"
                    value={den1}
                    aria-label="첫 번째 분수의 분모"
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      setDen1(d);
                      if (num1 >= d) setNum1(d - 1);
                      setIsUnified(false);
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분자: {num1}</div>
                  <input
                    // The browser lowers the value by itself when max drops, and React, not knowing, would then
                    // ignore a drag back to the old value. A new max starts a new input, here and below.
                    key={den1}
                    type="range"
                    min="1"
                    max={den1 - 1}
                    value={num1}
                    aria-label="첫 번째 분수의 분자"
                    onChange={(e) => {
                      setNum1(Number(e.target.value));
                      setIsUnified(false);
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Fraction 2 Controls */}
            <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200">
              <span className="text-xs font-bold text-amber-800">
                두 번째 분수: <Fraction num={num2} den={den2} />
              </span>
              <div className="mt-2 flex gap-4 items-center">
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분모: {den2}</div>
                  <input
                    type="range"
                    min="2"
                    max="6"
                    value={den2}
                    aria-label="두 번째 분수의 분모"
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      setDen2(d);
                      if (num2 >= d) setNum2(d - 1);
                      setIsUnified(false);
                    }}
                    className="w-full accent-amber-700 cursor-pointer"
                  />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분자: {num2}</div>
                  <input
                    key={den2}
                    type="range"
                    min="1"
                    max={den2 - 1}
                    value={num2}
                    aria-label="두 번째 분수의 분자"
                    onChange={(e) => {
                      setNum2(Number(e.target.value));
                      setIsUnified(false);
                    }}
                    className="w-full accent-amber-700 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Fraction Bars */}
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                <span>
                  첫 번째 막대:{' '}
                  <Fraction
                    num={isUnified ? unifiedNum1 : num1}
                    den={isUnified ? commonDen : den1}
                  />
                </span>
              </div>
              <div className={BAR}>
                {Array.from({ length: isUnified ? commonDen : den1 }).map((_, idx) => {
                  const isFilled = idx < (isUnified ? unifiedNum1 : num1);
                  return (
                    <div key={idx} className={`${CELL} ${isFilled ? FIRST : EMPTY}`}>
                      <span className={cellLabel(isUnified ? commonDen : den1)}>
                        <Fraction num={1} den={isUnified ? commonDen : den1} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                <span>
                  두 번째 막대:{' '}
                  <Fraction
                    num={isUnified ? unifiedNum2 : num2}
                    den={isUnified ? commonDen : den2}
                  />
                </span>
              </div>
              <div className={BAR}>
                {Array.from({ length: isUnified ? commonDen : den2 }).map((_, idx) => {
                  const isFilled = idx < (isUnified ? unifiedNum2 : num2);
                  return (
                    <div key={idx} className={`${CELL} ${isFilled ? SECOND : EMPTY}`}>
                      <span className={cellLabel(isUnified ? commonDen : den2)}>
                        <Fraction num={1} den={isUnified ? commonDen : den2} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {isUnified && (
              <div>
                <div className="text-xs font-bold text-slate-600 mb-1">
                  {isAdd ? (
                    '두 막대의 색칠한 칸을 이어 붙이기'
                  ) : (
                    <>
                      큰 분수에서 작은 분수만큼{' '}
                      <span className="text-rose-700">{slash ? '빗금' : '× 표시'}</span>
                      {slash ? '으로' : '로'} 덜어 내기
                    </>
                  )}
                </div>
                <div
                  role="img"
                  aria-label={
                    isAdd
                      ? `${left.unified}칸과 ${right.unified}칸을 이으면 ${resultNum}칸`
                      : `${left.unified}칸에서 ${right.unified}칸을 덜어 내면 ${resultNum}칸`
                  }
                  className="space-y-1.5"
                >
                  {/* A sum over 1 runs on into a second bar */}
                  {Array.from({ length: isAdd ? Math.ceil(resultNum / commonDen) : 1 }).map(
                    (_, row) => (
                      <div key={row} className={BAR}>
                        {Array.from({ length: commonDen }).map((_, idx) => {
                          const cell = row * commonDen + idx;
                          const removed = !isAdd && cell >= resultNum && cell < left.unified;
                          const color = removed
                            ? 'bg-rose-100 text-rose-700'
                            : cell >= resultNum
                              ? EMPTY
                              : swap || (isAdd && cell >= left.unified)
                                ? SECOND
                                : FIRST;
                          return (
                            <div key={idx} className={`${CELL} ${color}`}>
                              {removed &&
                                (slash ? (
                                  <svg
                                    viewBox="0 0 10 10"
                                    preserveAspectRatio="none"
                                    className="h-full w-full"
                                  >
                                    <path
                                      d="M 0 10 L 10 0"
                                      stroke="currentColor"
                                      strokeWidth="1.5"
                                      vectorEffect="non-scaling-stroke"
                                    />
                                  </svg>
                                ) : (
                                  '×'
                                ))}
                            </div>
                          );
                        })}
                      </div>
                    ),
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setIsUnified(!isUnified)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow-sm active:scale-95 transition-all"
              >
                {isUnified ? (
                  <>
                    <GameIcon name="uiUndo" className="h-4 w-4" /> 원래 분수로 보기
                  </>
                ) : den1 === den2 ? (
                  <>
                    <GameIcon name="uiSparkle" className="h-4 w-4" /> 분모가 같아요. 바로{' '}
                    {isAdd ? '더하기' : '빼기'}!
                  </>
                ) : (
                  <>
                    <GameIcon name="uiSparkle" className="h-4 w-4" /> 공통분모{' '}
                    {josa(commonDen, '으로')} 통분하기!
                  </>
                )}
              </button>

              <div className="text-sm font-bold text-slate-800 bg-white px-4 py-2 rounded-xl border border-slate-200">
                {isAdd ? '합' : '차'}:{' '}
                <span className="text-blue-700">
                  <Fraction num={left.num} den={left.den} /> {op}{' '}
                  <Fraction num={right.num} den={right.den} /> ={' '}
                </span>
                {isUnified && den1 !== den2 && (
                  <span className="text-slate-600">
                    <Fraction num={left.unified} den={commonDen} /> {op}{' '}
                    <Fraction num={right.unified} den={commonDen} /> ={' '}
                    {resultNum > 0 && simplifiedResult.den !== commonDen && (
                      <>
                        <Fraction num={resultNum} den={commonDen} /> ={' '}
                      </>
                    )}
                  </span>
                )}
                <span className="text-indigo-700 font-extrabold text-base">
                  {simplifiedResult.den === 1 ? (
                    simplifiedResult.num
                  ) : (
                    <Fraction num={simplifiedResult.num} den={simplifiedResult.den} />
                  )}
                </span>
                {simplifiedResult.den > 1 && simplifiedResult.num > simplifiedResult.den && (
                  <span className="ml-1 whitespace-nowrap text-xs text-slate-500">
                    (대분수: {Math.floor(simplifiedResult.num / simplifiedResult.den)}
                    <Fraction
                      num={simplifiedResult.num % simplifiedResult.den}
                      den={simplifiedResult.den}
                    />
                    )
                  </span>
                )}
              </div>
            </div>

            {isUnified && (
              <div className="text-sm text-slate-700 bg-white px-4 py-3 rounded-xl border border-slate-200 space-y-1">
                <div className="font-bold text-slate-800">
                  분모가 같으면 분자가 큰 분수가 더 커요
                </div>
                {/* Each "a op b" stays on one line on a narrow screen */}
                <div>
                  크기 비교:{' '}
                  {den1 !== den2 && (
                    <>
                      <span className="whitespace-nowrap">
                        <Fraction num={unifiedNum1} den={commonDen} /> {comparison}{' '}
                        <Fraction num={unifiedNum2} den={commonDen} />,
                      </span>{' '}
                      그래서{' '}
                    </>
                  )}
                  <span className="whitespace-nowrap">
                    <Fraction num={num1} den={den1} /> {comparison}{' '}
                    <Fraction num={num2} den={den2} />
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Multiplication Mode */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100">
              <span className="text-xs font-bold text-blue-800">
                가로 분수: <Fraction num={mNum1} den={mDen1} />
              </span>
              <div className="mt-2 flex gap-4">
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분모: {mDen1}</div>
                  <input
                    type="range"
                    min="2"
                    max="5"
                    value={mDen1}
                    aria-label="가로 분수의 분모"
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      setMDen1(d);
                      if (mNum1 >= d) setMNum1(d - 1);
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분자: {mNum1}</div>
                  <input
                    key={mDen1}
                    type="range"
                    min="1"
                    max={mDen1 - 1}
                    value={mNum1}
                    aria-label="가로 분수의 분자"
                    onChange={(e) => setMNum1(Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
              <span className="text-xs font-bold text-indigo-800">
                세로 분수: <Fraction num={mNum2} den={mDen2} />
              </span>
              <div className="mt-2 flex gap-4">
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분모: {mDen2}</div>
                  <input
                    type="range"
                    min="2"
                    max="5"
                    value={mDen2}
                    aria-label="세로 분수의 분모"
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      setMDen2(d);
                      if (mNum2 >= d) setMNum2(d - 1);
                    }}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-500 mb-1">분자: {mNum2}</div>
                  <input
                    key={mDen2}
                    type="range"
                    min="1"
                    max={mDen2 - 1}
                    value={mNum2}
                    aria-label="세로 분수의 분자"
                    onChange={(e) => setMNum2(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center p-6 bg-slate-900 rounded-2xl text-white">
            <div className="text-xs text-slate-200 mb-3">
              전체 사각형을 가로로 똑같이 {mDen1}칸, 세로로 똑같이 {mDen2}칸으로 나누면 모두{' '}
              <strong>{productDen}</strong>칸이에요.
            </div>

            {/* Five columns of 56px do not fit a phone, and a whole pixel size keeps the cells equal */}
            <div
              className={`grid max-w-full border-t-2 border-l-2 border-slate-600 tablet:[--cell:64px] ${
                mDen1 > 4 ? '[--cell:44px] sm:[--cell:56px]' : '[--cell:56px]'
              }`}
              style={{
                gridTemplateColumns: `repeat(${mDen1}, minmax(0, var(--cell)))`,
                gridTemplateRows: `repeat(${mDen2}, var(--cell))`,
              }}
            >
              {Array.from({ length: mDen2 }).map((_, r) =>
                Array.from({ length: mDen1 }).map((_, c) => {
                  const isHoriz = c < mNum1;
                  const isVert = r < mNum2;
                  const isOverlap = isHoriz && isVert;

                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`flex items-center justify-center border-r-2 border-b-2 border-slate-600 transition-colors ${
                        isOverlap
                          ? 'bg-amber-300'
                          : isHoriz
                            ? 'bg-sky-300'
                            : isVert
                              ? 'bg-violet-300'
                              : 'bg-white'
                      }`}
                    >
                      {isOverlap && (
                        <GameIcon name="uiStar" className="h-5 w-5 tablet:h-7 tablet:w-7" />
                      )}
                    </div>
                  );
                }),
              )}
            </div>

            <div className="mt-5 text-center space-y-1">
              <div className="text-lg font-black text-amber-300">
                <Fraction num={mNum1} den={mDen1} /> × <Fraction num={mNum2} den={mDen2} /> ={' '}
                <Fraction num={`${mNum1}×${mNum2}`} den={`${mDen1}×${mDen2}`} /> ={' '}
                <Fraction num={productNum} den={productDen} />
              </div>
              <div className="text-xs text-slate-200">
                전체 {productDen}칸 중에서 두 색이 겹친 노란색 칸은 {productNum}칸이에요.
                {simplifiedProduct.den === productDen ? (
                  ' 더 이상 약분되지 않아요.'
                ) : (
                  <>
                    {' '}
                    약분하면{' '}
                    <strong className="text-white text-sm">
                      <Fraction num={simplifiedProduct.num} den={simplifiedProduct.den} />
                    </strong>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
