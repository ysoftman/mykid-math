import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Problem, TopicId } from '../../types/math';
import { PLAIN_FRACTION_GUIDE } from '../../utils/answer';
import { GameProblem } from './GameProblem';

const guideOf = (topicId: TopicId) => {
  const problem: Problem = {
    id: 'p',
    topicId,
    subtopic: '',
    difficulty: 'easy',
    question: '1/7 + 2/7는 얼마인가요?',
    hint: '',
    answerType: 'fraction',
    correctAnswer: { num: 3, den: 7 },
    explanations: [],
  };
  return renderToStaticMarkup(createElement(GameProblem, { problem, onAnswered: () => {} }));
};

test('only units after 약분 ask for a fraction in lowest terms', () => {
  expect(guideOf('fractions')).toContain('기약분수로 적어요');
  expect(guideOf('fractionAdd')).toContain(PLAIN_FRACTION_GUIDE);
  expect(guideOf('fractionAdd')).not.toMatch(/기약분수|약분/);
});
