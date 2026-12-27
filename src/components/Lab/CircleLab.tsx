import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const PIS = [3, 3.1, 3.14];
const SLICES = [8, 16, 32];
const DIAMETERS = [2, 3, 4, 5, 6];
const round = (n: number) => Math.round(n * 100) / 100;

// Rolling picture: pixels per cm, where the wheel first touches the ground, and the ground line
const ROLL_SCALE = 11.5;
const ROLL_START = 40;
const GROUND = 84;
// Cut-and-join pictures: pixels per cm
const CUT_SCALE = 10;

// White line between two slices, at the rim of the circle
const CUT_LINE = 0.8;

// Slices of a circle laid out tip-up / tip-down in turn: chord c apart, arcs bulging out
function unfoldCircle(r: number, slices: number) {
  const c = 2 * r * Math.sin(Math.PI / slices);
  const sag = r * (1 - Math.cos(Math.PI / slices));
  const paths: string[] = [];
  for (let i = 0; i < slices / 2; i++) {
    const x = i * c;
    paths.push(`M ${x + c / 2} ${sag} L ${x} ${r} Q ${x + c / 2} ${r + 2 * sag} ${x + c} ${r} Z`);
    paths.push(`M ${x + c} ${r} L ${x + c / 2} ${sag} Q ${x + c} ${-sag} ${x + 1.5 * c} ${sag} Z`);
  }
  // Thin slices get a thinner line, or the lines would hide their color
  return {
    paths,
    width: (slices / 2 + 0.5) * c,
    height: r + sag,
    line: Math.min(CUT_LINE, c * 0.1),
  };
}

function RollingCircle({ diameter, turn }: { diameter: number; turn: number }) {
  const d = diameter * ROLL_SCALE;
  const r = d / 2;
  const rolled = Math.PI * d * turn;
  const cx = ROLL_START + rolled;
  const cy = GROUND - r;
  // The marked point starts on the ground and goes around once per turn
  const angle = 2 * Math.PI * turn;
  const mark = { x: cx - r * Math.sin(angle), y: cy + r * Math.cos(angle) };
  const end = ROLL_START + Math.PI * d;
  return (
    <svg
      viewBox="0 0 300 130"
      role="img"
      aria-label={`지름이 ${diameter}cm인 원을 ${turn === 1 ? '한 바퀴' : `한 바퀴의 ${Math.round(turn * 100)}%만큼`} 굴린 그림`}
      className="w-full"
    >
      <line x1="4" y1={GROUND} x2="296" y2={GROUND} stroke="#64748b" strokeWidth="1.5" />
      <circle
        cx={ROLL_START}
        cy={cy}
        r={r}
        fill="none"
        stroke="#94a3b8"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <line
        x1={ROLL_START}
        y1={GROUND}
        x2={cx}
        y2={GROUND}
        stroke="#fbbf24"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r={r} fill="#3b82f6" fillOpacity="0.85" stroke="#bfdbfe" />
      <line
        x1={2 * cx - mark.x}
        y1={2 * cy - mark.y}
        x2={mark.x}
        y2={mark.y}
        stroke="#f8fafc"
        strokeWidth="1.5"
      />
      <circle cx={mark.x} cy={mark.y} r="4" fill="#f43f5e" stroke="white" strokeWidth="1.5" />
      {/* The circumference measured in diameters: three whole ones and a little more. A cell too
          narrow for the word is only counted; the line below says what is counted */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect
            x={ROLL_START + i * d}
            y={GROUND + 9}
            width={d}
            height="18"
            fill={i % 2 ? '#1d4ed8' : '#2563eb'}
            stroke="#bfdbfe"
          />
          <text
            x={ROLL_START + (i + 0.5) * d}
            y={GROUND + 22}
            fill="white"
            fontSize="13"
            fontWeight="700"
            textAnchor="middle"
          >
            {d < 28 ? i + 1 : '지름'}
          </text>
        </g>
      ))}
      <rect
        x={ROLL_START + 3 * d}
        y={GROUND + 9}
        width={end - ROLL_START - 3 * d}
        height="18"
        fill="#f43f5e"
      />
      <text
        x={end + 5}
        y={GROUND + 40}
        fill="#fda4af"
        fontSize="12"
        fontWeight="700"
        textAnchor="end"
      >
        지름 3개와 조금 더
      </text>
    </svg>
  );
}

function Choices<T extends number>({
  label,
  values,
  value,
  unit = '',
  onChange,
}: {
  label: string;
  values: readonly T[];
  value: T;
  unit?: string;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
      {label}
      <div
        role="group"
        aria-label={label}
        className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
      >
        {values.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors tablet:min-w-11 ${
              value === v
                ? 'bg-blue-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            {v}
            {unit}
          </button>
        ))}
      </div>
    </div>
  );
}

function Slider({
  label,
  text,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  text: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block rounded-xl border border-blue-100 bg-blue-50/60 p-3">
      <span className="flex justify-between text-xs font-bold text-blue-900">
        {label}
        <span>{text}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full cursor-pointer accent-blue-700"
      />
    </label>
  );
}

export const CircleLab: React.FC = () => {
  const [diameter, setDiameter] = useState(4);
  const [percent, setPercent] = useState(50);
  const [radius, setRadius] = useState(4);
  const [slices, setSlices] = useState(8);
  const [pi, setPi] = useState(3.14);

  const half = round(radius * pi);
  const area = round(radius * radius * pi);
  const r = radius * CUT_SCALE;
  const unfold = unfoldCircle(r, slices);

  return (
    <section className="space-y-5 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicCircle}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          원주와 원의 넓이 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          원을 굴려 원주율을 찾고, 원을 잘라 이어 붙여 넓이 구하는 방법을 알아봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '원의 둘레를 원주라고 해요.',
          '원주율은 원주가 지름의 몇 배인지 알려 주는 수로, 약 3.14예요.',
          '원을 잘게 잘라 이어 붙이면 직사각형에 가까워져요. 이 직사각형의 넓이가 원의 넓이예요.',
        ]}
        example="지름이 10cm인 원의 원주는 10 × 3.14 = 31.4cm예요."
      />

      <LabGuide />

      <div className="space-y-3">
        <h4 className="font-extrabold text-blue-950">1. 원을 한 바퀴 굴려 봐요</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Slider
            label="원의 지름"
            text={`${diameter}cm`}
            value={diameter}
            min={DIAMETERS[0]}
            max={DIAMETERS[DIAMETERS.length - 1]}
            onChange={setDiameter}
          />
          <Slider
            label="굴리기"
            text={percent === 100 ? '한 바퀴' : `한 바퀴의 ${percent}%`}
            value={percent}
            min={0}
            max={100}
            step={5}
            onChange={setPercent}
          />
        </div>

        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
          <RollingCircle diameter={diameter} turn={percent / 100} />
          <div className="mt-1 text-xs text-slate-300">
            {percent === 100
              ? '한 바퀴 굴러간 거리는 원주와 같아요.'
              : '노란 선이 지금까지 굴러간 거리예요. 한 바퀴가 될 때까지 굴려 보세요.'}
          </div>
          <div className="mt-1 text-xl font-black text-amber-300 sm:text-2xl">
            약 {round((diameter * 3.14 * percent) / 100)}cm
          </div>
          {percent === 100 && (
            <div className="text-sm font-bold text-amber-200">
              원주 ÷ 지름 = {round(diameter * 3.14)} ÷ {diameter} = 3.14
            </div>
          )}
        </div>

        <table className="w-full table-fixed overflow-hidden rounded-xl border border-blue-100 text-center text-sm">
          <caption className="pb-2 text-left text-sm font-bold text-slate-700">
            원의 크기가 달라도 원주 ÷ 지름은 늘 같아요
          </caption>
          <thead className="bg-blue-50 text-blue-900">
            <tr>
              <th className="p-2">지름</th>
              <th className="p-2">원주</th>
              <th className="p-2">원주 ÷ 지름</th>
            </tr>
          </thead>
          <tbody>
            {DIAMETERS.map((d) => (
              <tr
                key={d}
                className={
                  d === diameter ? 'bg-amber-100 font-black text-amber-950' : 'text-slate-700'
                }
              >
                <td className="p-1.5">{d}cm</td>
                <td className="p-1.5">{round(d * 3.14)}cm</td>
                <td className="p-1.5">3.14</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm leading-relaxed text-slate-700">
          원주를 지름으로 나눈 값을 <strong>원주율</strong>이라고 해요. 원주율은 3.1415926…처럼
          끝없이 이어져서 필요에 따라 3, 3.1, 3.14로 어림해서 써요.
        </p>
      </div>

      <div className="space-y-3">
        <h4 className="font-extrabold text-blue-950">2. 원을 잘라 이어 붙여 봐요</h4>
        <Slider
          label="원의 반지름"
          text={`${radius}cm`}
          value={radius}
          min={2}
          max={6}
          onChange={setRadius}
        />
        <Choices
          label="자르는 조각 수"
          values={SLICES}
          value={slices}
          unit="등분"
          onChange={setSlices}
        />

        {/* The pictures are as wide as their viewBoxes, 132 to 250, so 1cm is equally long in both */}
        <div className="grid grid-cols-1 items-center gap-4 rounded-2xl bg-slate-900 p-4 text-center text-white sm:grid-cols-[132fr_250fr]">
          <figure className="min-w-0">
            <svg
              viewBox="-66 -66 132 132"
              role="img"
              aria-label={`반지름이 ${radius}cm인 원을 ${slices}등분한 그림`}
              className="mx-auto w-[52.8%] sm:w-full"
            >
              {/* The white behind the slices shows through as lines that narrow toward the center,
                  so many thin slices keep their color there */}
              <circle r={r + CUT_LINE / 2} fill="#f8fafc" />
              {Array.from({ length: slices }, (_, i) => {
                const at = (k: number, side: number) => {
                  const a = (2 * Math.PI * k) / slices + (side * CUT_LINE) / 2 / r;
                  return `${r * Math.cos(a)} ${r * Math.sin(a)}`;
                };
                return (
                  <path
                    key={i}
                    d={`M 0 0 L ${at(i, 1)} A ${r} ${r} 0 0 1 ${at(i + 1, -1)} Z`}
                    fill={i < slices / 2 ? '#3b82f6' : '#ec4899'}
                  />
                );
              })}
              <line x1="0" y1="0" x2={r} y2="0" stroke="#fde047" strokeWidth="2.5" />
            </svg>
            <figcaption className="mt-1 text-xs text-slate-300">
              {slices}등분한 원{' '}
              <span className="whitespace-nowrap">(노란 선은 반지름 {radius}cm)</span>
            </figcaption>
          </figure>
          <figure className="min-w-0">
            <svg
              viewBox="0 0 250 112"
              role="img"
              aria-label={`${slices}조각을 엇갈려 이어 붙인 모양`}
              className="w-full"
            >
              <g transform={`translate(${(250 - unfold.width) / 2 + 14} 8)`}>
                {unfold.paths.map((d, i) => (
                  <path
                    key={d}
                    d={d}
                    fill={i % 2 === 0 ? '#3b82f6' : '#ec4899'}
                    stroke="#f8fafc"
                    strokeWidth={unfold.line}
                    strokeLinejoin="round"
                  />
                ))}
                <line x1="-6" y1="0" x2="-6" y2={r} stroke="#fde047" strokeWidth="2.5" />
                <text
                  x="-10"
                  y={r / 2 + 4}
                  fill="#fde047"
                  fontSize="11"
                  fontWeight="700"
                  textAnchor="end"
                >
                  {radius}cm
                </text>
                <line
                  x1="0"
                  y1={unfold.height + 9}
                  x2={Math.PI * r}
                  y2={unfold.height + 9}
                  stroke="#fbbf24"
                  strokeWidth="2.5"
                />
                <text
                  x={(Math.PI * r) / 2}
                  y={unfold.height + 24}
                  fill="#fbbf24"
                  fontSize="11"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  원주의 반 {half}cm
                </text>
              </g>
            </svg>
            <figcaption className="mt-1 text-xs text-slate-300 tablet:text-balance">
              {slices === 32
                ? '거의 직사각형이 되었어요. 더 잘게 자르면 직사각형에 더 가까워져요.'
                : '더 잘게 자르면 직사각형에 가까워져요. 조각 수를 늘려 보세요.'}
            </figcaption>
          </figure>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-extrabold text-blue-950">3. 원의 넓이를 식으로 나타내요</h4>
        <Choices label="원주율" values={PIS} value={pi} onChange={setPi} />
        <ol className="space-y-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-950">
          <li>
            <div className="text-xs text-slate-600">
              직사각형의 가로 = 원주의 반 = 지름 × 원주율 ÷ 2
            </div>
            <div className="font-bold">
              {radius * 2} × {pi} ÷ 2 = {half}cm
            </div>
          </li>
          <li>
            <div className="text-xs text-slate-600">직사각형의 세로 = 원의 반지름</div>
            <div className="font-bold">{radius}cm</div>
          </li>
          <li>
            <div className="text-xs text-slate-600">
              원의 넓이 = 직사각형의 넓이 = 원주의 반 × 반지름
            </div>
            <div className="font-bold">
              {half} × {radius} = {area}cm²
            </div>
          </li>
        </ol>
        <div className="rounded-2xl bg-slate-900 p-5 text-center text-white">
          <div className="text-xs text-slate-300">
            원주의 반은 반지름 × 원주율과 같아요. 그래서 원의 넓이 = 반지름 × 반지름 × 원주율
          </div>
          <div className="mt-1 text-xl font-black text-blue-300 sm:text-2xl">
            {radius} × {radius} × {pi} = {area}cm²
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 원주 = 지름 × 원주율, 원의 넓이 = 반지름 × 반지름 ×
          원주율이에요. 반지름이 2배가 되면 원주는 2배, 넓이는 4배가 돼요.
        </p>
      </div>
    </section>
  );
};
