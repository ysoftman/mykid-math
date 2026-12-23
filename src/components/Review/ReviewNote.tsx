import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { WrongNoteItem } from '../../types/math';
import {
  checkAnswer,
  cleanAnswerInput,
  formatAnswer,
  isBeforeReducing,
  PLAIN_FRACTION_NOTICE,
} from '../../utils/answer';
import { sound } from '../../utils/audio';
import confetti from '../../utils/confetti';
import {
  getWrongNotes,
  type RewardResult,
  recordWrongConquered,
  removeWrongNote,
} from '../../utils/storage';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';
import { ProblemDiagram } from '../Quiz/ProblemDiagram';

type FeedbackTone = 'correct' | 'wrong' | 'notice';

const FEEDBACK_STYLES: Record<FeedbackTone, string> = {
  correct: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  wrong: 'bg-rose-50 border-rose-200 text-rose-900',
  notice: 'bg-amber-50 border-amber-200 text-amber-900',
};

interface ReviewNoteProps {
  onClose: () => void;
  onRefreshStats: () => void;
  onReward: (r: RewardResult) => void;
}

export const ReviewNote: React.FC<ReviewNoteProps> = ({ onClose, onRefreshStats, onReward }) => {
  const [notes, setNotes] = useState<WrongNoteItem[]>(getWrongNotes());
  const [retryId, setRetryId] = useState<string | null>(null);
  const [retryInput, setRetryInput] = useState<string>('');
  const [retryFeedback, setRetryFeedback] = useState<React.ReactNode>(null);
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>('notice');
  const [expandedExplanationId, setExpandedExplanationId] = useState<string | null>(null);
  const [isConquering, setIsConquering] = useState<boolean>(false);
  const conquerTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(conquerTimerRef.current), []);

  const handleRetrySubmit = (item: WrongNoteItem) => {
    if (isConquering) return;
    const p = item.problem;
    const result = checkAnswer(p, retryInput);
    if (result === 'empty') {
      sound.playNotice();
      setFeedbackTone('notice');
      setRetryFeedback('답을 먼저 입력해 주세요!');
      return;
    }
    if (result === 'unreduced') {
      sound.playNotice();
      setFeedbackTone('notice');
      setRetryFeedback(
        isBeforeReducing(p) ? PLAIN_FRACTION_NOTICE : '값은 맞았어요! 기약분수로 약분해 보세요.',
      );
      return;
    }

    if (result === 'correct') {
      sound.playCorrect();
      confetti({ particleCount: 60, spread: 50 });
      setIsConquering(true);
      // Saved together at once, so leaving or reloading cannot give the star twice. Only the screen waits.
      removeWrongNote(p.id);
      const reward = recordWrongConquered();
      onRefreshStats();
      setFeedbackTone('correct');
      setRetryFeedback(
        <>
          <GameIcon name="uiParty" className="h-4 w-4" /> 완벽해요! 오답을 완전히 정복했습니다! +1
          <GameIcon name="uiStar" className="h-4 w-4" />
        </>,
      );
      conquerTimerRef.current = setTimeout(() => {
        setNotes(getWrongNotes());
        // Another note may have been opened meanwhile, so close only this one
        setRetryId((id) => (id === item.id ? null : id));
        setIsConquering(false);
        onReward(reward);
      }, 1200);
    } else {
      sound.playWrong();
      setFeedbackTone('wrong');
      setRetryFeedback('아직 정답이 아니에요.');
    }
  };

  const handleDeleteItem = (problemId: string) => {
    sound.playPop();
    removeWrongNote(problemId);
    setNotes(getWrongNotes());
    onRefreshStats();
  };

  return (
    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <GameIcon name="tabReview" className="h-10 w-10" />
          <div>
            <h3 className="text-xl font-bold text-slate-800">오답 복습 노트</h3>
            <p className="text-xs text-slate-500">
              틀렸던 문제를 다시 풀어보며 내 것으로 만들어요!
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            sound.playPop();
            onClose();
          }}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
        >
          돌아가기
        </button>
      </div>

      {notes.length === 0 ? (
        <div className="text-center py-12 space-y-3">
          <GameIcon name="resultReviewEmpty" className="h-24 w-24" />
          <h4 className="text-lg font-bold text-slate-700">오답 노트가 비어있어요!</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            문제를 풀다가 틀리면 이곳에 차곡차곡 쌓여요. 언제든 다시 풀어보며 복습할 수 있습니다!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-xs font-semibold text-slate-500">
            총 <strong className="text-rose-700">{notes.length}개</strong>의 복습할 문제가 있습니다.
          </div>

          {notes.map((item) => {
            const isRetrying = retryId === item.id;
            const isExpanded = expandedExplanationId === item.id;

            return (
              <div
                key={item.id}
                className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2 py-0.5 rounded-lg">
                      {item.problem.subtopic}
                    </span>
                    <span className="text-xs text-slate-500">{item.solvedAt} 풀이</span>
                  </div>

                  <button
                    onClick={() => handleDeleteItem(item.problem.id)}
                    className="text-slate-600 hover:text-rose-700 text-xs transition-colors"
                    title="오답 노트에서 삭제"
                  >
                    삭제 <GameIcon name="uiCross" className="h-4 w-4" />
                  </button>
                </div>

                <div className="font-bold text-slate-800 text-sm sm:text-base tablet:text-xl tablet:leading-relaxed">
                  <MathText text={item.problem.question} />
                </div>
                {item.problem.visual && <ProblemDiagram visual={item.problem.visual} />}

                <div className="text-xs bg-white p-3 rounded-xl border border-slate-200">
                  <span className="text-slate-600">내가 적은 오답: </span>
                  <strong className="text-rose-700 font-mono break-all">
                    <MathText text={item.userAnswer || '미입력'} />
                  </strong>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() => {
                      sound.playPop();
                      setExpandedExplanationId(isExpanded ? null : item.id);
                    }}
                    className="text-xs font-bold text-indigo-700 hover:underline"
                  >
                    {isExpanded ? '접기 ▲' : '해설 다시보기 ▼'}
                  </button>

                  {!isRetrying ? (
                    <button
                      onClick={() => {
                        sound.playPop();
                        setRetryId(item.id);
                        setRetryInput('');
                        setRetryFeedback(null);
                      }}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                    >
                      다시 풀기 <GameIcon name="uiTarget" className="h-4 w-4" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode={item.problem.answerType === 'fraction' ? undefined : 'decimal'}
                        value={retryInput}
                        placeholder={
                          item.problem.answerType === 'fraction' ? '예: 3/4' : '정답 입력'
                        }
                        onChange={(e) =>
                          setRetryInput(
                            cleanAnswerInput(
                              e.target.value,
                              item.problem.answerType === 'fraction' ? '/' : '.',
                            ),
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRetrySubmit(item);
                        }}
                        className="w-28 px-2 py-1 text-xs tablet:w-36 tablet:text-sm border border-indigo-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
                      />
                      <button
                        onClick={() => handleRetrySubmit(item)}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                      >
                        확인
                      </button>
                      <button
                        onClick={() => setRetryId(null)}
                        className="px-2 py-1 text-slate-600 hover:text-slate-800 text-xs rounded-xl"
                      >
                        취소
                      </button>
                    </div>
                  )}
                </div>

                {isRetrying && retryFeedback && (
                  <div
                    className={`text-xs font-bold p-2 border rounded-xl ${FEEDBACK_STYLES[feedbackTone]}`}
                  >
                    {retryFeedback}
                    {/* Chosen while drawing, so it follows the explanation being opened or folded */}
                    {feedbackTone === 'wrong' &&
                      (isExpanded
                        ? ' 아래 풀이를 다시 읽어보세요!'
                        : ' 해설 다시보기를 눌러 풀이를 읽어보세요!')}
                  </div>
                )}

                {/* Expanded Explanations. The answer stays in here so a retry cannot just copy it */}
                {isExpanded && (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="bg-white p-3 rounded-xl border border-slate-200 text-xs">
                      <span className="text-slate-600">정답: </span>
                      <strong className="text-indigo-600 font-mono">
                        <MathText text={formatAnswer(item.problem)} />
                      </strong>
                    </div>
                    {item.problem.explanations.map((exp, idx) => (
                      <div
                        key={idx}
                        className="bg-white p-3 rounded-xl border border-slate-200 text-xs space-y-0.5"
                      >
                        <div className="font-bold text-indigo-600">{exp.title}</div>
                        <div className="text-slate-700">
                          <MathText text={exp.content} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
