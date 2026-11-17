import { useState } from 'react';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { GraphDiagram } from '../Quiz/GraphDiagram';
import { LabGuide } from './LabGuide';

const FRUITS = ['사과', '딸기', '포도'];
// One student out of 20 is exactly 5%, so every percent stays a whole number
const TOTAL = 20;

export function GraphsLab() {
  const [counts, setCounts] = useState([8, 6, 4]);
  const [type, setType] = useState<'band' | 'pie'>('band');

  const chosen = counts.reduce((a, b) => a + b, 0);
  // Whoever did not pick one of the three fruits is counted as 기타
  const rows = [...FRUITS, '기타'].map((label, i) => {
    const count = counts[i] ?? TOTAL - chosen;
    return { label, count, percent: (count / TOTAL) * 100 };
  });

  return (
    <section className="space-y-5 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
            <img
              src={GAME_ASSETS.topicGraphs}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />
            띠그래프와 원그래프 실험실
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            좋아하는 과일별 학생 수를 바꾸면 백분율 표와 그래프가 함께 바뀌어요.
          </p>
        </div>
        <div
          role="group"
          aria-label="그래프 선택"
          className="flex gap-1 rounded-2xl bg-slate-100 p-1"
        >
          {(
            [
              ['band', '띠그래프', 'grBand'],
              ['pie', '원그래프', 'grPie'],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                sound.playPop();
                setType(id);
              }}
              aria-pressed={type === id}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
                type === id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <GameIcon name={icon} className="h-6 w-6" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
        <GameIcon name="grSurvey" className="h-10 w-10 shrink-0" />
        <p className="text-sm leading-relaxed text-indigo-950">
          <strong>백분율 = (항목의 수) ÷ (전체 수) × 100.</strong> 띠그래프와 원그래프는 전체에 대한
          각 부분의 비율을 띠 모양과 원 모양에 나타낸 그래프예요.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {FRUITS.map((label, i) => (
          <label
            key={label}
            className="block rounded-xl border border-indigo-100 bg-indigo-50/60 p-3"
          >
            <span className="flex justify-between text-xs font-bold text-indigo-900">
              {label}
              <span>{counts[i]}명</span>
            </span>
            <input
              type="range"
              min="1"
              max={TOTAL - 1 - (chosen - counts[i])}
              value={counts[i]}
              onChange={(e) => {
                sound.playPop();
                setCounts(counts.map((c, j) => (j === i ? Number(e.target.value) : c)));
              }}
              className="mt-1 w-full cursor-pointer accent-indigo-600"
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        전체 학생은 {TOTAL}명이에요. 세 과일을 고르지 않은 나머지 {TOTAL - chosen}명은 기타가 돼요.
      </p>

      <div className="grid items-center gap-4 sm:grid-cols-2">
        <table className="w-full text-center text-sm">
          <thead>
            <tr className="bg-indigo-600 text-white">
              <th className="rounded-tl-lg p-2">과일</th>
              <th className="p-2">학생 수</th>
              <th className="rounded-tr-lg p-2">백분율</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-indigo-100">
                <td className="p-2 font-bold text-slate-700">{row.label}</td>
                <td className="p-2">{row.count}명</td>
                <td className="whitespace-nowrap p-2">
                  <span className="text-xs text-slate-500">
                    {row.count} ÷ {TOTAL} × 100 ={' '}
                  </span>
                  <strong className="text-indigo-700">{row.percent}%</strong>
                </td>
              </tr>
            ))}
            <tr className="bg-indigo-50 font-black text-indigo-950">
              <td className="rounded-bl-lg p-2">합계</td>
              <td className="p-2">{TOTAL}명</td>
              <td className="rounded-br-lg p-2">100%</td>
            </tr>
          </tbody>
        </table>
        <GraphDiagram kind="ratio-graph" type={type} title="좋아하는 과일별 학생 수" items={rows} />
      </div>

      <p className="rounded-xl bg-slate-900 p-4 text-center text-sm font-black text-indigo-200 sm:text-base">
        <span className="whitespace-nowrap">
          {rows.map((row) => `${row.percent}%`).join(' + ')}
        </span>{' '}
        <span className="whitespace-nowrap">= 100%</span>
        <span className="mt-1 block text-xs font-bold text-slate-300">
          학생 수를 어떻게 바꿔도 백분율의 합계는 항상 100%예요.
        </span>
      </p>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name={type === 'band' ? 'grBand' : 'grPie'} className="mt-0.5 h-8 w-8 shrink-0" />
        <p>
          <strong>기억해요:</strong>{' '}
          {type === 'band'
            ? '띠그래프는 띠 전체가 100%예요. 눈금 한 칸이 10%이므로 30%인 항목은 세 칸을 차지하고, 띠의 길이가 20cm라면 그 항목의 길이는 20 × 30/100 = 6cm예요.'
            : '원그래프는 원 전체가 100%예요. 12시 방향에서 시작해 시계 방향으로 그리고, 원의 반은 50%, 반의 반은 25%예요.'}{' '}
          한 항목의 백분율이 가려져 있으면 100%에서 나머지를 빼서 구해요.
        </p>
      </div>
    </section>
  );
}
