import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';

type Point = [number, number];
type Figure = Extract<ProblemVisual, { kind: 'figure' }>;

const LETTERS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊ';
const NAMES = [
  '',
  '',
  '',
  '삼각형',
  '사각형',
  '오각형',
  '육각형',
  '칠각형',
  '팔각형',
  '구각형',
  '십각형',
];
export const polygonName = (sides: number) => NAMES[sides];
export const regularName = (sides: number) => (sides === 4 ? '정사각형' : `정${NAMES[sides]}`);
// Size of one angle of a 정다각형. Problems give it or draw it, and never ask to work it out.
const REGULAR_ANGLES: Record<number, number> = { 5: 108, 6: 120, 8: 135 };

const cm = (n: number) => `${n}cm`;
const figure = (...shapes: FigureShape[]): Figure => ({ kind: 'figure', shapes });
const letters = (...corners: number[]) => corners.map((i) => LETTERS[i]).join('');
const degrees = (n: number) => (n * Math.PI) / 180;

// Corners start at the top, or the top left, and go around to the left like the letters in a textbook
const direction = (n: number, i: number) => 90 + (n % 2 ? 0 : 180 / n) + (360 / n) * i;

export const regular = (n: number, radius = 1): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const angle = degrees(direction(n, i));
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });

// Turns between sides of the same length that close without making the angles equal
const TURNS: Record<number, number[]> = {
  4: [60, 120, 60, 120],
  5: [90, 30, 120, 30, 90],
  6: [30, 60, 90, 30, 60, 90],
  7: [30, 90, 30, 60, 30, 90, 30],
  8: [30, 60, 30, 60, 30, 60, 30, 60],
};
// 변의 길이만 모두 같은 다각형, 4 to 8 sides
export function equalSidesOnly(n: number): Point[] {
  const points: Point[] = [];
  let [x, y, angle] = [0, 0, 0];
  for (const turn of TURNS[n]) {
    points.push([x, y]);
    angle += turn;
    x += Math.cos(degrees(angle));
    y += Math.sin(degrees(angle));
  }
  const first = points.reduce((best, p, i) => {
    const [a, b] = [points[best], p];
    return b[1] - b[0] > a[1] - a[0] + 0.01 ? i : best;
  }, 0);
  return [...points.slice(first), ...points.slice(0, first)];
}
// Sizes of the angles in whole degrees
export const anglesOf = (points: Point[]) =>
  points.map((p, i) => {
    const [a, b] = [points[(i + 1) % points.length], points.at(i - 1) as Point].map(([x, y]) =>
      Math.atan2(y - p[1], x - p[0]),
    );
    return Math.round((((b - a) * 180) / Math.PI + 360) % 360);
  });
// 각의 크기만 모두 같은 다각형, 4 to 8 sides: the lowest side of a 정다각형 is moved up, still level
export function equalAnglesOnly(n: number): Point[] {
  const all = regular(n);
  const low = Math.min(...all.map(([, y]) => y));
  const lift = 0.9 * Math.sin(Math.PI / n) * Math.sin((2 * Math.PI) / n);
  return all.map(([x, y], i) => {
    if (y > low + 0.01) return [x, y];
    const [ox, oy] = [all[(i + n - 1) % n], all[(i + 1) % n]].find((p) => p[1] > low + 0.01) ?? [
      x,
      y,
    ];
    const t = lift / (oy - y);
    return [x + (ox - x) * t, y + lift];
  });
}
// Every corner is on an oval, so all diagonals stay inside
export function irregular(n: number): Point[] {
  const wide = 1 + Math.random() * 0.3;
  const turn = Math.random() * 20 - 10;
  return Array.from({ length: n }, (_, i) => {
    const angle = degrees(direction(n, i) + turn + (Math.random() - 0.5) * (150 / n));
    return [wide * Math.cos(angle), Math.sin(angle)];
  });
}

const lengthOf = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// Sides of the same length, as groups for the strokes that mark them
export function sameSides(points: Point[]): number[][] {
  const groups = new Map<string, number[]>();
  points.forEach((p, i) => {
    const key = lengthOf(p, points[(i + 1) % points.length]).toFixed(3);
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  return [...groups.values()].filter((group) => group.length > 1);
}

// Every pair of corners that are not next to each other
export const diagonalsOf = (n: number): Point[] =>
  Array.from({ length: n }, (_, a) => a).flatMap((a) =>
    Array.from({ length: n }, (_, b) => b)
      .filter((b) => b > a + 1 && !(a === 0 && b === n - 1))
      .map((b): Point => [a, b]),
  );
// The diagonals of each corner in turn, none of them twice: ㄱㄷ and ㄱㄹ from ㄱ, then ㄴㄹ and ㄴㅁ from ㄴ
const diagonalsByCorner = (n: number) =>
  Array.from({ length: n }, (_, a) => diagonalsOf(n).filter((d) => d[0] === a)).filter(
    (list) => list.length,
  );
// One corner to a line, as in "꼭짓점 ㄱ에서 ㄱㄷ, ㄱㄹ (2개)"
const listDiagonals = (n: number) =>
  diagonalsByCorner(n)
    .map(
      (list) =>
        `꼭짓점 ${letters(list[0][0])}에서 ${list.map((d) => letters(...d)).join(', ')} (${list.length}개)`,
    )
    .join('\n');
// "2 + 2 + 1 = 5개"
const addDiagonals = (n: number) =>
  `${diagonalsByCorner(n)
    .map((list) => list.length)
    .join(' + ')} = ${diagonalsOf(n).length}개`;

// 모양 조각 lie on a grid of triangles. A corner [a, b] is a steps to the right and b steps up to the right;
// a cell is one small triangle, written as the sum of its three corners.
export const toPoint = ([a, b]: Point): Point => [a + b / 2, (b * Math.sqrt(3)) / 2];
const spin = ([a, b]: Point): Point => [-b, a + b];
const spun = (points: Point[], times: number) =>
  Array.from({ length: times }).reduce<Point[]>((list) => list.map(spin), points);
const pointsUp = ([u]: Point) => ((u % 3) + 3) % 3 === 1;

// Three corners of a cell, going around to the left
export function cornersOf([u, v]: Point): Point[] {
  const o = pointsUp([u, v]) ? 1 : 2;
  const [a, b] = [(u - o) / 3, (v - o) / 3];
  return o === 1
    ? [
        [a, b],
        [a + 1, b],
        [a, b + 1],
      ]
    : [
        [a + 1, b],
        [a + 1, b + 1],
        [a, b + 1],
      ];
}

export type PieceId = 'triangle' | 'rhombus' | 'trapezoid' | 'hexagon';
export const PIECES: Record<PieceId, { name: string; cells: Point[] }> = {
  triangle: { name: '정삼각형', cells: [[1, 1]] },
  rhombus: {
    name: '마름모',
    cells: [
      [1, 1],
      [2, 2],
    ],
  },
  trapezoid: {
    name: '사다리꼴',
    cells: [
      [1, 1],
      [2, 2],
      [4, 1],
    ],
  },
  hexagon: { name: '정육각형', cells: [0, 1, 2, 3, 4, 5].flatMap((k) => spun([[1, 1]], k)) },
};
const PIECE_IDS = Object.keys(PIECES) as PieceId[];
const sizeOf = (id: PieceId) => PIECES[id].cells.length;

// Each way a piece can be turned
export const turnsOf = (id: PieceId) =>
  Array.from({
    length: id === 'hexagon' ? 1 : id === 'triangle' ? 2 : id === 'rhombus' ? 3 : 6,
  }).map((_, k) => spun(PIECES[id].cells, k));
const move = (cells: Point[], [a, b]: Point) =>
  cells.map(([u, v]): Point => [u + a * 3, v + b * 3]);

type Edge = [Point, Point];
const edgesOf = (cells: Point[]): Edge[] =>
  cells.flatMap((cell) => {
    const corners = cornersOf(cell);
    return corners.map((p, i): Edge => [p, corners[(i + 1) % 3]]);
  });
// Edges that the cells do not share with each other
function borderOf(cells: Point[]): Edge[] {
  const edges = edgesOf(cells);
  const seen = new Set(edges.map(String));
  return edges.filter(([a, b]) => !seen.has(String([b, a])));
}
// Corners of the shape that the cells make together, or nothing when it has a hole or touches itself
export function outlineOf(cells: Point[]): Point[] | undefined {
  const border = borderOf(cells);
  const next = new Map(border.map(([a, b]) => [String(a), b]));
  if (next.size < border.length) return undefined;
  const around: Point[] = [];
  let at = border[0][0];
  do {
    around.push(at);
    at = next.get(String(at)) as Point;
  } while (String(at) !== String(border[0][0]));
  if (around.length < border.length) return undefined;
  // A point in the middle of a straight side is not a corner
  return around.filter((p, i) => {
    const [before, after] = [around.at(i - 1) as Point, around[(i + 1) % around.length]];
    return p[0] - before[0] !== after[0] - p[0] || p[1] - before[1] !== after[1] - p[1];
  });
}
// Small triangles inside a shape
export function cellsOf(corners: Point[]): Point[] {
  const inside = (x: number, y: number) =>
    corners.reduce((odd, [a, b], i) => {
      const [c, d] = corners.at(i - 1) as Point;
      return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !odd : odd;
    }, false);
  const range = (axis: 0 | 1) => {
    const all = corners.map((p) => p[axis]);
    const low = Math.min(...all);
    return Array.from({ length: Math.max(...all) - low }, (_, i) => low + i);
  };
  return range(0).flatMap((a) =>
    range(1).flatMap((b) =>
      [1, 2].filter((o) => inside(a + o / 3, b + o / 3)).map((o): Point => [a * 3 + o, b * 3 + o]),
    ),
  );
}
const pieceShape = (id: PieceId, title = `${PIECES[id].name} 조각`): FigureShape => ({
  points: (outlineOf(PIECES[id].cells) as Point[]).map(toPoint),
  title,
});

const path = (text: string) => text.split(' ').map((pair) => pair.split(',').map(Number) as Point);
// Shapes to fill. `one` lists the pieces that fill it alone, `mix` a piece, how many of it, and the piece that
// fills the rest. The test fills every one of them.
export const TARGETS: {
  corners: Point[];
  one: PieceId[];
  mix: [PieceId, number, PieceId][];
}[] = [
  // 마름모
  {
    corners: path('0,0 1,0 1,1 0,1'),
    one: ['triangle'],
    mix: [],
  },
  // 사다리꼴
  {
    corners: path('0,0 2,0 1,1 0,1'),
    one: ['triangle'],
    mix: [],
  },
  // 정삼각형 with sides of 2, 3 and 4
  {
    corners: path('0,0 2,0 0,2'),
    one: ['triangle'],
    mix: [],
  },
  {
    corners: path('0,0 3,0 0,3'),
    one: ['triangle', 'trapezoid'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['trapezoid', 1, 'triangle'],
    ],
  },
  {
    corners: path('0,0 4,0 0,4'),
    one: [],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['trapezoid', 4, 'rhombus'],
      ['rhombus', 2, 'trapezoid'],
    ],
  },
  // 평행사변형
  {
    corners: path('0,0 2,0 2,1 0,1'),
    one: ['triangle', 'rhombus'],
    mix: [],
  },
  {
    corners: path('0,0 3,0 3,1 0,1'),
    one: ['triangle', 'rhombus', 'trapezoid'],
    mix: [],
  },
  {
    corners: path('0,0 3,0 3,2 0,2'),
    one: ['rhombus', 'trapezoid'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['trapezoid', 2, 'rhombus'],
      ['rhombus', 3, 'trapezoid'],
    ],
  },
  // 마름모 with sides of 2 and 3
  {
    corners: path('0,0 2,0 2,2 0,2'),
    one: ['triangle', 'rhombus'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['trapezoid', 2, 'triangle'],
    ],
  },
  {
    corners: path('0,0 3,0 3,3 0,3'),
    one: ['rhombus', 'trapezoid'],
    mix: [
      ['hexagon', 1, 'trapezoid'],
      ['hexagon', 2, 'triangle'],
      ['trapezoid', 2, 'rhombus'],
    ],
  },
  // 사다리꼴 of other sizes
  {
    corners: path('0,0 3,0 2,1 0,1'),
    one: ['triangle'],
    mix: [],
  },
  {
    corners: path('0,0 3,0 1,2 0,2'),
    one: ['triangle'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['rhombus', 3, 'triangle'],
    ],
  },
  {
    corners: path('0,0 4,0 2,2 0,2'),
    one: ['trapezoid'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['trapezoid', 2, 'rhombus'],
      ['rhombus', 3, 'trapezoid'],
    ],
  },
  // 정육각형 with sides of 1 and 2
  {
    corners: path('1,0 0,1 -1,1 -1,0 0,-1 1,-1'),
    one: ['triangle', 'rhombus', 'trapezoid'],
    mix: [],
  },
  {
    corners: path('2,0 0,2 -2,2 -2,0 0,-2 2,-2'),
    one: ['rhombus', 'trapezoid'],
    mix: [
      ['hexagon', 1, 'trapezoid'],
      ['hexagon', 1, 'rhombus'],
      ['hexagon', 2, 'rhombus'],
      ['trapezoid', 2, 'rhombus'],
    ],
  },
  // A long 육각형, two 정육각형 side by side, and a star
  {
    corners: path('1,0 3,0 3,1 2,2 0,2 0,1'),
    one: ['rhombus'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['hexagon', 1, 'rhombus'],
      ['trapezoid', 2, 'rhombus'],
    ],
  },
  {
    corners: path('1,0 0,1 0,2 -1,3 -2,3 -2,2 -1,1 -1,0 0,-1 1,-1'),
    one: ['rhombus', 'trapezoid', 'hexagon'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['hexagon', 1, 'rhombus'],
      ['hexagon', 1, 'trapezoid'],
      ['rhombus', 3, 'trapezoid'],
    ],
  },
  {
    corners: path('1,0 1,1 0,1 -1,2 -1,1 -2,1 -1,0 -1,-1 0,-1 1,-2 1,-1 2,-1'),
    one: ['rhombus'],
    mix: [
      ['hexagon', 1, 'triangle'],
      ['trapezoid', 2, 'triangle'],
      ['rhombus', 3, 'triangle'],
    ],
  },
  // Three 정육각형 around a point and in a row, and four of them
  {
    corners: path('0,1 -1,1 -1,0 0,-1 1,-1 2,-2 3,-2 3,-1 2,0 2,1 1,2 0,2'),
    one: ['hexagon'],
    mix: [],
  },
  {
    corners: path('0,1 -1,1 -1,0 0,-1 1,-1 1,0 2,0 2,1 3,1 3,2 2,3 1,3 1,2 0,2'),
    one: ['hexagon'],
    mix: [],
  },
  {
    corners: path('0,1 -1,1 -1,0 0,-1 1,-1 2,-2 3,-2 3,-1 4,-1 4,0 3,1 2,1 1,2 0,2'),
    one: ['hexagon'],
    mix: [],
  },
];
const turned = (corners: Point[]) => spun(corners, randomInt(0, 5));
const targetShape = (corners: Point[]): FigureShape => ({
  points: corners.map(toPoint),
  title: '채울 모양',
});
const add = (values: number[]) => values.reduce((a, b) => a + b, 0);
// How to count the small triangles of a shape: row by row from the top, as the picture shows it
function countCells(corners: Point[]): string {
  const rows = new Map<number, number>();
  for (const [, v] of cellsOf(corners)) {
    const row = Math.floor(v / 3);
    rows.set(row, (rows.get(row) ?? 0) + 1);
  }
  const counts = [...rows.keys()].sort((a, b) => b - a).map((row) => rows.get(row) as number);
  if (counts.length === 1) return `작은 정삼각형이 한 줄로 ${counts[0]}개 있어요.`;
  // Three or more rows of the same size are multiplied
  if (counts.length > 2 && new Set(counts).size === 1)
    return `위에서부터 한 줄씩 세면 ${counts[0]}개씩 ${counts.length}줄이에요.\n모두 ${counts[0]} × ${counts.length} = ${add(counts)}개예요.`;
  return `위에서부터 한 줄씩 세면 ${counts.map((count) => `${count}개`).join(', ')}예요.\n모두 더하면 ${counts.join(' + ')} = ${add(counts)}개예요.`;
}
const DIVIDE = '채울 모양에 조각의 변과 나란한 선을 그어 작은 정삼각형으로 나누어요.';

// Pieces put side to side, one after another, into a shape without a hole
function joinPieces(ids: PieceId[]): { corners: Point[]; seams: Edge[] } {
  for (;;) {
    const placed: Point[][] = [pickOne(turnsOf(ids[0]))];
    for (const id of ids.slice(1)) {
      const used = new Set(placed.flat().map(String));
      const open = new Set(borderOf(placed.flat()).map(([a, b]) => String([b, a])));
      const spots = turnsOf(id)
        .flatMap((turn) =>
          Array.from({ length: 81 }, (_, i) => move(turn, [(i % 9) - 4, Math.floor(i / 9) - 4])),
        )
        .filter(
          (cells) =>
            !cells.some((cell) => used.has(String(cell))) &&
            borderOf(cells).some((edge) => open.has(String(edge))),
        );
      placed.push(pickOne(spots));
    }
    const corners = outlineOf(placed.flat());
    if (!corners || corners.length > 10) continue;
    const outer = new Set(borderOf(placed.flat()).map(String));
    // Each seam once, although it is an edge of both pieces
    const seams = placed
      .flatMap(borderOf)
      .filter((edge) => !outer.has(String(edge)) && String(edge[0]) < String(edge[1]));
    return { corners, seams };
  }
}

// ㄱ at the top left, then down and around. The halves of the diagonals run from the origin, their crossing.
type Quad = { name: string; points: Point[] };
// Two sides of the triangle under the crossing, `right` to ㄷ and `left` to ㄴ, and the side below it
function quadFromHalves(name: string, right: number, left: number, below: number): Quad {
  const x = (right ** 2 - left ** 2 - below ** 2) / (2 * below);
  const y = -Math.sqrt(left ** 2 - x ** 2);
  return {
    name,
    points: [
      [-(x + below), -y],
      [x, y],
      [x + below, y],
      [-x, -y],
    ],
  };
}
const rhombus = (tall: number, wide: number): Quad => ({
  name: '마름모',
  points: [
    [0, tall],
    [-wide, 0],
    [0, -tall],
    [wide, 0],
  ],
});
const rectangle = (w: number, h: number): Quad => ({
  name: '직사각형',
  points: [
    [-w, h],
    [-w, -h],
    [w, -h],
    [w, h],
  ],
});
const QUADS: Record<string, () => Quad> = {
  직사각형: () => rectangle(1 + Math.random() * 0.2, 0.55 + Math.random() * 0.15),
  정사각형: () => ({ ...rectangle(0.85, 0.85), name: '정사각형' }),
  마름모: () => rhombus(0.6 + Math.random() * 0.15, 1.1 + Math.random() * 0.15),
  평행사변형: () => {
    const lean = 0.3 + Math.random() * 0.15;
    return {
      name: '평행사변형',
      points: [
        [-1 + lean, 0.6],
        [-1 - lean, -0.6],
        [1 - lean, -0.6],
        [1 + lean, 0.6],
      ],
    };
  },
  사다리꼴: () => {
    const cut = 0.15 + Math.random() * 0.15;
    return {
      name: '사다리꼴',
      points: [
        [-1.15 + cut, 0.6],
        [-1.15, -0.6],
        [1.15, -0.6],
        [0.25 + cut, 0.6],
      ],
    };
  },
};
// What is asked, the one shape it fits, and shapes it does not fit
const QUAD_FACTS = [
  {
    ask: '두 대각선의 길이가 같은 사각형',
    right: '직사각형',
    wrong: ['마름모', '평행사변형', '사다리꼴'],
    why: '두 대각선의 길이를 재어 비교하면 직사각형만 두 대각선의 길이가 같아요.',
  },
  {
    ask: '두 대각선이 서로 수직으로 만나는 사각형',
    right: '마름모',
    wrong: ['직사각형', '평행사변형', '사다리꼴'],
    why: '두 대각선이 만나 이루는 각이 직각인 것은 마름모예요.',
  },
  {
    ask: '한 대각선이 다른 대각선을 똑같이 둘로 나누지 않는 사각형',
    right: '사다리꼴',
    wrong: ['직사각형', '평행사변형', '마름모'],
    why: '직사각형, 평행사변형, 마름모는 한 대각선이 다른 대각선을 똑같이 둘로 나누어요.\n그림의 사다리꼴은 두 대각선이 만나는 점의 양쪽 길이가 서로 달라요.',
  },
  {
    ask: '두 대각선의 길이가 같고 서로 수직으로 만나는 사각형',
    right: '정사각형',
    wrong: ['직사각형', '마름모', '평행사변형'],
    why: '두 대각선의 길이가 같은지, 직각으로 만나는지 두 가지를 모두 확인해요.\n두 가지가 모두 맞는 것은 정사각형이에요.',
  },
];

// A polygon with one side missing, or drawn only part of the way
function openShape(n: number): FigureShape {
  const points = irregular(n);
  if (Math.random() < 0.5) return { points, open: true };
  const [end, start] = [points[n - 1], points[0]];
  const part = 0.35 + Math.random() * 0.15;
  return {
    points: [...points, [end[0] + (start[0] - end[0]) * part, end[1] + (start[1] - end[1]) * part]],
    open: true,
  };
}

const TYPES = {
  easy: [
    'count_sides',
    'is_polygon',
    'regular_parts',
    'regular_sum',
    'find_diagonal',
    'fill_triangles',
  ],
  medium: [
    'not_regular',
    'find_regular',
    'regular_side',
    'from_corner',
    'all_diagonals',
    'quad_facts',
    'fill_one',
    'join',
  ],
  hard: ['same_sum', 'wire', 'more_diagonals', 'by_diagonals', 'quad_lengths', 'fill_two', 'swap'],
} as const;

export function generatePolygonsProblem(difficulty: Difficulty): Problem {
  const id = `polygons_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'polygons' as const, difficulty, answerType: 'number' as const };

  if (type === 'count_sides') {
    const n = randomInt(5, 10);
    const name = polygonName(n);
    const naming: Step = [
      '다각형의 이름',
      '다각형은 변의 수에 따라 이름을 붙여요. 변이 5개이면 오각형, 6개이면 육각형이에요.',
    ];
    const subtopic = '다각형의 이름과 변의 수';
    const kind = randomInt(1, 4);
    if (kind === 1) {
      const part = pickOne(['변', '꼭짓점']);
      return {
        ...base,
        subtopic,
        question: `그림과 같은 다각형의 ${josa(part, '은')} 모두 몇 개인가요?`,
        visual: figure({ points: irregular(n), asksSides: true }),
        hint: '한 곳에 표시를 하고 한 방향으로 돌아가며 빠짐없이 세어 보세요.',
        correctAnswer: n,
        explanations: steps(
          ['변과 꼭짓점', '다각형을 둘러싼 선분이 변이고, 두 변이 만나는 점이 꼭짓점이에요.'],
          ['세기', `${josa(part, '을')} 돌아가며 세면 모두 ${n}개예요. 이 다각형은 ${name}이에요.`],
        ),
      };
    }
    if (kind === 2) {
      const around = [n - 2, n - 1, n + 1, n + 2].filter((k) => k >= 4 && k <= 10);
      const order = shuffle([n, ...shuffle(around).slice(0, 2)]);
      const number = order.indexOf(n) + 1;
      return {
        ...base,
        subtopic,
        question: `그림과 같은 다각형의 이름은 ${order.map((k, i) => `${'①②③'[i]} ${polygonName(k)}`).join(', ')} 중 몇 번인가요?`,
        visual: figure({ points: irregular(n), asksSides: true }),
        hint: '다각형의 이름은 변의 수에 따라 정해져요. 변의 수를 세어 보세요.',
        correctAnswer: number,
        explanations: steps(naming, [
          '번호 찾기',
          `그림의 다각형은 변이 ${n}개예요. 변이 ${n}개인 다각형은 ${name}이라서 답은 ${number}번이에요.`,
        ]),
      };
    }
    if (kind === 3) {
      return {
        ...base,
        subtopic,
        question: `${name}의 변의 수와 꼭짓점의 수를 더하면 모두 몇 개인가요?`,
        hint: '다각형은 변의 수와 꼭짓점의 수가 같아요.',
        correctAnswer: n * 2,
        explanations: steps(
          ['변과 꼭짓점의 수', `${name}은 변이 ${n}개, 꼭짓점이 ${n}개예요.`],
          ['더하기', `변의 수와 꼭짓점의 수를 더하면 ${n} + ${n} = ${n * 2}개예요.`],
        ),
      };
    }
    const other = pickOne([4, 5, 6, 7, 8, 9, 10].filter((k) => k !== n));
    return {
      ...base,
      subtopic,
      question: `${josa(name, '과')} ${polygonName(other)}의 변의 수를 더하면 모두 몇 개인가요?`,
      hint: '다각형의 이름을 보면 변이 몇 개인지 알 수 있어요.',
      correctAnswer: n + other,
      explanations: steps(
        ['변의 수 알아보기', `${name}은 변이 ${n}개, ${polygonName(other)}은 변이 ${other}개예요.`],
        ['더하기', `두 다각형의 변의 수를 더하면 ${n} + ${other} = ${n + other}개예요.`],
      ),
    };
  }

  if (type === 'is_polygon') {
    const subtopic = '다각형과 다각형이 아닌 도형';
    const hint =
      '선분으로만 완전히 둘러싸인 도형을 다각형이라고 해요. 열린 곳이나 굽은 곳이 있는지 보세요.';
    const meaning: Step = ['다각형의 뜻', '다각형은 선분으로만 둘러싸인 도형이에요.'];
    if (Math.random() < 0.2) {
      const [round, why] = pickOne([
        ['원', '굽은 선으로 둘러싸여 있어서'],
        ['반원', '굽은 선이 있어서'],
        ['각', '두 선이 한 점에서 만날 뿐 둘러싸여 있지 않아서'],
      ]);
      const names = shuffle([3, 4, 5, 6, 7, 8])
        .slice(0, 2)
        .map((n) => polygonName(n));
      const order = shuffle([round, ...names]);
      const number = order.indexOf(round) + 1;
      return {
        ...base,
        subtopic,
        question: `다각형이 아닌 것은 ${order.map((name, i) => `${'①②③'[i]} ${name}`).join(', ')} 중 몇 번인가요?`,
        hint,
        correctAnswer: number,
        explanations: steps(meaning, [
          '번호 찾기',
          `${josa(round, '은')} ${why} 다각형이 아니에요. 답은 ${number}번이에요.`,
        ]),
      };
    }
    const closed = randomInt(1, 3);
    const sizes = shuffle([3, 4, 5, 6, 7, 8]).slice(0, 4);
    const shapes = shuffle([
      ...sizes.slice(0, closed).map((n): FigureShape => ({ points: irregular(n) })),
      ...sizes.slice(closed).map((n) => openShape(Math.max(n, 4))),
    ]);
    // One that stands out can be asked for by its number, any other mix is counted
    const single = closed !== 2 && Math.random() < 0.6;
    const titles = [...(single ? '①②③④' : '가나다라')];
    const pictures = shapes.map((shape, i) => ({ ...shape, title: titles[i] }));
    const pick = (open: boolean) => titles.filter((_, i) => Boolean(shapes[i].open) === open);
    if (single) {
      const target = closed === 1 ? pick(false)[0] : pick(true)[0];
      const number = titles.indexOf(target) + 1;
      return {
        ...base,
        subtopic,
        question:
          closed === 1
            ? '그림에서 다각형은 몇 번인가요?'
            : '그림에서 다각형이 아닌 것은 몇 번인가요?',
        visual: figure(...pictures),
        hint,
        correctAnswer: number,
        explanations: steps(meaning, [
          '번호 찾기',
          closed === 1
            ? `${number}번만 선분으로 완전히 둘러싸여 있어요. 나머지는 열린 곳이 있어서 다각형이 아니에요.\n그래서 답은 ${number}번이에요.`
            : `${number}번은 열린 곳이 있어서 선분으로 완전히 둘러싸여 있지 않아요.\n그래서 다각형이 아닌 것은 ${number}번이에요.`,
        ]),
      };
    }
    return {
      ...base,
      subtopic,
      question: '그림에서 다각형은 모두 몇 개인가요?',
      visual: figure(...pictures),
      hint,
      correctAnswer: closed,
      explanations: steps(
        meaning,
        ['다각형이 아닌 것', `${pick(true).join(', ')}는 열린 곳이 있어서 다각형이 아니에요.`],
        [
          '개수 세기',
          closed === 1
            ? `선분으로 완전히 둘러싸인 도형은 ${pick(false)[0]} 하나뿐이에요. 그래서 다각형은 1개예요.`
            : `선분으로 완전히 둘러싸인 도형은 ${pick(false).join(', ')}예요. 그래서 다각형은 모두 ${closed}개예요.`,
        ],
      ),
    };
  }

  if (type === 'regular_parts') {
    const n = pickOne([5, 6, 8]);
    const names = LETTERS.slice(0, n);
    const [given, asked] = shuffle(Array.from({ length: n }, (_, i) => i));
    const byAngle = Math.random() < 0.4;
    const side = (i: number) => letters(i, (i + 1) % n);
    const angle = (i: number) => letters((i + n - 1) % n, i, (i + 1) % n);
    const value = byAngle ? REGULAR_ANGLES[n] : randomInt(3, 20);
    const labels = Array.from({ length: n }, (_, i) =>
      i === given ? (byAngle ? `${value}°` : cm(value)) : i === asked ? '?' : null,
    );
    return {
      ...base,
      subtopic: '정다각형의 변과 각',
      question: byAngle
        ? `${regularName(n)} ${names}에서 각 ${angle(given)}의 크기가 ${value}°입니다. 각 ${angle(asked)}의 크기는 몇 도인가요?`
        : `${regularName(n)} ${names}에서 변 ${side(given)}의 길이가 ${cm(value)}입니다. 변 ${side(asked)}의 길이는 몇 cm인가요?`,
      visual: figure({
        points: regular(n),
        names,
        ...(byAngle ? { angles: labels } : { sides: labels }),
      }),
      hint: '정다각형은 변의 길이가 모두 같고, 각의 크기도 모두 같아요.',
      correctAnswer: value,
      explanations: steps(
        [
          '정다각형의 뜻',
          '변의 길이가 모두 같고 각의 크기가 모두 같은 다각형을 정다각형이라고 해요.',
        ],
        [
          byAngle ? '각의 크기 구하기' : '변의 길이 구하기',
          byAngle
            ? `각 ${angle(asked)}의 크기는 각 ${angle(given)}의 크기와 같은 ${value}°예요.`
            : `변 ${side(asked)}의 길이는 변 ${side(given)}의 길이와 같은 ${cm(value)}예요.`,
        ],
      ),
    };
  }

  if (type === 'regular_sum' || type === 'regular_side') {
    const n = randomInt(5, 10);
    const side = randomInt(type === 'regular_sum' ? 2 : 3, type === 'regular_sum' ? 9 : 12);
    const total = n * side;
    const name = regularName(n);
    const same: Step = ['정다각형의 변', `${name}은 길이가 같은 변이 ${n}개예요.`];
    return type === 'regular_sum'
      ? {
          ...base,
          subtopic: '정다각형의 모든 변의 길이의 합',
          question: `한 변의 길이가 ${cm(side)}인 ${name}의 모든 변의 길이의 합은 몇 cm인가요?`,
          visual: figure({ points: regular(n), sides: [cm(side)] }),
          hint: '정다각형은 변의 길이가 모두 같아요. 변이 몇 개인지 생각해 보세요.',
          correctAnswer: total,
          explanations: steps(same, [
            '모든 변의 길이의 합',
            `${cm(side)}인 변이 ${n}개니까 ${side} × ${n} = ${cm(total)}예요.`,
          ]),
        }
      : {
          ...base,
          subtopic: '정다각형의 한 변의 길이',
          question: `모든 변의 길이의 합이 ${cm(total)}인 ${name}의 한 변의 길이는 몇 cm인가요?`,
          visual: figure({ points: regular(n), sides: ['?'] }),
          hint: '정다각형은 변의 길이가 모두 같아요. 길이가 같은 변이 몇 개 모여서 이 합이 되었는지 생각해 보세요.',
          correctAnswer: side,
          explanations: steps(same, [
            '한 변의 길이 구하기',
            `${josa(cm(total), '을')} 변 ${n}개로 똑같이 나누면 ${total} ÷ ${n} = ${cm(side)}예요.`,
          ]),
        };
  }

  if (type === 'find_diagonal') {
    const n = randomInt(5, 7);
    const names = LETTERS.slice(0, n);
    const all = diagonalsOf(n);
    const meaning: Step = [
      '대각선의 뜻',
      '다각형에서 서로 이웃하지 않는 두 꼭짓점을 이은 선분을 대각선이라고 해요.',
    ];
    const hint = '이웃한 두 꼭짓점을 이으면 변이에요. 대각선은 이웃하지 않는 두 꼭짓점을 이어요.';
    if (Math.random() < 0.5) {
      const drawn = shuffle(all).slice(0, randomInt(1, 4));
      return {
        ...base,
        subtopic: '대각선 찾기',
        question: `${polygonName(n)}에 대각선을 몇 개 그었습니다. 그은 대각선은 모두 몇 개인가요?`,
        visual: figure({ points: irregular(n), names, diagonals: drawn }),
        hint,
        correctAnswer: drawn.length,
        explanations: steps(meaning, [
          '개수 세기',
          `그은 대각선은 ${drawn.map((d) => `선분 ${letters(...d)}`).join(', ')}이에요. 세어 보면 모두 ${drawn.length}개예요.`,
        ]),
      };
    }
    const right = pickOne(all);
    const sides = shuffle(Array.from({ length: n }, (_, i): Point => [i, (i + 1) % n])).slice(0, 2);
    const order = shuffle([right, ...sides]);
    const number = order.indexOf(right) + 1;
    return {
      ...base,
      subtopic: '대각선 찾기',
      question: `${polygonName(n)} ${names}에서 대각선은 ${order.map((d, i) => `${'①②③'[i]} 선분 ${letters(...d)}`).join(', ')} 중 몇 번인가요?`,
      visual: figure({ points: irregular(n), names }),
      hint,
      correctAnswer: number,
      explanations: steps(meaning, [
        '번호 찾기',
        `점 ${letters(right[0])}과 점 ${letters(right[1])}은 이웃하지 않아요. 그래서 선분 ${letters(...right)}이 대각선이에요.\n나머지 두 선분은 이웃한 꼭짓점을 이은 변이에요. 답은 ${number}번이에요.`,
      ]),
    };
  }

  if (type === 'fill_triangles' || type === 'fill_one') {
    const piece: PieceId =
      type === 'fill_triangles'
        ? 'triangle'
        : pickOne(['rhombus', 'trapezoid', 'hexagon', 'rhombus', 'trapezoid']);
    const corners = turned(pickOne(TARGETS.filter((target) => target.one.includes(piece))).corners);
    const cells = cellsOf(corners).length;
    const count = cells / sizeOf(piece);
    const { name } = PIECES[piece];
    return {
      ...base,
      subtopic:
        type === 'fill_triangles'
          ? '정삼각형 조각으로 모양 채우기'
          : '한 가지 조각으로 모양 채우기',
      question: `채울 모양을 ${name} 조각으로 빈틈없이 겹치지 않게 채우려고 합니다. ${name} 조각은 모두 몇 개 필요한가요?`,
      visual: figure(pieceShape(piece), targetShape(corners)),
      hint: '채울 모양 위에 조각의 변과 나란한 선을 그어 조각과 같은 크기로 나누어 보세요. 조각은 돌려서 놓아도 돼요.',
      correctAnswer: count,
      explanations: steps(
        [
          '작은 정삼각형으로 나누기',
          piece === 'triangle'
            ? `${DIVIDE}\n작은 정삼각형 1개가 정삼각형 조각 1개와 크기가 같아요.`
            : `${DIVIDE}\n작은 정삼각형의 한 변은 조각의 가장 짧은 변과 길이가 같아요.`,
        ],
        ['작은 정삼각형 세기', countCells(corners)],
        piece === 'triangle'
          ? ['조각의 수', `그래서 정삼각형 조각이 모두 ${count}개 필요해요.`]
          : [
              '조각의 수',
              `${name} 조각 1개는 작은 정삼각형 ${sizeOf(piece)}개와 크기가 같아요.\n그래서 ${name} 조각은 ${cells} ÷ ${sizeOf(piece)} = ${count}개 필요해요.`,
            ],
      ),
    };
  }

  if (type === 'not_regular') {
    const side = randomInt(3, 12);
    const item = pickOne(['rhombus', 'house', 'rectangle', 'hexagon'] as const);
    const sidesEqual = item === 'rhombus' || item === 'house';
    const other = side + randomInt(2, 6);
    // `same` is what all sides or all angles share, `differ` two sizes that the picture shows
    const shape = ((): { name: string; shape: FigureShape; same: string; differ: string[] } => {
      if (item === 'rhombus') {
        const sharp = pickOne([50, 60, 70, 80]);
        const [x, y] = [Math.cos(degrees(sharp)), Math.sin(degrees(sharp))];
        return {
          name: '마름모',
          shape: {
            points: [
              [x, y],
              [0, 0],
              [1, 0],
              [1 + x, y],
            ],
            sides: Array(4).fill(cm(side)),
            angles: [180 - sharp, sharp, 180 - sharp, sharp].map((a) => `${a}°`),
          },
          same: cm(side),
          differ: [`${sharp}°`, `${180 - sharp}°`],
        };
      }
      if (item === 'house') {
        const points = equalSidesOnly(5);
        return {
          name: '오각형',
          shape: {
            points,
            sides: Array(5).fill(cm(side)),
            // The two of 150° have no room side by side, and 60° beside 90° is enough to tell
            angles: anglesOf(points).map((a) => (a === 150 ? null : `${a}°`)),
          },
          same: cm(side),
          differ: ['60°', '90°'],
        };
      }
      if (item === 'rectangle')
        return {
          name: '직사각형',
          shape: {
            points: rectangle(other, side).points,
            sides: [cm(side), cm(other), cm(side), cm(other)],
            rightAngles: [0, 1, 2, 3],
          },
          same: '직각',
          differ: [cm(side), cm(other)],
        };
      // All angles are 120° and the sides take turns
      const short = side + 4;
      const long = short + randomInt(2, 3);
      let at: Point = [0, 0];
      const points = [0, 1, 2, 3, 4, 5].map((k): Point => {
        const from = at;
        const length = k % 2 ? long : short;
        at = [
          at[0] + length * Math.cos(degrees(180 + 60 * k)),
          at[1] + length * Math.sin(degrees(180 + 60 * k)),
        ];
        return from;
      });
      return {
        name: '육각형',
        shape: {
          points,
          sides: points.map((_, k) => cm(k % 2 ? long : short)),
          angles: Array(6).fill('120°'),
        },
        same: '120°',
        differ: [cm(short), cm(long)],
      };
    })();
    const [reason, untrue] = sidesEqual
      ? ['각의 크기가 모두 같지 않아서', '변의 길이가 모두 같지 않아서']
      : ['변의 길이가 모두 같지 않아서', '각의 크기가 모두 같지 않아서'];
    const choices = shuffle([
      reason,
      untrue,
      pickOne(['선분으로 둘러싸여 있지 않아서', '변의 수와 꼭짓점의 수가 달라서']),
    ]);
    const number = choices.indexOf(reason) + 1;
    return {
      ...base,
      subtopic: '정다각형이 아닌 까닭',
      question: `그림의 ${josa(shape.name, '은')} 정다각형이 아닙니다. 그 까닭은 몇 번인가요?${choices.map((c, i) => `\n${'①②③'[i]} ${c}`).join('')}`,
      visual: figure(shape.shape),
      hint: '정다각형은 변의 길이가 모두 같고 각의 크기도 모두 같아야 해요. 둘 중 맞지 않는 것을 찾아보세요.',
      correctAnswer: number,
      explanations: steps(
        [
          '정다각형의 조건',
          '정다각형은 변의 길이가 모두 같고, 각의 크기도 모두 같은 다각형이에요.',
        ],
        [
          '조건 확인하기',
          sidesEqual
            ? `변의 길이는 모두 ${shape.same}로 같아요.\n하지만 각의 크기는 ${shape.differ[0]}인 것도 있고 ${shape.differ[1]}인 것도 있어요.`
            : `각의 크기는 모두 ${josa(shape.same, '으로')} 같아요.\n하지만 변의 길이는 ${shape.differ[0]}인 것도 있고 ${shape.differ[1]}인 것도 있어요.`,
        ],
        ['번호 찾기', `${reason} 정다각형이 아니에요. 답은 ${number}번이에요.`],
      ),
    };
  }

  if (type === 'find_regular') {
    const count = randomInt(1, 3);
    const good = shuffle([3, 4, 5, 6, 8]).slice(0, count);
    const bad = shuffle([
      { points: rhombus(0.6, 1.1).points, why: '각의 크기' },
      { points: equalSidesOnly(5), why: '각의 크기' },
      { points: rectangle(1.1, 0.6).points, why: '변의 길이' },
      { points: equalAnglesOnly(pickOne([5, 6])), why: '변의 길이' },
    ]).slice(0, 4 - count);
    const shapes = shuffle([...good.map((n) => ({ points: regular(n), why: '' })), ...bad]);
    const titles = [...'가나다라'];
    const listed = titles.filter((_, i) => !shapes[i].why);
    return {
      ...base,
      subtopic: '정다각형 찾기',
      question:
        '한 도형에서 같은 표시가 있는 변은 길이가 같습니다. 그림에서 정다각형은 모두 몇 개인가요?',
      visual: figure(
        ...shapes.map(({ points }, i) => ({
          points,
          title: titles[i],
          equalSides: sameSides(points),
        })),
      ),
      hint: '변의 길이가 모두 같은지, 각의 크기도 모두 같은지 두 가지를 모두 확인해 보세요.',
      correctAnswer: count,
      explanations: steps(
        [
          '정다각형의 조건',
          '정다각형은 변의 길이가 모두 같고, 각의 크기도 모두 같은 다각형이에요.',
        ],
        [
          '정다각형이 아닌 것',
          `${titles.flatMap((title, i) => (shapes[i].why ? [`${title}는 ${josa(shapes[i].why, '이')} 모두 같지 않아요`] : [])).join('. ')}.`,
        ],
        [
          '개수 세기',
          count === 1
            ? `두 가지가 모두 같은 도형은 ${listed[0]} 하나뿐이에요. 그래서 정다각형은 1개예요.`
            : `두 가지가 모두 같은 도형은 ${listed.join(', ')}예요. 그래서 정다각형은 모두 ${count}개예요.`,
        ],
      ),
    };
  }

  if (type === 'from_corner') {
    const n = randomInt(4, 8);
    const from = randomInt(0, n - 1);
    const names = LETTERS.slice(0, n);
    const ends = Array.from({ length: n - 3 }, (_, i) => (from + 2 + i) % n).sort((a, b) => a - b);
    const near = [(from + n - 1) % n, (from + 1) % n].sort((a, b) => a - b);
    return {
      ...base,
      subtopic: '한 꼭짓점에서 그을 수 있는 대각선의 수',
      question: `${polygonName(n)} ${names}의 꼭짓점 ${letters(from)}에서 그을 수 있는 대각선은 모두 몇 개인가요?`,
      visual: figure({ points: irregular(n), names }),
      hint: '한 꼭짓점에서 자기 자신과 이웃한 두 꼭짓점으로는 대각선을 그을 수 없어요.',
      correctAnswer: ends.length,
      explanations: steps(
        [
          '이웃한 꼭짓점 빼기',
          `꼭짓점 ${letters(from)}과 이웃한 꼭짓점은 ${near.map((i) => letters(i)).join(', ')}이에요. 이 두 점과 이으면 대각선이 아니라 변이 돼요.`,
        ],
        [
          '대각선의 수',
          `남은 꼭짓점은 ${ends.map((i) => letters(i)).join(', ')}이에요.\n남은 꼭짓점마다 대각선을 하나씩 그을 수 있어서 대각선은 모두 ${ends.length}개예요.`,
        ],
      ),
    };
  }

  if (type === 'all_diagonals' || type === 'more_diagonals') {
    const n = type === 'all_diagonals' ? randomInt(4, 6) : randomInt(5, 6);
    const names = LETTERS.slice(0, n);
    const all = diagonalsOf(n);
    const list: Step = [
      '꼭짓점마다 대각선 찾기',
      `이미 찾은 대각선은 빼고 꼭짓점마다 차례로 찾아요.\n${listDiagonals(n)}`,
    ];
    if (type === 'all_diagonals') {
      return {
        ...base,
        subtopic: '다각형의 대각선의 수',
        question: `${polygonName(n)} ${names}에 그을 수 있는 대각선은 모두 몇 개인가요?`,
        visual: figure({ points: irregular(n), names }),
        hint: '꼭짓점마다 차례로 대각선을 그어 보세요. 이미 그은 대각선은 다시 세지 않아요.',
        correctAnswer: all.length,
        explanations: steps(list, ['개수 세기', `모두 더하면 대각선은 ${addDiagonals(n)}예요.`]),
      };
    }
    const drawn = shuffle(all).slice(0, randomInt(n - 4, all.length - 1));
    const left = all.filter((d) => !drawn.includes(d));
    return {
      ...base,
      subtopic: '더 그을 수 있는 대각선의 수',
      question: `${polygonName(n)} ${names}에 대각선을 ${drawn.length}개 그었습니다. 더 그을 수 있는 대각선은 모두 몇 개인가요?`,
      visual: figure({ points: irregular(n), names, diagonals: drawn }),
      hint: '꼭짓점마다 이웃하지 않는 꼭짓점과 모두 이어져 있는지 차례로 확인해 보세요.',
      correctAnswer: left.length,
      explanations: steps(
        list,
        ['모든 대각선의 수', `모두 더하면 대각선은 ${addDiagonals(n)}예요.`],
        [
          '남은 대각선의 수',
          `이 중에서 ${drawn.length}개는 이미 그었어요. 아직 긋지 않은 대각선은 ${left.map((d) => letters(...d)).join(', ')}이에요.\n그래서 ${all.length} - ${drawn.length} = ${left.length}개를 더 그을 수 있어요.`,
        ],
      ),
    };
  }

  if (type === 'quad_facts') {
    const { ask, right, wrong, why } = pickOne(QUAD_FACTS);
    const order = shuffle([right, ...shuffle(wrong).slice(0, 2)]);
    const number = order.indexOf(right) + 1;
    return {
      ...base,
      subtopic: '사각형의 대각선의 성질',
      question: `그림과 같이 ${order.map((name, i) => `${'①②③'[i]} ${name}`).join(', ')}에 대각선을 그었습니다. ${josa(ask, '은')} 몇 번인가요?`,
      visual: figure(
        ...order.map((name, i) => ({
          points: QUADS[name]().points,
          title: '①②③'[i],
          diagonals: diagonalsOf(4),
        })),
      ),
      hint: '두 대각선의 길이, 두 대각선이 만나 이루는 각, 만나는 점에서 꼭짓점까지의 길이를 비교해 보세요.',
      correctAnswer: number,
      explanations: steps(
        ['대각선 비교하기', why],
        ['번호 찾기', `${josa(ask, '은')} ${right}${copula(right)}. 답은 ${number}번이에요.`],
      ),
    };
  }

  if (type === 'join') {
    const ids =
      pickOne([2, 2, 3]) === 2
        ? shuffle(PIECE_IDS).slice(0, 2)
        : shuffle([...PIECE_IDS, 'triangle' as const]).slice(0, 3);
    const { corners, seams } = joinPieces(ids);
    const used = PIECE_IDS.flatMap((id) => {
      const count = ids.filter((other) => other === id).length;
      return count ? [`${PIECES[id].name} 조각 ${count}개`] : [];
    });
    return {
      ...base,
      subtopic: '모양 조각을 이어 붙여 만든 다각형',
      question: `${used.join(', ')}를 이어 붙여 다각형을 만들었습니다. 만든 다각형의 변은 모두 몇 개인가요?`,
      visual: figure({
        points: corners.map(toPoint),
        lines: seams.map(([a, b]) => ({ from: toPoint(a), to: toPoint(b), dashed: true })),
        asksSides: true,
      }),
      hint: '점선은 조각을 이어 붙인 곳이라 변이 아니에요. 바깥을 둘러싼 선분만 세어 보세요. 곧게 이어진 선분은 하나의 변이에요.',
      correctAnswer: corners.length,
      explanations: steps(
        [
          '변이 되는 선분 찾기',
          '이어 붙인 곳(점선)은 도형의 안쪽이라서 변이 아니에요. 두 조각의 변이 곧게 이어지면 하나의 변으로 세어요.',
        ],
        ['개수 세기', `바깥을 둘러싼 선분을 한 바퀴 돌며 세면 변은 모두 ${corners.length}개예요.`],
      ),
    };
  }

  if (type === 'same_sum') {
    for (;;) {
      const [n, m] = shuffle([3, 4, 5, 6, 8, 9, 10]);
      const side = randomInt(4, 15);
      const sum = n * side;
      if (sum % m || sum > 100 || sum / m < 3 || n + m < 9) continue;
      const other = sum / m;
      // Sides in the picture are as long as the numbers say
      const drawn = (k: number, length: number) => regular(k, length / 2 / Math.sin(Math.PI / k));
      const [first, second] = [regularName(n), regularName(m)];
      return {
        ...base,
        subtopic: '변의 길이의 합이 같은 두 정다각형',
        question: `${josa(first, '과')} ${josa(second, '은')} 모든 변의 길이의 합이 서로 같습니다. ${first}의 한 변의 길이가 ${cm(side)}일 때, ${second}의 한 변의 길이는 몇 cm인가요?`,
        visual: figure(
          { points: drawn(n, side), sides: [cm(side)], title: first },
          { points: drawn(m, other), sides: ['?'], title: second },
        ),
        hint: '한 변의 길이를 아는 정다각형에서 모든 변의 길이의 합을 먼저 구해 보세요.',
        correctAnswer: other,
        explanations: steps(
          [
            `${first}의 모든 변의 길이의 합`,
            `${cm(side)}인 변이 ${n}개니까 ${side} × ${n} = ${cm(sum)}예요.`,
          ],
          [
            `${second}의 한 변의 길이`,
            `${second}의 모든 변의 길이의 합도 ${cm(sum)}예요.\n길이가 같은 변이 ${m}개니까 ${sum} ÷ ${m} = ${cm(other)}예요.`,
          ],
        ),
      };
    }
  }

  if (type === 'wire') {
    const n = randomInt(5, 10);
    const side = randomInt(4, 12);
    const left = randomInt(2, 9);
    const used = n * side;
    const askSides = Math.random() < 0.5;
    const usedStep: Step = [
      '사용한 철사의 길이',
      `전체 길이에서 남은 길이를 빼면 ${used + left} - ${left} = ${cm(used)}예요. 이만큼을 정다각형을 만드는 데 썼어요.`,
    ];
    return {
      ...base,
      subtopic: '철사로 만든 정다각형',
      question: askSides
        ? `길이가 ${cm(used + left)}인 철사를 겹치지 않게 구부려 한 변의 길이가 ${cm(side)}인 정다각형을 1개 만들었더니 ${josa(cm(left), '이')} 남았습니다. 만든 정다각형의 변은 모두 몇 개인가요?`
        : `길이가 ${cm(used + left)}인 철사를 겹치지 않게 구부려 ${regularName(n)}을 1개 만들었더니 ${josa(cm(left), '이')} 남았습니다. 만든 ${regularName(n)}의 한 변의 길이는 몇 cm인가요?`,
      hint: '전체 길이에서 남은 길이를 빼면 정다각형의 모든 변의 길이의 합이 돼요.',
      correctAnswer: askSides ? n : side,
      explanations: steps(
        usedStep,
        askSides
          ? [
              '변의 수 구하기',
              `변 1개에 ${cm(side)}씩 쓰니까 변은 모두 ${used} ÷ ${side} = ${n}개예요.`,
            ]
          : [
              '한 변의 길이 구하기',
              `${regularName(n)}은 길이가 같은 변이 ${n}개예요.\n${josa(cm(used), '을')} 변 ${n}개로 똑같이 나누면 ${used} ÷ ${n} = ${cm(side)}예요.`,
            ],
      ),
    };
  }

  if (type === 'by_diagonals') {
    const n = randomInt(5, 10);
    const count = n - 3;
    const withSide = Math.random() < 0.6;
    const side = randomInt(3, 12);
    const cannot: Step = [
      '대각선을 그을 수 없는 꼭짓점',
      '한 꼭짓점에서 자기 자신과 이웃한 두 꼭짓점으로는 대각선을 그을 수 없어요. 이런 꼭짓점은 3개예요.',
    ];
    const rule: Step = [
      '꼭짓점의 수 구하기',
      `대각선을 그을 수 있는 꼭짓점은 ${count}개예요.\n여기에 3개를 더하면 꼭짓점은 모두 ${count} + 3 = ${n}개예요.`,
    ];
    const hint =
      '한 꼭짓점에서 대각선을 그을 수 없는 꼭짓점은 자기 자신과 이웃한 두 꼭짓점이에요. 작은 다각형부터 그려 보며 규칙을 찾아도 좋아요.';
    return withSide
      ? {
          ...base,
          subtopic: '대각선의 수로 다각형 알아내기',
          question: `한 꼭짓점에서 그을 수 있는 대각선이 ${count}개인 정다각형이 있습니다. 한 변의 길이가 ${cm(side)}일 때, 모든 변의 길이의 합은 몇 cm인가요?`,
          hint,
          correctAnswer: n * side,
          explanations: steps(
            cannot,
            rule,
            [
              '다각형의 이름',
              `다각형은 변의 수와 꼭짓점의 수가 같아요. 변도 ${n}개니까 이 도형은 ${regularName(n)}이에요.`,
            ],
            [
              '모든 변의 길이의 합',
              `${cm(side)}인 변이 ${n}개니까 ${side} × ${n} = ${cm(n * side)}예요.`,
            ],
          ),
        }
      : {
          ...base,
          subtopic: '대각선의 수로 다각형 알아내기',
          question: `한 꼭짓점에서 그을 수 있는 대각선이 ${count}개인 다각형이 있습니다. 이 다각형의 변은 모두 몇 개인가요?`,
          hint,
          correctAnswer: n,
          explanations: steps(cannot, rule, [
            '변의 수 구하기',
            `다각형은 변의 수와 꼭짓점의 수가 같아요. 그래서 이 다각형은 ${polygonName(n)}이에요.\n변은 모두 ${n}개예요.`,
          ]),
        };
  }

  if (type === 'quad_lengths') {
    const name = pickOne(['직사각형', '평행사변형', '마름모']);
    const triangle = name !== '마름모' && Math.random() < 0.6;
    for (;;) {
      const right = randomInt(4, 12);
      const left = name === '직사각형' ? right : randomInt(4, 12);
      const below = randomInt(4, 16);
      // cos of the angle at the crossing, across from the side below it
      const cos = (right ** 2 + left ** 2 - below ** 2) / (2 * right * left);
      // Neither so narrow nor so flat that the name of the crossing finds no room inside
      if (Math.max(right, left) >= Math.min(right, left) * 1.8) continue;
      if (name === '마름모') {
        if (right === left) continue;
      } else {
        const tall = (right * left * Math.sqrt(Math.max(0, 1 - cos ** 2))) / below;
        if (cos > 0.6 || Math.abs(cos) < 0.25 || tall < below * 0.28) continue;
      }
      if (name === '평행사변형' && Math.abs(right - left) < 2) continue;
      const { points } =
        name === '마름모' ? rhombus(right, left) : quadFromHalves(name, right, left, below);
      const visual = figure({
        points,
        names: 'ㄱㄴㄷㄹ',
        sides: triangle ? [null, cm(below)] : undefined,
        diagonals: diagonalsOf(4),
        dots: [{ at: [0, 0], name: 'ㅇ' }],
      });
      const sameLength = name === '직사각형';
      const property: Step = [
        '대각선의 성질',
        sameLength
          ? '직사각형은 두 대각선의 길이가 같아요. 그리고 한 대각선이 다른 대각선을 똑같이 둘로 나누어요.\n그래서 점 ㅇ에서 네 꼭짓점까지의 길이가 모두 같아요.'
          : `${josa(name, '은')} 한 대각선이 다른 대각선을 똑같이 둘로 나누어요.\n그래서 선분 ㄱㅇ과 선분 ㄷㅇ의 길이가 같아요. 선분 ㄴㅇ과 선분 ㄹㅇ의 길이도 같아요.`,
      ];
      const given = `${name} ㄱㄴㄷㄹ의 두 대각선이 점 ㅇ에서 만납니다. 선분 ㄱㅇ의 길이가 ${cm(right)}${sameLength ? '' : `, 선분 ㄴㅇ의 길이가 ${cm(left)}`}`;
      // In a 직사각형 only one half is given, and the other diagonal is as long
      const hint = `${josa(name, '은')} ${sameLength ? '두 대각선의 길이가 같고, ' : ''}한 대각선이 다른 대각선을 똑같이 둘로 나누어요. 길이가 같은 선분을 찾아보세요.`;
      if (triangle) {
        const total = right + left + below;
        return {
          ...base,
          subtopic: '사각형의 대각선의 길이',
          question: `${given}, 변 ㄴㄷ의 길이가 ${cm(below)}일 때, 삼각형 ㅇㄴㄷ의 세 변의 길이의 합은 몇 cm인가요?`,
          visual,
          hint,
          correctAnswer: total,
          explanations: steps(
            property,
            [
              '세 변의 길이 찾기',
              sameLength
                ? `선분 ㄴㅇ과 선분 ㄷㅇ은 선분 ㄱㅇ과 길이가 같아서 ${cm(right)}씩이에요. 변 ㄴㄷ은 ${cm(below)}예요.`
                : `선분 ㄷㅇ은 선분 ㄱㅇ과 길이가 같아서 ${cm(right)}예요. 선분 ㄴㅇ은 ${cm(left)}, 변 ㄴㄷ은 ${cm(below)}예요.`,
            ],
            [
              '더하기',
              `세 변의 길이를 차례로 더하면 ${left} + ${below} = ${left + below}, ${left + below} + ${right} = ${cm(total)}예요.`,
            ],
          ),
        };
      }
      const total = (right + left) * 2;
      return {
        ...base,
        subtopic: '사각형의 대각선의 길이',
        question: `${given}일 때, 두 대각선의 길이의 합은 몇 cm인가요?`,
        visual,
        hint,
        correctAnswer: total,
        explanations: steps(
          property,
          [
            '대각선의 길이 구하기',
            `대각선 ㄱㄷ은 선분 ㄱㅇ의 2배니까 ${right} × 2 = ${cm(right * 2)}예요.\n${sameLength ? `대각선 ㄴㄹ도 길이가 같아서 ${cm(right * 2)}예요.` : `대각선 ㄴㄹ은 선분 ㄴㅇ의 2배니까 ${left} × 2 = ${cm(left * 2)}예요.`}`,
          ],
          ['더하기', `두 대각선의 길이를 더하면 ${right * 2} + ${left * 2} = ${cm(total)}예요.`],
        ),
      };
    }
  }

  if (type === 'fill_two') {
    const target = pickOne(TARGETS.filter(({ mix }) => mix.length));
    const corners = turned(target.corners);
    const [first, used, second] = pickOne(target.mix);
    const cells = cellsOf(corners).length;
    const taken = used * sizeOf(first);
    const rest = cells - taken;
    const count = rest / sizeOf(second);
    const [a, b] = [PIECES[first].name, PIECES[second].name];
    return {
      ...base,
      subtopic: '두 가지 조각으로 모양 채우기',
      question: `채울 모양을 ${a} 조각 ${used}개와 ${b} 조각으로 빈틈없이 겹치지 않게 채우려고 합니다. ${b} 조각은 몇 개 필요한가요?`,
      visual: figure(pieceShape(first), pieceShape(second), targetShape(corners)),
      hint: '채울 모양과 조각이 각각 작은 정삼각형 몇 개의 크기와 같은지 알아보세요.',
      correctAnswer: count,
      explanations: steps(
        [
          '작은 정삼각형으로 나누어 세기',
          `${DIVIDE}\n작은 정삼각형의 한 변은 조각의 가장 짧은 변과 길이가 같아요.\n${countCells(corners)}`,
        ],
        [
          `${a} 조각이 차지하는 크기`,
          `${a} 조각 1개는 작은 정삼각형 ${sizeOf(first)}개와 크기가 같아요.${used > 1 ? `\n${used}개면 ${sizeOf(first)} × ${used} = ${taken}개만큼 차지해요.` : ''}`,
        ],
        [
          '남은 부분의 크기',
          `남은 부분은 작은 정삼각형 ${cells} - ${taken} = ${rest}개만큼이에요.`,
        ],
        second === 'triangle'
          ? [
              '조각의 수',
              `작은 정삼각형 1개에 정삼각형 조각 1개가 들어가요.\n그래서 정삼각형 조각은 ${count}개 필요해요.`,
            ]
          : [
              '조각의 수',
              `${b} 조각 1개는 작은 정삼각형 ${sizeOf(second)}개와 크기가 같아요.\n그래서 ${b} 조각은 ${rest} ÷ ${sizeOf(second)} = ${count}개 필요해요.`,
            ],
      ),
    };
  }

  // swap: every piece of the first two kinds can be cut into pieces of the third
  const target = pickOne<PieceId>(['triangle', 'triangle', 'rhombus', 'trapezoid']);
  const sources = shuffle(
    target === 'triangle'
      ? (['rhombus', 'trapezoid', 'hexagon'] as PieceId[])
      : (['hexagon', target] as PieceId[]),
  ).slice(0, 2);
  const counts = sources.map(() => randomInt(1, 5));
  const parts = sources.map((source) => sizeOf(source) / sizeOf(target));
  const total = counts[0] * parts[0] + counts[1] * parts[1];
  const { name } = PIECES[target];
  const listed = sources.map((source, i) => `${PIECES[source].name} 조각 ${counts[i]}개`);
  return {
    ...base,
    subtopic: '조각을 바꾸어 모양 채우기',
    question: `${listed.join('와 ')}를 겹치지 않게 이어 붙여 모양을 만들었습니다. 똑같은 모양을 ${name} 조각으로만 채우려면 ${name} 조각은 모두 몇 개 필요한가요?`,
    visual: figure(...[...new Set([...sources, target])].map((source) => pieceShape(source))),
    hint: `조각마다 ${name} 조각 몇 개와 크기가 같은지 알아보세요.`,
    correctAnswer: total,
    explanations: steps(
      ...sources.map((source, i): Step => {
        const from = PIECES[source].name;
        if (source === target)
          return [
            `${from} 조각 그대로 쓰기`,
            `${listed[i]}는 바꾸지 않고 그대로 ${counts[i]}개를 써요.`,
          ];
        return [
          `${from} 조각 바꾸기`,
          `${from} 조각 1개는 ${name} 조각 ${parts[i]}개와 크기가 같아요.${counts[i] > 1 ? `\n${counts[i]}개면 ${parts[i]} × ${counts[i]} = ${parts[i] * counts[i]}개와 크기가 같아요.` : ''}`,
        ];
      }),
      [
        '더하기',
        `${name} 조각은 모두 ${counts[0] * parts[0]} + ${counts[1] * parts[1]} = ${total}개 필요해요.`,
      ],
    ),
  };
}
