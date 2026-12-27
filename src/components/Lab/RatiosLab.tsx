import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { gcd, josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { Fraction, MathText } from '../MathText';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const MAX_SYRUP = 6;
const MAX_WATER = 8;
// One cup of juice is one cell, and a glass holds as many cells as the sliders allow
const CELL = 14;
const GLASS_FLOOR = 8 + (MAX_SYRUP + MAX_WATER) * CELL;

function JuiceGlass({ syrup, water }: { syrup: number; water: number }) {
  const parts = [
    { name: '시럽', cups: syrup, below: 0, fill: '#fb7185' },
    { name: '탄산수', cups: water, below: syrup, fill: '#bae6fd' },
  ];
  return (
    <svg
      viewBox={`0 0 184 ${GLASS_FLOOR + 8}`}
      role="img"
      aria-label={`유리컵에 시럽 ${syrup}컵과 탄산수 ${water}컵을 담은 그림`}
      className="w-46 max-w-full tablet:w-56 tablet:lg:w-64"
    >
      {parts.map(({ name, cups, below, fill }) => {
        const top = GLASS_FLOOR - (below + cups) * CELL;
        return (
          <g key={name}>
            {Array.from({ length: cups }, (_, i) => (
              <rect
                key={i}
                x="10"
                y={top + i * CELL}
                width="92"
                height={CELL}
                fill={fill}
                stroke="#1e293b"
                strokeWidth="1.5"
              />
            ))}
            <path d={`M116 ${top + 2}V${top + cups * CELL - 2}`} stroke={fill} strokeWidth="3" />
            <text
              x="123"
              y={top + (cups * CELL) / 2 + 4.5}
              fill={fill}
              fontSize="12"
              fontWeight="700"
            >
              {name} {cups}컵
            </text>
          </g>
        );
      })}
      <path
        d={`M4 2V${GLASS_FLOOR - 2}Q4 ${GLASS_FLOOR + 4} 10 ${GLASS_FLOOR + 4}H102Q108 ${GLASS_FLOOR + 4} 108 ${GLASS_FLOOR - 2}V2`}
        fill="none"
        stroke="#94a3b8"
        strokeWidth="4"
      />
    </svg>
  );
}

// An expression that stays on one line. The cards are narrow, and it would otherwise break before its last
// number. The longest one, 6 × 16 = 8 × 12 = 96, still fits a card on a small phone.
const Whole: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

export const RatiosLab: React.FC = () => {
  const [syrup, setSyrup] = useState<number>(2);
  const [water, setWater] = useState<number>(3);

  const total = syrup + water;
  const ratioVal = Math.round((syrup / total) * 100);
  // 2 ÷ 7 × 100 = 28.57…, so show ≈ instead of = when the percent is not a whole number
  const approx = (syrup * 100) % total === 0 ? '=' : '≈';
  const g = gcd(syrup, water);
  // A big batch of at least 30 cups that the ratio's total divides, so each share is a whole number
  const batch = Math.ceil(30 / total) * total;
  const unit = batch / total;
  // Non-breaking spaces keep a ratio such as 2 : 3 on one line
  const ratio = (a: number | string, b: number | string) => `${a}\u00a0:\u00a0${b}`;

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-rose-100 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <img
              src={GAME_ASSETS.topicRatios}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />{' '}
            비와 비율 실험실
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            딸기 주스를 만들면서 비, 비율, 백분율(%), 비례식을 알아봐요.
          </p>
        </div>
      </div>

      <LabConcept
        points={[
          '비 2 : 5에서 뒤의 수 5가 기준량, 앞의 수 2가 비교하는 양이에요.',
          '비율은 (비교하는 양) ÷ (기준량)이고, 100을 곱하면 백분율(%)이 돼요.',
          '비율이 같은 두 비는 2 : 5 = 4 : 10처럼 비례식으로 쓸 수 있어요.',
        ]}
        example="주스 5컵 중 시럽이 2컵이면 2 : 5, 비율은 2/5 = 0.4, 백분율은 40%예요."
      />

      <LabGuide />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-100">
          <div className="flex justify-between items-center mb-1">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-800">
              <GameIcon name="iconSyrup" /> 딸기 시럽 (비교하는 양)
            </span>
            <span className="text-xs font-black text-rose-700 bg-white px-2 py-0.5 rounded-full border border-rose-200">
              {syrup}컵
            </span>
          </div>
          <input
            type="range"
            min="1"
            max={MAX_SYRUP}
            value={syrup}
            aria-label="딸기 시럽 컵 수"
            onChange={(e) => setSyrup(Number(e.target.value))}
            className="w-full accent-rose-600 cursor-pointer"
          />
        </div>

        <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-100">
          <div className="flex justify-between items-center mb-1">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-800">
              <GameIcon name="iconWater" /> 탄산수 (물)
            </span>
            <span className="text-xs font-black text-sky-700 bg-white px-2 py-0.5 rounded-full border border-sky-200">
              {water}컵
            </span>
          </div>
          <input
            type="range"
            min="1"
            max={MAX_WATER}
            value={water}
            aria-label="탄산수 컵 수"
            onChange={(e) => setWater(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>
      </div>

      {/* On a tablet the glass and the cards share one grid, so the glass stays right under the sliders */}
      <div className="bg-slate-900 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-around gap-6 text-white tablet:grid tablet:grid-cols-2 tablet:items-stretch tablet:gap-4 tablet:lg:grid-cols-3">
        {/* Juice Glass Visualizer */}
        <div className="flex flex-col items-center tablet:row-span-2 tablet:justify-center">
          <JuiceGlass syrup={syrup} water={water} />
          <div className="text-xs text-slate-200 mt-2 font-medium">총 {total}컵의 주스 완성!</div>
          <span className="mt-1 whitespace-nowrap text-sm font-bold text-white">
            진하기 {approx === '≈' && '약 '}
            {ratioVal}%
          </span>
        </div>

        {/* Ratio Stats */}
        <div className="space-y-4 max-w-sm w-full tablet:contents tablet:space-y-0">
          <div className="bg-slate-800/90 p-4 rounded-xl border border-slate-700 space-y-2">
            <div className="text-xs text-slate-200">딸기 시럽과 탄산수의 비</div>
            <div className="text-2xl font-black text-rose-400">
              {syrup} : {water}
            </div>
            <div className="text-xs text-slate-200">
              {`'${syrup} 대 ${water}' 또는 '${water}에 대한 ${syrup}의 비'라고 읽어요.`}
            </div>
            <div className="text-xs text-slate-200">
              {`앞의 ${josa(syrup, '이')} 전항(비교하는 양), 뒤의 ${josa(water, '이')} 후항(기준량)이에요.`}
            </div>
            {/* The cards do not share one base: here it is the water, further down the whole juice */}
            <div className="text-xs font-bold text-white">
              {`탄산수 ${water}컵을 기준으로 시럽 ${syrup}컵을 비교한 비예요.`}
            </div>
          </div>

          <div className="bg-slate-800/90 p-4 rounded-xl border border-slate-700 space-y-2">
            <div className="text-xs text-slate-200">
              같은 맛 주스를 2배로 만들기 <Whole>(비의 성질 · 비례식)</Whole>
            </div>
            <div className="text-xl font-bold text-white">
              {syrup} : {water} = {syrup * 2} : {water * 2}
            </div>
            <div className="text-xs text-slate-200">전항과 후항에 2를 곱해도 비율은 같아요.</div>
            <div className="text-xs text-slate-200">
              바깥쪽 두 수(외항)의 곱과 안쪽 두 수(내항)의 곱은 같아요:{' '}
              <Whole>{`${syrup} × ${water * 2} = ${water} × ${syrup * 2} = ${syrup * water * 2}`}</Whole>
            </div>
            <div className="text-xs text-slate-200">
              {g > 1
                ? `전항과 후항을 최대공약수 ${josa(g, '으로')} 나누면 가장 간단한 자연수의 비 ${josa(ratio(syrup / g, water / g), '이')} 돼요.`
                : `${josa(ratio(syrup, water), '은')} 1 말고는 공약수가 없어서 이미 가장 간단한 자연수의 비예요.`}
            </div>
          </div>

          <div className="bg-slate-800/90 p-4 rounded-xl border border-slate-700 space-y-2 tablet:col-span-2 tablet:lg:col-span-1">
            <div className="text-xs text-slate-200">
              {`주스 ${batch}컵을 시럽과 탄산수 ${josa(ratio(syrup, water), '으로')} 나누기 (비례배분)`}
            </div>
            <div className="text-xs text-slate-200">
              전체는 <Whole>{`${syrup} + ${water} = ${total}묶음이에요.`}</Whole>{' '}
              <Whole>{`${batch} ÷ ${total} = ${unit},`}</Whole> {`1묶음은 ${unit}컵이에요.`}
            </div>
            <div className="text-sm font-bold text-white">
              <MathText
                text={`시럽: ${batch} × ${syrup}/${total} = ${unit} × ${syrup} = ${unit * syrup}컵`}
              />
            </div>
            <div className="text-sm font-bold text-white">
              <MathText
                text={`탄산수: ${batch} × ${water}/${total} = ${unit} × ${water} = ${unit * water}컵`}
              />
            </div>
          </div>

          <div className="bg-slate-800/90 p-4 rounded-xl border border-slate-700 space-y-2">
            <div className="text-xs text-slate-200">
              전체 주스에 대한 시럽의 비율{' '}
              <Whole>
                ({ratio('시럽', '전체')} = {ratio(syrup, total)})
              </Whole>
            </div>
            <div className="text-xl font-bold text-white flex items-center gap-2">
              <Fraction num={syrup} den={total} />
              <span className="text-xs text-slate-200">
                {approx} {Number((syrup / total).toFixed(2))}
              </span>
            </div>
            <div className="text-xs font-bold text-white">
              {`이번에는 탄산수가 아니라 전체 주스 ${total}컵이 기준량이에요.`}
            </div>
          </div>

          <div className="bg-rose-600 p-4 rounded-xl text-white shadow-md tablet:lg:col-span-3">
            <div className="text-xs font-semibold text-rose-100">백분율 (퍼센트 %)</div>
            <div className="text-3xl font-black mt-1">
              {approx === '≈' && '약 '}
              {ratioVal}%
            </div>
            <div className="text-xs text-rose-100 mt-1">
              (비교하는 양 {syrup} ÷ 기준량 {total}){' '}
              <Whole>
                × 100 {approx} {ratioVal}%
              </Whole>
            </div>
            <div className="text-xs font-bold text-white mt-1">
              {`전체 주스 ${total}컵이 기준량, 시럽 ${syrup}컵이 비교하는 양이에요.`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
