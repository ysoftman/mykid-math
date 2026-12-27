import type React from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Difficulty, Problem, TopicId } from '../../types/math';
import {
  checkAnswer,
  cleanAnswerInput,
  formatAnswer,
  isBeforeReducing,
  PLAIN_FRACTION_GUIDE,
  PLAIN_FRACTION_NOTICE,
} from '../../utils/answer';
import { sound } from '../../utils/audio';
import confetti from '../../utils/confetti';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { generateProblem } from '../../utils/problemGenerators';
import {
  EDGE_GAP,
  hiddenBelow,
  menuBottom,
  type ScreenBottom,
  viewportBottom,
} from '../../utils/screenBottom';
import {
  addWrongNote,
  consumePowerUp,
  DAILY_MISSION_BONUS,
  getLastChoice,
  getStats,
  type RewardResult,
  recordProblemResult,
  saveLastChoice,
  XP_BOOST_STARS,
} from '../../utils/storage';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';
import { FractionInput } from './FractionInput';
import { ProblemDiagram } from './ProblemDiagram';
import { pictureLayout, questionHeight } from './pictureLayout';

const readBoost = () => {
  const stats = getStats();
  return { owned: stats.inventory.xp_booster ?? 0, remaining: stats.boostRemaining };
};

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '하',
  medium: '중',
  hard: '상',
};

const DIFFICULTY_BADGE_STYLES: Record<Difficulty, string> = {
  easy: 'bg-emerald-100 text-emerald-800',
  medium: 'bg-amber-100 text-amber-800',
  hard: 'bg-rose-100 text-rose-800',
};

// The answer box in the narrow column beside a picture
const STACKED = 'tablet:lg:flex-col tablet:lg:items-stretch tablet:lg:gap-4';

// Presses closer together than this count as one, like a double click
const DOUBLE_PRESS_MS = 500;

const NEXT_BUTTON =
  'w-full sm:w-auto whitespace-nowrap px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm active:scale-95 transition-all text-base flex items-center justify-center gap-2';

interface ResultBannerProps {
  problem: Problem;
  // What was marked, as "3", "0.5" or "3/10"
  typedAnswer: string;
  isCorrect: boolean;
  comboBonus: boolean;
  boostBonus: boolean;
  showSolution: boolean;
  onToggleSolution: () => void;
  ref?: React.Ref<HTMLDivElement>;
}

// What the marking found. After a miss the typed answer stands beside the right one, in the largest letters
// here, because that pair is the first thing to look for.
export const ResultBanner: React.FC<ResultBannerProps> = ({
  problem,
  typedAnswer,
  isCorrect,
  comboBonus,
  boostBonus,
  showSolution,
  onToggleSolution,
  ref,
}) => (
  <div
    ref={ref}
    role="status"
    className={`flex flex-wrap items-center gap-x-4 gap-y-2 p-4 rounded-2xl animate-in fade-in ${
      isCorrect
        ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
        : 'bg-rose-50 border border-rose-200 text-rose-900'
    }`}
  >
    <div className="flex items-center gap-3">
      <GameIcon name={isCorrect ? 'uiCheer' : 'uiBulb'} className="h-10 w-10" />
      <div>
        <div className="font-extrabold text-base">
          {isCorrect ? (
            <>
              정답입니다! 참 잘했어요!{' '}
              <span className="whitespace-nowrap">
                (+2 <GameIcon name="uiStar" />)
              </span>
            </>
          ) : (
            '아쉬워요! 풀이를 보고 다시 원리를 익혀볼까요?'
          )}
        </div>
        {comboBonus && (
          <div className="text-sm font-bold text-amber-800 mt-0.5">
            <GameIcon name="uiFire" className="h-4 w-4" /> +1 콤보 보너스{' '}
            <GameIcon name="uiStar" className="h-4 w-4" />
          </div>
        )}
        {boostBonus && (
          <div className="text-sm font-bold text-amber-800 mt-0.5">
            <GameIcon name="uiBolt" className="h-4 w-4" /> +{XP_BOOST_STARS} 부스터 보너스{' '}
            <GameIcon name="uiStar" className="h-4 w-4" />
          </div>
        )}
      </div>
    </div>

    {/* The answers keep their button beside them, so the banner is two rows at most in the narrow column
        beside a picture and one row where there is room */}
    <div className="flex flex-auto items-center gap-3">
      <div className="flex flex-1 flex-wrap items-center gap-x-2 text-sm font-bold">
        {!isCorrect && (
          <span className="whitespace-nowrap">
            내 답{' '}
            <strong className="text-lg font-extrabold">
              <MathText text={typedAnswer} />
            </strong>
          </span>
        )}
        <span className="whitespace-nowrap">
          {!isCorrect && <span aria-hidden>→ </span>}
          정답{' '}
          <strong className="rounded-lg border border-current/20 bg-white px-1.5 py-0.5 text-lg font-extrabold">
            <MathText text={formatAnswer(problem)} />
          </strong>
        </span>
      </div>

      <button
        type="button"
        onClick={onToggleSolution}
        className={`shrink-0 text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
          isCorrect
            ? 'bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200'
            : 'bg-rose-100 border-rose-300 text-rose-800 hover:bg-rose-200'
        }`}
      >
        {showSolution ? '풀이 접기' : '상세 풀이 보기'}
      </button>
    </div>
  </div>
);

interface QuizRunnerProps {
  topicId: TopicId;
  onStatsUpdated: () => void;
  isScratchPadOpen: boolean;
  onToggleScratchPad: () => void;
  onReward: (r: RewardResult) => void;
  // False while another tab shows. The quiz stays in the page then, hidden, so that the problem, the typed
  // answer and the combo are still there on the way back from the lab.
  isActive?: boolean;
  getScreenBottom?: ScreenBottom;
}

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  topicId,
  onStatsUpdated,
  isScratchPadOpen,
  onToggleScratchPad,
  onReward,
  isActive = true,
  getScreenBottom = viewportBottom,
}) => {
  const [difficulty, setDifficulty] = useState<Difficulty>(
    () => getLastChoice().difficulty ?? 'medium',
  );
  const [problem, setProblem] = useState<Problem>(() => generateProblem(topicId, difficulty));

  // Input states
  const [numAnswer, setNumAnswer] = useState<string>('');
  const [fracNum, setFracNum] = useState<string>('');
  const [fracDen, setFracDen] = useState<string>('');

  // Status states
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showSolution, setShowSolution] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [combo, setCombo] = useState<number>(0);
  const [comboBonus, setComboBonus] = useState<boolean>(false);
  const [boost, setBoost] = useState(readBoost);
  const [boostBonus, setBoostBonus] = useState<boolean>(false);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const answerBoxRef = useRef<HTMLDivElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const lastPressRef = useRef(0);
  const answerId = useId();

  // Boosters can be bought or used up on another tab while this one is hidden
  const [wasActive, setWasActive] = useState(isActive);
  if (wasActive !== isActive) {
    setWasActive(isActive);
    if (isActive) setBoost(readBoost());
  }

  useEffect(() => {
    if (!isAnswered) return;
    // Grading disables the answer box, which drops the keyboard focus, so hand it to the next step
    nextButtonRef.current?.focus();

    // The result and the solution come in below the answer, mostly below the screen. The question goes up
    // to the menu to make the most room for them. Where even the result does not fit then, as above the
    // open pad, the result comes before the question.
    const question = questionRef.current?.getBoundingClientRect();
    const menu = menuBottom();
    if (!question?.height || menu === undefined) return;
    const top = Math.max(
      question.top - menu - EDGE_GAP,
      hiddenBelow(resultRef.current, getScreenBottom),
    );
    if (top > 0) window.scrollBy({ top });
  }, [isAnswered, getScreenBottom]);

  // A hint opens below its button, which is often the last thing on the screen
  useEffect(() => {
    if (!showHint) return;
    const top = hiddenBelow(hintRef.current, getScreenBottom);
    if (top > 0) window.scrollBy({ top });
  }, [showHint, getScreenBottom]);

  const handleUseBooster = () => {
    if (consumePowerUp('xp_booster')) {
      sound.playItem();
      setBoost(readBoost());
      onStatsUpdated();
    }
  };

  const handleDifficultyChange = (newDiff: Difficulty) => {
    // Pressing the one already chosen would otherwise swap the problem and empty the answer box
    if (newDiff === difficulty) return;
    // Drawn first, so a draw that fails leaves the difficulty with the problem it belongs to
    const nextP = generateProblem(topicId, newDiff);
    setDifficulty(newDiff);
    saveLastChoice({ difficulty: newDiff });
    setProblem(nextP);
    setNumAnswer('');
    setFracNum('');
    setFracDen('');
    setIsAnswered(false);
    setIsCorrect(null);
    setShowHint(false);
    setShowSolution(false);
    setNotice(null);
  };

  const loadNewProblem = () => {
    const nextP = generateProblem(topicId, difficulty);
    setProblem(nextP);
    setNumAnswer('');
    setFracNum('');
    setFracDen('');
    setIsAnswered(false);
    setIsCorrect(null);
    setShowHint(false);
    setShowSolution(false);
    setNotice(null);
  };

  // The page stays where the last answer was, which can leave the new question behind the sticky menu
  const showQuestion = () => {
    const top = questionRef.current?.getBoundingClientRect().top;
    const menu = menuBottom();
    if (top === undefined || menu === undefined || top >= menu) return;
    window.scrollBy({ top: top - menu - EDGE_GAP });
  };

  const handleNext = (e: React.MouseEvent) => {
    // The first of these buttons takes the place of the check button, so a double press there lands here
    // and would skip the result. detail is 0 for a key press, which is never such a press.
    const isDoublePress = e.timeStamp - lastPressRef.current < DOUBLE_PRESS_MS;
    lastPressRef.current = e.timeStamp;
    if (isDoublePress && e.detail !== 0) return;
    flushSync(loadNewProblem);
    // A tap keeps the focus here so the phone keyboard stays closed
    if (e.detail === 0) answerBoxRef.current?.querySelector('input')?.focus();
    // A picture can take two frames to get its height
    requestAnimationFrame(() => requestAnimationFrame(showQuestion));
  };

  // A held Enter must not skip past the result
  const ignoreRepeat = (e: React.KeyboardEvent) => {
    if (e.repeat) e.preventDefault();
  };

  // What is in the answer box. The box is locked once marked, so this is also what was marked.
  const userAnsStr =
    problem.answerType !== 'fraction'
      ? numAnswer
      : fracDen.trim()
        ? `${fracNum}/${fracDen}`
        : fracNum;

  const handleCheckAnswer = () => {
    if (isAnswered) return;

    const result = checkAnswer(problem, userAnsStr);
    if (result === 'empty') {
      sound.playNotice();
      setNotice('답을 먼저 입력해 주세요!');
      return;
    }
    if (result === 'unreduced') {
      sound.playNotice();
      setNotice(
        isBeforeReducing(problem)
          ? PLAIN_FRACTION_NOTICE
          : '값은 맞았어요! 더 이상 약분되지 않도록 기약분수로 고쳐 보세요.',
      );
      return;
    }
    setNotice(null);
    const correct = result === 'correct';

    setIsAnswered(true);
    setIsCorrect(correct);

    const nextCombo = correct ? combo + 1 : 0;
    setCombo(nextCombo);
    const boosted = correct && boost.remaining > 0;
    const reward = recordProblemResult(topicId, correct, nextCombo);
    const otherBonus =
      (reward.missionCompleted ? DAILY_MISSION_BONUS : 0) + (boosted ? XP_BOOST_STARS : 0);
    const gotComboBonus = reward.bonusStars > otherBonus;
    setComboBonus(gotComboBonus);
    setBoostBonus(boosted);
    setBoost(readBoost());

    if (correct) {
      if (gotComboBonus) sound.playCombo();
      else sound.playCorrect();
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
      });
    } else {
      sound.playWrong();
      addWrongNote({
        id: `wrong_${Date.now()}`,
        problem,
        userAnswer: userAnsStr,
        solvedAt: new Date().toLocaleDateString('ko-KR'),
      });
      setShowSolution(true); // Automatically show solution on wrong answer for learning
    }

    onStatsUpdated();
    onReward(reward);
  };

  const handleAnswerKeyDown = (e: React.KeyboardEvent) => {
    // An Enter that ends a Hangul composition is not a submit; Safari reports it only as keyCode 229
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
    // Otherwise the same key press goes on to click the button that gets the focus after grading
    e.preventDefault();
    if (!e.repeat) handleCheckAnswer();
  };

  const { columns, isAnswerNarrow } = pictureLayout(problem);
  const answerStack = isAnswerNarrow ? STACKED : '';

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
      {/* Top Bar: Subtopic, Difficulty, Scratchpad button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2.5 py-1 rounded-lg">
            {problem.subtopic}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 text-xs font-bold ${DIFFICULTY_BADGE_STYLES[difficulty]}`}
          >
            난이도 {DIFFICULTY_LABELS[difficulty]}
          </span>
          <span className="text-xs text-slate-500">무한 생성 문제</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseBooster}
            disabled={boost.owned === 0}
            title="다음 5문제 동안 정답 별 2배"
            className="flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-xl transition-colors border border-amber-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-amber-50"
          >
            <img
              src={GAME_ASSETS.xpBooster}
              alt=""
              className="h-5 w-5 object-contain"
              draggable={false}
            />
            <span>부스터 사용 ({boost.owned})</span>
          </button>

          <button
            onClick={onToggleScratchPad}
            aria-expanded={isScratchPadOpen}
            className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-colors border border-indigo-200"
          >
            <GameIcon name="uiPencil" />
            <span>{isScratchPadOpen ? '연습장 닫기' : '연습장 열기'}</span>
          </button>

          {/* Difficulty selector */}
          <div
            role="group"
            aria-label="난이도 선택"
            className="flex items-center gap-1 tablet:gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold"
          >
            <span className="px-1 text-slate-700">난이도</span>
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => handleDifficultyChange(d)}
                aria-pressed={difficulty === d}
                aria-label={`${DIFFICULTY_LABELS[d]} 난이도`}
                className={`min-w-10 tablet:min-w-11 rounded-lg px-2 py-1 transition-all ${
                  difficulty === d
                    ? 'bg-white text-indigo-700 shadow-sm font-bold'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                {DIFFICULTY_LABELS[d]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Problem Content */}
      <div className={`space-y-4 ${columns}`} style={questionHeight(problem.question)}>
        {problem.context && (
          <div className="inline-block bg-amber-50 text-amber-800 text-xs font-semibold px-2.5 py-1 rounded-lg border border-amber-200 col-span-full justify-self-start">
            <GameIcon name="quizProblem" className="h-4 w-4" /> {problem.context}
          </div>
        )}

        <h3
          ref={questionRef}
          className="text-lg sm:text-xl font-bold text-slate-800 leading-relaxed"
        >
          <MathText text={problem.question} />
        </h3>

        {problem.visual && <ProblemDiagram visual={problem.visual} />}

        {(boost.remaining > 0 || combo >= 2) && (
          <div className="order-last col-span-full">
            {boost.remaining > 0 && (
              <div className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 text-sm font-extrabold px-3 py-1 rounded-full border border-amber-200 mr-2">
                <img
                  src={GAME_ASSETS.xpBooster}
                  alt=""
                  className="h-5 w-5 object-contain"
                  draggable={false}
                />
                부스터 {boost.remaining}문제 남음
              </div>
            )}

            {combo >= 2 && (
              <div className="inline-block bg-amber-50 text-amber-800 text-sm font-extrabold px-3 py-1 rounded-full border border-amber-200 animate-in fade-in">
                <GameIcon name="quizCombo" /> {combo}연속!
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 space-y-6 pt-2 tablet:lg:pt-0">
          {/* Answer Input Section */}
          <div
            className={`bg-slate-50 p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row tablet:lg:flex-wrap tablet:lg:gap-4 items-center justify-between gap-6 ${answerStack}`}
          >
            <div
              ref={answerBoxRef}
              onKeyDown={handleAnswerKeyDown}
              className="flex flex-col items-start gap-2 w-full sm:w-auto"
            >
              {problem.answerType === 'fraction' ? (
                <span className="text-xs font-bold text-slate-600">내 답안:</span>
              ) : (
                <label htmlFor={answerId} className="text-xs font-bold text-slate-600">
                  내 답안:
                </label>
              )}

              {problem.answerType === 'fraction' ? (
                <div className="flex items-center gap-3">
                  <FractionInput
                    numerator={fracNum}
                    denominator={fracDen}
                    onChangeNumerator={setFracNum}
                    onChangeDenominator={setFracDen}
                    disabled={isAnswered}
                    label="내 답안"
                  />
                  <span className="text-xs text-slate-500">
                    (
                    {isBeforeReducing(problem)
                      ? PLAIN_FRACTION_GUIDE
                      : '기약분수로 적어요. 답이 0이나 자연수면 분자 칸에만!'}
                    )
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <input
                    id={answerId}
                    type="text"
                    inputMode="decimal"
                    value={numAnswer}
                    disabled={isAnswered}
                    onChange={(e) => setNumAnswer(cleanAnswerInput(e.target.value, '.'))}
                    placeholder="정답 입력"
                    className="w-full sm:w-48 text-xl font-bold px-4 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                  />
                </div>
              )}
              {notice && <p className="text-xs font-bold text-amber-700">{notice}</p>}
            </div>

            {/* Action Buttons */}
            <div className="flex shrink-0 items-center gap-3 w-full sm:w-auto justify-end">
              {!isAnswered ? (
                <button
                  onClick={(e) => {
                    lastPressRef.current = e.timeStamp;
                    handleCheckAnswer();
                  }}
                  className="w-full sm:w-auto whitespace-nowrap px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm active:scale-95 transition-all text-base"
                >
                  정답 확인하기! <GameIcon name="uiTarget" />
                </button>
              ) : (
                <button
                  ref={nextButtonRef}
                  onKeyDown={ignoreRepeat}
                  onClick={handleNext}
                  className={NEXT_BUTTON}
                >
                  <span>다음 문제 풀기</span>
                  <GameIcon name="arrowRight" />
                </button>
              )}
            </div>
          </div>

          {/* Result Feedback Banner */}
          {isAnswered && (
            <ResultBanner
              ref={resultRef}
              problem={problem}
              typedAnswer={userAnsStr}
              isCorrect={isCorrect === true}
              comboBonus={comboBonus}
              boostBonus={boostBonus}
              showSolution={showSolution}
              onToggleSolution={() => setShowSolution(!showSolution)}
            />
          )}

          {/* Hint Accordion */}
          {!isAnswered && (
            <div>
              <button
                onClick={() => setShowHint(!showHint)}
                className="text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <GameIcon name="quizHint" className="h-4 w-4" />
                <span>{showHint ? '힌트 숨기기' : '어려운가요? 힌트 보기'}</span>
              </button>

              {showHint && (
                <div
                  ref={hintRef}
                  className="mt-2 p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs sm:text-sm text-amber-900 animate-in fade-in"
                >
                  <MathText text={problem.hint} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Step by Step Solution */}
      {showSolution && (
        <div className="border border-indigo-100 bg-indigo-50/40 rounded-2xl p-5 space-y-3 animate-in fade-in">
          <h4 className="font-bold text-indigo-950 text-sm flex items-center gap-2">
            <GameIcon name="quizSolution" /> 단계별 친절한 풀이 과정:
          </h4>
          <div className="space-y-2">
            {problem.explanations.map((exp, idx) => (
              <div
                key={idx}
                className="bg-white p-3.5 rounded-xl border border-indigo-100 text-xs sm:text-sm space-y-1 shadow-2xs"
              >
                <div className="font-bold text-indigo-700">{exp.title}</div>
                <div className="text-slate-700 leading-relaxed">
                  <MathText text={exp.content} />
                </div>
              </div>
            ))}
          </div>
          {/* The one above is off the screen by the end of a long solution */}
          <div className="flex justify-end">
            <button onKeyDown={ignoreRepeat} onClick={handleNext} className={NEXT_BUTTON}>
              <span>다음 문제 풀기</span>
              <GameIcon name="arrowRight" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
