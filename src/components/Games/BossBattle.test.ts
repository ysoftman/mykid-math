import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Problem } from '../../types/math';
import { generateProblemStrict as generateProblem, TOPICS } from '../../utils/problemGenerators';
import { MissedPanel } from './BossBattle';

const problem: Problem = {
  id: 'p',
  topicId: 'blocks',
  subtopic: '',
  difficulty: 'hard',
  question: '쌓기나무는 모두 몇 개인가요?',
  hint: '',
  answerType: 'number',
  correctAnswer: 11,
  explanations: [
    { title: '1단계: 놓인 자리 찾기', content: '위에서 본 모양의 칸이 놓인 자리예요.' },
    { title: '2단계: 앞에서 본 모양 읽기', content: '왼쪽 줄부터 1층, 2층, 2층이에요.' },
    { title: '3단계: 옆에서 본 모양 읽기', content: '앞쪽 줄 2층, 가운데 줄 1층이에요.' },
    { title: '4단계: 자리마다 수 쓰기', content: '뒤쪽 줄: 1, 1, 1\n앞쪽 줄: 1, 2, 2' },
    { title: '5단계: 모두 더하기', content: '3 + 3 + 5 = 11' },
    { title: '답', content: '11개' },
  ],
};

const render = (p: Problem, blocked = false) =>
  renderToStaticMarkup(createElement(MissedPanel, { problem: p, blocked }));
// The steps come last, in a list of their own; a picture above them can have list items too
const stepsOf = (html: string) => html.slice(html.lastIndexOf('<ol')).match(/<li /g);

test('a missed boss problem shows every step of its solution, in order', () => {
  const html = render(problem);
  let from = html.indexOf('정답은');
  expect(from).toBeGreaterThan(-1);
  for (const step of problem.explanations) {
    const at = html.indexOf(step.title, from);
    expect(at).toBeGreaterThan(from);
    for (const line of step.content.split('\n')) expect(html.indexOf(line, at)).toBeGreaterThan(at);
    from = at;
  }
  expect(stepsOf(html)).toHaveLength(problem.explanations.length);
});

// The problem itself is off the screen by then, and the steps speak of its numbers and its picture
test('a missed boss problem is shown again above its steps, with its picture', () => {
  const html = render(problem);
  const at = html.indexOf(problem.question);
  expect(at).toBeGreaterThan(html.indexOf('정답은'));
  expect(at).toBeLessThan(html.indexOf(problem.explanations[0].title));
  expect(html).not.toContain('<svg');

  const pictured = render({
    ...problem,
    visual: { kind: 'block-stack', heights: [[1, 2]], views: ['top', 'front', 'side'] },
  });
  expect(pictured.indexOf('<svg')).toBeGreaterThan(pictured.indexOf(problem.question));
  expect(pictured.indexOf('<svg')).toBeLessThan(pictured.indexOf(problem.explanations[0].title));
});

test('no unit loses a step of a hard problem', () => {
  for (const topic of TOPICS) {
    const hard = generateProblem(topic.id, 'hard');
    expect(stepsOf(render(hard))).toHaveLength(hard.explanations.length);
  }
});

test('the answer of a missed problem is a message for a screen reader', () => {
  const status = (html: string) => html.match(/<div[^>]*role="status"[^>]*>(.*?)<\/div>/)?.[1];
  expect(status(render(problem))).toContain('앗, 보스의 반격!');
  expect(status(render(problem))).toMatch(/정답은.*11/);
  expect(status(render(problem, true))).toContain('보호막이 막아 줘서 하트는 그대로예요!');
  expect(status(render(problem, true))).toMatch(/정답은.*11/);
});
