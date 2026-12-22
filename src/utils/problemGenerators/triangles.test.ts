import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateTrianglesProblem } from './triangles';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 800;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '변의 길이로 삼각형 찾기',
    '각의 크기로 삼각형 찾기',
    '이등변삼각형의 변의 길이',
    '이등변삼각형의 크기가 같은 각',
    '정삼각형의 세 변의 길이의 합',
    '삼각형에서 예각의 수',
  ],
  medium: [
    '이등변삼각형의 세 변의 길이의 합',
    '이등변삼각형의 나머지 각',
    '나머지 한 각으로 삼각형 이름 알기',
    '이름이 여러 가지인 삼각형',
    '삼각형에 대한 설명',
    '이어 붙인 정삼각형',
  ],
  hard: [
    '두 변을 아는 이등변삼각형',
    '한 각을 아는 이등변삼각형',
    '세 변의 길이의 합이 같은 두 삼각형',
    '이어 붙인 두 삼각형의 각',
    '한 변을 늘인 이등변삼각형',
    '두 각으로 이름 모두 찾기',
  ],
};
// Three numbered lines follow the question; the rest are one line
const CHOICES = [
  '나머지 한 각으로 삼각형 이름 알기',
  '이름이 여러 가지인 삼각형',
  '삼각형에 대한 설명',
  '두 각으로 이름 모두 찾기',
];
// No picture, because it would give the third angle or the case away
const TEXT_ONLY = [
  '나머지 한 각으로 삼각형 이름 알기',
  '삼각형에 대한 설명',
  '두 변을 아는 이등변삼각형',
  '한 각을 아는 이등변삼각형',
  '두 각으로 이름 모두 찾기',
];

// Written out by hand, independent of the generator's own table
const TRUE_STATEMENTS = [
  '세 각이 모두 예각인 삼각형은 예각삼각형입니다.',
  '한 각이 둔각인 삼각형은 둔각삼각형입니다.',
  '둔각삼각형에도 예각이 있습니다.',
  '직각삼각형에도 예각이 있습니다.',
  '정삼각형은 이등변삼각형이라고 할 수 있습니다.',
  '정삼각형은 예각삼각형이라고 할 수 있습니다.',
  '정삼각형은 크기가 달라도 한 각의 크기가 모두 같습니다.',
  '이등변삼각형은 두 각의 크기가 같습니다.',
  '이등변삼각형 중에는 둔각삼각형도 있습니다.',
  '이등변삼각형 중에는 직각삼각형도 있습니다.',
];
const FALSE_STATEMENTS = [
  '예각이 있는 삼각형은 모두 예각삼각형입니다.',
  '두 각이 예각인 삼각형은 모두 예각삼각형입니다.',
  '둔각삼각형은 세 각이 모두 둔각입니다.',
  '직각이 두 개 있는 삼각형도 있습니다.',
  '이등변삼각형은 모두 정삼각형입니다.',
  '이등변삼각형은 모두 예각삼각형입니다.',
  '이등변삼각형은 세 각의 크기가 모두 다릅니다.',
  '정삼각형 중에는 직각삼각형도 있습니다.',
  '정삼각형은 클수록 한 각의 크기도 커집니다.',
];

type Point = [number, number];
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const only = <T>(list: T[]) => {
  expect(list).toHaveLength(1);
  return list[0];
};
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angleAt = (p: Point, a: Point, b: Point) => {
  const dot = (a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1]);
  return (Math.acos(dot / distance(p, a) / distance(p, b)) * 180) / Math.PI;
};
const sidesOf = ({ points, open }: FigureShape) =>
  points
    .slice(0, open ? -1 : undefined)
    .map((p, i) => distance(p, points[(i + 1) % points.length]));
const angleOf = ({ points }: FigureShape, i: number) => {
  const n = points.length;
  return angleAt(points[i], points[(i + n - 1) % n], points[(i + 1) % n]);
};
const anglesOf = (shape: FigureShape) => shape.points.map((_, i) => angleOf(shape, i));
// Which names fit a triangle, worked out from its three angles
const namesFor = (angles: number[]) => {
  const different = new Set(angles.map((a) => Math.round(a * 1000))).size;
  const largest = Math.max(...angles);
  return [
    different === 1 && '정삼각형',
    different < 3 && '이등변삼각형',
    Math.abs(largest - 90) < 1e-6 ? '직각삼각형' : largest < 90 ? '예각삼각형' : '둔각삼각형',
  ].filter((name) => typeof name === 'string');
};
const shapesOf = (p: Problem) => (p.visual?.kind === 'figure' ? p.visual.shapes : []);

// Every label in the picture must be what the drawing measures, at one scale for all of its shapes
function checkPicture(p: Problem) {
  const shapes = shapesOf(p);
  const scales: number[] = [];
  const unknown: number[] = [];
  for (const shape of shapes) {
    const lengths = sidesOf(shape);
    shape.sides?.forEach((label, i) => {
      if (label && label !== '?') scales.push(Number(label.replace('cm', '')) / lengths[i]);
      if (label === '?') unknown.push(lengths[i]);
    });
    shape.angles?.forEach((label, i) => {
      if (!label) return;
      const angle = angleOf(shape, i);
      expect(angle).toBeCloseTo(
        label === '?' ? Number(p.correctAnswer) : Number(label.slice(0, -1)),
        6,
      );
      // A labelled right angle has the square mark, one that is asked for does not
      expect(shape.rightAngles?.includes(i) ?? false).toBe(label === '90°');
    });
    for (const corner of shape.rightAngles ?? []) expect(angleOf(shape, corner)).toBeCloseTo(90, 6);
    for (const group of shape.equalSides ?? [])
      for (const i of group) expect(lengths[i]).toBeCloseTo(lengths[group[0]], 6);
    for (const angle of shape.open ? [] : anglesOf(shape)) expect(angle).toBeGreaterThan(19);
  }
  for (const scale of scales) expect(scale).toBeCloseTo(scales[0], 6);
  if (unknown.length) {
    // With no number on the picture the drawn length is the answer itself
    expect(only(unknown) * (scales[0] ?? 1)).toBeCloseTo(Number(p.correctAnswer), 6);
  }
}

// The answer worked out again from the question and the picture only
function solve(p: Problem): number {
  const { question, subtopic } = p;
  const [body, ...lines] = question.split('\n');
  const options = lines.map((l) => l.slice(2));
  const n = numbers(body);
  const shapes = shapesOf(p);
  const [shape] = shapes;
  const target = body.match(/중에서 (.+)은 몇 번/)?.[1] ?? '';
  const lengths = (shape?.sides ?? []).map((s) => (s && s !== '?' ? Number.parseInt(s, 10) : null));
  // "변 ㄱㄴ과 변 ㄱㄷ의 길이가 같은": the numbers of the two sides in the drawing
  const sideIndex = (name: string) => ['ㄱㄴ', 'ㄴㄷ', 'ㄱㄷ'].indexOf(name);
  const equal = [...body.matchAll(/변 (ㄱㄴ|ㄴㄷ|ㄱㄷ)(?=과|의 길이가)/g)].map((m) =>
    sideIndex(m[1]),
  );
  const corner = (name: string) => 'ㄱㄴㄷ'.indexOf(name[1]);

  switch (subtopic) {
    case '변의 길이로 삼각형 찾기': {
      const kinds = shapes.map(({ sides = [] }) => {
        expect(sides).toHaveLength(3);
        return new Set(sides).size;
      });
      const fits = {
        이등변삼각형: (k: number) => k <= 2,
        정삼각형: (k: number) => k === 1,
        '세 변의 길이가 모두 다른 삼각형': (k: number) => k === 3,
      }[target] as (k: number) => boolean;
      return only(kinds.flatMap((k, i) => (fits(k) ? [i + 1] : [])));
    }
    case '각의 크기로 삼각형 찾기':
      return only(
        shapes.flatMap((s, i) => (namesFor(anglesOf(s)).includes(target) ? [i + 1] : [])),
      );
    case '이등변삼각형의 변의 길이': {
      if (body.includes('길이가 같은')) {
        const [known] = equal.flatMap((i) => lengths[i] ?? []);
        expect(equal).toContain(sideIndex(body.match(/에서 변 (..)/)?.[1] ?? ''));
        return known;
      }
      // Two equal angles are at both ends of the third side
      const ends = [...body.matchAll(/각 ([ㄱ-ㄷ]{3})(?=과|의 크기)/g)].map((m) => corner(m[1]));
      expect(ends.map((i) => shape.angles?.[i]).filter(Boolean)).toHaveLength(2);
      return only(lengths.filter((l) => l !== null));
    }
    case '이등변삼각형의 크기가 같은 각': {
      const asked = corner(body.match(/에서 각 (...)/)?.[1] ?? '');
      const angles =
        shape.angles?.map((a) => (a === '?' ? null : Number.parseInt(a ?? '', 10))) ?? [];
      expect(angles[asked]).toBeNull();
      const rest = angles.filter((a) => a !== null);
      return 180 - rest[0] - rest[1];
    }
    case '정삼각형의 세 변의 길이의 합':
      return body.startsWith('한 변') ? n[0] * 3 : n[0] / 3;
    case '삼각형에서 예각의 수':
      return (shape.angles ?? []).filter((a) => Number.parseInt(a ?? '', 10) < 90).length;
    case '이등변삼각형의 세 변의 길이의 합': {
      const legs = equal.slice(0, 2);
      const leg = legs.flatMap((i) => lengths[i] ?? [])[0];
      const third = lengths[[0, 1, 2].find((i) => !legs.includes(i)) ?? 0];
      if (!n.length) return leg * 2 + Number(third);
      return third === null ? n[0] - leg * 2 : (n[0] - third) / 2;
    }
    case '이등변삼각형의 나머지 각': {
      const asked = corner(body.match(/에서 각 (...)/)?.[1] ?? '');
      const given = only(numbers((shape.angles ?? []).join(' ')));
      // The corner both equal sides share
      const apex = { '0,1': 1, '0,2': 0, '1,2': 2 }[equal.join()];
      return asked === apex ? 180 - given * 2 : (180 - given) / 2;
    }
    case '나머지 한 각으로 삼각형 이름 알기':
      expect(Math.max(...n)).toBeLessThan(90);
      expect([...options].sort()).toEqual(['둔각삼각형', '예각삼각형', '직각삼각형']);
      return only(
        options.flatMap((o, i) => (namesFor([...n, 180 - n[0] - n[1]]).includes(o) ? [i + 1] : [])),
      );
    case '이름이 여러 가지인 삼각형':
    case '두 각으로 이름 모두 찾기': {
      const names = namesFor(shape ? anglesOf(shape) : [...n, 180 - n[0] - n[1]]);
      const isTrue = options.map((o) => o.split(', ').every((name) => names.includes(name)));
      if (body.includes('될 수 없는')) return only(isTrue.flatMap((t, i) => (t ? [] : [i + 1])));
      // The one list without a wrong name is also complete
      const answer = only(isTrue.flatMap((t, i) => (t ? [i + 1] : [])));
      expect(options[answer - 1].split(', ')).toEqual(names);
      return answer;
    }
    case '삼각형에 대한 설명': {
      const truth = options.map((o) => {
        expect(TRUE_STATEMENTS.includes(o)).not.toBe(FALSE_STATEMENTS.includes(o));
        return TRUE_STATEMENTS.includes(o);
      });
      return only(truth.flatMap((t, i) => (t === body.includes('옳은') ? [i + 1] : [])));
    }
    case '이어 붙인 정삼각형': {
      const count = body.startsWith('한 변') ? n[1] : n[0];
      // As many inner lines as joints, and an outline as long as the count says
      expect(shape.lines).toHaveLength(count - 1);
      const side = distance(shape.points[3], shape.points[0]);
      const outline = sidesOf(shape).reduce((sum, l) => sum + l, 0);
      expect(outline / side).toBeCloseTo(count + 2, 6);
      for (const { from, to } of shape.lines ?? []) expect(distance(from, to)).toBeCloseTo(side, 6);
      return body.startsWith('한 변') ? n[0] * (count + 2) : n[1] / (count + 2);
    }
    case '두 변을 아는 이등변삼각형': {
      const [short, long] = n.toSorted((a, b) => a - b);
      // Both cases make a triangle
      expect(short * 2).toBeGreaterThan(long);
      expect(short).toBeLessThan(long);
      return body.includes('더 긴') ? short + long * 2 : short * 2 + long;
    }
    case '한 각을 아는 이등변삼각형': {
      if (body.includes('서로 다를')) return 180 - n[0] * 2;
      // Without a word about the other two angles only an obtuse angle leaves one case
      if (!body.includes('서로 같을')) expect(n[0]).toBeGreaterThan(90);
      return (180 - n[0]) / 2;
    }
    case '세 변의 길이의 합이 같은 두 삼각형': {
      const [regular, other] = shapes.map((s) => numbers((s.sides ?? []).join(' ')));
      expect(sidesOf(shapes[0]).reduce((s, l) => s + l)).toBeCloseTo(
        sidesOf(shapes[1]).reduce((s, l) => s + l),
        6,
      );
      if (body.includes('정삼각형 가의 한 변')) return (other[0] + other[1] * 2) / 3;
      return body.includes('같은 두 변 중')
        ? (regular[0] * 3 - other[0]) / 2
        : regular[0] * 3 - other[0] * 2;
    }
    case '이어 붙인 두 삼각형의 각': {
      const [ㄱ, ㄴ, ㄷ, ㄹ] = shape.points;
      const at: Record<string, Point> = { ㄱ, ㄴ, ㄷ, ㄹ };
      for (const angle of [angleAt(ㄱ, ㄴ, ㄷ), angleAt(ㄴ, ㄱ, ㄷ)])
        expect(angle).toBeCloseTo(60, 6);
      const [, a, b, c, d] = body.match(/변 (.)(.)과 변 (.)(.)의 길이가 같을/) ?? [];
      expect(distance(at[a], at[b])).toBeCloseTo(distance(at[c], at[d]), 6);
      const given = only(numbers((shape.angles ?? []).join(' ')));
      const apex = only([a, b].filter((name) => name === c || name === d));
      const asked = body.match(/각 .(.).의 크기는/)?.[1];
      if (apex === 'ㄹ') return 60 + (180 - given) / 2;
      return 60 + (asked === apex ? 180 - given * 2 : given);
    }
    case '한 변을 늘인 이등변삼각형': {
      const [ㄴ, ㄱ, ㄷ, ㄹ] = shape.points;
      expect(angleAt(ㄷ, ㄴ, ㄹ)).toBeCloseTo(180, 4);
      expect(distance(ㄱ, ㄴ)).toBeCloseTo(distance(ㄱ, ㄷ), 6);
      expect(numbers((shape.angles ?? []).join(' '))).toEqual(n);
      return body.includes('각 ㄱㄷㄹ의 크기가') ? 180 - (180 - n[0]) * 2 : 180 - (180 - n[0]) / 2;
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen: Record<string, number> = {};
  const kinds: Record<string, Set<string>> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateTrianglesProblem(difficulty);
    seen[p.subtopic] = (seen[p.subtopic] ?? 0) + 1;
    kinds[p.subtopic] ??= new Set();
    kinds[p.subtopic].add(p.question + JSON.stringify(p.visual ?? ''));
    const answer = p.correctAnswer as number;
    expect(p.topicId).toBe('triangles');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity|null,null,null\]/);
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(200);
    expect(`${p.subtopic}: ${solve(p)}`).toBe(`${p.subtopic}: ${answer}`);

    checkPicture(p);
    expect(shapesOf(p).length > 0).toBe(!TEXT_ONLY.includes(p.subtopic));
    const marks = p.question
      .split('\n')
      .slice(1)
      .map((l) => l[0]);
    expect(marks.join('')).toBe(CHOICES.includes(p.subtopic) ? '①②③' : '');
    expect(numbers(p.hint)).not.toContain(answer);
    expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(answer);
    // Words of higher grades
    expect(JSON.stringify(p)).not.toMatch(/내각|외각|꼭지각|밑각|둘레|합동|대칭/);
  }
  expect(Object.keys(seen).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  for (const [subtopic, set] of Object.entries(kinds)) {
    if (set.size < 15) throw new Error(`${subtopic} has only ${set.size} different problems`);
  }
});

test('angles to judge by eye are right angles or clearly not', () => {
  const byEye = ['각의 크기로 삼각형 찾기', '삼각형에서 예각의 수', '이름이 여러 가지인 삼각형'];
  const answers = new Set<string>();
  for (let i = 0; i < 1500; i++) {
    const p = generateTrianglesProblem(i % 2 ? 'easy' : 'medium');
    if (!byEye.includes(p.subtopic)) continue;
    answers.add(`${p.subtopic} ${p.correctAnswer}`);
    for (const shape of shapesOf(p)) {
      anglesOf(shape).forEach((angle, corner) => {
        const right = Math.abs(angle - 90) < 1e-6;
        expect(shape.rightAngles?.includes(corner) ?? false).toBe(right);
        if (!right) expect(Math.abs(angle - 90)).toBeGreaterThan(9.99);
      });
    }
  }
  // 1, 2 and 3 for both choices, and two or three acute angles
  expect(answers.size).toBe(8);
});

test('a question about 이등변삼각형 has no equilateral triangle next to it', () => {
  for (let i = 0; i < 1500; i++) {
    const p = generateTrianglesProblem('easy');
    if (!p.question.includes('중에서 이등변삼각형은')) continue;
    for (const { sides } of shapesOf(p)) expect(new Set(sides).size).toBeGreaterThan(1);
  }
});

test('the lab names every triangle it can make by what its picture and its lengths show', async () => {
  const { triangleOf } = await importLabs(() => import('../../components/Lab/TrianglesLab'));
  const made = new Set<string>();
  for (let left = 30; left <= 100; left += 5) {
    for (let right = 30; right <= 130 - left; right += 5) {
      const { shape, lengths, side, angle, equalSides } = triangleOf(left, right);
      const drawn = sidesOf(shape);
      // The written lengths are the drawn ones, and two of them are the same only when the sides are equal
      lengths.forEach((n, i) => {
        expect(Math.abs(n - drawn[i])).toBeLessThanOrEqual(0.05 + 1e-9);
        const same = lengths.some((other, k) => k !== i && other === n);
        expect(equalSides.includes(i)).toBe(same);
      });
      const names = namesFor(anglesOf(shape));
      expect(['예각삼각형', '직각삼각형', '둔각삼각형'][angle]).toBe(names.at(-1) as string);
      expect(3 - names.length).toBe(side);
      expect(shape.rightAngles ?? []).toHaveLength(angle === 1 ? 1 : 0);
      made.add(`${side}${angle}`);
    }
  }
  // Every cell of the table but 정삼각형 with a right or an obtuse angle
  expect([...made].sort()).toEqual(['00', '10', '11', '12', '20', '21', '22']);
});

test('pictures and the lab render', async () => {
  for (const difficulty of DIFFICULTIES) {
    const drawn = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const { visual, subtopic } = generateTrianglesProblem(difficulty);
      if (visual?.kind !== 'figure' || drawn.has(subtopic)) continue;
      drawn.add(subtopic);
      const html = renderToStaticMarkup(createElement(FigureDiagram, visual));
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      expect(html.match(/<svg/g)).toHaveLength(visual.shapes.length);
    }
  }
  const { TrianglesLab } = await importLabs(() => import('../../components/Lab/TrianglesLab'));
  const lab = renderToStaticMarkup(createElement(TrianglesLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  expect(lab).toContain('삼각형 연구실');
});
