import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { josa } from '../mathHelpers';
import { importLabs } from '../testHelpers';
import { generateProblemStrict as generateProblem } from '.';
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
const nameOf = (sides: number) => `${Object.keys(COUNTS)[sides - 3]}각형`;
const shapesOf = (problem: Problem) => (problem.visual as Visual).shapes;
// The polygon in the picture, with the corners and the letters that the question gives it
const polygonOf = (problem: Problem) => {
  const [shape] = shapesOf(problem);
  expect(sidesIn(problem.question)).toEqual([shape.points.length]);
  // Diagonals that are only counted need no letters
  if (shape.names && !problem.question.includes('그은'))
    expect(problem.question).toContain(`각형 ${shape.names}`);
  return shape;
};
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
const SIZES: Record<string, number> = { 정삼각형: 1, 마름모: 2, 사다리꼴: 3, 정육각형: 6 };
// The closest name of a quadrilateral
const quadName = (p: Point[]) => {
  const [[a, b, c, d], angles] = [sidesOf(p), anglesOf(p)];
  if (same(angles, 0.1)) return near(a, b) ? '정사각형' : '직사각형';
  if (same([a, b, c, d])) return '마름모';
  if (near(a, c) && near(b, d)) return '평행사변형';
  return near(angles[0] + angles[1], 180) ? '사다리꼴' : '사각형';
};
// "마름모 조각 3개" anywhere in a text
const piecesIn = (text: string) =>
  [...text.matchAll(/([가-힣]+) 조각 (\d+)개/g)].map((m) => ({ name: m[1], count: Number(m[2]) }));
// The piece to count is named twice, as in "마름모 조각으로 채우려고 합니다. 마름모 조각은 몇 개"
const pieceAsked = (question: string) => {
  const names = [...question.matchAll(/([가-힣]+) 조각(?:으로|은)/g)].map((m) => m[1]);
  expect(names).toEqual([names[0], names[0]]);
  return names[0];
};

// Why a polygon is not a 정다각형, and two reasons that are never right
const REASONS = [
  '각의 크기가 모두 같지 않아서',
  '변의 길이가 모두 같지 않아서',
  '선분으로 둘러싸여 있지 않아서',
  '변의 수와 꼭짓점의 수가 달라서',
];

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
    const { points, names = '', sides, angles } = polygonOf(problem);
    expect(isRegular(points)).toBe(true);
    const [given, asked] = [...problem.question.matchAll(/(?:변|각) ([ㄱ-ㅎ]{2,3})/g)].map((m) =>
      names.indexOf(angles ? m[1][1] : m[1][0]),
    );
    const labels = (angles ?? sides) as (string | null)[];
    expect(labels[asked]).toBe('?');
    expect(labels.filter(Boolean)).toHaveLength(2);
    const value = numbers(labels[given] as string)[0];
    expect(numbers(problem.question)).toEqual([value]);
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
    const { points, names = '', diagonals } = polygonOf(problem);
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
    const name = points.length === 4 ? quadName(points) : nameOf(points.length);
    const [asked, ...reasons] = problem.question.split('\n');
    expect(asked).toBe(`그림의 ${josa(name, '은')} 정다각형이 아닙니다. 그 까닭은 몇 번인가요?`);
    expect(reasons.every((line) => REASONS.includes(line.slice(2)))).toBe(true);
    // The numbers in the picture are enough to tell
    const shown = angles.filter(Boolean);
    if (bySides) expect(new Set(shown).size).toBeGreaterThan(1);
    else expect([shown.length, rightAngles.length]).toContain(points.length);
    return only(reasons, (line) => line.includes(REASONS[bySides ? 0 : 1]));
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
    const { points, names = '' } = polygonOf(problem);
    const from = names.indexOf(problem.question.match(/꼭짓점 (.)에서/)?.[1] as string);
    return joins(points.length).filter((pair) => numbers(pair).includes(from)).length;
  },
  '다각형의 대각선의 수': (problem) => joins(polygonOf(problem).points.length).length,
  '더 그을 수 있는 대각선의 수': (problem) => {
    const { points, diagonals = [] } = polygonOf(problem);
    expect(numbers(problem.question)).toEqual([diagonals.length]);
    const drawn = diagonals.map(String);
    return joins(points.length).filter((pair) => !drawn.includes(pair)).length;
  },
  '사각형의 대각선의 성질': (problem) => {
    const { question } = problem;
    expect(shapesOf(problem).map((s) => quadName(s.points))).toEqual(choicesOf(question));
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
  '정삼각형 조각으로 모양 채우기': (problem) => {
    expect(pieceAsked(problem.question)).toBe('정삼각형');
    return worth(shapesOf(problem), '채울 모양');
  },
  '한 가지 조각으로 모양 채우기': (problem) => {
    const [piece, target] = shapesOf(problem);
    expect(`${pieceAsked(problem.question)} 조각`).toBe(piece.title as string);
    return areaOf(target.points) / areaOf(piece.points);
  },
  '두 가지 조각으로 모양 채우기': (problem) => {
    const shapes = shapesOf(problem);
    const [{ name, count }] = piecesIn(problem.question);
    const rest = worth(shapes, '채울 모양') - worth(shapes, `${name} 조각`) * count;
    expect(`${pieceAsked(problem.question)} 조각`).toBe(shapes[1].title as string);
    return rest / worth(shapes, shapes[1].title as string);
  },
  '조각을 바꾸어 모양 채우기': (problem) => {
    const shapes = shapesOf(problem);
    const into = pieceAsked(problem.question);
    const total = piecesIn(problem.question).map(
      ({ name, count }) => worth(shapes, `${name} 조각`) * count,
    );
    return add(total) / worth(shapes, `${into} 조각`);
  },
  '모양 조각을 이어 붙여 만든 다각형': (problem) => {
    const [{ points, lines = [] }] = shapesOf(problem);
    const used = piecesIn(problem.question);
    const size = add(used.map(({ name, count }) => SIZES[name] * count));
    expect(near(areaOf(points) / (Math.sqrt(3) / 4), size, 1e-6)).toBe(true);
    // Every piece is joined to another, and no corner lies on a straight side
    expect(lines.length).toBeGreaterThanOrEqual(add(used.map((u) => u.count)) - 1);
    expect(anglesOf(points).every((a) => !near(a, 180, 1))).toBe(true);
    return points.length;
  },
  '변의 길이의 합이 같은 두 정다각형': (problem) => {
    const [first, second] = shapesOf(problem);
    const [side] = numbers(problem.question);
    const [n, m] = [first.points.length, second.points.length];
    const answer = (side * n) / m;
    expect(sidesIn(problem.question)).toEqual([n, m, n, m]);
    expect(near(sidesOf(first.points)[0], side)).toBe(true);
    expect(near(sidesOf(second.points)[0], answer)).toBe(true);
    return answer;
  },
  '철사로 만든 정다각형': ({ question }) => {
    const [n, again] = sidesIn(question);
    expect(again).toBe(n);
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
    const [{ points, sides, dots }] = shapesOf(problem);
    const [a, b, c, d] = points;
    const o: Point = [0, 0];
    expect(dots).toEqual([{ at: o, name: 'ㅇ' }]);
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

// Sentences that are right in every problem, written out by hand
const FACTS = [
  '다각형은 변의 수에 따라 이름을 붙여요.',
  '변이 5개이면 오각형, 6개이면 육각형이에요.',
  '다각형의 이름은 변의 수에 따라 정해져요.',
  '다각형의 이름을 보면 변이 몇 개인지 알 수 있어요.',
  '변의 수를 세어 보세요.',
  '한 곳에 표시를 하고 한 방향으로 돌아가며 빠짐없이 세어 보세요.',
  '다각형을 둘러싼 선분이 변이고, 두 변이 만나는 점이 꼭짓점이에요.',
  '다각형은 변의 수와 꼭짓점의 수가 같아요.',
  '선분으로만 완전히 둘러싸인 도형을 다각형이라고 해요.',
  '다각형은 선분으로만 둘러싸인 도형이에요.',
  '열린 곳이나 굽은 곳이 있는지 보세요.',
  '원은 굽은 선으로 둘러싸여 있어서 다각형이 아니에요.',
  '반원은 굽은 선이 있어서 다각형이 아니에요.',
  '각은 두 선이 한 점에서 만날 뿐 둘러싸여 있지 않아서 다각형이 아니에요.',
  '정다각형은 변의 길이가 모두 같고, 각의 크기도 모두 같아요.',
  '변의 길이가 모두 같고 각의 크기가 모두 같은 다각형을 정다각형이라고 해요.',
  '정다각형은 변의 길이가 모두 같고, 각의 크기도 모두 같은 다각형이에요.',
  '정다각형은 변의 길이가 모두 같고 각의 크기도 모두 같아야 해요.',
  '둘 중 맞지 않는 것을 찾아보세요.',
  '변의 길이가 모두 같은지, 각의 크기도 모두 같은지 두 가지를 모두 확인해 보세요.',
  '정다각형은 변의 길이가 모두 같아요.',
  '변이 몇 개인지 생각해 보세요.',
  '길이가 같은 변이 몇 개 모여서 이 합이 되었는지 생각해 보세요.',
  '한 변의 길이를 아는 정다각형에서 모든 변의 길이의 합을 먼저 구해 보세요.',
  '전체 길이에서 남은 길이를 빼면 정다각형의 모든 변의 길이의 합이 돼요.',
  '이만큼을 정다각형을 만드는 데 썼어요.',
  '다각형에서 서로 이웃하지 않는 두 꼭짓점을 이은 선분을 대각선이라고 해요.',
  '이웃한 두 꼭짓점을 이으면 변이에요.',
  '대각선은 이웃하지 않는 두 꼭짓점을 이어요.',
  '한 꼭짓점에서 자기 자신과 이웃한 두 꼭짓점으로는 대각선을 그을 수 없어요.',
  '이런 꼭짓점은 3개예요.',
  '한 꼭짓점에서 대각선을 그을 수 없는 꼭짓점은 자기 자신과 이웃한 두 꼭짓점이에요.',
  '작은 다각형부터 그려 보며 규칙을 찾아도 좋아요.',
  '꼭짓점마다 차례로 대각선을 그어 보세요.',
  '이미 그은 대각선은 다시 세지 않아요.',
  '이미 찾은 대각선은 빼고 꼭짓점마다 차례로 찾아요.',
  '꼭짓점마다 이웃하지 않는 꼭짓점과 모두 이어져 있는지 차례로 확인해 보세요.',
  '두 대각선의 길이, 두 대각선이 만나 이루는 각, 만나는 점에서 꼭짓점까지의 길이를 비교해 보세요.',
  '길이가 같은 선분을 찾아보세요.',
  '채울 모양 위에 조각의 변과 나란한 선을 그어 조각과 같은 크기로 나누어 보세요.',
  '조각은 돌려서 놓아도 돼요.',
  '채울 모양과 조각이 각각 작은 정삼각형 몇 개의 크기와 같은지 알아보세요.',
  '채울 모양에 조각의 변과 나란한 선을 그어 작은 정삼각형으로 나누어요.',
  '점선은 조각을 이어 붙인 곳이라 변이 아니에요.',
  '바깥을 둘러싼 선분만 세어 보세요.',
  '곧게 이어진 선분은 하나의 변이에요.',
  '이어 붙인 곳(점선)은 도형의 안쪽이라서 변이 아니에요.',
  '두 조각의 변이 곧게 이어지면 하나의 변으로 세어요.',
];
// Why the right quadrilateral is the only one, by what is asked
const QUAD_WHY: Record<string, string[]> = {
  '두 대각선의 길이가 같은 사각형은': [
    '두 대각선의 길이를 재어 비교하면 직사각형만 두 대각선의 길이가 같아요.',
  ],
  '두 대각선이 서로 수직으로 만나는 사각형은': [
    '두 대각선이 만나 이루는 각이 직각인 것은 마름모예요.',
  ],
  '한 대각선이 다른 대각선을 똑같이 둘로 나누지 않는 사각형은': [
    '직사각형, 평행사변형, 마름모는 한 대각선이 다른 대각선을 똑같이 둘로 나누어요.',
    '그림의 사다리꼴은 두 대각선이 만나는 점의 양쪽 길이가 서로 달라요.',
  ],
  '두 대각선의 길이가 같고 서로 수직으로 만나는 사각형은': [
    '두 대각선의 길이가 같은지, 직각으로 만나는지 두 가지를 모두 확인해요.',
    '두 가지가 모두 맞는 것은 정사각형이에요.',
  ],
};

const ALPHABET = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊ';
// "0,2" is the line ㄱㄷ
const lineOf = (pair: string) =>
  numbers(pair)
    .map((i) => ALPHABET[i])
    .join('');
const linesOf = (pairs: string[]) => pairs.map(lineOf).join(', ');
const titlesOf = (problem: Problem, fits: (shape: FigureShape) => boolean) =>
  shapesOf(problem).flatMap((s) => (fits(s) ? [s.title] : []));
// One line for each corner that still has a diagonal to give, and their sum
const allDiagonals = (n: number) => {
  const byCorner = [...Map.groupBy(joins(n), (pair) => lineOf(pair)[0])];
  return [
    ...byCorner.map(([from, pairs]) => `꼭짓점 ${from}에서 ${linesOf(pairs)} (${pairs.length}개)`),
    `모두 더하면 대각선은 ${byCorner.map(([, pairs]) => pairs.length).join(' + ')} = ${joins(n).length}개예요.`,
  ];
};
const HALVES = '한 대각선이 다른 대각선을 똑같이 둘로 나누어요.';

// The part of a shape on one side of a level line
const cut = (shape: Point[], level: number, below: boolean): Point[] =>
  shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length];
    const inside = ([, y]: Point) => (below ? y >= level - 1e-6 : y <= level + 1e-6);
    const crossing: Point = [a[0] + ((b[0] - a[0]) * (level - a[1])) / (b[1] - a[1]), level];
    if (inside(a)) return inside(b) ? [b] : [crossing];
    return inside(b) ? [crossing, b] : [];
  });
// Small triangles in each row of the shape to fill, from the top of the picture as it is drawn on the screen
function rowsOf(problem: Problem) {
  const shapes = shapesOf(problem);
  const target = shapes.find((s) => s.title === '채울 모양') as FigureShape;
  const html = renderToStaticMarkup(
    createElement(FigureDiagram, { kind: 'figure', shapes: [target] }),
  );
  const drawn = (html.match(/<polygon points="([^"]+)"/)?.[1] ?? '')
    .split(' ')
    .map((corner) => corner.split(',').map(Number) as Point);
  expect(drawn).toHaveLength(target.points.length);
  const wide = (points: Point[]) =>
    Math.max(...points.map((p) => p[0])) - Math.min(...points.map((p) => p[0]));
  // Pixels for one side of the smallest triangle, and for the height of a row
  const side = wide(drawn) / wide(target.points);
  const tall = (side * Math.sqrt(3)) / 2;
  const top = Math.min(...drawn.map((p) => p[1]));
  const count = Math.round((Math.max(...drawn.map((p) => p[1])) - top) / tall);
  const rows = Array.from({ length: count }, (_, row) => {
    const strip = cut(cut(drawn, top + row * tall, true), top + (row + 1) * tall, false);
    const size = Math.abs(areaOf(strip)) / ((side * tall) / 2);
    expect(near(size, Math.round(size), 0.05)).toBe(true);
    return Math.round(size);
  });
  expect(add(rows)).toBe(worth(shapes, '채울 모양'));
  return rows;
}
// How the rows are counted and added
function counted(problem: Problem) {
  const rows = rowsOf(problem);
  if (rows.length === 1) return [`작은 정삼각형이 한 줄로 ${rows[0]}개 있어요.`];
  if (rows.length > 2 && new Set(rows).size === 1)
    return [
      `위에서부터 한 줄씩 세면 ${rows[0]}개씩 ${rows.length}줄이에요.`,
      `모두 ${rows[0]} × ${rows.length} = ${add(rows)}개예요.`,
    ];
  return [
    `위에서부터 한 줄씩 세면 ${rows.map((row) => `${row}개`).join(', ')}예요.`,
    `모두 더하면 ${rows.join(' + ')} = ${add(rows)}개예요.`,
  ];
}
// The smallest triangle is as wide as the shortest side of every piece in the picture
function shortestSide(problem: Problem) {
  for (const { title, points } of shapesOf(problem))
    if (title !== '채울 모양') expect(near(Math.min(...sidesOf(points)), 1)).toBe(true);
  return '작은 정삼각형의 한 변은 조각의 가장 짧은 변과 길이가 같아요.';
}

// Every other sentence of a hint or an explanation, put together again from the question and the picture
const TOLD: Record<string, (problem: Problem) => string[]> = {
  '다각형의 이름과 변의 수': (problem) => {
    const { question, correctAnswer: answer } = problem;
    if (!problem.visual) {
      const [first, second] = question.match(NAME) ?? [];
      const [a, b = a] = sidesIn(question);
      return second
        ? [
            `${first}은 변이 ${a}개, ${second}은 변이 ${b}개예요.`,
            `두 다각형의 변의 수를 더하면 ${a} + ${b} = ${answer}개예요.`,
          ]
        : [
            `${first}은 변이 ${a}개, 꼭짓점이 ${b}개예요.`,
            `변의 수와 꼭짓점의 수를 더하면 ${a} + ${b} = ${answer}개예요.`,
          ];
    }
    const n = shapesOf(problem)[0].points.length;
    const part = question.match(/다각형의 (변|꼭짓점)은/)?.[1];
    return [
      `${part}을 돌아가며 세면 모두 ${n}개예요.`,
      `이 다각형은 ${nameOf(n)}이에요.`,
      `그림의 다각형은 변이 ${n}개예요.`,
      `변이 ${n}개인 다각형은 ${nameOf(n)}이라서 답은 ${answer}번이에요.`,
    ];
  },
  '다각형과 다각형이 아닌 도형': (problem) => {
    const { question, correctAnswer: answer } = problem;
    if (!problem.visual) return [`답은 ${answer}번이에요.`];
    if (question.includes('몇 번'))
      return question.includes('아닌')
        ? [
            `${answer}번은 열린 곳이 있어서 선분으로 완전히 둘러싸여 있지 않아요.`,
            `그래서 다각형이 아닌 것은 ${answer}번이에요.`,
          ]
        : [
            `${answer}번만 선분으로 완전히 둘러싸여 있어요.`,
            '나머지는 열린 곳이 있어서 다각형이 아니에요.',
            `그래서 답은 ${answer}번이에요.`,
          ];
    const closed = titlesOf(problem, (s) => !s.open);
    return [
      `${titlesOf(problem, (s) => Boolean(s.open)).join(', ')}는 열린 곳이 있어서 다각형이 아니에요.`,
      ...(closed.length === 1
        ? [`선분으로 완전히 둘러싸인 도형은 ${closed[0]} 하나뿐이에요.`, '그래서 다각형은 1개예요.']
        : [
            `선분으로 완전히 둘러싸인 도형은 ${closed.join(', ')}예요.`,
            `그래서 다각형은 모두 ${closed.length}개예요.`,
          ]),
    ];
  },
  '정다각형의 변과 각': ({ question, correctAnswer: answer }) => {
    const [given, asked] = [...question.matchAll(/(?:변|각) [ㄱ-ㅎ]+/g)].map(String);
    const [size, unit] = given[0] === '변' ? ['길이', 'cm'] : ['크기', '°'];
    return [`${asked}의 ${size}는 ${given}의 ${size}와 같은 ${answer}${unit}예요.`];
  },
  '정다각형의 모든 변의 길이의 합': (problem) => {
    const [n, answer] = [polygonOf(problem).points.length, problem.correctAnswer];
    const [side] = numbers(problem.question);
    return [
      `정${nameOf(n)}은 길이가 같은 변이 ${n}개예요.`,
      `${side}cm인 변이 ${n}개니까 ${side} × ${n} = ${answer}cm예요.`,
    ];
  },
  '정다각형의 한 변의 길이': (problem) => {
    const [n, answer] = [polygonOf(problem).points.length, problem.correctAnswer];
    const [sum] = numbers(problem.question);
    return [
      `정${nameOf(n)}은 길이가 같은 변이 ${n}개예요.`,
      `${sum}cm를 변 ${n}개로 똑같이 나누면 ${sum} ÷ ${n} = ${answer}cm예요.`,
    ];
  },
  '대각선 찾기': (problem) => {
    const { question, correctAnswer: answer } = problem;
    const { diagonals } = polygonOf(problem);
    if (diagonals) {
      const drawn = diagonals.map((d) => `선분 ${lineOf(String(d))}`).join(', ');
      return [`그은 대각선은 ${drawn}이에요.`, `세어 보면 모두 ${answer}개예요.`];
    }
    const [a, b] = choicesOf(question)[Number(answer) - 1].slice(-2);
    return [
      `점 ${a}과 점 ${b}은 이웃하지 않아요.`,
      `그래서 선분 ${a}${b}이 대각선이에요.`,
      '나머지 두 선분은 이웃한 꼭짓점을 이은 변이에요.',
      `답은 ${answer}번이에요.`,
    ];
  },
  [WHY_NOT]: (problem) => {
    const [{ points, sides = [], angles = [], rightAngles = [] }] = shapesOf(problem);
    // The sizes written in the picture, each of them once and the smallest first
    const written = (labels: (string | null)[]) =>
      [...new Set(labels.flatMap((label) => (label ? numbers(label) : [])))].toSorted(
        (a, b) => a - b,
      );
    const [lengths, sizes] = [written(sides), written(angles)];
    if (same(sidesOf(points))) {
      expect([lengths.length, sizes.length]).toEqual([1, 2]);
      return [
        `변의 길이는 모두 ${lengths[0]}cm로 같아요.`,
        `하지만 각의 크기는 ${sizes[0]}°인 것도 있고 ${sizes[1]}°인 것도 있어요.`,
        '각의 크기가 모두 같지 않아서 정다각형이 아니에요.',
        `답은 ${problem.correctAnswer}번이에요.`,
      ];
    }
    expect([lengths.length, sizes.length + Math.min(rightAngles.length, 1)]).toEqual([2, 1]);
    return [
      `각의 크기는 모두 ${rightAngles.length ? '직각으로' : `${sizes[0]}°로`} 같아요.`,
      `하지만 변의 길이는 ${lengths[0]}cm인 것도 있고 ${lengths[1]}cm인 것도 있어요.`,
      '변의 길이가 모두 같지 않아서 정다각형이 아니에요.',
      `답은 ${problem.correctAnswer}번이에요.`,
    ];
  },
  '정다각형 찾기': (problem) => {
    const right = titlesOf(problem, (s) => isRegular(s.points));
    return [
      ...shapesOf(problem)
        .filter((s) => !isRegular(s.points))
        .map(
          ({ title, points }) =>
            `${title}는 ${same(sidesOf(points)) ? '각의 크기' : '변의 길이'}가 모두 같지 않아요.`,
        ),
      ...(right.length === 1
        ? [`두 가지가 모두 같은 도형은 ${right[0]} 하나뿐이에요.`, '그래서 정다각형은 1개예요.']
        : [
            `두 가지가 모두 같은 도형은 ${right.join(', ')}예요.`,
            `그래서 정다각형은 모두 ${right.length}개예요.`,
          ]),
    ];
  },
  '한 꼭짓점에서 그을 수 있는 대각선의 수': (problem) => {
    const { points, names = '' } = polygonOf(problem);
    const from = problem.question.match(/꼭짓점 (.)에서/)?.[1] as string;
    const joined = linesOf(joins(points.length).filter((pair) => lineOf(pair).includes(from)));
    const others = [...names].filter((name) => name !== from);
    const list = (far: boolean) => others.filter((c) => joined.includes(c) === far).join(', ');
    return [
      `꼭짓점 ${from}과 이웃한 꼭짓점은 ${list(false)}이에요.`,
      '이 두 점과 이으면 대각선이 아니라 변이 돼요.',
      `남은 꼭짓점은 ${list(true)}이에요.`,
      `남은 꼭짓점마다 대각선을 하나씩 그을 수 있어서 대각선은 모두 ${problem.correctAnswer}개예요.`,
    ];
  },
  '다각형의 대각선의 수': (problem) => allDiagonals(polygonOf(problem).points.length),
  '더 그을 수 있는 대각선의 수': (problem) => {
    const { points, diagonals = [] } = polygonOf(problem);
    const [pairs, drawn] = [joins(points.length), diagonals.map(String)];
    const left = pairs.filter((pair) => !drawn.includes(pair));
    return [
      ...allDiagonals(points.length),
      `이 중에서 ${drawn.length}개는 이미 그었어요.`,
      `아직 긋지 않은 대각선은 ${linesOf(left)}이에요.`,
      `그래서 ${pairs.length} - ${drawn.length} = ${left.length}개를 더 그을 수 있어요.`,
    ];
  },
  '사각형의 대각선의 성질': ({ question, correctAnswer: answer }) => {
    const ask = question.match(/그었습니다\. (.+) 몇 번/)?.[1] as string;
    const right = choicesOf(question)[Number(answer) - 1];
    return [
      ...QUAD_WHY[ask],
      `${ask} ${right}${right === '마름모' ? '예요' : '이에요'}.`,
      `답은 ${answer}번이에요.`,
    ];
  },
  '정삼각형 조각으로 모양 채우기': (problem) => [
    '작은 정삼각형 1개가 정삼각형 조각 1개와 크기가 같아요.',
    ...counted(problem),
    `그래서 정삼각형 조각이 모두 ${problem.correctAnswer}개 필요해요.`,
  ],
  '한 가지 조각으로 모양 채우기': (problem) => {
    const [shapes, answer] = [shapesOf(problem), problem.correctAnswer];
    const [piece, whole] = [shapes[0].title as string, worth(shapes, '채울 모양')];
    const size = worth(shapes, piece);
    return [
      shortestSide(problem),
      ...counted(problem),
      `${piece} 1개는 작은 정삼각형 ${size}개와 크기가 같아요.`,
      `그래서 ${piece}은 ${whole} ÷ ${size} = ${answer}개 필요해요.`,
    ];
  },
  '두 가지 조각으로 모양 채우기': (problem) => {
    const [shapes, answer] = [shapesOf(problem), problem.correctAnswer];
    const [first, second] = shapes.map((s) => s.title as string);
    const [a, b, whole] = [first, second, '채울 모양'].map((title) => worth(shapes, title));
    const [{ count }] = piecesIn(problem.question);
    const rest = whole - a * count;
    return [
      shortestSide(problem),
      ...counted(problem),
      `${first} 1개는 작은 정삼각형 ${a}개와 크기가 같아요.`,
      ...(count > 1 ? [`${count}개면 ${a} × ${count} = ${a * count}개만큼 차지해요.`] : []),
      `남은 부분은 작은 정삼각형 ${whole} - ${a * count} = ${rest}개만큼이에요.`,
      ...(b === 1
        ? [
            `작은 정삼각형 1개에 ${second} 1개가 들어가요.`,
            `그래서 ${second}은 ${answer}개 필요해요.`,
          ]
        : [
            `${second} 1개는 작은 정삼각형 ${b}개와 크기가 같아요.`,
            `그래서 ${second}은 ${rest} ÷ ${b} = ${answer}개 필요해요.`,
          ]),
    ];
  },
  '조각을 바꾸어 모양 채우기': ({ question, correctAnswer: answer }) => {
    const into = pieceAsked(question);
    const pieces = piecesIn(question).map((p) => ({ ...p, size: SIZES[p.name] / SIZES[into] }));
    return [
      `조각마다 ${into} 조각 몇 개와 크기가 같은지 알아보세요.`,
      ...pieces.flatMap(({ name, count, size }) =>
        name === into
          ? [`${name} 조각 ${count}개는 바꾸지 않고 그대로 ${count}개를 써요.`]
          : [
              `${name} 조각 1개는 ${into} 조각 ${size}개와 크기가 같아요.`,
              ...(count > 1
                ? [`${count}개면 ${size} × ${count} = ${size * count}개와 크기가 같아요.`]
                : []),
            ],
      ),
      `${into} 조각은 모두 ${pieces.map((p) => p.count * p.size).join(' + ')} = ${answer}개 필요해요.`,
    ];
  },
  '모양 조각을 이어 붙여 만든 다각형': ({ correctAnswer: answer }) => [
    `바깥을 둘러싼 선분을 한 바퀴 돌며 세면 변은 모두 ${answer}개예요.`,
  ],
  '변의 길이의 합이 같은 두 정다각형': (problem) => {
    const [n, m] = shapesOf(problem).map((s) => s.points.length);
    const [side] = numbers(problem.question);
    return [
      `${side}cm인 변이 ${n}개니까 ${side} × ${n} = ${side * n}cm예요.`,
      `정${nameOf(m)}의 모든 변의 길이의 합도 ${side * n}cm예요.`,
      `길이가 같은 변이 ${m}개니까 ${side * n} ÷ ${m} = ${problem.correctAnswer}cm예요.`,
    ];
  },
  '철사로 만든 정다각형': ({ question, correctAnswer: answer }) => {
    const [[n], [whole, side, ...others]] = [sidesIn(question), numbers(question)];
    const left = others.at(-1) as number;
    const used = whole - left;
    return [
      `전체 길이에서 남은 길이를 빼면 ${whole} - ${left} = ${used}cm예요.`,
      ...(n
        ? [
            `정${nameOf(n)}은 길이가 같은 변이 ${n}개예요.`,
            `${used}cm를 변 ${n}개로 똑같이 나누면 ${used} ÷ ${n} = ${answer}cm예요.`,
          ]
        : [`변 1개에 ${side}cm씩 쓰니까 변은 모두 ${used} ÷ ${side} = ${answer}개예요.`]),
    ];
  },
  '대각선의 수로 다각형 알아내기': ({ question, correctAnswer: answer }) => {
    const [count, side] = numbers(question);
    const n = count + 3;
    return [
      `대각선을 그을 수 있는 꼭짓점은 ${count}개예요.`,
      `여기에 3개를 더하면 꼭짓점은 모두 ${count} + 3 = ${n}개예요.`,
      ...(side
        ? [
            `변도 ${n}개니까 이 도형은 정${nameOf(n)}이에요.`,
            `${side}cm인 변이 ${n}개니까 ${side} × ${n} = ${answer}cm예요.`,
          ]
        : [`그래서 이 다각형은 ${nameOf(n)}이에요.`, `변은 모두 ${n}개예요.`]),
    ];
  },
  '사각형의 대각선의 길이': ({ question, correctAnswer: answer }) => {
    const name = question.split(' ')[0];
    const lengths = [...question.matchAll(/(\d+)cm/g)].map((m) => +m[1]);
    const triangle = question.includes('세 변');
    // 직사각형 gives one half of a diagonal, the others give one of each
    if (name === '직사각형') {
      const [right, below] = lengths;
      return [
        `직사각형은 두 대각선의 길이가 같고, ${HALVES}`,
        '직사각형은 두 대각선의 길이가 같아요.',
        `그리고 ${HALVES}`,
        '그래서 점 ㅇ에서 네 꼭짓점까지의 길이가 모두 같아요.',
        ...(triangle
          ? [
              `선분 ㄴㅇ과 선분 ㄷㅇ은 선분 ㄱㅇ과 길이가 같아서 ${right}cm씩이에요.`,
              `변 ㄴㄷ은 ${below}cm예요.`,
              `세 변의 길이를 차례로 더하면 ${right} + ${below} = ${right + below}, ${right + below} + ${right} = ${answer}cm예요.`,
            ]
          : [
              `대각선 ㄱㄷ은 선분 ㄱㅇ의 2배니까 ${right} × 2 = ${right * 2}cm예요.`,
              `대각선 ㄴㄹ도 길이가 같아서 ${right * 2}cm예요.`,
              `두 대각선의 길이를 더하면 ${right * 2} + ${right * 2} = ${answer}cm예요.`,
            ]),
      ];
    }
    const [right, left, below] = lengths;
    return [
      `${josa(name, '은')} ${HALVES}`,
      '그래서 선분 ㄱㅇ과 선분 ㄷㅇ의 길이가 같아요.',
      '선분 ㄴㅇ과 선분 ㄹㅇ의 길이도 같아요.',
      ...(triangle
        ? [
            `선분 ㄷㅇ은 선분 ㄱㅇ과 길이가 같아서 ${right}cm예요.`,
            `선분 ㄴㅇ은 ${left}cm, 변 ㄴㄷ은 ${below}cm예요.`,
            `세 변의 길이를 차례로 더하면 ${left} + ${below} = ${left + below}, ${left + below} + ${right} = ${answer}cm예요.`,
          ]
        : [
            `대각선 ㄱㄷ은 선분 ㄱㅇ의 2배니까 ${right} × 2 = ${right * 2}cm예요.`,
            `대각선 ㄴㄹ은 선분 ㄴㅇ의 2배니까 ${left} × 2 = ${left * 2}cm예요.`,
            `두 대각선의 길이를 더하면 ${right * 2} + ${left * 2} = ${answer}cm예요.`,
          ]),
    ];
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

test('hints and explanations say only what is known or can be seen', () => {
  for (const problem of all) {
    const right = [...FACTS, ...TOLD[problem.subtopic](problem)];
    for (const text of [problem.hint, ...problem.explanations.map((e) => e.content)])
      for (const sentence of text.split(/(?<=\.) |\n/))
        if (!right.includes(sentence))
          throw new Error(`"${sentence}" in "${problem.question}"\n${right.join('\n')}`);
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

test('explanations are short sentences and their last step says the answer with its unit', () => {
  const units: Record<string, string> = { cm: 'cm', 개: '개', 번: '번', 도: '°' };
  for (const { question, explanations, correctAnswer } of all) {
    for (const { content } of explanations)
      for (const sentence of content.split(/(?<=\.) |\n/)) {
        // A list of lines is as long as the polygon has diagonals
        const words = sentence.replace(/(?:(?:선분 )?[ㄱ-ㅎ]{2}, )+/g, '');
        expect(words.length, sentence).toBeLessThanOrEqual(48);
        // "…이므로 …이고" in one breath, "→" for a step, a piece taken "× 1" and "ㄱㄷ, ㄴㅁ의 2개" once stood here
        expect(sentence).not.toMatch(/이므로|→| \/ |× 1 =|의 \d+개예요/);
      }
    const unit = units[question.match(/몇 (cm|개|번|도)/)?.[1] as string];
    expect(explanations.at(-1)?.content).toContain(`${correctAnswer}${unit}`);
  }
});

test('hints name the idea and leave the calculation to the pupil', () => {
  const seen = new Set<string>();
  for (const { subtopic, question, hint } of all) {
    // "길이의 합을 변의 수로 나누어요" once told the whole way
    if (subtopic === '정다각형의 한 변의 길이') expect(hint).not.toMatch(/나누|÷/);
    // Only one half of a diagonal is given in a 직사각형, so the hint must say that both are as long
    if (subtopic === '사각형의 대각선의 길이') {
      const [name] = question.split(' ');
      expect(hint.includes('두 대각선의 길이가 같고')).toBe(name === '직사각형');
      seen.add(name);
    }
  }
  expect([...seen].toSorted()).toEqual(['마름모', '직사각형', '평행사변형']);
});

test('the small triangles of a shape to fill are counted row by row from the top of the picture', () => {
  const ways = new Set<string>();
  for (const problem of all) {
    if (!problem.visual || !shapesOf(problem).some((s) => s.title === '채울 모양')) continue;
    const step = problem.explanations.find((e) => e.title.endsWith('세기'));
    const rows = rowsOf(problem);
    // Each row is a level band of the drawing, and together they are the whole shape
    expect(add(rows)).toBe(worth(shapesOf(problem), '채울 모양'));
    for (const line of counted(problem)) expect(step?.content.split('\n')).toContain(line);
    ways.add(rows.length === 1 ? 'one row' : new Set(rows).size === 1 ? 'equal rows' : 'rows');
  }
  expect([...ways].toSorted()).toEqual(['equal rows', 'one row', 'rows']);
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
  expect(Object.fromEntries(Object.values(PIECES).map((p) => [p.name, p.cells.length]))).toEqual(
    SIZES,
  );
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

test('the kind of piece does not give the answer away', () => {
  for (const [id, { cells }] of Object.entries(PIECES)) {
    const targets = TARGETS.filter(({ one }) => one.includes(id as PieceId));
    const counts = targets.map(({ corners }) => cellsOf(corners).length / cells.length);
    expect(new Set(counts).size, id).toBeGreaterThan(2);
  }
});

test('no description of a picture tells how many sides there are when that is asked', () => {
  let asked = 0;
  for (const { question, visual, subtopic } of all) {
    if (!visual) continue;
    const html = renderToStaticMarkup(createElement(FigureDiagram, visual as Visual));
    const labels = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    // A shape with sides is a polygon, so the word is left out too where polygons are to be found
    const isAsked =
      /(변|꼭짓점)은 모두 몇 개|다각형의 이름은/.test(question) ||
      subtopic === '다각형과 다각형이 아닌 도형';
    expect(
      labels.some((label) => /변이 \d+개/.test(label)),
      question,
    ).toBe(!isAsked);
    if (isAsked) asked++;
  }
  expect(asked).toBeGreaterThan(20);
});

test('where polygons are to be found, neither the colour nor the description tells which they are', () => {
  // Only the closed shapes were filled and called "변이 5개인 도형", the open ones "곧은 선 4개"
  const FILL = /<polygon[^>]*fill="#ede9fe"/g;
  const seen = { sorted: 0, filled: 0 };
  for (const { question, visual, subtopic } of all) {
    if (visual?.kind !== 'figure') continue;
    const html = renderToStaticMarkup(createElement(FigureDiagram, visual));
    const labels = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    const closed = visual.shapes.filter(({ open, points }) => !open && points.length > 0);
    if (subtopic !== '다각형과 다각형이 아닌 도형') {
      // Every other picture keeps its fill
      expect(html.match(FILL) ?? [], question).toHaveLength(closed.length);
      seen.filled += closed.length;
      continue;
    }
    expect(html, question).not.toMatch(FILL);
    expect(labels).toHaveLength(4);
    for (const label of labels) expect(label).toMatch(/^[가나다라①②③④]: 선분 \d+개로 그린 도형$/);
    // Both kinds are in the picture, so there is something to tell apart
    expect(closed.length).toBeGreaterThan(0);
    expect(closed.length).toBeLessThan(4);
    seen.sorted++;
  }
  expect(seen.sorted).toBeGreaterThan(30);
  expect(seen.filled).toBeGreaterThan(300);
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
  // The main ideas stand above the steps of the experiment, and no card below says them again
  const [concept, guide] = ['핵심 개념', 'aria-label="실험 순서"'].map((text) =>
    html.indexOf(text),
  );
  expect(concept).toBeGreaterThan(-1);
  expect(concept).toBeLessThan(guide);
  for (const idea of [
    '다각형은 선분으로만 둘러싸인 도형이에요.',
    '정다각형은 변의 길이가 모두 같고 각의 크기도 모두 같은 다각형이에요.',
    '대각선은 서로 이웃하지 않는 두 꼭짓점을 이은 선분이에요.',
  ])
    expect(html.split(idea)).toHaveLength(2);
  expect(html.match(/이웃하지 않는 두 꼭짓점을 이은 선분/g)).toHaveLength(1);
  expect(html).not.toMatch(/이므로|하므로/);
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
