import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Difficulty, Problem } from '../../types/math';
import { formatAnswer } from '../../utils/answer';
import { sound } from '../../utils/audio';
import confetti from '../../utils/confetti';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { DEFAULT_TOPIC_ID, generateProblem, topicGroupOf } from '../../utils/problemGenerators';
// Aliased: biome treats a `use`-prefixed call as a React hook (useHookAtTopLevel).
import { consumePowerUp, type RewardResult, recordTimeAttack } from '../../utils/storage';
import { GameIcon } from '../GameIcon';
import { GradeButtons, type TopicGroup } from '../GradeButtons';
import { MathText } from '../MathText';
import { GameProblem } from './GameProblem';
import { PowerUpButton } from './PowerUpButton';
import { useSaveOnLeave } from './useSaveOnLeave';

const DURATION = 60;
const TIME_CHARGE_SECONDS = 10;
const COUNTDOWN_SECONDS = 5;

function randomProblem({ topics }: TopicGroup): Problem {
  const topic = topics[Math.floor(Math.random() * topics.length)];
  const difficulty: Difficulty = Math.random() < 0.5 ? 'easy' : 'medium';
  return generateProblem(topic.id, difficulty);
}

interface TimeAttackProps {
  best: number;
  timeCharges: number;
  onReward: (r: RewardResult) => void;
  onStatsChanged: () => void;
}

type Phase = 'ready' | 'playing' | 'done';
type Feedback = { correct: boolean; answer: string };

// How the last answer went. It lies right over the next problem, so a wrong answer says whose answer it gives.
export const AnswerFeedback: React.FC<{ feedback: Feedback }> = ({ feedback }) => (
  <div
    role="status"
    className={`text-sm font-bold px-3 py-2 rounded-2xl ${
      feedback.correct
        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
        : 'bg-rose-50 text-rose-900 border border-rose-200'
    }`}
  >
    {feedback.correct ? (
      <>
        <GameIcon name="uiCorrect" /> 정답!
      </>
    ) : (
      <>
        <GameIcon name="uiCross" />{' '}
        <MathText text={`아쉬워요! 앞 문제의 정답은 ${feedback.answer}`} />
      </>
    )}
  </div>
);

// Saves the right answers of a game that is left in the middle, and empties their count, so that leaving
// twice (the page goes, then the screen with it) saves them once. Says whether there was anything to save.
export function saveLeftGame(unsaved: { current: number }): boolean {
  if (unsaved.current === 0) return false;
  recordTimeAttack(unsaved.current);
  unsaved.current = 0;
  return true;
}

export const TimeAttack: React.FC<TimeAttackProps> = ({
  best,
  timeCharges,
  onReward,
  onStatsChanged,
}) => {
  const [phase, setPhase] = useState<Phase>('ready');
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [group, setGroup] = useState<TopicGroup>(() => topicGroupOf(DEFAULT_TOPIC_ID));
  const [problem, setProblem] = useState<Problem>(() => randomProblem(group));
  const [correctCount, setCorrectCount] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [result, setResult] = useState<(RewardResult & { isNewBest: boolean }) | null>(null);
  const endAtRef = useRef(0);
  const unsavedRef = useRef(0); // right answers of the game being played, 0 again once they are saved
  const problemBoxRef = useRef<HTMLDivElement>(null);
  const secondsLeft = Math.ceil(timeLeft);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft(Math.max(0, (endAtRef.current - Date.now()) / 1000));
    }, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing' || timeLeft > 0) return;
    setPhase('done');
    unsavedRef.current = 0;
    const r = recordTimeAttack(correctCount);
    setResult(r);
    onReward(r);
    if (r.isNewBest && correctCount > 0) {
      sound.playFanfare();
      confetti({ particleCount: 150, spread: 90, origin: { y: 0.6 } });
    } else {
      sound.playFinish();
    }
  }, [phase, timeLeft, correctCount, onReward]);

  // Leaving in the middle of a game, by the menu or with the page (a reload, a closed tab), saves what was
  // right so far, without its end sound and celebration. The game ends there. A page that the browser
  // brings back as it was left would otherwise run out of time and save the same answers again with its
  // score, and a saved part cannot grow into a best record later, which only a whole score can set.
  useSaveOnLeave(() => {
    if (phase === 'playing') setPhase('ready');
    if (saveLeftGame(unsavedRef)) onStatsChanged();
  });

  // Keyed on the shown second, not on timeLeft, so the 100ms ticks play it once per second.
  useEffect(() => {
    if (phase === 'playing' && secondsLeft >= 1 && secondsLeft <= COUNTDOWN_SECONDS) {
      sound.playCountdown();
    }
  }, [phase, secondsLeft]);

  const start = () => {
    sound.wake(); // the countdown may be the first sound
    setProblem(randomProblem(group));
    setCorrectCount(0);
    unsavedRef.current = 0;
    setSolvedCount(0);
    setFeedback(null);
    setResult(null);
    setTimeLeft(DURATION);
    endAtRef.current = Date.now() + DURATION * 1000;
    setPhase('playing');
  };

  const handleTimeCharge = () => {
    if (timeLeft <= 0 || !consumePowerUp('time_charge')) return;
    sound.playItem();
    endAtRef.current += TIME_CHARGE_SECONDS * 1000;
    setTimeLeft(Math.max(0, (endAtRef.current - Date.now()) / 1000));
    onStatsChanged();
    problemBoxRef.current?.querySelector('input')?.focus();
  };

  const handleAnswered = (correct: boolean) => {
    if (correct) {
      sound.playCorrect();
      setCorrectCount((c) => c + 1);
      unsavedRef.current += 1;
    } else {
      sound.playWrong();
    }
    setSolvedCount((c) => c + 1);
    setFeedback({ correct, answer: formatAnswer(problem) });
    setProblem(randomProblem(group));
  };

  if (phase === 'ready') {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center space-y-4">
        <img
          src={GAME_ASSETS.gameTime}
          alt=""
          className="mx-auto h-24 w-24 object-contain"
          draggable={false}
        />
        <h3 className="text-2xl font-black text-slate-800">60초 타임어택</h3>
        <p className="text-sm text-slate-600">
          60초 동안 고른 학년의 여러 단원 문제를 최대한 많이 맞혀 보세요!
          <br />
          맞힌 문제 하나마다 <GameIcon name="uiStar" /> 1개를 받아요.
        </p>
        <div className="inline-block bg-amber-50 border border-amber-200 text-amber-800 font-bold px-4 py-2 rounded-full">
          <GameIcon name="iconBest" /> 최고 기록: {best}문제
        </div>
        <div className="flex justify-center">
          <GradeButtons group={group} onChange={setGroup} />
        </div>
        <div>
          <button
            type="button"
            onClick={start}
            className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-lg rounded-xl shadow-sm active:scale-95 transition-all"
          >
            시작하기! <GameIcon name="uiRocket" />
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-center space-y-4">
        <GameIcon
          name={result?.isNewBest && correctCount > 0 ? 'resultBest' : 'resultTimeout'}
          className="h-28 w-28"
        />
        <h3 className="text-2xl font-black text-slate-800">시간 끝!</h3>
        {result?.isNewBest && correctCount > 0 && (
          <div className="text-xl font-black text-rose-700">
            <GameIcon name="uiParty" className="h-7 w-7" /> 신기록!
          </div>
        )}
        <p className="text-lg text-slate-700">
          {solvedCount}문제 중 <strong className="text-indigo-600">{correctCount}문제</strong>{' '}
          맞혔어요!
        </p>
        <p className="text-sm text-slate-600">
          받은 별: <GameIcon name="uiStar" /> {correctCount + (result?.bonusStars ?? 0)} · 최고
          기록: {Math.max(best, correctCount)}문제
        </p>
        <button
          type="button"
          onClick={start}
          className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-lg rounded-xl shadow-sm active:scale-95 transition-all"
        >
          다시 하기 <GameIcon name="uiRedo" />
        </button>
      </div>
    );
  }

  const percent = Math.min(100, (timeLeft / DURATION) * 100);
  const timeColor = timeLeft <= 10 ? 'text-rose-700' : 'text-slate-700';
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-200 space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
          <span className={timeColor}>
            <GameIcon name="iconTimer" /> {secondsLeft}초
          </span>
          <PowerUpButton
            id="time_charge"
            label={`+${TIME_CHARGE_SECONDS}초`}
            count={timeCharges}
            onUse={handleTimeCharge}
            disabled={timeLeft <= 0}
          />
          <span className="text-indigo-600">
            <GameIcon name="iconCorrect" /> {correctCount}문제
          </span>
        </div>
        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-100 ${
              timeLeft <= 10 ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Keyed so that every answer is a new message to a screen reader, even after the same result */}
      {feedback && <AnswerFeedback key={solvedCount} feedback={feedback} />}

      <div ref={problemBoxRef}>
        <GameProblem
          key={problem.id}
          problem={problem}
          onAnswered={handleAnswered}
          compact
          status={
            // The time at the top scrolls away when a touch keyboard opens
            <p aria-hidden className={`hidden text-sm font-bold pointer-coarse:block ${timeColor}`}>
              <GameIcon name="iconTimer" /> {secondsLeft}초
            </p>
          }
        />
      </div>
    </div>
  );
};
