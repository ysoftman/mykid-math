import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import {
  buildBracketPair,
  type CalcStep,
  ruleText,
  solve,
} from '../../utils/problemGenerators/mixedOps';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

// Each pattern stays solvable, with a different result, once its brackets are removed
const PRESETS = [
  { label: '+, -', pattern: 'N - (n + n)' },
  { label: '×, ÷', pattern: 'N ÷ (n × n)' },
  { label: '+, -, ×', pattern: 'N - (n + n) × n' },
  { label: '+, -, ÷', pattern: '(N + n) ÷ n - n' },
  { label: '+, -, ×, ÷', pattern: 'n × (n + n) - N ÷ n' },
];
const MAX = 30;

const answerOf = (expr: string) => (solve(expr) ?? []).at(-1)?.value;

const BUTTON =
  'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50';
const BUTTON_ON =
  'rounded-xl border border-orange-300 bg-orange-100 px-3 py-2 text-sm font-bold text-orange-900';

export function MixedOpsLab() {
  const [preset, setPreset] = useState(0);
  const [pair, setPair] = useState(() => buildBracketPair(PRESETS[0].pattern, MAX));
  const [brackets, setBrackets] = useState(true);
  const [done, setDone] = useState(0);

  const expr = pair[brackets ? 0 : 1];
  const steps = solve(expr) ?? [];
  const lines = [expr, ...steps.slice(0, done).map((s) => s.rest)];
  const current: CalcStep | undefined = steps[done];

  const roll = (index: number) => {
    setPreset(index);
    setPair(buildBracketPair(PRESETS[index].pattern, MAX));
    setDone(0);
  };

  return (
    <section className="space-y-5 rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicMixedOps}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          혼합 계산 순서 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          식을 고르고 "다음 계산"을 눌러 보세요. 먼저 계산할 부분부터 한 번에 하나씩 계산해요.
        </p>
      </div>

      <LabConcept
        points={[
          '+, -, ×, ÷가 섞여 있는 식은 계산하는 순서가 정해져 있어요.',
          '순서를 바꾸면 답이 달라져서, 누구나 같은 순서로 계산해요.',
          "( )는 '여기부터 먼저 계산해요'라는 표시예요.",
        ]}
        example="2 + 3 × 4는 3 × 4를 먼저 계산해서 2 + 12 = 14예요."
      />

      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50 p-4">
        <GameIcon name="mxOrder" className="h-10 w-10 shrink-0" />
        <p className="text-sm leading-relaxed text-orange-950">
          <strong>계산 순서: ( ) 안 → 곱셈과 나눗셈 → 덧셈과 뺄셈.</strong> 덧셈과 뺄셈끼리, 곱셈과
          나눗셈끼리는 앞에서부터 차례로 계산해요.
        </p>
      </div>

      <div className="space-y-3">
        <div role="group" aria-label="식의 종류" className="flex flex-wrap gap-2">
          {PRESETS.map((p, index) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={index === preset}
              onClick={() => roll(index)}
              className={index === preset ? BUTTON_ON : BUTTON}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={brackets}
            onClick={() => {
              setBrackets(!brackets);
              setDone(0);
            }}
            className={brackets ? BUTTON_ON : BUTTON}
          >
            ( ) {brackets ? '있음' : '없음'}
          </button>
          <button type="button" onClick={() => roll(preset)} className={BUTTON}>
            새 숫자
          </button>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl bg-slate-900 p-5 text-white">
        <div
          aria-live="polite"
          className="space-y-2 text-lg font-black sm:text-2xl"
          aria-label={`계산 과정: ${lines.join(' = ')}`}
        >
          {lines.map((line, index) => {
            const step: CalcStep | undefined = steps[index];
            return (
              <p key={index} className="whitespace-nowrap">
                {index > 0 && <span className="text-slate-400">= </span>}
                {step ? (
                  <>
                    {line.slice(0, step.start)}
                    <span
                      className={`rounded-md px-1 ${
                        index === done ? 'bg-orange-400 text-slate-900' : 'text-orange-300'
                      }`}
                    >
                      {line.slice(step.start, step.end)}
                    </span>
                    {line.slice(step.end)}
                  </>
                ) : (
                  <span className="text-orange-300">{line}</span>
                )}
              </p>
            );
          })}
        </div>

        <p className="rounded-xl bg-white/10 p-3 text-sm leading-relaxed">
          {current ? (
            <>
              <strong className="whitespace-nowrap text-orange-300">
                {done + 1}번째 계산: {current.part} = ?
              </strong>{' '}
              {lines[done] === current.part
                ? '이제 남은 계산을 해요.'
                : ruleText(current, done === 0)}
            </>
          ) : (
            <strong className="text-orange-300">
              계산 끝! {steps.length}번 계산해서 {josa(lines[done], '이')} 나왔어요.
            </strong>
          )}
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!current}
            onClick={() => setDone(done + 1)}
            className="rounded-xl bg-orange-700 px-4 py-2 text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-40"
          >
            다음 계산
          </button>
          <button
            type="button"
            disabled={done === 0}
            onClick={() => setDone(0)}
            className="rounded-xl bg-slate-700 px-4 py-2 text-sm font-bold text-white hover:bg-slate-600 disabled:opacity-40"
          >
            처음부터
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-orange-100 bg-orange-50 p-4 text-sm text-orange-950">
        <p>
          <strong>( )가 있을 때와 없을 때:</strong> 수와 기호가 같아도 ( )가 있으면 계산 순서가
          달라져서 결과도 달라져요. 위의 ( ) 단추를 눌러 두 식을 비교해 보세요.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-bold">
          {pair.map((e) => (
            <span key={e} className="whitespace-nowrap">
              {e} = {answerOf(e)}
            </span>
          ))}
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 계산하기 전에 먼저 계산할 부분에 표시하고 순서를 정해 보세요.
          한 번에 한 가지만 계산하고 나머지는 그대로 옮겨 쓰면 실수가 줄어요.
        </p>
      </div>
    </section>
  );
}
