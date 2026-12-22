import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { importLabs } from '../testHelpers';
import { generateGeometryProblem } from './geometry';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 4000;
const UNIT_CHOICE = '알맞은 넓이의 단위';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '정다각형의 둘레',
    '직사각형의 둘레',
    '평행사변형의 둘레',
    '마름모의 둘레',
    '1cm²로 넓이 재기',
    '직사각형의 넓이',
    '정사각형의 넓이',
    UNIT_CHOICE,
    '평행사변형의 넓이',
    '삼각형의 넓이',
  ],
  medium: [
    '둘레로 변의 길이 구하기',
    '넓이의 단위 사이의 관계',
    '평행사변형의 넓이',
    '삼각형의 넓이',
    '사다리꼴의 넓이',
    '마름모의 넓이',
    '넓이로 모르는 길이 구하기',
  ],
  hard: [
    '둘레와 넓이의 관계',
    '둘레가 같은 두 도형',
    '단위를 바꾸어 넓이 구하기',
    '평행사변형의 밑변과 높이',
    '삼각형의 넓이로 길이 구하기',
    '사다리꼴의 넓이로 길이 구하기',
    '마름모의 넓이로 대각선 구하기',
    '넓이가 같은 두 도형',
    '직사각형으로 나누어 넓이 구하기',
  ],
};
// Unit conversions cannot stay under 200
const LIMITS: Record<string, number> = {
  '넓이의 단위 사이의 관계': 9_000_000,
  '단위를 바꾸어 넓이 구하기': 9000,
};
const SIDES: Record<string, number> = {
  정삼각형: 3,
  정사각형: 4,
  마름모: 4,
  정오각형: 5,
  정육각형: 6,
  정팔각형: 8,
  정십각형: 10,
};
// Written out by hand: centimetres in each unit of length
const CM: Record<string, number> = { cm: 1, m: 100, km: 100_000 };
const PLACES: Record<number, string[]> = {
  1: ['우표 한 장', '색종이 한 장', '수학 교과서 표지', '스마트폰 화면'],
  2: ['교실 바닥', '농구 경기장', '학교 운동장', '도서관 바닥'],
  3: ['제주도', '서울특별시', '부산광역시', '우리나라 땅 전체'],
};

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

// The perimeter or area of a figure measured from its corners, so no formula of the generator is reused
type Point = [number, number];
const areaOf = (points: Point[]) =>
  Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return sum + x * ny - nx * y;
    }, 0),
  ) / 2;
const box = (w: number, h: number): Point[] => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h],
];
// The slant of these does not change the area, so any lean will do
const parallelogram = (b: number, h: number): Point[] => [
  [0, 0],
  [b, 0],
  [b + 2, h],
  [2, h],
];
const triangle = (b: number, h: number): Point[] => [
  [0, 0],
  [b, 0],
  [1, h],
];
const trapezoid = (top: number, bottom: number, h: number): Point[] => [
  [0, 0],
  [bottom, 0],
  [1 + top, h],
  [1, h],
];
const rhombus = (d1: number, d2: number): Point[] => [
  [d1 / 2, 0],
  [d1, d2 / 2],
  [d1 / 2, d2],
  [0, d2 / 2],
];

// Area of the figure whose lengths are all given in the text
function describedArea(text: string): number {
  const n = numbers(text);
  if (text.includes('평행사변형')) return areaOf(parallelogram(n[0], n.at(-1) as number));
  if (text.includes('삼각형')) return areaOf(triangle(n[0], n[1]));
  if (text.includes('마름모')) return areaOf(rhombus(n[0], n[1]));
  if (text.includes('직사각형')) return areaOf(box(n[0], n[1]));
  throw new Error(`no figure in "${text}"`);
}

// Puts the answer back into the question and checks that everything fits together
function verify(subtopic: string, question: string, answer: number) {
  const n = numbers(question.replace(/넓이가 1cm²인 정사각형/g, ''));
  switch (subtopic) {
    case '정다각형의 둘레':
    case '마름모의 둘레': {
      const name = question.match(/정.각형|마름모/)?.[0] ?? '';
      return expect(answer).toBe(new Array(SIDES[name]).fill(n[0]).reduce((a, b) => a + b, 0));
    }
    case '직사각형의 둘레':
    case '평행사변형의 둘레':
      expect(n[0]).not.toBe(n[1]);
      return expect(answer).toBe(n[0] + n[1] + n[0] + n[1]);
    case '1cm²로 넓이 재기':
      if (question.includes('더 넓은가요')) return expect(n[1] + answer).toBe(n[0]);
      // The extra squares must not fill a whole row
      if (n.length === 3) expect(n[2]).toBeLessThan(n[0]);
      return expect(answer).toBe(areaOf(box(n[0], n[1])) + (n[2] ?? 0));
    case '직사각형의 넓이':
      expect(n[0]).not.toBe(n[1]);
      return expect(answer).toBe(areaOf(box(n[0], n[1])));
    case '정사각형의 넓이':
      return expect(answer).toBe(areaOf(box(n[0], n[0])));
    case UNIT_CHOICE:
      expect(question.split('\n').slice(1)).toEqual(['① cm²', '② m²', '③ km²']);
      return expect(PLACES[answer]).toContain(question.split('의 넓이를')[0]);
    case '평행사변형의 넓이':
      // 밑변, 다른 한 변, 높이: the height is shorter than the slanted side
      if (n.length === 3) {
        expect(n[2]).toBeLessThan(n[1]);
        expect(n[0]).not.toBe(n[1]);
      }
      return expect(answer).toBe(describedArea(question));
    case '삼각형의 넓이':
      return expect(answer).toBe(describedArea(question));
    case '마름모의 넓이':
      expect(n[0]).not.toBe(n[1]);
      return expect(answer).toBe(areaOf(rhombus(n[0], n[1])));
    case '사다리꼴의 넓이':
      expect(n[0]).toBeLessThan(n[1]);
      return expect(answer).toBe(areaOf(trapezoid(n[0], n[1], n[2])));
    case '둘레로 변의 길이 구하기': {
      if (n.length === 1) {
        const name = question.match(/정.각형|마름모/)?.[0] ?? '';
        return expect(answer * SIDES[name]).toBe(n[0]);
      }
      expect(question).toMatch(/직사각형|평행사변형/);
      return expect(n[1] + answer + n[1] + answer).toBe(n[0]);
    }
    case '넓이의 단위 사이의 관계': {
      const [, from, to] = question.match(/^\d+(\w+)²는 몇 (\w+)²인가요\?$/) ?? [];
      // Going straight between cm² and km² is outside the curriculum
      expect(['cm m', 'm cm', 'm km', 'km m']).toContain(`${from} ${to}`);
      return expect(n[0] * CM[from] ** 2).toBe(answer * CM[to] ** 2);
    }
    case '넓이로 모르는 길이 구하기':
      if (question.includes('정사각형')) return expect(areaOf(box(answer, answer))).toBe(n[0]);
      return expect(
        areaOf(question.includes('직사각형') ? box(n[1], answer) : parallelogram(n[1], answer)),
      ).toBe(n[0]);
    case '둘레와 넓이의 관계': {
      const square = question.includes('정사각형');
      const isArea = question.includes('넓이는');
      // The lengths of the sides, found by trying every whole number
      const fits = Array.from({ length: 40 }, (_, i) => i + 1)
        .map((h) => (square ? [h, h] : [n[1], h]))
        .filter(([w, h]) => (isArea ? w + h + w + h : areaOf(box(w, h))) === n[0]);
      expect(fits).toHaveLength(1);
      const [w, h] = fits[0];
      expect(w === h).toBe(square);
      return expect(answer).toBe(isArea ? areaOf(box(w, h)) : w + h + w + h);
    }
    case '둘레가 같은 두 도형': {
      const second = question.match(/이 (정.각형)의 한 변/)?.[1] ?? '';
      if (question.startsWith('가로')) {
        expect(second).toBe('정사각형');
        return expect(answer * 4).toBe(n[0] + n[1] + n[0] + n[1]);
      }
      const first = question.match(/정.각형/)?.[0] ?? '';
      expect(first).not.toBe(second);
      return expect(answer * SIDES[second]).toBe(n[0] * SIDES[first]);
    }
    case '단위를 바꾸어 넓이 구하기': {
      const [, w, wUnit, h, hUnit, asked] =
        question.match(/가로가 (\d+)(\w+), 세로가 (\d+)(\w+)인 .* 몇 (\w+)²인가요/) ?? [];
      const [width, height] = [Number(w) * CM[wUnit], Number(h) * CM[hUnit]];
      expect(width).not.toBe(height);
      expect(asked === 'm' ? ['cm', 'm'] : ['m', 'km']).toEqual(
        expect.arrayContaining([wUnit, hUnit]),
      );
      // At least one length has to be converted first
      expect([wUnit, hUnit].some((unit) => unit !== asked)).toBe(true);
      return expect(width * height).toBe(answer * CM[asked] ** 2);
    }
    case '평행사변형의 밑변과 높이': {
      const [a, b, base, height, other] = n;
      expect([base, other]).toEqual([a, b]);
      expect(a).not.toBe(b);
      // Each height is shorter than the side it leans against
      expect(height).toBeLessThan(b);
      expect(answer).toBeLessThan(a);
      return expect(areaOf(parallelogram(b, answer))).toBe(areaOf(parallelogram(a, height)));
    }
    case '삼각형의 넓이로 길이 구하기':
      return expect(areaOf(triangle(n[1], answer))).toBe(n[0]);
    case '사다리꼴의 넓이로 길이 구하기': {
      const [top, bottom, height, area] = question.includes('높이는')
        ? [n[0], n[1], answer, n[2]]
        : question.startsWith('윗변')
          ? [n[0], answer, n[1], n[2]]
          : [answer, n[0], n[1], n[2]];
      expect(top).toBeLessThan(bottom);
      return expect(areaOf(trapezoid(top, bottom, height))).toBe(area);
    }
    case '마름모의 넓이로 대각선 구하기':
      expect(answer).not.toBe(n[0]);
      return expect(areaOf(rhombus(n[0], answer))).toBe(n[1]);
    case '넓이가 같은 두 도형': {
      const [first, second] = question.split('넓이가 같은');
      const known = numbers(second)[0];
      const figure = second.match(/평행사변형|직사각형|삼각형/)?.[0] ?? '';
      expect(first).not.toContain(figure);
      return expect(describedArea(`${known}, ${answer} ${figure}`)).toBe(describedArea(first));
    }
    case '직사각형으로 나누어 넓이 구하기': {
      const [a, b, c, d] = n;
      expect(a).not.toBe(b);
      expect(c).not.toBe(d);
      if (question.includes('잘라 냈습니다')) {
        expect(c < a && d < b).toBe(true);
        return expect(answer).toBe(
          areaOf([
            [0, 0],
            [a, 0],
            [a, b - d],
            [a - c, b - d],
            [a - c, b],
            [0, b],
          ]),
        );
      }
      // The shared side of the second rectangle is shorter, so the figure has a step and no overlap
      if (question.includes('위쪽에 왼쪽')) {
        expect(c).toBeLessThan(a);
        return expect(answer).toBe(
          areaOf([
            [0, 0],
            [a, 0],
            [a, b],
            [c, b],
            [c, b + d],
            [0, b + d],
          ]),
        );
      }
      expect(question).toMatch(/오른쪽에 아래쪽|왼쪽에 위쪽/);
      expect(d).toBeLessThan(b);
      return expect(answer).toBe(
        areaOf([
          [0, 0],
          [a + c, 0],
          [a + c, d],
          [a, d],
          [a, b],
          [0, b],
        ]),
      );
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const questions: Record<string, Set<string>> = {};
  const counts: Record<string, number> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateGeometryProblem(difficulty);
    const answer = p.correctAnswer as number;
    questions[p.subtopic] ??= new Set();
    questions[p.subtopic].add(p.question);
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    const text = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join(' ');

    expect(p.topicId).toBe('geometry');
    expect(p.answerType).toBe('number');
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    verify(p.subtopic, p.question, answer);

    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(LIMITS[p.subtopic] ?? 200);
    // Neither the question nor the hint already shows the answer
    if (p.subtopic === UNIT_CHOICE) {
      expect(p.explanations.at(-1)?.content).toContain(`${answer}번`);
    } else {
      expect(p.question).not.toContain('\n');
      expect(numbers(p.question + p.hint)).not.toContain(answer);
      expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(answer);
    }
    expect(p.explanations.map((e) => e.title.split('단계: ')[0])).toEqual(
      p.explanations.map((_, k) => String(k + 1)),
    );

    // Circles and solids belong to grade 6
    expect(`${p.subtopic} ${text}`).not.toMatch(
      /원주|반지름|지름|반원|부피|겉넓이|각기둥|각뿔|cm³/,
    );
    // "40예요" should read "40이에요"
    for (const [, n, ending] of text.matchAll(/(\d+)(예요|이에요)/g)) {
      expect(ending).toBe('013678'.includes(n.slice(-1)) ? '이에요' : '예요');
    }
    // Particles after shape and length words
    for (const [, word, particle] of text.matchAll(
      /(각형|변형|사다리꼴|마름모|높이|길이|가로|세로|합)(은|는|이|가|과|와)(?=[\s,.?])/g,
    )) {
      const consonant = (word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0;
      expect(`${word}${particle}: ${'은이과'.includes(particle)}`).toBe(
        `${word}${particle}: ${consonant}`,
      );
    }
  }

  expect(Object.keys(questions).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  for (const [subtopic, seen] of Object.entries(questions)) {
    expect(`${subtopic}: ${seen.size >= 12}`).toBe(`${subtopic}: true`);
    expect(counts[subtopic] / RUNS).toBeLessThan(0.25);
  }
});

const importLab = () => importLabs(() => import('../../components/Lab/GeometryLab'));

test('lab triangle keeps its area wherever the top corner goes', async () => {
  const { triangleShape } = await importLab();
  for (let base = 4; base <= 12; base++) {
    for (let apex = -4; apex <= base + 4; apex++) {
      const { triangle, twin } = triangleShape(base, 6, apex) as Record<string, Point[]>;
      expect(areaOf(triangle)).toBe((base * 6) / 2);
      expect(areaOf(twin)).toBe((base * 6) / 2);
      // Turning the triangle half around a shared side gives the twin, so two corners are the same
      const shared = triangle.filter(([x, y]) => twin.some(([tx, ty]) => tx === x && ty === y));
      expect(shared).toHaveLength(2);
      // The two make a parallelogram: its top is as long as the base
      const top = twin.filter(([, y]) => y === 6).map(([x]) => x);
      expect(Math.abs(top[0] - top[1])).toBe(base);
      // Everything stays on the 320 wide drawing
      for (const [x] of [...triangle, ...twin]) {
        expect(84 + x * 12).toBeGreaterThanOrEqual(0);
        expect(84 + x * 12).toBeLessThanOrEqual(320);
      }
    }
  }
});

test('lab sides close into a polygon and unroll into one line as long as the perimeter', async () => {
  const {
    AreaUnitPanel,
    GeometryLab,
    ParallelogramPanel,
    PerimeterPanel,
    TrianglePanel,
    unrollSides,
  } = await importLab();

  const figures: [number[], number[]][] = [
    [
      [6, 4, 6, 4],
      [90, 90, 90, 90],
    ],
    [
      [6, 4, 6, 4],
      [60, 120, 60, 120],
    ],
    ...[3, 5, 8].map((n): [number[], number[]] => [
      new Array(n).fill(5),
      new Array(n).fill(360 / n),
    ]),
  ];
  for (const [lengths, turns] of figures) {
    for (const open of [0, 0.35, 1]) {
      const sides = unrollSides(lengths, turns, open);
      expect(sides.map((s) => s.index).sort()).toEqual(lengths.map((_, i) => i));
      const ends = sides.map((s) => [
        s.x + Math.cos(s.heading) * s.length,
        s.y + Math.sin(s.heading) * s.length,
      ]);
      // Neighbouring sides stay joined all the way
      for (let i = 1; i < sides.length; i++) {
        expect(sides[i].x).toBeCloseTo(ends[i - 1][0], 9);
        expect(sides[i].y).toBeCloseTo(ends[i - 1][1], 9);
      }
      const [endX, endY] = ends[ends.length - 1];
      const gap = Math.hypot(endX - sides[0].x, endY - sides[0].y);
      const perimeter = lengths.reduce((a, b) => a + b, 0);
      if (open === 0) expect(gap).toBeCloseTo(0, 9);
      if (open === 1) {
        expect(gap).toBeCloseTo(perimeter, 9);
        for (const s of sides) expect(s.y).toBeCloseTo(0, 9);
      }
    }
  }

  const lab = renderToStaticMarkup(createElement(GeometryLab));
  for (const tab of ['둘레', '넓이 단위', '평행사변형', '삼각형', '사다리꼴', '마름모']) {
    expect(lab).toContain(`${tab}</button>`);
  }
  expect(lab).not.toMatch(/원주|원의 넓이|반지름/);
  const panels: [string, string[]][] = [
    [
      renderToStaticMarkup(createElement(PerimeterPanel)),
      ['6 + 4 + 6 + 4 = 20cm', '(6 + 4) × 2 ='],
    ],
    [renderToStaticMarkup(createElement(AreaUnitPanel)), ['100 × 20 =', '3 × 10000 = 30000']],
    [renderToStaticMarkup(createElement(ParallelogramPanel)), ['8 × 5 =', '높이 5cm']],
    [renderToStaticMarkup(createElement(TrianglePanel)), ['(8 × 6) ÷ 2 =', '꼭짓점 옮기기']],
  ];
  for (const [html, texts] of [[lab, []] as [string, string[]], ...panels]) {
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
    for (const text of texts) expect(html).toContain(text);
    for (const [svg] of html.matchAll(/<svg[^>]*>/g)) {
      expect(svg).toMatch(/aria-hidden="true"|role="img" aria-label="[^"]*[가-힣]/);
    }
  }
});
