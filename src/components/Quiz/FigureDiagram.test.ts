import { expect, test } from 'bun:test';
import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { FigureShape, TopicId } from '../../types/math';
import { generateProblemStrict as generateProblem } from '../../utils/problemGenerators';
import { triangleOf } from '../Lab/TrianglesLab';
import { FigureDiagram } from './FigureDiagram';

type Point = [number, number];
type Props = ComponentProps<typeof FigureDiagram>;

const rad = (degree: number) => (degree * Math.PI) / 180;
const regular = (n: number, r = 5): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = rad(-90 - 180 / n + (360 * i) / n);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
const angleShape = (degree: number, base = 0, more: Partial<FigureShape> = {}): FigureShape => ({
  points: [
    [5 * Math.cos(rad(base + degree)), 5 * Math.sin(rad(base + degree))],
    [0, 0],
    [5 * Math.cos(rad(base)), 5 * Math.sin(rad(base))],
  ],
  open: true,
  ...more,
});

const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? '';
const num = (tag: string, name: string) => Number(attr(tag, name));
const pointsOf = (tag: string) =>
  attr(tag, 'points')
    .split(' ')
    .map((p) => p.split(',').map(Number) as Point);

// Each svg read back from the markup, in the units of its drawing
function draw(shapes: FigureShape[], more: Partial<Props> = {}) {
  const html = renderToStaticMarkup(
    createElement(FigureDiagram, { kind: 'figure', shapes, ...more }),
  );
  return [...html.matchAll(/<svg ([^>]*)>(.*?)<\/svg>/g)].map(([, head, body]) => {
    const tags = [...body.matchAll(/<(line|polyline|polygon|path|rect) ([^>]*)>/g)].map(
      ([, tag, rest]) => ({ tag, rest }),
    );
    const texts = [...body.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map(([, rest, text]) => ({
      rest,
      text,
      size: num(rest, 'font-size'),
      x: num(rest, 'x'),
      y: num(rest, 'y'),
    }));
    return {
      label: attr(head, 'aria-label'),
      role: attr(head, 'role'),
      view: attr(head, 'viewBox').split(' ').map(Number),
      tags,
      labels: texts.filter(({ rest }) => !attr(rest, 'transform')),
      numbers: texts
        .filter(({ rest }) => attr(rest, 'transform'))
        .map((t) => {
          const [x, y] = (attr(t.rest, 'transform').match(/-?[\d.]+/g) ?? []).map(Number);
          return { ...t, x, y };
        }),
      outline: tags.filter(
        ({ tag, rest }) => tag === 'polygon' && attr(rest, 'fill') === '#ede9fe',
      ),
      sides: tags
        .filter(({ tag, rest }) => tag === 'line' && attr(rest, 'stroke') === '#7c3aed')
        .map(({ rest }): [Point, Point] => [
          [num(rest, 'x1'), num(rest, 'y1')],
          [num(rest, 'x2'), num(rest, 'y2')],
        ]),
      marks: tags.filter(({ tag }) => tag === 'polyline').map(({ rest }) => pointsOf(rest)),
    };
  });
}

const degreesAt = (points: Point[], i: number) => {
  const at = points[i];
  const [a, b] = [points[(i + 1) % points.length], points.at(i - 1) as Point].map((p) =>
    Math.atan2(p[1] - at[1], p[0] - at[0]),
  );
  const turn = Math.abs(a - b) * (180 / Math.PI);
  return turn > 180 ? 360 - turn : turn;
};
const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const FIGURES: Record<string, Point[]> = {
  정삼각형: regular(3),
  이등변삼각형: [
    [2.5, 6],
    [0, 0],
    [5, 0],
  ],
  직각삼각형: [
    [0, 4],
    [0, 0],
    [6, 0],
  ],
  둔각삼각형: [
    [-3, 3],
    [0, 0],
    [6, 0],
  ],
  사다리꼴: [
    [2, 4],
    [0, 0],
    [9, 0],
    [6, 4],
  ],
  평행사변형: [
    [2, 4],
    [0, 0],
    [7, 0],
    [9, 4],
  ],
  마름모: [
    [0, 3],
    [-4, 0],
    [0, -3],
    [4, 0],
  ],
  직사각형: [
    [0, 4],
    [0, 0],
    [7, 0],
    [7, 4],
  ],
  정오각형: regular(5),
  정육각형: regular(6),
  정팔각형: regular(8),
  오각형: [
    [0, 0],
    [5, -1],
    [8, 2],
    [5, 6],
    [1, 4],
  ],
};

test('도형을 좌표 그대로의 각도와 비율로 그린다', () => {
  for (const [name, points] of Object.entries(FIGURES)) {
    const [{ outline }] = draw([{ points }]);
    const drawn = pointsOf(outline[0].rest);
    const scale = length(drawn[0], drawn[1]) / length(points[0], points[1]);
    points.forEach((p, i) => {
      expect(degreesAt(drawn, i), name).toBeCloseTo(degreesAt(points, i), 1);
      const next = (i + 1) % points.length;
      expect(length(drawn[i], drawn[next]) / length(p, points[next]), name).toBeCloseTo(scale, 1);
    });
  }
});

test('각도를 1° 단위까지 정확히 그린다', () => {
  for (let degree = 5; degree < 180; degree += 7)
    for (const base of [0, 25, 180]) {
      const [{ sides }] = draw([angleShape(degree, base)]);
      expect(degreesAt([sides[0][0], sides[0][1], sides[1][1]], 1)).toBeCloseTo(degree, 1);
    }
});

test('나란히 놓은 도형은 배율이 모두 같다', () => {
  const shapes = Object.values(FIGURES)
    .slice(0, 5)
    .map((points) => ({ points, names: 'ㄱㄴㄷㄹ' }));
  const scales = draw(shapes).map(({ outline }, i) => {
    const drawn = pointsOf(outline[0].rest);
    return length(drawn[0], drawn[1]) / length(shapes[i].points[0], shapes[i].points[1]);
  });
  for (const scale of scales) expect(scale).toBeCloseTo(scales[0], 1);
});

test('각도기의 눈금과 숫자가 두 변과 맞는다', () => {
  for (const [degree, base] of [
    [20, 0],
    [90, 0],
    [160, 0],
    [-50, 180],
    [70, 30],
    [-110, 0],
  ]) {
    const [{ numbers, tags, sides }] = draw([angleShape(degree, base, { protractor: 1 })]);
    const [up, center, along] = [sides[0][0], sides[0][1], sides[1][1]];
    expect(numbers).toHaveLength(38);
    // The number on a side is found by its direction from the corner
    const on = (end: Point) =>
      numbers
        .filter(({ x, y }) => {
          const reach = length([x, y], center);
          const share = reach / length(end, center);
          const spot: Point = [
            center[0] + (end[0] - center[0]) * share,
            center[1] + (end[1] - center[1]) * share,
          ];
          return length([x, y], spot) < 0.3;
        })
        .toSorted((a, b) => length([a.x, a.y], center) - length([b.x, b.y], center))
        .map(({ text }) => Number(text));
    const [zero, value] = [on(along), on(up)];
    expect(zero.toSorted((a, b) => a - b)).toEqual([0, 180]);
    // Read on the ring that starts with 0 on the first side
    expect(value[zero.indexOf(0)]).toBe(Math.abs(degree));
    expect(value[0] + value[1]).toBe(180);
    // The inner ring starts on the right and the outer one on the left, however the 각도기 is turned
    expect(zero.indexOf(0)).toBe(degree > 0 ? 0 : 1);

    const ticks = tags.filter(
      ({ tag, rest }) => tag === 'line' && attr(rest, 'stroke') === '#64748b',
    );
    expect(ticks).toHaveLength(181);
    const kinds = ticks.map(({ rest }) =>
      length([num(rest, 'x1'), num(rest, 'y1')], [num(rest, 'x2'), num(rest, 'y2')]).toFixed(1),
    );
    expect(new Set(kinds).size).toBe(3);
  }
});

test('각도기 위의 변이 여러 개여도 크기가 같고 모든 변이 눈금에 닿는다', () => {
  const [one] = draw([angleShape(155, 0, { protractor: 1 })]);
  const [many] = draw([
    {
      open: true,
      points: [
        [-1, 0],
        [0, 0],
        [-0.17, 0.98],
        [0, 0],
        [-0.9, 0.42],
        [0, 0],
        [-1, 0],
      ],
      names: 'ㄷㅇㄱㅇㄴㅇㄷ',
      angles: [null, null, null, '?'],
      protractor: 5,
    },
  ]);
  expect(many.view[2]).toBeLessThan(212);
  const edge = ({ tags }: typeof one) => {
    const body = pointsOf(tags.find(({ rest }) => attr(rest, 'stroke') === '#64748b')?.rest ?? '');
    return Math.max(...body.map(([x]) => x)) - Math.min(...body.map(([x]) => x));
  };
  expect(edge(many)).toBeCloseTo(edge(one), 0);
  for (const [a, b] of many.sides) expect(length(a, b)).toBeCloseTo(length(...one.sides[0]), 1);
  expect(many.labels.map(({ text }) => text).toSorted()).toEqual(['?', 'ㄱ', 'ㄴ', 'ㄷ', 'ㅇ']);
});

test('각도기의 숫자는 옆 숫자와 닿지 않는다', () => {
  const [{ numbers }] = draw([angleShape(45, 0, { protractor: 1 })]);
  const wide = (t: (typeof numbers)[number]) =>
    num(t.rest, 'textLength') || t.text.length * 0.66 * t.size;
  for (let i = 1; i < numbers.length; i++) {
    if (i === 19) continue;
    const [a, b] = [numbers[i - 1], numbers[i]];
    expect(length([a.x, a.y], [b.x, b.y])).toBeGreaterThan((wide(a) + wide(b)) / 2 + 1);
  }
});

test('표시와 대각선을 개수에 맞게 그린다', () => {
  const [{ marks, tags }] = draw([
    {
      points: FIGURES.직사각형,
      rightAngles: [0, 1, 2, 3],
      equalSides: [
        [0, 2],
        [1, 3],
      ],
      diagonals: [
        [0, 2],
        [1, 3],
      ],
    },
  ]);
  // Four squares, then one stroke on two sides and two strokes on the other two
  expect(marks).toHaveLength(4 + 2 + 4);
  expect(
    tags.filter(({ rest }) => attr(rest, 'stroke') === '#d97706' && rest.includes('x1')),
  ).toHaveLength(2);
});

test('그림 설명은 보이는 것만 말하고 답은 말하지 않는다', () => {
  const [{ label, role }] = draw([
    {
      points: FIGURES.평행사변형,
      title: '가',
      names: 'ㄱㄴㄷㄹ',
      sides: ['5cm', '?', null, null],
      angles: ['115°', '?', null, null],
      equalSides: [[0, 2]],
      diagonals: [[0, 2]],
    },
  ]);
  expect(role).toBe('img');
  expect(label).toBe(
    '가: 변이 4개인 도형, 꼭짓점 ㄱ, ㄴ, ㄷ, ㄹ, 변 ㄱㄴ 5cm, 변 ㄴㄷ 모르는 값, 각 ㄹㄱㄴ 115°, 각 ㄱㄴㄷ 모르는 값, 길이가 같다는 표시가 있는 변 ㄱㄴ, 변 ㄷㄹ, 대각선 ㄱㄷ',
  );
  const [angle] = draw([
    angleShape(50, 0, { names: 'ㄱㄴㄷ', angles: [null, '?', null], protractor: 1 }),
  ]);
  expect(angle.label).toBe(
    '두 변이 만나 이루는 각, 점 ㄱ, ㄴ, ㄷ, 각 ㄱㄴㄷ 모르는 값, 각도기의 0°를 변 ㄴㄷ에 맞춤',
  );
  const [lines] = draw([
    {
      points: [],
      lines: [
        { from: [0, 3], to: [9, 3], text: '가' },
        { from: [0, 0], to: [9, 0], text: '나' },
        { from: [3, 3], to: [3, 0], text: '3cm', dashed: true },
      ],
      rightMarks: [
        {
          at: [3, 0],
          toward: [
            [3, 3],
            [9, 0],
          ],
        },
      ],
    },
  ]);
  expect(lines.label).toBe('선 가, 선 나, 점선 3cm, 두 선이 만나는 곳의 직각 표시 1개');
});

test('그림 설명은 곧은 변 위의 점을 꼭짓점으로 세지 않는다', () => {
  // 평행사변형 ㄱㄴㄷㄹ and 마름모 ㄹㄷㅁㅂ side by side make one 평행사변형
  const joined: FigureShape = {
    points: [
      [2.958, 6.344],
      [0, 0],
      [10, 0],
      [17, 0],
      [19.958, 6.344],
      [12.958, 6.344],
    ],
    names: 'ㄱㄴㄷㅁㅂㄹ',
    sides: [null, null, null, null, '7cm', '10cm'],
    lines: [{ from: [12.958, 6.344], to: [10, 0] }],
  };
  const [{ label }] = draw([joined]);
  expect(label).toBe(
    '변이 4개인 도형, 꼭짓점 ㄱ, ㄴ, ㅁ, ㅂ, 점 ㄷ, ㄹ, 변 ㅂㄹ 7cm, 변 ㄹㄱ 10cm, 선',
  );
});

test('그림 설명은 변의 수를 묻는 도형의 변의 수를 말하지 않는다', () => {
  const [{ label }] = draw([{ points: regular(7), asksSides: true }]);
  expect(label).toBe('변의 수를 세어 볼 도형');
});

test('열린 도형과 닫힌 도형을 가려내는 그림은 모두 칠하지 않고 같은 말로 설명한다', () => {
  const open: FigureShape = { points: regular(5), open: true, title: '나' };
  const sorting = draw([
    { points: regular(4), title: '가' },
    open,
    { points: regular(6), title: '다' },
  ]);
  // Only the closed ones were filled and called "변이 4개인 도형": the colour and the words were the answer
  expect(sorting.map(({ outline }) => outline.length)).toEqual([0, 0, 0]);
  expect(sorting.map(({ label }) => label)).toEqual([
    '가: 선분 4개로 그린 도형',
    '나: 선분 4개로 그린 도형',
    '다: 선분 6개로 그린 도형',
  ]);
  // The outlines themselves are still there, closed or with their gap
  const stroked = ({ tag, rest }: { tag: string; rest: string }) =>
    tag === 'polygon' && attr(rest, 'stroke') === '#7c3aed' && attr(rest, 'fill') === 'none';
  expect(sorting.map(({ tags }) => tags.filter(stroked).length)).toEqual([1, 0, 1]);
  expect(sorting.map(({ sides }) => sides.length)).toEqual([0, 4, 0]);
  expect(sorting.flatMap(({ tags }) => tags.filter(({ tag }) => tag === 'rect'))).toEqual([]);

  // Shapes of one kind are not there to be told apart
  const closed = draw([
    { points: regular(4), title: '가' },
    { points: regular(6), title: '나' },
  ]);
  expect(closed.map(({ outline }) => outline.length)).toEqual([1, 1]);
  expect(closed.map(({ label }) => label)).toEqual(['가: 변이 4개인 도형', '나: 변이 6개인 도형']);
  expect(draw([open])[0].label).toBe('나: 곧은 선 4개');
  // Nor are shapes with names or sizes on them, such as an angle next to a triangle
  const [triangle, angle] = draw([
    { points: FIGURES.정삼각형, names: 'ㄱㄴㄷ', angles: ['60°', null, null] },
    angleShape(60, 0, { names: 'ㄹㅁㅂ', angles: [null, '?', null] }),
  ]);
  expect(triangle.outline).toHaveLength(1);
  expect(triangle.label).toStartWith('변이 3개인 도형, 꼭짓점 ㄱ, ㄴ, ㄷ');
  expect(angle.label).toStartWith('두 변이 만나 이루는 각, 점 ㄹ, ㅁ, ㅂ');
  const [counted] = draw([{ points: regular(7), asksSides: true }, open]);
  expect(counted.outline).toHaveLength(1);
  expect(counted.label).toBe('변의 수를 세어 볼 도형');
});

test('꼭짓점이 아닌 점의 이름도 점으로 말한다', () => {
  const quad: FigureShape = { points: FIGURES.마름모, names: 'ㄱㄴㄷㄹ' };
  const [crossing, end] = draw([
    {
      ...quad,
      diagonals: [
        [0, 2],
        [1, 3],
      ],
      dots: [{ at: [0, 0], name: 'ㅇ' }],
    },
    { ...quad, lines: [{ from: [0, 3], to: [0, 0], text: 'ㅁ', textAt: 'end' }] },
  ]);
  const start = '변이 4개인 도형, 꼭짓점 ㄱ, ㄴ, ㄷ, ㄹ';
  expect(crossing.label).toBe(`${start}, 대각선 ㄱㄷ, 대각선 ㄴㄹ, 점 ㅇ`);
  expect(end.label).toBe(`${start}, 점 ㅁ까지 그은 선`);
});

test('한 점에서 나란한 두 각은 이름을 한 번만 쓴다', () => {
  const [{ labels, label }] = draw([
    {
      points: [
        [-5, 0],
        [0, 0],
        [3, 4],
        [0, 0],
        [5, 0],
      ],
      open: true,
      names: 'ㄱㄴㄷㄴㄹ',
      angles: [null, '127°', null, '?', null],
    },
  ]);
  expect(labels.map(({ text }) => text).toSorted()).toEqual(
    ['127°', '?', 'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ'].toSorted(),
  );
  expect(label).toBe('곧은 선 3개, 점 ㄱ, ㄴ, ㄷ, ㄹ, 각 ㄱㄴㄷ 127°, 각 ㄷㄴㄹ 모르는 값');
});

test('모눈은 1칸이 1이고 도형과 이름을 모두 덮는다', () => {
  const [{ tags, outline, labels }] = draw([{ points: FIGURES.직사각형, names: 'ㄱㄴㄷㄹ' }], {
    grid: true,
  });
  const grid = attr(tags.find(({ tag }) => tag === 'path')?.rest ?? '', 'd');
  const xs = [...grid.matchAll(/M(-?[\d.]+) (-?[\d.]+)V/g)].map((m) => Number(m[1]));
  const drawn = pointsOf(outline[0].rest);
  expect(xs[1] - xs[0]).toBeCloseTo(length(drawn[1], drawn[2]) / 7, 1);
  for (const [x] of drawn) expect(xs.some((line) => Math.abs(line - x) < 0.05)).toBe(true);
  for (const { x } of labels) {
    expect(x).toBeGreaterThan(xs[0]);
    expect(x).toBeLessThan(xs.at(-1) as number);
  }
});

test('fit 을 주면 도형이 바뀌어도 자리와 배율이 그대로다', () => {
  const fit: [Point, Point] = [
    [-1, -1],
    [9, 7],
  ];
  const [a, b] = [FIGURES.직각삼각형, FIGURES.평행사변형].map(
    (points) => draw([{ points, names: 'ㄱㄴㄷㄹ' }], { fit })[0],
  );
  expect(a.view).toEqual(b.view);
  expect(pointsOf(a.outline[0].rest)[1]).toEqual(pointsOf(b.outline[0].rest)[1]);
});

test('변 사이에 들어가지 않는 각의 크기는 밖에 쓰고 호까지 선으로 잇는다', () => {
  const flat: Point[] = [
    [5, 5 * Math.tan(rad(20))],
    [0, 0],
    [10, 0],
  ];
  const leaders = (shape: FigureShape) => {
    const [{ tags, labels }] = draw([shape]);
    expect(labels).toHaveLength(3);
    return tags.filter(
      ({ tag, rest }) =>
        tag === 'line' && attr(rest, 'stroke') === '#d97706' && !attr(rest, 'stroke-width'),
    ).length;
  };
  expect(leaders({ points: flat, angles: ['140°', '20°', '20°'] })).toBeGreaterThan(0);
  expect(leaders({ points: FIGURES.정삼각형, angles: ['60°', '60°', '?'] })).toBe(0);
});

// The same figures every run
// Where the ink of a label is, measured in the fonts the app uses
const width = (c: string) =>
  /\d/.test(c)
    ? 0.66
    : c === 'm'
      ? 0.86
      : c === '°'
        ? 0.45
        : c >= 'ㄱ'
          ? 0.86
          : /[①-⑤]/.test(c)
            ? 0.95
            : 0.54;
type Ink = { text: string; x0: number; x1: number; y0: number; y1: number };
function inkOf({ text, x, y, size }: { text: string; x: number; y: number; size: number }): Ink {
  const w = [...text].reduce((sum, c) => sum + width(c), 0) * size;
  const [top, bottom] = text >= 'ㄱ' && text <= 'ㅎ' ? [0.6, 0.12] : [0.72, 0];
  return { text, x0: x - w / 2, x1: x + w / 2, y0: y - top * size, y1: y - bottom * size };
}
const touching = (a: Ink, b: Ink) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

function generator(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
function randomFigure(random: () => number): Props {
  const int = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const letters = 'ㄱㄴㄷㄹㅁㅂㅅㅇ';
  const polygon = (rich: boolean): FigureShape => {
    const n = int(3, rich ? 5 : 8);
    // Corners on an ellipse, at least 28° apart
    let turns: number[];
    do turns = Array.from({ length: n }, () => random() * 360).toSorted((a, b) => a - b);
    while (turns.some((t, i) => (turns[(i + 1) % n] - t + 360) % 360 < 28));
    const [rx, ry] = [3 + random() * 5, 3 + random() * 4];
    const points = turns.map((t): Point => [rx * Math.cos(rad(t)), ry * Math.sin(rad(t))]);
    return {
      points,
      names: letters.slice(0, n),
      equalSides: random() < 0.4 ? [[0, 1]] : undefined,
      diagonals: n > 3 && random() < 0.3 ? [[0, 2]] : undefined,
      ...(rich && {
        sides: points.map(() => (random() < 0.6 ? `${int(1, 30)}cm` : random() < 0.5 ? '?' : null)),
        angles: points.map((_, i) =>
          random() < 0.5 ? `${Math.round(degreesAt(points, i))}°` : random() < 0.4 ? '?' : null,
        ),
      }),
    };
  };
  const angle = (protractor?: number) =>
    angleShape(
      protractor === undefined ? int(10, 170) : int(1, 35) * 5,
      protractor === undefined ? int(0, 359) : 0,
      {
        names: 'ㄱㄴㄷ',
        angles: [null, random() < 0.5 ? '?' : '125°', null],
        protractor,
      },
    );
  const many = (make: () => FigureShape) =>
    Array.from({ length: int(2, 5) }, (_, i) => ({ ...make(), title: '①②③④⑤'[i] }));
  const kind = int(0, 5);
  if (kind === 0) return { kind: 'figure', shapes: many(() => polygon(false)) };
  if (kind === 1) return { kind: 'figure', shapes: many(() => polygon(true)).slice(0, 2) };
  if (kind === 2) return { kind: 'figure', shapes: [angle(1)] };
  if (kind === 3) return { kind: 'figure', shapes: many(() => angle()) };
  return { kind: 'figure', shapes: [polygon(true)] };
}

test('글자는 선이나 다른 글자와 겹치지 않고 잘리지 않으며 10px 이상이다', () => {
  const random = generator(20261222);
  for (let run = 0; run < 80; run++) {
    const { shapes } = randomFigure(random);
    for (const { view, labels, numbers, tags } of draw(shapes)) {
      const [vx, vy, vw, vh] = view;
      const about = JSON.stringify(shapes);
      // A wrong note on a phone leaves 200px, where one unit is one pixel or the width is what limits it
      for (const { size } of [...labels, ...numbers])
        expect(size * Math.min(1, 200 / vw), about).toBeGreaterThanOrEqual(10);
      const boxes = labels.map(inkOf);
      const lines = tags
        .filter(({ rest }) => attr(rest, 'stroke') && attr(rest, 'stroke') !== '#64748b')
        .flatMap(({ tag, rest }) => {
          const half = Number(attr(rest, 'stroke-width') || 1) / 2;
          const points =
            tag === 'line'
              ? [
                  [num(rest, 'x1'), num(rest, 'y1')],
                  [num(rest, 'x2'), num(rest, 'y2')],
                ]
              : pointsOf(rest);
          if (tag === 'polygon') points.push(points[0]);
          return points.slice(1).map((to, i) => ({ from: points[i], to, half }));
        });
      boxes.forEach((box, i) => {
        expect(
          box.x0 >= vx && box.x1 <= vx + vw && box.y0 >= vy && box.y1 <= vy + vh,
          `${box.text} cut off: ${about}`,
        ).toBe(true);
        for (const other of boxes.slice(i + 1))
          expect(touching(box, other), `${box.text} on ${other.text}: ${about}`).toBe(false);
        for (const { from, to, half } of lines) {
          // Close enough steps along the line that none can pass a letter unseen
          const steps = Math.ceil(length(from as Point, to as Point) / 2);
          for (let k = 0; k <= steps; k++) {
            const [x, y] = [0, 1].map((axis) => from[axis] + ((to[axis] - from[axis]) * k) / steps);
            const off = Math.hypot(
              Math.max(box.x0 - x, 0, x - box.x1),
              Math.max(box.y0 - y, 0, y - box.y1),
            );
            if (off < half) throw new Error(`a line runs through ${box.text}: ${about}`);
          }
        }
      });
    }
  }
});

test('태블릿에서는 휴대폰보다 크게, 그러나 칸의 폭과 높이 320px 안에 그린다', () => {
  const css = (value: string, width: number) =>
    Function(
      `return ${value
        .replaceAll('100cqw', `${width}`)
        .replaceAll('px', '')
        .replaceAll(/\b(min|max)\(/g, 'Math.$1(')}`,
    )() as number;
  const random = generator(20261223);
  const figures: Props[] = Array.from({ length: 60 }, () => randomFigure(random));
  // What a lab shows, and a 각도기 on its own
  figures.push(
    {
      kind: 'figure',
      shapes: [{ points: regular(6, 1) }],
      fit: [
        [-1, -1],
        [1, 1],
      ],
    },
    { kind: 'figure', shapes: [angleShape(60, 0, { protractor: 1, names: 'ㄱㄴㄷ' })] },
  );
  for (const figure of figures) {
    const html = renderToStaticMarkup(createElement(FigureDiagram, figure));
    const [, tablet] = html.match(/--tablet-unit:([^;"]*)/) ?? [];
    const sizes = draw(figure.shapes, figure).map(({ view }) => view.slice(2));
    // Inside the frame: a lab with two columns, and a question on a tablet held upright and sideways
    for (const room of [273, 598, 674, 619]) {
      const about = `${room}px: ${JSON.stringify(figure.shapes)}`;
      const width = figure.shapes.length > 1 ? room : Math.min(room, 486);
      const scale = css(tablet, width);
      const row = sizes.reduce((sum, [w]) => sum + w + 8, -7);
      expect(scale, about).toBeGreaterThanOrEqual(
        Math.min(1.5, Math.max(1, width / Math.max(200, row))) - 0.01,
      );
      if (scale === 1) continue;
      const rows: number[][] = [];
      let x = Number.POSITIVE_INFINITY;
      const parts =
        sizes.length === 4 ? [sizes.slice(0, 2), sizes.slice(2)] : sizes.map((s) => [s]);
      for (const part of parts) {
        const w = part.reduce((sum, [sw]) => sum + sw * scale + 8, -8);
        expect(w, about).toBeLessThanOrEqual(width + 0.01);
        if (x + 8 + w > width) {
          rows.push([]);
          x = -8;
        }
        rows.at(-1)?.push(...part.map(([, h]) => h * scale));
        x += 8 + w;
      }
      const height = rows.reduce((sum, r) => sum + Math.max(...r) + 12, -12);
      // With five shapes a row can take one more than planned, which leaves a slightly taller pair of rows
      expect(height, about).toBeLessThanOrEqual(sizes.length > 4 ? 340 : 322);
      // The numbers on a 각도기 are its smallest text
      const smallest = figure.shapes.some((s) => s.protractor !== undefined) ? 10.6 : 13;
      expect(smallest * scale, about).toBeGreaterThanOrEqual(13);
    }
  }
});

type Segment = [Point, Point];
// The point of a segment nearest to p, and how far along the segment it is
const nearestOn = (p: Point, [a, b]: Segment) => {
  const d = [b[0] - a[0], b[1] - a[1]];
  const along = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1);
  const t = Math.min(1, Math.max(0, along));
  return { t, at: [a[0] + d[0] * t, a[1] + d[1] * t] as Point };
};
const isCrossing = ([a, b]: Segment, [c, d]: Segment) => {
  const side = (p: Point, q: Point, r: Point) =>
    Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
};
function gapTo({ x0, x1, y0, y1 }: Ink, segment: Segment) {
  const corners: Point[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  if (corners.some((c, i) => isCrossing([c, corners[(i + 1) % 4]], segment))) return 0;
  return Math.min(
    ...corners.map((c) => length(c, nearestOn(c, segment).at)),
    ...segment.map(([x, y]) =>
      Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)),
    ),
  );
}

// What is wrong with the lengths written on the sides and lines of a figure, and how many there are
function readLengths(figure: Props) {
  const wrong: string[] = [];
  let count = 0;
  draw(figure.shapes, figure).forEach(({ tags, outline, labels }, k) => {
    const { diagonals = [], lines = [], sides = [], open, points } = figure.shapes[k];
    const drawn = tags
      .filter(({ tag }) => tag === 'line')
      .map(
        ({ rest }): Segment => [
          [num(rest, 'x1'), num(rest, 'y1')],
          [num(rest, 'x2'), num(rest, 'y2')],
        ],
      );
    const [fromLines, fromSides] = [diagonals.length, diagonals.length + lines.length];
    const corners = outline.length ? pointsOf(outline[0].rest) : [];
    const border = open
      ? drawn.slice(fromSides, fromSides + points.length - 1)
      : corners.map((c, i): Segment => [c, corners[(i + 1) % corners.length]]);
    const all = [...drawn.slice(0, fromSides), ...border];
    const lengths = [
      ...lines.map(({ text }, i) => ({ text, own: drawn[fromLines + i] })),
      ...border.map((own, i) => ({ text: sides[i], own })),
    ].filter(({ text }) => /cm|\?/.test(text ?? ''));
    const inks = labels.map(inkOf);
    const covers = tags
      .filter(({ tag }) => tag === 'rect')
      .map(({ rest }) => [num(rest, 'x'), num(rest, 'y'), num(rest, 'width'), num(rest, 'height')]);
    const fault = (ink: Ink, own: Segment) => {
      const middle: Point = [(ink.x0 + ink.x1) / 2, (ink.y0 + ink.y1) / 2];
      const { t, at } = nearestOn(middle, own);
      const gap = gapTo(ink, own);
      // Half a 대각선 lies on the whole one, so the distance cannot tell those two apart
      const others = all.filter((s) => !own.every((p) => length(p, nearestOn(p, s).at) < 0.6));
      const nearest = Math.min(...others.map((s) => gapTo(ink, s)));
      if (nearest <= gap) return `${gap.toFixed(1)} away, but ${nearest.toFixed(1)} from another`;
      if (others.some((s) => isCrossing([middle, at], s))) return 'behind another line';
      if (t < 0.15 || t > 0.85 || gap > 9) return 'not beside the middle';
      if (inks.some((other) => other !== ink && touching(ink, other))) return 'on another text';
      const hidden = covers.some(
        ([x, y, w, h]) => x < ink.x0 && x + w > ink.x1 && y < ink.y0 && y + h > ink.y1,
      );
      return gap || hidden ? undefined : 'on its line without a background';
    };
    const free = new Set(inks);
    for (const { text, own } of lengths) {
      count++;
      const same = [...free].filter((ink) => ink.text === text);
      const right = same.find((ink) => !fault(ink, own));
      if (right) free.delete(right);
      else wrong.push(`${text}: ${same.map((ink) => fault(ink, own)).join(' / ') || 'missing'}`);
    }
  });
  return { count, wrong };
}

test('길이는 좁은 자리에서도 자기 선분에 가장 가깝게 쓴다', () => {
  const dashed = (from: Point, to: Point, text: string) => ({ from, to, text, dashed: true });
  // The 13cm once stood right next to the 수선, so the distance of 12cm read as 13cm
  const parallels: FigureShape = {
    points: [],
    lines: [
      { from: [0, 12], to: [35.6, 12], text: '가' },
      { from: [0, 0], to: [35.6, 0], text: '나' },
      dashed([12.6, 12], [3.6, 0], '15cm'),
      dashed([19.8, 12], [19.8, 0], '12cm'),
      dashed([27, 12], [32, 0], '13cm'),
    ],
    rightMarks: [
      {
        at: [19.8, 0],
        toward: [
          [20.8, 0],
          [19.8, 1],
        ],
      },
    ],
  };
  // Half 대각선 whose lengths once stood outside the shape, like those of its sides
  const rhombus: FigureShape = {
    points: [
      [0, 10],
      [-9, 0],
      [0, -10],
      [9, 0],
    ],
    names: 'ㄱㄴㄷㄹ',
    diagonals: [
      [0, 2],
      [1, 3],
    ],
    lines: [dashed([0, 10], [0, 0], '10cm'), dashed([-9, 0], [0, 0], '9cm')],
  };
  expect(readLengths({ kind: 'figure', shapes: [parallels] })).toEqual({ count: 3, wrong: [] });
  expect(readLengths({ kind: 'figure', shapes: [rhombus] })).toEqual({ count: 2, wrong: [] });
});

test('4학년 문제의 길이는 모두 자기 선분에 가장 가깝고 다른 글자와 겹치지 않는다', () => {
  const random = Math.random;
  Math.random = generator(20261224);
  const counts: Record<string, number> = {};
  try {
    for (const topicId of ['angles', 'triangles', 'quads', 'polygons'] as const)
      for (const difficulty of ['easy', 'medium', 'hard'] as const)
        for (let run = 0; run < 100; run++) {
          const { visual, subtopic } = generateProblem(topicId, difficulty);
          if (visual?.kind !== 'figure') continue;
          const { count, wrong } = readLengths(visual);
          expect(wrong, `${subtopic}: ${JSON.stringify(visual.shapes)}`).toEqual([]);
          counts[topicId] = (counts[topicId] ?? 0) + count;
        }
  } finally {
    Math.random = random;
  }
  // 각도 has no lengths; the others must really have been checked
  for (const topicId of ['triangles', 'quads', 'polygons'])
    expect(counts[topicId], topicId).toBeGreaterThan(50);
});

// The problems of these topics that have a figure, the same ones every run
function eachFigure(
  topicIds: TopicId[],
  seed: number,
  check: (figure: Props, about: string) => void,
) {
  const random = Math.random;
  Math.random = generator(seed);
  try {
    for (const topicId of topicIds)
      for (const difficulty of ['easy', 'medium', 'hard'] as const)
        for (let run = 0; run < 150; run++) {
          const { visual, subtopic } = generateProblem(topicId, difficulty);
          if (visual?.kind === 'figure')
            check(visual, `${subtopic}: ${JSON.stringify(visual.shapes)}`);
        }
  } finally {
    Math.random = random;
  }
}

test('각도·삼각형·사각형 문제의 닫힌 도형은 모두 칠하고 변의 수로 설명한다', () => {
  // Only a picture of bare open and closed outlines side by side goes without a fill, and these units have none
  let closed = 0;
  eachFigure(['angles', 'triangles', 'quads'], 20261226, (figure, about) => {
    draw(figure.shapes, figure).forEach(({ outline, label }, k) => {
      const { points, open } = figure.shapes[k];
      const filled = !open && points.length > 0;
      expect(outline.length, about).toBe(filled ? 1 : 0);
      expect(label, about).not.toContain('그린 도형');
      if (filled) expect(label, about).toMatch(/변이 \d+개인 도형|변의 수를 세어 볼 도형/);
      closed += Number(filled);
    });
  });
  expect(closed).toBeGreaterThan(300);
});

// Names of 직선 that stand nearer to another one, or where another one would go on, and how many there are
function readLineNames(figure: Props) {
  const wrong: string[] = [];
  let count = 0;
  draw(figure.shapes, figure).forEach(({ tags, labels }, k) => {
    const { diagonals = [], lines = [] } = figure.shapes[k];
    const drawn = tags
      .filter(({ tag }) => tag === 'line')
      .slice(diagonals.length, diagonals.length + lines.length)
      .map(
        ({ rest }): Segment => [
          [num(rest, 'x1'), num(rest, 'y1')],
          [num(rest, 'x2'), num(rest, 'y2')],
        ],
      );
    lines.forEach(({ text = '', textAt }, i) => {
      if (textAt || !/^[가-힣]$/.test(text)) return;
      count++;
      const label = labels.find((l) => l.text === text);
      if (!label) {
        wrong.push(`${text}: missing`);
        return;
      }
      const ink = inkOf(label);
      const gap = gapTo(ink, drawn[i]);
      drawn.forEach((other, j) => {
        if (j === i) return;
        const away = gapTo(ink, other);
        if (away < gap + 1)
          wrong.push(`${text}: ${gap.toFixed(1)} away, but ${away.toFixed(1)} from another`);
        const [[ax, ay], [bx, by]] = other;
        const longer: Segment = [
          [ax - (bx - ax) * 50, ay - (by - ay) * 50],
          [bx + (bx - ax) * 50, by + (by - ay) * 50],
        ];
        if (!lines[j].dashed && !gapTo(ink, longer)) wrong.push(`${text}: in line with another`);
      });
    });
  });
  return { count, wrong };
}

test('직선의 이름은 제 직선에 가장 가깝고 다른 직선의 연장선 위에 있지 않다', () => {
  // 나 once stood right above the upright line, which is the answer, and between two lines that lean apart
  const upright: FigureShape = {
    points: [],
    lines: [
      { from: [0, 2], to: [10, 2], text: '가' },
      { from: [0, 0], to: [4, 4], text: '나' },
      { from: [5, 0], to: [5, 4], text: '다' },
      { from: [7, 0], to: [9, 4], text: '라' },
    ],
  };
  const apart: FigureShape = {
    points: [],
    lines: [
      { from: [0, 0], to: [0, 3], text: '가' },
      { from: [2, 0], to: [5, 3], text: '나' },
      { from: [10, 0], to: [7, 3], text: '다' },
      { from: [12, 0], to: [12, 3], text: '라' },
    ],
  };
  for (const shape of [upright, apart])
    for (const grid of [true, false])
      expect(readLineNames({ kind: 'figure', shapes: [shape], grid })).toEqual({
        count: 4,
        wrong: [],
      });
  let names = 0;
  eachFigure(['quads'], 20261225, (figure, about) => {
    const { count, wrong } = readLineNames(figure);
    expect(wrong, about).toEqual([]);
    names += count;
  });
  expect(names).toBeGreaterThan(200);
});

test('두 대각선이 만나는 점의 이름은 대각선에 닿지 않고 꼭짓점보다 그 점에 가깝다', () => {
  const check = (figure: Props, about: string) => {
    const [{ labels, tags, outline }] = draw(figure.shapes);
    const label = labels.find(({ text }) => text === 'ㅇ');
    if (!label) throw new Error(`no name: ${about}`);
    const ink = inkOf(label);
    const diagonals = tags
      .filter(({ tag }) => tag === 'line')
      .map(
        ({ rest }): Segment => [
          [num(rest, 'x1'), num(rest, 'y1')],
          [num(rest, 'x2'), num(rest, 'y2')],
        ],
      );
    expect(diagonals, about).toHaveLength(2);
    // The lines are 2 thick
    for (const line of diagonals) expect(gapTo(ink, line), about).toBeGreaterThan(1.5);
    const middle: Point = [(ink.x0 + ink.x1) / 2, (ink.y0 + ink.y1) / 2];
    const [a, , c] = pointsOf(outline[0].rest);
    const away = length(middle, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]);
    for (const corner of pointsOf(outline[0].rest))
      expect(length(middle, corner), about).toBeGreaterThan(away);
    expect(away, about).toBeLessThan(26);
  };
  let names = 0;
  eachFigure(['polygons'], 20261227, (figure, about) => {
    if (!about.startsWith('사각형의 대각선의 길이')) return;
    check(figure, about);
    names++;
  });
  expect(names).toBeGreaterThan(10);
  // Every narrow 마름모 of the generator, where the name once stood on a 대각선
  for (let tall = 4; tall <= 12; tall++)
    for (let wide = 4; wide <= 12; wide++) {
      if (tall === wide || Math.max(tall, wide) >= Math.min(tall, wide) * 1.8) continue;
      const shape: FigureShape = {
        points: [
          [0, tall],
          [-wide, 0],
          [0, -tall],
          [wide, 0],
        ],
        names: 'ㄱㄴㄷㄹ',
        diagonals: [
          [0, 2],
          [1, 3],
        ],
        dots: [{ at: [0, 0], name: 'ㅇ' }],
      };
      check({ kind: 'figure', shapes: [shape] }, `${tall}, ${wide}`);
    }
});

// Sizes of angles in closed shapes that stand nearer to another corner or its mark, and how many there are
function readAngles(figure: Props) {
  const wrong: string[] = [];
  let count = 0;
  draw(figure.shapes, figure).forEach(({ outline, labels, marks }, k) => {
    const { angles = [], rightAngles = [], rightMarks = [], open } = figure.shapes[k];
    if (open || !outline.length) return;
    const corners = pointsOf(outline[0].rest);
    // The squares come first, then the arcs in the order of the corners
    const at = [
      ...rightAngles,
      ...rightMarks.map(() => -1),
      ...angles.flatMap((text, i) => (text && !rightAngles.includes(i) ? [i] : [])),
    ];
    const free = new Set(labels);
    angles.forEach((text, i) => {
      if (!text) return;
      count++;
      const from = (l: (typeof labels)[number], c: Point) => length([l.x, l.y - l.size * 0.36], c);
      const label = [...free]
        .filter((l) => l.text === text)
        .toSorted((a, b) => from(a, corners[i]) - from(b, corners[i]))[0];
      if (!label) {
        wrong.push(`${text}: missing`);
        return;
      }
      free.delete(label);
      const toMark = (own: boolean) =>
        Math.min(
          ...at.flatMap((c, m) =>
            (c === i) === own
              ? marks[m].slice(1).map((p, n) => gapTo(inkOf(label), [marks[m][n], p]))
              : [],
          ),
        );
      if (corners.some((c, j) => j !== i && from(label, c) <= from(label, corners[i])))
        wrong.push(`${text} of corner ${i} is nearer to another corner`);
      if (toMark(false) <= toMark(true))
        wrong.push(`${text} of corner ${i} is nearer to the mark of another one`);
    });
  });
  return { count, wrong };
}

test('각의 크기는 납작한 도형에서도 제 꼭짓점과 제 호에 가장 가깝게 쓴다', () => {
  // Every triangle of the lab, in its own frame. The 30° of 30°, 35° and 115° once stood under the arc of the 115°
  const fit: [Point, Point] = [
    [-3, -1.5],
    [9, 7.6],
  ];
  for (let left = 30; left <= 100; left += 5)
    for (let right = 30; left + right <= 130; right += 5) {
      const { shape } = triangleOf(left, right);
      for (const names of ['ㄱㄴㄷ', undefined])
        expect(
          readAngles({ kind: 'figure', shapes: [{ ...shape, names }], fit }),
          `${left}°, ${right}°`,
        ).toEqual({ count: 3, wrong: [] });
    }
  let sizes = 0;
  eachFigure(['angles', 'triangles', 'quads', 'polygons'], 20261226, (figure, about) => {
    const { count, wrong } = readAngles(figure);
    expect(wrong, about).toEqual([]);
    sizes += count;
  });
  expect(sizes).toBeGreaterThan(300);
});
