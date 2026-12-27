import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem } from '../../types/math';
import { josa } from '../mathHelpers';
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

// Written out by hand with the reason for each, independent of the generator's own table
const TRUE_STATEMENTS: Record<string, string> = {
  '세 각이 모두 예각인 삼각형은 예각삼각형입니다.': '예각삼각형은 세 각이 모두 예각이에요.',
  '한 각이 둔각인 삼각형은 둔각삼각형입니다.': '둔각삼각형은 한 각이 둔각이에요.',
  '둔각삼각형에도 예각이 있습니다.': '둔각삼각형은 한 각이 둔각이고 나머지 두 각은 예각이에요.',
  '직각삼각형에도 예각이 있습니다.': '직각삼각형은 한 각이 직각이고 나머지 두 각은 예각이에요.',
  '정삼각형은 이등변삼각형이라고 할 수 있습니다.':
    '정삼각형은 세 변의 길이가 모두 같으니까 두 변의 길이도 같아요.',
  '정삼각형은 예각삼각형이라고 할 수 있습니다.': '정삼각형은 세 각이 모두 60°로 예각이에요.',
  '정삼각형은 크기가 달라도 한 각의 크기가 모두 같습니다.':
    '정삼각형의 한 각의 크기는 언제나 60°예요.',
  '이등변삼각형은 두 각의 크기가 같습니다.':
    '이등변삼각형은 길이가 같은 두 변과 함께하는 두 각의 크기가 같아요.',
  '이등변삼각형 중에는 둔각삼각형도 있습니다.':
    '세 각이 30°, 30°, 120°인 삼각형은 이등변삼각형이면서 둔각삼각형이에요.',
  '이등변삼각형 중에는 직각삼각형도 있습니다.':
    '세 각이 45°, 45°, 90°인 삼각형은 이등변삼각형이면서 직각삼각형이에요.',
};
const FALSE_STATEMENTS: Record<string, string> = {
  '예각이 있는 삼각형은 모두 예각삼각형입니다.':
    '직각삼각형과 둔각삼각형에도 예각이 있어요. 세 각이 모두 예각이어야 예각삼각형이에요.',
  '두 각이 예각인 삼각형은 모두 예각삼각형입니다.':
    '나머지 한 각이 직각이나 둔각일 수도 있어요. 세 각이 모두 예각이어야 예각삼각형이에요.',
  '둔각삼각형은 세 각이 모두 둔각입니다.':
    '둔각삼각형은 한 각만 둔각이고 나머지 두 각은 예각이에요.',
  '직각이 두 개 있는 삼각형도 있습니다.':
    '직각이 두 개이면 두 각의 합이 벌써 180°라서 삼각형이 될 수 없어요.',
  '이등변삼각형은 모두 정삼각형입니다.':
    '두 변의 길이만 같고 나머지 한 변의 길이가 다른 이등변삼각형도 있어요.',
  '이등변삼각형은 모두 예각삼각형입니다.':
    '세 각이 45°, 45°, 90°이거나 30°, 30°, 120°인 이등변삼각형도 있어요.',
  '이등변삼각형은 세 각의 크기가 모두 다릅니다.': '이등변삼각형은 두 각의 크기가 같아요.',
  '정삼각형 중에는 직각삼각형도 있습니다.': '정삼각형은 세 각이 모두 60°라서 직각이 없어요.',
  '정삼각형은 클수록 한 각의 크기도 커집니다.': '정삼각형의 한 각의 크기는 언제나 60°예요.',
};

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

// The two of three sizes that are the same, by number
const pairOf = (sizes: number[]) =>
  [0, 1, 2].filter((i) => sizes.some((n, k) => k !== i && Math.abs(n - sizes[i]) < 1e-6));
const SIDES = ['변 ㄱㄴ', '변 ㄴㄷ', '변 ㄱㄷ'];
const ANGLES = ['각 ㄴㄱㄷ', '각 ㄱㄴㄷ', '각 ㄱㄷㄴ'];
const bothOf = (names: string[], [a, b]: number[]) => `${names[a]}과 ${names[b]}`;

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

const reasonFor = (statement: string) =>
  statement in TRUE_STATEMENTS
    ? `${TRUE_STATEMENTS[statement]} 그래서 옳은 설명이에요.`
    : `${FALSE_STATEMENTS[statement]} 그래서 잘못된 설명이에요.`;

// What the question calls the triangles where the answer depends on it
const CALLED: Record<string, RegExp> = {
  '정삼각형의 세 변의 길이의 합': /cm인 정삼각형의 /,
  '이어 붙인 정삼각형': /^(한 변의 길이가 \d+cm인|크기가 같은) 정삼각형 \d개를 /,
  '두 변을 아는 이등변삼각형': /^두 변의 길이가 \d+cm, \d+cm인 이등변삼각형이 /,
  '한 각을 아는 이등변삼각형': /^한 각의 크기가 \d+°인 이등변삼각형이 /,
  '세 변의 길이의 합이 같은 두 삼각형':
    /^정삼각형 가와 이등변삼각형 나는 세 변의 길이의 합이 서로 같/,
  '이어 붙인 두 삼각형의 각': /^정삼각형 ㄱㄴㄷ과 이등변삼각형 ㄱㄷㄹ을 /,
  '한 변을 늘인 이등변삼각형':
    /^변 ㄱㄴ과 변 ㄱㄷ의 길이가 같은 이등변삼각형 ㄱㄴㄷ에서 변 ㄴㄷ을 점 ㄹ까지 /,
};
// The question names the sides and corners that the picture marks
function checkNames({ question, subtopic, visual }: Problem) {
  expect(question).toMatch(CALLED[subtopic] ?? /삼각형/);
  if (visual?.kind !== 'figure' || !visual.shapes[0].names) return;
  const [shape] = visual.shapes;
  const { names = '', sides = [], angles = [], equalSides } = shape;
  if (names === 'ㄱㄴㄷ')
    expect(question).toStartWith(
      equalSides
        ? `${bothOf(SIDES, equalSides[0])}의 길이가 같은 이등변삼각형 ㄱㄴㄷ`
        : `${bothOf(ANGLES, pairOf(anglesOf(shape)))}의 크기가 같은 삼각형 ㄱㄴㄷ`,
    );
  if (sides.includes('?'))
    expect(question).toContain(`${SIDES[sides.indexOf('?')]}의 길이는 몇 cm`);
  if (angles.includes('?'))
    expect(question.match(/각 .(.).의 크기는 몇 도/)?.[1]).toBe(names[angles.indexOf('?')]);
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
        expect(o in TRUE_STATEMENTS).not.toBe(o in FALSE_STATEMENTS);
        return o in TRUE_STATEMENTS;
      });
      expect(p.explanations.slice(0, 3).map((e) => e.content)).toEqual(options.map(reasonFor));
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
      expect(new Set(n).size).toBe(1);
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

// Sentences that are right in every problem, written out by hand
const TRIANGLE_SUM = '삼각형의 세 각의 크기의 합은 180°예요.';
const FACTS = [
  '삼각형마다 세 변의 길이를 비교해 보세요.',
  '두 변의 길이가 같으면 이등변삼각형, 세 변의 길이가 모두 같으면 정삼각형이에요.',
  '삼각형마다 가장 큰 각을 찾아 직각과 비교해 보세요.',
  '예각삼각형은 세 각이 모두 예각인 삼각형이에요.',
  '직각삼각형은 한 각이 직각인 삼각형이에요.',
  '둔각삼각형은 한 각이 둔각인 삼각형이에요.',
  '이등변삼각형은 두 변의 길이가 같아요.',
  '이등변삼각형은 두 변의 길이가 같은 삼각형이에요.',
  '이등변삼각형은 두 각의 크기가 같아요.',
  '이등변삼각형은 길이가 같은 두 변과 함께하는 두 각의 크기가 같아요.',
  '길이가 같은 두 변이 만나는 꼭짓점이 아닌, 나머지 두 꼭짓점의 각을 살펴보세요.',
  '이등변삼각형에서 길이가 같은 두 변이 어느 것인지 찾아보세요.',
  '이등변삼각형에서 크기가 같은 두 각도 찾아보세요.',
  '두 각의 크기가 같은 삼각형은 이등변삼각형이에요.',
  '크기가 같은 두 각이 양 끝에 있는 변을 찾고, 나머지 두 변의 길이를 비교해 보세요.',
  '정삼각형은 세 변의 길이가 모두 같아요.',
  '정삼각형은 세 변의 길이가 모두 같은 삼각형이에요.',
  '정삼각형은 세 각의 크기가 모두 60°예요.',
  '예각은 0°보다 크고 직각보다 작은 각이에요.',
  '세 각을 하나씩 직각과 비교해 보세요.',
  TRIANGLE_SUM,
  '한 직선이 이루는 각은 180°예요.',
  '두 각만 보고는 알 수 없어요.',
  '삼각형의 세 각의 크기의 합이 180°인 것을 이용해 나머지 한 각을 구해 보세요.',
  '변의 길이에 따른 이름과 각의 크기에 따른 이름을 따로 찾아보세요.',
  '먼저 나머지 한 각을 구해 보세요.',
  '그다음 크기가 같은 각이 있는지, 가장 큰 각이 직각보다 큰지 살펴보세요.',
  '“모두”라고 한 설명은 맞지 않는 삼각형이 하나라도 있으면 잘못된 설명이에요.',
  '“~도 있습니다”라고 한 설명은 그런 삼각형이 하나라도 있으면 옳은 설명이에요.',
  '바깥쪽 선에 정삼각형의 변이 몇 개 있는지 세어 보세요.',
  '안쪽에 있는 변은 세지 않아요.',
  '나머지 한 변의 길이가 될 수 있는 것을 모두 생각해 보세요.',
  '한 삼각형의 세 변의 길이의 합을 먼저 구해 보세요.',
  '다른 삼각형의 세 변의 길이의 합도 그와 같아요.',
];
const HALVE_ANGLES = '두 각의 크기가 같으니까 2로 나눠요.';
// "이에요" after a number read with a final consonant, "예요" after the others
const ending = (n: number) => ('013678'.includes(String(n).slice(-1)) ? '이에요' : '예요');
const HALVE_SIDES = '두 변의 길이가 같으니까 2로 나눠요.';
const REASONS: Record<string, string> = {
  예각삼각형: '세 각이 모두 예각',
  직각삼각형: '한 각이 직각',
  둔각삼각형: '한 각이 둔각',
};
// What a triangle of each kind shows when its angles are not written on it
const SEEN: Record<string, string[]> = {
  예각삼각형: ['가장 큰 각도 직각보다 작아요.', '세 각이 모두 예각이라서 예각삼각형이에요.'],
  직각삼각형: ['직각 표시가 있어요.', '한 각이 직각이라서 직각삼각형이에요.'],
  둔각삼각형: ['가장 큰 각이 직각보다 커요.', '한 각이 둔각이라서 둔각삼각형이에요.'],
};
const degreesOf = (angles: number[]) => angles.map((a) => `${a}°`).join(', ');
// What the largest of three written angles says about all of them
const largestOf = (angles: number[]) => {
  const largest = Math.max(...angles);
  if (largest === 90) return '가장 큰 각이 90°라서 한 각이 직각이에요.';
  return largest < 90
    ? `가장 큰 각 ${largest}°도 직각보다 작아서 세 각이 모두 예각이에요.`
    : `가장 큰 각 ${largest}°가 직각보다 커서 한 각이 둔각이에요.`;
};
// The two equal angles are away from the corner that both equal sides share
const equalAngles = (apex: string, corners: string) => [
  `길이가 같은 두 변은 점 ${apex}에서 만나요.`,
  `나머지 두 각인 ${corners}의 크기가 같아요.`,
];
// The corner of ㄱㄴㄷ shared by the two sides that are marked as equal in the picture
const sharedCorner = ({ equalSides = [] }: FigureShape) =>
  ({ '0,1': 1, '1,2': 2, '0,2': 0 })[equalSides[0].toSorted().join()] as number;
const thirdAngle = (a: number, b: number) => [
  `두 각의 크기를 더하면 ${a}° + ${b}° = ${a + b}°예요.`,
  `나머지 한 각은 180° - ${a + b}° = ${180 - a - b}°예요.`,
];
// The last step of a question about every name: the full list, or why one name does not fit
const nameAnswer = (p: Problem, names: string[], odd: number) => {
  const answer = p.correctAnswer;
  const option = p.question.split('\n')[Number(answer)].slice(2);
  if (!p.question.includes('될 수 없는'))
    return [
      `이름이 될 수 있는 것은 ${names.join(', ')}이에요.`,
      `이것을 모두 쓴 것은 ${answer}번이에요.`,
    ];
  return [
    option === '정삼각형'
      ? `정삼각형은 세 각이 모두 60°인데, 이 삼각형에는 ${odd}°인 각이 있어요.`
      : `각의 크기에 따른 이름은 ${names.at(-1)} 하나뿐이에요.`,
    `그래서 ${josa(option, '은')} 이름이 될 수 없고, 답은 ${answer}번이에요.`,
  ];
};

// Every other sentence of a hint or an explanation, put together again from the question and the picture
const TOLD: Record<string, (p: Problem, shape: FigureShape, answer: number) => string[]> = {
  '변의 길이로 삼각형 찾기': (p, _, answer) => [
    ...shapesOf(p).map(({ sides, title }) => {
      const note = [
        '세 변의 길이가 모두 같아요',
        '두 변의 길이가 같아요',
        '세 변의 길이가 모두 달라요',
      ];
      return `${title} ${sides?.join(', ')}: ${note[new Set(sides).size - 1]}.`;
    }),
    `그래서 ${p.question.match(/중에서 (.+) 몇 번/)?.[1]} ${answer}번이에요.`,
  ],
  '각의 크기로 삼각형 찾기': (p, _, answer) => [
    ...shapesOf(p).flatMap((shape) => {
      const [first, second] = SEEN[namesFor(anglesOf(shape)).at(-1) as string];
      return [`${shape.title} ${first}`, second];
    }),
    `그래서 ${p.question.match(/중에서 (.+) 몇 번/)?.[1]} ${answer}번이에요.`,
  ],
  '이등변삼각형의 변의 길이': (_, shape, answer) => {
    const legs = pairOf(sidesOf(shape));
    const asked = legs.find((i) => shape.sides?.[i] === '?') as number;
    const given = legs.find((i) => i !== asked) as number;
    const last = `${SIDES[given]}이 ${answer}cm니까 ${SIDES[asked]}도 ${answer}cm예요.`;
    if (shape.equalSides) return [`${bothOf(SIDES, legs)}의 길이가 같아요.`, last];
    // The side between the two corners whose equal angles are written
    const ends = [0, 1, 2].filter((i) => shape.angles?.[i]);
    const between = { '0,1': 0, '1,2': 1, '0,2': 2 }[ends.join()] as number;
    expect(legs).not.toContain(between);
    return [
      `두 각의 크기가 ${numbers(shape.angles?.join() ?? '')[0]}°로 같아요.`,
      `크기가 같은 두 각은 ${SIDES[between]}의 양 끝에 있어요.`,
      `나머지 두 변인 ${bothOf(SIDES, legs)}의 길이가 같아요.`,
      last,
    ];
  },
  '이등변삼각형의 크기가 같은 각': (_, shape, answer) => {
    const equal = pairOf(anglesOf(shape));
    const asked = equal.find((i) => shape.angles?.[i] === '?') as number;
    const given = equal.find((i) => i !== asked) as number;
    expect(equal).not.toContain(sharedCorner(shape));
    return [
      ...equalAngles('ㄱㄴㄷ'[sharedCorner(shape)], bothOf(ANGLES, equal)),
      `${ANGLES[given]}이 ${answer}°니까 ${ANGLES[asked]}도 ${answer}°예요.`,
    ];
  },
  '정삼각형의 세 변의 길이의 합': (p, _, answer) => {
    const [n] = numbers(p.question);
    return answer > n
      ? [
          `길이가 ${n}cm인 변이 3개 있어요.`,
          `${n} × 3 = ${answer}${ending(answer)}.`,
          `그래서 세 변의 길이의 합은 ${answer}cm예요.`,
        ]
      : [
          '세 변의 길이의 합을 3으로 똑같이 나누면 한 변의 길이예요.',
          `${n} ÷ 3 = ${answer}${ending(answer)}.`,
          `그래서 한 변의 길이는 ${answer}cm예요.`,
        ];
  },
  '삼각형에서 예각의 수': (_, shape, answer) => {
    const kind = namesFor(anglesOf(shape)).at(-1) as string;
    const sizes = (shape.angles ?? []).map((a) => numbers(a ?? '')[0]);
    return [
      `${degreesOf(sizes.filter((a) => a < 90))}는 90°보다 작아서 예각이에요.`,
      ...sizes
        .filter((a) => a >= 90)
        .map((a) =>
          a === 90 ? '90°는 직각이라서 예각이 아니에요.' : `${a}°는 90°보다 커서 예각이 아니에요.`,
        ),
      `그래서 예각은 모두 ${answer}개예요.`,
      answer === 3
        ? '세 각이 모두 예각이라서 이 삼각형은 예각삼각형이에요.'
        : `예각이 2개 있어도 ${REASONS[kind]}이라서 이 삼각형은 ${kind}이에요.`,
    ];
  },
  '이등변삼각형의 세 변의 길이의 합': (p, shape) => {
    const lengths = sidesOf(shape).map(Math.round);
    const legs = pairOf(lengths);
    const shown = legs.find((i) => shape.sides?.[i]) as number;
    const equal = legs.find((i) => i !== shown) as number;
    const third = 3 - shown - equal;
    const [leg, other] = [lengths[shown], lengths[third]];
    const sum = leg * 2 + other;
    const same = `${bothOf(SIDES, legs)}의 길이가 같아요.`;
    const known = `${SIDES[shown]}이 ${leg}cm니까 ${SIDES[equal]}도 ${leg}cm예요.`;
    if (p.question.includes('합은 몇'))
      return [
        '길이가 같은 두 변을 찾아 세 변의 길이를 모두 알아낸 다음 더해 보세요.',
        same,
        known,
        `세 변의 길이를 모두 더하면 ${leg} + ${leg} + ${other} = ${sum}${ending(sum)}.`,
        `그래서 세 변의 길이의 합은 ${sum}cm예요.`,
      ];
    if (shape.sides?.[third] === '?')
      return [
        '길이가 같은 두 변의 길이를 먼저 알아내 보세요.',
        '세 변 중에서 두 변을 알면 나머지 한 변도 구할 수 있어요.',
        same,
        known,
        `길이가 같은 두 변의 길이를 더하면 ${leg} + ${leg} = ${leg * 2}${ending(leg * 2)}.`,
        '세 변의 길이의 합에서 두 변의 길이의 합을 빼요.',
        `${sum} - ${leg * 2} = ${other}${ending(other)}.`,
        `그래서 ${SIDES[third]}의 길이는 ${other}cm예요.`,
      ];
    return [
      '세 변의 길이의 합에서 아는 한 변의 길이를 빼면 무엇이 남는지 생각해 보세요.',
      same,
      `세 변의 길이의 합에서 ${SIDES[third]}의 길이를 빼요.`,
      `${sum} - ${other} = ${leg * 2}${ending(leg * 2)}.`,
      `그래서 길이가 같은 두 변의 길이의 합은 ${leg * 2}cm예요.`,
      HALVE_SIDES,
      `${leg * 2} ÷ 2 = ${leg}${ending(leg)}.`,
      `그래서 ${SIDES[shown]}의 길이는 ${leg}cm예요.`,
    ];
  },
  '이등변삼각형의 나머지 각': (_, shape) => {
    const angles = anglesOf(shape).map(Math.round);
    const equal = pairOf(angles);
    const apex = sharedCorner(shape);
    expect(equal).not.toContain(apex);
    const [same, top] = [angles[equal[0]], angles[apex]];
    const meet = equalAngles('ㄱㄴㄷ'[apex], bothOf(ANGLES, equal));
    const asked = shape.angles?.indexOf('?') as number;
    if (asked !== apex)
      return [
        ...meet,
        `크기가 같은 두 각의 합은 180° - ${top}° = ${same * 2}°예요.`,
        HALVE_ANGLES,
        `${ANGLES[asked]}의 크기는 ${same * 2}° ÷ 2 = ${same}°예요.`,
      ];
    const given = equal.find((i) => shape.angles?.[i]) as number;
    const other = equal.find((i) => i !== given) as number;
    return [
      ...meet,
      `${ANGLES[given]}이 ${same}°니까 ${ANGLES[other]}도 ${same}°예요.`,
      `크기가 같은 두 각을 더하면 ${same}° + ${same}° = ${same * 2}°예요.`,
      `${ANGLES[apex]}의 크기는 180° - ${same * 2}° = ${top}°예요.`,
    ];
  },
  '나머지 한 각으로 삼각형 이름 알기': (p, _, answer) => {
    const [a, b] = numbers(p.question);
    const all = [a, b, 180 - a - b];
    return [
      ...thirdAngle(a, b),
      `세 각은 ${degreesOf(all)}예요.`,
      largestOf(all),
      `그래서 ${namesFor(all).at(-1)}이고, 답은 ${answer}번이에요.`,
    ];
  },
  '이름이 여러 가지인 삼각형': (p, shape) => {
    const angles = anglesOf(shape).map(Math.round);
    const names = namesFor(angles);
    // The angle that the other two differ from, written on the picture or marked as a right angle
    const odd = angles.find((a) => angles.filter((b) => b === a).length !== 2) as number;
    const marked = Boolean(shape.rightAngles?.length);
    if (names.length === 2) expect(marked || shape.angles?.includes(`${odd}°`)).toBe(true);
    return [
      ...(names.length === 3
        ? [
            '세 변의 길이가 모두 같아서 정삼각형이에요.',
            '정삼각형은 두 변의 길이도 같으니까 이등변삼각형이라고도 할 수 있어요.',
            '정삼각형은 세 각이 모두 60°예요.',
            '세 각이 모두 예각이라서 예각삼각형이에요.',
          ]
        : [
            '두 변의 길이가 같아서 이등변삼각형이에요.',
            marked ? '직각 표시가 있어서 한 각이 직각이에요.' : largestOf(angles),
            `그래서 ${names.at(-1)}이에요.`,
          ]),
      ...nameAnswer(p, names, odd),
    ];
  },
  '두 각으로 이름 모두 찾기': (p) => {
    const [a, b] = numbers(p.question);
    const all = [a, b, 180 - a - b];
    const names = namesFor(all);
    const twice = all.find((n, i) => all.indexOf(n) !== i);
    return [
      ...thirdAngle(a, b),
      ...[
        [
          `세 각 ${degreesOf(all)}의 크기가 모두 달라요.`,
          '그래서 이등변삼각형도 정삼각형도 아니에요.',
        ],
        [`세 각 ${degreesOf(all)} 중에서 ${twice}°인 각이 두 개예요.`],
        [
          `세 각 ${degreesOf(all)}의 크기가 모두 같아요.`,
          '세 각의 크기가 모두 같은 삼각형은 정삼각형이에요.',
          '정삼각형은 이등변삼각형이라고도 할 수 있어요.',
        ],
      ][names.length - 1],
      largestOf(all),
      `그래서 ${names.at(-1)}이에요.`,
      ...nameAnswer(p, names, 0),
    ];
  },
  '삼각형에 대한 설명': (p, _, answer) => [
    ...p.question
      .split('\n')
      .slice(1)
      .map((line) => reasonFor(line.slice(2))),
    `${p.question.includes('옳은') ? '옳은' : '잘못된'} 설명은 ${answer}번이에요.`,
  ],
  '이어 붙인 정삼각형': (p, shape, answer) => {
    const [bottom, , top, unit] = sidesOf(shape);
    const [below, above] = [bottom, top].map((length) => Math.round(length / unit));
    const around = below + above + 2;
    // The side along the bottom of the picture is level and lies under the one along the top
    const [[, y0], [, y1], [, y2], [, y3]] = shape.points;
    expect([y1, y3]).toEqual([y0, y2]);
    expect(y2).toBeGreaterThan(y0);
    const [side, sum] = p.question.startsWith('한 변')
      ? numbers(p.question)
      : [0, numbers(p.question)[1]];
    return [
      `정삼각형의 변이 아래쪽에 ${below}개, 위쪽에 ${above}개, 양쪽 끝에 하나씩 2개 있어요.`,
      `모두 더하면 ${below} + ${above} + 2 = ${around}${ending(around)}.`,
      `그래서 바깥쪽 선에는 정삼각형의 변이 모두 ${around}개 있어요.`,
      ...(side
        ? [
            `길이가 ${side}cm인 변이 ${around}개 있어요.`,
            `${side} × ${around} = ${answer}${ending(answer)}.`,
            `그래서 바깥쪽 선의 길이의 합은 ${answer}cm예요.`,
          ]
        : [
            `바깥쪽 선의 길이의 합을 변의 수 ${josa(around, '으로')} 나눠요.`,
            `${sum} ÷ ${around} = ${answer}${ending(answer)}.`,
            `그래서 정삼각형의 한 변의 길이는 ${answer}cm예요.`,
          ]),
    ];
  },
  '두 변을 아는 이등변삼각형': (p, _, answer) => {
    const [a, b] = numbers(p.question);
    const [short, long] = [Math.min(a, b), Math.max(a, b)];
    return [
      `그래서 나머지 한 변은 ${a}cm일 수도 있고 ${b}cm일 수도 있어요.`,
      `나머지 한 변이 ${short}cm이면 ${short} + ${short} + ${long} = ${short * 2 + long}cm예요.`,
      `나머지 한 변이 ${long}cm이면 ${short} + ${long} + ${long} = ${short + long * 2}cm예요.`,
      `둘 중에서 더 ${p.question.includes('더 긴') ? '긴' : '짧은'} 것은 ${answer}cm예요.`,
    ];
  },
  '한 각을 아는 이등변삼각형': (p, _, answer) => {
    const [given] = numbers(p.question);
    const hint = `${given}°인 각이 두 개인지 하나인지 먼저 생각해 보세요.`;
    if (p.question.includes('서로 다를'))
      return [
        hint,
        `나머지 두 각의 크기가 서로 다르니까 그중 한 각이 ${given}°예요.`,
        `${given}°인 두 각을 더하면 ${given}° + ${given}° = ${given * 2}°예요.`,
        `${given}°가 아닌 각의 크기는 180° - ${given * 2}° = ${answer}°예요.`,
      ];
    return [
      hint,
      ...(p.question.includes('서로 같을')
        ? ['문제에서 나머지 두 각의 크기가 서로 같다고 했어요.']
        : [
            `${given}°인 각이 두 개이면 두 각의 합이 180°보다 커져서 삼각형이 될 수 없어요.`,
            '그래서 나머지 두 각의 크기가 서로 같아요.',
          ]),
      `나머지 두 각의 합은 180° - ${given}° = ${180 - given}°예요.`,
      HALVE_ANGLES,
      `한 각의 크기는 ${180 - given}° ÷ 2 = ${answer}°예요.`,
    ];
  },
  '세 변의 길이의 합이 같은 두 삼각형': (p) => {
    const [[side], [leg, other]] = shapesOf(p).map((s) => sidesOf(s).map(Math.round));
    const sum = side * 3;
    const total = `그래서 세 변의 길이의 합은 ${sum}cm예요.`;
    const whole = [`${side} × 3 = ${sum}${ending(sum)}.`, total];
    const also = `이등변삼각형 나의 세 변의 길이의 합도 ${sum}cm예요.`;
    if (p.question.includes('정삼각형 가의 한 변'))
      return [
        `길이가 같은 두 변은 ${leg}cm씩이고, 나머지 한 변은 ${other}cm예요.`,
        `${leg} + ${leg} + ${other} = ${sum}${ending(sum)}.`,
        total,
        `정삼각형 가의 세 변의 길이의 합도 ${sum}cm예요.`,
        '세 변의 길이가 모두 같으니까 3으로 나눠요.',
        `${sum} ÷ 3 = ${side}${ending(side)}.`,
        `그래서 정삼각형 가의 한 변의 길이는 ${side}cm예요.`,
      ];
    if (p.question.includes('같은 두 변 중'))
      return [
        ...whole,
        also,
        `여기서 길이가 다른 한 변의 길이를 빼면 ${sum} - ${other} = ${leg * 2}${ending(leg * 2)}.`,
        `그래서 길이가 같은 두 변의 길이의 합은 ${leg * 2}cm예요.`,
        HALVE_SIDES,
        `${leg * 2} ÷ 2 = ${leg}${ending(leg)}.`,
        `그래서 한 변의 길이는 ${leg}cm예요.`,
      ];
    return [
      ...whole,
      `이등변삼각형 나에서 길이가 같은 두 변은 ${leg}cm씩이에요.`,
      `두 변의 길이를 더하면 ${leg} + ${leg} = ${leg * 2}${ending(leg * 2)}.`,
      also,
      `여기서 두 변의 길이의 합을 빼면 ${sum} - ${leg * 2} = ${other}${ending(other)}.`,
      `그래서 길이가 다른 한 변의 길이는 ${other}cm예요.`,
    ];
  },
  '이어 붙인 두 삼각형의 각': (p, { points, angles }, answer) => {
    const [ㄱ, , ㄷ, ㄹ] = points;
    const names = ['각 ㄷㄱㄹ', '각 ㄱㄷㄹ', '각 ㄱㄹㄷ'];
    const sizes = [angleAt(ㄱ, ㄷ, ㄹ), angleAt(ㄷ, ㄱ, ㄹ), angleAt(ㄹ, ㄱ, ㄷ)].map(Math.round);
    const asked = p.question.match(/각 ㄴ[ㄱㄷ]ㄹ/)?.[0] as string;
    const inner = asked.includes('ㄱ') ? 0 : 1;
    const regular = ['각 ㄴㄱㄷ', '각 ㄴㄷㄱ'][inner];
    const [part, given] = [sizes[inner], numbers(angles?.join() ?? '')[0]];
    const equal = pairOf(sizes);
    // Where the equal sides meet: ㄱ, ㄷ or ㄹ, by number
    const apex = 3 - equal[0] - equal[1];
    return [
      `${asked}은 정삼각형의 한 각과 이등변삼각형의 한 각으로 나누어져 있어요.`,
      '두 각의 크기를 따로 알아보세요.',
      `그래서 ${regular}은 60°예요.`,
      ...equalAngles('ㄱㄷㄹ'[apex], bothOf(names, equal)),
      ...(apex === 2
        ? [
            `크기가 같은 두 각의 합은 180° - ${given}° = ${180 - given}°예요.`,
            `두 각의 크기가 같으니까 ${names[inner]}은 ${180 - given}° ÷ 2 = ${part}°예요.`,
          ]
        : [
            `각 ㄱㄹㄷ이 ${given}°니까 ${names[1 - apex]}도 ${given}°예요.`,
            ...(inner === apex
              ? [
                  `크기가 같은 두 각의 합은 ${given}° + ${given}° = ${given * 2}°예요.`,
                  `나머지 한 각인 ${names[inner]}은 180° - ${given * 2}° = ${part}°예요.`,
                ]
              : []),
          ]),
      `${asked}은 ${regular}과 ${names[inner]}을 이어 붙인 각이에요.`,
      `${asked}의 크기는 60° + ${part}° = ${answer}°예요.`,
    ];
  },
  '한 변을 늘인 이등변삼각형': (p, { points: [ㄴ, ㄱ, ㄷ, ㄹ] }) => {
    const [top, same, outer] = [angleAt(ㄱ, ㄴ, ㄷ), angleAt(ㄷ, ㄱ, ㄴ), angleAt(ㄷ, ㄱ, ㄹ)].map(
      Math.round,
    );
    const meet = equalAngles('ㄱ', '각 ㄱㄴㄷ과 각 ㄱㄷㄴ');
    const straight = '각 ㄱㄷㄴ과 각 ㄱㄷㄹ을 합하면 직선이 되어 180°예요.';
    if (p.question.includes('각 ㄱㄷㄹ의 크기가'))
      return [
        straight,
        `각 ㄱㄷㄴ은 180° - ${outer}° = ${same}°예요.`,
        ...meet,
        `그래서 각 ㄱㄴㄷ도 ${same}°예요.`,
        `크기가 같은 두 각의 합은 ${same}° + ${same}° = ${same * 2}°예요.`,
        `각 ㄴㄱㄷ의 크기는 180° - ${same * 2}° = ${top}°예요.`,
      ];
    return [
      ...meet,
      `두 각의 합은 180° - ${top}° = ${same * 2}°예요.`,
      HALVE_ANGLES,
      `각 ㄱㄷㄴ은 ${same * 2}° ÷ 2 = ${same}°예요.`,
      straight,
      `각 ㄱㄷㄹ의 크기는 180° - ${same}° = ${outer}°예요.`,
    ];
  },
};
// A sentence at a time, except for the reasons that go with one statement
function checkText(p: Problem) {
  const right = [...FACTS, ...TOLD[p.subtopic](p, shapesOf(p)[0], Number(p.correctAnswer))];
  for (const text of [p.hint, ...p.explanations.map((e) => e.content)]) {
    for (const sentence of right.includes(text) ? [] : text.split(/(?<=\.)[ \n]/))
      if (!right.includes(sentence))
        throw new Error(`"${sentence}" in "${p.question}"\n${right.join('\n')}`);
  }
  // A calculation and what it means are two sentences, never tied together with "~이므로"
  for (const text of [p.hint, ...p.explanations.map((e) => e.content)])
    expect(text).not.toMatch(/이므로|므로 /);
  // Every line of an explanation is a sentence, never a bare equation
  for (const { content } of p.explanations)
    for (const line of content.split('\n')) expect(line).toMatch(/[가-힣]요\.$/);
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
    checkNames(p);
    checkText(p);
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
  // The concept card comes before the experiment
  expect(lab.indexOf('핵심 개념')).toBeGreaterThan(-1);
  expect(lab.indexOf('핵심 개념')).toBeLessThan(lab.indexOf('1. 꼭짓점을 움직여 봐요'));
});
