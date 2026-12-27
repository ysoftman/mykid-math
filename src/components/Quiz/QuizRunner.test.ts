import { afterAll, beforeEach, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Problem, TopicId } from '../../types/math';
import { saveLastChoice } from '../../utils/storage';
import { FractionInput } from './FractionInput';
import { QuizRunner, ResultBanner } from './QuizRunner';

const store = new Map<string, string>();
const realStorage = (globalThis as { localStorage?: Storage }).localStorage;
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  get length() {
    return store.size;
  },
} as Storage;
beforeEach(() => store.clear());
afterAll(() => {
  if (realStorage) globalThis.localStorage = realStorage;
  else delete (globalThis as { localStorage?: Storage }).localStorage;
});

const noop = () => {};
const quiz = (topicId: TopicId) =>
  renderToStaticMarkup(
    createElement(QuizRunner, {
      topicId,
      onStatsUpdated: noop,
      onReward: noop,
      isScratchPadOpen: false,
      onToggleScratchPad: noop,
    }),
  );
// Problems are drawn at random, so draw until one of the wanted kind comes
const quizWith = (topicId: TopicId, wanted: (html: string) => boolean) => {
  for (let i = 0; i < 200; i++) {
    const html = quiz(topicId);
    if (wanted(html)) return html;
  }
  throw new Error(`No such problem in ${topicId}`);
};
const hasFractionBoxes = (html: string) => html.includes('placeholder="분자"');

const PROBLEM = {
  id: 'fractions_1',
  topicId: 'fractions',
  subtopic: '분수의 덧셈',
  difficulty: 'easy',
  question: '1/5 + 2/5는 얼마인가요?',
  hint: '분모가 같으면 분자끼리 더해요.',
  answerType: 'fraction',
  correctAnswer: { num: 3, den: 5 },
  explanations: [{ title: '1단계', content: '1 + 2 = 3이므로 3/5이에요.' }],
} as Problem;
const banner = (props: Partial<Parameters<typeof ResultBanner>[0]>) =>
  renderToStaticMarkup(
    createElement(ResultBanner, {
      problem: PROBLEM,
      typedAnswer: '3/10',
      isCorrect: false,
      comboBonus: false,
      boostBonus: false,
      showSolution: true,
      onToggleSolution: noop,
      ...props,
    }),
  );
// What a screen reader gets: the words without the drawn fraction bars and the arrow
const spoken = (html: string) =>
  html
    .replace(/<span aria-hidden="true" class="inline-flex.*?<\/span><\/span>/g, '')
    .replace(/<span aria-hidden="true">[^<]*<\/span>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

test('after a miss the result puts the typed answer beside the right one', () => {
  const html = banner({});
  expect(html).toContain('아쉬워요!');
  expect(spoken(html)).toContain('내 답 10분의 3 정답 5분의 3');
  // Both are drawn as fractions, with an arrow between them that is not read out
  expect(html.match(/border-t-\[1\.5px\]/g)).toHaveLength(2);
  expect(html).toContain('<span aria-hidden="true">→ </span>');

  const whole = banner({
    problem: { ...PROBLEM, answerType: 'number', correctAnswer: 75 },
    typedAnswer: '76',
  });
  expect(spoken(whole)).toContain('내 답 76 정답 75');
  expect(whole.replace(/<[^>]+>/g, '')).toContain('내 답 76→ 정답 75');
});

test('the answers are the largest letters of the result', () => {
  const html = banner({});
  const sizes = (tag: string) =>
    [...html.matchAll(new RegExp(`<${tag} class="([^"]*)"`, 'g'))].map(
      ([, names]) => names.match(/\btext-(xs|sm|base|lg|xl)\b/)?.[1],
    );
  expect(sizes('strong')).toEqual(['lg', 'lg']);
  expect(sizes('div')).not.toContain('lg');
  expect(sizes('div')).not.toContain('xl');
  expect(html).not.toContain('text-xs mt-0.5 opacity-90');
});

test('a right answer shows the right answer alone', () => {
  const html = banner({ isCorrect: true, typedAnswer: '3/5', showSolution: false });
  expect(html).toContain('정답입니다!');
  expect(html).not.toContain('내 답');
  expect(html).not.toContain('→');
  expect(spoken(html)).toContain('정답 5분의 3');
  expect(html).toContain('상세 풀이 보기');
  expect(html).not.toContain('콤보 보너스');
  expect(banner({ isCorrect: true, comboBonus: true, boostBonus: true })).toContain('콤보 보너스');
  expect(banner({ isCorrect: true, comboBonus: true, boostBonus: true })).toContain(
    '부스터 보너스',
  );
});

test('the result is a status, so that it is read out when it comes', () => {
  expect(banner({}).match(/<div role="status"/g)).toHaveLength(1);
  expect(banner({ isCorrect: true }).match(/<div role="status"/g)).toHaveLength(1);
});

test('the number box takes its name from the label beside it', () => {
  const html = quizWith('mulDiv', (h) => !hasFractionBoxes(h));
  const id = html.match(/<label for="([^"]+)"[^>]*>내 답안:<\/label>/)?.[1];
  expect(id).toBeTruthy();
  expect(html).toContain(`<input id="${id}" type="text" inputMode="decimal"`);
});

test('the fraction boxes are a named group of two named boxes', () => {
  const html = quizWith('fractions', hasFractionBoxes);
  expect(html).toContain('role="group" aria-label="내 답안"');
  expect(html).toContain('placeholder="분자" aria-label="분자"');
  expect(html).toContain('placeholder="분모" aria-label="분모"');
  // A label with no box of its own would name nothing
  expect(html).not.toContain('<label');
  expect(html).toContain('내 답안:');
});

test('the fraction boxes work as before without a group name', () => {
  const html = renderToStaticMarkup(
    createElement(FractionInput, {
      numerator: '3',
      denominator: '10',
      onChangeNumerator: noop,
      onChangeDenominator: noop,
    }),
  );
  expect(html).not.toContain('role=');
  expect(html.match(/aria-label="[^"]*"/g)).toEqual(['aria-label="분자"', 'aria-label="분모"']);
  expect(html).toContain('value="3"');
  expect(html).toContain('value="10"');
  expect(html).not.toContain('disabled=""');
});

test('the quiz opens at the difficulty picked last', () => {
  const pressed = (html: string) => html.match(/aria-pressed="true" aria-label="(.) 난이도"/)?.[1];
  const first = quiz('mulDiv');
  expect(pressed(first)).toBe('중');
  expect(first).toContain('난이도 중');

  saveLastChoice({ difficulty: 'easy' });
  const easy = quiz('mulDiv');
  expect(pressed(easy)).toBe('하');
  expect(easy).toContain('난이도 하');
  expect(pressed(quiz('angles'))).toBe('하');

  store.set('mykid_math_last_choice', '{"difficulty":"impossible"}');
  expect(pressed(quiz('mulDiv'))).toBe('중');
});
