import { expect, test } from 'bun:test';
import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProblemDiagram } from '../../components/Quiz/ProblemDiagram';
import { RoundSolidDiagram } from '../../components/Quiz/RoundSolidDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateRoundSolidsProblem } from './roundSolids';

type Visual = Extract<ProblemVisual, { kind: 'round-solid' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 600;
const COMPARE = '원기둥, 원뿔, 구 비교';
const OBJECTS = '물건에서 입체도형 찾기';
const LOOKS_LIKE: Record<string, string> = { 원기둥: 'can', 원뿔: 'party-hat', 구: 'ball' };
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    OBJECTS,
    '원기둥의 구성 요소',
    '원뿔의 구성 요소',
    '밑면의 지름과 반지름',
    '구의 지름과 반지름',
    '원뿔의 모선과 높이',
    COMPARE,
  ],
  medium: [
    '전개도에서 옆면의 가로',
    '전개도에서 옆면의 세로',
    '돌려서 만든 입체도형',
    '구의 지름과 반지름',
    '원뿔의 모선과 높이',
    COMPARE,
  ],
  hard: [
    '옆면의 가로로 밑면의 지름·반지름 구하기',
    '원기둥의 옆면의 넓이',
    '전개도의 둘레',
    '원기둥의 겉넓이',
    '원기둥의 부피',
    '돌려 만든 원기둥의 전개도',
  ],
};

// Written out by hand, independent of the generator's own table
const TRUE_FOR: Record<string, string[]> = {
  '밑면이 2개인': ['원기둥'],
  '밑면이 1개인': ['원뿔'],
  '밑면이 없는': ['구'],
  '밑면이 있는': ['원기둥', '원뿔'],
  '평평한 면이 있는': ['원기둥', '원뿔'],
  '굽은 면이 있는': ['원기둥', '원뿔', '구'],
  '뾰족한 꼭짓점이 있는': ['원뿔'],
  '뾰족한 꼭짓점이 없는': ['원기둥', '구'],
  '위에서 본 모양이 원인': ['원기둥', '원뿔', '구'],
  '앞에서 본 모양이 직사각형인': ['원기둥'],
  '앞에서 본 모양이 삼각형인': ['원뿔'],
  '옆에서 본 모양이 삼각형인': ['원뿔'],
  '옆에서 본 모양이 원인': ['구'],
  '어느 방향에서 보아도 모양이 원인': ['구'],
  '직사각형 모양의 종이를 한 변을 기준으로 한 바퀴 돌려 만든': ['원기둥'],
  '직각삼각형 모양의 종이를 직각을 낀 한 변을 기준으로 한 바퀴 돌려 만든': ['원뿔'],
  '반원 모양의 종이를 지름을 기준으로 한 바퀴 돌려 만든': ['구'],
};

const PI_NOTE = / \(단, 원주율은 (3|3\.1|3\.14)으?로 계산합니다\)$/;
const ASKED: Record<string, RegExp> = {
  radius: /반지름은 몇 cm인가요/,
  diameter: /지름은 몇 cm인가요/,
  height: /높이는 몇 cm인가요/,
  width: /옆면의 가로는 몇 cm인가요/,
};
const numbers = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const length = (label?: string) => Number(label?.replace('cm', ''));

// The answer worked out again from the question and the picture only
function solve(question: string, subtopic: string, visual?: Visual): number {
  const pi = Number(question.match(PI_NOTE)?.[1]);
  const body = question.replace(PI_NOTE, '');
  const n = numbers(body);
  const labels = visual?.labels ?? {};
  // "반지름이 5cm인 ..." gives a radius and asks for the diameter, and the other way round
  const double = () => (/^(밑면의 )?반지름이|중심에서 .*거리가/.test(body) ? n[0] * 2 : n[0] / 2);

  switch (subtopic) {
    case '원기둥의 구성 요소':
      if (body.includes('거리가')) return n[0];
      return body.includes('더하면') ? 3 : body.includes('옆면은 몇') ? 1 : 2;
    case '원뿔의 구성 요소':
      if (body.includes('길이가')) return n[0];
      return body.includes('더하면') ? 2 : 1;
    case '밑면의 지름과 반지름':
    case '구의 지름과 반지름':
      return double();
    case '원뿔의 모선과 높이': {
      const [r, h, l] = [labels.radius, labels.height, labels.slant].map(length);
      // A right triangle of radius, height and slant, so the slant is the longest
      expect(r * r + h * h).toBe(l * l);
      expect(visual?.size).toEqual([r, h]);
      return body.includes('모선') ? l : body.includes('지름') ? r * 2 : h;
    }
    case COMPARE: {
      const choice = body.match(/^(.+) 도형은 ① (.+), ② (.+), ③ (.+) 중 몇 번인가요\?$/);
      if (choice) {
        const [, clue, ...options] = choice;
        expect([...options].sort()).toEqual(['구', '원기둥', '원뿔']);
        const right = options.filter((o) => TRUE_FOR[clue].includes(o));
        expect(right).toHaveLength(1);
        return options.indexOf(right[0]) + 1;
      }
      const [, clue] = body.match(/^원기둥, 원뿔, 구 중에서 (.+) 도형은 모두 몇 개인가요\?$/) ?? [];
      return TRUE_FOR[clue].length;
    }
    case '전개도에서 옆면의 가로': {
      const diameter = body.includes('반지름이') ? n[0] * 2 : n[0];
      expect((visual?.size?.[0] ?? 0) * 2).toBe(diameter);
      expect(labels.width).toBe('?');
      return diameter * pi;
    }
    case '옆면의 가로로 밑면의 지름·반지름 구하기': {
      expect(labels.width).toBe(`${n[0]}cm`);
      expect(labels[body.includes('반지름은') ? 'radius' : 'diameter']).toBe('?');
      const diameter = n[0] / pi;
      return body.includes('반지름은') ? diameter / 2 : diameter;
    }
    case '전개도에서 옆면의 세로':
      return body.includes('가로가') ? n[1] : n[0];
    case '돌려서 만든 입체도형': {
      if (body.includes('반원')) return double();
      // The side the paper turns around is the height, the other side the radius of the base
      const [radius, height] = body.includes('가로를 기준') ? [n[1], n[0]] : [n[0], n[1]];
      expect(radius).not.toBe(height);
      expect(visual?.size).toEqual([radius, height]);
      expect(visual?.solid).toBe(body.includes('직사각형') ? 'cylinder' : 'cone');
      const [key, answer] = body.includes('밑면의 반지름은')
        ? ['radius', radius]
        : body.includes('밑면의 지름은')
          ? ['diameter', radius * 2]
          : ['height', height];
      expect(labels).toEqual({ [key]: '?' });
      return answer;
    }
    case '돌려 만든 원기둥의 전개도':
      expect(visual?.size).toEqual([n[0], n[1]]);
      return n[0] * 2 * pi;
    case '원기둥의 옆면의 넓이':
      return n[0] * 2 * pi * n[1];
    case '전개도의 둘레':
      return body.includes('옆면인 직사각형') ? (n[0] * pi + n[1]) * 2 : n[0] * pi * 4 + n[1] * 2;
    case '원기둥의 겉넓이':
      return n[0] * n[0] * pi * 2 + n[0] * 2 * pi * n[1];
    case '원기둥의 부피':
      return n[0] * n[0] * pi * n[1];
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

// The number of the asked thing, read from the picture as it is drawn
function findObject({ question, visual }: Problem): number {
  if (visual?.kind !== 'objects') throw new Error('no objects');
  expect([...visual.items].sort()).toEqual(['ball', 'can', 'party-hat']);
  const html = renderToStaticMarkup(createElement(ProblemDiagram, { visual }));
  const drawn = [...html.matchAll(/([①②③])<\/div><img src="[^"]*obj-([\w-]+?)(?:-\w{8})?\.webp"/g)];
  expect(drawn.map((m) => m[1]).join('')).toBe('①②③');
  const solid = question.match(/^그림에서 (.+) 모양의 물건은 몇 번인가요\?$/)?.[1] ?? '';
  return drawn.findIndex((m) => m[2] === LOOKS_LIKE[solid]) + 1;
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  const questions = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateRoundSolidsProblem(difficulty);
    seen.add(p.subtopic);
    questions.add(p.question);
    const answer = p.correctAnswer as number;
    const visual = p.visual as Visual | undefined;
    expect(p.topicId).toBe('roundSolids');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(p.question).not.toContain('\n');
    expect(Number.isFinite(answer) && answer > 0).toBe(true);
    // At most two decimal places, as in 6.28
    expect(Math.round(answer * 100) / 100).toBe(answer);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(200);

    if (p.subtopic === OBJECTS) expect(findObject(p)).toBe(answer);
    else expect(solve(p.question, p.subtopic, visual)).toBeCloseTo(answer, 9);

    // 원주율 is stated whenever it is needed, and easy combinations only below hard
    const pi = Number(p.question.match(PI_NOTE)?.[1]);
    const needsPi = /옆면의 가로|넓이|둘레|부피|전개도$/.test(p.subtopic);
    expect(p.question.includes('원주율')).toBe(needsPi);
    if (needsPi) {
      expect([3, 3.1, 3.14]).toContain(pi);
      if (/넓이|둘레|부피|돌려/.test(p.subtopic)) expect(pi).toBe(3);
      if (pi !== 3 && difficulty !== 'hard')
        expect([10, 20]).toContain((visual?.size?.[0] ?? 0) * 2);
    }

    if (p.subtopic === OBJECTS) {
      expect(p.explanations.at(-1)?.content).toContain(`${answer}번`);
      continue;
    }
    if (p.subtopic === COMPARE) {
      expect(visual).toBeUndefined();
      expect(p.explanations.at(-1)?.content).toMatch(new RegExp(`${answer}(번|개)`));
      continue;
    }
    // Every other problem shows a picture whose lengths are the ones in the question
    expect(visual?.kind).toBe('round-solid');
    if (!visual) continue;
    // A "?" in the picture stands on the very length the question asks for
    for (const [key, label] of Object.entries(visual.labels ?? {})) {
      if (label === '?') expect(p.question).toMatch(ASKED[key]);
    }
    for (const label of Object.values(visual.labels ?? {})) {
      expect(label).toMatch(/^(\?|\d+(\.\d+)?cm)$/);
      if (label !== '?' && p.subtopic !== '원뿔의 모선과 높이') expect(p.question).toContain(label);
    }
    expect(renderToStaticMarkup(createElement(RoundSolidDiagram, visual))).toContain('<svg');
  }

  expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(questions.size).toBeGreaterThan(40);
});

test('compare clues cover every solid and both question forms', () => {
  const forms = new Set<string>();
  const answers = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const p = generateRoundSolidsProblem(pickDifficulty(i));
    if (p.subtopic !== COMPARE) continue;
    const form = p.question.includes('몇 번') ? 'choice' : 'count';
    forms.add(form);
    answers.add(`${form}${p.correctAnswer}`);
  }
  expect([...forms].sort()).toEqual(['choice', 'count']);
  expect([...answers].sort()).toEqual([
    'choice1',
    'choice2',
    'choice3',
    'count1',
    'count2',
    'count3',
  ]);
});

const pickDifficulty = (i: number): Difficulty => (i % 2 ? 'easy' : 'medium');

function each(check: (p: Problem, difficulty: Difficulty) => void) {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) check(generateRoundSolidsProblem(difficulty), difficulty);
  }
}
const said = (p: Problem) => p.explanations.map((e) => e.content).join('\n');

// The value of "12 × 6", "(30 + 8) × 2" and the like
function value(expression: string): number {
  const tokens = expression.match(/\d+(?:\.\d+)?|[+\-×÷()]/g) ?? [];
  let at = 0;
  const atom = (): number => {
    const token = tokens[at++];
    if (token !== '(') return Number(token);
    const inner = sum();
    at++;
    return inner;
  };
  const product = (): number => {
    let left = atom();
    while (tokens[at] === '×' || tokens[at] === '÷')
      left = tokens[at++] === '×' ? left * atom() : left / atom();
    return left;
  };
  const sum = (): number => {
    let left = product();
    while (tokens[at] === '+' || tokens[at] === '-')
      left = tokens[at++] === '+' ? left + product() : left - product();
    return left;
  };
  return sum();
}

test('every calculation in an explanation is right, however many steps it chains', () => {
  expect(value('(30 + 8) × 2')).toBe(76);
  expect(value('20 × 8 + 4 × 8')).toBe(192);
  const chains = { single: 0, long: 0 };
  each((p) => {
    for (const [chain] of said(p).matchAll(/(?:[\d(][\d.()+\-×÷ ]*? = )+\d+(?:\.\d+)?/g)) {
      const sides = chain.split(' = ');
      chains[sides.length > 2 ? 'long' : 'single']++;
      for (const side of sides) {
        if (Math.abs(value(side) - value(sides[0])) > 1e-9)
          throw new Error(`${p.subtopic}: ${chain}`);
      }
    }
  });
  expect(chains.single).toBeGreaterThan(0);
  expect(chains.long).toBeGreaterThan(0);
});

test('a hint points at the idea and leaves the answer to the child', () => {
  each((p) => {
    const { hint, question, subtopic } = p;
    // No formula to copy the numbers into, and never the answer itself
    expect(hint).not.toContain('=');
    expect(hint).not.toContain(`${p.correctAnswer}cm`);
    if (/구성 요소$/.test(subtopic)) {
      // "두 원을 밑면이라고 해요" used to give the number of 밑면 away
      expect(hint).not.toMatch(/\d|두 원|두 밑면/);
      const asked = question.includes('높이는')
        ? '높이'
        : question.includes('꼭짓점은')
          ? '뾰족한'
          : question.includes('옆면은 몇')
            ? '굽은 면'
            : '평평한';
      expect(hint).toContain(asked);
    }
    if (subtopic === '전개도에서 옆면의 세로') expect(hint).not.toContain('높이와 같아요');
    if (subtopic === '원뿔의 모선과 높이') {
      const asked = question.includes('모선')
        ? '모선은'
        : question.includes('지름')
          ? '반지름'
          : '높이는';
      expect(hint).toContain(asked);
    }
    if (subtopic === COMPARE) {
      const asked = question.includes('돌려')
        ? '돌리는'
        : /본 모양|보아도/.test(question)
          ? '보면'
          : '평평한 면';
      expect(hint).toContain(asked);
    }
  });
});

test('comparing the three solids explains the very feature the question asks about', () => {
  const FEATURES: [RegExp, string][] = [
    [/^밑면이/, '구는 밑면이 없어요.'],
    [/^(평평한|굽은) 면이/, '구는 전체가 굽은 면 하나예요.'],
    [/^뾰족한/, '뾰족한 꼭짓점은 원뿔에만 있어요.'],
    [/^위에서 본/, '위에서 보면 원기둥, 원뿔, 구 모두 원으로 보여요.'],
    [/^앞에서 본/, '앞에서 보면 원기둥은 직사각형, 원뿔은 삼각형, 구는 원으로 보여요.'],
    [/^옆에서 본/, '옆에서 보면 원기둥은 직사각형, 원뿔은 삼각형, 구는 원으로 보여요.'],
    [/^어느 방향/, '구는 어느 방향에서 보아도 원이에요.'],
    [/돌려 만든$/, '반원을 지름을 기준으로 돌리면 구가 돼요.'],
  ];
  const seen = new Set<string>();
  each((p) => {
    if (p.subtopic !== COMPARE) return;
    const [, clue] = p.question.match(/^(?:원기둥, 원뿔, 구 중에서 )?(.+) 도형은 /) ?? [];
    const [, feature] = FEATURES.find(([asked]) => asked.test(clue)) ?? [];
    seen.add(feature ?? clue);
    expect(p.explanations).toHaveLength(2);
    expect(p.explanations[0].content).toContain(feature ?? 'no feature');
    // The last step names the solids the clue is true for
    const last = p.explanations[1].content;
    const named = TRUE_FOR[clue].join(', ');
    expect(last).toContain(
      p.question.includes('몇 번') ? `${clue} 도형은 ${named}` : `${clue} 도형: ${named} →`,
    );
  });
  expect([...seen].sort()).toEqual(FEATURES.map(([, feature]) => feature).sort());
});

test('the things in the picture are explained in the order they are drawn', () => {
  let checked = 0;
  each((p) => {
    if (p.visual?.kind !== 'objects') return;
    checked++;
    const lines = p.explanations[0].content.split('\n');
    expect(lines.map((line) => line[0]).join('')).toBe('①②③');
    p.visual.items.forEach((item, i) => {
      const [solid] = Object.entries(LOOKS_LIKE).find(([, looks]) => looks === item) ?? [];
      expect(lines[i]).toEndWith(` ${solid} 모양이에요.`);
    });
  });
  expect(checked).toBeGreaterThan(0);
});

test('a length is worked out before it is used', () => {
  const seen = new Set<string>();
  each((p) => {
    const text = said(p);
    const n = numbers(p.question.replace(PI_NOTE, ''));
    const pi = Number(p.question.match(PI_NOTE)?.[1]);
    if (p.subtopic === '원기둥의 겉넓이') {
      const [r, h] = n;
      // The diameter used to appear from nowhere in "4 × 3 × 9"
      const lines = [
        `${r} × ${r} × 3 = ${r * r * 3}cm²`,
        `${r} × 2 = ${r * 2}cm`,
        `${r * 2} × 3 = ${r * 6}cm`,
        `가로 ${r * 6}cm, 세로 ${h}cm인 직사각형`,
        `밑면은 2개라서 ${r * r * 3} × 2 = `,
        ` = ${r * r * 6}cm²\n밑면 2개의 넓이와 옆면의 넓이를 더해요.`,
        `${r * r * 6} + ${r * 6 * h} = ${p.correctAnswer}cm²`,
      ];
      expect(lines.map((line) => text.indexOf(line) >= 0)).toEqual(lines.map(() => true));
      expect(lines.map((line) => text.indexOf(line))).toEqual(
        lines.map((line) => text.indexOf(line)).sort((a, b) => a - b),
      );
      seen.add(p.subtopic);
    }
    if (p.subtopic === '옆면의 가로로 밑면의 지름·반지름 구하기') {
      const diameter = Math.round(n[0] / pi);
      expect(text).toContain(`밑면의 둘레는 ${n[0]}cm예요.`);
      expect(text).toContain('지름은 둘레 ÷ 원주율이에요.');
      if (pi === 3) {
        expect(text).toContain(`${n[0]} ÷ 3 = ${diameter}cm`);
      } else {
        // 31.4 ÷ 3.14 is worked out as a division of natural numbers
        const shift = pi === 3.1 ? 10 : 100;
        expect(text).toContain(`두 수에 똑같이 ${shift}을 곱해`);
        expect(text).toContain(
          `${n[0]} ÷ ${pi} = ${Math.round(n[0] * shift)} ÷ ${Math.round(pi * shift)} = ${diameter}cm`,
        );
      }
      seen.add(`${p.subtopic} ${pi}`);
    }
    // A product beyond the times table is split at the tens
    for (const [line, a, b, c] of text.matchAll(/(\d+) × (\d+) = (\d+)cm[²³]/g)) {
      const split = Number(a) > 10 && Number(a) % 10 > 0 && Number(b) < 10 && Number(c) > 50;
      if (split) throw new Error(`${p.subtopic}: ${line} is left for the child to work out`);
    }
  });
  expect(seen.size).toBe(4);
});

type Attrs = Record<string, string>;
const draw = (props: Partial<ComponentProps<typeof RoundSolidDiagram>>) => {
  const html = renderToStaticMarkup(
    createElement(RoundSolidDiagram, { kind: 'round-solid', solid: 'cylinder', ...props }),
  );
  const all = (tag: string): Attrs[] =>
    [...html.matchAll(new RegExp(`<${tag} ([^>]*?)/?>(?:([^<]*)</${tag}>)?`, 'g'))].map(
      ([, attrs, text]) => ({
        text,
        ...Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])),
      }),
    );
  const text = (label: string) => all('text').find((t) => t.text === label) as Attrs;
  return { all, text };
};

test('the width of the side in a net is a dimension line as long as the side', () => {
  for (const size of [
    [1, 12],
    [2, 5],
    [10, 3],
  ] as [number, number][]) {
    for (const width of ['?', '6.28cm']) {
      const net = draw({ solid: 'cylinder-net', size, labels: { height: '5cm', width } });
      const [side] = net.all('rect');
      const [left, right] = [Number(side.x), Number(side.x) + Number(side.width)];
      const span = net
        .all('line')
        .find((l) => Math.abs(+l.x1 - left) < 0.01 && Math.abs(+l.x2 - right) < 0.01);
      const lowest = Math.max(...net.all('circle').map((c) => Number(c.cy) + Number(c.r)));
      expect(Number(span?.y1)).toBeGreaterThan(lowest);
      expect(Number(net.text(width).x)).toBeCloseTo((left + right) / 2, 6);
      expect(net.text(width)['text-anchor']).toBe('middle');
      expect(Number(net.text(width).y)).toBeGreaterThanOrEqual(Number(span?.y1));
      // The side is as tall as the height says, next to its real 밑면의 둘레
      expect(Number(side.height) / Number(side.width)).toBeCloseTo(
        size[1] / (size[0] * 2 * Math.PI),
        6,
      );
    }
  }
});

test('the height of a cone is written outside its slanted sides', () => {
  for (const size of [
    [2, 12],
    [5, 12],
    [8, 6],
  ] as [number, number][]) {
    for (const height of ['?', '12cm']) {
      const cone = draw({ solid: 'cone', size, labels: { radius: '5cm', height } });
      const [center] = cone.all('circle');
      const radius = cone.all('line').find((l) => l.x1 === center.cx && l.y1 === l.y2) as Attrs;
      const leftmost = Number(center.cx) - (Number(radius.x2) - Number(center.cx));
      expect(cone.text(height)['text-anchor']).toBe('end');
      expect(Number(cone.text(height).x)).toBeLessThan(leftmost - 5);
    }
  }
});

test('one scale fits every size the lab can show', () => {
  const fit: [number, number] = [5, 10];
  const unit = { net: new Set<string>(), height: new Set<string>(), radius: new Set<string>() };
  for (let radius = 1; radius <= 5; radius++) {
    for (let height = 1; height <= 10; height++) {
      const size: [number, number] = [radius, height];
      const labels = { radius: `${radius}cm`, height: `${height}cm`, width: `${radius * 6}cm` };
      const [side] = draw({ solid: 'cylinder-net', size, fit, labels }).all('rect');
      unit.net.add((Number(side.height) / height).toFixed(3));
      unit.net.add((Number(side.width) / (radius * 2 * Math.PI)).toFixed(3));
      const cylinder = draw({ size, fit, labels });
      const edge = cylinder.all('line').find((l) => l.x1 === l.x2) as Attrs;
      unit.height.add(((Number(edge.y2) - Number(edge.y1)) / height).toFixed(3));
      unit.radius.add((Number(cylinder.all('ellipse')[0].rx) / radius).toFixed(3));
    }
  }
  expect(unit.net.size).toBe(1);
  expect(unit.height.size).toBe(1);
  expect([...unit.radius]).toEqual([...unit.height]);
});

test('the diagram and the lab render without throwing', async () => {
  const solids = ['cylinder', 'cone', 'sphere', 'cylinder-net'] as const;
  const labels = { radius: '5cm', height: '?', slant: '13cm', width: '31.4cm' };
  for (const solid of solids) {
    for (const size of [undefined, [1, 10], [5, 1], [10, 3]] as const) {
      const html = renderToStaticMarkup(
        createElement(RoundSolidDiagram, {
          kind: 'round-solid',
          solid,
          size: size && [...size],
          labels,
        } as Visual),
      );
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      expect(html).toContain('5cm');
      // Every coordinate stays inside the 240 × 190 view box
      for (const [, value] of html.matchAll(/ (?:x|y|x1|x2|y1|y2|cx|cy)="(-?[\d.]+)"/g)) {
        expect(Number(value)).toBeGreaterThanOrEqual(0);
        expect(Number(value)).toBeLessThanOrEqual(240);
      }
    }
    expect(
      renderToStaticMarkup(
        createElement(RoundSolidDiagram, {
          kind: 'round-solid',
          solid,
          labels: { diameter: '8cm' },
        }),
      ),
    ).toContain('8cm');
  }
  const { RoundSolidsLab } = await importLabs(() => import('../../components/Lab/RoundSolidsLab'));
  const lab = renderToStaticMarkup(createElement(RoundSolidsLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  expect(lab).toContain('핵심 개념');
  expect(lab).toContain('원기둥의 전개도');
  expect(lab).toContain('4 × 3 = 12cm');
  expect(lab).toContain('줄인 정도가 달라');
});
