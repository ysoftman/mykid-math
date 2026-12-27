import type { Difficulty, FigureShape, Problem } from '../../types/math';
import {
  because,
  copula,
  josa,
  pickOne,
  randomInt,
  type Step,
  shuffle,
  steps,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

type Point = [number, number];
type Draft = Pick<
  Problem,
  'subtopic' | 'question' | 'visual' | 'hint' | 'correctAnswer' | 'explanations'
>;

const NUMBERS = ['①', '②', '③'];
const CENTER: Point = [0, 0];

const deg = (n: number) => `${n}°`;
const degrees = (list: number[]) => list.map(deg).join(', ');
const sum = (list: number[]) => list.reduce((total, n) => total + n, 0);
const multipleOf = (step: number, min: number, max: number) =>
  randomInt(Math.ceil(min / step), Math.floor(max / step)) * step;
const round = (n: number) => Math.round(n * 1e4) / 1e4;
// The point at this distance from the origin, in the direction turned counterclockwise from the right
const polar = (direction: number, length = 1): Point => {
  const angle = (direction * Math.PI) / 180;
  return [round(length * Math.cos(angle)), round(length * Math.sin(angle))];
};
const figure = (...shapes: FigureShape[]): Problem['visual'] => ({ kind: 'figure', shapes });
const mirrored = (points: Point[]) => points.map(([x, y]): Point => [round(-x), y]);

// An angle that opens upward, turned at random between the two level positions
function angleShape(size: number, length = 1): FigureShape {
  const turn = multipleOf(10, 0, 180 - size);
  return {
    open: true,
    points: [polar(turn + size, length), CENTER, polar(turn, length)],
  };
}

// Angles next to each other around one point, from the first direction clockwise. The path comes back to the
// point after every side, so each angle is a corner of its own.
function fan(first: number, sizes: number[], labels: (string | null)[], names?: string) {
  const ends = [first, ...sizes.map((_, i) => first - sum(sizes.slice(0, i + 1)))];
  const shape: FigureShape = {
    open: true,
    points: ends.flatMap((end, i) => (i ? [CENTER, polar(end)] : [polar(end)])),
    angles: labels.flatMap((label) => [null, label]),
  };
  if (names) shape.names = [...names].join('ㅇ');
  return shape;
}

// The corner ㄴ of 각 ㄱㄴㄷ under a 각도기, with 변 ㄴㄷ on its base line at the right or at the left
function measured(size: number, onRight: boolean): FigureShape {
  const [end, base] = onRight ? [size, 0] : [180 - size, 180];
  return { open: true, points: [polar(end), CENTER, polar(base)], names: 'ㄱㄴㄷ', protractor: 1 };
}
const scaleNames = (onRight: boolean) =>
  onRight
    ? { side: '오른쪽', read: '안쪽', other: '바깥쪽' }
    : { side: '왼쪽', read: '바깥쪽', other: '안쪽' };
const whichScale = (side: string, onRight: boolean): Step => {
  const names = scaleNames(onRight);
  return [
    '읽을 눈금 정하기',
    `${side}이 각도기의 ${names.side} 밑금에 맞추어져 있어요. ${side} 쪽에서 0부터 시작하는 ${names.read} 눈금을 읽어야 해요.`,
  ];
};

// Corner i of a figure named in order, as in 각 ㄱㄴㄷ for the corner ㄴ
const cornerName = (names: string, i: number) => {
  const n = names.length;
  const [a, b] = [(i + n - 1) % n, (i + 1) % n].sort((x, y) => x - y);
  return `각 ${names[a]}${names[i]}${names[b]}`;
};

// ㄱ at the top, ㄴ at the bottom left, ㄷ at the bottom right
function triangle(step: number) {
  let angles = [0, 0, 0];
  while (angles[0] < 30 || angles[0] > 120 || new Set(angles).size < 3) {
    const [b, c] = [multipleOf(step, 30, 110), multipleOf(step, 30, 110)];
    angles = [180 - b - c, b, c];
  }
  const [a, , c] = angles.map((n) => Math.sin((n * Math.PI) / 180));
  const points: Point[] = [polar(angles[1], c / a), CENTER, [1, 0]];
  return { angles, points };
}

// ㄱ, ㄴ, ㄷ, ㄹ counterclockwise from the top left, with no side much shorter than the others
function quadrilateral(step: number) {
  for (;;) {
    const [a, b, c] = [0, 1, 2].map(() => multipleOf(step, 50, 140));
    const d = 360 - a - b - c;
    if (d < 50 || d > 140 || new Set([a, b, c, d]).size < 3) continue;
    const first = polar(b, randomInt(6, 11) / 10);
    // From ㄱ along its other side and from ㄷ along its other side to where they meet
    const [u, v] = [polar(b + 180 + a), polar(180 - c)];
    const cross = u[0] * v[1] - u[1] * v[0];
    const [dx, dy] = [1 - first[0], -first[1]];
    const top = (dx * v[1] - dy * v[0]) / cross;
    const right = (dx * u[1] - dy * u[0]) / cross;
    const lengths = [1, Math.hypot(...first), top, right];
    if (Math.min(...lengths) < 0.55 || Math.max(...lengths) > 1.5) continue;
    return {
      angles: [a, b, c, d],
      points: [
        first,
        CENTER,
        [1, 0],
        [round(first[0] + u[0] * top), round(first[1] + u[1] * top)],
      ] as Point[],
    };
  }
}

const TRIANGLE_SUM = '삼각형의 세 각의 크기의 합은 180°예요.';
const QUADRILATERAL_SUM = '사각형의 네 각의 크기의 합은 360°예요.';
const KINDS = {
  예각: { is: (n: number) => n < 90, than: '작은' },
  둔각: { is: (n: number) => n > 90, than: '큰' },
};
const KIND_NOTE: Step = [
  '예각과 둔각 알기',
  '예각은 0°보다 크고 직각(90°)보다 작은 각이에요.\n둔각은 직각(90°)보다 크고 180°보다 작은 각이에요.',
];
const pickKind = () => pickOne(['예각', '둔각'] as const);

// The two 삼각자 of a real set: the longest side of one is as long as the middle side of the other
const SQUARES = [
  { angles: [30, 60, 90], longest: 2 },
  { angles: [45, 45, 90], longest: Math.sqrt(3) },
];
const SQUARES_TEXT = '각도가 30°, 60°, 90°인 삼각자와 45°, 45°, 90°인 삼각자';
const SQUARE_NAMES = ['30°, 60°, 90°인 삼각자', '45°, 45°, 90°인 삼각자'];
const SQUARES_HINT = '삼각자마다 직각이 어디에 있는지 먼저 찾아보세요.';
const TELL_SQUARES: Step = [
  '두 삼각자 구별하기',
  `두 변의 길이가 같은 삼각자가 ${SQUARE_NAMES[1]}예요.\n세 변의 길이가 모두 다른 삼각자가 ${SQUARE_NAMES[0]}예요.`,
];
// How a pupil sees which angle of a 삼각자 lies at the shared corner, where no square mark is drawn
function squareCorner(which: number, size: number): Step {
  const marked = '이 삼각자의 직각은 직각 표시가 있는 꼭짓점에 있어요.';
  const text =
    size === 90
      ? '이 삼각자의 다른 두 꼭짓점에는 직각 표시가 없어요.\n그래서 ?가 있는 꼭짓점의 각이 직각이고, 90°예요.'
      : size === 45
        ? `${marked}\n남은 두 각은 모두 45°니까 ?가 있는 꼭짓점의 각은 45°예요.`
        : `${marked}\n남은 두 각 중에서 덜 벌어진 각이 30°, 더 벌어진 각이 60°예요.\n?가 있는 꼭짓점의 각은 ${size === 30 ? '덜' : '더'} 벌어진 각이니까 ${deg(size)}예요.`;
  return [`${SQUARE_NAMES[which]}의 각 찾기`, text];
}
// Three angles added one after another, as a pupil would in the head
const addThree = ([a, b, c]: number[]) =>
  `먼저 ${a} + ${b} = ${a + b}${copula(a + b)}.\n여기에 ${josa(c, '을')} 더하면 ${a + b} + ${c} = ${a + b + c}${copula(a + b + c)}.\n그래서 세 각의 크기의 합은 ${deg(a + b + c)}예요.`;
// The sides from the corner of this size, each with the angle at its other end
function squareSides(which: number, size: number) {
  const { angles, longest } = SQUARES[which];
  const rest = [...angles];
  rest.splice(rest.indexOf(size), 1);
  const length = (angle: number) => longest * Math.sin((angle * Math.PI) / 180);
  return shuffle([
    { angle: rest[0], length: length(rest[1]) },
    { angle: rest[1], length: length(rest[0]) },
  ]);
}

const DRAFTS = {
  compare: (): Draft => {
    let sizes = [0, 0, 0];
    while (sizes[1] - sizes[0] < 25 || sizes[2] - sizes[1] < 25) {
      sizes = sizes.map(() => multipleOf(5, 25, 155)).sort((a, b) => a - b);
    }
    const lengths = shuffle([0.6, 0.8, 1]);
    const order = shuffle([0, 1, 2]);
    const big = Math.random() < 0.5;
    const answer = order.indexOf(big ? 2 : 0) + 1;
    const ranking = [2, 1, 0].map((k) => NUMBERS[order.indexOf(k)]).join(', ');
    return {
      subtopic: '각의 크기 비교',
      question: `그림의 ①~③ 중에서 크기가 가장 ${big ? '큰' : '작은'} 각은 몇 번인가요?`,
      visual: figure(
        ...order.map((k, i) => ({ ...angleShape(sizes[k], lengths[i]), title: NUMBERS[i] })),
      ),
      hint: '변의 길이는 보지 말고 두 변이 벌어진 정도를 비교해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '각의 크기 알기',
          '각의 크기는 변의 길이와 상관없이 두 변이 벌어진 정도예요. 많이 벌어질수록 큰 각이에요.',
        ],
        ['벌어진 정도 비교하기', `두 변이 많이 벌어진 각부터 차례로 쓰면 ${ranking} 순서예요.`],
        ['번호 찾기', `두 변이 가장 ${big ? '많이' : '적게'} 벌어진 각은 ${answer}번이에요.`],
      ),
    };
  },

  classify: (): Draft => {
    const kind = pickKind();
    const sizes = shuffle([multipleOf(5, 25, 75), 90, multipleOf(5, 110, 160)]);
    const numberOf = (name: keyof typeof KINDS) => sizes.findIndex(KINDS[name].is) + 1;
    const answer = numberOf(kind);
    return {
      subtopic: '예각과 둔각 찾기',
      question: `그림의 ①~③ 중에서 ${kind}은 몇 번인가요?`,
      visual: figure(
        ...sizes.map((size, i) => ({
          ...angleShape(size),
          ...(size === 90 && { rightAngles: [1] }),
          title: NUMBERS[i],
        })),
      ),
      hint: '먼저 직각을 찾고, 다른 두 각이 직각보다 작은지 큰지 살펴보세요.',
      correctAnswer: answer,
      explanations: steps(
        KIND_NOTE,
        ['직각 찾기', `직각 표시가 있는 ${sizes.indexOf(90) + 1}번이 직각이에요.`],
        [
          '직각과 비교하기',
          `${numberOf('예각')}번은 직각보다 덜 벌어져서 예각이에요.\n${numberOf('둔각')}번은 직각보다 더 벌어져서 둔각이에요.`,
        ],
        ['번호 찾기', `그래서 ${kind}은 ${answer}번이에요.`],
      ),
    };
  },

  estimate: (): Draft => {
    // Parts of a straight angle cut at 45°, 90° and 135°; the choices never share one
    const parts = [
      { range: [20, 35], text: '직각의 반인 45°보다 작아 보여요' },
      { range: [55, 75], text: '직각의 반인 45°보다 크고 직각보다 작아 보여요' },
      { range: [105, 125], text: '직각보다 크고, 직각에 직각의 반을 더한 135°보다 작아 보여요' },
      { range: [145, 165], text: '직각에 직각의 반을 더한 135°보다 커 보여요' },
    ];
    let choices: { size: number; text: string }[] = [];
    while (choices.length < 3 || choices.some((c, i) => i && c.size - choices[i - 1].size < 30)) {
      const left = randomInt(0, 3);
      choices = parts
        .filter((_, i) => i !== left)
        .map(({ range, text }) => ({ size: multipleOf(5, range[0], range[1]), text }));
    }
    const answer = randomInt(1, 3);
    const { size, text } = choices[answer - 1];
    const points: Point[] = [polar(size), CENTER, polar(0)];
    return {
      subtopic: '각도 어림하기',
      question: `그림의 각도를 어림했을 때 가장 알맞은 것은 몇 번인가요?\n${choices
        .map((c, i) => `${NUMBERS[i]} ${deg(c.size)}`)
        .join('\n')}`,
      visual: figure({ open: true, points: Math.random() < 0.5 ? points : mirrored(points) }),
      hint: '직각과 비교해 보세요. 직각은 90°이고, 직각의 반은 45°예요.',
      correctAnswer: answer,
      explanations: steps(
        ['직각과 비교하기', `그림의 각은 ${text}.`],
        [
          '알맞은 각도 고르기',
          `보기에서 여기에 맞는 각도는 ${deg(size)}예요.\n그래서 답은 ${answer}번이에요.`,
        ],
      ),
    };
  },

  add: (): Draft => {
    let [a, b] = [0, 0];
    while (a === b || a + b > 170) [a, b] = [multipleOf(10, 20, 130), multipleOf(10, 20, 130)];
    const plus = Math.random() < 0.5;
    const [big, small] = [Math.max(a, b), Math.min(a, b)];
    const answer = plus ? a + b : big - small;
    return {
      subtopic: '각도의 합과 차',
      question: `그림에 있는 두 각도의 ${plus ? '합은' : '차는'} 몇 도인가요?`,
      visual: figure(...[a, b].map((n) => ({ ...angleShape(n), angles: [null, deg(n)] }))),
      hint: `각도의 ${plus ? '합은 자연수의 덧셈' : '차는 자연수의 뺄셈'}과 같은 방법으로 계산하고 단위 °를 붙여요.`,
      correctAnswer: answer,
      explanations: steps(
        ['그림에서 각도 찾기', `두 각도는 ${deg(a)}와 ${deg(b)}예요.`],
        plus
          ? [
              '두 각도 더하기',
              `자연수의 덧셈처럼 계산하면 ${a} + ${b} = ${answer}${copula(answer)}.\n단위 °를 붙이면 두 각도의 합은 ${deg(answer)}예요.`,
            ]
          : [
              '큰 각도에서 작은 각도 빼기',
              `자연수의 뺄셈처럼 계산하면 ${big} - ${small} = ${answer}${copula(answer)}.\n단위 °를 붙이면 두 각도의 차는 ${deg(answer)}예요.`,
            ],
      ),
    };
  },

  measure: (difficulty: Difficulty): Draft => {
    let size = 90;
    while (size === 90 || (difficulty !== 'easy' && size % 10 === 0)) {
      size = multipleOf(difficulty === 'easy' ? 10 : 5, 20, 160);
    }
    const onRight = Math.random() < 0.5;
    const { read, other } = scaleNames(onRight);
    return {
      subtopic: '각도기로 각도 재기',
      question: '각도기로 각 ㄱㄴㄷ의 크기를 재고 있습니다. 각 ㄱㄴㄷ의 크기는 몇 도인가요?',
      visual: figure(measured(size, onRight)),
      hint: '각도기에는 눈금이 두 줄 있어요. 변 ㄴㄷ 쪽에서 0부터 시작하는 눈금을 따라가 보세요.',
      correctAnswer: size,
      explanations: steps(whichScale('변 ㄴㄷ', onRight), [
        '각도 읽기',
        `변 ㄴㄱ과 만나는 ${read} 눈금은 ${size}${copula(size)}. ${other} 눈금 ${josa(180 - size, '은')} 읽지 않아요.\n그래서 각 ㄱㄴㄷ의 크기는 ${deg(size)}예요.`,
      ]),
    };
  },

  misread: (): Draft => {
    let size = 90;
    while (Math.abs(size - 90) < 15) size = multipleOf(5, 20, 160);
    const onRight = Math.random() < 0.5;
    const { read, other } = scaleNames(onRight);
    const wrong = 180 - size;
    return {
      subtopic: '각도기의 눈금 바르게 읽기',
      question: `${KID_CALL}가 각도기로 각 ㄱㄴㄷ의 크기를 재어 ${deg(wrong)}라고 잘못 읽었습니다. 바르게 읽으면 몇 도인가요?`,
      visual: figure(measured(size, onRight)),
      hint: '안쪽 눈금과 바깥쪽 눈금 중에서 변 ㄴㄷ 쪽에서 0부터 시작하는 눈금을 읽어야 해요.',
      correctAnswer: size,
      explanations: steps(
        whichScale('변 ㄴㄷ', onRight),
        [
          '바르게 읽기',
          `${deg(wrong)}는 ${other} 눈금을 읽은 것이에요.\n${read} 눈금을 읽으면 ${deg(size)}예요.`,
        ],
        [
          '직각과 비교해 확인하기',
          `각 ㄱㄴㄷ은 직각보다 ${size < 90 ? '작아요' : '커요'}. 그래서 90°보다 ${size < 90 ? '작은' : '큰'} ${deg(size)}가 맞아요.`,
        ],
      ),
    };
  },

  countKinds: (): Draft => {
    const kind = pickKind();
    let sizes: number[] = [];
    let found: number[] = [];
    while (new Set(sizes).size < 5 || found.length < 1 || found.length > 3) {
      sizes = shuffle([90, ...[0, 0, 0, 0].map(() => multipleOf(5, 15, 165))]);
      found = sizes.filter(KINDS[kind].is);
    }
    return {
      subtopic: '예각과 둔각의 수',
      question: `${degrees(sizes)} 중에서 ${kind}은 모두 몇 개인가요?`,
      hint: '직각인 90°와 하나씩 비교해 보세요. 직각은 예각도 둔각도 아니에요.',
      correctAnswer: found.length,
      explanations: steps(KIND_NOTE, [
        '개수 세기',
        `90°보다 ${KINDS[kind].than} 각도는 ${degrees(found)}예요.\n그래서 ${kind}은 모두 ${found.length}개예요.`,
      ]),
    };
  },

  join: (): Draft => {
    let [a, b] = [0, 0];
    while (a === b || a + b > 170) [a, b] = [multipleOf(5, 30, 110), multipleOf(5, 30, 110)];
    const whole = a + b;
    const turn = multipleOf(10, 0, 180 - whole);
    const ask = pickOne(['ㄱㅇㄷ', 'ㄱㅇㄴ', 'ㄴㅇㄷ']);
    const known = ask === 'ㄱㅇㄴ' ? b : a;
    const answer = whole - known;
    const shape = (labels: string[]) => figure(fan(turn + whole, [a, b], labels, 'ㄱㄴㄷ'));
    if (ask === 'ㄱㅇㄷ') {
      return {
        subtopic: '이어 붙인 각의 각도',
        question: '그림에서 각 ㄱㅇㄷ의 크기는 몇 도인가요?',
        visual: shape([deg(a), deg(b)]),
        hint: '각 ㄱㅇㄷ은 각 ㄱㅇㄴ과 각 ㄴㅇㄷ을 이어 붙인 각이에요.',
        correctAnswer: whole,
        explanations: steps(
          [
            '이어 붙인 두 각 찾기',
            `각 ㄱㅇㄷ은 ${deg(a)}인 각 ㄱㅇㄴ과 ${deg(b)}인 각 ㄴㅇㄷ을 이어 붙인 각이에요.`,
          ],
          [
            '각도의 합 구하기',
            `두 각도를 더하면 ${a} + ${b} = ${whole}${copula(whole)}.\n그래서 각 ㄱㅇㄷ의 크기는 ${deg(whole)}예요.`,
          ],
        ),
      };
    }
    const other = ask === 'ㄱㅇㄴ' ? 'ㄴㅇㄷ' : 'ㄱㅇㄴ';
    return {
      subtopic: '이어 붙인 각의 각도',
      question: `그림에서 각 ㄱㅇㄷ의 크기는 ${deg(whole)}입니다. 각 ${ask}의 크기는 몇 도인가요?`,
      visual: shape(ask === 'ㄱㅇㄴ' ? ['?', deg(b)] : [deg(a), '?']),
      hint: '각 ㄱㅇㄷ은 각 ㄱㅇㄴ과 각 ㄴㅇㄷ을 이어 붙인 각이에요. 전체 각도와 한쪽 각도를 알면 나머지 한쪽도 알 수 있어요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '전체와 부분 찾기',
          `각 ㄱㅇㄷ은 각 ㄱㅇㄴ과 각 ㄴㅇㄷ을 이어 붙인 각이에요. 전체는 ${deg(whole)}, 각 ${other}은 ${deg(known)}예요.`,
        ],
        [
          '각도의 차 구하기',
          `전체에서 각 ${other}만큼을 빼면 각 ${ask}이 남아요.\n${whole} - ${known} = ${answer}${copula(answer)}.\n그래서 각 ${ask}의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  closer: (difficulty: Difficulty): Draft => {
    let size = 90;
    while (size === 90) size = multipleOf(5, 40, 140);
    const [near, far] = pickOne([
      [5, 10],
      [5, 15],
      [10, 15],
      [10, 20],
    ]);
    const sign = pickOne([1, -1]);
    const guesses = [size + sign * near, size - sign * far];
    const best = guesses[0];
    // The reading of the wrong scale comes up as a guess where it is far from the right one
    if (difficulty === 'hard') {
      guesses.push(Math.abs(180 - size * 2) > 40 ? 180 - size : size + sign * (far + 15));
    }
    const said = shuffle(guesses);
    const who = difficulty === 'hard' ? [KID_CALL, '동생', '친구'] : [KID_CALL, '친구'];
    const gaps = said
      .map((n, i) => {
        const [big, small] = [Math.max(n, size), Math.min(n, size)];
        return `${josa(who[i], '은')} ${big} - ${small} = ${because(big - small)} ${deg(big - small)} 차이 나요.`;
      })
      .join('\n');
    const least = difficulty === 'hard' ? '가장' : '더';
    const conclusion: Step = [
      `차가 ${least} 작은 각도 고르기`,
      `잰 각도와의 차가 작을수록 가깝게 어림한 것이에요. 차가 ${least} 작은 ${who[said.indexOf(best)]}의 ${deg(best)}가 ${least} 가깝게 어림한 각도예요.`,
    ];
    if (difficulty === 'hard') {
      const onRight = Math.random() < 0.5;
      const { read } = scaleNames(onRight);
      return {
        subtopic: '더 가깝게 어림한 각도',
        question: `각 ㄱㄴㄷ의 크기를 ${KID_CALL}는 ${deg(said[0])}, 동생은 ${deg(said[1])}, 친구는 ${deg(said[2])}로 어림한 다음 각도기로 재었습니다. 가장 가깝게 어림한 각도는 몇 도인가요?`,
        visual: figure(measured(size, onRight)),
        hint: '먼저 각도기의 눈금을 바르게 읽고, 어림한 각도와의 차를 비교해 보세요.',
        correctAnswer: best,
        explanations: steps(
          [
            '각도 재기',
            `변 ㄴㄷ 쪽에서 0부터 시작하는 ${read} 눈금을 읽으면 각 ㄱㄴㄷ의 크기는 ${deg(size)}예요.`,
          ],
          ['잰 각도와의 차 구하기', gaps],
          conclusion,
        ),
      };
    }
    return {
      subtopic: '더 가깝게 어림한 각도',
      question: `각도기로 재면 ${deg(size)}인 각을 ${KID_CALL}는 ${deg(said[0])}, 친구는 ${deg(said[1])}로 어림했습니다. 더 가깝게 어림한 각도는 몇 도인가요?`,
      hint: '어림한 각도와 각도기로 잰 각도의 차를 각각 구해 비교해 보세요.',
      correctAnswer: best,
      explanations: steps(['잰 각도와의 차 구하기', gaps], conclusion),
    };
  },

  triangleSum: (): Draft => {
    const { angles, points } = triangle(5);
    const ask = randomInt(0, 2);
    const labels = angles.map((n, i) => (i === ask ? '?' : deg(n)));
    const [a, b] = angles.filter((_, i) => i !== ask);
    const answer = angles[ask];
    const cut = Math.random() < 0.4;
    const name = cut ? '?로 표시한 각' : cornerName('ㄱㄴㄷ', ask);
    return {
      subtopic: '삼각형의 세 각의 크기의 합',
      question: cut
        ? '삼각형을 세 조각으로 잘라 세 각을 한 점에 모았더니 그림과 같이 직선 위에 꼭 맞았습니다. ?로 표시한 각의 크기는 몇 도인가요?'
        : `그림과 같은 삼각형 ㄱㄴㄷ에서 ${name}의 크기는 몇 도인가요?`,
      visual: figure(cut ? fan(180, angles, labels) : { points, names: 'ㄱㄴㄷ', angles: labels }),
      hint: cut
        ? '세 각을 모으면 직선이 되니까 세 각의 크기의 합은 180°예요.'
        : `${TRIANGLE_SUM} 180°에서 아는 두 각의 크기를 빼 보세요.`,
      correctAnswer: answer,
      explanations: steps(
        ['세 각의 크기의 합 알기', TRIANGLE_SUM],
        [
          '아는 두 각의 크기 더하기',
          `아는 두 각의 크기를 더하면 ${a} + ${b} = ${a + b}${copula(a + b)}.`,
        ],
        [
          '나머지 각 구하기',
          `180°에서 두 각의 크기의 합을 빼면 180 - ${a + b} = ${answer}${copula(answer)}.\n그래서 ${name}의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  quadrilateralSum: (): Draft => {
    const { angles, points } = quadrilateral(10);
    const ask = randomInt(0, 3);
    const known = angles.filter((_, i) => i !== ask);
    const name = cornerName('ㄱㄴㄷㄹ', ask);
    const answer = angles[ask];
    return {
      subtopic: '사각형의 네 각의 크기의 합',
      question: `그림과 같은 사각형 ㄱㄴㄷㄹ에서 ${name}의 크기는 몇 도인가요?`,
      visual: figure({
        points,
        names: 'ㄱㄴㄷㄹ',
        angles: angles.map((n, i) => (i === ask ? '?' : deg(n))),
      }),
      hint: `사각형은 삼각형 2개로 나눌 수 있어요. 그래서 ${QUADRILATERAL_SUM}`,
      correctAnswer: answer,
      explanations: steps(
        [
          '네 각의 크기의 합 알기',
          `사각형은 삼각형 2개로 나눌 수 있어요.\n삼각형 2개의 각을 모두 더하면 180 × 2 = 360이에요.\n그래서 ${QUADRILATERAL_SUM}`,
        ],
        ['아는 세 각의 크기 더하기', addThree(known)],
        [
          '나머지 각 구하기',
          `360°에서 세 각의 크기의 합을 빼면 360 - ${360 - answer} = ${answer}${copula(answer)}.\n그래서 ${name}의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  squaresJoined: (): Draft => {
    const [first, second] = pickOne([
      [30, 45],
      [60, 45],
      [90, 45],
      [30, 90],
      [60, 90],
    ]);
    const whole = first + second;
    const [out1, in1] = squareSides(0, first);
    const [out2, in2] = squareSides(1, second);
    const ends = {
      out1: polar(0, out1.length),
      in1: polar(first, in1.length),
      in2: polar(first, in2.length),
      out2: polar(whole, out2.length),
    };
    // The two 삼각자 together have a corner less when the sides that touch are equally long
    const touch = Math.abs(in1.length - in2.length) < 0.01 ? [ends.in1] : [ends.in1, ends.in2];
    const points = [CENTER, ends.out1, ...touch, ends.out2];
    const lines = [{ from: CENTER, to: in1.length > in2.length ? ends.in1 : ends.in2 }];
    const corners: [Point, number, Point][] = [
      [ends.out1, out1.angle, ends.in1],
      [ends.in1, in1.angle, ends.out1],
      [ends.out2, out2.angle, ends.in2],
      [ends.in2, in2.angle, ends.out2],
    ];
    const flip = Math.random() < 0.5 ? mirrored : (list: Point[]) => list;
    return {
      subtopic: '삼각자 두 개로 만든 각도',
      question: `${SQUARES_TEXT}를 그림과 같이 겹치지 않게 이어 붙였습니다. ?로 표시한 각의 크기는 몇 도인가요?`,
      visual: figure({
        points: flip(points),
        angles: ['?'],
        lines: lines.map((l) => {
          const [from, to] = flip([l.from, l.to]);
          return { from, to };
        }),
        rightMarks: rightMarks(corners, flip),
      }),
      hint: `${SQUARES_HINT} 그러면 한 점에 모인 두 각이 각각 몇 도인지 알 수 있어요.`,
      correctAnswer: whole,
      explanations: steps(TELL_SQUARES, squareCorner(0, first), squareCorner(1, second), [
        '각도의 합 구하기',
        `?로 표시한 각은 두 각을 이어 붙인 각이에요.\n두 각도를 더하면 ${first} + ${second} = ${whole}${copula(whole)}.\n그래서 ?로 표시한 각의 크기는 ${deg(whole)}예요.`,
      ]),
    };
  },

  squaresOver: (): Draft => {
    // The smaller angle and the 삼각자 it belongs to, then the bigger angle of the other one
    const [small, which, big] = pickOne([
      [30, 0, 45],
      [45, 1, 60],
      [45, 1, 90],
      [30, 0, 90],
      [60, 0, 90],
    ]);
    const answer = big - small;
    const [base1, end1] = squareSides(which, small);
    const [base2, end2] = squareSides(1 - which, big);
    const ends = {
      base1: polar(0, base1.length),
      end1: polar(small, end1.length),
      base2: polar(0, base2.length),
      end2: polar(big, end2.length),
    };
    const flip = Math.random() < 0.5 ? mirrored : (list: Point[]) => list;
    return {
      subtopic: '삼각자 두 개로 만든 각도',
      question: `${SQUARES_TEXT}를 그림과 같이 한 꼭짓점을 맞추어 겹쳐 놓았습니다. 그 꼭짓점에서 ?로 표시한 각의 크기는 몇 도인가요?`,
      visual: figure({
        open: true,
        // Around both, so that the fourth corner is the part of the bigger angle left uncovered
        points: flip([CENTER, ends.base1, ends.end1, CENTER, ends.end2, ends.base2, CENTER]),
        angles: [null, null, null, '?'],
        rightMarks: rightMarks(
          [
            [ends.base1, base1.angle, ends.end1],
            [ends.end1, end1.angle, ends.base1],
            [ends.base2, base2.angle, ends.end2],
            [ends.end2, end2.angle, ends.base2],
          ],
          flip,
        ),
      }),
      hint: `${SQUARES_HINT} 그러면 한 꼭짓점에서 겹친 두 각이 각각 몇 도인지 알 수 있어요.`,
      correctAnswer: answer,
      explanations: steps(
        TELL_SQUARES,
        squareCorner(0, which === 0 ? small : big),
        squareCorner(1, which === 1 ? small : big),
        [
          '각도의 차 구하기',
          `큰 각에서 겹친 작은 각만큼을 빼면 ?로 표시한 각이 남아요.\n${big} - ${small} = ${answer}${copula(answer)}.\n그래서 ?로 표시한 각의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  scaleGap: (): Draft => {
    let [part, whole] = [0, 0];
    while (whole - part < 30 || part === 90 || whole === 90) {
      [part, whole] = [multipleOf(5, 20, 125), multipleOf(5, 60, 165)];
    }
    const onRight = Math.random() < 0.5;
    const { read } = scaleNames(onRight);
    const answer = whole - part;
    const [base, a, b] = [0, whole, part].map((n) => polar(onRight ? n : 180 - n));
    return {
      subtopic: '두 각도의 차로 각도 재기',
      question: '각도기를 보고 구해 보세요. 각 ㄱㅇㄴ의 크기는 몇 도인가요?',
      visual: figure({
        open: true,
        points: [base, CENTER, a, CENTER, b, CENTER, base],
        names: 'ㄷㅇㄱㅇㄴㅇㄷ',
        angles: [null, null, null, '?'],
        protractor: 5,
      }),
      hint: '각 ㄱㅇㄴ은 밑금에서 시작하지 않아서 눈금을 바로 읽을 수 없어요. 밑금에 맞춘 변 ㅇㄷ에서 시작하는 각 ㄱㅇㄷ과 각 ㄴㅇㄷ을 먼저 읽어 보세요.',
      correctAnswer: answer,
      explanations: steps(
        whichScale('변 ㅇㄷ', onRight),
        [
          '두 각의 크기 읽기',
          `${read} 눈금을 읽으면 각 ㄱㅇㄷ은 ${deg(whole)}, 각 ㄴㅇㄷ은 ${deg(part)}예요.`,
        ],
        [
          '각도의 차 구하기',
          `각 ㄱㅇㄷ에서 각 ㄴㅇㄷ만큼을 빼면 각 ㄱㅇㄴ이 남아요.\n${whole} - ${part} = ${answer}${copula(answer)}.\n그래서 각 ㄱㅇㄴ의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  twoUnknown: (): Draft => {
    const three = Math.random() < 0.5;
    const { angles, points } = three ? triangle(5) : quadrilateral(5);
    // Two angles of a quadrilateral that leave at most 200°: the bigger half of the four
    const known = three
      ? [randomInt(0, 2)]
      : angles
          .map((_, i) => i)
          .sort((i, j) => angles[j] - angles[i])
          .slice(0, 2);
    const total = sum(known.map((i) => angles[i]));
    const all = three ? 180 : 360;
    const answer = all - total;
    const marks = ['㉠', '㉡'];
    const [a, b] = angles.filter((_, i) => known.includes(i));
    return {
      subtopic: '모르는 두 각의 각도의 합',
      question: `그림과 같은 ${three ? '삼각형' : '사각형'}에서 ㉠과 ㉡의 각도의 합은 몇 도인가요?`,
      visual: figure({
        points,
        angles: angles.map((n, i) => (known.includes(i) ? deg(n) : (marks.shift() ?? null))),
      }),
      hint: `㉠과 ㉡을 따로 구할 수는 없어도 합은 구할 수 있어요. ${three ? TRIANGLE_SUM : QUADRILATERAL_SUM}`,
      correctAnswer: answer,
      explanations: steps(
        [
          three ? '세 각의 크기의 합 알기' : '네 각의 크기의 합 알기',
          three ? TRIANGLE_SUM : QUADRILATERAL_SUM,
        ],
        !three && [
          '아는 두 각의 크기 더하기',
          `아는 두 각의 크기를 더하면 ${a} + ${b} = ${total}${copula(total)}.`,
        ],
        [
          '㉠과 ㉡의 각도의 합 구하기',
          `전체에서 아는 ${three ? '각의 크기를' : '두 각의 크기의 합을'} 빼면 ㉠과 ㉡의 각도의 합이 남아요.\n${all} - ${total} = ${answer}${copula(answer)}.\n그래서 ㉠과 ㉡의 각도의 합은 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  countAngles: (): Draft => {
    const kind = pickKind();
    const [size, n] = pickOne([
      [20, 5],
      [25, 5],
      [30, 4],
      [30, 5],
      [35, 4],
      [40, 3],
      [40, 4],
      [45, 3],
      [50, 3],
    ]);
    // k small angles next to each other fit in n - k + 1 places
    const kinds = Array.from({ length: n }, (_, i) => ({ k: i + 1, size: size * (i + 1) }));
    const found = kinds.filter((each) => KINDS[kind].is(each.size));
    const counts = found.map(({ k }) => n - k + 1);
    const answer = sum(counts);
    const turn = multipleOf(5, 0, 180 - size * n);
    return {
      subtopic: '크고 작은 예각과 둔각의 수',
      question: `크기가 ${deg(size)}인 각 ${n}개를 그림과 같이 이어 붙였습니다. 그림에서 찾을 수 있는 크고 작은 각 중에서 ${kind}은 모두 몇 개인가요?`,
      visual: figure(
        fan(
          turn + size * n,
          Array.from({ length: n }, () => size),
          Array.from({ length: n }, () => deg(size)),
        ),
      ),
      hint: '작은 각 한 개짜리, 두 개짜리, 세 개짜리, …로 나누어 크기를 구하고 직각과 비교해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '이어 붙인 각의 크기 구하기',
          `작은 각 ${kinds.map((each) => `${each.k}개짜리는 ${deg(each.size)}`).join(', ')}예요.`,
        ],
        [
          `${kind} 찾기`,
          `직각보다 ${KINDS[kind].than} 각은 ${found.map(({ k }) => `${k}개짜리`).join(', ')}예요.`,
        ],
        [
          '개수 세기',
          `옆으로 한 칸씩 옮겨 가며 세어요.\n${found.map(({ k }, i) => `${k}개짜리는 ${counts[i]}개`).join(', ')}예요.\n그래서 ${kind}은 모두 ${counts.length > 1 ? `${counts.join(' + ')} = ` : ''}${answer}개예요.`,
        ],
      ),
    };
  },

  gather: (): Draft => {
    const { angles } = quadrilateral(5);
    const ask = randomInt(0, 3);
    const known = angles.filter((_, i) => i !== ask);
    const answer = angles[ask];
    return {
      subtopic: '한 점에 모은 네 각',
      question:
        '사각형을 네 조각으로 잘라 네 각을 한 점에 모았더니 그림과 같이 빈틈없이 꼭 맞았습니다. ?로 표시한 각의 크기는 몇 도인가요?',
      visual: figure(
        fan(
          multipleOf(10, 0, 350),
          angles,
          angles.map((n, i) => (i === ask ? '?' : deg(n))),
        ),
      ),
      hint: '모은 네 각은 사각형의 네 각이에요. 사각형의 네 각의 크기의 합을 떠올려 보세요.',
      correctAnswer: answer,
      explanations: steps(
        ['네 각의 크기의 합 알기', `모은 네 각은 사각형의 네 각이고, ${QUADRILATERAL_SUM}`],
        ['아는 세 각의 크기 더하기', addThree(known)],
        [
          '나머지 각 구하기',
          `360°에서 세 각의 크기의 합을 빼면 360 - ${360 - answer} = ${answer}${copula(answer)}.\n그래서 ?로 표시한 각의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },

  share: (): Draft => {
    const [whole, n] = pickOne([
      [80, 4],
      [90, 3],
      [100, 4],
      [100, 5],
      [120, 3],
      [120, 4],
      [140, 4],
      [150, 3],
      [150, 5],
      [160, 4],
    ]);
    const size = whole / n;
    const names = 'ㄱㄴㄷㄹㅁㅂ'.slice(0, n + 1);
    const k = randomInt(2, n - 1);
    const from = randomInt(0, n - k);
    const answer = size * k;
    const name = `각 ${names[from]}ㅇ${names[from + k]}`;
    const all = `각 ${names[0]}ㅇ${names[n]}`;
    return {
      subtopic: '똑같이 나눈 각의 각도',
      question: `그림과 같이 ${deg(whole)}인 ${all}을 크기가 같은 각 ${n}개로 나누었습니다. ${name}의 크기는 몇 도인가요?`,
      visual: figure(
        fan(
          multipleOf(10, 0, 180 - whole) + whole,
          Array.from({ length: n }, () => size),
          Array.from({ length: n }, () => null),
          names,
        ),
      ),
      hint: `먼저 작은 각 한 개의 크기를 구해 보세요. 그다음 ${name}에 작은 각이 몇 개 들어 있는지 세어 보세요.`,
      correctAnswer: answer,
      explanations: steps(
        [
          '작은 각 한 개의 크기 구하기',
          `${deg(whole)}를 ${josa(n, '으로')} 똑같이 나누면 ${whole} ÷ ${n} = ${size}${copula(size)}.\n그래서 작은 각 한 개는 ${deg(size)}예요.`,
        ],
        [
          `${name}의 크기 구하기`,
          `${name}은 작은 각 ${k}개를 이어 붙인 각이에요.\n${size} × ${k} = ${answer}${copula(answer)}.\n그래서 ${name}의 크기는 ${deg(answer)}예요.`,
        ],
      ),
    };
  },
} satisfies Record<string, (difficulty: Difficulty) => Draft>;

// Square marks at the corners of 90° of two 삼각자 that share a corner, which itself stays free for the "?"
function rightMarks(corners: [Point, number, Point][], flip: (points: Point[]) => Point[]) {
  return corners
    .filter(([, angle]) => angle === 90)
    .map(([at, , end]) => {
      const [p, a, b] = flip([at, CENTER, end]);
      return { at: p, toward: [a, b] as [Point, Point] };
    });
}

const TYPES: Record<Difficulty, (keyof typeof DRAFTS)[]> = {
  easy: ['compare', 'measure', 'classify', 'estimate', 'add'],
  medium: [
    'measure',
    'misread',
    'countKinds',
    'join',
    'closer',
    'triangleSum',
    'quadrilateralSum',
    'squaresJoined',
  ],
  hard: ['scaleGap', 'closer', 'squaresOver', 'twoUnknown', 'countAngles', 'gather', 'share'],
};

export function generateAnglesProblem(difficulty: Difficulty): Problem {
  return {
    id: `angles_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'angles',
    difficulty,
    answerType: 'number',
    ...DRAFTS[pickOne(TYPES[difficulty])](difficulty),
  };
}
