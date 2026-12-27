import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { AxisGraphDiagram } from '../Quiz/AxisGraphDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const HOURS = ['오전 9시', '오전 10시', '오전 11시', '낮 12시', '오후 1시'];
const FIRST_TEMPERATURES = [12, 14, 19, 21, 20];
const HOTTEST = 25;

const WEEKS = ['1주째', '2주째', '3주째', '4주째', '5주째'];
// Tens, so every point is on a line whichever step is chosen
const HEIGHTS = [110, 120, 140, 150, 160];
const CUT = 100;
// Top of the axis for each step above 물결선, at most 30 squares away and with a number on it
const TOPS = { 10: 200, 5: 175, 2: 160 };
type StepSize = keyof typeof TOPS;
const STEP_SIZES: StepSize[] = [10, 5, 2];
const PLAIN_TOP = 200;

const between = (labels: string[], i: number) => `${josa(labels[i], '과')} ${labels[i + 1]} 사이`;

function Choices<T extends string | number | boolean>({
  name,
  options,
  value,
  onChoose,
}: {
  name: string;
  options: { id: T; label: string; disabled?: boolean }[];
  value: T;
  onChoose: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={name}
      className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
    >
      {options.map(({ id, label, disabled }) => (
        <button
          key={String(id)}
          type="button"
          disabled={disabled}
          onClick={() => onChoose(id)}
          aria-pressed={value === id}
          className={`rounded-xl px-3 py-2 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:text-slate-400 ${
            value === id
              ? 'bg-lime-700 text-white shadow-sm'
              : 'text-slate-600 enabled:hover:bg-white enabled:hover:text-slate-900'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Points that go up and down, with the table and the change of each part following them
function MovePoints() {
  const [values, setValues] = useState(FIRST_TEMPERATURES);
  const [type, setType] = useState<'line' | 'bar'>('line');

  const set = (index: number, value: number) =>
    setValues(values.map((v, i) => (i === index ? value : v)));
  const changes = values.slice(1).map((v, i) => v - values[i]);
  const biggest = Math.max(...changes.map(Math.abs));
  const steepest = changes.flatMap((c, i) => (biggest > 0 && Math.abs(c) === biggest ? [i] : []));
  const flat = changes.flatMap((c, i) => (c === 0 ? [i] : []));
  const [low, high] = [values[0], values[4]].sort((a, b) => a - b);
  const told = (c: number) =>
    c === 0 ? '변화 없음' : `${Math.abs(c)}°C ${c > 0 ? '오름' : '내림'}`;

  const nudge = (i: number, by: 1 | -1) => (
    <button
      type="button"
      disabled={values[i] === (by < 0 ? 0 : HOTTEST)}
      onClick={() => set(i, values[i] + by)}
      aria-label={`${HOURS[i]} 온도 1°C ${by < 0 ? '내리기' : '올리기'}`}
      className="h-9 w-9 rounded-xl border border-lime-300 tablet:h-11 tablet:w-11 bg-lime-50 text-lg font-black text-lime-900 enabled:hover:bg-lime-100 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {by < 0 ? '−' : '+'}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-lg font-bold text-slate-800">
          <GameIcon name="uiPencil" className="h-7 w-7" />
          점을 위아래로 옮겨 봐요
        </h4>
        <Choices
          name="그래프 선택"
          options={[
            { id: 'line', label: '꺾은선그래프' },
            { id: 'bar', label: '막대그래프' },
          ]}
          value={type}
          onChoose={setType}
        />
      </div>
      <p className="text-sm text-slate-600">
        어느 날 교실의 온도예요. 표의 단추를 누르거나 그래프를 눌러 온도를 바꿔 보세요.
      </p>

      {/* The table with its buttons needs more than half of a small tablet held upright */}
      <div className="grid items-center gap-4 sm:grid-cols-2 tablet:max-[800px]:grid-cols-1">
        <AxisGraphDiagram
          kind="axis-graph"
          type={type}
          title="교실의 온도"
          unit="°C"
          to={HOTTEST}
          step={1}
          items={HOURS.map((label, i) => ({ label, value: values[i] }))}
          onPick={set}
        />
        <div>
          <table className="w-full text-center text-sm">
            <thead>
              <tr className="bg-lime-700 text-white">
                <th className="rounded-tl-lg px-1 py-2">시각</th>
                <th className="px-1 py-2">온도</th>
                <th className="rounded-tr-lg px-1 py-2">앞 시각보다</th>
              </tr>
            </thead>
            <tbody>
              {HOURS.map((hour, i) => (
                <tr key={hour} className="border-b border-lime-200">
                  <th scope="row" className="whitespace-nowrap px-1 py-1 text-slate-700">
                    {hour}
                  </th>
                  <td className="px-1 py-1">
                    <span className="inline-flex items-center gap-1">
                      {nudge(i, -1)}
                      <span className="w-11 font-black text-slate-900">{values[i]}°C</span>
                      {nudge(i, 1)}
                    </span>
                  </td>
                  <td
                    className={`whitespace-nowrap px-1 py-1 text-xs sm:text-sm ${
                      steepest.includes(i - 1)
                        ? 'bg-amber-100 font-black text-amber-950'
                        : 'text-slate-600'
                    }`}
                  >
                    {i > 0 && told(changes[i - 1])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => setValues(FIRST_TEMPERATURES)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100"
          >
            <GameIcon name="uiRedo" />
            처음 온도로
          </button>
        </div>
      </div>

      <div
        aria-live="polite"
        className="space-y-1 rounded-xl border border-lime-200 bg-lime-50 p-4 text-sm leading-relaxed text-lime-950"
      >
        {steepest.length === 0 ? (
          <p className="text-base font-black">온도가 모두 같아서 변화가 없어요.</p>
        ) : (
          <p className="text-base font-black">
            {steepest.map((i) => between(HOURS, i)).join(', ')}에 {steepest.length > 1 && '각각 '}
            {biggest}°C 변해서 변화가 가장 커요.
          </p>
        )}
        <p>
          {type === 'bar'
            ? '막대그래프는 시각마다 온도가 얼마인지 비교하기 쉬워요. 온도가 어떻게 변하는지는 꺾은선그래프에서 더 잘 보여요.'
            : steepest.length === 0
              ? '선이 어디에서도 기울어지지 않았어요.'
              : '선이 가장 많이 기울어진 곳이 변화가 가장 큰 때예요.'}
        </p>
        {type === 'line' && steepest.length > 0 && flat.length > 0 && (
          <p>
            {flat.map((i) => between(HOURS, i)).join(', ')}에는 선이 기울어지지 않아 변화가 없어요.
          </p>
        )}
      </div>

      <div className="grid gap-3 rounded-2xl bg-slate-900 p-4 text-center text-white sm:grid-cols-2">
        <div>
          <div className="text-xs text-slate-300">변화가 가장 큰 때에 변한 온도</div>
          <div className="mt-1 text-xl font-black text-lime-300">
            {steepest.length === 0
              ? '0°C'
              : `${Math.max(values[steepest[0]], values[steepest[0] + 1])} - ${Math.min(values[steepest[0]], values[steepest[0] + 1])} = ${biggest}°C`}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-300">오전 9시와 오후 1시의 온도의 차</div>
          <div className="mt-1 text-xl font-black text-lime-300">
            {high} - {low} = {high - low}°C
          </div>
        </div>
      </div>
    </div>
  );
}

// The same heights on an axis from 0 and on one that leaves the empty part out
function CutAxis() {
  const [cut, setCut] = useState(false);
  const [step, setStep] = useState<StepSize>(10);
  const [part, setPart] = useState(1);
  const diff = HEIGHTS[part + 1] - HEIGHTS[part];

  return (
    <div className="space-y-3 border-t border-slate-100 pt-5">
      <h4 className="flex items-center gap-2 text-lg font-bold text-slate-800">
        <GameIcon name="uiSetSquare" className="h-7 w-7" />
        물결선을 켜고 꺼 봐요
      </h4>
      <p className="text-sm text-slate-600">
        화단에 심은 해바라기의 키예요. 물결선으로 필요 없는 부분을 줄이고 세로 눈금 한 칸의 크기를
        바꿔 보세요.
      </p>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
          물결선
          <Choices
            name="물결선"
            options={[
              { id: false, label: '끄기' },
              { id: true, label: '켜기' },
            ]}
            value={cut}
            onChoose={(on) => {
              setCut(on);
              if (!on) setStep(10);
            }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
          눈금 한 칸
          <Choices
            name="세로 눈금 한 칸의 크기"
            options={STEP_SIZES.map((size) => ({
              id: size,
              label: `${size}cm`,
              disabled: !cut && size !== 10,
            }))}
            value={step}
            onChoose={setStep}
          />
        </div>
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-2">
        <AxisGraphDiagram
          kind="axis-graph"
          type="line"
          title="해바라기의 키"
          unit="cm"
          from={cut ? CUT : 0}
          to={cut ? TOPS[step] : PLAIN_TOP}
          step={step}
          items={WEEKS.map((label, i) => ({ label, value: HEIGHTS[i] }))}
        />
        <div className="space-y-3">
          <div role="group" aria-label="비교할 때 선택" className="grid grid-cols-2 gap-2">
            {HEIGHTS.slice(1).map((_, i) => (
              <button
                key={WEEKS[i]}
                type="button"
                onClick={() => setPart(i)}
                aria-pressed={part === i}
                className={`rounded-xl border px-2 py-2 text-xs font-bold transition-colors sm:text-sm tablet:text-balance ${
                  part === i
                    ? 'border-lime-700 bg-lime-700 text-white shadow-sm'
                    : 'border-lime-200 bg-lime-50 text-lime-950 hover:bg-lime-100'
                }`}
              >
                {between(WEEKS, i)}
              </button>
            ))}
          </div>
          <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
            <div className="text-xs text-slate-300">{between(WEEKS, part)}에 자란 키</div>
            <div className="mt-1 text-xl font-black text-lime-300">
              {HEIGHTS[part + 1]} - {HEIGHTS[part]} = {diff}cm
            </div>
            <div className="mt-3 text-xs text-slate-300">그래프에서 두 점의 높이의 차</div>
            <div className="mt-1 text-xl font-black text-lime-300">
              {diff} ÷ {step} = {diff / step}칸
            </div>
          </div>
        </div>
      </div>

      <p
        aria-live="polite"
        className="rounded-xl border border-lime-200 bg-lime-50 p-4 text-sm leading-relaxed text-lime-950"
      >
        {!cut
          ? `0cm와 ${CUT}cm 사이에는 점이 하나도 없는데 그래프의 반을 차지해요. 여기에서 눈금 한 칸을 2cm로 하면 ${PLAIN_TOP / 2}칸이나 필요해서 그리기 어려워요. 물결선을 켜 보세요.`
          : step === 10
            ? `0cm와 ${CUT}cm 사이를 물결선으로 줄였어요. 필요 없는 부분이 줄어 자리가 생겼으니 눈금 한 칸을 더 작게 해 보세요.`
            : `키는 그대로예요. 눈금 한 칸이 ${step}cm로 작아져서 ${diff}cm가 ${diff / 10}칸에서 ${diff / step}칸으로 늘었어요. 선이 더 많이 기울어져 변화가 잘 보여요.`}
      </p>
    </div>
  );
}

export function LineGraphsLab() {
  return (
    <section className="space-y-5 rounded-2xl border border-lime-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicLineGraphs}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          꺾은선그래프 연구실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          점을 옮기며 선의 기울어진 모양과 변한 양을 비교해 보고, 물결선을 쓰는 까닭을 알아봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '꺾은선그래프는 시간에 따라 변하는 모습을 점과 선분으로 나타내요.',
          '선이 많이 기울어질수록 변화가 크고, 기울어지지 않으면 변화가 없어요.',
          '물결선은 값이 없는 부분을 줄여서 변화가 더 잘 보이게 해 줘요.',
        ]}
        example="12°C에서 14°C가 되면 선이 오른쪽 위로 올라가요. 변한 양은 14 - 12 = 2°C예요."
      />

      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-lime-200 bg-lime-50 p-4">
        <GameIcon name="grSurvey" className="h-10 w-10 shrink-0" />
        <p className="text-sm leading-relaxed text-lime-950">
          <strong>꺾은선그래프</strong>의 가로에는 시각이나 날짜를, 세로에는 변하는 양을 나타내요.
          종류별 수를 비교할 때는 막대그래프가, 시간에 따라 변하는 모습을 볼 때는 꺾은선그래프가
          알맞아요.
        </p>
      </div>

      <MovePoints />
      <CutAxis />

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 변한 양은 두 점의 값의 차로 구해요. 조사하지 않은 때의 값은 두
          점을 이은 선을 보고 짐작할 수 있어요.
        </p>
      </div>
    </section>
  );
}
