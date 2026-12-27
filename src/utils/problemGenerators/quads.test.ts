import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateQuadsProblem } from './quads';

type Vec = [number, number];
type Visual = Extract<ProblemVisual, { kind: 'figure' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1000;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '수직인 직선 찾기',
    '평행한 직선 찾기',
    '평행선 사이의 거리',
    '그림에서 사각형 찾기',
    '사각형의 변의 길이',
    '마주 보는 각의 크기',
  ],
  medium: [
    '평행한 직선 찾기',
    '서로 수직인 변',
    '서로 평행한 변',
    '세 평행선 사이의 거리',
    '도형에서 평행한 변 사이의 거리',
    '그림에서 사각형 찾기',
    '이웃한 두 각의 크기',
    '네 변의 길이의 합',
    '사각형의 성질',
  ],
  hard: [
    '평행선의 쌍의 수',
    '세 평행선 사이의 거리',
    '도형에서 평행한 변 사이의 거리',
    '합으로 변의 길이 구하기',
    '사다리꼴을 나눈 도형',
    '이어 붙인 도형의 변의 길이',
    '이웃한 두 각의 관계',
    '마름모 안의 삼각형',
    '사각형의 성질',
  ],
};
const CHOICES = ['수직인 직선 찾기', '평행한 직선 찾기', '사각형의 성질'];
// Letters in one sentence of a hint or an explanation. Only a list of sides or of pairs comes near it.
const MAX_SENTENCE = 70;

// Such as "변 ㄱㄴ의 길이는 5cm", "선분 ㄴㅁ은 변 ㄱㄹ과 같은 5cm"
const LENGTH = /(?:변|선분) ([ㄱ-ㅎ]{2})(?:의 길이)?[은는이가](?: 변 [ㄱ-ㅎ]{2}과 같은)? (\d+)cm/g;

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const dot = (u: Vec, v: Vec) => u[0] * v[0] + u[1] * v[1];
const cross = (u: Vec, v: Vec) => u[0] * v[1] - u[1] * v[0];
const size = (u: Vec) => Math.hypot(...u);
// As the sine or cosine of the angle between the two, so long and short lines count the same
const isParallel = (u: Vec, v: Vec) => Math.abs(cross(u, v)) / (size(u) * size(v)) < 0.002;
const isPerpendicular = (u: Vec, v: Vec) => Math.abs(dot(u, v)) / (size(u) * size(v)) < 0.002;
const degreeBetween = (u: Vec, v: Vec) =>
  (Math.acos(dot(u, v) / (size(u) * size(v))) * 180) / Math.PI;
// The ends of the lowest line that has one of the names
const endsOf = (lines: NonNullable<FigureShape['lines']>, ...names: string[]): [Vec, Vec] => {
  const line = lines.findLast((l) => names.includes(l.text ?? ''));
  return [line?.from ?? [0, 0], line?.to ?? [0, 0]];
};
// Whether the first segment touches or crosses the second one between its ends
const splits = ([c, d]: [Vec, Vec], [a, b]: [Vec, Vec]) => {
  const [u, v, w] = [minus(b, a), minus(d, c), minus(c, a)];
  const [t, s] = [cross(w, v) / cross(u, v), cross(w, u) / cross(u, v)];
  return t > 0.01 && t < 0.99 && s > -0.01 && s < 1.01;
};
const pairsOf = <T>(list: T[]) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));

// As many squares across and down, whichever way they lean
const sameSteps = (u: Vec, v: Vec) => [0, 1].every((i) => Math.abs(u[i]) === Math.abs(v[i]));

const sidesOf = (points: Vec[]) => points.map((p, i) => minus(points[(i + 1) % points.length], p));

// A picture that can be asked by the names in the question
function read(shape: FigureShape) {
  const at: Record<string, Vec> = {};
  [...(shape.names ?? '')].forEach((name, i) => {
    at[name] = shape.points[i];
  });
  for (const l of shape.lines ?? [])
    if (/^[ㄱ-ㅎ]$/.test(l.text ?? '')) at[l.text as string] = l.to;
  const side = (name: string) => minus(at[name[1]], at[name[0]]);
  const angle = (name: string) =>
    degreeBetween(minus(at[name[0]], at[name[1]]), minus(at[name[2]], at[name[1]]));
  return { at, side, angle, length: (name: string) => size(side(name)) };
}
const lineNamed = (shape: FigureShape, name: string) => {
  const line = shape.lines?.find((l) => l.text === name);
  if (!line) throw new Error(`no line ${name}`);
  return minus(line.to, line.from);
};
// Distance from a point to the line through the two ends
const distanceTo = (p: Vec, [from, to]: [Vec, Vec]) =>
  Math.abs(cross(minus(to, from), minus(p, from))) / size(minus(to, from));

const fits: Record<string, (points: Vec[]) => boolean> = {
  '평행한 변이 한 쌍이라도 있는 사각형': (p) => parallelPairs(p) > 0,
  '평행한 변이 한 쌍도 없는 사각형': (p) => parallelPairs(p) === 0,
  '마주 보는 두 쌍의 변이 서로 평행한 사각형': (p) => parallelPairs(p) === 2,
  '네 변의 길이가 모두 같은 사각형': (p) =>
    sidesOf(p).every((s) => Math.abs(size(s) - size(sidesOf(p)[0])) < 0.01),
  '네 각이 모두 직각인 사각형': (p) =>
    sidesOf(p).every((s, i) => isPerpendicular(s, sidesOf(p)[(i + 1) % 4])),
};
fits['네 변의 길이가 모두 같고 네 각이 모두 직각인 사각형'] = (p) =>
  fits['네 변의 길이가 모두 같은 사각형'](p) && fits['네 각이 모두 직각인 사각형'](p);
const NAMED: Record<string, (points: Vec[]) => boolean> = {
  사다리꼴: fits['평행한 변이 한 쌍이라도 있는 사각형'],
  평행사변형: fits['마주 보는 두 쌍의 변이 서로 평행한 사각형'],
  마름모: fits['네 변의 길이가 모두 같은 사각형'],
  직사각형: fits['네 각이 모두 직각인 사각형'],
  정사각형: fits['네 변의 길이가 모두 같고 네 각이 모두 직각인 사각형'],
};
const parallelPairs = (points: Vec[]) =>
  pairsOf(sidesOf(points)).filter(([a, b]) => isParallel(a, b)).length;

// Whether a sentence of 사각형의 성질 is true of the picture
function holds(claim: string, shape: FigureShape): boolean {
  const { side, angle, length } = read(shape);
  const [a, b] = [...claim.matchAll(/[변각] ([ㄱ-ㅎ]+)/g)].map((m) => m[1]);
  if (claim.includes('평행')) return isParallel(side(a), side(b));
  if (claim.includes('수직')) return isPerpendicular(side(a), side(b));
  if (claim.includes('길이')) return Math.abs(length(a) - length(b)) < 0.01;
  if (claim.includes('합')) return Math.abs(angle(a) + angle(b) - numbers(claim)[0]) < 0.1;
  return Math.abs(angle(a) - angle(b)) < 0.1;
}

const only = <T>(list: T[], is: (item: T) => boolean) => {
  expect(list.filter(is)).toHaveLength(1);
  return list.findIndex(is) + 1;
};

// The answer worked out again from the picture and the words, without the generator's numbers
function solve(
  { subtopic, question, hint, explanations }: Problem,
  { shapes, grid }: Visual,
): number {
  const [shape] = shapes;
  const [head, ...choices] = question.split('\n');
  const n = numbers(head);
  const asked = [...head.matchAll(/([변각]|선분) ([ㄱ-ㅎ]{2,3})/g)].map((m) => m[2]).at(-1) ?? '';
  const pic = read(shape);

  switch (subtopic) {
    case '수직인 직선 찾기':
    case '평행한 직선 찾기': {
      const own = lineNamed(shape, '가');
      const is = subtopic.startsWith('수직') ? isPerpendicular : isParallel;
      // Without the grid the right angle has its mark
      expect(Boolean(grid) || shape.rightMarks?.length === 1).toBe(true);
      return only(choices, (c) => is(own, lineNamed(shape, c.at(-1) as string)));
    }
    case '평행선 사이의 거리': {
      const [first, second] = shape.lines ?? [];
      expect(isParallel(minus(first.to, first.from), minus(second.to, second.from))).toBe(true);
      const upright = (shape.lines ?? []).filter(
        (l) => l.dashed && isPerpendicular(minus(l.to, l.from), minus(first.to, first.from)),
      );
      expect(upright).toHaveLength(1);
      expect(shape.rightMarks?.[0].at).toEqual(upright[0].to);
      const answer = numbers(upright[0].text ?? '')[0];
      expect(distanceTo(first.from, [second.from, second.to])).toBeCloseTo(answer, 1);
      return answer;
    }
    case '세 평행선 사이의 거리': {
      const height = Object.fromEntries(
        ['가', '나', '다'].map((name) => {
          const line = shape.lines?.find((l) => l.text === name);
          expect(line?.from[1]).toBe(line?.to[1] as number);
          return [name, line?.from[1] ?? 0];
        }),
      );
      const [a, b] = [...head.matchAll(/직선 ([가-다])[와 ]/g)].slice(-2).map((m) => m[1]);
      const dashed = (shape.lines ?? []).filter((l) => l.dashed);
      const upright = dashed.filter((l) => l.from[0] === l.to[0]);
      expect(shape.rightMarks?.map((m) => m.at)).toEqual(upright.map((l) => l.to));
      // Only the right angle tells which length is the distance: a slanted one runs between the same lines
      const levels = (l: (typeof dashed)[number]) => String([l.from[1], l.to[1]].toSorted());
      for (const l of upright)
        expect(dashed.filter((other) => levels(other) === levels(l))).toHaveLength(2);
      const parts = upright.map((l) => numbers(l.text ?? '')[0]);
      // Either both parts are in the picture, or the whole is in the words and the other part in the picture
      const whole = Number(head.match(/직선 가와 직선 다 사이의 거리는 (\d+)cm/)?.[1] ?? 0);
      if (whole) {
        expect(whole).toBe(height.가 - height.다);
        // A slanted length does not look like the whole, nor its segment like it goes on from the upright one
        expect(dashed.map((l) => l.text)).not.toContain(`${whole}cm`);
        const ends = dashed.flatMap((l) => [l.from, l.to]).filter((q) => q[1] === height.나);
        for (const [q, r] of pairsOf(ends))
          expect(Math.abs(q[0] - r[0])).toBeGreaterThan(whole * 0.09);
      }
      expect(parts).toHaveLength(whole ? 1 : 2);
      const answer = whole ? whole - parts[0] : parts[0] + parts[1];
      expect(answer).toBe(Math.abs(height[a] - height[b]));
      // A slanted length is never the number of a distance, so the wrong segment cannot give the answer
      const distances = [height.가 - height.나, height.나 - height.다, height.가 - height.다];
      for (const l of dashed.filter((other) => !upright.includes(other)))
        expect(distances).not.toContain(numbers(l.text ?? '')[0]);
      return answer;
    }
    case '도형에서 평행한 변 사이의 거리': {
      const [a, b] = [...head.matchAll(/변 ([ㄱ-ㅎ]{2})/g)].map((m) => m[1]);
      expect(isParallel(pic.side(a), pic.side(b))).toBe(true);
      return distanceTo(pic.at[a[0]], [pic.at[b[0]], pic.at[b[1]]]);
    }
    case '그림에서 사각형 찾기': {
      expect(grid).toBe(true);
      expect(shapes.map((s) => s.title)).toEqual(['①', '②', '③']);
      for (const [x, y] of shapes.flatMap((s) => s.points))
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      const what =
        head
          .match(/중에서 (.+)은 몇 번|중에서 (.+)는 몇 번/)
          ?.slice(1)
          .find(Boolean) ?? '';
      const is = fits[what] ?? NAMED[what];
      return only(shapes, (s) => is(s.points));
    }
    case '사각형의 성질': {
      const kind = head.match(/은 (.+)입니다/)?.[1] ?? '';
      expect(NAMED[kind](shape.points)).toBe(true);
      const wanted = !head.includes('옳지 않은');
      // The explanation says of each choice whether it is right
      const verdicts = [...explanations[1].content.matchAll(/([①②③]) (옳아요|옳지 않아요)\./g)];
      expect(verdicts.map((m) => m[1] + (m[2] === '옳아요'))).toEqual(
        choices.map((c) => c[0] + holds(c, shape)),
      );
      return only(choices, (c) => holds(c, shape) === wanted);
    }
    case '서로 수직인 변': {
      const sides = sidesOf(shape.points);
      const right = pairsOf(sides).filter(([a, b]) => isPerpendicular(a, b));
      // Every right angle is marked, and no two sides apart from each other are perpendicular
      expect(right).toHaveLength(shape.rightAngles?.length ?? 0);
      if (head.includes('몇 쌍')) return right.length;
      const own = pic.side(asked);
      return sides.filter((s) => isPerpendicular(s, own)).length;
    }
    case '서로 평행한 변': {
      expect(grid).toBe(true);
      expect(shape.names).toHaveLength(shape.points.length);
      // ㄱ is at the top, and the names go on counterclockwise
      const heights = shape.points.map((q) => q[1]);
      expect(heights.filter((h) => h > heights[0]).length).toBeLessThan(2);
      const sides = sidesOf(shape.points);
      expect(sides.every((s, i) => cross(s, sides[(i + 1) % sides.length]) > 0)).toBe(true);
      // Counting squares is not enough where two sides lean to different sides by the same number of them
      const mirrored = pairsOf(sidesOf(shape.points)).some(
        ([a, b]) => sameSteps(a, b) && !isParallel(a, b),
      );
      expect(hint).toContain('같은 쪽으로');
      expect(explanations.some((e) => e.content.includes('서로 다른 쪽으로'))).toBe(mirrored);
      return parallelPairs(shape.points);
    }
    case '평행선의 쌍의 수': {
      expect(grid).toBe(true);
      expect(hint).toContain('같은 쪽으로');
      const lines = [...'가나다라마'].map((name) => lineNamed(shape, name));
      return pairsOf(lines).filter(([a, b]) => isParallel(a, b)).length;
    }
    case '사각형의 변의 길이':
      return pic.length(asked);
    case '마주 보는 각의 크기':
    case '이웃한 두 각의 크기':
    case '이웃한 두 각의 관계':
    case '마름모 안의 삼각형':
      return pic.angle(asked);
    case '네 변의 길이의 합':
      return n.length === 1 ? n[0] * 4 : n[0] + n[1] + n[0] + n[1];
    case '합으로 변의 길이 구하기':
      if (head.includes('철사')) return n[0] / 4;
      return head.includes('이웃한') ? (n[0] + n[1] + n[0] + n[1]) / 4 : n[0] / 2 - n[1];
    case '사다리꼴을 나눈 도형': {
      expect(isParallel(pic.side('ㄱㄴ'), pic.side('ㄹㅁ'))).toBe(true);
      expect(isParallel(pic.side('ㄱㄹ'), pic.side('ㄴㄷ'))).toBe(true);
      // Both pairs of parallel sides are given: one alone does not make 사각형 ㄱㄴㅁㄹ a 평행사변형
      expect(head).toContain('변 ㄱㄹ과 변 ㄴㄷ이 서로 평행한 사다리꼴 ㄱㄴㄷㄹ');
      expect(head).toContain('변 ㄱㄴ과 평행한 선분 ㄹㅁ');
      // Every length needed is in the words
      const told = Object.fromEntries(
        [...head.matchAll(LENGTH)].map(([, name, length]) => [name, Number(length)]),
      );
      const rest = told.ㄴㄷ - told.ㄱㄹ;
      expect(rest).toBeCloseTo(pic.length('ㅁㄷ'), 1);
      return head.includes('합') ? told.ㄱㄴ + rest + told.ㄹㄷ : rest;
    }
    case '이어 붙인 도형의 변의 길이': {
      const whole = head.match(/사각형 ([ㄱ-ㅎ]{4})을/)?.[1] ?? '';
      // With four equal sides the 평행사변형 would be drawn like the 마름모 next to it
      expect(pic.length('ㄱㄴ')).not.toBeCloseTo(pic.length('ㄴㄷ'), 1);
      return [0, 1, 2, 3].reduce((sum, i) => sum + pic.length(whole[i] + whole[(i + 1) % 4]), 0);
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

// Every length and angle in the picture is drawn as large as it says
function checkLabels(p: Problem, visual: Visual) {
  let unknown = 0;
  for (const { points, sides = [], lines = [] } of visual.shapes) {
    const outline = points.map((q, i): [Vec, Vec] => [q, points[(i + 1) % points.length]]);
    const every = [...outline, ...lines.map((l): [Vec, Vec] => [l.from, l.to])];
    const texts = [...outline.map((_, i) => sides[i]), ...lines.map((l) => l.text)];
    // The length of a whole would read as that of the part it stands beside
    every.forEach((segment, i) => {
      if (/\d/.test(texts[i] ?? ''))
        expect(every.filter((other) => splits(other, segment))).toEqual([]);
    });
  }
  for (const {
    points,
    sides = [],
    angles = [],
    lines = [],
    names = '',
    rightAngles,
  } of visual.shapes) {
    const all = sidesOf(points);
    sides.forEach((text, i) => {
      if (text === '?') unknown++;
      else if (text) expect(size(all[i])).toBeCloseTo(numbers(text)[0], 1);
    });
    angles.forEach((text, i) => {
      if (!text) return;
      const back = all[(i + points.length - 1) % points.length];
      const degree = degreeBetween(all[i], [-back[0], -back[1]]);
      if (text === '?') {
        unknown++;
        expect(degree).toBeCloseTo(Number(p.correctAnswer), 0);
      } else {
        expect(degree).toBeCloseTo(numbers(text)[0], 0);
        expect(p.question).toContain(text);
      }
    });
    for (const l of lines)
      if (/\d/.test(l.text ?? ''))
        expect(size(minus(l.to, l.from))).toBeCloseTo(numbers(l.text ?? '')[0], 1);
    for (const i of rightAngles ?? [])
      expect(isPerpendicular(all[i], all[(i + points.length - 1) % points.length])).toBe(true);
    // Corner names in the question are written in the picture
    const written = names + lines.map((l) => l.text ?? '').join('');
    if (names)
      for (const letter of p.question.match(/[ㄱ-ㅎ]/g) ?? []) expect(written).toContain(letter);
  }
  const asksLabel = /변의 길이$|각의 크기$|두 각의 관계|안의 삼각형|길이 구하기/.test(p.subtopic);
  expect(unknown).toBe(asksLabel && p.subtopic !== '이어 붙인 도형의 변의 길이' ? 1 : 0);
}

const KIND = '사다리꼴|평행사변형|마름모|직사각형|정사각형';
// One plain shape of each kind. A 마름모 is a 평행사변형 as well, so what is said of a kind has to be true of
// every shape here that fits it.
// biome-ignore format: one shape per line
const SAMPLES: Vec[][] = [
  [[0, 0], [5, 0], [4, 3], [2, 3]],
  [[0, 0], [5, 0], [6, 3], [1, 3]],
  [[2, 0], [4, 3], [2, 6], [0, 3]],
  [[0, 0], [5, 0], [5, 3], [0, 3]],
  [[0, 0], [3, 0], [3, 3], [0, 3]],
  [[0, 0], [4, 1], [3, 4], [1, 3]],
];
const nearly = (a: number, b: number) => Math.abs(a - b) < 0.1;
const cornersOf = (p: Vec[]) =>
  p.map((at, i) => degreeBetween(minus(p[(i + 1) % 4], at), minus(p[(i + 3) % 4], at)));
const facingSides = (p: Vec[]) =>
  [0, 1].every((i) => nearly(size(sidesOf(p)[i]), size(sidesOf(p)[i + 2])));
const facingAngles = (p: Vec[]) =>
  [0, 1].every((i) => nearly(cornersOf(p)[i], cornersOf(p)[i + 2]));
// What can be said of a 사각형 without the names of its sides
const PROPERTIES: [RegExp, (points: Vec[], n: number) => boolean][] = [
  [/네 변의 길이가 모두 같/, fits['네 변의 길이가 모두 같은 사각형']],
  [/네 각이 모두 직각/, fits['네 각이 모두 직각인 사각형']],
  [/마주 보는 두 쌍의 변이 서로 평행/, (p) => parallelPairs(p) === 2],
  [/평행한 변이 한 쌍이라도 있/, (p) => parallelPairs(p) > 0],
  [/평행한 변이 한 쌍 있/, (p) => parallelPairs(p) === 1],
  [/평행한 변이 한 쌍도 없/, (p) => parallelPairs(p) === 0],
  [/마주 보는 변의 길이가 같/, facingSides],
  [/마주 보는 각의 크기[가도] 같/, facingAngles],
  [
    /이웃한 두 각의 크기의 합[은이] (\d+)°/,
    (p, sum) => cornersOf(p).every((d, i) => nearly(d + cornersOf(p)[(i + 1) % 4], sum)),
  ],
];
// Sentences that are true without a picture. A new wording has to be read and added here.
const ALWAYS_TRUE = [
  '두 직선이 만나서 이루는 각이 직각일 때 두 직선은 서로 수직이에요',
  '두 직선이 만나서 이루는 각이 직각이면 서로 수직이에요',
  '두 변이 만나서 이루는 각이 직각이면 두 변은 서로 수직이에요',
  '이때 한 직선을 다른 직선에 대한 수선이라고 해요',
  '모눈의 가로선과 세로선이 만나는 각은 직각이에요',
  '모눈의 가로선과 세로선은 직각으로 만나요',
  '아무리 길게 늘여도 서로 만나지 않는 두 직선을 평행하다고 해요',
  '평행한 두 직선을 평행선이라고 해요',
  '간격이 점점 좁아지면 길게 늘였을 때 만나요',
  '간격이 같은 두 직선은 아무리 길게 늘여도 만나지 않아서 평행해요',
  '길게 늘여도 서로 만나지 않는 두 변은 평행해요',
  '같은 쪽으로 같은 만큼 기울어진 두 변이 평행해요',
  '칸 수가 같아도 기울어진 쪽이 다르면 평행하지 않아요',
  '평행선의 한 직선에서 다른 직선에 수선(직각으로 만나는 선분)을 그어요',
  '이 수선의 길이가 평행선 사이의 거리예요',
  '평행선 사이의 거리는 비스듬한 선분이 아니라 두 직선에 수직인 선분의 길이예요',
  '평행한 두 변 사이의 거리는 두 변에 수직인 선분의 길이예요',
  '평행한 두 변 사이의 거리는 두 변에 수직인 변의 길이예요',
  '직각 표시가 있는 선분의 길이만 거리예요',
  // Every right angle of these pictures has its mark, which the answer of 서로 수직인 변 is checked by
  '직각 표시 하나에 수직인 두 변이 한 쌍 있어요',
  '정삼각형은 세 변의 길이가 모두 같',
  '이등변삼각형은 두 각의 크기가 같아요',
  '네 변의 길이의 합의 절반은 이웃한 두 변의 길이의 합이에요',
  '철사의 길이는 마름모의 네 변의 길이의 합과 같아요',
  '큰 각에서 더 큰 만큼을 덜어 내면 두 각의 크기가 같아져요',
];
const CLAIM = /평행|수직|직각|수선|만나|마주|이웃|비스듬|기울|간격|같|달라|다르|다른/;

// What a sentence can say about sides, angles and lines by their names, and whether that is so in the picture
function namedClaims(
  { question, correctAnswer }: Problem,
  shape: FigureShape,
): [string, (...m: string[]) => boolean][] {
  const { at, side, angle, length } = read(shape);
  const corners = (names: string) => [...names].map((name) => at[name]);
  const lines = (shape.lines ?? []).filter((l) => /^[가-마]$/.test(l.text ?? ''));
  const between = (a: string, b: string) => {
    const ends = lines.find((l) => l.text === b);
    return ends
      ? distanceTo(lines.find((l) => l.text === a)?.from as Vec, [ends.from, ends.to])
      : Number.NaN;
  };
  const namesIn = (text: string) => text.match(/[ㄱ-ㅎ]{2,4}/g) ?? [];
  // The same pairs, whichever way round they are written
  const pairNames = (list: string[]) =>
    list
      .flatMap((name, i) => (i % 2 ? [[list[i - 1], name].toSorted().join()] : []))
      .toSorted()
      .join(' ');
  const outline = [...(shape.names ?? '')].map((name, i, all) =>
    [name, all[(i + 1) % all.length]].toSorted().join(''),
  );
  const pairsThat = (is: (u: Vec, v: Vec) => boolean) =>
    pairNames(pairsOf(outline).flatMap(([a, b]) => (is(side(a), side(b)) ? [a, b] : [])));
  const askedPair = namesIn(question).slice(-2);
  const uprightTo = (name: string) =>
    askedPair.every((other) => isPerpendicular(side(name), side(other)));
  // Corners of the outline that have a right angle mark
  const marked = (letter: string) =>
    Boolean(shape.rightAngles?.includes((shape.names ?? '').indexOf(letter)));
  const written = (name: string) => shape.sides?.[outline.indexOf([...name].toSorted().join(''))];
  const allParallel = (list: string) =>
    pairsOf(list.split(', ')).every(([a, b]) =>
      isParallel(lineNamed(shape, a), lineNamed(shape, b)),
    );
  // Whether a line on the grid follows the 가로선 or the 세로선
  const follows = (name: string, way: string) =>
    lineNamed(shape, name)[way === '가로' ? 1 : 0] === 0;
  const onLine = (q: Vec, name: string) => {
    const line = lines.find((l) => l.text === name);
    return line ? distanceTo(q, [line.from, line.to]) < 0.01 : false;
  };
  const corner = shape.points.length === 4 ? cornersOf(shape.points) : [];
  const [smallest, largest] = [Math.min(...corner), Math.max(...corner)];

  const J = '([ㄱ-ㅎ]{2,4})';
  const L = '([가-마])';
  return [
    [
      `직선 ${L}는 모눈의 (가로|세로)선을, 직선 ${L}는 모눈의 (가로|세로)선을 따라 그었어요`,
      (a, wayA, b, wayB) => wayA !== wayB && follows(a, wayA) && follows(b, wayB),
    ],
    [`직선 ${L}[는도] 모눈의 (가로|세로)선을 따라 그었어요`, (a, way) => follows(a, way)],
    [
      `직선 ${L}[는도] 오른쪽으로 (\\d+)칸 갈 때 (위로|아래로) (\\d+)칸 (?:올라|내려)가요`,
      (a, across, way, up) => {
        const [x, y] = lineNamed(shape, a);
        const [dx, dy] = x < 0 ? [-x, -y] : [x, y];
        return dx === Number(across) && dy === Number(up) * (way === '위로' ? 1 : -1);
      },
    ],
    [
      `직각 표시가 있는 곳에서 직선 ${L}와 직선 ${L}가 만나요`,
      (a, b) => [a, b].every((name) => onLine(shape.rightMarks?.[0].at as Vec, name)),
    ],
    [
      '직선 ((?:[가-마], )+[가-마])[는도] (?:같은 쪽으로 같은 만큼 기울어서 )?서로 평행해요',
      allParallel,
    ],
    [
      '직선 ((?:[가-마], )+[가-마])처럼 3개가 평행하면 둘씩 짝 지어 3쌍이에요',
      (list) => list.split(', ').length === 3 && allParallel(list),
    ],
    [`변 ${J}은 비스듬해요`, (a) => !uprightTo(a)],
    [
      `직각 표시가 있는 변 ${J}은 평행한 두 변에 수직이에요`,
      (a) => uprightTo(a) && [...a].every(marked),
    ],
    [
      `두 변에 수직인 변 ${J}의 길이가 두 변 사이의 거리예요`,
      (a) => uprightTo(a) && nearly(length(a), Number(correctAnswer)),
    ],
    [`변 ${J}의 길이는 적혀 있지 않아요`, (a) => !written(a)],
    [
      `변 ${J}과 변 ${J}을 (?:위아래로|옆으로) 이으면 변 ${J}과 길이가 같아요`,
      (a, b, c) =>
        [a, b, c].every(uprightTo) &&
        [a, b].every((name) => /\d/.test(written(name) ?? '')) &&
        nearly(length(a) + length(b), length(c)),
    ],
    [
      `각 ${J}과 각 ${J}[은도] 이웃한 각이라서 크기의 합이 (\\d+)°`,
      (a, b, sum) => a[1] !== b[1] && a.includes(b[1]) && nearly(angle(a) + angle(b), Number(sum)),
    ],
    [`각 ${J}은 각 ${J}보다 (\\d+)° 더 커요`, (a, b, n) => nearly(angle(a) - angle(b), Number(n))],
    ['큰 각은 작은 각 (\\d+)개와 크기가 같아요', (n) => nearly(largest, smallest * Number(n))],
    ['두 각을 더한 180°는 작은 각 (\\d+)개와 같아요', (n) => nearly(180, smallest * Number(n))],
    [
      '180°에서 이 (\\d+)°를 먼저 빼면 크기가 같은 각 2개가 남아요',
      (n) => nearly(180 - Number(n), smallest * 2),
    ],
    ['큰 각은 작은 각보다 (\\d+)° 더 커요', (n) => nearly(largest - smallest, Number(n))],
    [
      `네 변의 길이의 합을 반으로 나누면 변 ${J}과 변 ${J}의 길이의 합이에요`,
      (a, b) => facingSides(shape.points) && a !== b && [...a].some((name) => b.includes(name)),
    ],
    [
      `변 ${J}과 변 ${J}의 길이의 합은 (\\d+)cm`,
      (a, b, n) => nearly(length(a) + length(b), Number(n)),
    ],
    [
      `변 ${J}[은도] 변 ${J}과 변 ${J}을 이은 변이에요`,
      (a, b, c) => nearly(length(a), length(b) + length(c)),
    ],
    [
      `변 ${J}, 변 ${J}, 변 ${J}도 (\\d+)cm`,
      (a, b, c, n) => [a, b, c].every((name) => nearly(length(name), Number(n))),
    ],
    [
      `변 ${J}과 변 ${J}[은도] (?:모두 )?(\\d+)cm`,
      (a, b, n) => [a, b].every((name) => nearly(length(name), Number(n))),
    ],
    [
      `변 ${J}과 변 ${J}은 서로 평행(해요|하지 않아요)`,
      (a, b, end) => isParallel(side(a), side(b)) === (end === '해요'),
    ],
    [
      `변 ${J}과 변 ${J}은 서로 수직(이에요|이 아니에요)`,
      (a, b, end) => isPerpendicular(side(a), side(b)) === (end === '이에요'),
    ],
    [
      `변 ${J}과 변 ${J}의 길이[는가] (같|달라)`,
      (a, b, is) => nearly(length(a), length(b)) === (is === '같'),
    ],
    [
      `각 ${J}과 각 ${J}의 크기[는가] (같|달라)`,
      (a, b, is) => nearly(angle(a), angle(b)) === (is === '같'),
    ],
    [
      `각 ${J}과 각 ${J}의 크기의 합은 (\\d+)°`,
      (a, b, sum) => nearly(angle(a) + angle(b), Number(sum)),
    ],
    [
      `각 ${J}과 각 ${J}의 크기는 모두 (\\d+)°`,
      (a, b, n) => [a, b].every((name) => nearly(angle(name), Number(n))),
    ],
    [`각 ${J}의 크기[는가도]? (\\d+)°`, (a, n) => nearly(angle(a), Number(n))],
    [`변 ${J}의 길이는 변 ${J}의 길이와 같`, (a, b) => nearly(length(a), length(b))],
    [
      `(?:변|선분) ${J}은 변 ${J}과 같은 (\\d+)cm`,
      (a, b, n) => [a, b].every((name) => nearly(length(name), Number(n))),
    ],
    [`(?:변|선분) ${J}(?:의 길이)?[은는이가도]? (\\d+)cm`, (a, n) => nearly(length(a), Number(n))],
    [`변 ${J}과 마주 보는 변은 변 ${J}`, (a, b) => ![...a].some((name) => b.includes(name))],
    [`각 ${J}과 마주 보는 각은 각 ${J}`, (a, b) => a[1] !== b[1] && !a.includes(b[1])],
    ['그림에서 직각 표시는 (\\d+)개예요', (n) => (shape.rightAngles?.length ?? 0) === Number(n)],
    [
      `변 ${J}의 양쪽 끝을 살펴보면 직각 표시가 (\\d+)개 있어요`,
      (a, n) => [...a].filter(marked).length === Number(n),
    ],
    [
      `변 ${J}과 직각을 이루는 변은 ([^.]+)이에요`,
      (own, list) => {
        const all = outline.filter((name) => isPerpendicular(side(name), side(own)));
        return String(namesIn(list).toSorted()) === String(all.toSorted());
      },
    ],
    [
      '직각을 이루는 두 변은 ([^.]+)이에요',
      (list) => pairNames(namesIn(list)) === pairsThat(isPerpendicular),
    ],
    [
      '서로 평행한 변은 ([^.]+)이에요',
      (list) => pairNames(namesIn(list)) === pairsThat(isParallel),
    ],
    [
      `변 ${J}과 변 ${J}은 칸 수는 같지만 서로 다른 쪽으로 기울어서 평행하지 않아요`,
      (a, b) => sameSteps(side(a), side(b)) && !isParallel(side(a), side(b)),
    ],
    [
      `삼각형 ${J}은 (?:두 변의 길이가 같은 )?이등변삼각형`,
      (name) => new Set(sidesOf(corners(name)).map((s) => size(s).toFixed(1))).size < 3,
    ],
    [
      '직선 ([가-마])와 직선 ([가-마]) 사이의 거리는 (\\d+)cm',
      (a, b, n) => nearly(between(a, b), Number(n)),
    ],
    [
      '(\\d+)cm인 선분은 비스듬',
      (n) => !isPerpendicular(lineNamed(shape, `${n}cm`), lineNamed(shape, '가')),
    ],
    [
      '직각 표시가 있는 수선의 길이는 (\\d+)cm',
      (n) => isPerpendicular(lineNamed(shape, `${n}cm`), lineNamed(shape, '가')),
    ],
    [
      '수선의 길이가 거리니까 평행선 사이의 거리는 (\\d+)cm',
      (n) => nearly(between('가', '나'), Number(n)),
    ],
    ['직각 표시가 있는 선분의 길이를 읽어요', () => Boolean(shape.rightMarks?.length)],
    ['같은 길이가 두 번씩 있', () => facingSides(shape.points)],
    ['나머지 두 각은 크기가 같으니까', () => nearly(angle('ㄴㄱㄷ'), angle('ㄴㄷㄱ'))],
    [
      '직선 ([가-마])와 직선 ([가-마]) 사이의 간격은 어디에서나 같',
      (a, b) => isParallel(lineNamed(shape, a), lineNamed(shape, b)),
    ],
    [
      '직선 ([가-마])와 직각으로 만나는 직선은 직선 ([가-마])',
      (a, b) => isPerpendicular(lineNamed(shape, a), lineNamed(shape, b)),
    ],
    [
      '평행선은 ([^.]+)로 모두 (\\d+)쌍',
      (list, n) => {
        const all = pairsOf([...'가나다라마']).filter(([a, b]) =>
          isParallel(lineNamed(shape, a), lineNamed(shape, b)),
        );
        return list === all.map(([a, b]) => `${a}와 ${b}`).join(', ') && all.length === Number(n);
      },
    ],
  ];
}

// Reads every sentence of the hint and the explanation and checks what it says on the picture. Each claim is
// taken out once it is checked, so a sentence that nothing here can read is found too.
function checkClaims(p: Problem, { shapes }: Visual) {
  const { at } = read(shapes[0]);
  const corners = (names: string) => [...names].map((name) => at[name]);
  const rules = namedClaims(p, shapes[0]);
  // The shapes a sentence without a subject goes on about
  let subject: Vec[][] = [];
  for (const text of [p.question, p.hint, ...p.explanations.map((e) => e.content)]) {
    // The choices under a question may be wrong on purpose. Every line of a hint or an explanation counts.
    const lines = text === p.question ? text.split('\n').slice(0, 1) : text.split('\n');
    for (const sentence of lines.flatMap((line) => line.split(/(?<=[.?]) /))) {
      let rest = ALWAYS_TRUE.reduce((left, known) => left.replace(known, ''), sentence);
      for (const [pattern, is] of rules)
        rest = rest.replace(new RegExp(pattern, 'g'), (whole, ...groups) => {
          if (!is(...groups.filter((g) => typeof g === 'string').slice(0, -1)))
            throw new Error(`not true of the picture: ${whole}`);
          return '';
        });
      const meaning = sentence.match(`(${KIND})[은는] (.+) 사각형(?:이에요|이므로)`);
      const called = sentence.match(`(.+) 사각형을 (${KIND})라고 해요`);
      const [kind, said] = meaning ? meaning.slice(1) : called ? [called[2], called[1]] : [];
      // The meaning of a kind fits all shapes of that kind and no other
      if (kind)
        expect(SAMPLES.map((q) => fits[`${said} 사각형`]?.(q))).toEqual(
          SAMPLES.map((q) => NAMED[kind](q)),
        );
      const quad = sentence.match(`사각형 ([ㄱ-ㅎ]{4})은 (?:.+므로 )?(${KIND})`);
      if (quad) expect(NAMED[quad[2]](corners(quad[1]))).toBe(true);
      const answer = sentence.match(/사각형은 (\d)번이에요/);
      if (answer) subject = [shapes[Number(answer[1]) - 1].points];
      // Subjects and properties in the order they are written
      const parts = new RegExp(
        [KIND, '[①②③] ', '사각형 [ㄱ-ㅎ]{4}', ...PROPERTIES.map(([r]) => r.source)].join('|'),
        'g',
      );
      rest = rest.replace(parts, (part) => {
        const property = PROPERTIES.find(([r]) => r.test(part));
        if (property) {
          if (sentence.endsWith('?')) return '';
          expect(subject.length).toBeGreaterThan(0);
          for (const q of subject)
            if (!property[1](q, numbers(part)[0])) throw new Error(`not true: ${sentence}`);
          return '';
        }
        if (NAMED[part]) subject = SAMPLES.filter(NAMED[part]);
        else if (part.startsWith('사각형')) subject = [corners(part.slice(-4))];
        else subject = [(shapes['①②③'.indexOf(part[0])] ?? shapes[0]).points];
        return '';
      });
      // Questions, tasks and what a question gives do not claim anything
      if (text !== p.question && !/세요\.$|요\?$/.test(sentence) && CLAIM.test(rest))
        throw new Error(`nothing checks: ${sentence}\nleft over: ${rest}`);
    }
    for (const [, sum, result] of text.matchAll(/(\d+(?: [-+×÷] \d+)+) = (\d+)/g)) {
      const [first, ...others] = sum.split(/ (?=[-+×÷])/);
      const value = others.reduce((total, part) => {
        const n = Number(part.slice(2));
        return { '+': total + n, '-': total - n, '×': total * n, '÷': total / n }[
          part[0]
        ] as number;
      }, Number(first));
      expect(value).toBe(Number(result));
    }
  }
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen: Record<string, number> = {};
  const answers: Record<string, Set<number>> = {};
  const kinds = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateQuadsProblem(difficulty);
    const visual = p.visual as Visual;
    const answer = p.correctAnswer as number;
    seen[p.subtopic] = (seen[p.subtopic] ?? 0) + 1;
    answers[p.subtopic] ??= new Set();
    answers[p.subtopic].add(answer);
    kinds.add(p.question + JSON.stringify(visual));

    expect(p.topicId).toBe('quads');
    expect(p.answerType).toBe('number');
    expect(visual.kind).toBe('figure');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(180);
    try {
      expect(solve(p, visual)).toBeCloseTo(answer, 1);
      checkLabels(p, visual);
      checkClaims(p, visual);
    } catch (error) {
      throw new Error(`${p.subtopic}: ${p.question}\n${JSON.stringify(visual)}\n${error}`);
    }

    // Choices are split over lines, everything else is one line
    const lines = p.question.split('\n').slice(1);
    expect(lines.map((l) => l[0])).toEqual(CHOICES.includes(p.subtopic) ? ['①', '②', '③'] : []);
    expect(new Set(lines).size).toBe(lines.length);

    expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(answer);
    // The last step says the answer with what it counts, and no step stops at a bare sum
    expect(p.explanations.at(-1)?.content).toMatch(
      new RegExp(`(?<!\\d)${answer}(cm|°|번|쌍|개)(예요|이에요)\\.$`),
    );
    for (const { content } of p.explanations)
      for (const line of content.split('\n')) expect(line).toMatch(/요\.$/);
    // Short sentences joined by 그래서 and 니까, not chained with 이므로
    const told = [p.hint, ...p.explanations.map((e) => e.content)].join(' ');
    expect(told).not.toMatch(/므로|이고,|으며|하며/);
    for (const sentence of told.split(/(?<=[.?])[ \n]/))
      if (sentence.length > MAX_SENTENCE) throw new Error(`too long: ${sentence}`);
    // The hint gives a rule, never the number asked for
    if (answer > 4) expect(numbers(p.hint)).not.toContain(answer);

    // Words and relations of other grades stay out
    const text = [p.subtopic, p.question, p.hint, ...p.explanations.map((e) => e.content)].join(
      ' ',
    );
    expect(text).not.toMatch(
      /넓이|둘레|동위각|엇각|내각|외각|대각선|밑변|윗변|아랫변|[A-Za-z]{3,}/,
    );
    expect(p.question).not.toMatch(/(이라고|라고) (할|말할) 수 있|인가요\? .*인가요/);
  }
  expect(Object.keys(seen).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  for (const [subtopic, count] of Object.entries(seen)) {
    expect(count / RUNS).toBeLessThan(0.3);
    if (!answers[subtopic] || answers[subtopic].size < 2)
      throw new Error(`${subtopic}: one answer`);
  }
  expect(kinds.size).toBeGreaterThan(RUNS / 2);
});

test('a length beside a segment between parallel lines is not taken for that of the next one', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateQuadsProblem(difficulty);
      if (!p.subtopic.endsWith('평행선 사이의 거리')) continue;
      const lines = (p.visual as Visual).shapes[0].lines ?? [];
      const [first] = lines;
      const along = minus(first.to, first.from);
      const [width, height] = [size(along), distanceTo(first.from, endsOf(lines, '나', '다'))];
      // Drawn on a phone, the narrowest place, where a length takes about 40 pixels
      const scale = Math.min(175 / width, 160 / height);
      const middles = lines
        .filter((l) => l.dashed)
        .map(({ from, to }) => {
          const middle: Vec = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
          const levels = [from, to].map((q) => distanceTo(q, [first.from, first.to]));
          return {
            top: Math.min(...levels),
            bottom: Math.max(...levels),
            x: dot(minus(middle, first.from), along) / width,
          };
        });
      for (const [a, b] of pairsOf(middles))
        if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.01)
          expect(Math.abs(a.x - b.x) * scale).toBeGreaterThan(55);
      // Between two lines closer than this a length covers its own segment
      for (const { top, bottom } of middles) expect((bottom - top) * scale).toBeGreaterThan(39);
    }
  }
});

test('every picture draws with its labels apart from each other', () => {
  const counted = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < 60; i++) {
      const p = generateQuadsProblem(difficulty);
      const visual = p.visual as Visual;
      const html = renderToStaticMarkup(createElement(FigureDiagram, visual));
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      expect(html.match(/<svg/g)).toHaveLength(visual.shapes.length);
      // The name of a shape is the answer to a picture question, so a screen reader does not say it
      if (p.subtopic === '그림에서 사각형 찾기')
        expect(html).not.toMatch(/사다리꼴|평행사변형|마름모|직사각형|정사각형/);
      counted.add(p.subtopic);
    }
  }
  expect(counted.size).toBeGreaterThan(12);
});

test('the lab renders both activities', async () => {
  const { QuadsLab } = await importLabs(() => import('../../components/Lab/QuadsLab'));
  const html = renderToStaticMarkup(createElement(QuadsLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  for (const word of ['수직', '평행선 사이의 거리', '사다리꼴', '평행사변형', '마름모', '정사각형'])
    expect(html).toContain(word);
  expect(html.match(/type="range"/g)?.length).toBeGreaterThanOrEqual(5);
  // The ideas of the unit come before the first activity
  expect(html).toContain('핵심 개념');
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('1. 직선을 돌려 봐요'));
  expect(html).not.toContain('므로');
  // The box at the end warns of one slip for each activity and leaves the ideas to the card above
  const reminder = html.slice(html.indexOf('기억해요:')).replace(/<[^>]+>/g, '');
  expect(reminder).toContain('길게 늘였을 때 만나면 평행이 아니에요.');
  expect(reminder).toContain('비스듬한 선분이 아니라 수선의 길이로 재요.');
  expect(reminder).toContain('크기가 같은 각은 마주 보는 각이고');
  expect(reminder).not.toContain('직각으로 만나면 수직');
  for (const [svg] of html.matchAll(/<svg[^>]*>/g)) {
    expect(svg).toContain('role="img"');
    expect(svg).toMatch(/aria-label="[^"]*[가-힣]/);
  }
});
