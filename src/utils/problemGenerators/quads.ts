import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';

type Vec = [number, number];
type Draft = Pick<
  Problem,
  'subtopic' | 'question' | 'visual' | 'hint' | 'correctAnswer' | 'explanations'
>;

const MARKS = '①②③';
const LINE_NAMES = '가나다라마';
const CORNERS = 'ㄱㄴㄷㄹ';
// ㄱ is at the top left and the other corners follow counterclockwise, so side i runs from corner i to the next
const SIDES = ['ㄱㄴ', 'ㄴㄷ', 'ㄹㄷ', 'ㄱㄹ'];
const ANGLES = ['ㄴㄱㄹ', 'ㄱㄴㄷ', 'ㄴㄷㄹ', 'ㄱㄹㄷ'];

const PERPENDICULAR =
  '두 직선이 만나서 이루는 각이 직각일 때 두 직선은 서로 수직이에요. 이때 한 직선을 다른 직선에 대한 수선이라고 해요.';
const PARALLEL =
  '아무리 길게 늘여도 서로 만나지 않는 두 직선을 평행하다고 해요. 평행한 두 직선을 평행선이라고 해요.';
const DISTANCE =
  '평행선의 한 직선에서 다른 직선에 수선(직각으로 만나는 선분)을 그어요. 이 수선의 길이가 평행선 사이의 거리예요.';

const cm = (n: number) => `${n}cm`;
// The result that ends a sentence: "36이에요", "35예요"
const closed = (n: number) => `${n}${copula(n)}`;
// Halving twice is easier in the head than dividing by 4 once the number is past the times table
const quartered = (n: number) =>
  n <= 40
    ? `${n} ÷ 4 = ${closed(n / 4)}.`
    : `4로 나누기는 반으로 두 번 나누면 쉬워요. ${n} ÷ 2 = ${n / 2}, ${n / 2} ÷ 2 = ${closed(n / 4)}.`;
const round = (n: number) => Math.round(n * 1000) / 1000;
const figure = (shapes: FigureShape | FigureShape[], grid?: boolean): ProblemVisual => ({
  kind: 'figure',
  shapes: [shapes].flat(),
  ...(grid && { grid }),
});
const withChoices = (question: string, choices: string[]) =>
  [question, ...choices.map((text, i) => `${MARKS[i]} ${text}`)].join('\n');

// The same drawing with every point moved
function moved(shape: FigureShape, move: (p: Vec) => Vec): FigureShape {
  return {
    ...shape,
    points: shape.points.map(move),
    lines: shape.lines?.map((l) => ({ ...l, from: move(l.from), to: move(l.to) })),
    rightMarks: shape.rightMarks?.map(({ at, toward: [a, b] }) => ({
      at: move(at),
      toward: [move(a), move(b)],
    })),
  };
}
const turn =
  (degree: number) =>
  ([x, y]: Vec): Vec => {
    const [cos, sin] = [Math.cos((degree * Math.PI) / 180), Math.sin((degree * Math.PI) / 180)];
    return [round(x * cos - y * sin), round(x * sin + y * cos)];
  };

// 평행사변형 ㄱㄴㄷㄹ from 변 ㄴㄷ, 변 ㄱㄴ and 각 ㄱㄴㄷ
function slanted(base: number, side: number, degree: number): Vec[] {
  const [x, y] = turn(degree)([side, 0]);
  return [
    [x, y],
    [0, 0],
    [base, 0],
    [round(base + x), y],
  ];
}

function findPerpendicular(): Draft {
  const answer = randomInt(0, 2);
  let shape: FigureShape;
  const grid = Math.random() < 0.5;
  // The grid lines 직선 가 and the answer follow
  let [along, across] = ['가로', '세로'];
  if (grid) {
    // Squares each line drifts over two rows. Neighbours leaning toward each other by more would cross
    let leans = [0, 0, 0];
    do {
      leans = shuffle([-2, -1, 1, 2]).slice(0, 2);
      leans.splice(answer, 0, 0);
    } while (Math.abs(leans[0] - leans[1]) > 2 || Math.abs(leans[1] - leans[2]) > 2);
    shape = {
      points: [],
      lines: [
        { from: [0, 0], to: [10, 0], text: '가' },
        ...leans.map((lean, i) => ({
          from: [2 + i * 3 - lean, -2] as Vec,
          to: [2 + i * 3 + lean, 2] as Vec,
          text: LINE_NAMES[i + 1],
        })),
      ],
    };
    if (Math.random() < 0.5) {
      shape = moved(shape, ([x, y]) => [y, x]);
      [along, across] = [across, along];
    }
  } else {
    const at = (i: number) => 1.5 + i * 3;
    shape = moved(
      {
        points: [],
        lines: [
          { from: [0, 0], to: [9, 0], text: '가' },
          ...[0, 1, 2].map((i) => {
            const degree = i === answer ? 90 : 90 + randomInt(25, 35) * pickOne([-1, 1]);
            const [x, y] = turn(degree)([1.8, 0]);
            return {
              from: [at(i) - x, -y] as Vec,
              to: [at(i) + x, y] as Vec,
              text: LINE_NAMES[i + 1],
            };
          }),
        ],
        rightMarks: [
          {
            at: [at(answer), 0],
            toward: [
              [at(answer) + 1, 0],
              [at(answer), 1],
            ],
          },
        ],
      },
      turn(pickOne([-20, 0, 20, 90])),
    );
  }
  const name = LINE_NAMES[answer + 1];
  return {
    subtopic: '수직인 직선 찾기',
    question: withChoices(
      pickOne(['직선 가와 서로 수직인 직선은 몇 번인가요?', '직선 가에 대한 수선은 몇 번인가요?']),
      [0, 1, 2].map((i) => `직선 ${LINE_NAMES[i + 1]}`),
    ),
    visual: figure(shape, grid),
    hint: `두 직선이 만나서 이루는 각이 직각이면 서로 수직이에요. ${grid ? '모눈의 가로선과 세로선이 만나는 각은 직각이에요.' : '그림에서 직각 표시를 찾아보세요.'}`,
    correctAnswer: answer + 1,
    explanations: steps(
      ['수직과 수선', PERPENDICULAR],
      grid
        ? [
            '모눈의 선 살펴보기',
            `직선 가는 모눈의 ${along}선을, 직선 ${name}는 모눈의 ${across}선을 따라 그었어요. 모눈의 가로선과 세로선은 직각으로 만나요.`,
          ]
        : ['직각 표시 찾기', `직각 표시가 있는 곳에서 직선 가와 직선 ${name}가 만나요.`],
      [
        '수직인 직선 고르기',
        `직선 가와 직각으로 만나는 직선은 직선 ${name}예요. 그래서 답은 ${answer + 1}번이에요.`,
      ],
    ),
  };
}

// How a line on the grid runs: the grid line it follows, or the squares it goes up or down on its way to the right
function runOf({ from, to }: { from: Vec; to: Vec }): string {
  const [dx, dy] =
    to[0] >= from[0] ? [to[0] - from[0], to[1] - from[1]] : [from[0] - to[0], from[1] - to[1]];
  if (dx === 0) return '모눈의 세로선을 따라 그었어요';
  if (dy === 0) return '모눈의 가로선을 따라 그었어요';
  return `오른쪽으로 ${dx}칸 갈 때 ${dy > 0 ? `위로 ${dy}칸 올라가요` : `아래로 ${-dy}칸 내려가요`}`;
}

// Lines next to each other that run over `rows` squares while moving `lean` squares sideways, two or more apart
function rowOfLines(leans: number[], rows: number): FigureShape {
  let x = 0;
  const lines = leans.map((lean, i) => {
    if (i > 0) x += 2 + Math.max(0, leans[i - 1] - lean);
    return { from: [x, 0] as Vec, to: [x + lean, rows] as Vec, text: LINE_NAMES[i] };
  });
  const shape = { points: [], lines };
  return x < 9 && Math.random() < 0.5 ? moved(shape, ([a, b]) => [b, a]) : shape;
}

function findParallel(difficulty: Difficulty): Draft {
  const easy = difficulty === 'easy';
  // Easy lines follow the grid or cut its squares in half; the others need counting
  const own = pickOne(easy ? [-3, 0, 3] : [-3, -2, -1, 1, 2, 3]);
  const answer = randomInt(0, 2);
  const leans = shuffle(
    [-3, -2, -1, 0, 1, 2, 3].filter((k) => k !== own && Math.abs(k - own) <= (easy ? 3 : 2)),
  ).slice(0, 2);
  leans.splice(answer, 0, own);
  const rows = easy ? 3 : 4;
  const name = LINE_NAMES[answer + 1];
  const shape = rowOfLines([own, ...leans], rows);
  const [first, ...others] = shape.lines ?? [];
  return {
    subtopic: '평행한 직선 찾기',
    question: withChoices(
      pickOne([
        '직선 가와 평행한 직선은 몇 번인가요?',
        '직선 가와 아무리 길게 늘여도 만나지 않는 직선은 몇 번인가요?',
      ]),
      [0, 1, 2].map((i) => `직선 ${LINE_NAMES[i + 1]}`),
    ),
    visual: figure(shape, true),
    hint: '모눈의 칸을 세어 두 직선 사이의 간격이 어디에서나 같은지 살펴보세요. 간격이 점점 좁아지면 길게 늘였을 때 만나요.',
    correctAnswer: answer + 1,
    explanations: steps(
      ['평행한 두 직선', PARALLEL],
      ['직선 가 살펴보기', `모눈의 칸을 세어 보면 직선 가는 ${runOf(first)}.`],
      [
        '똑같이 놓인 직선 찾기',
        `직선 ${name}도 ${runOf(others[answer])}. 그래서 직선 가와 직선 ${name} 사이의 간격은 어디에서나 같아요.`,
      ],
      [
        '번호 고르기',
        `간격이 같은 두 직선은 아무리 길게 늘여도 만나지 않아서 평행해요. 그래서 답은 ${answer + 1}번이에요.`,
      ],
    ),
  };
}

// Whole-number lengths of slanted segments between lines this far apart, as [squares sideways, length]
const SLANTS: Record<number, [across: number, length: number][]> = {
  3: [[4, 5]],
  4: [[3, 5]],
  6: [[8, 10]],
  8: [[6, 10]],
  9: [[12, 15]],
  12: [
    [5, 13],
    [9, 15],
    [16, 20],
  ],
  15: [
    [8, 17],
    [20, 25],
  ],
  16: [[12, 20]],
  20: [
    [15, 25],
    [21, 29],
  ],
  24: [
    [7, 25],
    [10, 26],
    [18, 30],
  ],
};
const GAPS = Object.keys(SLANTS).map(Number);

// A dashed segment with its length, and the square mark where it stands on the lower line at a right angle
const segment = (from: Vec, to: Vec, length: number) => ({
  from,
  to,
  text: cm(length),
  dashed: true,
});
// The same between two heights, given where its middle stands
const leaning = (middle: number, [top, bottom]: Vec, [across, length]: Vec) =>
  segment([middle - across / 2, top], [middle + across / 2, bottom], length);
const standing = ([x, y]: Vec): NonNullable<FigureShape['rightMarks']>[number] => ({
  at: [x, y],
  toward: [
    [x + 1, y],
    [x, y + 1],
  ],
});

function parallelDistance(): Draft {
  const gap = pickOne(GAPS);
  const [across, length] = pickOne(SLANTS[gap]);
  // One slanted segment only: a third length would not fit beside its own segment. The middles stand
  // far enough apart for a length to be written next to each.
  const edge = gap * 0.35;
  const apart = across / 2 + gap * 0.85;
  const width = edge * 2 + apart + across / 2;
  const uprightFirst = Math.random() < 0.5;
  const foot = uprightFirst ? edge : width - edge;
  const middle = uprightFirst ? foot + apart : foot - apart;
  const slant = leaning(middle, Math.random() < 0.5 ? [gap, 0] : [0, gap], [across, length]);
  return {
    subtopic: '평행선 사이의 거리',
    question: '직선 가와 직선 나는 서로 평행합니다. 그림에서 평행선 사이의 거리는 몇 cm인가요?',
    visual: figure(
      moved(
        {
          points: [],
          lines: [
            { from: [0, gap], to: [width, gap], text: '가' },
            { from: [0, 0], to: [width, 0], text: '나' },
            segment([foot, gap], [foot, 0], gap),
            slant,
          ],
          rightMarks: [standing([foot, 0])],
        },
        turn(pickOne([-15, 0, 0, 15])),
      ),
    ),
    hint: '평행선 사이의 거리는 비스듬한 선분이 아니라 두 직선에 수직인 선분의 길이예요. 직각 표시를 찾아보세요.',
    correctAnswer: gap,
    explanations: steps(
      ['평행선 사이의 거리', DISTANCE],
      [
        '수선 찾기',
        `${cm(length)}인 선분은 비스듬해요. 직각 표시가 있는 수선의 길이는 ${cm(gap)}예요.`,
      ],
      ['거리 말하기', `수선의 길이가 거리니까 평행선 사이의 거리는 ${cm(gap)}예요.`],
    ),
  };
}

function threeParallels(difficulty: Difficulty): Draft {
  // Slanted lengths that fit one gap beside the other. A flat one makes the picture so wide that the lower of the
  // two gaps has no height for a length. One as long as the other gap or as both together would be taken for a
  // distance, and in a hard problem that distance is the answer.
  const slantsFor = (gap: number, other: number) =>
    SLANTS[gap].filter(
      ([across, length], i) =>
        (i === 0 || across < (gap + other) * 0.9) && length !== gap + other && length !== other,
    );
  let [upper, lower] = [0, 0];
  do [upper, lower] = [pickOne(GAPS), pickOne(GAPS)];
  while (
    upper === lower ||
    Math.max(upper, lower) > Math.min(upper, lower) * 2.5 ||
    !slantsFor(upper, lower).length ||
    !slantsFor(lower, upper).length
  );
  const total = upper + lower;
  const [upperSlant, lowerSlant] = [
    pickOne(slantsFor(upper, lower)),
    pickOne(slantsFor(lower, upper)),
  ];
  const hard = difficulty === 'hard';
  const askLower = Math.random() < 0.5;
  const lines: NonNullable<FigureShape['lines']> = [];
  const rightMarks: FigureShape['rightMarks'] = [];
  const edge = total * 0.1;
  // From an upright segment to the middle of a slanted one, with room for a length in between
  const apart = ([across]: Vec) => Math.max(total * 0.6, (across + total * 0.4) / 2);
  let width = 0;
  const upright = (x: number, top: number, bottom: number) => {
    lines.push(segment([x, top], [x, bottom], top - bottom));
    rightMarks.push(standing([x, bottom]));
    width = Math.max(width, x + edge);
  };
  const slant = (middle: number, between: Vec, [across, length]: Vec) => {
    lines.push(leaning(middle, between, [across, length]));
    width = Math.max(width, middle + across / 2 + edge);
  };
  // Both lengths of one gap. On the line in the middle they end at `edge` from the left and from the right.
  if (!hard || askLower) {
    upright(edge, total, lower);
    slant(edge + apart(upperSlant), [total, lower], upperSlant);
  }
  if (!hard || !askLower) {
    const middle = edge + lowerSlant[0] / 2;
    slant(middle, [lower, 0], lowerSlant);
    upright(middle + apart(lowerSlant), lower, 0);
  }
  if (hard) {
    // The whole distance is in words, since a length beside a segment across all three lines reads as that of
    // one part. The gap asked for has a slanted segment only, apart from the ends of the others.
    const [across, length] = askLower ? lowerSlant : upperSlant;
    const middle = Math.max(width / 2, edge * 2 + across / 2);
    slant(middle, [lower, askLower ? 0 : total], [across, length]);
  }
  const parallels = [total, lower, 0].map((y, i) => ({
    from: [0, y] as Vec,
    to: [width, y] as Vec,
    text: LINE_NAMES[i],
  }));
  const [known, asked] = askLower ? [upper, lower] : [lower, upper];
  const [knownPair, askedPair] = askLower
    ? ['직선 가와 직선 나', '직선 나와 직선 다']
    : ['직선 나와 직선 다', '직선 가와 직선 나'];
  return {
    subtopic: '세 평행선 사이의 거리',
    question: hard
      ? `직선 가, 직선 나, 직선 다는 서로 평행하고, 직선 가와 직선 다 사이의 거리는 ${cm(total)}입니다. ${askedPair} 사이의 거리는 몇 cm인가요?`
      : '직선 가, 직선 나, 직선 다는 서로 평행합니다. 직선 가와 직선 다 사이의 거리는 몇 cm인가요?',
    visual: figure({ points: [], lines: [...parallels, ...lines], rightMarks }),
    hint: hard
      ? `직각 표시가 있는 선분의 길이만 거리예요. ${knownPair} 사이의 거리를 먼저 찾고, 직선 가와 직선 다 사이의 거리와 견주어 보세요.`
      : '직각 표시가 있는 선분의 길이만 거리예요. 직선 가와 나 사이, 직선 나와 다 사이의 거리를 먼저 하나씩 찾아보세요.',
    correctAnswer: hard ? asked : total,
    explanations: hard
      ? steps(
          ['평행선 사이의 거리', DISTANCE],
          [
            '그림에서 거리 찾기',
            `직각 표시가 있는 선분의 길이를 읽어요. ${knownPair} 사이의 거리는 ${cm(known)}예요.`,
          ],
          [
            '전체에서 빼기',
            `직선 가와 직선 다 사이의 거리는 ${cm(total)}예요. 여기에서 ${cm(known)}를 빼면 ${askedPair} 사이의 거리가 남아요.`,
          ],
          [
            '남은 거리 구하기',
            `${total} - ${known} = ${closed(asked)}. ${askedPair} 사이의 거리는 ${cm(asked)}예요.`,
          ],
        )
      : steps(
          ['평행선 사이의 거리', DISTANCE],
          [
            '그림에서 거리 찾기',
            `직각 표시가 있는 선분의 길이를 읽어요. 직선 가와 직선 나 사이의 거리는 ${cm(upper)}예요. 직선 나와 직선 다 사이의 거리는 ${cm(lower)}예요.`,
          ],
          [
            '두 거리 더하기',
            `직선 가에서 직선 다까지는 두 거리를 이은 만큼이에요. ${upper} + ${lower} = ${closed(total)}. 직선 가와 직선 다 사이의 거리는 ${cm(total)}예요.`,
          ],
        ),
  };
}

function distanceInFigure(difficulty: Difficulty): Draft {
  const subtopic = '도형에서 평행한 변 사이의 거리';
  if (difficulty === 'hard') {
    // An L of two rectangles, whose whole width and height are not written
    // The steps are wide enough to keep the two lengths at the inner corner apart
    const [across, over] = shuffle([5, 6, 7, 8, 9]);
    const [low, high] = shuffle([3, 4, 5, 6].filter((n) => n !== across && n !== over));
    const [width, height] = [across + over, low + high];
    const askHeight = Math.random() < 0.5;
    // `whole` runs straight across between the two sides but has no length; the two `parts` add up to it
    const [pair, whole, parts, way, sum, first, second] = askHeight
      ? (['변 ㄱㅂ과 변 ㄴㄷ', 'ㄱㄴ', ['ㅂㅁ', 'ㄹㄷ'], '위아래로', height, high, low] as const)
      : (['변 ㄱㄴ과 변 ㄹㄷ', 'ㄴㄷ', ['ㄱㅂ', 'ㅁㄹ'], '옆으로', width, across, over] as const);
    return {
      subtopic,
      question: `그림의 도형에서 ${pair}은 서로 평행합니다. 이 두 변 사이의 거리는 몇 cm인가요?`,
      visual: figure({
        points: [
          [0, height],
          [0, 0],
          [width, 0],
          [width, low],
          [across, low],
          [across, height],
        ],
        names: 'ㄱㄴㄷㄹㅁㅂ',
        sides: [null, null, cm(low), cm(over), cm(high), cm(across)],
        rightAngles: [0, 1, 2, 3, 4, 5],
      }),
      hint: '평행한 두 변 사이의 거리는 두 변에 수직인 선분의 길이예요. 두 변에 수직인 변 가운데 길이가 적힌 변을 찾아보세요.',
      correctAnswer: sum,
      explanations: steps(
        ['평행선 사이의 거리', DISTANCE],
        [
          '두 변에 수직인 변 찾기',
          `두 변에 수직인 변 ${whole}의 길이가 두 변 사이의 거리예요. 그런데 변 ${whole}의 길이는 적혀 있지 않아요.`,
        ],
        [
          '길이를 아는 변으로 바꾸기',
          `변 ${parts[0]}과 변 ${parts[1]}을 ${way} 이으면 변 ${whole}과 길이가 같아요. 변 ${parts[0]}은 ${cm(first)}, 변 ${parts[1]}은 ${cm(second)}예요.`,
        ],
        [
          '두 길이 더하기',
          `${first} + ${second} = ${closed(sum)}. 두 변 사이의 거리는 ${cm(sum)}예요.`,
        ],
      ),
    };
  }
  const gap = pickOne(GAPS.filter((n) => n <= 16));
  const [across, slope] = pickOne(SLANTS[gap]);
  let short = 0;
  do short = randomInt(Math.ceil(gap / 2), gap + 3);
  while ([gap, slope].includes(short) || short + across === gap || short + across === slope);
  const long = short + across;
  // Which side stands at right angles between the parallel ones: left, right or bottom
  const { points, rightAngles, pair, height, slopeSide, lengths } = pickOne([
    {
      points: [
        [0, gap],
        [0, 0],
        [long, 0],
        [short, gap],
      ] as Vec[],
      rightAngles: [0, 1],
      pair: [3, 1],
      height: 0,
      slopeSide: 2,
      lengths: [gap, long, slope, short],
    },
    {
      points: [
        [across, gap],
        [0, 0],
        [long, 0],
        [long, gap],
      ] as Vec[],
      rightAngles: [2, 3],
      pair: [3, 1],
      height: 2,
      slopeSide: 0,
      lengths: [slope, long, gap, short],
    },
    {
      points: [
        [0, long],
        [0, 0],
        [gap, 0],
        [gap, short],
      ] as Vec[],
      rightAngles: [1, 2],
      pair: [0, 2],
      height: 1,
      slopeSide: 3,
      lengths: [long, gap, short, slope],
    },
  ]);
  return {
    subtopic,
    question: `사다리꼴 ㄱㄴㄷㄹ에서 변 ${SIDES[pair[0]]}과 변 ${SIDES[pair[1]]}은 서로 평행합니다. 이 두 변 사이의 거리는 몇 cm인가요?`,
    visual: figure({ points, names: CORNERS, sides: lengths.map(cm), rightAngles }),
    hint: '평행한 두 변 사이의 거리는 두 변에 수직인 변의 길이예요. 직각 표시를 찾아보세요.',
    correctAnswer: gap,
    explanations: steps(
      ['평행선 사이의 거리', DISTANCE],
      [
        '두 변에 수직인 변 찾기',
        `변 ${SIDES[slopeSide]}은 비스듬해요. 직각 표시가 있는 변 ${SIDES[height]}은 평행한 두 변에 수직이에요.`,
      ],
      [
        '거리 말하기',
        `변 ${SIDES[height]}의 길이는 ${cm(gap)}예요. 그래서 두 변 사이의 거리는 ${cm(gap)}예요.`,
      ],
    ),
  };
}

type Kind = '사다리꼴' | '평행사변형' | '마름모' | '직사각형' | '정사각형' | '그 밖';

const MEANING: Record<Kind, string> = {
  사다리꼴: '평행한 변이 한 쌍이라도 있는 사각형',
  평행사변형: '마주 보는 두 쌍의 변이 서로 평행한 사각형',
  마름모: '네 변의 길이가 모두 같은 사각형',
  직사각형: '네 각이 모두 직각인 사각형',
  정사각형: '네 변의 길이가 모두 같고 네 각이 모두 직각인 사각형',
  '그 밖': '평행한 변이 한 쌍도 없는 사각형',
};
const SEEN: Record<Kind, string> = {
  사다리꼴: '평행한 변이 한 쌍 있어요',
  평행사변형: '마주 보는 두 쌍의 변이 서로 평행해요',
  마름모: '네 변의 길이가 모두 같아요',
  직사각형: '네 각이 모두 직각이에요',
  정사각형: '네 변의 길이가 모두 같고 네 각이 모두 직각이에요',
  '그 밖': '평행한 변이 한 쌍도 없어요',
};
// Corners on the grid. Every shape fits its own meaning only as far as its name says: no 마름모 among the
// 평행사변형 and so on, so that a picture question has one answer.
// biome-ignore format: one shape per line
const ON_GRID: Record<Kind, Vec[][]> = {
  사다리꼴: [
    [[0, 0], [5, 0], [4, 3], [1, 3]],
    [[0, 0], [5, 0], [3, 3], [0, 3]],
    [[0, 0], [5, 0], [4, 3], [2, 3]],
    [[0, 0], [3, 0], [5, 4], [1, 4]],
  ],
  평행사변형: [
    [[0, 0], [5, 0], [6, 3], [1, 3]],
    [[0, 0], [2, 0], [4, 4], [2, 4]],
    [[0, 0], [4, 0], [6, 2], [2, 2]],
    [[0, 0], [4, 1], [5, 3], [1, 2]],
  ],
  마름모: [
    [[2, 0], [4, 3], [2, 6], [0, 3]],
    [[1, 0], [2, 2], [1, 4], [0, 2]],
    [[0, 0], [3, 1], [4, 4], [1, 3]],
    [[0, 0], [2, 1], [3, 3], [1, 2]],
  ],
  직사각형: [
    [[0, 0], [5, 0], [5, 3], [0, 3]],
    [[0, 0], [4, 0], [4, 2], [0, 2]],
    [[0, 1], [1, 0], [4, 3], [3, 4]],
    [[0, 2], [2, 0], [5, 3], [3, 5]],
  ],
  정사각형: [
    [[0, 0], [3, 0], [3, 3], [0, 3]],
    [[0, 0], [4, 0], [4, 4], [0, 4]],
    [[2, 0], [4, 2], [2, 4], [0, 2]],
  ],
  '그 밖': [
    [[0, 0], [4, 1], [3, 4], [1, 3]],
    [[2, 0], [4, 3], [2, 4], [0, 3]],
    [[0, 0], [5, 0], [4, 3], [1, 2]],
    [[0, 0], [4, 0], [3, 4], [0, 2]],
  ],
};
// Shapes that do not fit the meaning asked for
const OTHERS: Record<Kind, Kind[]> = {
  사다리꼴: ['그 밖'],
  평행사변형: ['그 밖', '사다리꼴'],
  마름모: ['그 밖', '사다리꼴', '평행사변형', '직사각형'],
  직사각형: ['그 밖', '사다리꼴', '평행사변형', '마름모'],
  정사각형: ['그 밖', '사다리꼴', '평행사변형', '마름모', '직사각형'],
  '그 밖': ['사다리꼴', '평행사변형', '마름모', '직사각형', '정사각형'],
};

// Flipped and turned by quarter turns, so the corners stay on the grid
function variant(points: Vec[]): Vec[] {
  const [flip, swap] = [Math.random() < 0.5, Math.random() < 0.5];
  const changed = points.map(([x, y]): Vec => {
    const [a, b] = [flip ? -x : x, y];
    return swap ? [b, a] : [a, b];
  });
  const left = Math.min(...changed.map((p) => p[0]));
  const low = Math.min(...changed.map((p) => p[1]));
  return changed.map(([x, y]) => [x - left, y - low]);
}

function findQuad(difficulty: Difficulty): Draft {
  const easy = difficulty === 'easy';
  const names = Object.keys(MEANING) as Kind[];
  const kind = pickOne(easy ? names.filter((k) => k !== '그 밖') : names);
  const target = { kind, points: pickOne(ON_GRID[kind]) };
  const others = shuffle(
    OTHERS[kind].flatMap((k) => ON_GRID[k].map((points) => ({ kind: k, points }))),
  );
  // Two different kinds whenever there are two
  const first = others[0];
  const second =
    others.find((o) => o.kind !== first.kind) ?? others.find((o) => o !== first) ?? first;
  const shown = shuffle([target, first, second]);
  const answer = shown.indexOf(target) + 1;
  return {
    subtopic: '그림에서 사각형 찾기',
    question: `그림의 ①~③ 중에서 ${josa(easy ? kind : MEANING[kind], '은')} 몇 번인가요?`,
    visual: figure(
      shown.map(({ points }, i) => ({ points: variant(points), title: MARKS[i] })),
      true,
    ),
    hint: easy
      ? `${josa(kind, '은')} ${MEANING[kind]}이에요. 모눈의 칸을 세어 확인해 보세요.`
      : '모눈의 칸을 세어 마주 보는 변이 평행한지, 변의 길이가 같은지, 직각이 있는지 차례로 살펴보세요.',
    correctAnswer: answer,
    explanations: steps(
      ['도형 살펴보기', shown.map((s, i) => `${MARKS[i]} ${SEEN[s.kind]}.`).join('\n')],
      [
        '알맞은 사각형 찾기',
        easy
          ? `${josa(kind, '은')} ${MEANING[kind]}이에요. 그래서 답은 ${answer}번이에요.`
          : `${josa(MEANING[kind], '은')} ${answer}번이에요.`,
      ],
    ),
  };
}

function sideLength(): Draft {
  const kind = pickOne(['평행사변형', '평행사변형', '마름모', '직사각형'] as const);
  const subtopic = '사각형의 변의 길이';
  const asked = randomInt(0, 3);
  if (kind === '마름모') {
    const side = randomInt(3, 20);
    const given = pickOne([0, 1, 2, 3].filter((i) => i !== asked));
    return {
      subtopic,
      question: `마름모 ㄱㄴㄷㄹ에서 변 ${SIDES[given]}의 길이는 ${cm(side)}입니다. 변 ${SIDES[asked]}의 길이는 몇 cm인가요?`,
      visual: figure({
        points: slanted(side, side, pickOne([60, 70, 110, 120])),
        names: CORNERS,
        sides: [0, 1, 2, 3].map((i) => (i === given ? cm(side) : i === asked ? '?' : null)),
      }),
      hint: '마름모의 네 변의 길이는 서로 어떤 관계인지 떠올려 보세요.',
      correctAnswer: side,
      explanations: steps(
        ['마름모의 뜻', '네 변의 길이가 모두 같은 사각형을 마름모라고 해요.'],
        [
          '변의 길이 구하기',
          `변 ${SIDES[asked]}의 길이는 변 ${SIDES[given]}의 길이와 같아요. 그래서 변 ${SIDES[asked]}의 길이는 ${cm(side)}예요.`,
        ],
      ),
    };
  }
  const base = randomInt(5, 15);
  let side = 0;
  do side = randomInt(Math.ceil(base / 2), base + 3);
  while (side === base);
  const lengths = [side, base, side, base];
  const [match, beside] = [(asked + 2) % 4, (asked + 1) % 4];
  const given = [match, beside].toSorted((a, b) => a - b);
  return {
    subtopic,
    question: `${kind} ㄱㄴㄷㄹ에서 변 ${SIDES[given[0]]}의 길이는 ${cm(lengths[given[0]])}, 변 ${SIDES[given[1]]}의 길이는 ${cm(lengths[given[1]])}입니다. 변 ${SIDES[asked]}의 길이는 몇 cm인가요?`,
    visual: figure({
      points: slanted(base, side, kind === '직사각형' ? 90 : pickOne([55, 65, 115, 125])),
      names: CORNERS,
      sides: [0, 1, 2, 3].map((i) =>
        i === asked ? '?' : given.includes(i) ? cm(lengths[i]) : null,
      ),
      ...(kind === '직사각형' && { rightAngles: [0, 1, 2, 3] }),
    }),
    hint: `${josa(kind, '은')} 마주 보는 변의 길이가 같아요. 변 ${SIDES[asked]}과 마주 보는 변을 찾아보세요.`,
    correctAnswer: lengths[asked],
    explanations: steps(
      [`${kind}의 성질`, `${josa(kind, '은')} 마주 보는 변의 길이가 같아요.`],
      [
        '마주 보는 변 찾기',
        `변 ${SIDES[asked]}과 마주 보는 변은 변 ${SIDES[match]}이에요. 변 ${SIDES[match]}의 길이가 ${cm(lengths[asked])}니까 변 ${SIDES[asked]}의 길이도 ${cm(lengths[asked])}예요.`,
      ],
    ),
  };
}

const pickSlanted = () => {
  const kind = pickOne(['평행사변형', '마름모'] as const);
  return { kind, sides: (kind === '마름모' ? [6, 6] : [7, 5]) as Vec };
};
// Never so close to 90° that the drawing looks like a 직사각형
const SLANT_ANGLES = [40, 45, 50, 55, 60, 65, 70, 75, 105, 110, 115, 120, 125, 130, 135, 140];

function oppositeAngle(): Draft {
  const { kind, sides } = pickSlanted();
  const degree = pickOne(SLANT_ANGLES);
  const degrees = [180 - degree, degree, 180 - degree, degree];
  const asked = randomInt(0, 3);
  const match = (asked + 2) % 4;
  const given = [match, (asked + 1) % 4].toSorted((a, b) => a - b);
  return {
    subtopic: '마주 보는 각의 크기',
    question: `${kind} ㄱㄴㄷㄹ에서 각 ${ANGLES[given[0]]}의 크기는 ${degrees[given[0]]}°, 각 ${ANGLES[given[1]]}의 크기는 ${degrees[given[1]]}°입니다. 각 ${ANGLES[asked]}의 크기는 몇 도인가요?`,
    visual: figure({
      points: slanted(sides[0], sides[1], degree),
      names: CORNERS,
      angles: [0, 1, 2, 3].map((i) =>
        i === asked ? '?' : given.includes(i) ? `${degrees[i]}°` : null,
      ),
    }),
    hint: `${josa(kind, '은')} 마주 보는 각의 크기가 같아요. 각 ${ANGLES[asked]}과 마주 보는 각을 찾아보세요.`,
    correctAnswer: degrees[asked],
    explanations: steps(
      [`${kind}의 성질`, `${josa(kind, '은')} 마주 보는 각의 크기가 같아요.`],
      [
        '마주 보는 각 찾기',
        `각 ${ANGLES[asked]}과 마주 보는 각은 각 ${ANGLES[match]}이에요. 각 ${ANGLES[match]}의 크기가 ${degrees[asked]}°니까 각 ${ANGLES[asked]}의 크기도 ${degrees[asked]}°예요.`,
      ],
    ),
  };
}

// 180 minus an angle, as a sentence. An angle that ends in 5 goes in two steps: the tens first, then the 5.
const from180 = (degree: number) =>
  degree % 10
    ? `${josa(degree - 5, '을')} 먼저 빼고 5를 더 빼면 180 - ${degree - 5} = ${185 - degree}, ${185 - degree} - 5 = ${closed(180 - degree)}.`
    : `180 - ${degree} = ${closed(180 - degree)}.`;

function neighbourAngle(): Draft {
  const { kind, sides } = pickSlanted();
  const degree = pickOne(SLANT_ANGLES);
  const degrees = [180 - degree, degree, 180 - degree, degree];
  const given = randomInt(0, 3);
  const asked = (given + pickOne([1, 3])) % 4;
  return {
    subtopic: '이웃한 두 각의 크기',
    question: `${kind} ㄱㄴㄷㄹ에서 각 ${ANGLES[given]}의 크기는 ${degrees[given]}°입니다. 각 ${ANGLES[asked]}의 크기는 몇 도인가요?`,
    visual: figure({
      points: slanted(sides[0], sides[1], degree),
      names: CORNERS,
      angles: [0, 1, 2, 3].map((i) => (i === asked ? '?' : i === given ? `${degrees[i]}°` : null)),
    }),
    hint: `${josa(kind, '은')} 이웃한 두 각의 크기의 합이 180°예요.`,
    correctAnswer: degrees[asked],
    explanations: steps(
      [`${kind}의 성질`, `${josa(kind, '은')} 이웃한 두 각의 크기의 합이 180°예요.`],
      [
        '이웃한 각 확인하기',
        `각 ${ANGLES[given]}과 각 ${ANGLES[asked]}은 이웃한 각이라서 크기의 합이 180°예요.`,
      ],
      [
        '각의 크기 구하기',
        `180°에서 각 ${ANGLES[given]}의 크기 ${degrees[given]}°를 빼요. ${from180(degrees[given])} 그래서 각 ${ANGLES[asked]}의 크기는 ${degrees[asked]}°예요.`,
      ],
    ),
  };
}

function relatedAngles(): Draft {
  const { kind, sides } = pickSlanted();
  const byTimes = Math.random() < 0.4;
  const times = pickOne([2, 3, 4, 5]);
  const more = randomInt(2, 10) * 10;
  const small = byTimes ? 180 / (times + 1) : (180 - more) / 2;
  const big = 180 - small;
  const bigAt = randomInt(0, 3);
  const smallAt = (bigAt + pickOne([1, 3])) % 4;
  const askBig = Math.random() < 0.5;
  const [asked, answer] = askBig ? [bigAt, big] : [smallAt, small];
  // Corner ㄴ takes the angle the shape is built from
  const degree = bigAt % 2 ? big : small;
  return {
    subtopic: '이웃한 두 각의 관계',
    question: `${kind} ㄱㄴㄷㄹ에서 각 ${ANGLES[bigAt]}의 크기는 각 ${ANGLES[smallAt]}의 크기${byTimes ? `의 ${times}배입니다` : `보다 ${more}° 더 큽니다`}. 각 ${ANGLES[asked]}의 크기는 몇 도인가요?`,
    visual: figure({
      points: slanted(sides[0], sides[1], degree),
      names: CORNERS,
      angles: [0, 1, 2, 3].map((i) => (i === asked ? '?' : null)),
    }),
    hint: `${josa(kind, '은')} 이웃한 두 각의 크기의 합이 180°예요. ${
      byTimes
        ? '큰 각은 작은 각 몇 개와 크기가 같은지 생각해 보세요.'
        : '큰 각에서 더 큰 만큼을 덜어 내면 두 각의 크기가 같아져요.'
    }`,
    correctAnswer: answer,
    explanations: steps(
      [
        `${kind}의 성질`,
        `${josa(kind, '은')} 이웃한 두 각의 크기의 합이 180°예요. 각 ${ANGLES[bigAt]}과 각 ${ANGLES[smallAt]}도 이웃한 각이라서 크기의 합이 180°예요.`,
      ],
      byTimes
        ? [
            '작은 각 몇 개인지 알아보기',
            `큰 각은 작은 각 ${times}개와 크기가 같아요. 그래서 두 각을 더한 180°는 작은 각 ${times + 1}개와 같아요.`,
          ]
        : [
            '크기를 같게 만들기',
            `각 ${ANGLES[bigAt]}은 각 ${ANGLES[smallAt]}보다 ${more}° 더 커요. 180°에서 이 ${more}°를 먼저 빼면 크기가 같은 각 2개가 남아요.`,
          ],
      byTimes
        ? [
            '작은 각의 크기 구하기',
            `180°를 ${josa(times + 1, '으로')} 나누면 작은 각 1개의 크기예요. ${
              times === 3 ? quartered(180) : `180 ÷ ${times + 1} = ${closed(small)}.`
            } 작은 각인 각 ${ANGLES[smallAt]}의 크기는 ${small}°예요.`,
          ]
        : [
            '작은 각의 크기 구하기',
            `180 - ${more} = ${closed(180 - more)}. 이것을 반으로 나누면 ${180 - more} ÷ 2 = ${closed(small)}. 작은 각인 각 ${ANGLES[smallAt]}의 크기는 ${small}°예요.`,
          ],
      askBig &&
        (byTimes
          ? [
              '큰 각의 크기 구하기',
              `두 각의 크기의 합이 180°니까 180°에서 작은 각을 빼요. 180 - ${small} = ${closed(big)}. 큰 각인 각 ${ANGLES[bigAt]}의 크기는 ${big}°예요.`,
            ]
          : [
              '큰 각의 크기 구하기',
              `큰 각은 작은 각보다 ${more}° 더 커요. ${small} + ${more} = ${closed(big)}. 큰 각인 각 ${ANGLES[bigAt]}의 크기는 ${big}°예요.`,
            ]),
    ),
  };
}

function rhombusTriangle(): Draft {
  const top = pickOne([40, 50, 60, 70, 80, 100, 110, 120]);
  const base = (180 - top) / 2;
  const [a, b, c, d] = slanted(6, 6, top);
  const atA = Math.random() < 0.5;
  const name = atA ? 'ㄴㄱㄷ' : 'ㄴㄷㄱ';
  const askTop = Math.random() < 0.5;
  const known = askTop ? base : top;
  const answer = askTop ? top : base;
  const baseText = askTop ? `${base}°` : '?';
  return {
    subtopic: '마름모 안의 삼각형',
    question: `마름모 ㄱㄴㄷㄹ에 선분 ㄱㄷ을 그었습니다. 각 ${askTop ? name : 'ㄱㄴㄷ'}의 크기가 ${known}°일 때, 각 ${askTop ? 'ㄱㄴㄷ' : name}의 크기는 몇 도인가요?`,
    // The angle asked is only a part of corner ㄱ or ㄷ, so the triangle is the shape and the rest are lines
    visual: figure({
      points: [a, b, c],
      names: 'ㄱㄴㄷ',
      angles: [atA ? baseText : null, askTop ? '?' : `${top}°`, atA ? null : baseText],
      lines: [
        { from: a, to: d, text: 'ㄹ', textAt: 'end' },
        { from: c, to: d },
      ],
    }),
    hint: '마름모는 네 변의 길이가 모두 같아요. 삼각형 ㄱㄴㄷ에서 길이가 같은 두 변을 찾아보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '길이가 같은 변 찾기',
        '마름모는 네 변의 길이가 모두 같아요. 그래서 변 ㄱㄴ과 변 ㄴㄷ의 길이가 같아요.',
      ],
      [
        '크기가 같은 각 찾기',
        '삼각형 ㄱㄴㄷ은 두 변의 길이가 같은 이등변삼각형이에요. 이등변삼각형은 두 각의 크기가 같아요. 그래서 각 ㄴㄱㄷ과 각 ㄴㄷㄱ의 크기가 같아요.',
      ],
      askTop
        ? [
            '크기가 같은 두 각의 합',
            `각 ㄴㄱㄷ과 각 ㄴㄷㄱ의 크기는 모두 ${base}°예요. 두 각을 더하면 ${base} + ${base} = ${closed(base * 2)}.`,
          ]
        : [
            '나머지 두 각의 합',
            `삼각형의 세 각의 크기의 합은 180°예요. 180°에서 각 ㄱㄴㄷ의 크기 ${top}°를 빼면 나머지 두 각의 합이에요. 180 - ${top} = ${closed(base * 2)}.`,
          ],
      askTop
        ? [
            '각의 크기 구하기',
            `삼각형의 세 각의 크기의 합은 180°예요. 180°에서 두 각의 합을 빼면 180 - ${base * 2} = ${closed(top)}. 그래서 각 ㄱㄴㄷ의 크기는 ${top}°예요.`,
          ]
        : [
            '각의 크기 구하기',
            `나머지 두 각은 크기가 같으니까 반으로 나눠요. ${base * 2} ÷ 2 = ${closed(base)}. 그래서 각 ${name}의 크기는 ${base}°예요.`,
          ],
    ),
  };
}

const POLYGON_CORNERS = 'ㄱㄴㄷㄹㅁㅂㅅㅇ';
// Side i of a polygon with n corners, its two letters in the order of the alphabet
const sideName = (i: number, n: number) =>
  [i % n, (i + 1) % n]
    .toSorted((a, b) => a - b)
    .map((k) => POLYGON_CORNERS[k])
    .join('');

function perpendicularSides(): Draft {
  const [w, h] = [randomInt(5, 8), randomInt(3, 4)];
  const cut = randomInt(1, 2);
  // Corners from the top left, counterclockwise. Every right angle is listed and no other comes close to one
  const { points, rightAngles } = pickOne<{ points: Vec[]; rightAngles: number[] }>([
    {
      points: [
        [0, h],
        [0, 0],
        [w, 0],
        [w, h],
      ],
      rightAngles: [0, 1, 2, 3],
    },
    {
      points: [
        [0, h],
        [0, 0],
        [w, 0],
        [w - cut - 1, h],
      ],
      rightAngles: [0, 1],
    },
    {
      points: [
        [cut + 1, h],
        [0, 0],
        [w, 0],
        [w, h],
      ],
      rightAngles: [2, 3],
    },
    {
      points: [
        [0, h],
        [0, 0],
        [w, 0],
        [w - 2, h - 1.5],
      ],
      rightAngles: [1],
    },
    {
      points: [
        [w / 2, h - cut + 1.5],
        [0, h - cut],
        [0, 0],
        [w, 0],
        [w, h - cut],
      ],
      rightAngles: [2, 3],
    },
  ]);
  const n = points.length;
  const names = POLYGON_CORNERS.slice(0, n);
  const side = (i: number) => sideName(i, n);
  // Right angles at the two ends of a side
  const beside = (i: number) => rightAngles.filter((r) => r === i || r === (i + 1) % n);
  const pairs = rightAngles.map((r) => `변 ${side((r + n - 1) % n)}과 변 ${side(r)}`).join(', ');
  const asked = pickOne(points.map((_, i) => i).filter((i) => beside(i).length));
  const subtopic = '서로 수직인 변';
  const visual = figure({ points, names, rightAngles });
  const hint =
    '두 변이 만나서 이루는 각이 직각이면 두 변은 서로 수직이에요. 직각 표시를 찾아보세요.';
  if (Math.random() < 0.4) {
    return {
      subtopic,
      question: '그림의 도형에서 서로 수직인 변은 모두 몇 쌍인가요?',
      visual,
      hint,
      correctAnswer: rightAngles.length,
      explanations: steps(
        ['수직인 두 변', '두 변이 만나서 이루는 각이 직각이면 두 변은 서로 수직이에요.'],
        [
          '직각 표시 세기',
          `그림에서 직각 표시는 ${rightAngles.length}개예요. 직각 표시 하나에 수직인 두 변이 한 쌍 있어요.`,
        ],
        [
          '수직인 변의 쌍 세기',
          `직각을 이루는 두 변은 ${pairs}이에요. 그래서 모두 ${rightAngles.length}쌍이에요.`,
        ],
      ),
    };
  }
  const found = beside(asked).map((r) => `변 ${side(r === asked ? (r + n - 1) % n : r)}`);
  return {
    subtopic,
    question: `그림의 도형에서 변 ${side(asked)}과 수직인 변은 모두 몇 개인가요?`,
    visual,
    hint,
    correctAnswer: found.length,
    explanations: steps(
      ['수직인 두 변', '두 변이 만나서 이루는 각이 직각이면 두 변은 서로 수직이에요.'],
      [
        '직각 표시 찾기',
        `변 ${side(asked)}의 양쪽 끝을 살펴보면 직각 표시가 ${found.length}개 있어요.`,
      ],
      [
        '수직인 변 세기',
        `변 ${side(asked)}과 직각을 이루는 변은 ${found.join(', ')}이에요. 그래서 모두 ${found.length}개예요.`,
      ],
    ),
  };
}

// Polygons on the grid in which no three sides are parallel. Two sides that move by the same number of squares
// either are parallel or lean to different sides.
// biome-ignore format: one shape per line
const POLYGONS: Vec[][] = [
  ...ON_GRID.사다리꼴,
  ...ON_GRID.평행사변형,
  [[0, 0], [4, 0], [4, 3], [2, 5], [0, 3]],
  [[0, 0], [4, 0], [5, 2], [3, 4], [1, 4]],
  [[0, 0], [4, 0], [4, 2], [2, 4], [0, 4]],
  [[0, 0], [5, 0], [5, 2], [4, 4], [0, 4]],
  [[1, 0], [3, 0], [4, 2], [3, 4], [1, 4], [0, 2]],
  [[0, 0], [3, 0], [5, 2], [5, 4], [2, 4], [0, 2]],
  [[1, 0], [3, 0], [4, 1], [4, 3], [3, 4], [1, 4], [0, 3], [0, 1]],
];

// The same corners from the top left, counterclockwise, which is how they are named
function fromTopLeft(points: Vec[]): Vec[] {
  const turned = points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  const ring = turned > 0 ? points : points.toReversed();
  // The left one of the two highest corners
  const [first] = ring
    .toSorted((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 2)
    .toSorted((a, b) => a[0] - b[0]);
  const start = ring.indexOf(first);
  return [...ring.slice(start), ...ring.slice(0, start)];
}

function parallelSides(): Draft {
  const points = fromTopLeft(variant(pickOne(POLYGONS)));
  const n = points.length;
  const moves = points.map(([x, y], i): Vec => {
    const [nextX, nextY] = points[(i + 1) % n];
    return [nextX - x, nextY - y];
  });
  const pairs = moves.flatMap((u, i) =>
    moves.slice(i + 1).map((v, k) => ({
      names: `변 ${sideName(i, n)}과 변 ${sideName(i + 1 + k, n)}`,
      isParallel: u[0] * v[1] === u[1] * v[0],
      sameCount: Math.abs(u[0]) === Math.abs(v[0]) && Math.abs(u[1]) === Math.abs(v[1]),
    })),
  );
  const parallel = pairs.filter((pair) => pair.isParallel);
  // Counting squares alone would take these for parallel
  const mirrored = pairs.find((pair) => pair.sameCount && !pair.isParallel);
  return {
    subtopic: '서로 평행한 변',
    question: '그림의 도형에서 서로 평행한 변은 모두 몇 쌍인가요?',
    visual: figure({ points, names: POLYGON_CORNERS.slice(0, n) }, true),
    hint: '모눈의 칸을 세어 같은 쪽으로 같은 만큼 기울어진 두 변을 찾아보세요. 칸 수가 같아도 기울어진 쪽이 다르면 평행하지 않아요.',
    correctAnswer: parallel.length,
    explanations: steps(
      ['평행한 두 변', '길게 늘여도 서로 만나지 않는 두 변은 평행해요.'],
      [
        '모눈의 칸 세기',
        '변마다 가로로 몇 칸, 세로로 몇 칸 가는지 세어요. 같은 쪽으로 같은 만큼 기울어진 두 변이 평행해요.',
      ],
      mirrored !== undefined && [
        '기울어진 쪽 살펴보기',
        `${mirrored.names}은 칸 수는 같지만 서로 다른 쪽으로 기울어서 평행하지 않아요.`,
      ],
      [
        '평행한 변의 쌍 세기',
        `서로 평행한 변은 ${parallel.map((pair) => pair.names).join(', ')}이에요. 그래서 모두 ${parallel.length}쌍이에요.`,
      ],
    ),
  };
}

function parallelPairs(): Draft {
  // How many of the five lines go each way: three parallel lines make three pairs
  const groups = pickOne([
    [2, 2, 1],
    [3, 1, 1],
    [3, 2],
  ]);
  const ways = shuffle([-2, -1, 0, 1, 2]);
  const leans = shuffle(groups.flatMap((count, i) => Array<number>(count).fill(ways[i])));
  const pairs = leans.flatMap((lean, i) =>
    leans.flatMap((other, k) =>
      k > i && other === lean ? [`${LINE_NAMES[i]}와 ${LINE_NAMES[k]}`] : [],
    ),
  );
  // The lines that go the same way, by name, wherever there are two or more
  const together = [...new Set(leans)]
    .map((lean) => leans.flatMap((other, i) => (other === lean ? [LINE_NAMES[i]] : [])))
    .filter((names) => names.length > 1)
    .map((names) => ({ count: names.length, names: `직선 ${names.join(', ')}` }));
  const three = together.find(({ count }) => count === 3);
  return {
    subtopic: '평행선의 쌍의 수',
    question: '그림의 직선 가, 나, 다, 라, 마 중에서 평행선은 모두 몇 쌍인가요?',
    visual: figure(rowOfLines(leans, 3), true),
    hint: '모눈의 칸을 세어 같은 쪽으로 같은 만큼 기울어진 직선끼리 모아 보세요. 평행한 직선이 셋이면 둘씩 짝 지어 빠짐없이 세요.',
    correctAnswer: pairs.length,
    explanations: steps(
      ['평행한 두 직선', PARALLEL],
      [
        '평행한 직선끼리 모으기',
        together
          .map(({ names }, i) =>
            i === 0
              ? `${names}는 같은 쪽으로 같은 만큼 기울어서 서로 평행해요.`
              : `${names}도 서로 평행해요.`,
          )
          .join(' '),
      ],
      [
        '둘씩 짝 지어 세기',
        `${three ? `${three.names}처럼 3개가 평행하면 둘씩 짝 지어 3쌍이에요. ` : ''}평행선은 ${pairs.join(', ')}로 모두 ${pairs.length}쌍이에요.`,
      ],
    ),
  };
}

// A length times 4, as a sentence. Past the times table the tens and the ones are multiplied apart.
function timesFour(n: number): string {
  const [tens, ones] = [Math.floor(n / 10) * 10, n % 10];
  return n <= 10 || !ones
    ? `${n} × 4 = ${closed(n * 4)}.`
    : `${n} × 4는 ${tens} × 4 = ${tens * 4}에 ${ones} × 4 = ${josa(ones * 4, '을')} 더하면 돼요. ${tens * 4} + ${ones * 4} = ${closed(n * 4)}.`;
}

function sumOfSides(): Draft {
  const kind = pickOne(['평행사변형', '평행사변형', '마름모', '직사각형', '정사각형'] as const);
  const subtopic = '네 변의 길이의 합';
  const right = kind === '직사각형' || kind === '정사각형';
  const degree = right ? 90 : pickOne([55, 65, 115, 125]);
  const rightAngles = right ? { rightAngles: [0, 1, 2, 3] } : {};
  if (kind === '마름모' || kind === '정사각형') {
    const side = randomInt(4, 25);
    const sum = side * 4;
    return {
      subtopic,
      question: `한 변의 길이가 ${cm(side)}인 ${kind}의 네 변의 길이의 합은 몇 cm인가요?`,
      visual: figure({
        points: slanted(side, side, degree),
        sides: [null, cm(side)],
        ...rightAngles,
      }),
      hint: `${josa(kind, '은')} 네 변의 길이가 모두 같아요.`,
      correctAnswer: sum,
      explanations: steps(
        [
          `${kind}의 변`,
          `${josa(kind, '은')} 네 변의 길이가 모두 같아요. 그래서 네 변이 모두 ${cm(side)}예요.`,
        ],
        [
          '네 변의 길이의 합 구하기',
          `${cm(side)}가 4개니까 4를 곱해요. ${timesFour(side)} 네 변의 길이의 합은 ${cm(sum)}예요.`,
        ],
      ),
    };
  }
  const base = randomInt(6, 20);
  let side = 0;
  do side = randomInt(Math.ceil(base / 2), base + 3);
  while (side === base);
  const sum = (base + side) * 2;
  return {
    subtopic,
    question: `${kind} ㄱㄴㄷㄹ에서 변 ㄱㄴ의 길이는 ${cm(side)}, 변 ㄴㄷ의 길이는 ${cm(base)}입니다. 네 변의 길이의 합은 몇 cm인가요?`,
    visual: figure({
      points: slanted(base, side, degree),
      names: CORNERS,
      sides: [cm(side), cm(base)],
      ...rightAngles,
    }),
    hint: `${josa(kind, '은')} 마주 보는 변의 길이가 같아요. 나머지 두 변의 길이를 먼저 찾아보세요.`,
    correctAnswer: sum,
    explanations: steps(
      [
        '나머지 두 변의 길이',
        `${josa(kind, '은')} 마주 보는 변의 길이가 같아요. 그래서 변 ㄹㄷ은 ${cm(side)}, 변 ㄱㄹ은 ${cm(base)}예요.`,
      ],
      [
        '두 변의 길이 더하기',
        `먼저 변 ㄱㄴ과 변 ㄴㄷ의 길이를 더하면 ${side} + ${base} = ${closed(side + base)}.`,
      ],
      [
        '네 변의 길이의 합 구하기',
        `같은 길이가 두 번씩 있으니까 2배 해요. ${side + base} × 2 = ${closed(sum)}. 네 변의 길이의 합은 ${cm(sum)}예요.`,
      ],
    ),
  };
}

function sideFromSum(): Draft {
  const subtopic = '합으로 변의 길이 구하기';
  const type = pickOne(['parallelogram', 'wire', 'same'] as const);
  const base = randomInt(6, 20);
  let side = 0;
  do side = randomInt(Math.ceil(base / 2), base + 3);
  while (side === base || (type === 'same' && (side + base) % 2 > 0));
  const half = base + side;
  if (type === 'parallelogram') {
    const askSide = Math.random() < 0.5;
    const [known, asked] = askSide ? [base, side] : [side, base];
    const [knownAt, askedAt] = askSide ? [1, 0] : [0, 1];
    return {
      subtopic,
      question: `평행사변형 ㄱㄴㄷㄹ의 네 변의 길이의 합은 ${cm(half * 2)}이고, 변 ${SIDES[knownAt]}의 길이는 ${cm(known)}입니다. 변 ${SIDES[askedAt]}의 길이는 몇 cm인가요?`,
      visual: figure({
        points: slanted(base, side, pickOne([55, 65, 115, 125])),
        names: CORNERS,
        sides: askSide ? ['?', cm(known)] : [cm(known), '?'],
      }),
      hint: '평행사변형은 마주 보는 변의 길이가 같아요. 네 변의 길이의 합의 절반은 이웃한 두 변의 길이의 합이에요.',
      correctAnswer: asked,
      explanations: steps(
        [
          '반으로 나누어 생각하기',
          '평행사변형은 마주 보는 변의 길이가 같아요. 그래서 네 변의 길이의 합을 반으로 나누면 변 ㄱㄴ과 변 ㄴㄷ의 길이의 합이에요.',
        ],
        [
          '이웃한 두 변의 길이의 합',
          `${half * 2} ÷ 2 = ${closed(half)}. 변 ㄱㄴ과 변 ㄴㄷ의 길이의 합은 ${cm(half)}예요.`,
        ],
        [
          '변의 길이 구하기',
          `여기에서 변 ${SIDES[knownAt]}의 길이 ${cm(known)}를 빼요. ${half} - ${known} = ${closed(asked)}. 그래서 변 ${SIDES[askedAt]}의 길이는 ${cm(asked)}예요.`,
        ],
      ),
    };
  }
  if (type === 'wire') {
    const one = randomInt(4, 25);
    return {
      subtopic,
      question: `길이가 ${cm(one * 4)}인 철사를 겹치거나 남기지 않고 모두 사용하여 마름모를 1개 만들었습니다. 만든 마름모의 한 변의 길이는 몇 cm인가요?`,
      visual: figure({
        points: slanted(one, one, pickOne([60, 70, 110, 120])),
        sides: [null, '?'],
      }),
      hint: '철사의 길이는 마름모의 네 변의 길이의 합과 같아요. 마름모의 네 변의 길이는 서로 어떤가요?',
      correctAnswer: one,
      explanations: steps(
        [
          '네 변의 길이의 합',
          `철사를 남김없이 모두 썼으니까 마름모의 네 변의 길이의 합은 ${cm(one * 4)}예요.`,
        ],
        [
          '4로 나누기',
          `마름모는 네 변의 길이가 모두 같아요. 그래서 ${cm(one * 4)}를 4로 나누면 한 변의 길이예요.`,
        ],
        ['한 변의 길이 구하기', `${quartered(one * 4)} 한 변의 길이는 ${cm(one)}예요.`],
      ),
    };
  }
  const answer = half / 2;
  return {
    subtopic,
    question: `이웃한 두 변의 길이가 ${cm(side)}, ${cm(base)}인 평행사변형과 네 변의 길이의 합이 같은 마름모가 있습니다. 이 마름모의 한 변의 길이는 몇 cm인가요?`,
    visual: figure([
      { points: slanted(base, side, 65), sides: [cm(side), cm(base)] },
      { points: slanted(answer, answer, 65), sides: [null, '?'] },
    ]),
    hint: '평행사변형의 네 변의 길이의 합을 먼저 구해 보세요. 마름모는 네 변의 길이가 모두 같아요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '두 변의 길이 더하기',
        `평행사변형은 마주 보는 변의 길이가 같아요. 먼저 두 변의 길이를 더하면 ${side} + ${base} = ${closed(half)}.`,
      ],
      [
        '평행사변형의 네 변의 길이의 합',
        `같은 길이가 두 번씩 있으니까 2배 해요. ${half} × 2 = ${closed(half * 2)}. 평행사변형의 네 변의 길이의 합은 ${cm(half * 2)}예요.`,
      ],
      [
        '4로 나누기',
        `마름모의 네 변의 길이의 합도 ${cm(half * 2)}예요. 마름모는 네 변의 길이가 모두 같으니까 4로 나누면 한 변의 길이예요.`,
      ],
      [
        '마름모의 한 변의 길이 구하기',
        `${quartered(half * 2)} 마름모의 한 변의 길이는 ${cm(answer)}예요.`,
      ],
    ),
  };
}

// Three whole sides of 삼각형 ㄹㅁㄷ: ㄹㅁ, ㅁㄷ, ㄹㄷ
const TRIANGLES = [
  [5, 4, 5],
  [5, 6, 5],
  [6, 5, 7],
  [6, 6, 6],
  [6, 7, 8],
  [7, 5, 7],
  [7, 6, 8],
  [8, 6, 7],
  [8, 7, 9],
  [9, 8, 8],
];

function splitTrapezoid(): Draft {
  const [side, across, slope] = pickOne(TRIANGLES);
  const top = randomInt(3, 9);
  const bottom = top + across;
  // Where ㄹ stands above 변 ㄴㄷ, from the three sides of the triangle
  const x = (side * side + across * across - slope * slope) / (2 * across);
  const y = round(Math.sqrt(side * side - x * x));
  const d: Vec = [round(top + x), y];
  const e: Vec = [top, 0];
  const askSum = Math.random() < 0.6;
  const sum = side + across + slope;
  return {
    subtopic: '사다리꼴을 나눈 도형',
    // Without saying which sides are parallel, 사각형 ㄱㄴㅁㄹ could not be told to be a 평행사변형
    question: `변 ㄱㄹ과 변 ㄴㄷ이 서로 평행한 사다리꼴 ㄱㄴㄷㄹ에 변 ㄱㄴ과 평행한 선분 ㄹㅁ을 그었습니다. ${
      askSum
        ? `변 ㄱㄴ은 ${cm(side)}, 변 ㄴㄷ은 ${cm(bottom)}, 변 ㄹㄷ은 ${cm(slope)}, 변 ㄱㄹ은 ${cm(top)}입니다. 삼각형 ㄹㅁㄷ의 세 변의 길이의 합은`
        : `변 ㄱㄹ의 길이는 ${cm(top)}, 변 ㄴㄷ의 길이는 ${cm(bottom)}입니다. 선분 ㅁㄷ의 길이는`
    } 몇 cm인가요?`,
    // The length of 변 ㄴㄷ is in the words only: beside a side split by ㅁ it reads as that of one part
    visual: figure({
      points: [[round(x), y], [0, 0], [bottom, 0], d],
      names: CORNERS,
      sides: [cm(side), null, cm(slope), cm(top)],
      lines: [{ from: d, to: e, text: 'ㅁ', textAt: 'end' }],
    }),
    hint: '사각형 ㄱㄴㅁㄹ은 마주 보는 두 쌍의 변이 서로 평행해요. 이런 사각형에서 마주 보는 변의 길이는 어떤지 떠올려 보세요.',
    correctAnswer: askSum ? sum : across,
    explanations: steps(
      [
        '평행사변형 찾기',
        '사각형 ㄱㄴㅁㄹ은 마주 보는 두 쌍의 변이 서로 평행해요. 그래서 사각형 ㄱㄴㅁㄹ은 평행사변형이에요.',
      ],
      [
        '길이가 같은 변 찾기',
        `평행사변형은 마주 보는 변의 길이가 같아요. 선분 ㄴㅁ은 변 ㄱㄹ과 같은 ${cm(top)}${askSum ? `, 선분 ㄹㅁ은 변 ㄱㄴ과 같은 ${cm(side)}` : ''}예요.`,
      ],
      [
        '선분 ㅁㄷ의 길이',
        `변 ㄴㄷ에서 선분 ㄴㅁ을 빼면 선분 ㅁㄷ이 남아요. ${bottom} - ${top} = ${closed(across)}. 선분 ㅁㄷ의 길이는 ${cm(across)}예요.`,
      ],
      askSum && [
        '세 변의 길이의 합 구하기',
        `삼각형 ㄹㅁㄷ의 세 변은 선분 ㄹㅁ ${cm(side)}, 선분 ㅁㄷ ${cm(across)}, 변 ㄹㄷ ${cm(slope)}예요. ${side} + ${across} + ${slope} = ${closed(sum)}. 세 변의 길이의 합은 ${cm(sum)}예요.`,
      ],
    ),
  };
}

function joinedShapes(): Draft {
  const [long, drawn] = [randomInt(6, 12), randomInt(4, 8)];
  // With four equal sides the 평행사변형 would look like the 마름모 beside it
  const side = drawn === long ? drawn - 2 : drawn;
  const withTriangle = Math.random() < 0.5;
  const [a, b, c, d] = slanted(long, side, withTriangle ? 60 : pickOne([60, 65, 70, 75]));
  const e: Vec = [long + side, 0];
  const whole = long + side;
  const parallelogram: Step = [
    '평행사변형의 변',
    `평행사변형은 마주 보는 변의 길이가 같아요. 변 ㄱㄴ은 변 ㄹㄷ과 같은 ${cm(side)}, 변 ㄴㄷ은 변 ㄱㄹ과 같은 ${cm(long)}예요.`,
  ];
  const joined = `변 ㄴㅁ은 변 ㄴㄷ과 변 ㄷㅁ을 이은 변이에요. ${long} + ${side} = ${closed(whole)}.`;
  const subtopic = '이어 붙인 도형의 변의 길이';
  if (withTriangle) {
    const sum = whole + long + side * 2;
    return {
      subtopic,
      question: `평행사변형 ㄱㄴㄷㄹ과 정삼각형 ㄹㄷㅁ을 겹치지 않게 이어 붙여 사각형 ㄱㄴㅁㄹ을 만들었습니다. 변 ㄱㄹ의 길이는 ${cm(long)}, 변 ㄹㅁ의 길이는 ${cm(side)}입니다. 사각형 ㄱㄴㅁㄹ의 네 변의 길이의 합은 몇 cm인가요?`,
      visual: figure({
        points: [a, b, c, e, d],
        names: 'ㄱㄴㄷㅁㄹ',
        sides: [null, null, null, cm(side), cm(long)],
        lines: [{ from: d, to: c }],
      }),
      hint: '정삼각형은 세 변의 길이가 모두 같아요. 평행사변형은 마주 보는 변의 길이가 같아요. 길이가 같은 변을 그림에서 찾아보세요.',
      correctAnswer: sum,
      explanations: steps(
        [
          '정삼각형의 변',
          `정삼각형은 세 변의 길이가 모두 같아요. 변 ㄹㅁ이 ${cm(side)}니까 변 ㄹㄷ과 변 ㄷㅁ도 ${cm(side)}예요.`,
        ],
        parallelogram,
        ['변 ㄴㅁ의 길이', `${joined} 변 ㄴㅁ의 길이는 ${cm(whole)}예요.`],
        [
          '네 변의 길이의 합 구하기',
          `사각형 ㄱㄴㅁㄹ의 네 변은 변 ㄱㄴ ${cm(side)}, 변 ㄴㅁ ${cm(whole)}, 변 ㅁㄹ ${cm(side)}, 변 ㄱㄹ ${cm(long)}예요. 모두 더하면 ${side} + ${whole} + ${side} + ${long} = ${closed(sum)}. 네 변의 길이의 합은 ${cm(sum)}예요.`,
        ],
      ),
    };
  }
  const sum = (whole + side) * 2;
  return {
    subtopic,
    question: `평행사변형 ㄱㄴㄷㄹ과 마름모 ㄹㄷㅁㅂ을 겹치지 않게 이어 붙여 사각형 ㄱㄴㅁㅂ을 만들었습니다. 변 ㄱㄹ의 길이는 ${cm(long)}, 변 ㄹㅂ의 길이는 ${cm(side)}입니다. 사각형 ㄱㄴㅁㅂ의 네 변의 길이의 합은 몇 cm인가요?`,
    visual: figure({
      points: [a, b, c, e, [round(d[0] + side), d[1]], d],
      names: 'ㄱㄴㄷㅁㅂㄹ',
      sides: [null, null, null, null, cm(side), cm(long)],
      lines: [{ from: d, to: c }],
    }),
    hint: '마름모는 네 변의 길이가 모두 같아요. 평행사변형은 마주 보는 변의 길이가 같아요. 길이가 같은 변을 그림에서 찾아보세요.',
    correctAnswer: sum,
    explanations: steps(
      [
        '마름모의 변',
        `마름모는 네 변의 길이가 모두 같아요. 변 ㄹㅂ이 ${cm(side)}니까 변 ㄹㄷ, 변 ㄷㅁ, 변 ㅁㅂ도 ${cm(side)}예요.`,
      ],
      parallelogram,
      [
        '변 ㄴㅁ과 변 ㄱㅂ의 길이',
        `${joined} 변 ㄱㅂ도 변 ㄱㄹ과 변 ㄹㅂ을 이은 변이에요. 그래서 변 ㄴㅁ과 변 ㄱㅂ은 모두 ${cm(whole)}예요.`,
      ],
      [
        '네 변의 길이의 합 구하기',
        `사각형 ㄱㄴㅁㅂ의 네 변은 변 ㄱㄴ ${cm(side)}, 변 ㄴㅁ ${cm(whole)}, 변 ㅁㅂ ${cm(side)}, 변 ㄱㅂ ${cm(whole)}예요. 모두 더하면 ${side} + ${whole} + ${side} + ${whole} = ${closed(sum)}. 네 변의 길이의 합은 ${cm(sum)}예요.`,
      ],
    ),
  };
}

const FACTS: Record<Exclude<Kind, '그 밖'>, { points: Vec[]; note: string }> = {
  사다리꼴: {
    points: [
      [1, 4],
      [0, 0],
      [9, 0],
      [4, 4],
    ],
    note: '사다리꼴은 평행한 변이 한 쌍이라도 있는 사각형이에요.',
  },
  평행사변형: {
    points: slanted(7, 4, 60),
    note: '평행사변형은 마주 보는 두 쌍의 변이 서로 평행해요. 마주 보는 변의 길이가 같고, 마주 보는 각의 크기도 같아요. 이웃한 두 각의 크기의 합은 180°예요.',
  },
  마름모: {
    points: slanted(5, 5, 60),
    note: '마름모는 네 변의 길이가 모두 같아요. 마주 보는 두 쌍의 변이 서로 평행하고, 마주 보는 각의 크기가 같아요. 이웃한 두 각의 크기의 합은 180°예요.',
  },
  직사각형: {
    points: slanted(7, 4, 90),
    note: '직사각형은 네 각이 모두 직각이에요. 마주 보는 두 쌍의 변이 서로 평행하고 마주 보는 변의 길이가 같아요.',
  },
  정사각형: {
    points: slanted(5, 5, 90),
    note: '정사각형은 네 변의 길이가 모두 같고 네 각이 모두 직각이에요. 마주 보는 두 쌍의 변이 서로 평행해요.',
  },
};

interface Claim {
  about: 'parallel' | 'length' | 'perpendicular' | 'angle' | 'sum';
  isTrue: boolean;
  said: string;
  // How the explanation puts it, true or not
  told: string;
}

// Everything that can be said about two sides or two angles of this very shape, checked on its corners
function claimsAbout(kind: Exclude<Kind, '그 밖'>): Claim[] {
  const { points } = FACTS[kind];
  const side = (i: number): Vec => {
    const [a, b] = [points[i], points[(i + 1) % 4]];
    return [b[0] - a[0], b[1] - a[1]];
  };
  const length = (i: number) => Math.hypot(...side(i));
  const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
  const degree = (i: number) => {
    const [u, v] = [side(i), side((i + 3) % 4)];
    const cos = -(u[0] * v[0] + u[1] * v[1]) / (length(i) * length((i + 3) % 4));
    return (Math.acos(cos) * 180) / Math.PI;
  };
  const facing: Vec[] = [
    [0, 2],
    [1, 3],
  ];
  const next: Vec[] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 3],
  ];
  const sides = ([a, b]: Vec) => `변 ${SIDES[a]}과 변 ${SIDES[b]}`;
  const angles = ([a, b]: Vec) => `각 ${ANGLES[a]}과 각 ${ANGLES[b]}`;
  const claims: Claim[] = [
    ...[...facing, ...next].map((pair): Claim => {
      const [u, v] = pair.map(side);
      const isTrue = near(u[0] * v[1], u[1] * v[0]);
      const told = `${sides(pair)}은 서로 평행${isTrue ? '해요' : '하지 않아요'}`;
      return { about: 'parallel', isTrue, said: `${sides(pair)}은 서로 평행합니다`, told };
    }),
    ...[...facing, ...next].map((pair): Claim => {
      const [u, v] = pair.map(side);
      const isTrue = near(u[0] * v[0] + u[1] * v[1], 0);
      const told = `${sides(pair)}은 서로 수직${isTrue ? '이에요' : '이 아니에요'}`;
      return { about: 'perpendicular', isTrue, said: `${sides(pair)}은 서로 수직입니다`, told };
    }),
    ...[...facing, ...next].map((pair): Claim => {
      const isTrue = near(length(pair[0]), length(pair[1]));
      const told = `${sides(pair)}의 길이는 ${isTrue ? '같아요' : '달라요'}`;
      return { about: 'length', isTrue, said: `${sides(pair)}의 길이는 같습니다`, told };
    }),
  ];
  // The angles of a 사다리꼴 have no rule of their own in this grade
  if (kind === '사다리꼴') return claims;
  return [
    ...claims,
    ...[...facing, ...next].map((pair): Claim => {
      const isTrue = near(degree(pair[0]), degree(pair[1]));
      const told = `${angles(pair)}의 크기는 ${isTrue ? '같아요' : '달라요'}`;
      return { about: 'angle', isTrue, said: `${angles(pair)}의 크기는 같습니다`, told };
    }),
    ...next.flatMap((pair): Claim[] =>
      [90, 180].map((sum) => ({
        about: 'sum',
        isTrue: near(degree(pair[0]) + degree(pair[1]), sum),
        said: `${angles(pair)}의 크기의 합은 ${sum}°입니다`,
        told: `${angles(pair)}의 크기의 합은 180°예요`,
      })),
    ),
  ];
}

function trueClaim(difficulty: Difficulty): Draft {
  const findTrue = difficulty !== 'hard';
  // Only one thing is true of every 사다리꼴, which is too little for two true choices
  const kind = pickOne(
    (Object.keys(FACTS) as (keyof typeof FACTS)[]).filter((k) => findTrue || k !== '사다리꼴'),
  );
  const claims = shuffle(claimsAbout(kind));
  const answerClaim = claims.find((c) => c.isTrue === findTrue) as Claim;
  const rest = claims.filter((c) => c.isTrue !== findTrue);
  // About three different things as far as the shape allows
  const second = rest.find((c) => c.about !== answerClaim.about) ?? rest[0];
  const third =
    rest.find((c) => c.about !== answerClaim.about && c.about !== second.about) ??
    (rest.find((c) => c !== second) as Claim);
  const shown = shuffle([answerClaim, second, third]);
  const answer = shown.indexOf(answerClaim) + 1;
  const right = kind === '직사각형' || kind === '정사각형';
  return {
    subtopic: '사각형의 성질',
    question: withChoices(
      `그림의 사각형 ㄱㄴㄷㄹ은 ${kind}입니다. ${findTrue ? '옳은' : '옳지 않은'} 설명은 몇 번인가요?`,
      shown.map((c) => `${c.said}.`),
    ),
    visual: figure({
      points: FACTS[kind].points,
      names: CORNERS,
      ...(right && { rightAngles: [0, 1, 2, 3] }),
    }),
    hint: `${josa(kind, '은')} ${MEANING[kind]}이에요. 그림에서 두 변이나 두 각을 하나씩 짚어 보세요.`,
    correctAnswer: answer,
    explanations: steps(
      [`${kind}의 성질`, FACTS[kind].note],
      [
        '설명을 하나씩 확인하기',
        shown
          .map((c, i) => `${MARKS[i]} ${c.isTrue ? '옳아요' : '옳지 않아요'}. ${c.told}.`)
          .join('\n'),
      ],
      ['번호 고르기', `${findTrue ? '옳은' : '옳지 않은'} 설명은 ${answer}번이에요.`],
    ),
  };
}

const TYPES: Record<Difficulty, ((difficulty: Difficulty) => Draft)[]> = {
  easy: [findPerpendicular, findParallel, parallelDistance, findQuad, sideLength, oppositeAngle],
  medium: [
    findParallel,
    perpendicularSides,
    parallelSides,
    threeParallels,
    distanceInFigure,
    findQuad,
    neighbourAngle,
    sumOfSides,
    trueClaim,
  ],
  hard: [
    parallelPairs,
    threeParallels,
    distanceInFigure,
    sideFromSum,
    splitTrapezoid,
    joinedShapes,
    relatedAngles,
    rhombusTriangle,
    trueClaim,
  ],
};

export function generateQuadsProblem(difficulty: Difficulty): Problem {
  return {
    id: `quads_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'quads',
    difficulty,
    answerType: 'number',
    ...pickOne(TYPES[difficulty])(difficulty),
  };
}
