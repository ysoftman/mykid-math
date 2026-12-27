import type React from 'react';
import { useRef, useState } from 'react';
import type { Difficulty } from '../../types/math';
import { formatAnswer } from '../../utils/answer';
import { sound } from '../../utils/audio';
import confetti from '../../utils/confetti';
import { GAME_ASSETS } from '../../utils/gameAssets';
import {
  type CartLine,
  discountLabel,
  makeShoppingRounds,
  moneyFor,
  moneyImage,
  moneyText,
  type ShoppingRound,
  salePrice,
  won,
} from '../../utils/shopping';
import { type RewardResult, recordShopping, SHOPPING_STARS } from '../../utils/storage';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';
import { GameProblem } from './GameProblem';
import { useSaveOnLeave } from './useSaveOnLeave';

// Pictures live in public/shop/<id>.webp; shopping.test.ts checks every id has one.
const shopImage = (id: string) => `shop/${id}.webp`;

export const SHOPPING_GAME_IMAGE = GAME_ASSETS.gameShopping;

const ShopImage: React.FC<{ id: string; className: string }> = ({ id, className }) => (
  <img
    src={shopImage(id)}
    alt=""
    className={`inline-block object-contain ${className}`}
    draggable={false}
  />
);

const LEVELS: { id: Difficulty; label: string; desc: string }[] = [
  { id: 'easy', label: '하', desc: '물건 1~2개 · 1만원 안쪽' },
  { id: 'medium', label: '중', desc: '물건 2~3개 · 할인 여러 개' },
  { id: 'hard', label: '상', desc: '물건 3~4개 · % 할인도' },
];

export const CartCard: React.FC<{ line: CartLine; hideRate: boolean }> = ({ line, hideRate }) => {
  const { goods, qty, discount } = line;
  return (
    <div className="relative rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
      {discount && (
        <span className="absolute -top-2 -right-2 rounded-full bg-rose-500 px-2 py-1 text-xs font-black text-white shadow">
          {hideRate ? '할인 ?' : <MathText text={`${discountLabel(discount)} 할인`} />}
        </span>
      )}
      <ShopImage id={goods.id} className="h-14 w-14" />
      <div className="mt-1 font-bold text-slate-800">{goods.name}</div>
      {/* The price before the discount is the one to work with, so it is as easy to read as any other */}
      <div className="text-sm font-bold text-slate-700">
        {discount ? `정가 ${won(goods.price)}` : won(goods.price)}
      </div>
      {hideRate && (
        <div className="text-sm font-black text-rose-700">
          {won(salePrice(goods.price, discount))}에 샀어요
        </div>
      )}
      {qty > 1 && (
        <div className="mt-1 inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-black text-indigo-700">
          × {qty}개
        </div>
      )}
    </div>
  );
};

// Bills and coins for an amount, e.g. the money paid or the change
const MoneyRow: React.FC<{ label: string; amount: number }> = ({ label, amount }) => (
  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 font-bold text-emerald-900">
    <ShopImage id="wallet" className="h-10 w-10" />
    <span>{label}</span>
    {moneyFor(amount).flatMap(([value, count]) =>
      Array.from({ length: count }, (_, i) => (
        <ShopImage
          key={`${value}-${i}`}
          id={moneyImage(value)}
          className={value >= 1000 ? 'h-10 w-16' : 'h-8 w-8'}
        />
      )),
    )}
    <span>
      {moneyText(amount)} = {won(amount)}
    </span>
  </div>
);

const answerText = (round: ShoppingRound) =>
  round.type === 'rate' ? formatAnswer(round.problem) : won(Number(round.problem.correctAnswer));

// Saves the stars of the right answers that are not saved yet, and empties their count. The last answer
// saves and so does every leaving in the middle of a game, and none saves an answer another has saved.
export function saveUnsaved(unsaved: { current: number }): RewardResult {
  const reward = recordShopping(unsaved.current);
  unsaved.current = 0;
  return reward;
}

type Phase = 'ready' | 'playing' | 'done';

interface ShoppingGameProps {
  onReward: (r: RewardResult) => void;
  onStatsChanged: () => void;
}

export const ShoppingGame: React.FC<ShoppingGameProps> = ({ onReward, onStatsChanged }) => {
  const [phase, setPhase] = useState<Phase>('ready');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [rounds, setRounds] = useState<ShoppingRound[]>([]);
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answered, setAnswered] = useState<boolean | null>(null); // null until the round is answered
  // The stars of a game played to its end are saved with its last answer, so leaving before the result does
  // not lose them. What came with them waits here for the result.
  const rewardRef = useRef<RewardResult | null>(null);
  const unsavedRef = useRef(0); // right answers of the game being played, 0 again once they are saved

  // Leaving in the middle of a game, by the menu or with the page (a reload, a closed tab), saves what was
  // right so far, without the result and its celebration. A page that the browser brings back as it was
  // left goes on with the game, and its last answer then saves only what came after.
  useSaveOnLeave(() => {
    if (unsavedRef.current === 0) return;
    saveUnsaved(unsavedRef);
    onStatsChanged();
  });

  const start = () => {
    setRounds(makeShoppingRounds(difficulty));
    setIndex(0);
    setCorrectCount(0);
    unsavedRef.current = 0;
    setAnswered(null);
    rewardRef.current = null;
    setPhase('playing');
  };

  const handleAnswered = (correct: boolean) => {
    const count = correctCount + (correct ? 1 : 0);
    if (correct) sound.playCorrect();
    else sound.playWrong();
    setCorrectCount(count);
    setAnswered(correct);
    if (correct) unsavedRef.current += 1;
    if (index + 1 === rounds.length && !rewardRef.current) {
      rewardRef.current = saveUnsaved(unsavedRef);
      onStatsChanged();
    }
  };

  const next = () => {
    setAnswered(null);
    if (index + 1 < rounds.length) {
      setIndex(index + 1);
      return;
    }
    setPhase('done');
    if (rewardRef.current) onReward(rewardRef.current);
    if (correctCount === rounds.length) {
      sound.playFanfare();
      confetti({ particleCount: 150, spread: 90, origin: { y: 0.6 } });
    } else {
      sound.playFinish();
    }
  };

  if (phase === 'ready') {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center space-y-5">
        <img
          src={SHOPPING_GAME_IMAGE}
          alt=""
          className="mx-auto h-24 w-24 object-contain"
          draggable={false}
        />
        <h3 className="text-2xl font-black text-slate-800">알뜰 장보기</h3>
        <p className="text-sm text-slate-600">
          장바구니 물건값을 계산해요. 할인 딱지는 할인율만 알려 줘요!
          <br />
          맞힌 문제 하나마다 <GameIcon name="uiStar" /> {SHOPPING_STARS}개를 받아요.
        </p>
        <div className="mx-auto max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900">
          <GameIcon name="uiBulb" className="h-4 w-4" />{' '}
          <MathText text="1/4 할인은 가격을 4묶음으로 나눈 것 중 1묶음만큼 깎아 줘요. 25% 할인 = 25/100 = 1/4 할인!" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setDifficulty(l.id)}
              aria-pressed={difficulty === l.id}
              className={`rounded-xl border px-2 py-2 text-sm font-bold transition-all ${
                difficulty === l.id
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="block text-lg font-black">{l.label}</span>
              <span className="block text-xs">{l.desc}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={start}
          className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-lg rounded-xl shadow-sm active:scale-95 transition-all"
        >
          장보러 가기! <ShopImage id="basket" className="h-7 w-7 align-middle" />
        </button>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center space-y-4">
        <img
          src={SHOPPING_GAME_IMAGE}
          alt=""
          className="mx-auto h-28 w-28 object-contain"
          draggable={false}
        />
        <h3 className="text-2xl font-black text-slate-800">장보기 끝!</h3>
        {correctCount === rounds.length && (
          <div className="text-xl font-black text-rose-700">
            <GameIcon name="uiParty" className="h-7 w-7" /> 계산 척척 알뜰왕!
          </div>
        )}
        <p className="text-lg text-slate-700">
          {rounds.length}문제 중 <strong className="text-indigo-600">{correctCount}문제</strong>{' '}
          맞혔어요!
        </p>
        <p className="text-sm text-slate-600">
          받은 별: <GameIcon name="uiStar" /> {correctCount * SHOPPING_STARS}
        </p>
        <button
          type="button"
          onClick={() => setPhase('ready')}
          className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-lg rounded-xl shadow-sm active:scale-95 transition-all"
        >
          다시 장보기 <GameIcon name="uiRedo" />
        </button>
      </div>
    );
  }

  const round = rounds[index];
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
        <span className="text-slate-700">
          <ShopImage id="receipt" className="h-6 w-6 align-middle" /> {index + 1} / {rounds.length}
        </span>
        <span className="text-indigo-600">
          <GameIcon name="iconCorrect" /> {correctCount}문제
        </span>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-4">
        <div className="flex items-center gap-2 text-lg font-black text-amber-900">
          <ShopImage id={round.store.icon} className="h-9 w-9" />
          {round.store.name}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {round.lines.map((line) => (
            <CartCard key={line.goods.id} line={line} hideRate={round.type === 'rate'} />
          ))}
        </div>
      </div>

      {round.type === 'change' && <MoneyRow label="낸 돈" amount={round.paid} />}

      <GameProblem
        key={round.problem.id}
        problem={round.problem}
        onAnswered={handleAnswered}
        disabled={answered !== null}
      />

      {answered !== null && (
        <div
          className={`p-4 rounded-2xl space-y-3 border ${
            answered
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div role="status" className="font-extrabold">
            <GameIcon name={answered ? 'uiParty' : 'uiBulb'} />{' '}
            <MathText
              text={
                answered ? `정답! ${answerText(round)}` : `아쉬워요! 정답은 ${answerText(round)}`
              }
            />
          </div>
          {round.type === 'change' && (
            <MoneyRow label="거스름돈" amount={Number(round.problem.correctAnswer)} />
          )}
          <ol className="space-y-2 text-sm text-slate-700">
            {round.problem.explanations.map((e) => (
              <li key={e.title}>
                <div className="font-bold">{e.title}</div>
                <div className="whitespace-pre-line leading-relaxed">
                  <MathText text={e.content} />
                </div>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={next}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm active:scale-95 transition-all"
          >
            {index + 1 < rounds.length ? (
              <>
                다음 장보기 <GameIcon name="arrowRight" />
              </>
            ) : (
              <>
                결과 보기 <GameIcon name="uiFinish" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
