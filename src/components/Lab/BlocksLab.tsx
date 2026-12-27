import { useState } from 'react';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { blockTotal, layerCount } from '../../utils/problemGenerators/blocks';
import { GameIcon } from '../GameIcon';
import { BlockDiagram } from '../Quiz/BlockDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const MAX_HEIGHT = 3;
const FLOORS = [1, 2, 3];
const START = [
  [3, 2, 1],
  [2, 1, 0],
  [1, 0, 0],
];

export function BlocksLab() {
  const [heights, setHeights] = useState(START);
  const [step, setStep] = useState(1);
  const total = blockTotal(heights);

  const change = (row: number, col: number) =>
    setHeights((prev) =>
      prev.map((line, r) =>
        line.map((v, c) =>
          r === row && c === col ? Math.min(MAX_HEIGHT, Math.max(0, v + step)) : v,
        ),
      ),
    );

  return (
    <section className="space-y-5 rounded-2xl border border-amber-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicBlocks}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          쌓기나무 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          바닥 판의 칸을 눌러 쌓기나무를 쌓으면 위, 앞, 오른쪽 옆에서 본 모양과 층별 모양이 함께
          바뀌어요.
        </p>
      </div>

      <LabConcept
        points={[
          '위에서 본 모양의 칸마다 쌓인 수를 쓰고 모두 더하면 전체 개수예요.',
          '앞에서 보면 세로줄마다, 오른쪽 옆에서 보면 가로줄마다 가장 높은 층만큼 보여요.',
          '층별로 나타낸 모양에서는 색칠된 칸 하나가 쌓기나무 1개예요.',
        ]}
        example="칸에 쓴 수가 3, 2, 1이면 쌓기나무는 3 + 2 + 1 = 6개예요."
      />

      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 p-4">
        <GameIcon name="blViews" className="h-12 w-12 shrink-0" />
        <p className="text-sm leading-relaxed text-amber-950">
          쌓은 모양은 보는 방향에 따라 다르게 보여요. <strong>한 칸만 더 높게 쌓아 보고</strong>{' '}
          앞과 오른쪽 옆에서 본 모양 중 어느 쪽이 바뀌는지 살펴보세요.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
        <div className="mx-auto space-y-3 rounded-2xl bg-slate-900 p-4 text-center text-white">
          <div
            role="group"
            aria-label="누를 때 할 일"
            className="flex justify-center gap-1 rounded-xl bg-white/10 p-1 tablet:gap-2"
          >
            {(
              [
                [1, '쌓기'],
                [-1, '빼기'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={step === value}
                onClick={() => setStep(value)}
                className={`rounded-lg px-4 py-1.5 text-sm font-bold transition-colors ${
                  step === value
                    ? 'bg-amber-400 text-slate-900'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs font-bold text-slate-300">뒤</p>
          <div className="mx-auto grid w-fit grid-cols-3 gap-1.5 tablet:gap-2">
            {heights.flatMap((line, r) =>
              line.map((v, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  aria-label={`뒤에서 ${r + 1}째 줄, 왼쪽에서 ${c + 1}째 칸: ${v}개`}
                  onClick={() => change(r, c)}
                  className={`h-14 w-14 rounded-xl text-xl font-black transition-colors ${
                    v > 0
                      ? 'bg-amber-300 text-slate-900 hover:bg-amber-200'
                      : 'bg-white/10 text-slate-400 hover:bg-white/20'
                  }`}
                >
                  {v}
                </button>
              )),
            )}
          </div>
          <p className="text-xs font-bold text-slate-300">앞</p>
          <button
            type="button"
            onClick={() => {
              sound.playSwish();
              setHeights(START.map((line) => line.map(() => 0)));
            }}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/20"
          >
            모두 치우기
          </button>
        </div>

        {/* The drawings are larger on a tablet. Held sideways it fits four in a row once the card may fill the
            column, or two by two when that is too narrow; held upright the floors go below the board, as wide as
            both columns */}
        <div className="min-w-0 space-y-3 tablet:max-lg:contents tablet:[&_[role=img]]:max-w-none tablet:lg:max-[1100px]:[&>:first-child]:px-20">
          <BlockDiagram
            kind="block-stack"
            heights={heights}
            views={['iso', 'top', 'front', 'side']}
            numbers
          />
          <div className="tablet:max-lg:col-span-2">
            <BlockDiagram kind="block-stack" heights={heights} views={['layers']} />
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 p-4">
        <GameIcon name="blFloor" className="h-12 w-12 shrink-0" />
        <div className="min-w-0 text-sm text-amber-950">
          <p className="text-lg font-black">쌓기나무는 모두 {total}개</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-bold">
            {FLOORS.map((floor) => (
              <span key={floor} className="whitespace-nowrap">
                {floor}층 {layerCount(heights, floor)}개
              </span>
            ))}
          </p>
          <p className="mt-1 leading-relaxed">
            위에서 본 모양에 쓴 수를 모두 더해도, 층별 개수를 모두 더해도 전체 개수가 돼요.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="blStack" className="mt-0.5 h-8 w-8 shrink-0" />
        <p>
          <strong>기억해요:</strong> 쌓은 모양만 보면 높은 쌓기나무 뒤에 숨은 쌓기나무가 있을 수
          있어요. 뒤쪽 칸을 낮게, 앞쪽 칸을 높게 쌓아 보세요. 위에서 본 모양에 수를 써 두면 숨은
          쌓기나무까지 빠짐없이 셀 수 있어요.
        </p>
      </div>
    </section>
  );
}
