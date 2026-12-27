import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { josa } from '../mathHelpers';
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
  '정다각형은 변의 길이가 모두 같으므로 길이의 합을 변의 수로 나누어요.',
  '한 변의 길이를 아는 정다각형에서 모든 변의 길이의 합을 먼저 구해 보세요.',
  '전체 길이에서 남은 길이를 빼면 정다각형의 모든 변의 길이의 합이 돼요.',
  '다각형에서 서로 이웃하지 않는 두 꼭짓점을 이은 선분을 대각선이라고 해요.',
  '이웃한 두 꼭짓점을 이으면 변이에요.',
  '대각선은 이웃하지 않는 두 꼭짓점을 이어요.',
  '한 꼭짓점에서 자기 자신과 이웃한 두 꼭짓점으로는 대각선을 그을 수 없어요.',
  '한 꼭짓점에서 대각선을 그을 수 없는 꼭짓점은 자기 자신과 이웃한 두 꼭짓점이에요.',
  '작은 다각형부터 그려 보며 규칙을 찾아도 좋아요.',
  '꼭짓점마다 차례로 대각선을 그어 보세요.',
  '이미 그은 대각선은 다시 세지 않아요.',
  '꼭짓점마다 이웃하지 않는 꼭짓점과 모두 이어져 있는지 차례로 확인해 보세요.',
  '두 대각선의 길이, 두 대각선이 만나 이루는 각, 만나는 점에서 꼭짓점까지의 길이를 비교해 보세요.',
  '길이가 같은 선분을 찾아보세요.',
  '채울 모양 위에 조각의 변과 나란한 선을 그어 조각과 같은 크기로 나누어 보세요.',
  '조각은 돌려서 놓아도 돼요.',
  '채울 모양과 조각이 각각 정삼각형 몇 개의 크기와 같은지 알아보세요.',
  '점선은 조각을 이어 붙인 곳이라 변이 아니에요.',
  '바깥을 둘러싼 선분만 세어 보세요.',
  '곧게 이어진 선분은 하나의 변이에요.',
  '이어 붙인 곳은 도형의 안쪽이 되므로 변이 아니에요.',
  '두 조각의 변이 곧게 이어지면 하나의 변이 돼요.',
];
// Why the right quadrilateral is the only one, by what is asked
const QUAD_WHY: Record<string, string> = {
  '두 대각선의 길이가 같은 사각형은':
    '두 대각선의 길이를 재어 비교하면 직사각형만 두 대각선의 길이가 같아요.',
  '두 대각선이 서로 수직으로 만나는 사각형은':
    '두 대각선이 만나 이루는 각이 직각인 것은 마름모예요.',
  '한 대각선이 다른 대각선을 똑같이 둘로 나누지 않는 사각형은':
    '직사각형, 평행사변형, 마름모는 한 대각선이 다른 대각선을 똑같이 둘로 나누고, 그림의 사다리꼴은 그렇지 않아요.',
  '두 대각선의 길이가 같고 서로 수직으로 만나는 사각형은':
    '두 대각선의 길이가 같고, 만나서 이루는 각도 직각인 것은 정사각형이에요.',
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
const allDiagonals = (n: number) => {
  const byCorner = Map.groupBy(joins(n), (pair) => lineOf(pair)[0]);
  const list = [...byCorner].map(([from, pairs]) => `꼭짓점 ${from}에서 ${linesOf(pairs)}`);
  return `겹치지 않게 찾으면 ${list.join(' / ')}이에요.`;
};
const OPEN = '선분으로 완전히 둘러싸여 있지 않고 열린 곳이';
const HALVES = '한 대각선이 다른 대각선을 똑같이 둘로 나누어요.';

// Every other sentence of a hint or an explanation, put together again from the question and the picture
const TOLD: Record<string, (problem: Problem) => string[]> = {
  '다각형의 이름과 변의 수': (problem) => {
    const { question, correctAnswer: answer } = problem;
    if (!problem.visual) {
      const [first, second] = question.match(NAME) ?? [];
      const [a, b = a] = sidesIn(question);
      return [
        `${first}은 변이 ${a}개, ${second ? `${second}은 변이` : '꼭짓점이'} ${b}개예요.`,
        `${a} + ${b} = ${answer}이므로 모두 ${answer}개예요.`,
      ];
    }
    const n = shapesOf(problem)[0].points.length;
    const part = question.match(/다각형의 (변|꼭짓점)은/)?.[1];
    return [
      `${part}을 돌아가며 세면 모두 ${n}개예요.`,
      `이 다각형은 ${nameOf(n)}이에요.`,
      `변이 ${n}개이므로 ${nameOf(n)}이고, ${answer}번이에요.`,
    ];
  },
  '다각형과 다각형이 아닌 도형': (problem) => {
    const { question, correctAnswer: answer } = problem;
    if (!problem.visual) return [`답은 ${answer}번이에요.`];
    if (question.includes('몇 번'))
      return question.includes('아닌')
        ? [`${answer}번은 ${OPEN} 있으므로 다각형이 아니에요.`, `답은 ${answer}번이에요.`]
        : [
            `${answer}번만 선분으로 완전히 둘러싸여 있고 나머지는 열린 곳이 있으므로 답은 ${answer}번이에요.`,
          ];
    return [
      `${titlesOf(problem, (s) => Boolean(s.open)).join(', ')}는 ${OPEN} 있어요.`,
      `다각형은 ${titlesOf(problem, (s) => !s.open).join(', ')}이므로 모두 ${answer}개예요.`,
    ];
  },
  '정다각형의 변과 각': ({ question, correctAnswer: answer }) => {
    const [given, asked] = [...question.matchAll(/(?:변|각) [ㄱ-ㅎ]+/g)].map(String);
    const [size, unit] = given[0] === '변' ? ['길이', 'cm'] : ['크기', '°'];
    return [`${asked}의 ${size}는 ${given}의 ${size}와 같은 ${answer}${unit}예요.`];
  },
  '정다각형의 모든 변의 길이의 합': (problem) => {
    const [n, answer] = [polygonOf(problem).points.length, problem.correctAnswer];
    return [
      `정${nameOf(n)}은 길이가 같은 변이 ${n}개예요.`,
      `${numbers(problem.question)[0]} × ${n} = ${answer}이므로 ${answer}cm예요.`,
    ];
  },
  '정다각형의 한 변의 길이': (problem) => {
    const [n, answer] = [polygonOf(problem).points.length, problem.correctAnswer];
    return [
      `정${nameOf(n)}은 길이가 같은 변이 ${n}개예요.`,
      `${numbers(problem.question)[0]} ÷ ${n} = ${answer}이므로 ${answer}cm예요.`,
    ];
  },
  '대각선 찾기': (problem) => {
    const { question, correctAnswer: answer } = problem;
    const { diagonals } = polygonOf(problem);
    if (diagonals) {
      const drawn = diagonals.map((d) => `선분 ${lineOf(String(d))}`).join(', ');
      return [`그은 대각선은 ${drawn}이므로 모두 ${answer}개예요.`];
    }
    const [a, b] = choicesOf(question)[Number(answer) - 1].slice(-2);
    return [
      `점 ${a}과 점 ${b}은 이웃하지 않으므로 선분 ${a}${b}이 대각선이고, 나머지는 변이에요.`,
      `답은 ${answer}번이에요.`,
    ];
  },
  [WHY_NOT]: (problem) => {
    const equal = same(sidesOf(shapesOf(problem)[0].points));
    const [yes, no] = equal ? ['변의 길이', '각의 크기'] : ['각의 크기', '변의 길이'];
    return [
      `이 도형은 ${yes}는 모두 같지만 ${no}가 달라요.`,
      `${no}가 모두 같지 않아서 정다각형이 아니므로 답은 ${problem.correctAnswer}번이에요.`,
    ];
  },
  '정다각형 찾기': (problem) => [
    ...shapesOf(problem)
      .filter((s) => !isRegular(s.points))
      .map(
        ({ title, points }) =>
          `${title}는 ${same(sidesOf(points)) ? '각의 크기' : '변의 길이'}가 모두 같지 않아요.`,
      ),
    `정다각형은 ${titlesOf(problem, (s) => isRegular(s.points)).join(', ')}이므로 모두 ${problem.correctAnswer}개예요.`,
  ],
  '한 꼭짓점에서 그을 수 있는 대각선의 수': (problem) => {
    const { points, names = '' } = polygonOf(problem);
    const from = problem.question.match(/꼭짓점 (.)에서/)?.[1] as string;
    const joined = linesOf(joins(points.length).filter((pair) => lineOf(pair).includes(from)));
    const others = [...names].filter((name) => name !== from);
    const list = (far: boolean) => others.filter((c) => joined.includes(c) === far).join(', ');
    return [
      `꼭짓점 ${from}과 이웃한 꼭짓점은 ${list(false)}이고, 이 점들과 이으면 변이 돼요.`,
      `남은 꼭짓점 ${list(true)}에 선분을 그으면 대각선은 모두 ${problem.correctAnswer}개예요.`,
    ];
  },
  '다각형의 대각선의 수': (problem) => [
    allDiagonals(polygonOf(problem).points.length),
    `대각선은 모두 ${problem.correctAnswer}개예요.`,
  ],
  '더 그을 수 있는 대각선의 수': (problem) => {
    const { points, diagonals = [] } = polygonOf(problem);
    const [pairs, drawn] = [joins(points.length), diagonals.map(String)];
    const left = pairs.filter((pair) => !drawn.includes(pair));
    return [
      allDiagonals(points.length),
      `대각선은 모두 ${pairs.length}개이고, 그중 ${drawn.length}개를 그었어요.`,
      `${pairs.length} - ${drawn.length} = ${left.length}이므로 더 그을 수 있는 대각선은 ${linesOf(left)}의 ${left.length}개예요.`,
    ];
  },
  '사각형의 대각선의 성질': ({ question, correctAnswer: answer }) => {
    const ask = question.match(/그었습니다\. (.+) 몇 번/)?.[1] as string;
    return [
      QUAD_WHY[ask],
      `${ask} ${choicesOf(question)[Number(answer) - 1]}이므로 ${answer}번이에요.`,
    ];
  },
  '정삼각형 조각으로 모양 채우기': ({ correctAnswer: answer }) => [
    `채울 모양을 정삼각형 조각과 같은 크기로 나누면 ${answer}개가 돼요.`,
    `정삼각형 조각이 모두 ${answer}개 필요해요.`,
  ],
  '한 가지 조각으로 모양 채우기': (problem) => {
    const [shapes, answer] = [shapesOf(problem), problem.correctAnswer];
    const [piece, whole] = [shapes[0].title as string, worth(shapes, '채울 모양')];
    const size = worth(shapes, piece);
    return [
      `${piece} 1개는 정삼각형 조각 ${size}개와 크기가 같아요.`,
      `채울 모양을 정삼각형 조각과 같은 크기로 나누면 ${whole}개가 돼요.`,
      `${whole} ÷ ${size} = ${answer}이므로 ${piece}이 ${answer}개 필요해요.`,
    ];
  },
  '두 가지 조각으로 모양 채우기': (problem) => {
    const [shapes, answer] = [shapesOf(problem), problem.correctAnswer];
    const [first, second] = shapes.map((s) => s.title as string);
    const [a, b, whole] = [first, second, '채울 모양'].map((title) => worth(shapes, title));
    const [{ count }] = piecesIn(problem.question);
    const rest = whole - a * count;
    return [
      `채울 모양을 가장 작은 정삼각형으로 나누면 ${whole}개가 돼요.`,
      `${first} 1개는 정삼각형 ${a}개와 크기가 같아요.`,
      `${first} ${count}개는 정삼각형 ${a * count}개만큼이므로 ${whole} - ${a * count} = ${rest}, 정삼각형 ${rest}개만큼 남아요.`,
      b === 1
        ? `남은 부분을 채우려면 ${second}이 ${answer}개 필요해요.`
        : `${second} 1개는 정삼각형 ${b}개와 크기가 같으므로 ${rest} ÷ ${b} = ${answer}, ${second}이 ${answer}개 필요해요.`,
    ];
  },
  '조각을 바꾸어 모양 채우기': ({ question, correctAnswer: answer }) => {
    const into = pieceAsked(question);
    const pieces = piecesIn(question).map((p) => ({ ...p, size: SIZES[p.name] / SIZES[into] }));
    const sizes = pieces
      .filter(({ name }) => name !== into)
      .map(({ name, size }) => `${name} 조각 1개는 ${into} 조각 ${size}개`);
    return [
      `조각마다 ${into} 조각 몇 개와 크기가 같은지 알아보세요.`,
      `${sizes.join(', ')}와 크기가 같아요.`,
      pieces
        .map((p) => `${p.name} 조각 ${p.count}개 → ${p.count} × ${p.size} = ${p.count * p.size}개`)
        .join(', '),
      `${pieces.map((p) => p.count * p.size).join(' + ')} = ${answer}이므로 ${into} 조각이 모두 ${answer}개 필요해요.`,
    ];
  },
  '모양 조각을 이어 붙여 만든 다각형': ({ correctAnswer: answer }) => [
    `바깥을 둘러싼 선분을 세면 ${answer}개이므로 변은 모두 ${answer}개예요.`,
  ],
  '변의 길이의 합이 같은 두 정다각형': (problem) => {
    const [n, m] = shapesOf(problem).map((s) => s.points.length);
    const [side] = numbers(problem.question);
    return [
      `길이가 같은 변이 ${n}개이므로 ${side} × ${n} = ${side * n}cm예요.`,
      `길이가 같은 변이 ${m}개이므로 ${side * n} ÷ ${m} = ${problem.correctAnswer}cm예요.`,
    ];
  },
  '철사로 만든 정다각형': ({ question, correctAnswer: answer }) => {
    const [[n], [whole, side, ...others]] = [sidesIn(question), numbers(question)];
    const left = others.at(-1) as number;
    const used = whole - left;
    return [
      `${whole} - ${left} = ${used}이므로 정다각형을 만드는 데 ${used}cm를 사용했어요.`,
      n
        ? `길이가 같은 변이 ${n}개이므로 ${used} ÷ ${n} = ${answer}cm예요.`
        : `변의 길이가 모두 ${side}cm이므로 ${used} ÷ ${side} = ${answer}, 변은 모두 ${answer}개예요.`,
    ];
  },
  '대각선의 수로 다각형 알아내기': ({ question, correctAnswer: answer }) => {
    const [count, side] = numbers(question);
    const n = count + 3;
    return [
      `대각선을 그을 수 있는 꼭짓점 ${count}개에 자기 자신과 이웃한 두 꼭짓점을 더하면 ${count} + 3 = ${n}이므로 꼭짓점은 ${n}개예요.`,
      `변도 ${n}개이므로 이 도형은 정${nameOf(n)}이에요.`,
      `${side} × ${n} = ${answer}이므로 ${answer}cm예요.`,
      `다각형은 변의 수와 꼭짓점의 수가 같으므로 변은 ${n}개예요.`,
      `이 다각형은 ${nameOf(n)}이에요.`,
    ];
  },
  '사각형의 대각선의 길이': ({ question, correctAnswer: answer }) => {
    const name = question.split(' ')[0];
    const [right, left = right, below = left] = [...question.matchAll(/(\d+)cm/g)].map(
      (m) => +m[1],
    );
    // 직사각형 gives one half of a diagonal, the others give one of each
    if (name === '직사각형')
      return [
        `직사각형은 ${HALVES}`,
        `직사각형은 두 대각선의 길이가 같고, ${HALVES}`,
        `선분 ㄴㅇ과 선분 ㄷㅇ은 선분 ㄱㅇ과 길이가 같으므로 각각 ${right}cm예요.`,
        `${right} + ${left} + ${right} = ${answer}이므로 ${answer}cm예요.`,
        `대각선 ㄱㄷ은 ${right} × 2 = ${right * 2}cm, 대각선 ㄴㄹ은 길이가 같으므로 ${right * 2}cm예요.`,
        `${right * 2} + ${right * 2} = ${answer}이므로 ${answer}cm예요.`,
      ];
    return [
      `${josa(name, '은')} ${HALVES}`,
      `선분 ㄷㅇ은 선분 ㄱㅇ과 길이가 같으므로 ${right}cm이고, 선분 ㄴㅇ은 ${left}cm예요.`,
      `${left} + ${below} + ${right} = ${answer}이므로 ${answer}cm예요.`,
      `대각선 ㄱㄷ은 ${right} × 2 = ${right * 2}cm, 대각선 ㄴㄹ은 ${left} × 2 = ${left * 2}cm예요.`,
      `${right * 2} + ${left * 2} = ${answer}이므로 ${answer}cm예요.`,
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
      for (const sentence of text.split(/(?<=\.) /))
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
