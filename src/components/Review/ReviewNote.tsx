import type React from 'react';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Problem, TopicId, WrongNoteItem } from '../../types/math';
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
import { TOPICS, topicGroupOf } from '../../utils/problemGenerators';
import {
  EDGE_GAP,
  hiddenBelow,
  menuBottom,
  type ScreenBottom,
  viewportBottom,
} from '../../utils/screenBottom';
import {
  getWrongNotes,
  type RewardResult,
  recordWrongConquered,
  removeWrongNote,
} from '../../utils/storage';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';
import { FractionInput } from '../Quiz/FractionInput';
import { ProblemDiagram } from '../Quiz/ProblemDiagram';

type FeedbackTone = 'correct' | 'wrong' | 'notice';

const FEEDBACK_STYLES: Record<FeedbackTone, string> = {
  correct: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  wrong: 'bg-rose-50 border-rose-200 text-rose-900',
  notice: 'bg-amber-50 border-amber-200 text-amber-900',
};

// addWrongNote in storage.ts keeps this many and drops the oldest one without a word
const WRONG_NOTES_LIMIT = 50;

// Presses closer together than this count as one, like a double click
const DOUBLE_PRESS_MS = 500;

// How long "정말 지울까요?" waits before the delete button comes back
const DELETE_CONFIRM_MS = 5000;

// Notes saved without a unit, or with one that no longer exists
const OTHER = 'other';
export type TopicKey = TopicId | typeof OTHER;

export interface TopicCount {
  key: TopicKey;
  title: string;
  count: number;
}

const TOPIC_BY_ID = new Map(TOPICS.map((t) => [t.id, t]));
const topicKeyOf = (item: WrongNoteItem): TopicKey =>
  TOPIC_BY_ID.has(item.problem.topicId) ? item.problem.topicId : OTHER;

// Units that have notes, in the order they are taught
export function countByTopic(notes: WrongNoteItem[]): TopicCount[] {
  const counts = new Map<TopicKey, number>();
  for (const note of notes) {
    const key = topicKeyOf(note);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const groups: TopicCount[] = [];
  for (const { id, title } of TOPICS) {
    const count = counts.get(id);
    if (count) groups.push({ key: id, title, count });
  }
  const other = counts.get(OTHER);
  if (other) groups.push({ key: OTHER, title: '기타', count: other });
  return groups;
}

// Every unit again once the chosen one has no notes left, so the list is never left empty
export const shownTopic = (chosen: TopicKey | null, groups: TopicCount[]): TopicKey | null =>
  groups.some((g) => g.key === chosen) ? chosen : null;

export const notesOfTopic = (notes: WrongNoteItem[], topic: TopicKey | null) =>
  topic === null ? notes : notes.filter((note) => topicKeyOf(note) === topic);

// A press that came with the one at `since`, such as the second half of a double tap. A key press has detail 0
export const isSamePress = (e: { timeStamp: number; detail: number }, since: number) =>
  e.detail !== 0 && e.timeStamp - since < DOUBLE_PRESS_MS;

// Takes the note of a problem out and gives its star. Nothing when the note is already gone from what is
// saved, as after the same note was conquered in another tab, whose list here still shows it.
export function conquerNote(problemId: string): RewardResult | null {
  if (!getWrongNotes().some((note) => note.problem.id === problemId)) return null;
  removeWrongNote(problemId);
  return recordWrongConquered();
}

// How far the page goes once the answer boxes of a retry are open, down the page when above zero. `hidden` is
// how far the boxes reach below the screen and `room` how far the question stands under the menu; both are
// below zero the other way round. The boxes come first. The first line of the question shows too where
// both fit, and as much of the problem as fits where its picture is too tall.
export const retryScroll = (hidden: number, room: number) =>
  hidden > 0 ? hidden : Math.min(0, Math.max(room, hidden));

interface TopicFilterProps {
  groups: TopicCount[];
  total: number;
  active: TopicKey | null;
  onChange: (topic: TopicKey | null) => void;
}

export const TopicFilter: React.FC<TopicFilterProps> = ({ groups, total, active, onChange }) => (
  <div role="group" aria-label="단원별로 보기" className="flex flex-wrap gap-2">
    {[{ key: null, title: '전체', count: total }, ...groups].map(({ key, title, count }) => {
      const isActive = key === active;
      return (
        <button
          key={key ?? 'all'}
          type="button"
          aria-pressed={isActive}
          onClick={() => onChange(key)}
          className={`rounded-xl border px-3 py-1.5 text-left text-xs font-bold transition-colors ${
            isActive
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          {title} <span className={isActive ? 'text-indigo-100' : 'text-rose-700'}>{count}</span>
        </button>
      );
    })}
  </div>
);

interface DeleteControlProps {
  isConfirming: boolean;
  onAsk: () => void;
  onDelete: () => void;
  onCancel: () => void;
}

// Deleting takes two presses. The question goes away by itself after a while or on a press anywhere else
export const DeleteControl: React.FC<DeleteControlProps> = ({
  isConfirming,
  onAsk,
  onDelete,
  onCancel,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const askedAtRef = useRef(0);
  const wasConfirmingRef = useRef(isConfirming);
  const questionId = useId();
  const cancel = useEffectEvent(onCancel);

  useEffect(() => {
    if (!isConfirming) return;
    const timer = setTimeout(() => cancel(), DELETE_CONFIRM_MS);
    const onClick = (e: MouseEvent) => {
      if (boxRef.current?.contains(e.target as Node) || isSamePress(e, askedAtRef.current)) return;
      cancel();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    // Capturing, to hear a press on the delete button of another card before that card opens its own question
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isConfirming]);

  // The button that was pressed is gone either way, and the keyboard focus with it
  useEffect(() => {
    if (isConfirming === wasConfirmingRef.current) return;
    wasConfirmingRef.current = isConfirming;
    const buttons = boxRef.current?.querySelectorAll('button');
    if (!buttons) return;
    // Without scrolling: the question can close by itself while the child is reading another card
    if (isConfirming) buttons[buttons.length - 1].focus({ preventScroll: true });
    else if (document.activeElement === document.body) buttons[0].focus({ preventScroll: true });
  }, [isConfirming]);

  return (
    <div ref={boxRef} className="ml-auto">
      {isConfirming ? (
        <div
          role="group"
          aria-labelledby={questionId}
          className="flex flex-wrap items-center justify-end gap-2"
        >
          <span id={questionId} className="text-xs font-bold text-rose-700">
            정말 지울까요?
          </span>
          <button
            type="button"
            onClick={(e) => {
              if (!isSamePress(e, askedAtRef.current)) onDelete();
            }}
            className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-700"
          >
            지우기
          </button>
          {/* Last, where the delete button was, so a double tap there deletes nothing */}
          <button
            type="button"
            onClick={(e) => {
              if (!isSamePress(e, askedAtRef.current)) onCancel();
            }}
            className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-300"
          >
            그만두기
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            askedAtRef.current = e.timeStamp;
            onAsk();
          }}
          className="text-slate-600 hover:text-rose-700 text-xs transition-colors"
          title="오답 노트에서 삭제"
        >
          삭제 <GameIcon name="uiCross" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

interface RetryBoxProps {
  problem: Problem;
  disabled?: boolean;
  // What is said about the answer that was checked
  feedback?: React.ReactNode;
  onSubmit: (answer: string) => void;
  onCancel: () => void;
}

// The answer boxes of the quiz: 분자 and 분모 for a fraction, a number pad for everything else
export const RetryBox: React.FC<RetryBoxProps> = ({
  problem,
  disabled = false,
  feedback,
  onSubmit,
  onCancel,
}) => {
  const [numAnswer, setNumAnswer] = useState<string>('');
  const [fracNum, setFracNum] = useState<string>('');
  const [fracDen, setFracDen] = useState<string>('');
  const isFraction = problem.answerType === 'fraction';

  const submit = () =>
    onSubmit(!isFraction ? numAnswer : fracDen.trim() ? `${fracNum}/${fracDen}` : fracNum);

  return (
    <div className="@container">
      <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-3">
        <div className="text-xs font-bold text-slate-600">내 답안:</div>
        <div className="flex flex-wrap items-center gap-3">
          <div
            onKeyDown={(e) => {
              // An Enter that ends a Hangul composition is not a submit; Safari reports it only as keyCode 229
              if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              if (!e.repeat) submit();
            }}
          >
            {isFraction ? (
              <FractionInput
                numerator={fracNum}
                denominator={fracDen}
                onChangeNumerator={setFracNum}
                onChangeDenominator={setFracDen}
                disabled={disabled}
              />
            ) : (
              <input
                type="text"
                inputMode="decimal"
                aria-label="내 답안"
                value={numAnswer}
                disabled={disabled}
                onChange={(e) => setNumAnswer(cleanAnswerInput(e.target.value, '.'))}
                placeholder="정답 입력"
                className="w-40 sm:w-48 text-xl font-bold px-4 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
              />
            )}
          </div>
          {/* Kept together, so a narrow screen never leaves 취소 alone on a line of its own */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={disabled}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm active:scale-95 transition-all disabled:opacity-50"
            >
              확인 <GameIcon name="uiTarget" />
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={disabled}
              className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition-colors disabled:opacity-50"
            >
              취소
            </button>
          </div>
          {/* On a wide card it goes beside the buttons, where it takes no room from the question above the
              open pad. It has no height of its own, so a second line never pushes the boxes and buttons. */}
          {feedback && (
            <div className="hidden h-0 min-w-0 flex-1 items-center @2xl:flex">{feedback}</div>
          )}
        </div>
        {isFraction && (
          <p className="text-xs text-slate-500">
            {isBeforeReducing(problem)
              ? PLAIN_FRACTION_GUIDE
              : '기약분수로 적어요. 답이 0이나 자연수면 분자 칸에만!'}
          </p>
        )}
      </div>
      {/* The same words under the boxes of a card too narrow for that. The stylesheet shows one of the two. */}
      {feedback && <div className="mt-4 @2xl:hidden">{feedback}</div>}
    </div>
  );
};

interface NoteProblemProps {
  item: WrongNoteItem;
  questionRef?: React.Ref<HTMLDivElement>;
  retry?: React.ReactNode;
}

// The problem of a card and the answer that was wrong. A retry is typed right under the problem, as in the
// quiz, so both show together in what little of the page the open pad leaves.
export const NoteProblem: React.FC<NoteProblemProps> = ({ item, questionRef, retry }) => (
  <>
    <div
      ref={questionRef}
      className="font-bold text-slate-800 text-sm sm:text-base tablet:text-xl tablet:leading-relaxed"
    >
      <MathText text={item.problem.question} />
    </div>
    {item.problem.visual && <ProblemDiagram visual={item.problem.visual} />}

    {retry}

    <div className="text-xs bg-white p-3 rounded-xl border border-slate-200">
      <span className="text-slate-600">내가 적은 오답: </span>
      <strong className="text-rose-700 font-mono break-all">
        <MathText text={item.userAnswer || '미입력'} />
      </strong>
    </div>
  </>
);

interface ReviewNoteProps {
  onClose: () => void;
  onRefreshStats: () => void;
  onReward: (r: RewardResult) => void;
  getScreenBottom?: ScreenBottom;
}

export const ReviewNote: React.FC<ReviewNoteProps> = ({
  onClose,
  onRefreshStats,
  onReward,
  getScreenBottom = viewportBottom,
}) => {
  const [notes, setNotes] = useState<WrongNoteItem[]>(getWrongNotes());
  const [topicFilter, setTopicFilter] = useState<TopicKey | null>(null);
  const [retryId, setRetryId] = useState<string | null>(null);
  const [retryFeedback, setRetryFeedback] = useState<React.ReactNode>(null);
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>('notice');
  const [expandedExplanationId, setExpandedExplanationId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [conqueringId, setConqueringId] = useState<string | null>(null);
  const conquerTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const retryBoxRef = useRef<HTMLDivElement>(null);
  const retryQuestionRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(conquerTimerRef.current), []);

  // On a narrow card what is said about an answer comes in under the boxes, which often stand right above
  // the open pad
  useEffect(() => {
    if (!retryFeedback) return;
    const top = hiddenBelow(retryBoxRef.current, getScreenBottom);
    if (top > 0) window.scrollBy({ top });
  }, [retryFeedback, getScreenBottom]);

  const groups = countByTopic(notes);
  const topic = shownTopic(topicFilter, groups);

  const handleStartRetry = (item: WrongNoteItem, button: HTMLElement) => {
    const card = button.closest('[data-note]');
    const cardTop = card?.getBoundingClientRect().top;
    // Drawn at once, so the focus is still part of the tap. A tablet opens its keyboard only then
    flushSync(() => {
      setRetryId(item.id);
      setRetryFeedback(null);
    });
    // A retry left open in a card above closes now, which would take this card up the screen with it
    if (card && cardTop !== undefined) {
      window.scrollBy({ top: card.getBoundingClientRect().top - cardTop });
    }
    retryBoxRef.current?.querySelector('input')?.focus();
    // The focus brings only the first box in sight, not the check button under it on a narrow screen
    retryBoxRef.current?.scrollIntoView({ block: 'nearest' });
    // Neither knows of what lies over the page: the open pad below, and the menu over the question
    const question = retryQuestionRef.current?.getBoundingClientRect();
    const menu = menuBottom();
    if (!question || menu === undefined) return;
    const top = retryScroll(
      hiddenBelow(retryBoxRef.current, getScreenBottom),
      question.top - menu - EDGE_GAP,
    );
    if (top !== 0) window.scrollBy({ top });
  };

  const handleRetrySubmit = (item: WrongNoteItem, answer: string) => {
    if (conqueringId !== null) return;
    const p = item.problem;
    const result = checkAnswer(p, answer);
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
      setConqueringId(item.id);
      // Saved together at once, so leaving or reloading cannot give the star twice. Only the screen waits.
      const reward = conquerNote(p.id);
      onRefreshStats();
      setFeedbackTone('correct');
      if (reward) {
        confetti({ particleCount: 60, spread: 50 });
        setRetryFeedback(
          <>
            <GameIcon name="uiParty" className="h-4 w-4" /> 완벽해요! 오답을 완전히 정복했습니다! +1
            <GameIcon name="uiStar" className="h-4 w-4" />
          </>,
        );
      } else {
        setRetryFeedback('정답이에요! 이미 오답 노트에서 빠진 문제라서 별은 그대로예요.');
      }
      conquerTimerRef.current = setTimeout(() => {
        setNotes(getWrongNotes());
        // Another note may have been opened meanwhile, so close only this one
        setRetryId((id) => (id === item.id ? null : id));
        setConqueringId(null);
        if (reward) onReward(reward);
      }, 1200);
    } else {
      sound.playWrong();
      setFeedbackTone('wrong');
      setRetryFeedback('아직 정답이 아니에요.');
    }
  };

  const handleDeleteItem = (item: WrongNoteItem) => {
    removeWrongNote(item.problem.id);
    setNotes(getWrongNotes());
    setConfirmDeleteId(null);
    setRetryId((id) => (id === item.id ? null : id));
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
          onClick={() => onClose()}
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
            총 <strong className="text-rose-700">{notes.length}개</strong>의 복습할 문제가 있습니다.{' '}
            <span className="font-normal">
              오답 노트는 최근 {WRONG_NOTES_LIMIT}개까지 보관해요.
            </span>
          </div>

          {groups.length > 1 && (
            <TopicFilter
              groups={groups}
              total={notes.length}
              active={topic}
              onChange={setTopicFilter}
            />
          )}

          {notesOfTopic(notes, topic).map((item) => {
            const isRetrying = retryId === item.id;
            const isExpanded = expandedExplanationId === item.id;
            const unit = TOPIC_BY_ID.get(item.problem.topicId);

            return (
              <div
                key={item.id}
                data-note
                className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <div className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-2">
                    {unit && (
                      <span className="bg-slate-200 text-slate-700 text-xs font-bold px-2 py-0.5 rounded-lg">
                        {topicGroupOf(unit.id).title} {unit.title}
                      </span>
                    )}
                    <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2 py-0.5 rounded-lg">
                      {item.problem.subtopic}
                    </span>
                    <span className="text-xs text-slate-500">{item.solvedAt} 풀이</span>
                  </div>

                  <DeleteControl
                    isConfirming={confirmDeleteId === item.id}
                    onAsk={() => setConfirmDeleteId(item.id)}
                    onDelete={() => handleDeleteItem(item)}
                    onCancel={() => setConfirmDeleteId((id) => (id === item.id ? null : id))}
                  />
                </div>

                <NoteProblem
                  item={item}
                  questionRef={isRetrying ? retryQuestionRef : undefined}
                  retry={
                    isRetrying && (
                      <div ref={retryBoxRef} className="scroll-mb-3">
                        <RetryBox
                          problem={item.problem}
                          disabled={conqueringId === item.id}
                          feedback={
                            retryFeedback && (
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
                            )
                          }
                          onSubmit={(answer) => handleRetrySubmit(item, answer)}
                          onCancel={() => setRetryId(null)}
                        />
                      </div>
                    )
                  }
                />

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() => setExpandedExplanationId(isExpanded ? null : item.id)}
                    className="text-xs font-bold text-indigo-700 hover:underline"
                  >
                    {isExpanded ? '접기 ▲' : '해설 다시보기 ▼'}
                  </button>

                  {!isRetrying && (
                    <button
                      onClick={(e) => handleStartRetry(item, e.currentTarget)}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                    >
                      다시 풀기 <GameIcon name="uiTarget" className="h-4 w-4" />
                    </button>
                  )}
                </div>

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
