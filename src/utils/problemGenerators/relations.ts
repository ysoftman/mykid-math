import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Op = '+' | '-' | '×' | '÷';
type Two = [number, number];

const calc = (op: Op, [a, b]: Two) =>
  op === '+' ? a + b : op === '-' ? a - b : op === '×' ? a * b : a / b;
const expr = (op: Op, [a, b]: (number | string)[]) => `${a} ${op} ${b}`;
// A short expression stays on one line; a long sum may still break at its spaces.
// A line can also break after "-", which \uFEFF (no width, no break) prevents.
const keep = (text: string) =>
  text.length <= 30 ? text.replaceAll('-', '-\uFEFF').replaceAll(' ', '\u00a0') : text;
const list = (texts: string[]) => texts.map(keep).join(', ');
const is = (n: number) => `${n}${copula(n)}`;

const MARKS = ['①', '②', '③'];
const choices = (texts: string[]) => texts.map((t, i) => `\n${MARKS[i]} ${keep(t)}`).join('');

// ---- 등호가 있는 식 ----

// left and right are equal, as in 27 + 15 = 25 + 17
interface Pair {
  op: Exclude<Op, '÷'>;
  left: Two;
  right: Two;
}

const SPANS: Record<Difficulty, { first: Two; second: Two; shift: Two }> = {
  easy: { first: [11, 30], second: [5, 19], shift: [1, 3] },
  medium: { first: [15, 50], second: [11, 35], shift: [2, 5] },
  hard: { first: [25, 65], second: [12, 40], shift: [3, 9] },
};

// 6 × 8 = 12 × 4: one number is 2 or 3 times as large, the other divided by the same number
const PRODUCTS: Pair[] = [2, 3].flatMap((f) =>
  Array.from({ length: 24 }, (_, i) => i + 2).flatMap((a) =>
    [4, 6, 8, 9, 10, 12]
      .filter((b) => b % f === 0 && b / f > 1 && a * b < 100 && a * f <= 48)
      .map((b): Pair => ({ op: '×', left: [a, b], right: [a * f, b / f] })),
  ),
);

function pickPair(op: Pair['op'], difficulty: Difficulty): Pair {
  const { first, second, shift } = SPANS[difficulty];
  for (;;) {
    let pair: Pair;
    if (op === '×') {
      const { left, right } = pickOne(PRODUCTS);
      const turn = ([a, b]: Two): Two => [b, a];
      pair =
        Math.random() < 0.5 ? { op, left, right } : { op, left: turn(left), right: turn(right) };
      if (Math.random() < 0.5) pair = { op, left: pair.right, right: pair.left };
    } else {
      const [a, b] = [randomInt(...first), randomInt(...second)];
      const k = randomInt(...shift) * pickOne([1, -1]);
      pair = { op, left: [a, b], right: [a + k, op === '+' ? b - k : b + k] };
    }
    const size = calc(op, pair.left);
    const numbers = [...pair.left, ...pair.right, size];
    // All different, so the number behind □ is never printed somewhere else
    if (new Set(numbers).size === 5 && Math.min(...numbers) > 1 && Math.max(...numbers) < 100) {
      return pair;
    }
  }
}

// "27 + 15 = 25 + □" with the number at `hidden` (0 to 3, from left to right) left out
function pairText({ op, left, right }: Pair, hidden: number) {
  const shown = [...left, ...right].map((n, i) => (i === hidden ? '□' : n));
  return `${expr(op, shown.slice(0, 2))} = ${expr(op, shown.slice(2))}`;
}

const EQUAL_HINT: Record<Pair['op'], string> = {
  '+': '등호(=)는 양쪽의 크기가 같다는 뜻이에요. 더하는 한 수가 커지면 다른 수는 어떻게 바뀌어야 할지 생각해 보세요.',
  '-': '등호(=)는 양쪽의 크기가 같다는 뜻이에요. 앞의 수가 커지면 빼는 수는 어떻게 바뀌어야 할지 생각해 보세요.',
  '×': '등호(=)는 양쪽의 크기가 같다는 뜻이에요. 곱하는 한 수가 몇 배가 되면 다른 수는 어떻게 바뀌어야 할지 생각해 보세요.',
};

// Compares the numbers in the same place instead of working out both sides
function solveEqual({ op, left, right }: Pair, hidden: number): Step[] {
  const [own, other] = hidden < 2 ? [left, right] : [right, left];
  const at = hidden % 2;
  const [known, match] = [own[1 - at], other[1 - at]];
  const [answer, twin] = [own[at], other[at]];
  const grew = known > match;
  const gap = Math.abs(known - match);
  const size = calc(op, left);
  // The two numbers that are compared stand in the place where □ is not
  const place = at === 0 ? '뒤의 수' : '앞의 수';
  const check: Step = [
    '양쪽의 크기 확인하기',
    `왼쪽은 ${expr(op, left)} = ${size}, 오른쪽은 ${expr(op, right)} = ${josa(size, '으로')} 같아요.\n□ 안에 알맞은 수는 ${is(answer)}.`,
  ];
  if (op === '×') {
    const f = grew ? known / match : match / known;
    return [
      [
        '같은 자리의 수 비교하기',
        `${place}끼리 비교해요. ${
          grew
            ? `${josa(known, '은')} ${match}의 ${f}배예요.`
            : `${josa(known, '은')} ${josa(match, '을')} ${josa(f, '으로')} 나눈 수예요.`
        }`,
      ],
      [
        '크기가 같아지는 규칙',
        grew
          ? `곱한 값이 같으려면 한 수가 ${f}배가 될 때 다른 수는 ${josa(f, '으로')} 나눈 수가 되어야 해요.`
          : `곱한 값이 같으려면 한 수를 ${josa(f, '으로')} 나눌 때 다른 수는 ${f}배가 되어야 해요.`,
      ],
      [
        '□ 안의 수 구하기',
        grew
          ? `그래서 □는 ${josa(twin, '을')} ${josa(f, '으로')} 나눈 수예요. ${twin} ÷ ${f} = ${answer}`
          : `그래서 □는 ${twin}의 ${f}배예요. ${twin} × ${f} = ${answer}`,
      ],
      check,
    ];
  }
  const up = op === '+' ? !grew : grew;
  return [
    [
      '같은 자리의 수 비교하기',
      `${place}끼리 비교해요. ${josa(known, '은')} ${match}보다 ${gap}만큼 ${grew ? '커요' : '작아요'}.`,
    ],
    [
      '크기가 같아지는 규칙',
      op === '+'
        ? `더한 값이 같으려면 한 수가 ${grew ? '커진 만큼 다른 수는 작아져야' : '작아진 만큼 다른 수는 커져야'} 해요.`
        : '뺀 값이 같으려면 앞의 수와 빼는 수가 똑같이 커지거나 똑같이 작아져야 해요.',
    ],
    [
      '□ 안의 수 구하기',
      `그래서 □는 ${twin}보다 ${gap}만큼 ${up ? '큰' : '작은'} 수예요. ${twin} ${up ? '+' : '-'} ${gap} = ${answer}`,
    ],
    check,
  ];
}

const FRIENDS = ['지우', '서연이', '민준이'];

// same: why the two sides are equal, said before the equation in the explanation
function story(pair: Pair): { text: string; ask: string; same: string } {
  const [a, b, c] = [...pair.left, pair.right[0]];
  const friend = pickOne(FRIENDS);
  if (pair.op === '×') {
    const [thing, unit] = pickOne([
      ['의자', '개'],
      ['화분', '개'],
      ['색종이', '장'],
    ]);
    return {
      text: `${josa(thing, '이')} 한 줄에 ${a}${unit}씩 ${b}줄로 놓여 있습니다. 이 ${josa(thing, '을')} 모두 한 줄에 ${c}${unit}씩 다시 놓으려고 합니다.`,
      ask: '몇 줄이 되나요?',
      same: `다시 놓아도 ${thing} 수는 그대로예요.`,
    };
  }
  if (pair.op === '-') {
    return {
      text: `${josa(KID_CALL, '은')} 색종이 ${a}장 중에서 ${b}장을 쓰고, ${josa(friend, '은')} 색종이 ${c}장 중에서 몇 장을 썼더니 두 사람에게 남은 색종이 수가 같습니다.`,
      ask: `${josa(friend, '이')} 쓴 색종이는 몇 장인가요?`,
      same: '두 사람에게 남은 색종이 수가 같아요.',
    };
  }
  return pickOne([
    {
      text: `${josa(KID_CALL, '은')} 딱지를 어제 ${a}장, 오늘 ${b}장 모았고 ${josa(friend, '은')} 어제 ${c}장, 오늘 몇 장을 모았습니다. 두 사람이 모은 딱지 수는 같습니다.`,
      ask: `${josa(friend, '이')} 오늘 모은 딱지는 몇 장인가요?`,
      same: '두 사람이 모은 딱지 수가 같아요.',
    },
    {
      text: `무게가 모두 같은 구슬을 저울의 왼쪽에 빨간색 ${a}개와 파란색 ${b}개, 오른쪽에 빨간색 ${c}개와 파란색 몇 개를 올렸더니 저울이 어느 쪽으로도 기울지 않았습니다.`,
      ask: '오른쪽에 올린 파란색 구슬은 몇 개인가요?',
      same: '저울이 기울지 않았으니 양쪽의 구슬 수가 같아요.',
    },
    {
      text: `가 바구니에는 사과 ${a}개와 배 ${b}개가 있고 나 바구니에는 사과 ${c}개와 배 몇 개가 있습니다. 두 바구니에 든 과일 수는 같습니다.`,
      ask: '나 바구니에 든 배는 몇 개인가요?',
      same: '두 바구니에 든 과일 수가 같아요.',
    },
  ]);
}

interface Claim {
  text: string;
  sizes: Two; // of the left and the right side
}
const claim = (op: Op, left: Two, right: Two): Claim => ({
  text: `${expr(op, left)} = ${expr(op, right)}`,
  sizes: [calc(op, left), calc(op, right)],
});
// "28 + 11 = 39" for a side that is a calculation, "41" for a side that is one number
const sideText = (side: string, size: number) => (side.includes(' ') ? `${side} = ${size}` : side);
const inRange = (numbers: number[]) => Math.min(...numbers) > 1 && Math.max(...numbers) < 100;

function trueClaim(difficulty: Difficulty): Claim {
  const kind = pickOne(difficulty === 'hard' ? ['+', '-', '×'] : ['+', '+', 'whole', 'turned']);
  const { op, left, right } = pickPair(kind === '-' || kind === '×' ? kind : '+', difficulty);
  const size = calc(op, left);
  // 42 = 27 + 15 and 27 + 15 = 15 + 27 are correct too: "=" does not mean "write the result here"
  if (kind === 'whole') return { text: `${size} = ${expr(op, left)}`, sizes: [size, size] };
  if (kind === 'turned') return claim(op, left, [left[1], left[0]]);
  return claim(op, left, right);
}

function falseClaim(difficulty: Difficulty): Claim {
  for (;;) {
    const kind = pickOne(difficulty === 'hard' ? ['+', '-', '×'] : ['+', 'whole', 'misread']);
    const { op, left, right } = pickPair(kind === '-' || kind === '×' ? kind : '+', difficulty);
    const [a, b] = left;
    const size = calc(op, left);
    const k = right[0] - a;
    if (kind === 'whole') {
      return { text: `${size} = ${expr(op, [a, b + 1])}`, sizes: [size, size + 1] };
    }
    const wrong: Two =
      kind === 'misread'
        ? [size, randomInt(2, 9)] // the result right after "=", as in 8 + 5 = 13 + 4
        : kind === '+'
          ? [a + k, b + k]
          : kind === '-'
            ? [a + k, b - k]
            : [a + 2, b - 2]; // what keeps a sum does not keep a product
    if (inRange([...wrong, calc(op, wrong)]) && calc(op, wrong) !== size) {
      return claim(op, left, wrong);
    }
  }
}

// ---- 모양의 배열 ----

export type Cell = [row: number, col: number];
// Squares of the nth stage; every stage contains the one before
export type ShapeRule = (n: number) => Cell[];

const times = <T>(n: number, make: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => make(i));
const [UP, DOWN, LEFT, RIGHT]: Cell[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const DIAGONALS: Cell[] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

// One square, and arms that get one square longer at every stage
const arms =
  (...ways: Cell[]): ShapeRule =>
  (n) => [
    [0, 0],
    ...ways.flatMap(([r, c]) => times(n - 1, (i): Cell => [r * (i + 1), c * (i + 1)])),
  ];
// Rows of the same length, one column more at every stage
const columns =
  (rows: number, start: number): ShapeRule =>
  (n) =>
    times(rows * (n + start - 1), (i): Cell => [-(i % rows), Math.floor(i / rows)]);
// A floor with a wall at each end that gets higher
const cup =
  (width: number): ShapeRule =>
  (n) => [
    ...times(width, (c): Cell => [0, c]),
    ...times(n - 1, (i): Cell => [-1 - i, 0]),
    ...times(n - 1, (i): Cell => [-1 - i, width - 1]),
  ];
const stairs =
  (way: 1 | -1): ShapeRule =>
  (n) =>
    times(n, (c) => times(c + 1, (r): Cell => [-r, c * way])).flat();
// n rows of n + extra squares
const box =
  (extra: number): ShapeRule =>
  (n) =>
    times(n, (r) => times(n + extra, (c): Cell => [-r, c])).flat();
const pyramid: ShapeRule = (n) => times(n, (r) => times(2 * r + 1, (c): Cell => [r, c - r])).flat();

export const SHAPES = {
  corner: arms(UP, RIGHT),
  cross: arms(UP, DOWN, LEFT, RIGHT),
  stairs: stairs(1),
  square: box(0),
};

const STEADY: Record<'easy' | 'medium', ShapeRule[]> = {
  easy: [
    SHAPES.corner,
    arms(UP, LEFT),
    arms(DOWN, RIGHT),
    arms(LEFT, DOWN),
    arms(LEFT, UP, RIGHT),
    arms(LEFT, DOWN, RIGHT),
    columns(2, 1),
    columns(2, 2),
    columns(3, 1),
    cup(3),
    cup(4),
  ],
  medium: [
    SHAPES.cross,
    arms(...DIAGONALS),
    arms(LEFT, UP, RIGHT),
    arms(UP, RIGHT, DOWN),
    arms(UP, LEFT, DOWN),
    columns(3, 2),
    columns(4, 1),
    columns(4, 2),
    cup(3),
    cup(4),
    cup(5),
  ],
};
// Stages where the number of new squares grows as well
const GROWING: ShapeRule[] = [SHAPES.stairs, stairs(-1), SHAPES.square, box(1), pyramid];

export const ORDINALS = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째'];
const SHOWN = 4;

// Squares of stage 1, then how many each later stage adds: [1, 3, 3, 3]
export const additions = (rule: ShapeRule, n: number) =>
  times(n, (i) => rule(i + 1).length - (i ? rule(i).length : 0));

function shapeRuleSteps(rule: ShapeRule): Step[] {
  const [, ...added] = additions(rule, SHOWN);
  const counts = times(SHOWN, (i) => `${ORDINALS[i]} ${rule(i + 1).length}개`).join(', ');
  const more = added[1] - added[0];
  return [
    ['사각형의 수 세기', `${counts}예요.`],
    [
      '규칙 찾기',
      `바로 앞 모양보다 ${added.map((n) => `${n}개`).join(', ')} 늘어났어요.\n${
        more === 0
          ? `한 단계마다 사각형이 ${added[0]}개씩 늘어나는 규칙이에요.`
          : `늘어나는 수가 한 단계마다 ${more}개씩 많아지는 규칙이에요.`
      }`,
    ],
  ];
}
// "다섯째 10 + 3 = 13", "여섯째 13 + 3 = 16" on a line each, after what is added from stage to stage
function shapeSums(rule: ShapeRule, to: number) {
  const all = additions(rule, to);
  const steady = all[2] === all[1];
  const lead = steady
    ? `사각형을 ${all[1]}개씩 더해 가요.`
    : `늘어나는 수는 ${all[SHOWN - 1]}개 다음에 ${all
        .slice(SHOWN)
        .map((n) => `${n}개`)
        .join(', ')}로 이어져요.`;
  const sums = times(to - SHOWN, (i) => {
    const [before, after] = [rule(SHOWN + i).length, rule(SHOWN + i + 1).length];
    return `${ORDINALS[SHOWN + i]} ${before} + ${after - before} = ${after}`;
  });
  return [lead, ...sums].join('\n');
}

// ---- 계산식의 배열 ----

// "앞의 수는 10씩 커지고, 뒤의 수는 그대로예요.\n그래서 계산 결과는 10씩 커져요."
function trend(first: number, second: number, result: number) {
  const by = (delta: number) => `${Math.abs(delta)}씩 ${delta > 0 ? '커' : '작아'}`;
  return [
    first ? `앞의 수는 ${by(first)}지고, ` : '앞의 수는 그대로이고, ',
    second ? `뒤의 수는 ${by(second)}져요.\n` : '뒤의 수는 그대로예요.\n',
    result ? `그래서 계산 결과는 ${by(result)}져요.` : '그래서 계산 결과는 항상 같아요.',
  ].join('');
}

interface Rows {
  op: Op;
  start: Two;
  delta: Two;
}
const row = ({ start, delta }: Rows, i: number): Two => [
  start[0] + delta[0] * i,
  start[1] + delta[1] * i,
];

const EASY_ROWS: (() => Rows)[] = [
  () => ({
    op: '+',
    start: [randomInt(11, 39), randomInt(11, 49)],
    delta: pickOne<Two>([
      [10, 0],
      [0, 10],
      [10, 10],
      [10, -10],
      [-10, 10],
      [20, 0],
    ]),
  }),
  () => ({
    op: '-',
    start: [randomInt(45, 69), randomInt(11, 24)],
    delta: pickOne<Two>([
      [10, 10],
      [10, 0],
      [0, 10],
    ]),
  }),
];
const MEDIUM_ROWS: (() => Rows)[] = [
  () => ({
    op: '+',
    start: [randomInt(11, 39), randomInt(35, 59)],
    delta: pickOne<Two>([
      [20, -10],
      [11, 11],
      [5, 10],
      [20, 10],
    ]),
  }),
  () => ({
    op: '-',
    start: [randomInt(65, 99), randomInt(11, 24)],
    delta: pickOne<Two>([
      [20, 10],
      [10, 20],
      [20, 20],
      [11, 11],
    ]),
  }),
  () => ({ op: '×', start: [pickOne([11, 12, 15, 20, 25]), randomInt(2, 4)], delta: [0, 1] }),
  () => ({ op: '×', start: [10, randomInt(2, 5)], delta: [10, 0] }),
  () => {
    const [divisor, quotient] = [randomInt(2, 5), randomInt(3, 9)];
    return {
      op: '÷',
      start: [divisor * quotient, divisor],
      delta: [divisor * quotient, divisor],
    };
  },
];

interface CalcRows {
  shown: string[]; // three rows, then the row with □
  answer: number;
  rule: string;
  last: string;
  // The row with □ is not the one right after the third row
  skipped?: boolean;
  hint?: string;
}
// "54에 10을 더해요. 54 + 10 = 64" or "36에서 10을 빼요. 36 - 10 = 26"
const moveBy = (from: number, step: number) =>
  step > 0
    ? `${from}에 ${josa(step, '을')} 더해요. ${from} + ${step} = ${from + step}`
    : `${from}에서 ${josa(-step, '을')} 빼요. ${from} - ${-step} = ${from + step}`;

function rowsArray(kinds: (() => Rows)[]): CalcRows {
  for (;;) {
    const rows = pickOne(kinds)();
    const all = times(4, (i) => row(rows, i));
    const sizes = all.map((r) => calc(rows.op, r));
    const change = sizes[1] - sizes[0];
    // A number that stays the same is printed three times already, so □ stands for one that changes
    const askResult = change !== 0 && (rows.delta[1] === 0 || Math.random() < 0.7);
    const [a, b] = all[3];
    const answer = askResult ? sizes[3] : b;
    const seen = [...all.slice(0, 3).flat(), ...sizes.slice(0, 3), a, askResult ? b : sizes[3]];
    const numbers = [...all.flat(), ...sizes];
    if (Math.min(...numbers) < 2 || Math.max(...numbers) > 200 || seen.includes(answer)) continue;
    const step = askResult ? change : rows.delta[1];
    const before = askResult ? sizes[2] : all[2][1];
    // Both numbers of a division grow, but the quotient stays because they grow by the same factor
    const texts =
      rows.op === '÷'
        ? {
            rule: '첫째 식과 비교하면 나누어지는 수와 나누는 수가 똑같이 2배, 3배, 4배가 돼요.\n그래서 몫은 항상 같아요.',
            last: `넷째 식에서는 나누는 수도 첫째 식의 4배예요. ${rows.start[1]} × 4 = ${answer}`,
          }
        : {
            rule: trend(...rows.delta, change),
            last: `${askResult ? '계산 결과는' : '뒤의 수는'} ${Math.abs(step)}씩 ${step > 0 ? '커지니까' : '작아지니까'} ${moveBy(before, step)}`,
          };
    return {
      shown: [
        ...times(3, (i) => `${expr(rows.op, all[i])} = ${sizes[i]}`),
        askResult ? `${expr(rows.op, all[3])} = □` : `${expr(rows.op, [a, '□'])} = ${sizes[3]}`,
      ],
      answer,
      ...texts,
    };
  }
}

// 1 × 48, 2 × 24, 4 × 12, 8 × 6: one number doubles, the other halves
const HALVES: Two[] = [
  [1, 24],
  [1, 40],
  [1, 48],
  [1, 56],
  [1, 80],
  [3, 16],
  [3, 32],
  [3, 40],
  [5, 24],
  [5, 32],
];

const plus = (numbers: number[]) => numbers.join(' + ');
const sum = (numbers: number[]) => numbers.reduce((s, n) => s + n, 0);

// Sums that get longer in a regular way. The row with □ is the next one, or a far one that skips rows.
function sumArray(far: boolean): CalcRows {
  const kind = pickOne(['mirror', 'odd', 'even', 'next'] as const);
  if (kind === 'next') {
    const count = far ? 5 : 3;
    const from = randomInt(1, far ? 10 : 12);
    const all = times(4, (i) => times(count, (k) => from + i + k));
    const [before, answer] = [sum(all[2]), sum(all[3])];
    return {
      shown: all.map((r, i) => `${plus(r)} = ${i < 3 ? sum(r) : '□'}`),
      answer,
      rule: `더하는 수 ${count}개가 모두 1씩 커져요.\n그래서 계산 결과는 ${count}씩 커져요.`,
      last: `계산 결과는 ${count}씩 커지니까 ${moveBy(before, count)}`,
    };
  }
  const make = (n: number) =>
    kind === 'mirror'
      ? [...times(n, (i) => i + 1), ...times(n - 1, (i) => n - 1 - i)]
      : times(n, (i) => 2 * i + (kind === 'odd' ? 1 : 2));
  // 1 + 3 + 5 = 3 × 3 and 2 + 4 + 6 = 3 × 4
  const product = (n: number) => {
    const other = kind === 'even' ? n + 1 : n;
    return `${n} × ${other} = ${n * other}`;
  };
  // A sum of odd or even numbers stays short enough to go on to the ninth row
  const target = far ? randomInt(6, kind === 'mirror' ? 7 : 9) : 5;
  const all = [2, 3, 4, target].map(make);
  const numbers = kind === 'odd' ? '홀수' : '짝수';
  const results = `계산 결과는 ${[2, 3, 4].map(product).join(', ')}${copula(kind === 'even' ? 20 : 16)}.`;
  return {
    shown: all.map((r, i) => `${plus(r)} = ${i < 3 ? sum(r) : '□'}`),
    answer: sum(all[3]),
    skipped: far,
    hint:
      kind === 'mirror'
        ? '식마다 한가운데 수가 얼마인지 보고, 계산 결과와 어떤 관계가 있는지 찾아보세요.'
        : '식마다 더하는 수가 몇 개인지 세어 보고, 계산 결과와 어떤 관계가 있는지 찾아보세요.',
    rule:
      kind === 'mirror'
        ? `한가운데 수가 2, 3, 4로 커져요.\n${results}\n계산 결과는 한가운데 수를 두 번 곱한 수와 같아요.`
        : `${kind === 'odd' ? 1 : 2}부터 ${josa(numbers, '을')} 2개, 3개, 4개 더했어요.\n${results}\n계산 결과는 ${
            kind === 'odd'
              ? '더한 개수를 두 번 곱한 수와 같아요.'
              : '더한 개수에 그보다 1만큼 큰 수를 곱한 수와 같아요.'
          }`,
    last: `□가 있는 식은 ${
      kind === 'mirror'
        ? `한가운데 수가 ${is(target)}.`
        : `${josa(numbers, '을')} ${target}개 더했어요.`
    } ${product(target)}`,
  };
}

function calcArray(difficulty: Difficulty): CalcRows {
  if (difficulty === 'easy') return rowsArray(EASY_ROWS);
  if (difficulty === 'hard') return sumArray(true);
  const kind = Math.random();
  if (kind < 0.6) return rowsArray(MEDIUM_ROWS);
  if (kind < 0.8) return sumArray(false);
  const [a, b] = pickOne(HALVES);
  const answer = b / 8;
  return {
    shown: times(4, (i) => `${a * 2 ** i} × ${i < 3 ? b / 2 ** i : '□'} = ${a * b}`),
    answer,
    rule: '앞의 수는 2배씩 커지고, 뒤의 수는 2로 나눈 수가 돼요.\n그래서 계산 결과는 항상 같아요.',
    last: `뒤의 수 ${josa(b / 4, '을')} 2로 나눠요. ${b / 4} ÷ 2 = ${answer}`,
  };
}

// Products whose digits show the rule at a glance: 37 × 3 = 111, 37 × 6 = 222
const TABLES = [
  {
    a: 37,
    step: 3,
    most: 9,
    from: 1,
    look: '계산 결과는 111씩 커져요.\n계산 결과는 모두 같은 숫자가 세 번 나오는 수예요.',
  },
  { a: 25, step: 4, most: 9, from: 1, look: '계산 결과는 100씩 커져요.' },
  {
    a: 99,
    step: 1,
    most: 9,
    from: 2,
    look: '계산 결과의 백의 자리 숫자는 1씩 커져요.\n십의 자리 숫자는 항상 9이고, 일의 자리 숫자는 1씩 작아져요.',
  },
];

// Rows of ever longer numbers. They are far too long to work out, so only the look of the next result is asked.
interface DigitRule {
  rows: [string, string][];
  next: [string, string];
  look: string;
  build: string; // how the next result is written down from the rule
  count?: number; // a digit to count in the next result
  middle?: boolean; // the digit in the middle can be asked as well
}
const repeat = (digit: number, n: number) => String(digit).repeat(n);
const REPEATED: Two[] = [
  [3, 4],
  [3, 5],
  [3, 7],
  [6, 4],
  [6, 7],
  ...times(8, (i): Two => [9, i + 2]),
];

function digitRule(): DigitRule {
  const kind = pickOne(['ones', 'nines', 'sixes', 'repeat', 'repeat', 'repeat'] as const);
  if (kind === 'ones') {
    return {
      rows: [2, 3, 4].map((n) => [repeat(1, n), repeat(1, n)]),
      next: [repeat(1, 5), repeat(1, 5)],
      look: '1이 2개, 3개, 4개일 때 계산 결과의 한가운데 숫자는 2, 3, 4예요.\n숫자가 1부터 한가운데 숫자까지 커졌다가 다시 1까지 작아져요.',
      build: '1이 5개이니까 1부터 5까지 커졌다가 다시 1까지 작아지게 써요.',
      middle: true,
    };
  }
  if (kind === 'nines') {
    return {
      rows: [1, 2, 3].map((n) => [repeat(9, n), repeat(9, n)]),
      next: [repeat(9, 4), repeat(9, 4)],
      look: '9가 한 개씩 늘어날 때마다 계산 결과에 9와 0이 한 개씩 더 들어가요.\n그래서 계산 결과는 2자리씩 늘어나요.',
      build: '998001에 9와 0을 한 개씩 더 넣어요.',
      count: 0,
    };
  }
  if (kind === 'sixes') {
    return {
      rows: [1, 2, 3].map((n) => [repeat(6, n), `${repeat(6, n - 1)}7`]),
      next: [repeat(6, 4), '6667'],
      look: '6이 한 개씩 늘어날 때마다 계산 결과에 4와 2가 한 개씩 더 들어가요.\n그래서 계산 결과는 2자리씩 늘어나요.',
      build: '444222에 4와 2를 한 개씩 더 넣어요.',
      count: 4,
    };
  }
  const [digit, by] = pickOne(REPEATED);
  // The digit that fills the middle: 24, 264, 2664
  const filler = Number(String(Number(repeat(digit, 2)) * by)[1]);
  return {
    rows: [1, 2, 3].map((n) => [repeat(digit, n), String(by)]),
    next: [repeat(digit, 4), String(by)],
    look: `곱해지는 수에 ${josa(digit, '이')} 한 개씩 늘어나요.\n그때마다 계산 결과의 가운데에 ${josa(filler, '이')} 한 개씩 더 들어가요.`,
    build: `${Number(repeat(digit, 3)) * by}의 가운데에 ${josa(filler, '을')} 한 개 더 넣어요.`,
    count: filler,
  };
}

// ---- 문제 ----

const TYPES = {
  easy: ['story', 'fill', 'meaning', 'judge', 'numbers', 'shape', 'calc'],
  medium: [
    'story',
    'fill',
    'find',
    'fix',
    'meaning',
    'numbers',
    'table',
    'shape',
    'shape_expr',
    'calc',
    'calc_next',
  ],
  hard: [
    'fill',
    'fix',
    'judge',
    'numbers',
    'table',
    'shape',
    'shape_expr',
    'calc',
    'calc_table',
    'calc_digits',
  ],
} as const;

const NOT_A_SIGNAL: Step = [
  '등호의 뜻',
  '등호(=)는 답을 쓰라는 표시가 아니라 왼쪽과 오른쪽의 크기가 같다는 표시예요.',
];

export function generateRelationsProblem(difficulty: Difficulty): Problem {
  const id = `rl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'relations' as const, difficulty, answerType: 'number' as const };

  if (type === 'story') {
    const pair = pickPair(
      difficulty === 'easy' ? '+' : pickOne(['+', '-', '×'] as const),
      difficulty,
    );
    const { text, ask, same } = story(pair);
    const equation = pairText(pair, 3);
    return {
      ...base,
      subtopic: '크기가 같은 두 양을 식으로 나타내기',
      // Easy gives the equation, medium leaves writing it to the child
      question:
        difficulty === 'easy'
          ? `${text} 두 양의 관계를 ${keep(equation)}로 나타낼 때, ${ask}`
          : `${text} ${ask}`,
      hint: '크기가 같은 두 양을 등호(=)의 왼쪽과 오른쪽에 하나씩 쓰고, 모르는 수는 □로 나타내 보세요.',
      correctAnswer: pair.right[1],
      explanations: steps(
        ['등호를 사용하여 식으로 나타내기', `${same}\n모르는 수를 □라고 하면 ${equation}`],
        ...solveEqual(pair, 3),
      ),
    };
  }

  if (type === 'fill' && difficulty === 'hard' && Math.random() < 0.3) {
    const [a, b, c] = [randomInt(15, 45), randomInt(11, 35), randomInt(3, 9)];
    // The number that both sides share is dropped, and □ stands for the sum of the other two
    const [same, rest, right] = pickOne<[number, Two, string]>([
      [a, [b, c], `${a} + □`],
      [c, [a, b], `□ + ${c}`],
    ]);
    const answer = sum(rest);
    if (![a, b, c].includes(answer)) {
      return {
        ...base,
        subtopic: '등호가 있는 식 완성하기',
        question: `□ 안에 알맞은 수를 구하세요.  ${keep(`${a} + ${b} + ${c} = ${right}`)}`,
        hint: '등호(=)의 양쪽에 똑같이 들어 있는 수를 먼저 찾아보세요.',
        correctAnswer: answer,
        explanations: steps(
          [
            '양쪽에 똑같이 있는 수 찾기',
            `등호의 왼쪽과 오른쪽에 ${josa(same, '이')} 똑같이 있어요.`,
          ],
          [
            '남은 수 비교하기',
            `똑같은 ${josa(same, '을')} 빼고 보면 왼쪽에는 ${expr('+', rest)}, 오른쪽에는 □가 남아요.\n이 둘의 크기가 같아야 해요.`,
          ],
          ['□ 안의 수 구하기', `${expr('+', rest)} = ${answer}\n□ 안에 알맞은 수는 ${is(answer)}.`],
        ),
      };
    }
  }

  if (type === 'fill') {
    const op =
      difficulty === 'easy'
        ? '+'
        : pickOne(difficulty === 'medium' ? (['+', '-'] as const) : (['+', '-', '×'] as const));
    const pair = pickPair(op, difficulty);
    // Easy keeps □ on the right, hard puts it on the left more often
    const hidden = pickOne(
      difficulty === 'easy' ? [2, 3] : difficulty === 'medium' ? [1, 2, 3] : [0, 0, 1, 2],
    );
    return {
      ...base,
      subtopic: '등호가 있는 식 완성하기',
      question: `□ 안에 알맞은 수를 구하세요.  ${keep(pairText(pair, hidden))}`,
      hint: EQUAL_HINT[op],
      correctAnswer: [...pair.left, ...pair.right][hidden],
      explanations: steps(...solveEqual(pair, hidden)),
    };
  }

  if (type === 'meaning') {
    const op = difficulty === 'easy' ? '+' : pickOne(['+', '-'] as const);
    const { left, right } = pickPair(op, difficulty);
    const size = calc(op, left);
    const [answer, other] = right;
    const hint =
      '등호(=)의 왼쪽과 오른쪽을 저울의 양쪽 접시라고 생각하고, 두 쪽의 크기가 같아지는 수를 찾아보세요.';
    if (difficulty === 'easy' && Math.random() < 0.4) {
      const [a, b] = left;
      return {
        ...base,
        subtopic: '등호의 뜻 알기',
        question: `등호(=)의 왼쪽에 수가 하나만 있어도 양쪽의 크기는 같습니다. □ 안에 알맞은 수를 구하세요.  ${keep(`${size} = ${a} + □`)}`,
        hint,
        correctAnswer: b,
        explanations: steps(
          NOT_A_SIGNAL,
          [
            '양쪽의 크기 비교하기',
            `왼쪽은 ${is(size)}.\n그러니까 오른쪽 ${a} + □도 ${josa(size, '이')} 되어야 해요.`,
          ],
          [
            '□ 안의 수 구하기',
            `${a}에 □를 더해서 ${josa(size, '이')} 되니까 ${size}에서 ${josa(a, '을')} 빼요. ${size} - ${a} = ${b}\n□ 안에 알맞은 수는 ${is(b)}.`,
          ],
        ),
      };
    }
    return {
      ...base,
      subtopic: '등호의 뜻 알기',
      question: `${josa(pickOne(FRIENDS), '은')} ${keep(`${expr(op, left)} = ${expr(op, ['□', other])}`)}의 □에 왼쪽을 계산한 ${josa(size, '을')} 썼습니다. 등호(=)의 뜻에 맞게 고치면 □ 안에 알맞은 수는 얼마인가요?`,
      hint,
      correctAnswer: answer,
      explanations: steps(
        NOT_A_SIGNAL,
        [
          '양쪽의 크기 비교하기',
          `왼쪽을 계산하면 ${expr(op, left)} = ${is(size)}.\n그러니까 오른쪽 ${expr(op, ['□', other])}도 ${josa(size, '이')} 되어야 해요.`,
        ],
        [
          '□ 안의 수 구하기',
          `${
            op === '+'
              ? `□에 ${josa(other, '을')} 더해서 ${josa(size, '이')} 되니까 ${size}에서 ${josa(other, '을')} 빼요. ${size} - ${other} = ${answer}`
              : `□에서 ${josa(other, '을')} 빼서 ${josa(size, '이')} 되니까 ${size}에 ${josa(other, '을')} 더해요. ${size} + ${other} = ${answer}`
          }\n□ 안에 알맞은 수는 ${is(answer)}.`,
        ],
      ),
    };
  }

  if (type === 'judge') {
    const wantTrue = Math.random() < 0.5;
    const [one, two] = wantTrue ? [trueClaim, falseClaim] : [falseClaim, trueClaim];
    const wanted = one(difficulty);
    const others: Claim[] = [];
    while (others.length < 2) {
      const next = two(difficulty);
      if (![wanted, ...others].some((c) => c.text === next.text)) others.push(next);
    }
    const options = shuffle([wanted, ...others]);
    const number = options.indexOf(wanted) + 1;
    const name = wantTrue ? '옳은 식' : '옳지 않은 식';
    return {
      ...base,
      subtopic: '옳은 식인지 판단하기',
      question: `등호(=)를 사용한 식 중에서 ${josa(name, '은')} 몇 번인가요?${choices(options.map((c) => c.text))}`,
      hint: '등호(=)의 왼쪽과 오른쪽의 크기를 비교해 보세요. 등호 바로 뒤에 계산 결과가 없어도 양쪽의 크기가 같으면 옳은 식이에요.',
      correctAnswer: number,
      explanations: steps(
        NOT_A_SIGNAL,
        [
          '양쪽의 크기 비교하기',
          options
            .map(({ text, sizes: [l, r] }, i) => {
              const [left, right] = text.split(' = ');
              return `${MARKS[i]} 왼쪽 ${sideText(left, l)}, 오른쪽 ${josa(sideText(right, r), '으로')} ${l === r ? '같아요' : '달라요'}.`;
            })
            .join('\n'),
        ],
        ['번호 찾기', `${josa(name, '은')} ${number}번이에요.`],
      ),
    };
  }

  if (type === 'find') {
    const op = pickOne(['+', '-'] as const);
    for (;;) {
      const { left, right } = pickPair(op, difficulty);
      const [a, b] = left;
      const [j, k] = [randomInt(1, 5), randomInt(1, 5)];
      // Both numbers moved the way that does not keep the size
      const wrong: Two[] =
        op === '+'
          ? [
              [a + j, b + j],
              [a - k, b - k],
            ]
          : [
              [a + j, b - j],
              [a - k, b + k],
            ];
      if (!wrong.every((w) => inRange([...w, calc(op, w)]))) continue;
      const options = shuffle([right, ...wrong]);
      const number = options.indexOf(right) + 1;
      const target = expr(op, left);
      const gap = right[0] - a;
      const moved = (by: number) => `${Math.abs(by)}만큼 ${by > 0 ? '커지고' : '작아지고'}`;
      const movedTo = (by: number) => `${Math.abs(by)}만큼 ${by > 0 ? '커졌어요' : '작아졌어요'}`;
      const reason =
        op === '+'
          ? `한 수가 ${gap > 0 ? '커진 만큼 다른 수가 작아졌으니' : '작아진 만큼 다른 수가 커졌으니'} 더한 값이 같아요.`
          : `두 수가 똑같이 ${gap > 0 ? '커졌으니' : '작아졌으니'} 뺀 값이 같아요.`;
      return {
        ...base,
        subtopic: '크기가 같은 두 양 찾기',
        question: `${josa(keep(target), '과')} 등호(=)로 이을 수 있는 것은 몇 번인가요?${choices(options.map((o) => expr(op, o)))}`,
        hint: '계산하지 않고도 알 수 있어요. 앞의 수와 뒤의 수가 각각 얼마나 커지고 작아졌는지 비교해 보세요.',
        correctAnswer: number,
        explanations: steps(
          [
            '크기가 같아지는 경우',
            op === '+'
              ? '덧셈에서는 한 수가 커진 만큼 다른 수가 작아지면 계산한 값이 같아요.'
              : '뺄셈에서는 두 수가 똑같이 커지거나 똑같이 작아지면 계산한 값이 같아요.',
          ],
          [
            '두 수 비교하기',
            `${josa(target, '과')} ${josa(expr(op, right), '을')} 비교해요.\n앞의 수는 ${moved(gap)}, 뒤의 수${op === '+' ? '는' : '도'} ${movedTo(right[1] - b)}.\n${reason}`,
          ],
          ['번호 찾기', `${target} = ${expr(op, right)}\n알맞은 것은 ${number}번이에요.`],
        ),
      };
    }
  }

  if (type === 'fix') {
    const op = difficulty === 'medium' ? '+' : pickOne(['-', '-', '+'] as const);
    for (;;) {
      const pair = pickPair(op, difficulty);
      const [a, b] = pair.left;
      const [c, answer] = pair.right;
      // The second number was moved the wrong way
      const wrong = op === '+' ? b + (c - a) : b - (c - a);
      const sides = [wrong, calc(op, [c, wrong])];
      if (!inRange(sides) || [a, b, c].includes(wrong)) continue;
      return {
        ...base,
        subtopic: '옳지 않은 식 고치기',
        question: `${josa(keep(`${expr(op, [a, b])} = ${expr(op, [c, wrong])}`), '은')} 옳지 않은 식입니다. 옳은 식이 되려면 ${wrong} 대신 어떤 수를 써야 하나요?`,
        hint: EQUAL_HINT[op],
        correctAnswer: answer,
        explanations: steps(
          [
            '옳지 않은 까닭',
            `왼쪽은 ${expr(op, [a, b])} = ${calc(op, [a, b])}, 오른쪽은 ${expr(op, [c, wrong])} = ${josa(sides[1], '으로')} 크기가 달라요.`,
          ],
          ['□로 나타내기', `${wrong} 대신 쓸 수를 □라고 하면 ${pairText(pair, 3)}`],
          ...solveEqual(pair, 3).slice(0, 3),
          [
            '옳은 식 쓰기',
            `옳은 식은 ${expr(op, [a, b])} = ${expr(op, [c, answer])}${copula(answer)}.\n${wrong} 대신 ${josa(answer, '을')} 써야 해요.`,
          ],
        ),
      };
    }
  }

  if (type === 'numbers') {
    const { shown, answer, hint, solution } = numberArray(difficulty);
    return {
      ...base,
      subtopic: '수의 배열에서 규칙 찾기',
      question: `수의 배열에서 규칙을 찾아 □ 안에 알맞은 수를 구하세요.  ${keep(shown.join(', '))}`,
      hint,
      correctAnswer: answer,
      explanations: steps(...solution),
    };
  }

  if (type === 'table') {
    const [right, down] = [randomInt(2, 9), pickOne([10, 20, 30])];
    const start = randomInt(11, 40);
    const rule = `오른쪽으로 한 칸 갈 때마다 ${right}씩 커지고, 아래쪽으로 한 칸 갈 때마다 ${down}씩 커지는 수 배열표가 있습니다.`;
    const hint =
      '수 배열표에서 한 칸씩 옮겨 가며 수가 얼마나 커지거나 작아지는지 차례로 생각해 보세요.';
    const form = pickOne(
      difficulty === 'medium'
        ? (['walk', 'diagonal'] as const)
        : (['back', 'rows', 'rows'] as const),
    );
    if (form === 'diagonal' || form === 'back') {
      const back = form === 'back';
      const answer = back ? down - right : down + right;
      return {
        ...base,
        subtopic: '수 배열표에서 규칙 찾기',
        question: `${rule} ${back ? '왼쪽 아래(↙)' : '오른쪽 아래(↘)'} 방향으로 한 칸 갈 때마다 수는 얼마씩 커지나요?`,
        hint,
        correctAnswer: answer,
        explanations: steps(
          [
            '옮겨 가는 칸 살펴보기',
            back
              ? '왼쪽 아래로 한 칸 가는 것은 아래쪽으로 한 칸, 왼쪽으로 한 칸 가는 것과 같아요.'
              : '오른쪽 아래로 한 칸 가는 것은 아래쪽으로 한 칸, 오른쪽으로 한 칸 가는 것과 같아요.',
          ],
          [
            '수가 바뀌는 크기 알아보기',
            back
              ? `아래쪽으로 한 칸 가면 ${down}만큼 커져요.\n왼쪽은 오른쪽과 반대 방향이라서 한 칸 가면 ${right}만큼 작아져요.`
              : `아래쪽으로 한 칸 가면 ${down}만큼 커지고, 오른쪽으로 한 칸 가면 ${right}만큼 더 커져요.`,
          ],
          [
            '답 구하기',
            `${down} ${back ? '-' : '+'} ${right} = ${answer}\n한 칸 갈 때마다 ${answer}씩 커져요.`,
          ],
        ),
      };
    }
    const below = randomInt(1, form === 'walk' ? 2 : 3);
    const along = form === 'walk' ? randomInt(1, 3) : 4;
    // The numbers passed on the way right, then on the way down
    const line = times(along + 1, (i) => start + right * i);
    const column = times(below + 1, (i) => line[along] + down * i);
    const answer = column[below];
    const place = form === 'walk' ? '도착한 칸의' : `${ORDINALS[below]} 줄의 다섯째`;
    return {
      ...base,
      subtopic: '수 배열표에서 규칙 찾기',
      question:
        form === 'walk'
          ? `${rule} ${start}에서 오른쪽으로 ${along}칸, 아래쪽으로 ${below}칸 간 칸의 수는 얼마인가요?`
          : `수 배열표의 첫째 줄은 ${line.slice(0, 4).join(', ')}, …이고, 아래쪽으로 한 칸 갈 때마다 ${down}씩 커집니다. ${ORDINALS[below]} 줄의 다섯째 수는 얼마인가요?`,
      hint,
      correctAnswer: answer,
      explanations:
        form === 'walk'
          ? steps(
              [
                '오른쪽으로 가기',
                `오른쪽으로 한 칸 갈 때마다 ${right}씩 커져요.\n${along}칸 가면 ${line.join(' → ')}`,
              ],
              [
                '아래쪽으로 가기',
                `아래쪽으로 한 칸 갈 때마다 ${down}씩 커져요.\n${below}칸 가면 ${column.join(' → ')}`,
              ],
              ['답 구하기', `${place} 수는 ${is(answer)}.`],
            )
          : steps(
              [
                '첫째 줄의 규칙 찾기',
                `${line[1]} - ${line[0]} = ${right}, ${line[2]} - ${line[1]} = ${right}${copula(right)}.\n첫째 줄은 오른쪽으로 갈수록 ${right}씩 커져요.`,
              ],
              [
                '첫째 줄의 다섯째 수 구하기',
                `넷째 수 ${line[3]}에 ${josa(right, '을')} 더해요. ${line[3]} + ${right} = ${line[4]}`,
              ],
              [
                '아래쪽으로 가기',
                `${ORDINALS[below]} 줄은 첫째 줄에서 아래쪽으로 ${below}칸이에요.\n${down}씩 커지니까 ${column.join(' → ')}`,
              ],
              ['답 구하기', `${place} 수는 ${is(answer)}.`],
            ),
    };
  }

  if (type === 'shape' || type === 'shape_expr') {
    const growing = difficulty === 'hard' && (type === 'shape_expr' || Math.random() < 0.7);
    const rule = pickOne(growing ? GROWING : STEADY[difficulty === 'easy' ? 'easy' : 'medium']);
    const picture = (withNext: boolean): ProblemVisual => ({
      kind: 'shape-pattern',
      stages: [...times(SHOWN, (i) => rule(i + 1)), ...(withNext ? [[]] : [])],
    });
    const hint =
      '모양이 한 단계 바뀔 때마다 사각형이 어디에 몇 개씩 늘어나는지 그림에서 찾아보세요.';
    const look = shapeRuleSteps(rule);

    if (type === 'shape_expr') {
      const target = pickOne([5, 6]);
      const terms = additions(rule, target);
      const count = sum(terms);
      const [first, second] = terms;
      const wrong = [
        terms.slice(0, -1),
        additions(rule, target + 1),
        [first, ...times(target - 1, () => second + 1)],
        [first, ...times(target - 1, () => second - 1)],
      ].filter((t) => sum(t) !== count && Math.min(...t) > 0);
      const options = shuffle([terms, ...shuffle(wrong).slice(0, 2)]);
      const number = options.indexOf(terms) + 1;
      return {
        ...base,
        subtopic: '모양의 규칙을 식으로 나타내기',
        question: `모양의 배열에서 규칙을 찾아 ${ORDINALS[target - 1]} 모양의 사각형 수를 식으로 바르게 나타낸 것은 몇 번인가요?${choices(options.map(plus))}`,
        visual: picture(target === 5),
        hint,
        correctAnswer: number,
        explanations: steps(
          ...look,
          [
            '식으로 나타내기',
            `${ORDINALS[target - 1]} 모양은 첫째 모양에서 ${target - 1}번 늘어난 모양이에요.\n첫째 모양의 ${first}개에 늘어난 수를 차례로 더하면 ${plus(terms)}`,
          ],
          ['번호 찾기', `알맞은 식은 ${number}번이에요.`],
        ),
      };
    }

    const form =
      difficulty === 'easy'
        ? pickOne(['next', 'next', 'more'] as const)
        : difficulty === 'hard' && (!growing || Math.random() < 0.35)
          ? 'which'
          : 'next';
    if (form === 'more') {
      const more = rule(5).length - rule(4).length;
      return {
        ...base,
        subtopic: '모양의 배열에서 규칙 찾기',
        question:
          '모양의 배열에서 규칙을 찾아보세요. 다섯째 모양은 넷째 모양보다 사각형이 몇 개 더 많은가요?',
        visual: picture(true),
        hint,
        correctAnswer: more,
        explanations: steps(...look, [
          '답 구하기',
          `다섯째 모양도 같은 규칙으로 늘어나요.\n다섯째 모양은 넷째 모양보다 ${more}개 더 많아요.`,
        ]),
      };
    }
    if (form === 'which') {
      const target = randomInt(6, growing ? 7 : 8);
      const count = rule(target).length;
      return {
        ...base,
        subtopic: '모양의 배열에서 규칙 찾기',
        question: `모양의 배열에서 규칙을 찾아보세요. 같은 규칙으로 계속 이어질 때 사각형이 ${count}개인 모양은 몇 번째인가요?`,
        visual: picture(false),
        hint,
        correctAnswer: target,
        explanations: steps(
          ...look,
          ['차례로 이어 보기', shapeSums(rule, target)],
          ['답 구하기', `사각형이 ${count}개인 모양은 ${target}번째예요.`],
        ),
      };
    }
    const target = difficulty === 'easy' ? 5 : pickOne(difficulty === 'medium' ? [6, 7] : [5, 6]);
    const count = rule(target).length;
    return {
      ...base,
      subtopic: '모양의 배열에서 규칙 찾기',
      question: `모양의 배열에서 규칙을 찾아보세요. ${ORDINALS[target - 1]} 모양을 만드는 데 필요한 사각형은 모두 몇 개인가요?`,
      visual: picture(target === 5),
      hint,
      correctAnswer: count,
      explanations: steps(
        ...look,
        ['차례로 이어 보기', shapeSums(rule, target)],
        ['답 구하기', `${ORDINALS[target - 1]} 모양의 사각형은 모두 ${count}개예요.`],
      ),
    };
  }

  if (type === 'calc') {
    const { shown, answer, rule, last, skipped, hint } = calcArray(difficulty);
    return {
      ...base,
      subtopic: '계산식의 배열에서 규칙 찾기',
      // "…" stands for the rows left out, so the row with □ is not taken for the next one
      question: `계산식의 배열에서 규칙을 찾아 □ 안에 알맞은 수를 구하세요.  ${list(shown.slice(0, 3))}, ${skipped ? '…, ' : ''}${keep(shown[3])}`,
      hint:
        hint ??
        '계산식을 차례로 보며 수가 어떻게 바뀌는지, 그때 계산 결과는 어떻게 바뀌는지 찾아보세요.',
      correctAnswer: answer,
      explanations: steps(
        ['규칙 찾기', rule],
        ['□ 안의 수 구하기', `${last}\n□ 안에 알맞은 수는 ${is(answer)}.`],
      ),
    };
  }

  if (type === 'calc_next') {
    for (;;) {
      const rows = pickOne([...EASY_ROWS, ...MEDIUM_ROWS.slice(0, 2)])();
      const at = (i: number, j: number): Two => [row(rows, i)[0], row(rows, j)[1]];
      const text = (r: Two) => `${expr(rows.op, r)} = ${calc(rows.op, r)}`;
      const shown = times(3, (i) => text(at(i, i)));
      const right = text(at(3, 3));
      const [da, db] = rows.delta;
      // Only one of the two numbers goes on, or one row is skipped
      const wrong = [
        ...(da ? [at(2, 3)] : [at(3, 5)]),
        ...(db ? [at(3, 2)] : [at(5, 3)]),
        at(4, 4),
      ];
      const numbers = [...wrong, at(3, 3), at(2, 2), at(0, 0)].flatMap((r) => [
        ...r,
        calc(rows.op, r),
      ]);
      const texts = [...new Set(wrong.map(text))].filter((t) => t !== right && !shown.includes(t));
      if (Math.min(...numbers) < 2 || Math.max(...numbers) > 200 || texts.length < 2) continue;
      const options = shuffle([right, ...shuffle(texts).slice(0, 2)]);
      const number = options.indexOf(right) + 1;
      const change = calc(rows.op, at(1, 1)) - calc(rows.op, at(0, 0));
      const [a, b] = at(2, 2);
      const goesOn = (name: string, from: number, step: number) =>
        step === 0
          ? `${name}는 그대로 ${from}`
          : `${name}는 ${from} ${step > 0 ? '+' : '-'} ${Math.abs(step)} = ${from + step}`;
      return {
        ...base,
        subtopic: '다음에 이어질 계산식 찾기',
        question: `계산식의 배열에서 규칙을 찾아보세요. ${list(shown)} 다음에 이어질 계산식은 몇 번인가요?${choices(options)}`,
        hint: '앞의 수, 뒤의 수, 계산 결과가 각각 어떻게 바뀌는지 따로따로 살펴보세요.',
        correctAnswer: number,
        explanations: steps(
          ['규칙 찾기', trend(da, db, change)],
          [
            '다음 계산식 찾기',
            `${goesOn('앞의 수', a, da)}\n${goesOn('뒤의 수', b, db)}\n그래서 다음 계산식은 ${right}`,
          ],
          ['번호 찾기', `알맞은 계산식은 ${number}번이에요.`],
        ),
      };
    }
  }

  if (type === 'calc_table') {
    const { a, step, most, from, look } = pickOne(TABLES);
    const ahead = randomInt(1, 2);
    const first = randomInt(from, most - 2 - ahead);
    const by = (i: number) => (first + i) * step;
    const at = 2 + ahead;
    const askResult = Math.random() < 0.5;
    const shown = times(3, (i) => `${a} × ${by(i)} = ${a * by(i)}`);
    const goal = askResult ? `${a} × ${by(at)} = □` : `${a} × □ = ${a * by(at)}`;
    const results = times(at + 1, (i) => a * by(i));
    return {
      ...base,
      subtopic: '곱셈식의 배열에서 규칙 찾기',
      question: `곱셈식의 배열에서 규칙을 찾아 □ 안에 알맞은 수를 구하세요.  ${list(shown)}, ${ahead > 1 ? '…, ' : ''}${keep(goal)}`,
      hint: '하나하나 계산하지 않아도 돼요. 곱하는 수가 몇씩 커지는지, 그때 계산 결과의 숫자가 어떻게 바뀌는지 찾아보세요.',
      correctAnswer: askResult ? a * by(at) : by(at),
      explanations: steps(
        ['규칙 찾기', `곱하는 수가 ${step}씩 커지면 ${look}`],
        [
          '차례로 이어 보기',
          `곱하는 수: ${times(at + 1, by).join(' → ')}\n계산 결과: ${results.join(' → ')}`,
        ],
        [
          '□ 안의 수 구하기',
          `${a} × ${by(at)} = ${a * by(at)}\n□ 안에 알맞은 수는 ${is(askResult ? a * by(at) : by(at))}.`,
        ],
      ),
    };
  }

  const { rows, next, look, build, count, middle } = digitRule();
  const result = String(Number(next[0]) * Number(next[1]));
  const nextText = keep(`${next[0]} × ${next[1]}`);
  const forms = [
    {
      ask: '계산 결과는 몇 자리 수인가요?',
      answer: result.length,
      last: `${josa(result, '은')} ${result.length}자리 수예요.`,
    },
  ];
  if (middle) {
    const digit = Number(result[(result.length - 1) / 2]);
    forms.push({
      ask: '계산 결과에서 한가운데 숫자는 얼마인가요?',
      answer: digit,
      last: `${result}의 한가운데 숫자는 ${is(digit)}.`,
    });
  }
  if (count !== undefined) {
    const found = [...result].filter((d) => d === String(count)).length;
    forms.push({
      ask: `계산 결과에 숫자 ${josa(count, '은')} 모두 몇 번 나오나요?`,
      answer: found,
      last: `${result}에 숫자 ${josa(count, '은')} 모두 ${found}번 나와요.`,
    });
  }
  const { ask, answer, last } = pickOne(forms);
  return {
    ...base,
    subtopic: '계산 결과 추측하기',
    question: `계산식의 배열에서 규칙을 찾아보세요. ${list(rows.map(([x, y]) => `${x} × ${y} = ${Number(x) * Number(y)}`))}입니다. 규칙에 따라 추측하면 ${nextText}의 ${ask}`,
    hint: '직접 계산하지 않아도 돼요. 곱해지는 수의 자리가 하나씩 늘어날 때 계산 결과의 모양이 어떻게 바뀌는지 살펴보세요.',
    correctAnswer: answer,
    explanations: steps(
      ['규칙 찾기', look],
      [
        '계산 결과 추측하기',
        `${build}\n${next[0]} × ${next[1]}의 계산 결과는 ${is(Number(result))}.`,
      ],
      ['답 구하기', last],
    ),
  };
}

// ---- 수의 배열 ----

const NUMBERS_HINT =
  '이웃한 두 수를 비교해 보세요. 얼마씩 커지거나 작아지는지, 몇 배가 되는지 살펴보면 돼요.';

// Steps for a list where every number comes from the one before by the same calculation
function listSteps(
  numbers: number[],
  hidden: number,
  op: Op,
  by: number,
  rule: string,
): { shown: (number | string)[]; answer: number; hint: string; solution: Step[] } {
  const answer = numbers[hidden];
  const before = numbers[hidden - 1];
  const sums = op === '+' || op === '-';
  // Two pairs of neighbours that are both printed show the rule: [calculation, its result]
  const seen = times(numbers.length - 1, (i) => i)
    .filter((i) => i !== hidden && i + 1 !== hidden)
    .slice(0, 2)
    .map((i): [string, number] => {
      const [one, two] = [numbers[i], numbers[i + 1]];
      return sums
        ? [`${Math.max(one, two)} - ${Math.min(one, two)}`, by]
        : [`${one} ${op} ${by}`, two];
    });
  const how = {
    '+': `${before}에 ${josa(by, '을')} 더해요`,
    '-': `${before}에서 ${josa(by, '을')} 빼요`,
    '×': `${before}에 ${josa(by, '을')} 곱해요`,
    '÷': `${josa(before, '을')} ${josa(by, '으로')} 나눠요`,
  }[op];
  const find = `□ 바로 앞의 수 ${how}. ${before} ${op} ${by} = ${answer}`;
  const said = `□ 안에 알맞은 수는 ${is(answer)}.`;
  const after = numbers[hidden + 1];
  return {
    shown: numbers.map((n, i) => (i === hidden ? '□' : n)),
    answer,
    hint: NUMBERS_HINT,
    solution: [
      [
        '규칙 찾기',
        `${sums ? '이웃한 두 수의 차를 구하면' : '이웃한 두 수를 비교하면'} ${seen
          .map(([text, result]) => `${text} = ${result}`)
          .join(', ')}${copula(seen[seen.length - 1][1])}.\n${rule}`,
      ],
      ...(after === undefined
        ? [['□ 안의 수 구하기', `${find}\n${said}`] as Step]
        : [
            ['□ 안의 수 구하기', find] as Step,
            // A number in the middle must also lead to the one after it
            [
              '뒤의 수로 확인하기',
              `${answer} ${op} ${by} = ${josa(after, '으로')} □ 뒤의 수와도 맞아요.\n${said}`,
            ] as Step,
          ]),
    ],
  };
}

function numberArray(difficulty: Difficulty) {
  if (difficulty === 'hard' && Math.random() < 0.6) {
    // The gap itself grows: 3, 4, 6, 9, 13. Five numbers are shown, so four gaps give the rule away.
    for (;;) {
      const [gap, more, way] = [randomInt(1, 5), randomInt(1, 3), pickOne([1, 1, -1])];
      const from = way > 0 ? randomInt(1, 20) : randomInt(60, 120);
      const numbers = [from];
      for (let i = 0; i < 5; i++) numbers.push(numbers[i] + way * (gap + more * i));
      if (numbers[5] < 2) continue;
      const gaps = times(4, (i) => gap + more * i);
      const next = gap + more * 4;
      const [before, answer] = numbers.slice(4);
      return {
        shown: numbers.map((n, i) => (i === 5 ? '□' : n)),
        answer,
        hint: '이웃한 두 수의 차를 차례로 적어 보세요. 차가 똑같지 않으면 그 차가 어떻게 바뀌는지 살펴보세요.',
        solution: [
          [
            '이웃한 두 수의 차 구하기',
            `이웃한 두 수의 차를 차례로 구하면 ${gaps.join(', ')}${copula(gaps[3])}.`,
          ],
          [
            '규칙 찾기',
            `차가 ${more}씩 커지는 규칙이에요. 다음 차는 ${gaps[3]} + ${more} = ${is(next)}.`,
          ],
          [
            '□ 안의 수 구하기',
            `${
              way > 0
                ? `수가 점점 커지니까 ${before}에 ${josa(next, '을')} 더해요. ${before} + ${next} = ${answer}`
                : `수가 점점 작아지니까 ${before}에서 ${josa(next, '을')} 빼요. ${before} - ${next} = ${answer}`
            }\n□ 안에 알맞은 수는 ${is(answer)}.`,
          ],
        ] as Step[],
      };
    }
  }

  if (difficulty !== 'easy' && (difficulty === 'hard' || Math.random() < 0.4)) {
    const f = difficulty === 'hard' ? pickOne([2, 3]) : 2;
    const from = f === 3 ? randomInt(1, 2) : randomInt(2, 6);
    const up = times(5, (i) => from * f ** i);
    const grows = Math.random() < 0.6;
    const numbers = grows ? up : up.reverse();
    // Hard may leave out a number in the middle
    const hidden = difficulty === 'hard' ? pickOne([2, 3, 4]) : 4;
    return listSteps(
      numbers,
      hidden,
      grows ? '×' : '÷',
      f,
      grows
        ? `앞의 수에 ${josa(f, '을')} 곱하면 바로 뒤의 수가 되는 규칙이에요.`
        : `앞의 수를 ${josa(f, '으로')} 나누면 바로 뒤의 수가 되는 규칙이에요.`,
    );
  }

  const easy = difficulty === 'easy';
  const gap = pickOne(easy ? [2, 3, 4, 5, 10, 20] : [4, 6, 7, 8, 9, 11, 12, 15]);
  const grows = Math.random() < 0.65;
  const count = easy ? 5 : 6;
  const from = grows ? randomInt(1, 40) : gap * (count - 1) + randomInt(2, 40);
  const numbers = times(count, (i) => from + (grows ? gap : -gap) * i);
  const hidden = easy ? 4 : pickOne([2, 3, 5]);
  return listSteps(
    numbers,
    hidden,
    grows ? '+' : '-',
    gap,
    `${gap}씩 ${grows ? '커지는' : '작아지는'} 규칙이에요.`,
  );
}
