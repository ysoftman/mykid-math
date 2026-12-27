import { useState } from 'react';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa, randomInt } from '../../utils/mathHelpers';
import { applyRule, type Rule, ruleExpr } from '../../utils/problemGenerators/patterns';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const SCENES = [
  {
    id: 'car',
    label: '자동차와 바퀴',
    x: '자동차 수',
    y: '바퀴 수',
    rule: { m: 4, c: 0 },
    note: '자동차가 한 대 늘 때마다 바퀴는 4개씩 늘어요. 바퀴 수는 언제나 자동차 수의 4배예요.',
  },
  {
    id: 'age',
    label: '동생과 형의 나이',
    x: '동생의 나이',
    y: '형의 나이',
    rule: { m: 1, c: 3 },
    note: '해마다 둘 다 한 살씩 많아져요. 그래서 형의 나이는 언제나 동생의 나이보다 3살 많아요.',
  },
  {
    id: 'log',
    label: '통나무 자르기',
    x: '자른 횟수',
    y: '도막 수',
    rule: { m: 1, c: 1 },
    note: '한 번 자를 때마다 도막이 하나씩 늘어요. 도막 수는 언제나 자른 횟수보다 1만큼 커요.',
  },
  {
    id: 'tri',
    label: '성냥개비 삼각형',
    x: '삼각형 수',
    y: '성냥개비 수',
    rule: { m: 2, c: 1 },
    note: '삼각형이 하나 늘 때마다 성냥개비는 2개씩 늘어요. 맨 처음에 세운 1개가 더 있어서 □ × 2에 1을 더해요.',
  },
] as const;
type SceneId = (typeof SCENES)[number]['id'];

const MAX_X = 8;
const XS = Array.from({ length: MAX_X }, (_, i) => i + 1);

// Rules the magic box can hide, and the numbers a kid can drop in
const BOX_RULES: Rule[] = [
  { m: 2, c: 0 },
  { m: 3, c: 0 },
  { m: 1, c: 2 },
  { m: 1, c: 5 },
  { m: 2, c: 1 },
  { m: 3, c: 1 },
];
const BOX_INPUTS = [1, 2, 3, 4, 5, 6];

const dots = (count: number, color: string) =>
  Array.from({ length: count }, (_, i) => (
    <span key={i} className={`h-3 w-3 rounded-full tablet:h-4 tablet:w-4 ${color}`} />
  ));

function picture(id: SceneId, x: number, y: number) {
  if (id === 'car') {
    return (
      // Held upright, a tablet shows four cars in a row
      <div className="flex flex-wrap justify-center gap-3 tablet:max-w-md tablet:gap-5 tablet:lg:max-w-none">
        {XS.slice(0, x).map((n) => (
          <div key={n} className="flex flex-col items-center gap-1">
            <div className="h-4 w-12 rounded-md bg-teal-400 tablet:h-6 tablet:w-16" />
            <div className="flex gap-1">{dots(4, 'bg-amber-300')}</div>
          </div>
        ))}
      </div>
    );
  }
  if (id === 'age') {
    return (
      <div className="space-y-2 text-sm font-bold text-slate-200">
        <p className="flex flex-wrap items-center gap-1">
          <span className="w-10">동생</span>
          {dots(x, 'bg-teal-400')}
        </p>
        <p className="flex flex-wrap items-center gap-1">
          <span className="w-10">형</span>
          {dots(x, 'bg-teal-400')}
          {dots(y - x, 'bg-amber-300')}
        </p>
      </div>
    );
  }
  if (id === 'log') {
    return (
      <div className="flex w-full max-w-sm gap-1.5 tablet:max-w-lg">
        {Array.from({ length: y }, (_, i) => (
          <div
            key={i}
            className="h-9 flex-1 rounded bg-amber-600 text-center text-xs font-bold leading-9 text-amber-950 tablet:h-12 tablet:text-base tablet:leading-12"
          >
            {i + 1}
          </div>
        ))}
      </div>
    );
  }
  // Zigzag points P0, P1, ...: sticks join neighbours (the zigzag) and every second point (top and bottom)
  const point = (j: number) => `${4 + j * 16},${j % 2 ? 4 : 30}`;
  const stick = (from: number, to: number, color: string) => (
    <polyline
      key={`${from}-${to}`}
      points={`${point(from)} ${point(to)}`}
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
    />
  );
  return (
    <svg
      viewBox={`0 0 ${(MAX_X + 1) * 16 + 8} 34`}
      className="w-full max-w-sm tablet:max-w-lg"
      aria-hidden
    >
      {XS.slice(0, x).map((n) => stick(n - 1, n + 1, '#fcd34d'))}
      {Array.from({ length: x + 1 }, (_, j) => stick(j, j + 1, '#2dd4bf'))}
    </svg>
  );
}

export function PatternsLab() {
  const [sceneId, setSceneId] = useState<SceneId>('car');
  const [x, setX] = useState(3);
  const [secret, setSecret] = useState(() => randomInt(0, BOX_RULES.length - 1));
  const [tried, setTried] = useState<number[]>([]);
  const [guess, setGuess] = useState<number | null>(null);

  const scene = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];
  const y = applyRule(scene.rule, x);

  const boxRule = BOX_RULES[secret];
  const guessed = guess === null ? null : BOX_RULES[guess];
  // An input already tried that the rule gets wrong
  const counterTo = (rule: typeof boxRule) =>
    tried.find((n) => applyRule(rule, n) !== applyRule(boxRule, n));
  const counter = guessed && counterTo(guessed);

  const newBox = () => {
    setSecret((prev) => (prev + randomInt(1, BOX_RULES.length - 1)) % BOX_RULES.length);
    setTried([]);
    setGuess(null);
  };

  return (
    <section className="space-y-5 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicPatterns}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          규칙과 대응 실험실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          한 양을 바꾸면 다른 양이 어떤 규칙으로 따라 변하는지 그림, 표, 식으로 살펴봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '한 양이 변할 때 다른 양도 규칙에 따라 변하는 관계를 대응 관계라고 해요.',
          '표에서 위아래로 짝 지어진 두 수를 비교하면 규칙을 찾을 수 있어요.',
          '두 양을 □와 △로 놓으면 대응 관계를 식으로 짧게 쓸 수 있어요.',
        ]}
        example={`${scene.x} 1, 2, 3 → ${scene.y} ${[1, 2, 3]
          .map((n) => applyRule(scene.rule, n))
          .join(', ')}: △ = ${ruleExpr(scene.rule, '□')}`}
      />
      <LabGuide />

      <div className="flex items-start gap-3 rounded-xl border border-teal-100 bg-teal-50 p-4">
        <GameIcon name="ptRule" className="h-10 w-20 shrink-0" />
        <p className="text-sm leading-relaxed text-teal-950">
          상황을 하나 고르고 □를 움직여 보세요. 그림과 표에서{' '}
          <strong>△가 어떤 규칙으로 따라 변하는지</strong> 찾아봐요.
        </p>
      </div>

      <div role="group" aria-label="상황 고르기" className="flex flex-wrap gap-2">
        {SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === sceneId}
            onClick={() => setSceneId(s.id)}
            className={`rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${
              s.id === sceneId
                ? 'border-teal-300 bg-teal-100 text-teal-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 rounded-2xl bg-slate-900 p-4 text-white sm:p-6">
        <label className="mx-auto block max-w-sm text-center text-sm font-bold text-slate-200 tablet:max-w-lg">
          {scene.x} □ = {x}
          <input
            type="range"
            min="1"
            max={MAX_X}
            value={x}
            onChange={(e) => setX(Number(e.target.value))}
            className="mt-2 w-full cursor-pointer accent-teal-400"
          />
        </label>

        <div
          role="img"
          aria-label={`${scene.x} ${x}, ${scene.y} ${y}`}
          className="flex min-h-24 items-center justify-center tablet:min-h-36"
        >
          {picture(scene.id, x, y)}
        </div>

        <div className="overflow-x-auto">
          {/* On a phone the eight columns share the width, so the chosen one is always in view */}
          <table className="mx-auto w-full table-fixed border-separate border-spacing-x-0.5 border-spacing-y-1 text-center text-xs font-bold sm:w-auto sm:table-auto sm:border-spacing-1 sm:text-sm tablet:text-base">
            <tbody>
              {[
                { name: `□ ${scene.x}`, value: (n: number) => n },
                { name: `△ ${scene.y}`, value: (n: number) => applyRule(scene.rule, n) },
              ].map((line) => (
                <tr key={line.name}>
                  <th className="w-18 whitespace-nowrap text-left text-[12px] text-slate-300 sm:w-auto sm:pr-2 sm:text-xs tablet:text-sm">
                    {line.name}
                  </th>
                  {XS.map((n) => (
                    <td
                      key={n}
                      className={`h-8 rounded-md sm:min-w-8 sm:px-1 tablet:h-10 tablet:min-w-10 ${
                        n === x ? 'bg-teal-400 text-teal-950' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {line.value(n)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xl font-black text-teal-300 sm:text-2xl">
          <span className="flex items-center gap-2 whitespace-nowrap">
            <GameIcon name="ptTable" className="h-9 w-9" />△ = {ruleExpr(scene.rule, '□')}
          </span>
          <span className="whitespace-nowrap text-amber-300">
            {ruleExpr(scene.rule, x)} = {y}
          </span>
        </p>
        <p className="text-center text-sm text-slate-300">{scene.note}</p>
      </div>

      <div className="space-y-4 rounded-2xl border border-teal-100 bg-teal-50 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <GameIcon name="ptMachine" className="h-12 w-12 shrink-0" />
          <div>
            <h4 className="font-extrabold text-teal-950">요술 상자의 규칙 맞히기</h4>
            <p className="mt-1 text-sm leading-relaxed text-teal-900">
              수를 넣으면 상자가 규칙대로 바꿔서 내보내요. 여러 수를 넣어 보고 규칙을 찾아요.
            </p>
          </div>
        </div>

        <div role="group" aria-label="상자에 넣을 수" className="flex flex-wrap gap-2">
          {BOX_INPUTS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={tried.includes(n)}
              onClick={() => setTried((prev) => (prev.includes(n) ? prev : [...prev, n]))}
              className={`h-10 w-10 rounded-xl border text-sm font-bold transition-colors ${
                tried.includes(n)
                  ? 'border-teal-300 bg-teal-100 text-teal-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        <p className="flex min-h-10 flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
          {tried.length === 0 && <span className="text-slate-500">아직 넣은 수가 없어요.</span>}
          {tried.map((n) => (
            <span key={n} className="whitespace-nowrap rounded-lg bg-white px-3 py-2 shadow-sm">
              {n} → {applyRule(boxRule, n)}
            </span>
          ))}
        </p>

        <div role="group" aria-label="규칙 고르기" className="flex flex-wrap gap-2">
          {BOX_RULES.map((r, i) => (
            <button
              key={ruleExpr(r, '□')}
              type="button"
              aria-pressed={i === guess}
              onClick={() => {
                if (i === secret) sound.playCorrect();
                else if (counterTo(r)) sound.playWrong();
                else sound.playNotice();
                setGuess(i);
              }}
              className={`whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${
                i === guess
                  ? 'border-teal-300 bg-teal-100 text-teal-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              △ = {ruleExpr(r, '□')}
            </button>
          ))}
        </div>

        {guessed && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <p className="font-bold text-teal-950">
              {guess === secret
                ? `맞았어요! 이 상자는 △ = ${ruleExpr(boxRule, '□')} 규칙으로 수를 바꿔요.`
                : counter
                  ? `다시 생각해 봐요. 이 식대로라면 ${josa(counter, '을')} 넣을 때 ${ruleExpr(guessed, counter)} = ${applyRule(guessed, counter)}인데, 상자에서는 ${josa(applyRule(boxRule, counter), '이')} 나왔어요.`
                  : '지금까지 넣은 수만으로는 알 수 없어요. 다른 수도 넣어서 확인해 봐요.'}
            </p>
            {guess === secret && (
              <button
                type="button"
                onClick={newBox}
                className="rounded-xl bg-teal-600 px-4 py-2 font-bold text-white hover:bg-teal-500"
              >
                새 상자 열기
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="ptTable" className="mt-0.5 h-8 w-8 shrink-0" />
        <p>
          <strong>기억해요:</strong> 같은 대응 관계를 거꾸로도 쓸 수 있어요.{' '}
          <span className="whitespace-nowrap">△ = □ × 4는</span>{' '}
          <span className="whitespace-nowrap">□ = △ ÷ 4와,</span>{' '}
          <span className="whitespace-nowrap">△ = □ + 3은</span>{' '}
          <span className="whitespace-nowrap">□ = △ - 3과</span> 같은 관계예요. 표의 한 짝만 보지
          말고 모든 짝에서 식이 맞는지 확인해요.
        </p>
      </div>
    </section>
  );
}
