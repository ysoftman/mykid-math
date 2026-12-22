import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CircleDiagram } from '../../components/Quiz/CircleDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { importLabs } from '../testHelpers';
import { generateCircleProblem } from './circle';

type Visual = Extract<ProblemVisual, { kind: 'circle' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const FACTS = '원주율에 대한 설명';
const SCALING = '반지름이 달라질 때 원주와 넓이';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: ['원주율의 뜻', FACTS, '원주', '원주로 지름 구하기', '원의 넓이'],
  medium: [
    '원주',
    '원주로 반지름 구하기',
    '원의 넓이',
    '반원의 넓이',
    '굴러간 거리',
    '두 원의 원주 비교',
    '정사각형 안의 가장 큰 원',
  ],
  hard: [
    '굴러간 거리',
    '두 원의 넓이 비교',
    '넓이로 반지름·지름 구하기',
    '정사각형 안의 가장 큰 원',
    '색칠한 부분의 넓이',
    '반원의 둘레',
    SCALING,
  ],
};

// Written out by hand, independent of the generator's own lists
const IS_TRUE: Record<string, boolean> = {
  '원의 둘레를 원주라고 해요.': true,
  '원주율은 원주를 지름으로 나눈 값이에요.': true,
  '원의 크기가 달라도 원주율은 같아요.': true,
  '지름이 길어지면 원주도 길어져요.': true,
  '원주는 지름의 3배보다 길고 4배보다 짧아요.': true,
  '지름이 2배가 되면 원주도 2배가 돼요.': true,
  '큰 원일수록 원주율이 커요.': false,
  '원주율은 지름을 원주로 나눈 값이에요.': false,
  '원주는 반지름의 약 3배예요.': false,
  '원주는 지름의 4배보다 길어요.': false,
  '지름이 달라져도 원주는 같아요.': false,
  '지름이 2배가 되면 원주율도 2배가 돼요.': false,
};

const PI_NOTE = / \(단, 원주율은 (3|3\.1|3\.14)으?로 계산합니다\)$/;
const numbers = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

// The answer worked out again from the question only
function solve(question: string, subtopic: string): number {
  const pi = Number(question.match(PI_NOTE)?.[1]);
  const body = question.replace(PI_NOTE, '');
  const n = numbers(body);
  // "지름이 8cm" or "반지름이 4cm" at the first length
  const radius = body.includes('반지름이') ? n[0] : n[0] / 2;

  switch (subtopic) {
    case '원주율의 뜻': {
      // Every form shows that the ratio stays the same for circles of different sizes
      expect(body).toMatch(/지름이 [\d.]+cm.*지름이 [\d.]+cm/);
      expect(n[0]).not.toBe(n[2]);
      if (n.length === 4) expect(n[3] / n[2]).toBeCloseTo(n[1] / n[0], 9);
      return body.includes('원의 원주는 몇 cm') ? (n[1] / n[0]) * n[2] : n[1] / n[0];
    }
    case FACTS: {
      const [ask, ...choices] = body.split('\n');
      expect(choices.map((c) => c[0])).toEqual(['①', '②', '③']);
      const wanted = !ask.includes('옳지 않은');
      const right = choices.map((c) => IS_TRUE[c.slice(2)]);
      expect(right).not.toContain(undefined as never);
      expect(right.filter((r) => r === wanted)).toHaveLength(1);
      return right.indexOf(wanted) + 1;
    }
    case '원주':
      return radius * 2 * pi;
    case '원주로 지름 구하기':
      return n[0] / pi;
    case '원주로 반지름 구하기':
      return n[0] / pi / 2;
    case '원의 넓이':
      return radius * radius * pi;
    case '반원의 넓이':
      return (radius * radius * pi) / 2;
    case '반원의 둘레':
      return radius * pi + radius * 2;
    case '굴러간 거리':
      if (body.includes('굴러간 거리는')) return n[0] * pi * n[1];
      return body.includes('몇 바퀴') ? n[1] / (n[0] * pi) : n[1] / n[0] / pi;
    case '두 원의 원주 비교': {
      const all = [...body.matchAll(/(지름|원주)[이가] ([\d.]+)cm인 원/g)].map(([, kind, v]) =>
        kind === '원주' ? Number(v) : Number(v) * pi,
      );
      expect(all).toHaveLength(2);
      return Math.abs(all[0] - all[1]);
    }
    case '두 원의 넓이 비교': {
      const all = [...body.matchAll(/(반?지름)이 (\d+)cm인 원/g)].map(([, kind, v]) =>
        kind === '지름' ? Number(v) / 2 : Number(v),
      );
      expect(all).toHaveLength(2);
      return Math.abs(all[0] ** 2 - all[1] ** 2) * pi;
    }
    case '넓이로 반지름·지름 구하기': {
      const r = Math.sqrt(n[0] / pi);
      return body.includes('의 반지름은') ? r : r * 2;
    }
    case '정사각형 안의 가장 큰 원':
      return body.includes('넓이') ? (n[0] / 2) ** 2 * pi : n[0] * pi;
    case '색칠한 부분의 넓이':
      return body.includes('정사각형')
        ? n[0] ** 2 - (n[0] / 2) ** 2 * pi
        : (n[0] ** 2 - n[1] ** 2) * pi;
    case SCALING:
      if (body.includes('늘이면')) return n[0] ** 2;
      if (body.includes('그리려면')) return Math.sqrt(n[0]);
      return body.includes('넓이') ? (n[1] / n[0]) ** 2 : n[1] / n[0];
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

function checkVisual(p: Problem) {
  const visual = p.visual as Visual | undefined;
  const twoCircles = /두 원의|달라질 때|원주율의 뜻/.test(p.subtopic);
  if (p.subtopic === FACTS || twoCircles) {
    expect(visual).toBeUndefined();
    return;
  }
  expect(visual?.kind).toBe('circle');
  if (!visual) return;
  expect(visual.half ?? false).toBe(p.question.includes('반원'));
  const { radius, diameter } = visual.labels ?? {};
  const asked = p.question.match(/의 (반?지름)은 몇 cm/)?.[1];
  if (asked) {
    // The length to find is the only one marked, with "?"
    expect(visual.labels).toEqual({ [asked === '지름' ? 'diameter' : 'radius']: '?' });
  } else if (visual.outer) {
    const [first, second] = numbers(p.question);
    expect(visual.outer.label).toBe(`${first}cm`);
    expect(visual.outer.shaded ?? false).toBe(p.question.includes('색칠'));
    expect(visual.outer.shape).toBe(p.question.includes('정사각형') ? 'square' : 'circle');
    if (visual.outer.shape === 'circle') {
      expect(radius).toBe(`${second}cm`);
      expect(visual.outer.ratio).toBe(second / first);
      expect(second).toBeLessThan(first);
    }
  } else {
    expect(Object.keys(visual.labels ?? {})).toHaveLength(1);
    if (radius) expect(p.question).toContain(`반지름이 ${radius}`);
    else expect(p.question).toMatch(new RegExp(`(?<!반)지름이 ${diameter}`));
  }
  const html = renderToStaticMarkup(createElement(CircleDiagram, visual));
  for (const label of [radius, diameter, visual.outer?.label]) {
    if (label) expect(html).toContain(`>${label}</text>`);
  }
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen: Record<string, number> = {};
  const questions = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateCircleProblem(difficulty);
    seen[p.subtopic] = (seen[p.subtopic] ?? 0) + 1;
    questions.add(p.question);
    const answer = p.correctAnswer as number;
    expect(p.topicId).toBe('circle');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(answer).toBeGreaterThan(0);
    // Two decimals at most, with no floating point noise such as 12.560000000000002
    expect(String(answer)).toMatch(/^\d+(\.\d{1,2})?$/);
    for (const n of JSON.stringify(p.explanations).match(/\d+\.\d+/g) ?? []) {
      expect(n).toMatch(/^\d+\.\d{1,2}$/);
    }
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
    expect(solve(p.question, p.subtopic)).toBeCloseTo(answer, 9);

    const inQuestion = numbers(p.question);
    // Every step on the way has to be doable in your head too, so no 400 - 314
    const worked = p.explanations.flatMap((e) => numbers(e.content));
    expect(Math.max(answer, ...inQuestion, ...worked)).toBeLessThanOrEqual(200);
    if (p.subtopic !== FACTS) {
      expect(p.question).not.toContain('\n');
      expect(inQuestion).not.toContain(answer);
    }

    // 원주율 is stated exactly when the answer depends on it
    const needsPi = !['원주율의 뜻', FACTS, SCALING].includes(p.subtopic);
    expect(PI_NOTE.test(p.question)).toBe(needsPi);

    expect(p.explanations.map((e) => e.title.match(/^\d+단계: /)?.[0])).toEqual(
      p.explanations.map((_, k) => `${k + 1}단계: `),
    );
    expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(answer);
    checkVisual(p);
  }
  expect(Object.keys(seen).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(seen)) / RUNS).toBeLessThan(0.3);
  expect(questions.size).toBeGreaterThan(100);
});

test('hints do not show the answer', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateCircleProblem(difficulty);
      const shown = numbers(p.hint.replace(/2배|cm²/g, ''));
      expect(shown).not.toContain(p.correctAnswer as number);
    }
  }
});

test('3.14 leads at every level and 3 or 3.1 only help with longer calculations', () => {
  const used = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    const counts: Record<string, number> = { 3: 0, 3.1: 0, 3.14: 0 };
    for (let i = 0; i < RUNS; i++) {
      const p = generateCircleProblem(difficulty);
      if (p.subtopic === '원주율의 뜻') expect(JSON.stringify(p.explanations)).toContain('= 3.14');
      const pi = p.question.match(PI_NOTE)?.[1];
      if (!pi) continue;
      used.add(pi);
      counts[pi]++;
      if (/^원주/.test(p.subtopic) || p.question.includes('가장 큰 원의 원주')) {
        expect(pi).toBe('3.14');
      }
      if (pi !== '3.14') continue;
      // Reverse problems ask for the length, so look at the answer together with the question
      const lengths = [...numbers(p.question.replace(PI_NOTE, '')), Number(p.correctAnswer)];
      expect(lengths.some((n) => [1, 2, 3, 4, 6].includes(n) || n % 5 === 0)).toBe(true);
    }
    const total = counts[3] + counts[3.1] + counts[3.14];
    expect(counts[3.14] / total).toBeGreaterThan(0.4);
  }
  expect([...used].sort()).toEqual(['3', '3.1', '3.14']);
});

test('the diagram stays inside its view box', () => {
  const visuals: Omit<Visual, 'kind'>[] = [
    {},
    { labels: { radius: '10cm' } },
    { labels: { diameter: '?' } },
    { half: true, labels: { radius: '10cm' } },
    { half: true, labels: { diameter: '40cm' } },
    { outer: { shape: 'square', label: '20cm', shaded: true } },
    ...[1 / 8, 0.5, 7 / 8].map((ratio) => ({
      labels: { radius: '7cm' },
      outer: { shape: 'circle' as const, label: '8cm', ratio, shaded: true },
    })),
  ];
  for (const visual of visuals) {
    const html = renderToStaticMarkup(createElement(CircleDiagram, { kind: 'circle', ...visual }));
    expect(html).toContain('role="img"');
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
    for (const [, axis, value] of html.matchAll(/ (x|y|x1|x2|y1|y2|cx|cy)="(-?[\d.]+)"/g)) {
      expect(Number(value)).toBeGreaterThanOrEqual(0);
      expect(Number(value)).toBeLessThanOrEqual(axis.includes('y') ? 190 : 240);
    }
  }
});

test('the lab renders the three activities', async () => {
  const { CircleLab } = await importLabs(() => import('../../components/Lab/CircleLab'));
  const lab = renderToStaticMarkup(createElement(CircleLab)).replaceAll('<!-- -->', '');
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  // Half a turn of a 4cm circle, then a circle of radius 4cm cut into 8 slices
  expect(lab).toContain('약 6.28cm');
  expect(lab).toContain('8조각을 엇갈려 이어 붙인 모양');
  expect(lab).toContain('원주의 반 12.56cm');
  expect(lab).toContain('4 × 4 × 3.14 = 50.24cm²');
  for (const row of ['6.28cm', '9.42cm', '12.56cm', '15.7cm', '18.84cm']) {
    expect(lab).toContain(`<td class="p-1.5">${row}</td><td class="p-1.5">3.14</td>`);
  }
});
