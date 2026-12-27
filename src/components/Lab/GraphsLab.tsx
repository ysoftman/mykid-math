import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { Fraction } from '../MathText';
import { GraphDiagram } from '../Quiz/GraphDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const FRUITS = ['사과', '딸기', '포도'];
// One student out of 20 is exactly 5%, so every percent stays a whole number
const TOTAL = 20;
// Multiplying first keeps it whole in floating point as well: 11 / 20 * 100 is 55.00000000000001
const percentOf = (count: number, total: number) => (count * 100) / total;

// Whoever did not pick one of the three fruits is counted as 기타
export const surveyRows = (counts: number[]) =>
  [...FRUITS, '기타'].map((label, i) => {
    const count = counts[i] ?? TOTAL - counts.reduce((a, b) => a + b, 0);
    return { label, count, percent: percentOf(count, TOTAL) };
  });

// The ideas behind the graph on show; the example uses the numbers the lab starts with
const CONCEPTS = {
  band: {
    points: [
      '띠그래프는 전체에 대한 각 부분의 비율을 띠 모양에 나타낸 그래프예요.',
      '띠 전체가 100%이고, 백분율이 높을수록 띠에서 차지하는 길이가 길어요.',
      '모든 항목의 백분율을 더하면 항상 100%가 돼요.',
    ],
    example: '20명 중 8명이면 8 ÷ 20 × 100 = 40%라서 띠의 40%를 차지해요.',
  },
  pie: {
    points: [
      '원그래프는 전체에 대한 각 부분의 비율을 원 모양에 나타낸 그래프예요.',
      '원 전체가 100%이고, 백분율이 높을수록 원에서 차지하는 부분이 넓어요.',
      '모든 항목의 백분율을 더하면 항상 100%가 돼요.',
    ],
    example: '원의 반은 50%, 반의 반은 25%예요.',
  },
};

// Books lent by the school library. June adds up to 40, so its shares are whole percents.
const KINDS = ['동화책', '과학책', '만화책', '역사책'];
const LENT = [
  { month: '3월', counts: [8, 5, 4, 3] },
  { month: '4월', counts: [10, 7, 5, 3] },
  { month: '5월', counts: [12, 10, 8, 5] },
  { month: '6월', counts: [16, 12, 8, 4] },
].map((row) => ({ ...row, sum: row.counts.reduce((a, b) => a + b, 0) }));
const JUNE = LENT[LENT.length - 1];

const AIMS = {
  compare: {
    label: '6월에 어떤 종류의 책을 많이 빌려 갔는지 비교하기',
    graph: '막대그래프',
    why: '막대의 길이를 보면 종류별 책 수의 많고 적음을 한눈에 비교할 수 있어요.',
    read: '동화책이 16권으로 가장 많고, 역사책이 4권으로 가장 적어요.',
  },
  change: {
    label: '3월부터 6월까지 빌려 간 책 수의 변화 알아보기',
    graph: '꺾은선그래프',
    why: '선이 오르내리는 모양과 기울어진 정도를 보면 시간에 따른 변화를 한눈에 알 수 있어요.',
    read: '빌려 간 책이 달마다 늘었어요. 선이 가장 많이 기울어진 4월과 5월 사이에 가장 많이 늘었어요.',
  },
  ratio: {
    label: '6월에 빌려 간 책 전체에 대한 종류별 비율 알아보기',
    graph: '띠그래프 또는 원그래프',
    why: '전체를 100%로 놓고 나누어 나타내요. 그래서 전체에 대한 각 부분의 비율이 한눈에 보여요.',
    read: '동화책은 16 ÷ 40 × 100 = 40%로 가장 큰 부분을 차지해요. 원그래프로 나타내도 같은 비율을 알 수 있어요.',
  },
};
type Aim = keyof typeof AIMS;

// Side by side, except on a tablet held upright, where half the width would leave the graph as small as on a phone
const TABLE_AND_GRAPH =
  'grid items-center gap-4 sm:grid-cols-2 tablet:grid-cols-1 tablet:lg:grid-cols-2';

const AXIS = { left: 32, right: 292, top: 28, bottom: 132 };

// A bar or broken-line graph of a few book counts, with four steps on the axis
function AxisGraph({
  type,
  title,
  points,
  max,
}: {
  type: 'bar' | 'line';
  title: string;
  points: { label: string; count: number }[];
  max: number;
}) {
  const slot = (AXIS.right - AXIS.left) / points.length;
  const yOf = (count: number) => AXIS.bottom - (count / max) * (AXIS.bottom - AXIS.top);
  const marks = points.map((p, i) => ({ ...p, x: AXIS.left + slot * (i + 0.5), y: yOf(p.count) }));
  const name = type === 'bar' ? '막대그래프' : '꺾은선그래프';
  return (
    <figure className="mx-auto w-full max-w-sm rounded-xl border border-slate-200 bg-white p-2">
      <figcaption className="mb-1 text-center text-xs font-bold text-slate-600">{title}</figcaption>
      <svg
        viewBox="0 0 300 156"
        role="img"
        aria-label={`${title} ${name}: ${points.map((p) => `${p.label} ${p.count}권`).join(', ')}`}
        className="w-full"
      >
        <text x={AXIS.left - 6} y="12" fontSize="12" textAnchor="end" fill="#475569">
          (권)
        </text>
        {[0, 1, 2, 3, 4].map((i) => {
          const y = yOf((max / 4) * i);
          return (
            <g key={i}>
              <line
                x1={AXIS.left}
                y1={y}
                x2={AXIS.right}
                y2={y}
                stroke={i === 0 ? '#475569' : '#e2e8f0'}
              />
              <text x={AXIS.left - 6} y={y + 4} fontSize="12" textAnchor="end" fill="#475569">
                {(max / 4) * i}
              </text>
            </g>
          );
        })}
        {type === 'line' && (
          <polyline
            points={marks.map((m) => `${m.x},${m.y}`).join(' ')}
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {marks.map((m) => (
          <g key={m.label} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">
            {type === 'bar' ? (
              <rect x={m.x - 14} y={m.y} width="28" height={AXIS.bottom - m.y} fill="#818cf8" />
            ) : (
              <circle cx={m.x} cy={m.y} r="4" fill="#4f46e5" />
            )}
            <text x={m.x} y={m.y - 8}>
              {m.count}
            </text>
            <text x={m.x} y={AXIS.bottom + 16} fill="#475569">
              {m.label}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

// One table, three things to find out: pressing one shows the graph that fits it and why
function GraphChooser() {
  const [aim, setAim] = useState<Aim>('compare');
  const { graph, why, read } = AIMS[aim];
  // The numbers the chosen graph is drawn from; a ratio needs the total of June as well
  const used = (month: string, column: 'count' | 'sum') =>
    (
      aim === 'change'
        ? column === 'sum'
        : month === JUNE.month && (column === 'count' || aim === 'ratio')
    )
      ? 'bg-amber-100 font-black text-amber-950'
      : 'text-slate-600';

  return (
    <div className="space-y-4 border-t border-slate-100 pt-5">
      <div>
        <h4 className="flex items-center gap-2 text-lg font-bold text-slate-800">
          <GameIcon name="grSurvey" className="h-8 w-8" />
          알맞은 그래프 고르기
        </h4>
        <p className="mt-1 text-sm text-slate-500">
          같은 자료라도 무엇을 알려고 하는지에 따라 알맞은 그래프가 달라요. 알고 싶은 것을 눌러
          보세요.
        </p>
      </div>

      <div role="group" aria-label="알고 싶은 것 선택" className="grid gap-2 sm:grid-cols-3">
        {(Object.keys(AIMS) as Aim[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setAim(id)}
            aria-pressed={aim === id}
            className={`rounded-xl border p-3 text-left text-sm font-bold transition-colors ${
              aim === id
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                : 'border-indigo-100 bg-indigo-50/60 text-indigo-950 hover:bg-indigo-100'
            }`}
          >
            {AIMS[id].label}
          </button>
        ))}
      </div>

      <div className={TABLE_AND_GRAPH}>
        <div>
          <table className="w-full text-center text-xs sm:text-sm">
            <caption className="mb-1 text-xs font-bold text-slate-600">
              학교 도서관에서 빌려 간 책 수 (권)
            </caption>
            <thead>
              <tr className="bg-indigo-600 text-white">
                <th className="whitespace-nowrap rounded-tl-lg px-1 py-2">달</th>
                {KINDS.map((kind) => (
                  <th key={kind} className="whitespace-nowrap px-1 py-2">
                    {kind}
                  </th>
                ))}
                <th className="whitespace-nowrap rounded-tr-lg px-1 py-2">합계</th>
              </tr>
            </thead>
            <tbody>
              {LENT.map(({ month, counts, sum }) => (
                <tr key={month} className="border-b border-indigo-100">
                  <td className="px-1 py-2 font-bold text-slate-700">{month}</td>
                  {counts.map((count, i) => (
                    <td key={KINDS[i]} className={`px-1 py-2 ${used(month, 'count')}`}>
                      {count}
                    </td>
                  ))}
                  <td className={`px-1 py-2 ${used(month, 'sum')}`}>{sum}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">노란색 칸의 수로 그래프를 그렸어요.</p>
        </div>
        {aim === 'ratio' ? (
          <GraphDiagram
            kind="ratio-graph"
            type="band"
            title="6월에 빌려 간 책의 종류별 비율"
            items={KINDS.map((label, i) => ({
              label,
              percent: percentOf(JUNE.counts[i], JUNE.sum),
            }))}
          />
        ) : aim === 'change' ? (
          <AxisGraph
            type="line"
            title="달마다 빌려 간 책 수"
            points={LENT.map(({ month, sum }) => ({ label: month, count: sum }))}
            max={40}
          />
        ) : (
          <AxisGraph
            type="bar"
            title="6월에 종류별로 빌려 간 책 수"
            points={KINDS.map((label, i) => ({ label, count: JUNE.counts[i] }))}
            max={20}
          />
        )}
      </div>

      <div
        aria-live="polite"
        className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm leading-relaxed text-indigo-950"
      >
        <p className="text-base font-black text-indigo-700">{graph}가 알맞아요</p>
        <p className="mt-1">
          <strong>까닭:</strong> {why}
        </p>
        <p className="mt-1">
          <strong>그래프를 읽으면:</strong> {read}
        </p>
      </div>
    </div>
  );
}

export function GraphsLab() {
  const [counts, setCounts] = useState([8, 6, 4]);
  const [type, setType] = useState<'band' | 'pie'>('band');

  const chosen = counts.reduce((a, b) => a + b, 0);
  const rows = surveyRows(counts);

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
          className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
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
              onClick={() => setType(id)}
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

      <LabConcept {...CONCEPTS[type]} />

      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
        <GameIcon name="grSurvey" className="h-10 w-10 shrink-0" />
        <p className="text-sm leading-relaxed text-indigo-950">
          <strong>백분율 = (항목의 수) ÷ (전체 수) × 100.</strong> 백분율은 전체를 100으로 볼 때 그
          항목이 얼마만큼인지 나타내요.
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
              onChange={(e) =>
                setCounts(counts.map((c, j) => (j === i ? Number(e.target.value) : c)))
              }
              className="mt-1 w-full cursor-pointer accent-indigo-600"
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        전체 학생은 {TOTAL}명이에요. 세 과일을 고르지 않은 나머지 {TOTAL - chosen}명은 기타가 돼요.
      </p>

      <div className={TABLE_AND_GRAPH}>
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
          {type === 'band' ? (
            <>
              띠그래프는 띠 전체가 100%예요. 눈금 한 칸이 10%라서 30%인 항목은 세 칸을 차지해요.
              띠의 길이가 20cm라면 그 항목의 길이는{' '}
              <span className="whitespace-nowrap">
                20 × <Fraction num={30} den={100} /> = 6cm예요.
              </span>
            </>
          ) : (
            '원그래프는 원 전체가 100%예요. 12시 방향에서 시작해 시계 방향으로 그려요. 원의 반은 50%, 반의 반은 25%예요.'
          )}{' '}
          한 항목의 백분율이 가려져 있으면 100%에서 나머지 백분율을 모두 빼서 구해요.
        </p>
      </div>

      <GraphChooser />
    </section>
  );
}
