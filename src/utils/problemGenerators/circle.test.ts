import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CircleDiagram } from '../../components/Quiz/CircleDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { josa } from '../mathHelpers';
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

test('explanations say what is worked out in short lines', () => {
  const base = { 와: '과', 를: '을', 가: '이', 는: '은', 로: '으로' } as Record<string, string>;
  const particle = /(\d+(?:\.\d+)?)(과|와|을|를|이|가|은|는|으로|로)(?=[\s,.!?:)]|$)/g;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateCircleProblem(difficulty);
      // A hint points at the idea and the first move: no numbers, no formula, two sentences at most
      expect(p.hint).not.toMatch(/\d|[=×]/);
      expect(p.hint.match(/[.?](?= |$)/g)?.length).toBeLessThanOrEqual(2);
      for (const { content } of p.explanations) {
        const lines = content.split('\n');
        // Words come before the first calculation, and no line runs on
        expect(lines[0]).toMatch(/[가-힣]/);
        expect(content).not.toMatch(/이므로|이며/);
        for (const line of lines) {
          if (line.length > 50)
            throw new Error(`${p.subtopic}: ${line.length} letters in "${line}"`);
        }
        // "3을", "3.14를", "12.56이": a decimal goes by its last digit
        for (const [, n, word] of content.matchAll(particle)) {
          expect(`${n}${word}`).toBe(josa(n, (base[word] ?? word) as Parameters<typeof josa>[1]));
        }
        for (const [, digit, word] of content.matchAll(/(\d)(이에요|예요)/g)) {
          expect(word).toBe('013678'.includes(digit) ? '이에요' : '예요');
        }
      }
    }
  }
});

test('calculations that are hard in the head come with a way to split them', () => {
  const seen = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateCircleProblem(difficulty);
      for (const { content } of p.explanations) {
        // "9 × 3.14 = 28.26" at the start of a line or at the end of "3 × 3 × 3.14 = 9 × 3.14 = ..."
        for (const [, whole, pi] of content.matchAll(/(?:^|= )(\d+) × (3\.14|3\.1) = /gm)) {
          const k = Number(whole);
          if (k <= 2) continue;
          if (k === 10)
            expect(content).toContain('10을 곱하면 소수점이 오른쪽으로 한 칸 옮겨져요.');
          else if (k % 10 === 0) expect(content).toContain(`${k / 10} × ${pi} = `);
          else
            expect(content).toContain(`${k} × 3 = ${josa(k * 3, '과')} ${k} × 0.${pi.slice(2)} = `);
          seen.add(k === 10 ? 'ten' : k % 10 === 0 ? 'tens' : 'split');
        }
        // Half of 78.5 is half of 78 and half of 0.5
        const half = /^반원/.test(p.subtopic) && content.match(/^([\d.]+) ÷ 2 = /m)?.[1];
        if (half && Number(half) % 2 !== 0) {
          const even = Math.floor(Number(half) / 2) * 2;
          expect(content).toContain(`${even} ÷ 2 = ${josa(even / 2, '과')} `);
          expect(content).toContain('더하면 돼요.');
          seen.add('half');
        }
        // Taking away 28.26 is taking away 28 and then 0.26
        const [, from, less] = content.match(/^([\d.]+) - (\d+\.\d+) = /m) ?? [];
        if (less) {
          expect(content).toContain(`${from} - ${Math.floor(Number(less))} = `);
          expect(content).toContain('더 빼면 돼요.');
          seen.add('take away');
        }
      }
    }
  }
  expect([...seen].sort()).toEqual(['half', 'split', 'take away', 'ten', 'tens']);
});

test('a division by 원주율 is shown as the multiplication it undoes', () => {
  let seen = 0;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateCircleProblem(difficulty);
      if (!/^(원주|넓이)로 /.test(p.subtopic)) continue;
      seen++;
      const pi = p.question.match(PI_NOTE)?.[1];
      const [given] = numbers(p.question);
      const found = Math.round(given / Number(pi));
      const worked = p.explanations.map((e) => e.content).join('\n');
      // No step leaves the numbers of the question, as 9420 ÷ 314 would
      expect(worked).toContain(`${pi}에 얼마를 곱하면 ${josa(given, '이')} 되는지 찾아요.`);
      expect(worked).toContain(`${pi} × ${found} = ${given}\n그래서 ${given} ÷ ${pi} = ${found}`);
    }
  }
  expect(seen).toBeGreaterThan(300);
});

test('steps of a comparison call the circles what the question calls them', () => {
  let seen = 0;
  for (const difficulty of ['medium', 'hard'] as const) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateCircleProblem(difficulty);
      const size = p.subtopic.match(/^두 원의 (원주|넓이) 비교$/)?.[1];
      if (!size) continue;
      seen++;
      const titles = p.explanations.map((e) => e.title.replace(/^\d+단계: /, ''));
      // "큰 원" leaves the child to work out which of the two is meant
      expect(titles.join()).not.toMatch(/큰 원|작은 원/);
      // In the order of the question; a circle whose 원주 is given needs no step
      const names = [...p.question.matchAll(/(?:반?지름|원주)[이가] [\d.]+cm인 원/g)]
        .map(([name]) => name)
        .filter((name) => !name.startsWith('원주'));
      expect(titles.slice(0, -1)).toEqual(names.map((name) => `${name}의 ${size}`));
    }
  }
  expect(seen).toBeGreaterThan(300);
});

test('a wrong statement about 원주율 is corrected with a true one', () => {
  let seen = 0;
  for (let i = 0; i < RUNS; i++) {
    const p = generateCircleProblem('easy');
    if (p.subtopic !== FACTS) continue;
    seen++;
    const choices = p.question.split('\n').slice(1);
    const judged = p.explanations[0].content.split('\n');
    expect(judged).toHaveLength(3);
    for (const [k, line] of judged.entries()) {
      const right = IS_TRUE[choices[k].slice(2)];
      expect(line.startsWith(`${'①②③'[k]} ${right ? '옳아요.' : '옳지 않아요. '}`)).toBe(true);
      const correction = line.slice(10);
      if (right) continue;
      // Says what is true instead of only repeating that the statement is wrong
      expect(correction.length).toBeGreaterThan(10);
      expect(correction).not.toContain(choices[k].slice(2));
      expect(IS_TRUE[correction] ?? true).toBe(true);
    }
  }
  expect(seen).toBeGreaterThan(100);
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
  // The ideas of the unit come first, and the diameter in "8 × 3.14 ÷ 2" is named
  expect(lab.indexOf('핵심 개념')).toBeGreaterThan(-1);
  expect(lab.indexOf('핵심 개념')).toBeLessThan(lab.indexOf('1. 원을 한 바퀴 굴려 봐요'));
  expect(lab).toContain('원의 둘레를 원주라고 해요.');
  // The card says why the area can be found. The formula is left to the last step and the box at the end
  expect(lab).toContain('이 직사각형의 넓이가 원의 넓이예요.');
  expect(lab.split('반지름 × 반지름 × 원주율').length - 1).toBe(2);
  expect(lab).toContain('직사각형의 가로 = 원주의 반 = 지름 × 원주율 ÷ 2');
  expect(lab).not.toContain('이므로');
  for (const row of ['6.28cm', '9.42cm', '12.56cm', '15.7cm', '18.84cm']) {
    expect(lab).toContain(`<td class="p-1.5">${row}</td><td class="p-1.5">3.14</td>`);
  }
});
