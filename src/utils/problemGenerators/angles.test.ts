import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem } from '../../types/math';
import { josa } from '../mathHelpers';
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

// Sentences that are right in every problem, written out by hand
const FACTS = [
  '각의 크기는 변의 길이와 상관없이 두 변이 벌어진 정도예요.',
  '많이 벌어질수록 큰 각이에요.',
  '변의 길이는 보지 말고 두 변이 벌어진 정도를 비교해 보세요.',
  '0°보다 크고 직각보다 작은 각을 예각, 직각보다 크고 180°보다 작은 각을 둔각이라고 해요.',
  '직각은 90°예요.',
  '직각은 90°이고, 직각의 반은 45°예요.',
  '직각은 예각도 둔각도 아니에요.',
  '직각과 비교해 보세요.',
  '직각인 90°와 하나씩 비교해 보세요.',
  '먼저 직각을 찾고, 다른 두 각이 직각보다 작은지 큰지 살펴보세요.',
  '각도기에는 눈금이 두 줄 있어요.',
  '변 ㄴㄷ 쪽에서 0부터 시작하는 눈금을 따라가 보세요.',
  '안쪽 눈금과 바깥쪽 눈금 중에서 변 ㄴㄷ 쪽에서 0부터 시작하는 눈금을 읽어야 해요.',
  '각 ㄱㅇㄷ과 각 ㄴㅇㄷ의 크기를 각도기로 읽은 다음 두 각도의 차를 구해 보세요.',
  '잰 각도와의 차가 작을수록 가깝게 어림한 것이에요.',
  '어림한 각도와 각도기로 잰 각도의 차를 각각 구해 비교해 보세요.',
  '먼저 각도기의 눈금을 바르게 읽고, 어림한 각도와의 차를 비교해 보세요.',
  '각 ㄱㅇㄷ은 각 ㄱㅇㄴ과 각 ㄴㅇㄷ을 이어 붙인 각이에요.',
  '작은 각 한 개짜리, 두 개짜리, 세 개짜리, …로 나누어 크기를 구하고 직각과 비교해 보세요.',
];
const TRIANGLE_SUM = '삼각형의 세 각의 크기의 합은 180°예요.';
const QUADRILATERAL_SUM = '사각형의 네 각의 크기의 합은 360°예요.';

const sizeOf = (shape: FigureShape, name: string) => Math.round(named(shape, name));
const kindOf = (p: Problem) => (p.question.includes('예각은') ? ['예각', '작은'] : ['둔각', '큰']);
// Which scale starts at 0 where the side on the base line of the 각도기 is
function scales({ points, names = '', protractor = 0 }: FigureShape) {
  const right = points[protractor + 1][0] > 0;
  const [read, other] = right ? ['안쪽', '바깥쪽'] : ['바깥쪽', '안쪽'];
  const side = `변 ${names.slice(protractor, protractor + 2)}`;
  const zero = `${side} 쪽에서 0부터 시작하는 ${read} 눈금을 읽`;
  const place = `${side}이 각도기의 ${right ? '오른쪽' : '왼쪽'} 밑금에 맞추어져 있어요.`;
  return { read, other, zero, told: [place, `${zero}어야 해요.`] };
}
// The two 삼각자 angles in the shared corner, the bigger one first when one 삼각자 lies on the other
function squaresAt({ points, lines }: FigureShape) {
  const seam = lines?.[0].to;
  const ends = seam
    ? [points[1], seam, seam, points.at(-1) as Point]
    : [...points.slice(1, 3), ...points.slice(4, 6)];
  const sizes = [0, 2].map((i) => Math.round(between([0, 0], ends[i], ends[i + 1])));
  return seam ? sizes : sizes.sort((a, b) => b - a);
}
// The given angles added up, and what they leave of the whole for the one that is asked for
function leftOver(p: Problem, whole: number) {
  const known = degrees(shapesOf(p)[0].angles?.join() ?? '');
  const sum = `${known.join(' + ')} = ${total(known)}`;
  const what = p.question.match(/(?:에서 |\. )([^.]+) 몇 도/)?.[1];
  return [
    sum,
    `${sum}이므로 ${known.length === 3 ? '세' : '두'} 각의 크기의 합은 ${total(known)}°예요.`,
    `${whole} - ${total(known)} = ${p.correctAnswer}이므로 ${what} ${p.correctAnswer}°예요.`,
  ];
}

// Every other sentence of a hint or an explanation, put together again from the question and the picture
const TOLD: Record<string, (p: Problem, shape: FigureShape, answer: number) => string[]> = {
  '각의 크기 비교': (p, _, answer) => [
    `두 변이 가장 ${p.question.includes('가장 큰') ? '많이' : '적게'} 벌어진 각을 찾으면 ${answer}번이에요.`,
  ],
  '예각과 둔각 찾기': (p, _, answer) => {
    const [kind, than] = kindOf(p);
    return [
      `직각은 ${shapesOf(p).findIndex((s) => s.rightAngles) + 1}번이에요.`,
      `직각보다 ${than} 각은 ${answer}번이므로 ${kind}은 ${answer}번이에요.`,
    ];
  },
  '각도 어림하기': (_, shape, answer) => {
    const size = Math.round(drawnAt(shape, 1));
    const [, looks] = [
      [45, '직각의 반인 45°보다 작아'],
      [90, '직각의 반인 45°보다 크고 직각보다 작아'],
      [135, '직각보다 크고, 직각에 직각의 반을 더한 135°보다 작아'],
      [180, '직각에 직각의 반을 더한 135°보다 커'],
    ].find(([end]) => size < Number(end)) as [number, string];
    return [
      `그림의 각은 ${looks} 보여요.`,
      `보기에서 여기에 맞는 각도는 ${size}°이므로 답은 ${answer}번이에요.`,
    ];
  },
  '각도의 합과 차': (p, _, answer) => {
    const [a, b] = shapesOf(p).map((s) => degrees(s.angles?.[1] ?? '')[0]);
    return [
      `두 각도는 ${a}°와 ${b}°예요.`,
      ...(p.question.includes('합은')
        ? [
            '각도의 합은 자연수의 덧셈과 같은 방법으로 계산하고 단위 °를 붙여요.',
            `${a} + ${b} = ${answer}이므로 두 각도의 합은 ${answer}°예요.`,
          ]
        : [
            '각도의 차는 자연수의 뺄셈과 같은 방법으로 계산하고 단위 °를 붙여요.',
            `${Math.max(a, b)} - ${Math.min(a, b)} = ${answer}이므로 두 각도의 차는 ${answer}°예요.`,
          ]),
    ];
  },
  '각도기로 각도 재기': (_, shape, answer) => {
    const { read, other, told } = scales(shape);
    const wrong = josa(180 - answer, '이');
    return [
      ...told,
      `${other} 눈금 ${wrong} 아니라 ${read} 눈금을 읽으면 각 ㄱㄴㄷ의 크기는 ${answer}°예요.`,
    ];
  },
  '각도기의 눈금 바르게 읽기': (_, shape, answer) => {
    const { read, other, told } = scales(shape);
    return [
      ...told,
      `${180 - answer}°는 ${other} 눈금을 읽은 것이에요.`,
      `${read} 눈금을 읽으면 ${answer}°예요.`,
      `각 ㄱㄴㄷ은 직각보다 ${answer < 90 ? '작으므로' : '크므로'} ${answer}°가 맞아요.`,
    ];
  },
  '두 각도의 차로 각도 재기': (_, shape, answer) => {
    const { read, told } = scales(shape);
    const [whole, part] = ['ㄱㅇㄷ', 'ㄴㅇㄷ'].map((name) => sizeOf(shape, name));
    return [
      ...told,
      `${read} 눈금을 읽으면 각 ㄱㅇㄷ은 ${whole}°, 각 ㄴㅇㄷ은 ${part}°예요.`,
      `${whole} - ${part} = ${answer}이므로 각 ㄱㅇㄴ의 크기는 ${answer}°예요.`,
    ];
  },
  '예각과 둔각의 수': (p, _, answer) => {
    const [kind, than] = kindOf(p);
    const found = degrees(p.question).filter(isKind(p));
    return [
      `90°보다 ${than} 각도는 ${found.map((n) => `${n}°`).join(', ')}이므로 ${kind}은 모두 ${answer}개예요.`,
    ];
  },
  '더 가깝게 어림한 각도': (p, shape, answer) => {
    const n = degrees(p.question);
    const [size, guesses] = shape ? [sizeOf(shape, 'ㄱㄴㄷ'), n] : [n[0], n.slice(1)];
    return [
      ...(shape ? [`${scales(shape).zero}으면 각 ㄱㄴㄷ의 크기는 ${size}°예요.`] : []),
      guesses
        .map((g) => `${Math.max(g, size)} - ${Math.min(g, size)} = ${Math.abs(g - size)}`)
        .join(', '),
      `${shape ? '가장' : '더'} 가깝게 어림한 각도는 ${answer}°예요.`,
    ];
  },
  '이어 붙인 각의 각도': (p, shape, answer) => {
    const [whole, a, b] = ['ㄱㅇㄷ', 'ㄱㅇㄴ', 'ㄴㅇㄷ'].map((name) => sizeOf(shape, name));
    const name = asked(p);
    if (name === 'ㄱㅇㄷ')
      return [
        `각 ㄱㅇㄷ은 ${a}°인 각 ㄱㅇㄴ과 ${b}°인 각 ㄴㅇㄷ을 이어 붙인 각이에요.`,
        `${a} + ${b} = ${answer}이므로 각 ㄱㅇㄷ의 크기는 ${answer}°예요.`,
      ];
    const [other, known] = name === 'ㄱㅇㄴ' ? ['ㄴㅇㄷ', b] : ['ㄱㅇㄴ', a];
    return [
      `각 ㄱㅇㄷ에서 각 ${other}만큼을 빼면 각 ${name}이 남아요.`,
      `전체는 ${whole}°, 각 ${other}은 ${known}°예요.`,
      `${whole} - ${known} = ${answer}이므로 각 ${name}의 크기는 ${answer}°예요.`,
    ];
  },
  '삼각형의 세 각의 크기의 합': (p) => [
    TRIANGLE_SUM,
    '180°에서 아는 두 각의 크기를 빼 보세요.',
    '세 각을 모으면 직선이 되므로 세 각의 크기의 합은 180°예요.',
    ...leftOver(p, 180),
  ],
  '사각형의 네 각의 크기의 합': (p) => [
    '사각형은 삼각형 2개로 나눌 수 있어요.',
    `그래서 ${QUADRILATERAL_SUM}`,
    `사각형을 삼각형 2개로 나누면 180 × 2 = 360이므로 ${QUADRILATERAL_SUM}`,
    ...leftOver(p, 360),
  ],
  '한 점에 모은 네 각': (p) => [
    '모은 네 각은 사각형의 네 각이에요.',
    '사각형의 네 각의 크기의 합을 떠올려 보세요.',
    `모은 네 각은 사각형의 네 각이고, ${QUADRILATERAL_SUM}`,
    ...leftOver(p, 360),
  ],
  '모르는 두 각의 각도의 합': (p, { points }) => [
    '㉠과 ㉡을 따로 구할 수는 없어도 합은 구할 수 있어요.',
    points.length === 3 ? TRIANGLE_SUM : QUADRILATERAL_SUM,
    ...leftOver(p, points.length === 3 ? 180 : 360),
  ],
  '삼각자 두 개로 만든 각도': (_, shape, answer) => {
    const [a, b] = squaresAt(shape);
    const [how, sign] = shape.lines ? ['에 모인', '+'] : ['에서 겹친', '-'];
    return [
      `한 점${how} 두 각이 각각 삼각자의 어느 각인지 찾아 ${sign === '+' ? '더해' : '큰 각에서 작은 각을 빼'} 보세요.`,
      `한 점${how} 두 각은 한 삼각자의 ${a}°인 각과 다른 삼각자의 ${b}°인 각이에요.`,
      `${a} ${sign} ${b} = ${answer}이므로 ?로 표시한 각의 크기는 ${answer}°예요.`,
    ];
  },
  '크고 작은 예각과 둔각의 수': (p, { points }, answer) => {
    const [kind, than] = kindOf(p);
    const [first, ...ends] = points.filter(([x, y]) => x || y);
    const piles = ends.map((end, i) => ({
      name: `${i + 1}개짜리`,
      size: Math.round(between([0, 0], first, end)),
      count: ends.length - i,
    }));
    const found = piles.filter(({ size }) => isKind(p)(size));
    const sum = found.map(({ count }) => count).join(' + ');
    return [
      `작은 각 ${piles.map(({ name, size }) => `${name}는 ${size}°`).join(', ')}예요.`,
      `직각보다 ${than} 각은 ${found.map(({ name }) => name).join(', ')}예요.`,
      `${found.map(({ name, count }) => `${name}는 ${count}개`).join(', ')}이므로 ${kind}은 모두 ${found.length > 1 ? `${sum} = ` : ''}${answer}개예요.`,
    ];
  },
  '똑같이 나눈 각의 각도': (p, { points }, answer) => {
    const ends = points.filter(([x, y]) => x || y);
    const size = Math.round(between([0, 0], ends[0], ends[1]));
    const [name, count] = [`각 ${asked(p)}`, ends.length - 1];
    return [
      `먼저 작은 각 한 개의 크기를 구하고, ${name}에 작은 각이 몇 개 들어 있는지 세어 보세요.`,
      `${degrees(p.question)[0]} ÷ ${count} = ${size}이므로 작은 각 한 개는 ${size}°예요.`,
      `${name}은 작은 각 ${answer / size}개를 이어 붙인 각이에요.`,
      `${size} × ${answer / size} = ${answer}이므로 ${answer}°예요.`,
    ];
  },
};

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

test('hints and explanations say only what is known or can be seen', () => {
  for (const p of problems) {
    const right = [...FACTS, ...TOLD[p.subtopic](p, shapesOf(p)[0], Number(p.correctAnswer))];
    for (const text of [p.hint, ...p.explanations.map((e) => e.content)])
      for (const sentence of text.split(/(?<=\.) /))
        if (!right.includes(sentence))
          throw new Error(`"${sentence}" in "${p.question}"\n${right.join('\n')}`);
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
    expect(degrees(p.question)).toEqual([30, 60, 90, 45, 45, 90]);
    expect(joined ? [75, 105, 120, 135, 150] : [15, 30, 45, 60]).toContain(answer);
    if (joined) {
      // The line where they touch splits the marked angle into one angle of each
      const parts = squaresAt(shape);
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
