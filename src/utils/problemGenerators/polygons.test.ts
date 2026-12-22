import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateProblem } from '.';
import {
  cellsOf,
  equalAnglesOnly,
  equalSidesOnly,
  generatePolygonsProblem,
  irregular,
  outlineOf,
  PIECES,
  type PieceId,
  regular,
  TARGETS,
  toPoint,
  turnsOf,
} from './polygons';

type Point = [number, number];
type Visual = Extract<ProblemVisual, { kind: 'figure' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 500;
const WHY_NOT = '정다각형이 아닌 까닭';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '다각형의 이름과 변의 수',
    '다각형과 다각형이 아닌 도형',
    '정다각형의 변과 각',
    '정다각형의 모든 변의 길이의 합',
    '대각선 찾기',
    '정삼각형 조각으로 모양 채우기',
  ],
  medium: [
    WHY_NOT,
    '정다각형 찾기',
    '정다각형의 한 변의 길이',
    '한 꼭짓점에서 그을 수 있는 대각선의 수',
    '다각형의 대각선의 수',
    '사각형의 대각선의 성질',
    '한 가지 조각으로 모양 채우기',
    '모양 조각을 이어 붙여 만든 다각형',
  ],
  hard: [
    '변의 길이의 합이 같은 두 정다각형',
    '철사로 만든 정다각형',
    '더 그을 수 있는 대각선의 수',
    '대각선의 수로 다각형 알아내기',
    '사각형의 대각선의 길이',
    '두 가지 조각으로 모양 채우기',
    '조각을 바꾸어 모양 채우기',
  ],
};

const batches = Object.fromEntries(
  DIFFICULTIES.map((d) => [d, Array.from({ length: RUNS }, () => generatePolygonsProblem(d))]),
) as Record<Difficulty, Problem[]>;
const all = DIFFICULTIES.flatMap((d) => batches[d]);

const add = (values: number[]) => values.reduce((a, b) => a + b, 0);
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const near = (a: number, b: number, by = 0.01) => Math.abs(a - b) < by;
const same = (values: number[], by = 0.01) => values.every((v) => near(v, values[0], by));
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sidesOf = (p: Point[]) => p.map((a, i) => dist(a, p[(i + 1) % p.length]));
const cross = (o: Point, a: Point, b: Point) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
// Size of each angle on the inner side, for corners that go around to the left
const anglesOf = (p: Point[]) =>
  p.map((o, i) => {
    const [a, b] = [p[(i + 1) % p.length], p.at(i - 1) as Point];
    const dot = (a[0] - o[0]) * (b[0] - o[0]) + (a[1] - o[1]) * (b[1] - o[1]);
    return ((Math.atan2(cross(o, a, b), dot) * 180) / Math.PI + 360) % 360;
  });
const areaOf = (p: Point[]) => add(p.map((a, i) => cross([0, 0], a, p[(i + 1) % p.length]))) / 2;
const isRegular = (p: Point[]) => same(sidesOf(p)) && same(anglesOf(p), 0.5);
// Pairs of corners that no side joins
const joins = (n: number) => {
  const pairs: string[] = [];
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) if (b - a !== 1 && b - a !== n - 1) pairs.push(`${a},${b}`);
  return pairs;
};

const COUNTS: Record<string, number> = {
  삼: 3,
  사: 4,
  오: 5,
  육: 6,
  칠: 7,
  팔: 8,
  구: 9,
  십: 10,
};
const NAME = /정?[삼사오육칠팔구십]각형/g;
const sidesIn = (text: string) =>
  (text.match(NAME) ?? []).map((name) => COUNTS[name.at(-3) as string]);
const shapesOf = (problem: Problem) => (problem.visual as Visual).shapes;
// "① 가, ② 나" or one line each
const choicesOf = (question: string) =>
  [...question.matchAll(/[①②③] ([^①②③\n]+?)(?:, |에 |\s*중 |\n|$)/g)].map((m) => m[1]);
const only = <T>(list: T[], fits: (item: T) => boolean) => {
  const hits = list.flatMap((item, i) => (fits(item) ? [i + 1] : []));
  expect(hits).toHaveLength(1);
  return hits[0];
};
// How many of the smallest triangle a piece or a shape is worth, from the picture
const worth = (shapes: FigureShape[], title: string) => {
  const shape = shapes.find((s) => s.title === title) as FigureShape;
  const size = areaOf(shape.points) / (Math.sqrt(3) / 4);
  expect(near(size, Math.round(size), 1e-6)).toBe(true);
  return Math.round(size);
};
const PIECE_NAMES = ['정삼각형', '마름모', '사다리꼴', '정육각형'];
// "마름모 조각 3개" anywhere in a text
const piecesIn = (text: string) =>
  [...text.matchAll(/([가-힣]+) 조각 (\d+)개/g)].map((m) => ({ name: m[1], count: Number(m[2]) }));

const SOLVERS: Record<string, (problem: Problem) => number> = {
  '다각형의 이름과 변의 수': ({ question, visual }) => {
    if (!visual) {
      const sides = sidesIn(question);
      return sides.length === 1 ? sides[0] * 2 : add(sides);
    }
    const n = (visual as Visual).shapes[0].points.length;
    const choices = choicesOf(question);
    return choices.length ? only(choices, (name) => sidesIn(name)[0] === n) : n;
  },
  '다각형과 다각형이 아닌 도형': (problem) => {
    const { question, visual } = problem;
    if (!visual) return only(choicesOf(question), (name) => !name.match(NAME));
    const shapes = shapesOf(problem);
    for (const { points, open } of shapes)
      if (open) expect(dist(points[0], points.at(-1) as Point)).toBeGreaterThan(0.25);
    if (question.includes('몇 개')) return shapes.filter((s) => !s.open).length;
    expect(shapes.map((s) => s.title).join('')).toBe('①②③④');
    return only(shapes, (s) => Boolean(s.open) === question.includes('아닌'));
  },
  '정다각형의 변과 각': (problem) => {
    const [{ points, names = '', sides, angles }] = shapesOf(problem);
    expect(isRegular(points)).toBe(true);
    expect(sidesIn(problem.question)).toEqual([points.length]);
    const [given, asked] = [...problem.question.matchAll(/(?:변|각) ([ㄱ-ㅎ]{2,3})/g)].map((m) =>
      names.indexOf(angles ? m[1][1] : m[1][0]),
    );
    const labels = (angles ?? sides) as (string | null)[];
    expect(labels[asked]).toBe('?');
    expect(labels.filter(Boolean)).toHaveLength(2);
    const value = numbers(labels[given] as string)[0];
    if (angles) expect(near(anglesOf(points)[given], value)).toBe(true);
    return value;
  },
  '정다각형의 모든 변의 길이의 합': (problem) => {
    const [{ points, sides }] = shapesOf(problem);
    const [n] = sidesIn(problem.question);
    const [side] = numbers(problem.question);
    expect([points.length, sides?.[0], isRegular(points)]).toEqual([n, `${side}cm`, true]);
    return add(Array(n).fill(side));
  },
  '정다각형의 한 변의 길이': (problem) => {
    const [{ points, sides }] = shapesOf(problem);
    const [n] = sidesIn(problem.question);
    expect([points.length, sides?.[0], isRegular(points)]).toEqual([n, '?', true]);
    return numbers(problem.question)[0] / n;
  },
  '대각선 찾기': (problem) => {
    const [{ points, names = '', diagonals }] = shapesOf(problem);
    expect(sidesIn(problem.question)).toEqual([points.length]);
    const pairs = joins(points.length);
    if (diagonals) {
      expect(new Set(diagonals.map(String)).size).toBe(diagonals.length);
      expect(diagonals.every((d) => pairs.includes(String(d)))).toBe(true);
      return diagonals.length;
    }
    return only(choicesOf(problem.question), (choice) => {
      const ends = [...(choice.match(/[ㄱ-ㅎ]{2}/)?.[0] ?? '')].map((c) => names.indexOf(c));
      return pairs.includes(String(ends.toSorted((a, b) => a - b)));
    });
  },
  [WHY_NOT]: (problem) => {
    const [{ points, sides = [], angles = [], rightAngles = [] }] = shapesOf(problem);
    const [lengths, turns] = [sidesOf(points), anglesOf(points)];
    const written = sides.map((text) => numbers(text as string)[0]);
    expect(written).toHaveLength(points.length);
    expect(same(written.map((value, i) => value / lengths[i]))).toBe(true);
    angles.forEach((text, i) => {
      if (text) expect(near(numbers(text)[0], turns[i])).toBe(true);
    });
    for (const i of rightAngles) expect(near(turns[i], 90)).toBe(true);
    const [bySides, byAngles] = [same(lengths), same(turns, 0.5)];
    expect(bySides).not.toBe(byAngles);
    // The numbers in the picture are enough to tell
    const shown = angles.filter(Boolean);
    if (bySides) expect(new Set(shown).size).toBeGreaterThan(1);
    else expect([shown.length, rightAngles.length]).toContain(points.length);
    return only(problem.question.split('\n').slice(1), (line) =>
      line.includes(bySides ? '각의 크기가 모두 같지 않아서' : '변의 길이가 모두 같지 않아서'),
    );
  },
  '정다각형 찾기': (problem) => {
    const shapes = shapesOf(problem);
    for (const { points, equalSides = [] } of shapes) {
      const lengths = sidesOf(points);
      const groups = equalSides.map((group) => group.map((i) => lengths[i]));
      expect(groups.every((group) => same(group))).toBe(true);
      expect(new Set(groups.map(([length]) => length.toFixed(2))).size).toBe(groups.length);
    }
    return shapes.filter((s) => isRegular(s.points)).length;
  },
  '한 꼭짓점에서 그을 수 있는 대각선의 수': (problem) => {
    const [{ points, names = '' }] = shapesOf(problem);
    const from = names.indexOf(problem.question.match(/꼭짓점 (.)에서/)?.[1] as string);
    return joins(points.length).filter((pair) => numbers(pair).includes(from)).length;
  },
  '다각형의 대각선의 수': (problem) => joins(shapesOf(problem)[0].points.length).length,
  '더 그을 수 있는 대각선의 수': (problem) => {
    const [{ points, diagonals = [] }] = shapesOf(problem);
    expect(numbers(problem.question)).toEqual([diagonals.length]);
    const drawn = diagonals.map(String);
    return joins(points.length).filter((pair) => !drawn.includes(pair)).length;
  },
  '사각형의 대각선의 성질': (problem) => {
    const { question } = problem;
    return only(shapesOf(problem), ({ points: [a, b, c, d] }) => {
      const [across, up] = [dist(a, c), dist(b, d)];
      const cos = ((c[0] - a[0]) * (d[0] - b[0]) + (c[1] - a[1]) * (d[1] - b[1])) / (across * up);
      const halves = near((a[0] + c[0]) / 2, (b[0] + d[0]) / 2);
      // Whatever does not fit misses by enough to be seen
      const equal = near(across, up);
      if (!equal) expect(Math.min(across, up) / Math.max(across, up)).toBeLessThan(0.9);
      if (!near(cos, 0)) expect(Math.abs(cos)).toBeGreaterThan(0.25);
      if (question.includes('나누지 않는')) return !halves;
      return (
        (!question.includes('길이가 같') || equal) && (!question.includes('수직') || near(cos, 0))
      );
    });
  },
  '정삼각형 조각으로 모양 채우기': (problem) => worth(shapesOf(problem), '채울 모양'),
  '한 가지 조각으로 모양 채우기': (problem) => {
    const [piece, target] = shapesOf(problem);
    expect(problem.question).toContain(piece.title as string);
    return areaOf(target.points) / areaOf(piece.points);
  },
  '두 가지 조각으로 모양 채우기': (problem) => {
    const shapes = shapesOf(problem);
    const [{ name, count }] = piecesIn(problem.question);
    const rest = worth(shapes, '채울 모양') - worth(shapes, `${name} 조각`) * count;
    return rest / worth(shapes, shapes[1].title as string);
  },
  '조각을 바꾸어 모양 채우기': (problem) => {
    const shapes = shapesOf(problem);
    const into = problem.question.match(/모양을 ([가-힣]+) 조각으로만/)?.[1];
    const total = piecesIn(problem.question).map(
      ({ name, count }) => worth(shapes, `${name} 조각`) * count,
    );
    return add(total) / worth(shapes, `${into} 조각`);
  },
  '모양 조각을 이어 붙여 만든 다각형': (problem) => {
    const [{ points, lines = [] }] = shapesOf(problem);
    const sizes: Record<string, number> = { 정삼각형: 1, 마름모: 2, 사다리꼴: 3, 정육각형: 6 };
    const used = piecesIn(problem.question);
    const size = add(used.map(({ name, count }) => sizes[name] * count));
    expect(near(areaOf(points) / (Math.sqrt(3) / 4), size, 1e-6)).toBe(true);
    // Every piece is joined to another, and no corner lies on a straight side
    expect(lines.length).toBeGreaterThanOrEqual(add(used.map((u) => u.count)) - 1);
    expect(anglesOf(points).every((a) => !near(a, 180, 1))).toBe(true);
    return points.length;
  },
  '변의 길이의 합이 같은 두 정다각형': (problem) => {
    const [first, second] = shapesOf(problem);
    const [side] = numbers(problem.question);
    const answer = add(first.points.map(() => side)) / second.points.length;
    expect(sidesIn(problem.question).slice(0, 2)).toEqual([
      first.points.length,
      second.points.length,
    ]);
    expect(near(sidesOf(first.points)[0], side)).toBe(true);
    expect(near(sidesOf(second.points)[0], answer)).toBe(true);
    return answer;
  },
  '철사로 만든 정다각형': ({ question }) => {
    const [n] = sidesIn(question);
    // The whole wire comes first and what is left over last
    const [whole, side, ...others] = numbers(question);
    return (whole - (others.at(-1) as number)) / (n ?? side);
  },
  '대각선의 수로 다각형 알아내기': ({ question }) => {
    const [count, side = 1] = numbers(question);
    const n = [3, 4, 5, 6, 7, 8, 9, 10, 11].find(
      (k) => joins(k).filter((pair) => numbers(pair).includes(0)).length === count,
    ) as number;
    return n * side;
  },
  '사각형의 대각선의 길이': (problem) => {
    const { question } = problem;
    const [{ points, sides }] = shapesOf(problem);
    const [a, b, c, d] = points;
    const o: Point = [0, 0];
    // The picture is drawn in cm, so every length can be measured in it
    expect(near(dist(a, o), dist(c, o)) && near(dist(b, o), dist(d, o))).toBe(true);
    const given = [...question.matchAll(/(?:선분|변) (..)의 길이가 (\d+)cm/g)];
    const at: Record<string, Point> = { ㄱ: a, ㄴ: b, ㄷ: c, ㄹ: d, ㅇ: o };
    for (const [, ends, length] of given)
      expect(near(dist(at[ends[0]], at[ends[1]]), Number(length))).toBe(true);
    const [lengths, turns] = [sidesOf(points), anglesOf(points)];
    if (question.startsWith('직사각형')) expect(same(turns, 0.1)).toBe(true);
    else if (question.startsWith('마름모')) expect(same(lengths) && !same(turns, 1)).toBe(true);
    else {
      expect(near(lengths[0], lengths[2]) && near(lengths[1], lengths[3])).toBe(true);
      expect(same(turns, 1)).toBe(false);
    }
    if (!question.includes('세 변')) return dist(a, c) + dist(b, d);
    expect(sides).toEqual([null, `${Math.round(dist(b, c))}cm`]);
    return dist(o, b) + dist(b, c) + dist(c, o);
  },
};

test('polygon problems come in every type, and no type takes over', () => {
  for (const d of DIFFICULTIES) {
    const counts = Map.groupBy(batches[d], (problem) => problem.subtopic);
    expect([...counts.keys()].toSorted()).toEqual(SUBTOPICS[d].toSorted());
    for (const list of counts.values()) expect(list.length).toBeLessThan(RUNS * 0.4);
  }
});

test('every answer follows from the question and the picture alone', () => {
  for (const problem of all) {
    const answer = SOLVERS[problem.subtopic](problem);
    if (!near(answer, problem.correctAnswer as number, 1e-6))
      throw new Error(`${problem.question} ${answer} != ${problem.correctAnswer}`);
  }
});

test('answers are small whole numbers and hints do not tell them', () => {
  for (const { question, correctAnswer, hint, subtopic, explanations } of all) {
    expect(Number.isInteger(correctAnswer) && (correctAnswer as number) > 0).toBe(true);
    expect(correctAnswer as number).toBeLessThanOrEqual(135);
    expect(hint).not.toMatch(/\d/);
    expect(question.includes('\n')).toBe(subtopic === WHY_NOT);
    expect(numbers(explanations.at(-1)?.content as string)).toContain(correctAnswer as number);
    // Formulas and words of later grades
    const told = explanations.map(({ title, content }) => title + content).join('');
    expect(question + hint + told).not.toMatch(/내각|외각|둘레|넓이|공식|[A-Za-z]{3}/);
  }
});

test('pictures go around to the left, never cross themselves and show their labels', () => {
  const seen = new Map<string, number>();
  for (const { visual, subtopic } of all) {
    if (!visual) continue;
    for (const { points, open } of (visual as Visual).shapes)
      if (!open) expect(areaOf(points)).toBeGreaterThan(0);
    const count = seen.get(subtopic) ?? 0;
    seen.set(subtopic, count + 1);
    if (count >= 4) continue;
    const html = renderToStaticMarkup(createElement(FigureDiagram, visual as Visual));
    for (const { title, names = '', sides = [], angles = [] } of (visual as Visual).shapes)
      for (const text of [title, ...names, ...sides, ...angles])
        if (text) expect(html).toContain(`>${text}</text>`);
  }
});

test('shapes keep only what their name promises', () => {
  for (const n of [4, 5, 6, 7, 8]) {
    const [sides, angles] = [equalSidesOnly(n), equalAnglesOnly(n)];
    expect([sides.length, angles.length]).toEqual([n, n]);
    expect([same(sidesOf(sides)), same(anglesOf(sides), 1)]).toEqual([true, false]);
    expect([same(sidesOf(angles)), same(anglesOf(angles), 0.01)]).toEqual([false, true]);
  }
  for (let n = 3; n <= 10; n++) {
    expect(isRegular(regular(n))).toBe(true);
    // Bulges at every corner, so each one can be seen and counted
    for (let i = 0; i < 100; i++)
      expect(anglesOf(irregular(n)).every((a) => a > 0 && a < 172)).toBe(true);
  }
});

// Lays pieces on the first empty cell until none is left
function fills(cells: Point[], stock: Partial<Record<PieceId, number>>): boolean {
  if (!cells.length) return true;
  const [[u, v]] = cells;
  const has = new Set(cells.map(String));
  return (Object.keys(stock) as PieceId[]).some(
    (id) =>
      stock[id] &&
      turnsOf(id).some((turn) =>
        turn.some(([a, b]) => {
          if ((u - a) % 3 || (v - b) % 3) return false;
          const put = turn.map(([x, y]) => String([x + u - a, y + v - b]));
          return (
            put.every((cell) => has.has(cell)) &&
            fills(
              cells.filter((cell) => !put.includes(String(cell))),
              { ...stock, [id]: (stock[id] as number) - 1 },
            )
          );
        }),
      ),
  );
}

test('every shape to fill can really be filled with the pieces', () => {
  expect(Object.values(PIECES).map((p) => p.name)).toEqual(PIECE_NAMES);
  const size = (id: PieceId) => PIECES[id].cells.length;
  for (const { corners, one, mix } of TARGETS) {
    const cells = cellsOf(corners);
    expect(near(areaOf(corners.map(toPoint)) / (Math.sqrt(3) / 4), cells.length, 1e-6)).toBe(true);
    expect(outlineOf(cells)).toHaveLength(corners.length);
    for (const id of one) expect(fills(cells, { [id]: cells.length / size(id) })).toBe(true);
    for (const [first, count, second] of mix) {
      const rest = (cells.length - count * size(first)) / size(second);
      expect(Number.isInteger(rest) && rest > 0).toBe(true);
      expect(fills(cells, { [first]: count, [second]: rest })).toBe(true);
    }
  }
});

test('the quiz hands out the polygon unit', () => {
  const problem = generateProblem('polygons', 'easy');
  expect(problem.topicId).toBe('polygons');
  expect(SUBTOPICS.easy).toContain(problem.subtopic);
});

test('the polygon lab shows its shapes and keeps pieces inside the board', async () => {
  const { PolygonsLab, labPolygon, spotFor } = await importLabs(
    () => import('../../components/Lab/PolygonsLab'),
  );
  const html = renderToStaticMarkup(createElement(PolygonsLab));
  expect(html).toContain('변이 6개인 도형');
  expect(html).toContain('정육각형 모양 24칸 가운데 0칸을 채운 그림');
  for (let n = 3; n <= 8; n++)
    for (const sides of [false, true])
      for (const angles of [false, true]) {
        const points = labPolygon(n, sides, angles);
        const both = n === 3 && (sides || angles);
        expect(points).toHaveLength(n);
        expect(same(sidesOf(points))).toBe(sides || both);
        expect(same(anglesOf(points), 0.5)).toBe(angles || both);
        expect(anglesOf(points).every((a) => a < 175)).toBe(true);
      }
  const board = cellsOf([
    [0, 0],
    [2, 0],
    [0, 2],
  ]);
  const [up] = turnsOf('triangle');
  expect(spotFor(up, [1, 1], [0.5, 0.3], board)).toEqual([[1, 1]]);
  // The middle triangle points down, and a 정육각형 is larger than the board
  expect(spotFor(up, [2, 2], [1, 0.6], board)).toBeUndefined();
  expect(spotFor(turnsOf('hexagon')[0], [1, 1], [0.5, 0.3], board)).toBeUndefined();
});
