import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { RoundSolidDiagram } from '../Quiz/RoundSolidDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type View = '원' | '직사각형' | '삼각형';

const SOLIDS = [
  {
    id: 'cylinder',
    name: '원기둥',
    icon: 'rsCylinder',
    labels: { radius: '반지름', height: '높이' },
    parts: [
      ['밑면 2개', '서로 평행하고 합동인(모양과 크기가 같은) 두 원'],
      ['옆면 1개', '두 밑면과 만나는 굽은 면'],
      ['높이', '두 밑면 사이의 거리'],
    ],
    views: ['원', '직사각형', '직사각형'],
    turn: '직사각형 모양의 종이를 한 변을 기준으로 한 바퀴 돌리면 원기둥이 돼요.',
  },
  {
    id: 'cone',
    name: '원뿔',
    icon: 'rsCone',
    labels: { radius: '반지름', height: '높이', slant: '모선' },
    parts: [
      ['밑면 1개', '평평한 원 모양의 면'],
      ['옆면 1개', '옆을 둘러싼 굽은 면'],
      ['원뿔의 꼭짓점', '뾰족한 부분의 점'],
      ['모선', '꼭짓점과 밑면의 둘레의 한 점을 이은 선분'],
      ['높이', '꼭짓점에서 밑면에 수직으로 내린 선분의 길이'],
    ],
    views: ['원', '삼각형', '삼각형'],
    turn: '직각삼각형 모양의 종이를 직각을 낀 한 변을 기준으로 한 바퀴 돌리면 원뿔이 돼요.',
  },
  {
    id: 'sphere',
    name: '구',
    icon: 'rsSphere',
    labels: { radius: '반지름' },
    parts: [
      ['구의 중심', '구에서 가장 안쪽에 있는 점'],
      ['구의 반지름', '구의 중심에서 구의 겉면의 한 점을 이은 선분'],
      ['구의 지름', '반지름의 2배'],
    ],
    views: ['원', '원', '원'],
    turn: '반원 모양의 종이를 지름을 기준으로 한 바퀴 돌리면 구가 돼요.',
  },
] as const;

const PIS = [3, 3.1, 3.14];
const MAX_RADIUS = 5;
const MAX_HEIGHT = 10;
const round = (n: number) => Math.round(n * 100) / 100;

function ViewShape({ view }: { view: View }) {
  const style = {
    fill: '#ede9fe',
    stroke: '#7c3aed',
    strokeWidth: 3,
    strokeLinejoin: 'round',
  } as const;
  return (
    <svg
      viewBox="0 0 60 60"
      role="img"
      aria-label={view}
      className="mx-auto h-14 w-14 tablet:h-20 tablet:w-20"
    >
      {view === '원' && <circle cx="30" cy="30" r="22" {...style} />}
      {view === '직사각형' && <rect x="12" y="6" width="36" height="48" {...style} />}
      {view === '삼각형' && <polygon points="30,6 52,54 8,54" {...style} />}
    </svg>
  );
}

export function RoundSolidsLab() {
  const [radius, setRadius] = useState(2);
  const [height, setHeight] = useState(5);
  const [pi, setPi] = useState(3);
  const [solidId, setSolidId] = useState<(typeof SOLIDS)[number]['id']>('cylinder');

  const diameter = radius * 2;
  const around = round(diameter * pi);
  const sideArea = round(around * height);
  const baseArea = round(radius * radius * pi);
  const chosen = SOLIDS.find((s) => s.id === solidId) ?? SOLIDS[0];

  const slider = (label: string, value: number, max: number, set: (n: number) => void) => (
    <label className="block rounded-xl border border-fuchsia-100 bg-fuchsia-50/60 p-3">
      <span className="flex justify-between text-xs font-bold text-fuchsia-900">
        {label}
        <span>{value}cm</span>
      </span>
      <input
        type="range"
        min="1"
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-1 w-full cursor-pointer accent-fuchsia-600"
      />
    </label>
  );

  return (
    <section className="space-y-5 rounded-2xl border border-fuchsia-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicRoundSolids}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          원기둥, 원뿔, 구 연구실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          원기둥과 원기둥을 펼친 전개도를 나란히 살펴보고, 원기둥·원뿔·구의 구성 요소와 본 모양을
          비교해 봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '원기둥은 밑면이 2개, 원뿔은 밑면이 1개이고, 구는 밑면이 없어요.',
          '원기둥을 펼치면 옆면은 직사각형이 돼요.',
          '옆면의 가로는 밑면의 둘레, 세로는 원기둥의 높이와 같아요.',
        ]}
        example="밑면의 지름이 6cm, 원주율이 3이면 옆면의 가로는 6 × 3 = 18cm예요."
      />

      <LabGuide />

      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <GameIcon name="rsCylinder" className="h-7 w-7" />
          원기둥의 반지름과 높이를 바꿔 보세요
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {slider('밑면의 반지름', radius, MAX_RADIUS, setRadius)}
          {slider('높이', height, MAX_HEIGHT, setHeight)}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
          원주율
          <div
            role="group"
            aria-label="원주율 선택"
            className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
          >
            {PIS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setPi(value)}
                aria-pressed={pi === value}
                className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors tablet:min-w-11 ${
                  pi === value
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <figure className="min-w-0">
            <RoundSolidDiagram
              kind="round-solid"
              solid="cylinder"
              size={[radius, height]}
              fit={[MAX_RADIUS, MAX_HEIGHT]}
              labels={{ radius: `${radius}cm`, height: `${height}cm` }}
            />
            <figcaption className="mt-1 text-center text-xs font-bold text-slate-600">
              원기둥의 겨냥도
            </figcaption>
          </figure>
          <figure className="min-w-0">
            <RoundSolidDiagram
              kind="round-solid"
              solid="cylinder-net"
              size={[radius, height]}
              fit={[MAX_RADIUS, MAX_HEIGHT]}
              labels={{ radius: `${radius}cm`, height: `${height}cm`, width: `${around}cm` }}
            />
            <figcaption className="mt-1 text-center text-xs font-bold text-slate-600">
              원기둥의 전개도
            </figcaption>
          </figure>
        </div>
        <p className="text-center text-xs text-slate-600">
          두 그림은 줄인 정도가 달라서 같은 길이도 겨냥도에서 더 길게 보여요.
        </p>

        <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
          <div className="text-xs text-slate-300">
            옆면의 가로 = 밑면의 둘레 = 밑면의 지름 × 원주율
          </div>
          <div className="mt-1 text-xl font-black text-fuchsia-300 sm:text-2xl">
            {diameter} × {pi} = {around}cm
          </div>
          <div className="mt-3 text-xs text-slate-300">옆면의 세로 = 원기둥의 높이</div>
          <div className="mt-1 text-xl font-black text-fuchsia-300 sm:text-2xl">{height}cm</div>
          <div className="mt-3 grid gap-2 border-t border-slate-700 pt-3 text-sm sm:grid-cols-3 tablet:grid-cols-[auto_auto_auto] tablet:items-end">
            <div>
              <div className="text-xs text-slate-300">옆면의 넓이 = 가로 × 세로</div>
              <div className="font-bold text-fuchsia-200">
                {around} × {height} = {sideArea}cm²
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-300">
                겉넓이 = 한 밑면의 넓이 × 2 + 옆면의 넓이
              </div>
              <div className="font-bold text-fuchsia-200">
                {baseArea} × 2 + {sideArea} = {round(baseArea * 2 + sideArea)}cm²
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-300">부피 = 밑면의 넓이 × 높이</div>
              <div className="font-bold text-fuchsia-200">
                {baseArea} × {height} = {round(baseArea * height)}cm³
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-fuchsia-100 bg-fuchsia-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-extrabold text-fuchsia-950">세 입체도형을 비교해 봐요</h4>
          <div
            role="group"
            aria-label="도형 선택"
            className="flex gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
          >
            {SOLIDS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSolidId(s.id)}
                aria-pressed={solidId === s.id}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-bold transition-colors ${
                  solidId === s.id
                    ? 'bg-fuchsia-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-fuchsia-100 hover:text-slate-900'
                }`}
              >
                <GameIcon name={s.icon} className="h-6 w-6" />
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          <RoundSolidDiagram kind="round-solid" solid={chosen.id} labels={chosen.labels} />
          <ul className="space-y-2">
            {chosen.parts.map(([part, note]) => (
              <li key={part} className="rounded-lg bg-white p-2 shadow-sm">
                <div className="text-sm font-black text-fuchsia-700">{part}</div>
                <div className="text-xs text-slate-600">{note}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['위', '앞', '옆'] as const).map((side, i) => (
            <div key={side} className="rounded-lg bg-white p-2 text-center shadow-sm">
              <ViewShape view={chosen.views[i]} />
              <div className="mt-1 text-xs font-bold text-slate-700">{side}에서 본 모양</div>
              <div className="text-xs text-slate-500">{chosen.views[i]}</div>
            </div>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-fuchsia-950">{chosen.turn}</p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 옆면은 밑면의 둘레를 한 바퀴 감싸고 있어서 옆면의 가로가 밑면의
          둘레와 같아요. 원뿔의 모선은 비스듬해서 높이보다 항상 길어요.
        </p>
      </div>
    </section>
  );
}
