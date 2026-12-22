import { useState } from 'react';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { PrismDiagram } from '../Quiz/PrismDiagram';
import { LabGuide } from './LabGuide';

const PREFIX: Record<number, string> = {
  3: '삼각',
  4: '사각',
  5: '오각',
  6: '육각',
  7: '칠각',
  8: '팔각',
};

const SOLIDS = {
  prism: {
    kind: '각기둥',
    suffix: '기둥',
    bases: 2,
    sideShape: '직사각형',
    labels: { height: '높이' },
    // [part, rule with □ for the sides of the base, the same rule with n in it, count]
    parts: (n: number) => [
      ['면', '□ + 2', `${n} + 2`, n + 2],
      ['모서리', '□ × 3', `${n} × 3`, n * 3],
      ['꼭짓점', '□ × 2', `${n} × 2`, n * 2],
    ],
    names: [
      ['밑면', '서로 평행하고 합동인 두 면'],
      ['옆면', '두 밑면과 만나는 면. 모두 직사각형이에요.'],
      ['높이', '두 밑면 사이의 거리'],
    ],
    why: '밑면이 2개라서 면은 옆면의 수보다 2개 많아요. 모서리는 위, 아래, 옆에 각각 밑면의 변의 수만큼 있고, 꼭짓점은 위와 아래에 각각 그만큼 있어요.',
  },
  pyramid: {
    kind: '각뿔',
    suffix: '뿔',
    bases: 1,
    sideShape: '삼각형',
    labels: { height: '높이' },
    parts: (n: number) => [
      ['면', '□ + 1', `${n} + 1`, n + 1],
      ['모서리', '□ × 2', `${n} × 2`, n * 2],
      ['꼭짓점', '□ + 1', `${n} + 1`, n + 1],
    ],
    names: [
      ['밑면', '밑에 놓인 다각형 모양의 면'],
      ['옆면', '밑면과 만나는 면. 모두 삼각형이에요.'],
      ['각뿔의 꼭짓점', '옆면이 모두 만나는 점'],
      ['높이', '각뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이'],
    ],
    why: '밑면이 1개라서 면은 옆면의 수보다 1개 많아요. 모서리는 밑면과 옆에 각각 밑면의 변의 수만큼 있고, 꼭짓점은 밑면에 그만큼 있고 위에 1개 더 있어요.',
  },
} as const;

type SolidId = keyof typeof SOLIDS;

export function PrismsLab() {
  const [solidId, setSolidId] = useState<SolidId>('prism');
  const [sides, setSides] = useState(6);
  const [side, setSide] = useState(4);
  const [height, setHeight] = useState(9);

  const solid = SOLIDS[solidId];
  const polygon = `${PREFIX[sides]}형`;
  const name = `${PREFIX[sides]}${solid.suffix}`;
  const around = side * sides;

  const slider = (
    label: string,
    value: number,
    unit: string,
    [min, max]: [number, number],
    set: (n: number) => void,
  ) => (
    <label className="block rounded-xl border border-pink-100 bg-pink-50/60 p-3">
      <span className="flex justify-between text-xs font-bold text-pink-900">
        {label}
        <span>
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          sound.playPop();
          set(Number(e.target.value));
        }}
        className="mt-1 w-full cursor-pointer accent-pink-600"
      />
    </label>
  );

  return (
    <section className="space-y-5 rounded-2xl border border-pink-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
            <img
              src={GAME_ASSETS.topicPrisms}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />
            각기둥과 각뿔 연구실
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            밑면의 모양을 바꾸며 면, 모서리, 꼭짓점의 수에 숨은 규칙을 찾아봐요.
          </p>
        </div>
        <div
          role="group"
          aria-label="입체도형 선택"
          className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
        >
          {(Object.keys(SOLIDS) as SolidId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                sound.playPop();
                setSolidId(id);
              }}
              aria-pressed={solidId === id}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                solidId === id
                  ? 'bg-pink-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {SOLIDS[id].kind}
            </button>
          ))}
        </div>
      </div>

      <LabGuide />

      <div className="space-y-3">
        {slider('밑면의 변의 수 (□)', sides, '개', [3, 8], setSides)}
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          <figure className="min-w-0">
            <PrismDiagram kind="prism" solid={solidId} sides={sides} labels={solid.labels} />
            <figcaption className="mt-1 text-center text-sm font-bold text-slate-700">
              밑면이 {polygon}인 {solid.kind} → <span className="text-pink-700">{name}</span>
            </figcaption>
          </figure>
          <ul className="space-y-2">
            {solid.names.map(([part, note]) => (
              <li key={part} className="rounded-lg bg-pink-50 p-2">
                <div className="text-sm font-black text-pink-700">{part}</div>
                <div className="text-xs text-slate-600">{note}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <div className="text-xs text-slate-300">
            {name}: 밑면 {solid.bases}개, {solid.sideShape} 모양의 옆면 {sides}개
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {solid.parts(sides).map(([part, rule, filled, count]) => (
              <div key={part}>
                <div className="text-sm font-bold text-slate-200">{part}</div>
                <div className="text-2xl font-black text-pink-300">{count}개</div>
                <div className="text-xs text-slate-300">{rule}</div>
                <div className="text-xs font-bold text-pink-200">
                  {filled} = {count}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 border-t border-slate-700 pt-3 text-xs leading-relaxed text-slate-300">
            {solid.why}
          </p>
        </div>
      </div>

      {solidId === 'prism' ? (
        <div className="space-y-3 rounded-xl border border-pink-100 bg-pink-50 p-4">
          <h4 className="font-extrabold text-pink-950">{name}을 펼쳐 전개도를 살펴봐요</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {slider('밑면의 한 변', side, 'cm', [2, 9], setSide)}
            {slider('높이', height, 'cm', [2, 15], setHeight)}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(['prism', 'prism-net'] as const).map((shape) => (
              <figure key={shape} className="min-w-0">
                <PrismDiagram
                  kind="prism"
                  solid={shape}
                  sides={sides}
                  size={[side, height]}
                  labels={{
                    base: `${side}cm`,
                    height: `${height}cm`,
                    ...(shape === 'prism-net' ? { width: `${around}cm` } : {}),
                  }}
                />
                <figcaption className="mt-1 text-center text-xs font-bold text-slate-600">
                  밑면이 정{polygon}인 {name}의 {shape === 'prism' ? '겨냥도' : '전개도'}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
            <div className="text-xs text-slate-300">
              옆면 전체의 가로 = 밑면의 둘레 = 한 변 × 변의 수
            </div>
            <div className="mt-1 text-xl font-black text-pink-300 sm:text-2xl">
              {side} × {sides} = {around}cm
            </div>
            <div className="mt-3 grid gap-2 border-t border-slate-700 pt-3 text-sm sm:grid-cols-2">
              <div>
                <div className="text-xs text-slate-300">옆면의 세로 = 각기둥의 높이</div>
                <div className="font-bold text-pink-200">{height}cm</div>
              </div>
              <div>
                <div className="text-xs text-slate-300">
                  모든 모서리의 길이의 합 = 두 밑면의 둘레 + 높이 × 변의 수
                </div>
                <div className="font-bold text-pink-200">
                  {around} × 2 + {height} × {sides} = {around * 2 + height * sides}cm
                </div>
              </div>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-pink-950">
            전개도에서 잘린 모서리는 실선, 접는 모서리는 점선이에요. 접으면 옆면의 위쪽 변들이
            밑면의 변과 하나씩 차례로 맞닿아요.
          </p>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border border-pink-100 bg-pink-50 p-4 text-sm leading-relaxed text-pink-950">
          <h4 className="font-extrabold">각뿔의 높이와 모서리를 구별해요</h4>
          <p>
            주황색 점선이 높이예요. 높이는 밑면과 수직이고, 옆면끼리 만나는 비스듬한 모서리는
            높이보다 항상 길어요.
          </p>
          <p>
            밑면의 모양이 같은 {PREFIX[sides]}기둥은 면이 {sides + 2}개, 모서리가 {sides * 3}개,
            꼭짓점이 {sides * 2}개예요. 위쪽의 각기둥 단추를 누르면 전개도도 볼 수 있어요.
          </p>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 각기둥과 각뿔의 이름은 밑면의 모양에 따라 정해요. 직육면체는
          밑면이 사각형이니까 사각기둥이에요.
        </p>
      </div>
    </section>
  );
}
