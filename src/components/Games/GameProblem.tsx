import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Problem } from '../../types/math';
import {
  checkAnswer,
  cleanAnswerInput,
  isBeforeReducing,
  PLAIN_FRACTION_GUIDE,
  PLAIN_FRACTION_NOTICE,
} from '../../utils/answer';
import { sound } from '../../utils/audio';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';
import { FractionInput } from '../Quiz/FractionInput';
import { ProblemDiagram } from '../Quiz/ProblemDiagram';
import { pictureLayout } from '../Quiz/pictureLayout';

interface GameProblemProps {
  problem: Problem;
  onAnswered: (correct: boolean) => void;
  compact?: boolean;
  disabled?: boolean;
  // Shown right above the answer box, the one place still in sight over a phone keyboard
  status?: React.ReactNode;
}

// Render with key={problem.id} so the inputs reset for every new problem.
export const GameProblem: React.FC<GameProblemProps> = ({
  problem,
  onAnswered,
  compact = false,
  disabled = false,
  status,
}) => {
  const [numAnswer, setNumAnswer] = useState('');
  const [fracNum, setFracNum] = useState('');
  const [fracDen, setFracDen] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (disabled) return;
    answerRef.current?.querySelector('input')?.focus();
    // The focus brings only the first input in sight, not the denominator or the status, nor clear of the menu
    answerRef.current?.scrollIntoView({ block: 'nearest' });
  }, [disabled]);

  const handleSubmit = () => {
    if (disabled) return;
    const input =
      problem.answerType !== 'fraction'
        ? numAnswer
        : fracDen.trim()
          ? `${fracNum}/${fracDen}`
          : fracNum;
    const result = checkAnswer(problem, input);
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
          : '값은 맞았어요! 기약분수로 고쳐 보세요.',
      );
      return;
    }
    setNotice(null);
    onAnswered(result === 'correct');
  };

  const spacing = compact ? 'space-y-3' : 'space-y-4';

  return (
    <div className={`${spacing} ${pictureLayout(problem).columns}`}>
      {problem.context && (
        <div className="inline-block bg-amber-50 text-amber-800 text-xs font-semibold px-2.5 py-1 rounded-lg border border-amber-200 col-span-full justify-self-start">
          <GameIcon name="iconContext" className="h-4 w-4" /> {problem.context}
        </div>
      )}
      <h3
        className={`font-bold text-slate-800 leading-relaxed ${compact ? 'text-base sm:text-lg tablet:text-xl' : 'text-lg sm:text-xl'}`}
      >
        <MathText text={problem.question} />
      </h3>
      {problem.visual && <ProblemDiagram visual={problem.visual} />}

      {/* The scroll margins keep it clear of the sticky menu and off the edge of a phone keyboard */}
      <div
        ref={answerRef}
        className={`min-w-0 scroll-mt-36 scroll-mb-3 lg:scroll-mt-20 ${spacing}`}
      >
        {status}
        <div
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSubmit();
          }}
          className="flex flex-wrap items-center gap-3"
        >
          {problem.answerType === 'fraction' ? (
            // Its two boxes say 분자 and 분모; the group says what they are for
            <div role="group" aria-label="답" className="inline-flex">
              <FractionInput
                numerator={fracNum}
                denominator={fracDen}
                onChangeNumerator={setFracNum}
                onChangeDenominator={setFracDen}
                disabled={disabled}
              />
            </div>
          ) : (
            <input
              type="text"
              inputMode="decimal"
              aria-label="답"
              value={numAnswer}
              disabled={disabled}
              onChange={(e) => setNumAnswer(cleanAnswerInput(e.target.value, '.'))}
              placeholder="정답 입력"
              className="w-40 sm:w-48 text-xl font-bold px-4 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
            />
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={disabled}
            className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm active:scale-95 transition-all disabled:opacity-50"
          >
            확인 <GameIcon name="uiTarget" />
          </button>
        </div>
        {problem.answerType === 'fraction' && (
          <p className="text-xs text-slate-500">
            {isBeforeReducing(problem)
              ? PLAIN_FRACTION_GUIDE
              : '기약분수로 적어요. 답이 0이나 자연수면 분자 칸에만!'}
          </p>
        )}
        {notice && (
          <p role="status" className="text-xs font-bold text-amber-700">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
};
