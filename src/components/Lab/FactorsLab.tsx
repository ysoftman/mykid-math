import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { copula, gcd, getFactors, josa, lcm } from '../../utils/mathHelpers';
import { commonDivisions } from '../../utils/problemGenerators/factors';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

export const FactorsLab: React.FC = () => {
  const [tab, setTab] = useState<'rect' | 'gcd_lcm'>('rect');
  const [targetNum, setTargetNum] = useState<number>(12);
  const [numA, setNumA] = useState<number>(12);
  const [numB, setNumB] = useState<number>(18);

  const factors = getFactors(targetNum);
  // Find pairs (w, h) where w <= h and w * h = targetNum
  const pairs: [number, number][] = [];
  for (let i = 1; i * i <= targetNum; i++) {
    if (targetNum % i === 0) {
      pairs.push([i, targetNum / i]);
    }
  }

  const [selectedPair, setSelectedPair] = useState<[number, number]>(pairs[0] || [1, targetNum]);

  const handleNumChange = (val: number) => {
    setTargetNum(val);
    const newPairs: [number, number][] = [];
    for (let i = 1; i * i <= val; i++) {
      if (val % i === 0) {
        newPairs.push([i, val / i]);
      }
    }
    setSelectedPair(newPairs[0] || [1, val]);
  };

  const calculatedGCD = gcd(numA, numB);
  const calculatedLCM = lcm(numA, numB);
  const factorsA = getFactors(numA);
  const factorsB = getFactors(numB);
  const commonFactors = factorsA.filter((f) => factorsB.includes(f));
  const { steps, divisors } = commonDivisions(numA, numB);
  const [w, h] = selectedPair;
  const tileGap = `round(down, min(4px, ${20 / h}cqw), 1px)`;

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-100 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <img
              src={GAME_ASSETS.topicFactors}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />{' '}
            약수와 배수 시각화 실험실
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            타일로 직사각형을 만들며 약수를 찾고, 두 수의 공약수와 공배수를 비교해요.
          </p>
        </div>

        <div className="flex flex-wrap bg-slate-100 p-1 rounded-2xl gap-1 tablet:gap-2">
          <button
            onClick={() => setTab('rect')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-bold rounded-xl transition-all ${
              tab === 'rect'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GameIcon name="labTiles" />
            직사각형 타일 약수 탐색
          </button>
          <button
            onClick={() => setTab('gcd_lcm')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-bold rounded-xl transition-all ${
              tab === 'gcd_lcm'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GameIcon name="labGcdLcm" />
            최대공약수 & 최소공배수
          </button>
        </div>
      </div>

      {tab === 'rect' ? (
        <LabConcept
          points={[
            '약수는 어떤 수를 나누어떨어지게 하는 수예요.',
            '배수는 어떤 수를 1배, 2배, 3배… 한 수예요.',
            '6 = 2 × 3이면 2와 3은 6의 약수이고, 6은 2와 3의 배수예요.',
          ]}
          example="6의 약수는 1, 2, 3, 6이고, 6의 배수는 6, 12, 18, …이에요."
        />
      ) : (
        <LabConcept
          points={[
            '공약수는 두 수 모두의 약수인 수이고, 그중 가장 큰 수가 최대공약수예요.',
            '공배수는 두 수 모두의 배수인 수이고, 그중 가장 작은 수가 최소공배수예요.',
            '공배수는 끝없이 많아서 가장 작은 것만 구해요.',
          ]}
          example="4와 6의 공약수는 1, 2이고, 공배수는 12, 24, 36, …이에요."
        />
      )}

      <LabGuide />

      {tab === 'rect' ? (
        <div className="space-y-6">
          <div className="bg-amber-50/60 p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <span className="font-bold text-amber-900">살펴볼 수:</span>
              <input
                type="range"
                min="4"
                max="36"
                value={targetNum}
                aria-label="살펴볼 수"
                onChange={(e) => handleNumChange(Number(e.target.value))}
                className="order-last w-full sm:order-none sm:w-60 tablet:w-72 accent-amber-500 cursor-pointer"
              />
              <span className="text-2xl font-black text-amber-700 bg-white px-3 py-1 rounded-lg border border-amber-200">
                {targetNum}
              </span>
            </div>

            <div className="text-sm text-amber-900">
              <span className="font-semibold">{targetNum}의 약수: </span>
              <span className="font-mono bg-white px-2 py-0.5 rounded-lg border border-amber-200 font-bold text-amber-700">
                {factors.join(', ')}
              </span>
              <span className="ml-1 text-xs text-amber-700">({factors.length}개)</span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-2">
              <GameIcon name="uiSetSquare" className="h-4 w-4" /> 만들 수 있는 직사각형을 골라
              보세요:
            </h4>
            <div className="flex flex-wrap gap-2 tablet:gap-3">
              {pairs.map(([w, h]) => {
                const isSelected = selectedPair[0] === w && selectedPair[1] === h;
                return (
                  <button
                    key={`${w}x${h}`}
                    onClick={() => setSelectedPair([w, h])}
                    className={`px-3 py-2 rounded-xl text-sm font-bold border transition-all ${
                      isSelected
                        ? 'bg-amber-100 border-amber-400 text-amber-900 shadow-sm scale-105'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    가로 {h} × 세로 {w}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="@container bg-slate-900 rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center min-h-[220px] text-white">
            <div className="text-xs text-slate-300 mb-3">
              {targetNum}개의 타일로 만든 직사각형 (가로 {selectedPair[1]}칸 × 세로{' '}
              {selectedPair[0]}칸)
            </div>
            {/* Tiles shrink with the panel so that a long row stays in view. The width is rounded to
                whole pixels per tile (26px is the padding and border), which keeps every gap equal. */}
            <div
              className="grid w-max max-w-full gap-px bg-slate-800/80 p-[12px] rounded-xl border border-slate-700 [--tile:28px] tablet:[--tile:44px]"
              style={{
                gridTemplateColumns: `repeat(${h}, minmax(0, var(--tile)))`,
                gap: tileGap,
                maxWidth: `calc(round(down, 100cqw - 26px + ${tileGap}, ${h}px) - ${tileGap} + 26px)`,
              }}
            >
              {Array.from({ length: targetNum }).map((_, idx) => (
                <div
                  key={idx}
                  className="@container aspect-square bg-amber-400 rounded-[15%] flex items-center justify-center font-bold text-amber-950"
                >
                  {/* A tile too small for a 10px number (12px on a tablet) shows no number */}
                  <span className="hidden text-[10px] leading-none @min-[14px]:inline @min-[22px]:text-xs tablet:hidden tablet:text-[clamp(12px,50cqw,20px)] tablet:@min-[18px]:inline">
                    {idx + 1}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 text-center text-sm text-amber-200 tablet:text-pretty">
              <GameIcon name="uiBulb" className="h-4 w-4" /> {targetNum} = {w} × {h}이니까{' '}
              <strong>{w === h ? josa(w, '은') : `${josa(w, '과')} ${josa(h, '은')}`}</strong>{' '}
              {targetNum}의 약수이고, {josa(targetNum, '은')}{' '}
              {w === h ? w : `${josa(w, '과')} ${h}`}의 배수예요.
              <br />
              만들 수 있는 직사각형({pairs.map(([pw, ph]) => `${pw} × ${ph}`).join(', ')})의 가로와
              세로를 모두 모으면{' '}
              <strong>
                {targetNum}의 약수 {josa(factors.join(', '), '이')}
              </strong>{' '}
              다 나와요!
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 tablet:grid-cols-2 gap-4">
            <div className="bg-amber-50/50 p-4 rounded-xl space-y-2">
              <label className="text-sm font-bold text-amber-900 flex justify-between tablet:flex-col tablet:lg:flex-row">
                <span>첫 번째 수 (A): {numA}</span>
                <span className="text-xs text-amber-800 font-normal">
                  약수: {factorsA.join(', ')}
                </span>
              </label>
              <input
                type="range"
                min="6"
                max="36"
                value={numA}
                aria-label="첫 번째 수 (A)"
                onChange={(e) => setNumA(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="bg-blue-50/50 p-4 rounded-xl space-y-2">
              <label className="text-sm font-bold text-blue-900 flex justify-between tablet:flex-col tablet:lg:flex-row">
                <span>두 번째 수 (B): {numB}</span>
                <span className="text-xs text-blue-800 font-normal">
                  약수: {factorsB.join(', ')}
                </span>
              </label>
              <input
                type="range"
                min="6"
                max="36"
                value={numB}
                aria-label="두 번째 수 (B)"
                onChange={(e) => setNumB(Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 tablet:grid-cols-2 gap-4">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
              <div className="text-xs font-bold text-amber-700 uppercase tracking-wider mb-1">
                공통인 약수 중 가장 큰 수
              </div>
              <div className="text-xl font-bold text-slate-800">최대공약수</div>
              <div className="text-4xl font-black text-amber-700 my-2">{calculatedGCD}</div>
              <div className="text-xs text-slate-600">
                두 수의 공약수{' '}
                <strong className="text-amber-700">{commonFactors.join(', ')}</strong> 중에서 가장
                큰 수는 <strong>{calculatedGCD}</strong>
                {copula(calculatedGCD)}.
                <br />
                공약수는 최대공약수 {calculatedGCD}의 약수와 같아요.
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
              <div className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-1">
                공통인 배수 중 가장 작은 수
              </div>
              <div className="text-xl font-bold text-slate-800">최소공배수</div>
              <div className="text-4xl font-black text-blue-700 my-2">{calculatedLCM}</div>
              <div className="text-xs text-slate-600">
                두 수의 배수를 차례로 쓸 때 처음으로 같아지는 수는 <strong>{calculatedLCM}</strong>
                {copula(calculatedLCM)}.
                <br />
                공배수는 최소공배수 {calculatedLCM}의 배수와 같아요: {calculatedLCM},{' '}
                {calculatedLCM * 2}, {calculatedLCM * 3}, ...
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-sm text-slate-700 space-y-1">
            <div className="font-bold text-slate-800">두 수를 공약수로 계속 나누어 구하기</div>
            {divisors.length > 0 ? (
              <>
                <div>
                  {numA}, {numB} → {steps.join(' → ')}
                </div>
                <div>
                  최대공약수는 나눈 수를 모두 곱한 수: {divisors.join(' × ')}
                  {divisors.length > 1 && ` = ${calculatedGCD}`}
                </div>
                <div>
                  최소공배수는 나눈 수와 마지막에 남은 두 수를 모두 곱한 수:{' '}
                  {[...divisors, numA / calculatedGCD, numB / calculatedGCD].join(' × ')} ={' '}
                  {calculatedLCM}
                </div>
              </>
            ) : (
              <div>
                {josa(numA, '과')} {josa(numB, '은')} 1 말고는 공약수가 없어요. 최대공약수는 1,
                최소공배수는 {numA} × {numB} = {calculatedLCM}
                {copula(calculatedLCM)}.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
