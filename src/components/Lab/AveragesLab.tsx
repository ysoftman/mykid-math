import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';
import { LabConcept } from './LabConcept';

const SUBJECTS = ['국어', '수학', '영어', '과학'];
const SECTIONS = 8;
// The arrow points at the middle of the fourth section, never at a line between two sections
const ARROW_ANGLE = (3.5 / SECTIONS) * 360;

const chanceWord = (red: number) =>
  red === 0
    ? '불가능하다'
    : red === SECTIONS
      ? '확실하다'
      : red === SECTIONS / 2
        ? '반반이다'
        : red < SECTIONS / 2
          ? '~아닐 것 같다'
          : '~일 것 같다';

// The textbook puts only 0, 1/2 and 1 into numbers; the chances between are placed on that line
const chanceNumber = (red: number): React.ReactNode => {
  if (red === 0) return '0';
  if (red === SECTIONS) return '1';
  if (red === SECTIONS / 2) return <MathText text="1/2" />;
  if (red > SECTIONS / 2) return <MathText text="1/2과 1 사이" />;
  // MathText reads "0과 1/2" as a mixed number, so only the fraction goes through it
  return (
    <>
      0과 <MathText text="1/2" /> 사이
    </>
  );
};

// Point on a circle of radius 46 around (50, 50), clockwise from the top
const rim = (section: number) => {
  const angle = (section / SECTIONS) * 2 * Math.PI;
  return `${(50 + 46 * Math.sin(angle)).toFixed(2)} ${(50 - 46 * Math.cos(angle)).toFixed(2)}`;
};

const Spinner: React.FC<{ label: string; red: number }> = ({ label, red }) => (
  <svg
    viewBox="0 0 100 100"
    role="img"
    aria-label={`${label}: ${SECTIONS}칸 중 ${red}칸이 빨간색`}
    className="mx-auto w-full max-w-40 tablet:max-w-56"
  >
    {Array.from({ length: SECTIONS }, (_, i) => (
      <path
        key={i}
        d={`M50 50 L${rim(i)} A46 46 0 0 1 ${rim(i + 1)} Z`}
        fill={i < red ? '#f43f5e' : '#0284c7'}
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    ))}
    <polygon
      points="48,50 48,26 43,26 50,13 57,26 52,26 52,50"
      transform={`rotate(${ARROW_ANGLE} 50 50)`}
      fill="#0f172a"
      stroke="#ffffff"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="50" cy="50" r="5" fill="#0f172a" stroke="#ffffff" strokeWidth="1.5" />
  </svg>
);

export const AveragesLab: React.FC = () => {
  const [scores, setScores] = useState([80, 90, 70, 100]);
  const [red, setRed] = useState(4);
  const [pair, setPair] = useState([5, 3]);

  const sum = scores.reduce((a, b) => a + b, 0);
  const mean = sum / scores.length;
  const meanText = Number.isInteger(mean) ? String(mean) : mean.toFixed(1);
  const above = scores.filter((s) => s > mean).length;

  const [first, second] = pair;
  const sign = first > second ? '>' : first < second ? '<' : '=';

  const changeScore = (index: number, delta: number) =>
    setScores((prev) =>
      prev.map((s, i) => (i === index ? Math.min(100, Math.max(0, s + delta)) : s)),
    );

  return (
    <section className="space-y-5 rounded-2xl border border-lime-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicAverages}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          평균과 가능성 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          점수를 바꾸며 평균이 어떻게 움직이는지, 회전판을 칠하며 가능성이 어떻게 변하는지 봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '평균은 자료를 고르게 했을 때의 값이에요.',
          '자료를 모두 더한 다음 자료의 수로 나누면 평균이 돼요.',
          '가능성은 어떤 일이 일어나길 기대할 수 있는 정도이고, 말이나 수로 나타내요.',
        ]}
        example="80점, 90점, 70점의 평균: (80 + 90 + 70) ÷ 3 = 240 ÷ 3 = 80점"
      />

      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-lime-100 bg-lime-50 p-4">
          <GameIcon name="avMean" className="h-12 w-12 shrink-0" />
          <div>
            <h4 className="font-extrabold text-lime-950">평균 = 자료 값의 합 ÷ 자료의 수</h4>
            <p className="mt-1 text-sm leading-relaxed text-lime-900">
              높은 막대에서 낮은 막대로 옮겨 높이를 똑같이 맞추면 그 높이가 평균이에요. 모두 더한 뒤
              자료의 수로 나누어 구해요.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 p-4 sm:p-6">
          {/* A legend instead of a label on the line, which would sit on a bar or its score */}
          <p className="mb-2 flex items-center justify-end gap-2 text-xs font-bold text-amber-300">
            <span className="w-6 border-t-2 border-dashed border-amber-300" />
            평균 {meanText}
          </p>
          {/* The bars and the buttons share the same four columns, so each pair sits under its bar.
              The bars are dark enough for the mean line to show where it crosses them. */}
          <div className="relative grid h-40 grid-cols-4 items-end gap-1 tablet:h-52">
            {scores.map((score, index) => (
              <div
                key={SUBJECTS[index]}
                className="mx-auto w-full max-w-14 rounded-t-lg bg-lime-700 ring-2 ring-lime-400 ring-inset transition-all sm:max-w-16 tablet:max-w-26"
                style={{ height: `${score}%` }}
              />
            ))}
            <div
              className="absolute inset-x-0 border-t-2 border-dashed border-amber-300"
              style={{ bottom: `${mean}%` }}
            />
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1">
            {scores.map((score, index) => (
              <div key={SUBJECTS[index]} className="flex min-w-0 flex-col items-center gap-1">
                {/* Below the bars, where the mean line never reaches the digits */}
                <span className="text-sm font-black text-white">{score}</span>
                <span className="text-xs font-bold text-slate-200">{SUBJECTS[index]}</span>
                <div className="flex w-full max-w-15 gap-1 tablet:max-w-26 tablet:gap-2">
                  <button
                    type="button"
                    aria-label={`${SUBJECTS[index]} 10점 내리기`}
                    disabled={score === 0}
                    onClick={() => changeScore(index, -10)}
                    className="h-7 min-w-0 flex-1 rounded-lg bg-slate-700 text-sm font-bold text-white hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label={`${SUBJECTS[index]} 10점 올리기`}
                    disabled={score === 100}
                    onClick={() => changeScore(index, 10)}
                    className="h-7 min-w-0 flex-1 rounded-lg bg-lime-600 text-sm font-bold text-white hover:bg-lime-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-base font-black text-lime-300 sm:text-lg">
            <span className="whitespace-nowrap">
              ({scores.join(' + ')}) ÷ {scores.length}
            </span>{' '}
            <span className="whitespace-nowrap">
              = {sum} ÷ {scores.length} = {meanText}
            </span>
          </p>
          <p className="mt-1 text-center text-sm text-slate-300">
            평균보다 점수가 높은 과목은 {above}과목이에요. 평균과 같은 점수는 평균보다 높지 않아요.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-rose-100 bg-rose-50 p-4">
          <GameIcon name="avSpinner" className="h-12 w-12 shrink-0" />
          <div>
            <h4 className="font-extrabold text-rose-950">가능성은 말과 수로 나타내요</h4>
            <p className="mt-1 text-sm leading-relaxed text-rose-900">
              <MathText text="불가능하다(0) → ~아닐 것 같다 → 반반이다(1/2) → ~일 것 같다 → 확실하다(1)" />
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 rounded-2xl bg-slate-900 p-4 sm:flex-row sm:justify-around sm:p-6">
          <div className="w-40 shrink-0 tablet:w-56">
            <Spinner label="회전판" red={red} />
          </div>
          <div className="w-full max-w-xs space-y-3 text-center">
            <label className="block text-sm font-bold text-slate-200">
              빨간 칸: {red}칸 / {SECTIONS}칸
              <input
                type="range"
                min="0"
                max={SECTIONS}
                value={red}
                onChange={(e) => setRed(Number(e.target.value))}
                className="mt-2 w-full cursor-pointer accent-rose-500"
              />
            </label>
            <p className="text-sm text-slate-300">화살이 빨간색에 멈출 가능성은</p>
            <p className="text-2xl font-black text-rose-300">{chanceWord(red)}</p>
            <p className="text-lg font-bold text-amber-300">수로 나타내면 {chanceNumber(red)}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50 p-4">
          <GameIcon name="avSpinner" className="h-12 w-12 shrink-0" />
          <div>
            <h4 className="font-extrabold text-sky-950">두 회전판의 가능성을 비교해요</h4>
            <p className="mt-1 text-sm leading-relaxed text-sky-900">
              똑같은 크기의 {SECTIONS}칸으로 나눈 회전판이에요. 전체 칸 수가 같으면 빨간 칸이
              많을수록 화살이 빨간색에 멈출 가능성이 높아요.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-4">
            {pair.map((count, index) => {
              const name = '가나'[index];
              return (
                <div key={name} className="min-w-0 space-y-2 text-center">
                  <p className="text-sm font-black text-white">{name} 회전판</p>
                  <Spinner label={`${name} 회전판`} red={count} />
                  <label className="block text-sm font-bold text-slate-200">
                    빨간 칸: {count}칸
                    <input
                      type="range"
                      min="0"
                      max={SECTIONS}
                      value={count}
                      aria-label={`${name} 회전판의 빨간 칸 수`}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setPair((prev) => prev.map((n, i) => (i === index ? next : n)));
                      }}
                      className="mt-2 w-full cursor-pointer accent-rose-500"
                    />
                  </label>
                  <p className="text-sm font-black text-rose-300">{chanceWord(count)}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 border-t border-slate-700 pt-4 text-center" aria-live="polite">
            <p className="text-lg font-black text-amber-300">
              가 {first}칸 {sign} 나 {second}칸
            </p>
            <p className="mt-1 text-sm font-bold text-white">
              {sign === '='
                ? '빨간 칸 수가 같으니 빨간색에 멈출 가능성도 같아요.'
                : `빨간색에 멈출 가능성은 ${sign === '>' ? '가' : '나'} 회전판이 더 높아요.`}
            </p>
            <p className="mt-1 text-sm text-slate-300">
              {sign === '='
                ? '두 사람이 회전판을 하나씩 골라 놀이를 하면 공정해요.'
                : `${sign === '>' ? '나' : '가'} 회전판에 빨간색을 ${Math.abs(first - second)}칸 더 칠하면 두 가능성이 같아져요.`}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="avDice" className="h-8 w-8 shrink-0" />
        <p>
          <strong>기억해요:</strong> 주사위에서 짝수가 나올 가능성처럼 전체의 절반이면{' '}
          <span className="tablet:whitespace-nowrap">
            '반반이다'(
            <MathText text="1/2" />
            ),
          </span>{' '}
          반드시 일어나면 '확실하다'(1), 절대 일어나지 않으면{' '}
          <span className="tablet:whitespace-nowrap">'불가능하다'(0)예요.</span>
        </p>
      </div>
    </section>
  );
};
