import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateAnglesProblem } from './angles';

type Point = [number, number];

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 800;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '각의 크기 비교',
    '각도기로 각도 재기',
    '예각과 둔각 찾기',
    '각도 어림하기',
    '각도의 합과 차',
  ],
  medium: [
    '각도기로 각도 재기',
    '각도기의 눈금 바르게 읽기',
    '예각과 둔각의 수',
    '이어 붙인 각의 각도',
    '더 가깝게 어림한 각도',
    '삼각형의 세 각의 크기의 합',
    '사각형의 네 각의 크기의 합',
    '삼각자 두 개로 만든 각도',
  ],
  hard: [
    '두 각도의 차로 각도 재기',
    '더 가깝게 어림한 각도',
    '삼각자 두 개로 만든 각도',
    '모르는 두 각의 각도의 합',
    '크고 작은 예각과 둔각의 수',
    '한 점에 모은 네 각',
    '똑같이 나눈 각의 각도',
  ],
};

const sample = (difficulty: Difficulty) =>
  Array.from({ length: RUNS }, () => generateAnglesProblem(difficulty));
const problems = DIFFICULTIES.flatMap(sample);
const shapesOf = (p: Problem): FigureShape[] =>
  p.visual?.kind === 'figure' ? p.visual.shapes : [];
const degrees = (text: string) => [...text.matchAll(/(\d+)°/g)].map((m) => Number(m[1]));
const total = (list: number[]) => list.reduce((sum, n) => sum + n, 0);

// The angle a pupil would measure in the picture between the lines from `at` to two other points
function between(at: Point, a: Point, b: Point) {
  const [u, v] = [a, b].map(([x, y]) => [x - at[0], y - at[1]]);
  const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}
const drawnAt = ({ points }: FigureShape, i: number) =>
  between(
    points[i],
    points[(i + points.length - 1) % points.length],
    points[(i + 1) % points.length],
  );
// The size of a corner by its letters, such as ㄱㅇㄴ, from where the letters stand
function named(shape: FigureShape, name: string) {
  const [a, at, b] = [...name].map((letter) => shape.points[shape.names?.indexOf(letter) ?? -1]);
  return between(at, a, b);
}
const asked = (p: Problem) => p.question.match(/각 ([ㄱ-ㅎ]{3})의 크기는 몇 도/)?.[1] ?? '';
const picked = (sizes: number[], is: (n: number) => boolean) => {
  const right = sizes.filter(is);
  expect(right).toHaveLength(1);
  return sizes.indexOf(right[0]) + 1;
};
const isKind = (p: Problem) =>
  p.question.includes('예각은') ? (n: number) => n < 89.9 : (n: number) => n > 90.1;

// The answer worked out again from the question and the picture only
function solve(p: Problem): number {
  const shapes = shapesOf(p);
  const [shape] = shapes;
  const n = degrees(p.question);
  switch (p.subtopic) {
    case '각의 크기 비교': {
      const sizes = shapes.map((s) => drawnAt(s, 1));
      const [low, middle, high] = [...sizes].sort((a, b) => a - b);
      expect(Math.min(middle - low, high - middle)).toBeGreaterThan(24.9);
      return sizes.indexOf(p.question.includes('가장 큰') ? high : low) + 1;
    }
    case '예각과 둔각 찾기': {
      const sizes = shapes.map((s) => drawnAt(s, 1));
      expect(shapes.filter((s) => s.rightAngles)).toHaveLength(1);
      expect(drawnAt(shapes.find((s) => s.rightAngles) as FigureShape, 1)).toBeCloseTo(90, 1);
      return picked(sizes, isKind(p));
    }
    case '각도 어림하기': {
      const size = drawnAt(shape, 1);
      expect(n).toHaveLength(3);
      for (let i = 1; i < n.length; i++) expect(n[i] - n[i - 1]).toBeGreaterThanOrEqual(30);
      return picked(n, (choice) => Math.abs(choice - size) < 0.1);
    }
    case '각도의 합과 차': {
      const [a, b] = shapes.map((s) => degrees(s.angles?.[1] ?? '')[0]);
      return p.question.includes('합은') ? a + b : Math.abs(a - b);
    }
    case '각도기로 각도 재기':
      return named(shape, asked(p));
    case '각도기의 눈금 바르게 읽기':
      expect(n[0]).toBeCloseTo(180 - named(shape, 'ㄱㄴㄷ'), 1);
      return named(shape, 'ㄱㄴㄷ');
    case '예각과 둔각의 수':
      expect(new Set(n).size).toBe(5);
      return n.filter(isKind(p)).length;
    case '더 가깝게 어림한 각도': {
      const [size, guesses] = shape ? [named(shape, 'ㄱㄴㄷ'), n] : [n[0], n.slice(1)];
      const gaps = guesses.map((guess) => Math.round(Math.abs(guess - size)));
      const least = Math.min(...gaps);
      expect(gaps.filter((gap) => gap === least)).toHaveLength(1);
      return guesses[gaps.indexOf(least)];
    }
    case '이어 붙인 각의 각도': {
      if (n.length) expect(named(shape, 'ㄱㅇㄷ')).toBeCloseTo(n[0], 1);
      const labels = (shape.angles ?? []).flatMap((label) => degrees(label ?? ''));
      expect(labels).toHaveLength(n.length ? 1 : 2);
      return n.length ? n[0] - labels[0] : total(labels);
    }
    case '삼각형의 세 각의 크기의 합':
    case '사각형의 네 각의 크기의 합':
    case '한 점에 모은 네 각': {
      const labels = (shape.angles ?? []).filter((label) => label);
      expect(labels.filter((label) => label === '?')).toHaveLength(1);
      expect(labels).toHaveLength(p.subtopic.startsWith('삼각형') ? 3 : 4);
      if (shape.names) expect(named(shape, asked(p))).toBeCloseTo(Number(p.correctAnswer), 1);
      return (labels.length === 3 ? 180 : 360) - total(degrees(labels.join()));
    }
    case '모르는 두 각의 각도의 합': {
      const three = p.question.includes('삼각형');
      expect(shape.points).toHaveLength(three ? 3 : 4);
      expect(shape.angles?.filter((label) => label && '㉠㉡'.includes(label))).toEqual([
        '㉠',
        '㉡',
      ]);
      return (three ? 180 : 360) - total(degrees(shape.angles?.join() ?? ''));
    }
    case '삼각자 두 개로 만든 각도':
      return drawnAt(shape, shape.angles?.indexOf('?') ?? -1);
    case '두 각도의 차로 각도 재기':
      return named(shape, 'ㄱㅇㄷ') - named(shape, 'ㄴㅇㄷ');
    case '크고 작은 예각과 둔각의 수': {
      const ends = shape.points.filter(([x, y]) => x || y);
      expect(ends).toHaveLength(Number(p.question.match(/각 (\d)개/)?.[1]) + 1);
      const sizes = ends.flatMap((a, i) => ends.slice(i + 1).map((b) => between([0, 0], a, b)));
      expect(Math.min(...sizes)).toBeCloseTo(n[0], 1);
      return sizes.filter(isKind(p)).length;
    }
    case '똑같이 나눈 각의 각도':
      return named(shape, asked(p));
  }
  throw new Error(`unknown subtopic ${p.subtopic}`);
}

test('each difficulty has its own mix of subtopics', () => {
  for (const difficulty of DIFFICULTIES) {
    const counts: Record<string, number> = {};
    for (const p of problems.filter((p) => p.difficulty === difficulty)) {
      counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
    expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.3);
  }
});

test('answers follow from the question and the picture', () => {
  for (const p of problems) {
    const answer = Number(p.correctAnswer);
    if (Math.abs(solve(p) - answer) > 0.1) {
      throw new Error(`${p.subtopic}: ${solve(p)}, not ${answer} in "${p.question}"`);
    }
    // Whole numbers a child can type; every degree is a multiple of 5
    expect(Number.isInteger(answer)).toBe(true);
    if (/몇 도/.test(p.question)) expect(answer % 5).toBe(0);
    expect(answer).toBeGreaterThan(0);
    expect(answer).toBeLessThanOrEqual(180);
  }
});

test('labels in the picture are the sizes that are drawn', () => {
  for (const p of problems) {
    for (const shape of shapesOf(p)) {
      shape.angles?.forEach((label, i) => {
        const [size] = degrees(label ?? '');
        if (size) expect(drawnAt(shape, i)).toBeCloseTo(size, 1);
      });
      for (const i of shape.rightAngles ?? []) expect(drawnAt(shape, i)).toBeCloseTo(90, 1);
      for (const { at, toward } of shape.rightMarks ?? []) {
        expect(between(at, ...toward)).toBeCloseTo(90, 1);
      }
      if (shape.open || shape.lines) continue;
      // A triangle or a quadrilateral that goes once around, so its corners add up
      const n = shape.points.length;
      expect(total(shape.points.map((_, i) => drawnAt(shape, i)))).toBeCloseTo((n - 2) * 180, 1);
    }
  }
});

test('the two set squares have their real angles and share a size', () => {
  for (const p of problems) {
    if (p.subtopic !== '삼각자 두 개로 만든 각도') continue;
    const [shape] = shapesOf(p);
    const answer = Number(p.correctAnswer);
    const joined = p.question.includes('이어 붙였습니다');
    expect(joined ? [75, 105, 120, 135, 150] : [15, 30, 45, 60]).toContain(answer);
    if (joined) {
      // The line where they touch splits the marked angle into one angle of each
      const [out1, out2] = [shape.points[1], shape.points.at(-1) as Point];
      const seam = shape.lines?.[0].to as Point;
      const parts = [between([0, 0], out1, seam), between([0, 0], seam, out2)].map(Math.round);
      expect([30, 60, 90]).toContain(parts[0]);
      expect([45, 90]).toContain(parts[1]);
      expect(parts[0] + parts[1]).toBe(answer);
    } else {
      const { points } = shape;
      const sizes = [points.slice(1, 3), points.slice(4, 6)].map(([a, b]) =>
        [between([0, 0], a, b), between(a, [0, 0], b), between(b, a, [0, 0])]
          .map(Math.round)
          .sort((x, y) => x - y)
          .join(),
      );
      expect(sizes.sort()).toEqual(['30,60,90', '45,45,90']);
    }
  }
});

test('explanations name the scale on the side of 0', () => {
  for (const p of problems) {
    const shape = shapesOf(p)[0];
    if (shape?.protractor === undefined) continue;
    const [baseX, baseY] = shape.points[shape.protractor + 1];
    expect(baseY).toBe(0);
    const read = baseX > 0 ? '안쪽' : '바깥쪽';
    const text = p.explanations.map((e) => e.content).join(' ');
    expect(text).toContain(`0부터 시작하는 ${read} 눈금을 읽`);
    if (text.includes('밑금')) expect(text).toContain(baseX > 0 ? '오른쪽 밑금' : '왼쪽 밑금');
  }
});

test('hints keep the answer to themselves and the wording stays in grade 4', () => {
  for (const p of problems) {
    const numbers = (p.hint.match(/\d+/g) ?? []).map(Number);
    expect(numbers).not.toContain(Number(p.correctAnswer));
    const text = [p.subtopic, p.question, p.hint, ...p.explanations.map((e) => e.content)].join(
      ' ',
    );
    expect(text).not.toMatch(
      /내각|외각|맞꼭지각|동위각|엇각|이등변|정삼각형|(예각|직각|둔각)삼각형/,
    );
    expect(text).not.toMatch(/[A-Za-z]/);
    // "120°이" would be read "120도이"
    expect(text).not.toMatch(/°(은|을|과|으로|이에요|이 )/);
  }
});

test('every picture is drawn', () => {
  for (const p of problems.slice(0, 40).concat(problems.slice(-40))) {
    if (p.visual?.kind !== 'figure') continue;
    const html = renderToStaticMarkup(createElement(FigureDiagram, p.visual));
    expect(html).toContain('role="img"');
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  }
});

test('the lab shows angles that add up', async () => {
  const { AnglesLab } = await importLabs(() => import('../../components/Lab/AnglesLab'));
  const html = renderToStaticMarkup(createElement(AnglesLab));
  expect(html).not.toMatch(/NaN|Infinity|undefined/);
  expect(html).toContain('각도 연구실');
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const [, terms, whole] = plain.match(/((?:\d+° \+ )+\d+°) = (\d+)°/) ?? [];
  expect(whole).toBe('180');
  expect(total(degrees(terms))).toBe(180);
  // The size, its kind and the difference from a right angle agree
  expect(plain).toContain('각 ㄱㄴㄷ = 50° (예각)');
  expect(plain).toContain('90° - 50° = 40°이므로 직각보다 40° 작아요');
});
