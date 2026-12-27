import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';

type Point = [number, number];
type Three<T> = [T, T, T];
type AngleKind = '예각삼각형' | '직각삼각형' | '둔각삼각형';
type SideKind = '정삼각형' | '이등변삼각형' | '세 변의 길이가 모두 다른 삼각형';

const ANGLE_KINDS: AngleKind[] = ['예각삼각형', '직각삼각형', '둔각삼각형'];
const MARKS = ['①', '②', '③'];
const cm = (n: number) => `${n}cm`;
const sin = (degree: number) => Math.sin((degree * Math.PI) / 180);
const cos = (degree: number) => Math.cos((degree * Math.PI) / 180);

// Corners ㄱ, ㄴ, ㄷ: ㄱ on top, ㄴ and ㄷ at the left and right ends of a level side.
// `left` and `right` are the angles there, so a triangle of whole degrees is exact.
export const trianglePoints = (left: number, right: number, base: number): Three<Point> => {
  const side = (base * sin(right)) / sin(left + right);
  return [
    [side * cos(left), side * sin(left)],
    [0, 0],
    [base, 0],
  ];
};

// The same corners from the angles at ㄱ, ㄴ and ㄷ, for pictures whose size does not matter
const byAngles = (angles: number[]) => trianglePoints(angles[1], angles[2], 6);

// The same corners from the lengths of 변 ㄱㄴ, ㄴㄷ and ㄷㄱ
const pointsFromSides = ([left, base, right]: Three<number>): Three<Point> => {
  const x = (left ** 2 + base ** 2 - right ** 2) / (2 * base);
  return [
    [x, Math.sqrt(left ** 2 - x ** 2)],
    [0, 0],
    [base, 0],
  ];
};

const turned = (points: Point[], degree: number): Point[] =>
  points.map(([x, y]) => [x * cos(degree) - y * sin(degree), x * sin(degree) + y * cos(degree)]);

// Side i runs from corner i to the next one, and corner i is named by the middle letter
const SIDE_NAMES = ['변 ㄱㄴ', '변 ㄴㄷ', '변 ㄱㄷ'];
const ANGLE_NAMES = ['각 ㄴㄱㄷ', '각 ㄱㄴㄷ', '각 ㄱㄷㄴ'];

// An isosceles triangle whose equal sides meet at corner `apex`: the numbers of its sides and corners
const isosceles = (apex: number) => ({
  apex,
  legs: [apex, (apex + 2) % 3].toSorted(),
  base: (apex + 1) % 3,
  equalCorners: [(apex + 1) % 3, (apex + 2) % 3].toSorted(),
});
type Isosceles = ReturnType<typeof isosceles>;

// Three values by side or by corner, `odd` at one place and `rest` at the other two
const place = <T>(at: number, odd: T, rest: T) =>
  [0, 1, 2].map((i) => (i === at ? odd : rest)) as Three<T>;

const legsText = ({ legs }: Isosceles) => `${SIDE_NAMES[legs[0]]}과 ${SIDE_NAMES[legs[1]]}`;
const cornersText = ({ equalCorners: [a, b] }: Isosceles) =>
  `${ANGLE_NAMES[a]}과 ${ANGLE_NAMES[b]}`;

// The two sides that are not equal must differ enough to see, and no corner may get too narrow
const goodRatio = (leg: number, base: number) =>
  leg !== base && base >= leg * 0.5 && base <= leg * 1.7;
function pickSides(min: number, max: number): { leg: number; base: number } {
  let [leg, base] = [0, 0];
  while (!goodRatio(leg, base)) [leg, base] = [randomInt(min, max), randomInt(min, max)];
  return { leg, base };
}
const pickApart = (from: number, to: number, step: number) => {
  let n = 60;
  while (n === 60) n = from + step * randomInt(0, (to - from) / step);
  return n;
};

const figure = (...shapes: FigureShape[]): ProblemVisual => ({ kind: 'figure', shapes });
const NAMES = 'ㄱㄴㄷ';

const ISOSCELES_SIDES = '이등변삼각형은 두 변의 길이가 같은 삼각형이에요.';
const TRIANGLE_SUM = '삼각형의 세 각의 크기의 합은 180°예요.';
const ISOSCELES_ANGLES = `이등변삼각형은 길이가 같은 두 변과 함께하는 두 각의 크기가 같아요. ${TRIANGLE_SUM}`;
const KIND_NOTE =
  '예각삼각형은 세 각이 모두 예각인 삼각형이에요.\n직각삼각형은 한 각이 직각인 삼각형이에요.\n둔각삼각형은 한 각이 둔각인 삼각형이에요.';
const HALVE_ANGLES = '두 각의 크기가 같으니까 2로 나눠요.';
const HALVE_SIDES = '두 변의 길이가 같으니까 2로 나눠요.';
// Where the equal angles of an isosceles triangle are: away from the corner its equal sides share
const equalAngles = (apex: string, corners: string) =>
  `길이가 같은 두 변은 점 ${apex}에서 만나요. 나머지 두 각인 ${corners}의 크기가 같아요.`;
// The third angle from the two that are told, one small sum at a time
const restAngle = (a: number, b: number) =>
  `두 각의 크기를 더하면 ${a}° + ${b}° = ${a + b}°예요.\n나머지 한 각은 180° - ${a + b}° = ${180 - a - b}°예요.`;
// What the largest angle says about all three
const largestNote = (angles: number[]) => {
  const largest = Math.max(...angles);
  return largest < 90
    ? `가장 큰 각 ${largest}°도 직각보다 작아서 세 각이 모두 예각이에요.`
    : largest === 90
      ? '가장 큰 각이 90°라서 한 각이 직각이에요.'
      : `가장 큰 각 ${largest}°가 직각보다 커서 한 각이 둔각이에요.`;
};
const WHY: Record<AngleKind, string> = {
  예각삼각형: '세 각이 모두 예각',
  직각삼각형: '한 각이 직각',
  둔각삼각형: '한 각이 둔각',
};

const kindOf = (angles: number[]): AngleKind => {
  const largest = Math.max(...angles);
  return largest < 90 ? '예각삼각형' : largest === 90 ? '직각삼각형' : '둔각삼각형';
};

// Angles at ㄴ and ㄷ. The largest angle stays at least 10° away from a right angle unless it is one.
const BY_ANGLE: Record<AngleKind, [number, number][]> = {
  예각삼각형: [
    [60, 60],
    [50, 60],
    [70, 50],
    [65, 65],
    [55, 50],
    [75, 60],
    [45, 65],
    [70, 70],
  ],
  직각삼각형: [
    [90, 35],
    [90, 45],
    [90, 55],
    [40, 90],
    [30, 60],
    [45, 45],
    [55, 35],
  ],
  둔각삼각형: [
    [110, 30],
    [120, 30],
    [30, 30],
    [40, 30],
    [105, 40],
    [35, 110],
    [35, 25],
    [30, 125],
  ],
};
const withThird = ([left, right]: number[]): Three<number> => [180 - left - right, left, right];

const SCALENE: Three<number>[] = [
  [4, 5, 6],
  [5, 6, 7],
  [5, 6, 8],
  [6, 7, 9],
  [5, 7, 8],
  [4, 6, 7],
  [6, 7, 8],
  [4, 6, 8],
  [5, 7, 9],
];

const STATEMENTS: { text: string; is: boolean; why: string }[] = [
  {
    text: '세 각이 모두 예각인 삼각형은 예각삼각형입니다.',
    is: true,
    why: '예각삼각형은 세 각이 모두 예각이에요.',
  },
  {
    text: '한 각이 둔각인 삼각형은 둔각삼각형입니다.',
    is: true,
    why: '둔각삼각형은 한 각이 둔각이에요.',
  },
  {
    text: '둔각삼각형에도 예각이 있습니다.',
    is: true,
    why: '둔각삼각형은 한 각이 둔각이고 나머지 두 각은 예각이에요.',
  },
  {
    text: '직각삼각형에도 예각이 있습니다.',
    is: true,
    why: '직각삼각형은 한 각이 직각이고 나머지 두 각은 예각이에요.',
  },
  {
    text: '정삼각형은 이등변삼각형이라고 할 수 있습니다.',
    is: true,
    why: '정삼각형은 세 변의 길이가 모두 같으니까 두 변의 길이도 같아요.',
  },
  {
    text: '정삼각형은 예각삼각형이라고 할 수 있습니다.',
    is: true,
    why: '정삼각형은 세 각이 모두 60°로 예각이에요.',
  },
  {
    text: '정삼각형은 크기가 달라도 한 각의 크기가 모두 같습니다.',
    is: true,
    why: '정삼각형의 한 각의 크기는 언제나 60°예요.',
  },
  {
    text: '이등변삼각형은 두 각의 크기가 같습니다.',
    is: true,
    why: '이등변삼각형은 길이가 같은 두 변과 함께하는 두 각의 크기가 같아요.',
  },
  {
    text: '이등변삼각형 중에는 둔각삼각형도 있습니다.',
    is: true,
    why: '세 각이 30°, 30°, 120°인 삼각형은 이등변삼각형이면서 둔각삼각형이에요.',
  },
  {
    text: '이등변삼각형 중에는 직각삼각형도 있습니다.',
    is: true,
    why: '세 각이 45°, 45°, 90°인 삼각형은 이등변삼각형이면서 직각삼각형이에요.',
  },
  {
    text: '예각이 있는 삼각형은 모두 예각삼각형입니다.',
    is: false,
    why: '직각삼각형과 둔각삼각형에도 예각이 있어요. 세 각이 모두 예각이어야 예각삼각형이에요.',
  },
  {
    text: '두 각이 예각인 삼각형은 모두 예각삼각형입니다.',
    is: false,
    why: '나머지 한 각이 직각이나 둔각일 수도 있어요. 세 각이 모두 예각이어야 예각삼각형이에요.',
  },
  {
    text: '둔각삼각형은 세 각이 모두 둔각입니다.',
    is: false,
    why: '둔각삼각형은 한 각만 둔각이고 나머지 두 각은 예각이에요.',
  },
  {
    text: '직각이 두 개 있는 삼각형도 있습니다.',
    is: false,
    why: '직각이 두 개이면 두 각의 합이 벌써 180°라서 삼각형이 될 수 없어요.',
  },
  {
    text: '이등변삼각형은 모두 정삼각형입니다.',
    is: false,
    why: '두 변의 길이만 같고 나머지 한 변의 길이가 다른 이등변삼각형도 있어요.',
  },
  {
    text: '이등변삼각형은 모두 예각삼각형입니다.',
    is: false,
    why: '세 각이 45°, 45°, 90°이거나 30°, 30°, 120°인 이등변삼각형도 있어요.',
  },
  {
    text: '이등변삼각형은 세 각의 크기가 모두 다릅니다.',
    is: false,
    why: '이등변삼각형은 두 각의 크기가 같아요.',
  },
  {
    text: '정삼각형 중에는 직각삼각형도 있습니다.',
    is: false,
    why: '정삼각형은 세 각이 모두 60°라서 직각이 없어요.',
  },
  {
    text: '정삼각형은 클수록 한 각의 크기도 커집니다.',
    is: false,
    why: '정삼각형의 한 각의 크기는 언제나 60°예요.',
  },
];

// Every name a triangle can have, longest list for an equilateral one
const namesOf = (side: SideKind, angle: AngleKind): string[] => [
  ...(side === '정삼각형' ? ['정삼각형', '이등변삼각형'] : []),
  ...(side === '이등변삼각형' ? ['이등변삼각형'] : []),
  angle,
];

// Three lists of names, one of them right. Each wrong one holds a name the triangle does not have,
// so a list that is only incomplete never stands next to the full one.
function nameChoices(side: SideKind, angle: AngleKind) {
  const right = namesOf(side, angle);
  const wrong = (['정삼각형', '이등변삼각형', '세 변의 길이가 모두 다른 삼각형'] as const)
    .flatMap((s) => ANGLE_KINDS.map((a) => ({ s, a, names: namesOf(s, a) })))
    .filter(({ names }) => names.some((name) => !right.includes(name)));
  // One gets the sides wrong when that can be told apart, one the angles
  const bySide = wrong.filter(({ s, a }) => s !== side && a === angle);
  const byAngle = wrong.filter(({ s, a }) => s === side && a !== angle);
  const first = pickOne(bySide.length ? bySide : byAngle);
  const second = pickOne(byAngle.filter((w) => w !== first));
  const order = shuffle([right, first.names, second.names]);
  return {
    lines: order.map((names, i) => `\n${MARKS[i]} ${names.join(', ')}`).join(''),
    answer: order.indexOf(right) + 1,
    right,
  };
}

const TYPES = {
  easy: ['side_find', 'angle_find', 'equal_side', 'equal_angle', 'equilateral', 'acute_count'],
  medium: ['leg_sum', 'rest_angle', 'two_angles', 'names', 'statements', 'strip'],
  hard: ['two_sides', 'one_angle', 'same_sum', 'joined', 'extended', 'names_by_angles'],
} as const;

export function generateTrianglesProblem(difficulty: Difficulty): Problem {
  const id = `tri_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'triangles' as const, difficulty, answerType: 'number' as const };
  const iso = isosceles(randomInt(0, 2));

  if (type === 'side_find') {
    const target = pickOne<SideKind>([
      '이등변삼각형',
      '정삼각형',
      '세 변의 길이가 모두 다른 삼각형',
    ]);
    const [first, second] = shuffle(SCALENE);
    const { leg, base: other } = pickSides(4, 8);
    const twoEqual = place(iso.base, other, leg);
    const allEqual = place(0, leg, leg);
    // Only one fits: an equilateral triangle is never offered next to a question about 이등변삼각형
    const [right, ...wrong] = {
      이등변삼각형: [twoEqual, shuffle(first), shuffle(second)],
      정삼각형: [allEqual, twoEqual, shuffle(first)],
      '세 변의 길이가 모두 다른 삼각형': [shuffle(first), twoEqual, allEqual],
    }[target] as Three<number>[];
    const order = shuffle([right, ...wrong]);
    const answer = order.indexOf(right) + 1;
    const note = (sides: number[]) =>
      ['세 변의 길이가 모두 같아요', '두 변의 길이가 같아요', '세 변의 길이가 모두 달라요'][
        new Set(sides).size - 1
      ];
    return {
      ...base,
      subtopic: '변의 길이로 삼각형 찾기',
      question: `그림의 ①, ②, ③ 중에서 ${josa(target, '은')} 몇 번인가요?`,
      visual: figure(
        ...order.map((sides, i) => ({
          points: pointsFromSides(sides),
          sides: sides.map(cm),
          title: MARKS[i],
        })),
      ),
      hint: '삼각형마다 세 변의 길이를 비교해 보세요. 두 변의 길이가 같으면 이등변삼각형, 세 변의 길이가 모두 같으면 정삼각형이에요.',
      correctAnswer: answer,
      explanations: steps(
        ['삼각형의 이름', `${ISOSCELES_SIDES}\n정삼각형은 세 변의 길이가 모두 같은 삼각형이에요.`],
        [
          '변의 길이 비교하기',
          order
            .map((sides, i) => `${MARKS[i]} ${sides.map(cm).join(', ')}: ${note(sides)}.`)
            .join('\n'),
        ],
        ['번호 찾기', `그래서 ${josa(target, '은')} ${answer}번이에요.`],
      ),
    };
  }

  if (type === 'angle_find') {
    const target = pickOne(ANGLE_KINDS);
    const others = ANGLE_KINDS.filter((kind) => kind !== target);
    const kinds = shuffle([target, pickOne(others), pickOne(others)]);
    const used = new Set<[number, number]>();
    const shapes = kinds.map((kind, i): FigureShape => {
      const pair = pickOne(BY_ANGLE[kind].filter((p) => !used.has(p)));
      used.add(pair);
      const angles = withThird(pair);
      // The longest side, across from the largest angle, is 6 in all three
      const points = trianglePoints(...pair, (6 * sin(angles[0])) / sin(Math.max(...angles)));
      return {
        points: turned(points, 15 * randomInt(0, 23)),
        rightAngles: angles.flatMap((a, corner) => (a === 90 ? [corner] : [])),
        title: MARKS[i],
      };
    });
    const answer = kinds.indexOf(target) + 1;
    const seen: Record<AngleKind, string> = {
      예각삼각형: '가장 큰 각도 직각보다 작아요. 세 각이 모두 예각이라서 예각삼각형이에요.',
      직각삼각형: '직각 표시가 있어요. 한 각이 직각이라서 직각삼각형이에요.',
      둔각삼각형: '가장 큰 각이 직각보다 커요. 한 각이 둔각이라서 둔각삼각형이에요.',
    };
    return {
      ...base,
      subtopic: '각의 크기로 삼각형 찾기',
      question: `그림의 ①, ②, ③ 중에서 ${josa(target, '은')} 몇 번인가요?`,
      visual: figure(...shapes),
      hint: '삼각형마다 가장 큰 각을 찾아 직각과 비교해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        ['삼각형의 이름', KIND_NOTE],
        ['가장 큰 각 살펴보기', kinds.map((kind, i) => `${MARKS[i]} ${seen[kind]}`).join('\n')],
        ['번호 찾기', `그래서 ${josa(target, '은')} ${answer}번이에요.`],
      ),
    };
  }

  if (type === 'equal_side') {
    const byAngle = Math.random() < 0.5;
    const [given, asked] = shuffle(iso.legs);
    const { leg, base: other } = pickSides(4, 15);
    const angle = pickApart(40, 75, 5);
    const angles = place(iso.apex, 180 - angle * 2, angle);
    const sides = place<string | null>(iso.base, byAngle ? null : cm(other), null);
    sides[given] = cm(leg);
    sides[asked] = '?';
    const name = SIDE_NAMES[asked];
    return {
      ...base,
      subtopic: '이등변삼각형의 변의 길이',
      question: byAngle
        ? `${cornersText(iso)}의 크기가 같은 삼각형 ㄱㄴㄷ에서 ${name}의 길이는 몇 cm인가요?`
        : `${legsText(iso)}의 길이가 같은 이등변삼각형 ㄱㄴㄷ에서 ${name}의 길이는 몇 cm인가요?`,
      visual: figure(
        byAngle
          ? {
              points: byAngles(angles),
              names: NAMES,
              sides,
              angles: place(iso.apex, null, `${angle}°`),
            }
          : {
              points: pointsFromSides(place(iso.base, other, leg)),
              names: NAMES,
              sides,
              equalSides: [iso.legs],
            },
      ),
      hint: byAngle
        ? '두 각의 크기가 같은 삼각형은 이등변삼각형이에요. 크기가 같은 두 각이 양 끝에 있는 변을 찾고, 나머지 두 변의 길이를 비교해 보세요.'
        : '이등변삼각형에서 길이가 같은 두 변이 어느 것인지 찾아보세요.',
      correctAnswer: leg,
      explanations: steps(
        [
          '이등변삼각형의 성질',
          byAngle
            ? `두 각의 크기가 ${angle}°로 같아요. 두 각의 크기가 같은 삼각형은 이등변삼각형이에요.\n이등변삼각형은 두 변의 길이가 같아요.`
            : ISOSCELES_SIDES,
        ],
        [
          '길이가 같은 두 변 찾기',
          byAngle
            ? `크기가 같은 두 각은 ${SIDE_NAMES[iso.base]}의 양 끝에 있어요.\n나머지 두 변인 ${legsText(iso)}의 길이가 같아요.`
            : `${legsText(iso)}의 길이가 같아요.`,
        ],
        ['답 구하기', `${SIDE_NAMES[given]}이 ${cm(leg)}니까 ${name}도 ${cm(leg)}예요.`],
      ),
    };
  }

  if (type === 'equal_angle') {
    const [given, asked] = shuffle(iso.equalCorners);
    const angle = pickApart(35, 75, 5);
    const angles = place(iso.apex, 180 - angle * 2, angle);
    const labels: (string | null)[] = angles.map((a) => `${a}°`);
    labels[asked] = '?';
    const name = ANGLE_NAMES[asked];
    return {
      ...base,
      subtopic: '이등변삼각형의 크기가 같은 각',
      question: `${legsText(iso)}의 길이가 같은 이등변삼각형 ㄱㄴㄷ에서 ${name}의 크기는 몇 도인가요?`,
      visual: figure({
        points: byAngles(angles),
        names: NAMES,
        equalSides: [iso.legs],
        angles: labels,
        rightAngles: angles[iso.apex] === 90 ? [iso.apex] : [],
      }),
      hint: '이등변삼각형은 두 각의 크기가 같아요. 길이가 같은 두 변이 만나는 꼭짓점이 아닌, 나머지 두 꼭짓점의 각을 살펴보세요.',
      correctAnswer: angle,
      explanations: steps(
        [
          '이등변삼각형의 성질',
          '이등변삼각형은 길이가 같은 두 변과 함께하는 두 각의 크기가 같아요.',
        ],
        ['크기가 같은 두 각 찾기', equalAngles(NAMES[iso.apex], cornersText(iso))],
        ['답 구하기', `${ANGLE_NAMES[given]}이 ${angle}°니까 ${name}도 ${angle}°예요.`],
      ),
    };
  }

  if (type === 'equilateral') {
    const side = randomInt(3, 20);
    const askSum = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '정삼각형의 세 변의 길이의 합',
      question: askSum
        ? `한 변의 길이가 ${cm(side)}인 정삼각형의 세 변의 길이의 합은 몇 cm인가요?`
        : `세 변의 길이의 합이 ${cm(side * 3)}인 정삼각형의 한 변의 길이는 몇 cm인가요?`,
      visual: figure({
        points: trianglePoints(60, 60, side),
        sides: [null, askSum ? cm(side) : '?'],
        equalSides: [[0, 1, 2]],
      }),
      hint: '정삼각형은 세 변의 길이가 모두 같아요.',
      correctAnswer: askSum ? side * 3 : side,
      explanations: steps(
        ['정삼각형의 뜻', '정삼각형은 세 변의 길이가 모두 같은 삼각형이에요.'],
        askSum
          ? [
              '세 변의 길이의 합 구하기',
              `길이가 ${cm(side)}인 변이 3개 있어요.\n${side} × 3 = ${side * 3}${copula(side * 3)}.\n그래서 세 변의 길이의 합은 ${cm(side * 3)}예요.`,
            ]
          : [
              '한 변의 길이 구하기',
              `세 변의 길이의 합을 3으로 똑같이 나누면 한 변의 길이예요.\n${side * 3} ÷ 3 = ${side}${copula(side)}.\n그래서 한 변의 길이는 ${cm(side)}예요.`,
            ],
      ),
    };
  }

  if (type === 'acute_count') {
    const kind = pickOne(ANGLE_KINDS);
    const angles = withThird(pickOne(BY_ANGLE[kind]));
    const acute = angles.filter((a) => a < 90);
    const count = acute.length;
    return {
      ...base,
      subtopic: '삼각형에서 예각의 수',
      question: '그림의 삼각형에서 예각은 모두 몇 개인가요?',
      visual: figure({
        points: byAngles(angles),
        angles: angles.map((a) => `${a}°`),
        rightAngles: angles.flatMap((a, corner) => (a === 90 ? [corner] : [])),
      }),
      hint: '예각은 0°보다 크고 직각보다 작은 각이에요. 세 각을 하나씩 직각과 비교해 보세요.',
      correctAnswer: count,
      explanations: steps(
        ['예각의 뜻', '예각은 0°보다 크고 직각보다 작은 각이에요.'],
        [
          '세 각을 직각과 비교하기',
          [
            `${acute.map((a) => `${a}°`).join(', ')}는 90°보다 작아서 예각이에요.`,
            ...angles
              .filter((a) => a >= 90)
              .map((a) =>
                a === 90
                  ? '90°는 직각이라서 예각이 아니에요.'
                  : `${a}°는 90°보다 커서 예각이 아니에요.`,
              ),
          ].join('\n'),
        ],
        [
          '예각의 수 세기',
          count === 3
            ? `그래서 예각은 모두 ${count}개예요.\n세 각이 모두 예각이라서 이 삼각형은 예각삼각형이에요.`
            : `그래서 예각은 모두 ${count}개예요.\n예각이 ${count}개 있어도 ${WHY[kind]}이라서 이 삼각형은 ${kind}이에요.`,
        ],
      ),
    };
  }

  if (type === 'leg_sum') {
    const { leg, base: other } = pickSides(5, 20);
    const sum = leg * 2 + other;
    const ask = pickOne(['sum', 'leg', 'base'] as const);
    const [shown, equal] = shuffle(iso.legs);
    const sides = place<string | null>(iso.base, ask === 'base' ? '?' : cm(other), null);
    sides[shown] = ask === 'leg' ? '?' : cm(leg);
    const asked = SIDE_NAMES[ask === 'base' ? iso.base : shown];
    const intro = `${legsText(iso)}의 길이가 같은 이등변삼각형 ㄱㄴㄷ`;
    return {
      ...base,
      subtopic: '이등변삼각형의 세 변의 길이의 합',
      question:
        ask === 'sum'
          ? `${intro}의 세 변의 길이의 합은 몇 cm인가요?`
          : `${intro}의 세 변의 길이의 합은 ${cm(sum)}입니다. ${asked}의 길이는 몇 cm인가요?`,
      visual: figure({
        points: pointsFromSides(place(iso.base, other, leg)),
        names: NAMES,
        sides,
        equalSides: [iso.legs],
      }),
      hint: {
        sum: '길이가 같은 두 변을 찾아 세 변의 길이를 모두 알아낸 다음 더해 보세요.',
        leg: '세 변의 길이의 합에서 아는 한 변의 길이를 빼면 무엇이 남는지 생각해 보세요.',
        base: '길이가 같은 두 변의 길이를 먼저 알아내 보세요. 세 변 중에서 두 변을 알면 나머지 한 변도 구할 수 있어요.',
      }[ask],
      correctAnswer: { sum, leg, base: other }[ask],
      explanations: steps(
        [
          '길이가 같은 두 변',
          ask === 'leg'
            ? `${legsText(iso)}의 길이가 같아요.`
            : `${legsText(iso)}의 길이가 같아요. ${SIDE_NAMES[shown]}이 ${cm(leg)}니까 ${SIDE_NAMES[equal]}도 ${cm(leg)}예요.`,
        ],
        ...{
          sum: [
            [
              '세 변의 길이의 합 구하기',
              `세 변의 길이를 모두 더하면 ${leg} + ${leg} + ${other} = ${sum}${copula(sum)}.\n그래서 세 변의 길이의 합은 ${cm(sum)}예요.`,
            ],
          ] as Step[],
          leg: [
            [
              '길이가 같은 두 변의 길이의 합',
              `세 변의 길이의 합에서 ${SIDE_NAMES[iso.base]}의 길이를 빼요.\n${sum} - ${other} = ${leg * 2}${copula(leg * 2)}.\n그래서 길이가 같은 두 변의 길이의 합은 ${cm(leg * 2)}예요.`,
            ],
            [
              '한 변의 길이 구하기',
              `${HALVE_SIDES}\n${leg * 2} ÷ 2 = ${leg}${copula(leg)}.\n그래서 ${asked}의 길이는 ${cm(leg)}예요.`,
            ],
          ] as Step[],
          base: [
            [
              '길이가 같은 두 변의 길이의 합',
              `길이가 같은 두 변의 길이를 더하면 ${leg} + ${leg} = ${leg * 2}${copula(leg * 2)}.`,
            ],
            [
              '나머지 한 변의 길이 구하기',
              `세 변의 길이의 합에서 두 변의 길이의 합을 빼요.\n${sum} - ${leg * 2} = ${other}${copula(other)}.\n그래서 ${asked}의 길이는 ${cm(other)}예요.`,
            ],
          ] as Step[],
        }[ask],
      ),
    };
  }

  if (type === 'rest_angle') {
    const askApex = Math.random() < 0.5;
    const top = askApex ? 180 - 2 * pickApart(30, 75, 5) : pickApart(40, 120, 10);
    const same = (180 - top) / 2;
    const angles = place(iso.apex, top, same);
    const corner = pickOne(iso.equalCorners);
    const labels: (string | null)[] = [null, null, null];
    labels[iso.apex] = askApex ? '?' : `${top}°`;
    labels[corner] = askApex ? `${same}°` : '?';
    const name = ANGLE_NAMES[askApex ? iso.apex : corner];
    return {
      ...base,
      subtopic: '이등변삼각형의 나머지 각',
      question: `${legsText(iso)}의 길이가 같은 이등변삼각형 ㄱㄴㄷ에서 ${name}의 크기는 몇 도인가요?`,
      visual: figure({
        points: byAngles(angles),
        names: NAMES,
        equalSides: [iso.legs],
        angles: labels,
        rightAngles: top === 90 && !askApex ? [iso.apex] : [],
      }),
      hint: ISOSCELES_ANGLES,
      correctAnswer: askApex ? top : same,
      explanations: steps(
        [
          '크기가 같은 두 각 찾기',
          `${equalAngles(NAMES[iso.apex], cornersText(iso))}${
            askApex
              ? `\n${ANGLE_NAMES[corner]}이 ${same}°니까 ${ANGLE_NAMES[iso.equalCorners.find((c) => c !== corner) ?? corner]}도 ${same}°예요.`
              : ''
          }`,
        ],
        [
          '크기가 같은 두 각의 합',
          askApex
            ? `크기가 같은 두 각을 더하면 ${same}° + ${same}° = ${same * 2}°예요.`
            : `${TRIANGLE_SUM}\n크기가 같은 두 각의 합은 180° - ${top}° = ${same * 2}°예요.`,
        ],
        askApex
          ? [
              '나머지 한 각 구하기',
              `${TRIANGLE_SUM}\n${name}의 크기는 180° - ${same * 2}° = ${top}°예요.`,
            ]
          : [
              '한 각의 크기 구하기',
              `${HALVE_ANGLES}\n${name}의 크기는 ${same * 2}° ÷ 2 = ${same}°예요.`,
            ],
      ),
    };
  }

  if (type === 'two_angles') {
    const kind = pickOne(ANGLE_KINDS);
    let pair: number[] = [];
    // The two angles told are always acute, so the third one decides
    const third = () => 180 - pair[0] - pair[1];
    do {
      pair = [5 * randomInt(4, 16), 5 * randomInt(4, 16)];
    } while (
      pair[0] === pair[1] ||
      third() < 20 ||
      kindOf([...pair, third()]) !== kind ||
      (kind === '예각삼각형' && Math.max(...pair, third()) > 80)
    );
    const order = shuffle(ANGLE_KINDS);
    const answer = order.indexOf(kind) + 1;
    return {
      ...base,
      subtopic: '나머지 한 각으로 삼각형 이름 알기',
      question: `세 각 중에서 두 각의 크기가 ${pair[0]}°, ${pair[1]}°인 삼각형은 어떤 삼각형인가요?${order.map((k, i) => `\n${MARKS[i]} ${k}`).join('')}`,
      hint: '두 각만 보고는 알 수 없어요. 삼각형의 세 각의 크기의 합이 180°인 것을 이용해 나머지 한 각을 구해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        ['나머지 한 각 구하기', restAngle(pair[0], pair[1])],
        ['삼각형의 이름', KIND_NOTE],
        [
          '번호 찾기',
          `세 각은 ${pair[0]}°, ${pair[1]}°, ${third()}°예요.\n${largestNote([...pair, third()])}\n그래서 ${kind}이고, 답은 ${answer}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'names') {
    const side = pickOne<SideKind>(['이등변삼각형', '이등변삼각형', '이등변삼각형', '정삼각형']);
    const kind = side === '정삼각형' ? '예각삼각형' : pickOne(ANGLE_KINDS);
    const length = randomInt(4, 12);
    const top =
      side === '정삼각형'
        ? 60
        : {
            예각삼각형: pickOne([40, 50, 70, 80]),
            직각삼각형: 90,
            둔각삼각형: pickOne([100, 110, 120]),
          }[kind];
    const angles = place(iso.apex, top, (180 - top) / 2);
    const visual = figure({
      points: byAngles(angles),
      sides: place(iso.base, side === '정삼각형' ? cm(length) : null, cm(length)),
      angles: side === '정삼각형' || top === 90 ? undefined : angles.map((a) => `${a}°`),
      rightAngles: top === 90 ? [iso.apex] : [],
    });
    const sideNote =
      side === '정삼각형'
        ? '세 변의 길이가 모두 같아서 정삼각형이에요.\n정삼각형은 두 변의 길이도 같으니까 이등변삼각형이라고도 할 수 있어요.'
        : '두 변의 길이가 같아서 이등변삼각형이에요.';
    const angleNote =
      side === '정삼각형'
        ? '정삼각형은 세 각이 모두 60°예요.\n세 각이 모두 예각이라서 예각삼각형이에요.'
        : `${top === 90 ? '직각 표시가 있어서 한 각이 직각이에요.' : largestNote(angles)}\n그래서 ${kind}이에요.`;
    const hint = '변의 길이에 따른 이름과 각의 크기에 따른 이름을 따로 찾아보세요.';
    if (Math.random() < 0.5) {
      const { lines, answer, right } = nameChoices(side, kind);
      return {
        ...base,
        subtopic: '이름이 여러 가지인 삼각형',
        question: `그림에 있는 삼각형의 이름이 될 수 있는 것을 모두 쓴 것은 몇 번인가요?${lines}`,
        visual,
        hint,
        correctAnswer: answer,
        explanations: steps(
          ['변의 길이로 이름 찾기', sideNote],
          ['각의 크기로 이름 찾기', angleNote],
          [
            '번호 찾기',
            `이름이 될 수 있는 것은 ${right.join(', ')}이에요.\n이것을 모두 쓴 것은 ${answer}번이에요.`,
          ],
        ),
      };
    }
    const names = namesOf(side, kind);
    const wrong = pickOne(
      ['정삼각형', '이등변삼각형', ...ANGLE_KINDS].filter((name) => !names.includes(name)),
    );
    const order = shuffle([...shuffle(names).slice(0, 2), wrong]);
    const answer = order.indexOf(wrong) + 1;
    return {
      ...base,
      subtopic: '이름이 여러 가지인 삼각형',
      question: `그림에 있는 삼각형의 이름이 될 수 없는 것은 몇 번인가요?${order.map((name, i) => `\n${MARKS[i]} ${name}`).join('')}`,
      visual,
      hint,
      correctAnswer: answer,
      explanations: steps(
        ['변의 길이로 이름 찾기', sideNote],
        ['각의 크기로 이름 찾기', angleNote],
        [
          '번호 찾기',
          `${
            wrong === '정삼각형'
              ? `정삼각형은 세 각이 모두 60°인데, 이 삼각형에는 ${top}°인 각이 있어요.`
              : `각의 크기에 따른 이름은 ${kind} 하나뿐이에요.`
          }\n그래서 ${josa(wrong, '은')} 이름이 될 수 없고, 답은 ${answer}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'statements') {
    const askRight = Math.random() < 0.5;
    const [one] = shuffle(STATEMENTS.filter((s) => s.is === askRight));
    const others = shuffle(STATEMENTS.filter((s) => s.is !== askRight)).slice(0, 2);
    const order = shuffle([one, ...others]);
    const answer = order.indexOf(one) + 1;
    return {
      ...base,
      subtopic: '삼각형에 대한 설명',
      question: `삼각형에 대한 설명으로 ${askRight ? '옳은' : '잘못된'} 것은 몇 번인가요?${order.map((s, i) => `\n${MARKS[i]} ${s.text}`).join('')}`,
      hint: '“모두”라고 한 설명은 맞지 않는 삼각형이 하나라도 있으면 잘못된 설명이에요. “~도 있습니다”라고 한 설명은 그런 삼각형이 하나라도 있으면 옳은 설명이에요.',
      correctAnswer: answer,
      explanations: steps(
        ...order.map(
          (s, i): Step => [
            `${MARKS[i]} 살펴보기`,
            `${s.why} 그래서 ${s.is ? '옳은' : '잘못된'} 설명이에요.`,
          ],
        ),
        ['번호 찾기', `${askRight ? '옳은' : '잘못된'} 설명은 ${answer}번이에요.`],
      ),
    };
  }

  if (type === 'strip') {
    const count = randomInt(2, 5);
    const side = randomInt(3, 12);
    const around = (count + 2) * side;
    const askAround = Math.random() < 0.5;
    // Bottom and top corners take turns, and each three in a row make one triangle
    const zigzag = Array.from(
      { length: count + 2 },
      (_, i): Point => [(i * side) / 2, i % 2 ? side * sin(60) : 0],
    );
    const [last, before] = count % 2 ? [count + 1, count] : [count, count + 1];
    // Sides of the triangles along the bottom and along the top; one more at each end
    const [below, above] = [Math.floor((count + 1) / 2), Math.floor(count / 2)];
    return {
      ...base,
      subtopic: '이어 붙인 정삼각형',
      question: askAround
        ? `한 변의 길이가 ${cm(side)}인 정삼각형 ${count}개를 이어 붙여 그림과 같은 도형을 만들었습니다. 이 도형의 바깥쪽 선의 길이의 합은 몇 cm인가요?`
        : `크기가 같은 정삼각형 ${count}개를 이어 붙여 그림과 같은 도형을 만들었습니다. 바깥쪽 선의 길이의 합이 ${cm(around)}일 때, 정삼각형의 한 변의 길이는 몇 cm인가요?`,
      visual: figure({
        points: [zigzag[0], zigzag[last], zigzag[before], zigzag[1]],
        sides: [null, null, null, askAround ? cm(side) : '?'],
        lines: zigzag.slice(1, count).map((from, i) => ({ from, to: zigzag[i + 2] })),
      }),
      hint: '정삼각형은 세 변의 길이가 모두 같아요. 바깥쪽 선에 정삼각형의 변이 몇 개 있는지 세어 보세요.',
      correctAnswer: askAround ? around : side,
      explanations: steps(
        ['정삼각형의 성질', '정삼각형은 세 변의 길이가 모두 같아요.'],
        [
          '바깥쪽 변의 수 세기',
          `정삼각형의 변이 아래쪽에 ${below}개, 위쪽에 ${above}개, 양쪽 끝에 하나씩 2개 있어요.\n모두 더하면 ${below} + ${above} + 2 = ${count + 2}${copula(count + 2)}.\n그래서 바깥쪽 선에는 정삼각형의 변이 모두 ${count + 2}개 있어요.\n안쪽에 있는 변은 세지 않아요.`,
        ],
        askAround
          ? [
              '길이의 합 구하기',
              `길이가 ${cm(side)}인 변이 ${count + 2}개 있어요.\n${side} × ${count + 2} = ${around}${copula(around)}.\n그래서 바깥쪽 선의 길이의 합은 ${cm(around)}예요.`,
            ]
          : [
              '한 변의 길이 구하기',
              `바깥쪽 선의 길이의 합을 변의 수 ${josa(count + 2, '으로')} 나눠요.\n${around} ÷ ${count + 2} = ${side}${copula(side)}.\n그래서 정삼각형의 한 변의 길이는 ${cm(side)}예요.`,
            ],
      ),
    };
  }

  if (type === 'two_sides') {
    let [short, long] = [0, 0];
    // Twice the shorter one is longer than the other, so both cases really make a triangle
    while (short >= long || long > short * 2 - 2) {
      [short, long] = [randomInt(4, 15), randomInt(5, 20)];
    }
    const askLong = Math.random() < 0.5;
    const answer = askLong ? short + long * 2 : short * 2 + long;
    const [a, b] = shuffle([short, long]);
    return {
      ...base,
      subtopic: '두 변을 아는 이등변삼각형',
      question: `두 변의 길이가 ${cm(a)}, ${cm(b)}인 이등변삼각형이 있습니다. 세 변의 길이의 합이 될 수 있는 길이는 두 가지입니다. 그중 더 ${askLong ? '긴' : '짧은'} 것은 몇 cm인가요?`,
      hint: '이등변삼각형은 두 변의 길이가 같아요. 나머지 한 변의 길이가 될 수 있는 것을 모두 생각해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '나머지 한 변의 길이',
          `이등변삼각형은 두 변의 길이가 같아요.\n그래서 나머지 한 변은 ${cm(a)}일 수도 있고 ${cm(b)}일 수도 있어요.`,
        ],
        [
          '세 변의 길이의 합 구하기',
          `나머지 한 변이 ${cm(short)}이면 ${short} + ${short} + ${long} = ${cm(short * 2 + long)}예요.\n나머지 한 변이 ${cm(long)}이면 ${short} + ${long} + ${long} = ${cm(short + long * 2)}예요.`,
        ],
        ['답 고르기', `둘 중에서 더 ${askLong ? '긴' : '짧은'} 것은 ${cm(answer)}예요.`],
      ),
    };
  }

  if (type === 'one_angle') {
    const ask = pickOne(['different', 'different', 'same', 'obtuse'] as const);
    const given =
      ask === 'obtuse'
        ? 10 * randomInt(10, 14)
        : ask === 'same'
          ? pickApart(20, 80, 10)
          : pickApart(20, 80, 5);
    const rest = 180 - given;
    const answer = ask === 'different' ? 180 - given * 2 : rest / 2;
    return {
      ...base,
      subtopic: '한 각을 아는 이등변삼각형',
      question: {
        different: `한 각의 크기가 ${given}°인 이등변삼각형이 있습니다. 나머지 두 각의 크기가 서로 다를 때, 두 각 중에서 ${given}°가 아닌 각의 크기는 몇 도인가요?`,
        same: `한 각의 크기가 ${given}°인 이등변삼각형이 있습니다. 나머지 두 각의 크기가 서로 같을 때, 그중 한 각의 크기는 몇 도인가요?`,
        obtuse: `한 각의 크기가 ${given}°인 이등변삼각형이 있습니다. 나머지 두 각 중에서 한 각의 크기는 몇 도인가요?`,
      }[ask],
      hint: `이등변삼각형은 두 각의 크기가 같아요. ${given}°인 각이 두 개인지 하나인지 먼저 생각해 보세요.`,
      correctAnswer: answer,
      explanations:
        ask === 'different'
          ? steps(
              [
                '크기가 같은 두 각 찾기',
                `이등변삼각형은 두 각의 크기가 같아요.\n나머지 두 각의 크기가 서로 다르니까 그중 한 각이 ${given}°예요.`,
              ],
              [
                '크기가 같은 두 각의 합',
                `${given}°인 두 각을 더하면 ${given}° + ${given}° = ${given * 2}°예요.`,
              ],
              [
                '남은 한 각 구하기',
                `${TRIANGLE_SUM}\n${given}°가 아닌 각의 크기는 180° - ${given * 2}° = ${answer}°예요.`,
              ],
            )
          : steps(
              [
                '크기가 같은 두 각 찾기',
                ask === 'same'
                  ? '문제에서 나머지 두 각의 크기가 서로 같다고 했어요.'
                  : `이등변삼각형은 두 각의 크기가 같아요.\n${given}°인 각이 두 개이면 두 각의 합이 180°보다 커져서 삼각형이 될 수 없어요.\n그래서 나머지 두 각의 크기가 서로 같아요.`,
              ],
              [
                '나머지 두 각의 합',
                `${TRIANGLE_SUM}\n나머지 두 각의 합은 180° - ${given}° = ${rest}°예요.`,
              ],
              [
                '한 각의 크기 구하기',
                `${HALVE_ANGLES}\n한 각의 크기는 ${rest}° ÷ 2 = ${answer}°예요.`,
              ],
            ),
    };
  }

  if (type === 'same_sum') {
    let { leg, base: other } = pickSides(5, 16);
    while ((leg * 2 + other) % 3) ({ leg, base: other } = pickSides(5, 16));
    const sum = leg * 2 + other;
    const side = sum / 3;
    const ask = pickOne(['leg', 'base', 'side'] as const);
    const sides = place<string | null>(1, ask === 'base' ? '?' : cm(other), null);
    sides[2] = ask === 'leg' ? '?' : cm(leg);
    const asked = {
      leg: '이등변삼각형 나에서 길이가 같은 두 변 중 한 변의 길이는',
      base: '이등변삼각형 나에서 길이가 다른 한 변의 길이는',
      side: '정삼각형 가의 한 변의 길이는',
    }[ask];
    return {
      ...base,
      subtopic: '세 변의 길이의 합이 같은 두 삼각형',
      question: `정삼각형 가와 이등변삼각형 나는 세 변의 길이의 합이 서로 같습니다. ${asked} 몇 cm인가요?`,
      visual: figure(
        {
          points: trianglePoints(60, 60, side),
          sides: [null, ask === 'side' ? '?' : cm(side)],
          equalSides: [[0, 1, 2]],
          title: '가',
        },
        {
          points: pointsFromSides([leg, other, leg]),
          sides,
          equalSides: [[0, 2]],
          title: '나',
        },
      ),
      hint: '한 삼각형의 세 변의 길이의 합을 먼저 구해 보세요. 다른 삼각형의 세 변의 길이의 합도 그와 같아요.',
      correctAnswer: { leg, base: other, side }[ask],
      explanations: steps(
        ask === 'side'
          ? [
              '이등변삼각형 나의 세 변의 길이의 합',
              `길이가 같은 두 변은 ${cm(leg)}씩이고, 나머지 한 변은 ${cm(other)}예요.\n${leg} + ${leg} + ${other} = ${sum}${copula(sum)}.\n그래서 세 변의 길이의 합은 ${cm(sum)}예요.`,
            ]
          : [
              '정삼각형 가의 세 변의 길이의 합',
              `정삼각형은 세 변의 길이가 모두 같아요.\n${side} × 3 = ${sum}${copula(sum)}.\n그래서 세 변의 길이의 합은 ${cm(sum)}예요.`,
            ],
        ...{
          leg: [
            [
              '길이가 같은 두 변의 길이의 합',
              `이등변삼각형 나의 세 변의 길이의 합도 ${cm(sum)}예요.\n여기서 길이가 다른 한 변의 길이를 빼면 ${sum} - ${other} = ${leg * 2}${copula(leg * 2)}.\n그래서 길이가 같은 두 변의 길이의 합은 ${cm(leg * 2)}예요.`,
            ],
            [
              '한 변의 길이 구하기',
              `${HALVE_SIDES}\n${leg * 2} ÷ 2 = ${leg}${copula(leg)}.\n그래서 한 변의 길이는 ${cm(leg)}예요.`,
            ],
          ] as Step[],
          base: [
            [
              '길이가 같은 두 변의 길이의 합',
              `이등변삼각형 나에서 길이가 같은 두 변은 ${cm(leg)}씩이에요.\n두 변의 길이를 더하면 ${leg} + ${leg} = ${leg * 2}${copula(leg * 2)}.`,
            ],
            [
              '나머지 한 변의 길이 구하기',
              `이등변삼각형 나의 세 변의 길이의 합도 ${cm(sum)}예요.\n여기서 두 변의 길이의 합을 빼면 ${sum} - ${leg * 2} = ${other}${copula(other)}.\n그래서 길이가 다른 한 변의 길이는 ${cm(other)}예요.`,
            ],
          ] as Step[],
          side: [
            [
              '정삼각형의 한 변의 길이 구하기',
              `정삼각형 가의 세 변의 길이의 합도 ${cm(sum)}예요.\n세 변의 길이가 모두 같으니까 3으로 나눠요.\n${sum} ÷ 3 = ${side}${copula(side)}.\n그래서 정삼각형 가의 한 변의 길이는 ${cm(side)}예요.`,
            ],
          ] as Step[],
        }[ask],
      ),
    };
  }

  if (type === 'joined') {
    // 이등변삼각형 ㄱㄷㄹ stands on 변 ㄱㄷ of the equilateral one; its equal sides meet at this corner
    const apex = pickOne(['ㄱ', 'ㄷ', 'ㄹ'] as const);
    const given = apex === 'ㄹ' ? pickApart(40, 120, 10) : pickApart(40, 75, 5);
    const far = 180 - given * 2;
    const half = (180 - given) / 2;
    // Angles of 이등변삼각형 ㄱㄷㄹ at ㄱ and ㄷ
    const at = {
      ㄱ: { ㄱ: far, ㄷ: given },
      ㄷ: { ㄱ: given, ㄷ: far },
      ㄹ: { ㄱ: half, ㄷ: half },
    }[apex];
    const corner = pickOne(['ㄱ', 'ㄷ'] as const);
    const part = at[corner];
    const answer = 60 + part;
    const length = (6 * sin(at.ㄱ)) / sin(given);
    const legs = { ㄱ: '변 ㄱㄷ과 변 ㄱㄹ', ㄷ: '변 ㄱㄷ과 변 ㄷㄹ', ㄹ: '변 ㄱㄹ과 변 ㄷㄹ' }[
      apex
    ];
    const inner = { ㄱ: '각 ㄷㄱㄹ', ㄷ: '각 ㄱㄷㄹ' }[corner];
    const same = {
      ㄱ: '각 ㄱㄷㄹ과 각 ㄱㄹㄷ',
      ㄷ: '각 ㄷㄱㄹ과 각 ㄱㄹㄷ',
      ㄹ: '각 ㄷㄱㄹ과 각 ㄱㄷㄹ',
    }[apex];
    const asked = { ㄱ: '각 ㄴㄱㄹ', ㄷ: '각 ㄴㄷㄹ' }[corner];
    // The corner of the equilateral triangle that is one part of the angle asked for
    const regular = { ㄱ: '각 ㄴㄱㄷ', ㄷ: '각 ㄴㄷㄱ' }[corner];
    // The angle as large as the one given at ㄹ, where the equal sides do not meet at ㄹ
    const twin = { ㄱ: '각 ㄱㄷㄹ', ㄷ: '각 ㄷㄱㄹ', ㄹ: '' }[apex];
    return {
      ...base,
      subtopic: '이어 붙인 두 삼각형의 각',
      question: `정삼각형 ㄱㄴㄷ과 이등변삼각형 ㄱㄷㄹ을 이어 붙인 그림입니다. ${legs}의 길이가 같을 때, ${asked}의 크기는 몇 도인가요?`,
      visual: figure({
        points: [
          ...trianglePoints(60, 60, 6),
          [6 + length * cos(120 - at.ㄷ), length * sin(120 - at.ㄷ)],
        ],
        names: 'ㄱㄴㄷㄹ',
        diagonals: [[0, 2]],
        angles: [corner === 'ㄱ' ? '?' : null, null, corner === 'ㄷ' ? '?' : null, `${given}°`],
        rightAngles: given === 90 ? [3] : [],
        // 변 ㄱㄷ is as long as the other sides of the equilateral triangle
        equalSides:
          apex === 'ㄹ'
            ? [
                [0, 1],
                [2, 3],
              ]
            : [[0, 1, apex === 'ㄷ' ? 2 : 3]],
      }),
      hint: `${asked}은 정삼각형의 한 각과 이등변삼각형의 한 각으로 나누어져 있어요. 두 각의 크기를 따로 알아보세요.`,
      correctAnswer: answer,
      explanations: steps(
        [
          '정삼각형의 한 각',
          `정삼각형은 세 각의 크기가 모두 60°예요. 그래서 ${regular}은 60°예요.`,
        ],
        [
          '크기가 같은 두 각 찾기',
          `${equalAngles(apex, same)}${apex === 'ㄹ' ? '' : `\n각 ㄱㄹㄷ이 ${given}°니까 ${twin}도 ${given}°예요.`}`,
        ],
        apex === 'ㄹ'
          ? [
              '이등변삼각형의 한 각',
              `${TRIANGLE_SUM}\n크기가 같은 두 각의 합은 180° - ${given}° = ${half * 2}°예요.\n두 각의 크기가 같으니까 ${inner}은 ${half * 2}° ÷ 2 = ${half}°예요.`,
            ]
          : corner === apex && [
              '이등변삼각형의 한 각',
              `크기가 같은 두 각의 합은 ${given}° + ${given}° = ${given * 2}°예요.\n나머지 한 각인 ${inner}은 180° - ${given * 2}° = ${far}°예요.`,
            ],
        [
          '두 각의 합 구하기',
          `${asked}은 ${regular}과 ${inner}을 이어 붙인 각이에요.\n${asked}의 크기는 60° + ${part}° = ${answer}°예요.`,
        ],
      ),
    };
  }

  if (type === 'extended') {
    const askTop = Math.random() < 0.5;
    const top = askTop ? 180 - 2 * pickApart(30, 70, 5) : pickApart(40, 120, 10);
    const same = (180 - top) / 2;
    const outer = 180 - same;
    const [peak, start, end] = trianglePoints(same, same, 6);
    const straight = '각 ㄱㄷㄴ과 각 ㄱㄷㄹ을 합하면 직선이 되어 180°예요.';
    return {
      ...base,
      subtopic: '한 변을 늘인 이등변삼각형',
      question: `변 ㄱㄴ과 변 ㄱㄷ의 길이가 같은 이등변삼각형 ㄱㄴㄷ에서 변 ㄴㄷ을 점 ㄹ까지 곧게 늘였습니다. ${
        askTop
          ? `각 ㄱㄷㄹ의 크기가 ${outer}°일 때, 각 ㄴㄱㄷ의 크기는 몇 도인가요?`
          : `각 ㄴㄱㄷ의 크기가 ${top}°일 때, 각 ㄱㄷㄹ의 크기는 몇 도인가요?`
      }`,
      visual: figure({
        points: [start, peak, end, [9.5, 0]],
        open: true,
        names: 'ㄴㄱㄷㄹ',
        angles: [null, askTop ? '?' : `${top}°`, askTop ? `${outer}°` : '?'],
        rightAngles: top === 90 && !askTop ? [1] : [],
        equalSides: [[0, 1]],
        lines: [{ from: start, to: end }],
      }),
      hint: '한 직선이 이루는 각은 180°예요. 이등변삼각형에서 크기가 같은 두 각도 찾아보세요.',
      correctAnswer: askTop ? top : outer,
      explanations: askTop
        ? steps(
            ['각 ㄱㄷㄴ의 크기', `${straight}\n각 ㄱㄷㄴ은 180° - ${outer}° = ${same}°예요.`],
            [
              '크기가 같은 두 각',
              `${equalAngles('ㄱ', '각 ㄱㄴㄷ과 각 ㄱㄷㄴ')}\n그래서 각 ㄱㄴㄷ도 ${same}°예요.`,
            ],
            [
              '각 ㄴㄱㄷ의 크기 구하기',
              `크기가 같은 두 각의 합은 ${same}° + ${same}° = ${same * 2}°예요.\n각 ㄴㄱㄷ의 크기는 180° - ${same * 2}° = ${top}°예요.`,
            ],
          )
        : steps(
            [
              '크기가 같은 두 각의 합',
              `${equalAngles('ㄱ', '각 ㄱㄴㄷ과 각 ㄱㄷㄴ')}\n두 각의 합은 180° - ${top}° = ${same * 2}°예요.`,
            ],
            ['각 ㄱㄷㄴ의 크기', `${HALVE_ANGLES}\n각 ㄱㄷㄴ은 ${same * 2}° ÷ 2 = ${same}°예요.`],
            [
              '각 ㄱㄷㄹ의 크기 구하기',
              `${straight}\n각 ㄱㄷㄹ의 크기는 180° - ${same}° = ${outer}°예요.`,
            ],
          ),
    };
  }

  const side = pickOne<SideKind>([
    '이등변삼각형',
    '이등변삼각형',
    '세 변의 길이가 모두 다른 삼각형',
    '정삼각형',
  ]);
  const kind = side === '정삼각형' ? '예각삼각형' : pickOne(ANGLE_KINDS);
  let angles: number[] = [60, 60, 60];
  if (side !== '정삼각형') {
    const wanted = side === '이등변삼각형' ? 2 : 3;
    do {
      const first = 5 * randomInt(4, 16);
      const second = wanted === 2 ? first : 5 * randomInt(4, 16);
      angles = [first, second, 180 - first - second];
    } while (
      angles[2] < 20 ||
      new Set(angles).size !== wanted ||
      kindOf(angles) !== kind ||
      (kind === '예각삼각형' && Math.max(...angles) > 80)
    );
  }
  // Two acute angles are told, in an isosceles triangle also ones that do not look equal yet
  const told = shuffle(angles.filter((a) => a < 90)).slice(0, 2);
  const rest = 180 - told[0] - told[1];
  const all = [...told, rest];
  const three = all.map((a) => `${a}°`).join(', ');
  const twice = all.find((a, i) => all.indexOf(a) !== i);
  const { lines, answer, right } = nameChoices(side, kind);
  return {
    ...base,
    subtopic: '두 각으로 이름 모두 찾기',
    question: `세 각 중에서 두 각의 크기가 ${told[0]}°, ${told[1]}°인 삼각형이 있습니다. 이 삼각형의 이름이 될 수 있는 것을 모두 쓴 것은 몇 번인가요?${lines}`,
    hint: '먼저 나머지 한 각을 구해 보세요. 그다음 크기가 같은 각이 있는지, 가장 큰 각이 직각보다 큰지 살펴보세요.',
    correctAnswer: answer,
    explanations: steps(
      ['나머지 한 각 구하기', restAngle(told[0], told[1])],
      [
        '변의 길이에 따른 이름',
        {
          정삼각형: `세 각 ${three}의 크기가 모두 같아요.\n세 각의 크기가 모두 같은 삼각형은 정삼각형이에요.\n정삼각형은 이등변삼각형이라고도 할 수 있어요.`,
          이등변삼각형: `세 각 ${three} 중에서 ${twice}°인 각이 두 개예요.\n두 각의 크기가 같은 삼각형은 이등변삼각형이에요.`,
          '세 변의 길이가 모두 다른 삼각형': `세 각 ${three}의 크기가 모두 달라요.\n그래서 이등변삼각형도 정삼각형도 아니에요.`,
        }[side],
      ],
      ['각의 크기에 따른 이름', `${largestNote(all)}\n그래서 ${kind}이에요.`],
      [
        '번호 찾기',
        `이름이 될 수 있는 것은 ${right.join(', ')}이에요.\n이것을 모두 쓴 것은 ${answer}번이에요.`,
      ],
    ),
  };
}
