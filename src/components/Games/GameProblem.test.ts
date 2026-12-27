import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Problem, TopicId } from '../../types/math';
import { PLAIN_FRACTION_GUIDE } from '../../utils/answer';
import { GameProblem } from './GameProblem';

const fractionProblem: Problem = {
  id: 'p',
  topicId: 'fractions',
  subtopic: '',
  difficulty: 'easy',
  question: '1/7 + 2/7는 얼마인가요?',
  hint: '',
  answerType: 'fraction',
  correctAnswer: { num: 3, den: 7 },
  explanations: [],
};
const render = (problem: Problem) =>
  renderToStaticMarkup(createElement(GameProblem, { problem, onAnswered: () => {} }));
const guideOf = (topicId: TopicId) => render({ ...fractionProblem, topicId });

test('only units after 약분 ask for a fraction in lowest terms', () => {
  expect(guideOf('fractions')).toContain('기약분수로 적어요');
  expect(guideOf('fractionAdd')).toContain(PLAIN_FRACTION_GUIDE);
  expect(guideOf('fractionAdd')).not.toMatch(/기약분수|약분/);
});

// A placeholder goes away with the first digit, and not every screen reader reads it as a name
test('the answer box has a name', () => {
  const html = render({ ...fractionProblem, answerType: 'number', correctAnswer: 3 });
  expect(html.match(/<input[^>]*>/g)).toHaveLength(1);
  expect(html).toMatch(/<input[^>]*aria-label="답"/);
});

test('the two boxes of a fraction are named together', () => {
  const html = render(fractionProblem);
  expect(html).toMatch(/<div role="group" aria-label="답"[^>]*>.*분자.*분모/);
});
