import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, pickOne, randomInt, shuffle, steps } from '../mathHelpers';

type Point = [number, number];
type Panel = Extract<ProblemVisual, { kind: 'grid-move' }>['panels'][number];
type Draft = Pick<
  Problem,
  'subtopic' | 'question' | 'visual' | 'hint' | 'correctAnswer' | 'explanations'
>;

// Corners in squares from the top left. None of these looks the same after any flip or turn,
// so every way of moving one gives a different picture. The first ones fit in 3 × 3 squares.
export const SMALL_FIGURES: Point[][] = [
  // ㄴ자
  [
    [0, 0],
    [1, 0],
    [1, 2],
    [2, 2],
    [2, 3],
    [0, 3],
  ],
  // Square flag
  [
    [0, 0],
    [2, 0],
    [2, 2],
    [1, 2],
    [1, 3],
    [0, 3],
  ],
  // Pointed flag
  [
    [0, 0],
    [1, 0],
    [3, 1],
    [1, 2],
    [1, 3],
    [0, 3],
  ],
  // Right triangle
  [
    [0, 0],
    [2, 3],
    [0, 3],
  ],
  // Trapezoid with two right angles
  [
    [0, 0],
    [1, 0],
    [3, 2],
    [0, 2],
  ],
  // ㄷ자 with one short arm
  [
    [0, 0],
    [3, 0],
    [3, 1],
    [1, 1],
    [1, 2],
    [2, 2],
    [2, 3],
    [0, 3],
  ],
];
export const FIGURES: Point[][] = [
  ...SMALL_FIGURES,
  // Long ㄴ자
  [
    [0, 0],
    [1, 0],
    [1, 3],
    [2, 3],
    [2, 4],
    [0, 4],
  ],
  // Pole with a knob on one side
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
    [2, 2],
    [1, 2],
    [1, 4],
    [0, 4],
  ],
];

// Where a point of an n × n grid goes when the whole grid is turned over or turned
const POSES = {
  same: (_: number, [x, y]: Point): Point => [x, y],
  flipX: (n: number, [x, y]: Point): Point => [n - x, y],
  flipY: (n: number, [x, y]: Point): Point => [x, n - y],
  turn90: (n: number, [x, y]: Point): Point => [n - y, x],
  turn180: (n: number, [x, y]: Point): Point => [n - x, n - y],
  turn270: (n: number, [x, y]: Point): Point => [y, n - x],
};
type Pose = keyof typeof POSES;
const TURNS = ['turn90', 'turn180', 'turn270'] as const;

const sizeOf = (figure: Point[]): Point => [
  Math.max(...figure.map(([x]) => x)),
  Math.max(...figure.map(([, y]) => y)),
];
const shift = (figure: Point[], dx: number, dy: number) =>
  figure.map(([x, y]): Point => [x + dx, y + dy]);
const posed = (figure: Point[], pose: Pose, n: number) => figure.map((p) => POSES[pose](n, p));

// A figure in any of its positions, pushed to the top left corner
function randomFigure(figures: Point[][]): Point[] {
  let figure = posed(pickOne(figures), pickOne(['same', ...TURNS]), 4);
  if (Math.random() < 0.5) figure = posed(figure, 'flipX', 4);
  return shift(
    figure,
    -Math.min(...figure.map(([x]) => x)),
    -Math.min(...figure.map(([, y]) => y)),
  );
}
// The same in the middle of an n × n grid
function centered(figures: Point[][], n: number): Point[] {
  const figure = randomFigure(figures);
  const [w, h] = sizeOf(figure);
  return shift(figure, Math.floor((n - w) / 2), Math.floor((n - h) / 2));
}

const RIGHT = { to: '오른쪽으로', by: [1, 0] as Point };
const LEFT = { to: '왼쪽으로', by: [-1, 0] as Point };
const UP = { to: '위로', by: [0, -1] as Point };
const DOWN = { to: '아래로', by: [0, 1] as Point };
const DIRECTIONS = [RIGHT, LEFT, UP, DOWN];
const CLOCK = '시계 방향으로';
const COUNTER = '시계 반대 방향으로';

interface Move {
  pose: Pose;
  // "오른쪽으로", "시계 방향으로 90°만큼"
  how: string;
  // 밀기, 밀었, 민
  forms: readonly [name: string, past: string, done: string];
  // One square in the direction of a slide
  by?: Point;
}
const SLIDE = ['밀기', '밀었', '민'] as const;
const FLIP = ['뒤집기', '뒤집었', '뒤집은'] as const;
const TURN = ['돌리기', '돌렸', '돌린'] as const;

const slides = DIRECTIONS.map((d): Move => ({ pose: 'same', how: d.to, forms: SLIDE, by: d.by }));
const flips = DIRECTIONS.map(
  (d): Move => ({ pose: d.by[0] ? 'flipX' : 'flipY', how: d.to, forms: FLIP }),
);
const turn = (direction: string, angle: number): Move => ({
  pose: `turn${direction === CLOCK ? angle : 360 - angle}` as Pose,
  how: `${direction} ${angle}°만큼`,
  forms: TURN,
});
const turns = (...angles: number[]) =>
  angles.flatMap((angle) => [turn(CLOCK, angle), turn(COUNTER, angle)]);

const nameOf = (m: Move) => `${m.how} ${m.forms[0]}`;
// Among the choices the figure of a slide stays in its place, so it is not called a slide
const doneOf = (m: Move) =>
  m.pose === 'same' ? '처음 도형과 똑같은 것' : `${m.how} ${m.forms[2]} 것`;

export const CHANGES: Record<Pose, string> = {
  same: '모양과 방향은 그대로이고 위치만 바뀌어요.',
  flipX: '도형의 왼쪽과 오른쪽이 서로 바뀌어요.',
  flipY: '도형의 위쪽과 아래쪽이 서로 바뀌어요.',
  turn90: '도형의 위쪽은 오른쪽으로, 오른쪽은 아래쪽으로 가요.',
  turn180: '도형의 위쪽은 아래쪽으로, 왼쪽은 오른쪽으로 가요.',
  turn270: '도형의 위쪽은 왼쪽으로, 왼쪽은 아래쪽으로 가요.',
};

const MARKS = ['①', '②', '③'];
// The result that ends a sentence: "36이에요", "35예요"
const closed = (n: number) => `${n}${copula(n)}`;
const grid = (...panels: Panel[]): ProblemVisual => ({ kind: 'grid-move', panels });
const lines = (choices: string[]) => choices.map((c, i) => `\n${MARKS[i]} ${c}`).join('');

// Three moves with different results, the given ones among them
function threeMoves(given: Move[], others: Move[]): Move[] {
  const picked = [...given];
  for (const m of shuffle(others)) {
    if (picked.length < 3 && !picked.some((p) => p.pose === m.pose)) picked.push(m);
  }
  return shuffle(picked);
}

const N = 5;

// Which of three figures is the result of the move
function pickResult(subtopic: string, move: Move, others: Move[], figures = FIGURES): Draft {
  const figure = centered(figures, N);
  const choices = threeMoves([move], others);
  const at = choices.indexOf(move);
  return {
    subtopic,
    question: `처음 도형을 ${move.how} ${move.forms[1]}을 때의 도형은 ①~③ 중에서 몇 번인가요?`,
    visual: grid(
      { title: '처음 도형', size: [N, N], before: figure },
      ...choices.map((m, i) => ({
        title: MARKS[i],
        size: [N, N] as Point,
        figure: posed(figure, m.pose, N),
      })),
    ),
    hint:
      move.forms === FLIP
        ? '투명한 종이에 도형을 그려 뒤집는다고 생각해 보세요. 왼쪽과 오른쪽이 바뀔까요, 위쪽과 아래쪽이 바뀔까요?'
        : '도형의 위쪽 부분이 어느 쪽으로 가는지 먼저 찾아보세요. 종이에 그려서 직접 돌려 보아도 좋아요.',
    correctAnswer: at + 1,
    explanations: steps(
      ['어떻게 바뀌는지 알아보기', `${move.how} ${move.forms[1]}을 때, ${CHANGES[move.pose]}`],
      ['보기 살펴보기', choices.map((m, i) => `${MARKS[i]} ${doneOf(m)}이에요.`).join('\n')],
      [
        '알맞은 도형 고르기',
        `처음 도형을 ${move.how} ${move.forms[2]} 것을 고르면 답은 ${at + 1}번이에요.`,
      ],
    ),
  };
}

function flipResult(): Draft {
  const move = pickOne(flips);
  const others = [slides[0], ...flips, turn(CLOCK, 180)];
  return pickResult('평면도형 뒤집기', move, others, SMALL_FIGURES);
}

function turnResult(difficulty: Difficulty): Draft {
  const subtopic = '평면도형 돌리기';
  return difficulty === 'easy'
    ? pickResult(subtopic, turn(CLOCK, pickOne([90, 180])), [slides[0], ...flips], SMALL_FIGURES)
    : pickResult(subtopic, pickOne(turns(90, 180, 270)), [...flips, ...turns(90, 180, 270)]);
}

// The figure after the move is given; going back shows the one before
function figureBefore(): Draft {
  const move = pickOne([...flips, ...turns(90), ...turns(90)]);
  const after = centered(FIGURES, N);
  const isFlip = move.forms === FLIP;
  // Both go back the other way. For a flip that is the same change: 오른쪽 and 왼쪽, 위 and 아래 are next to
  // each other in the list.
  const back = isFlip
    ? flips[flips.indexOf(move) ^ 1]
    : turn(move.how.startsWith(CLOCK) ? COUNTER : CLOCK, 90);
  // Turning on the same way instead of back is the likely mistake, so it is always offered
  const choices = isFlip
    ? threeMoves([back], [...flips, ...turns(90, 180)])
    : threeMoves([back, move], [...flips, turn(CLOCK, 180)]);
  const at = choices.indexOf(back);
  return {
    subtopic: '처음 도형 찾기',
    question: `어떤 도형을 ${move.how} ${move.forms[1]}더니 그림의 ${move.forms[2]} 도형이 되었습니다. 처음 도형은 ①~③ 중에서 몇 번인가요?`,
    visual: grid(
      { title: `${move.forms[2]} 도형`, size: [N, N], figure: after },
      ...choices.map((m, i) => ({
        title: MARKS[i],
        size: [N, N] as Point,
        before: posed(after, m.pose, N),
      })),
    ),
    hint: `이동한 것을 거꾸로 되돌리면 처음 도형이 돼요. ${
      isFlip ? '뒤집은 도형을 다시 뒤집으면' : '돌린 도형을 반대 방향으로 돌리면'
    } 어떻게 될지 생각해 보세요.`,
    correctAnswer: at + 1,
    explanations: steps(
      [
        '거꾸로 생각하기',
        `${move.how} ${move.forms[2]} 도형을 ${back.how} 다시 ${isFlip ? '뒤집으면' : '돌리면'} 처음 도형이 돼요.`,
      ],
      ['어떻게 바뀌는지 알아보기', `${back.how} ${back.forms[1]}을 때, ${CHANGES[back.pose]}`],
      !isFlip && [
        '헷갈리기 쉬운 도형',
        `${MARKS[choices.indexOf(move)]} 도형은 같은 방향으로 한 번 더 돌린 것이에요. 처음 도형이 아니에요.`,
      ],
      [
        '알맞은 도형 찾기',
        `${move.forms[2]} 도형을 이렇게 바꾼 것을 찾으면 답은 ${at + 1}번이에요.`,
      ],
    ),
  };
}

function nameTheMove(difficulty: Difficulty): Draft {
  const figure = centered(difficulty === 'easy' ? SMALL_FIGURES : FIGURES, N);
  const choices =
    difficulty === 'easy'
      ? shuffle([pickOne(slides), pickOne(flips), turn(CLOCK, pickOne([90, 180]))])
      : threeMoves([], [...flips, ...turns(90, 180)]);
  const move = pickOne(choices);
  const at = choices.indexOf(move);
  // A slide is seen by the place in the grid: from one square before the middle to one after it
  const [dx, dy] = move.by ?? [0, 0];
  return {
    subtopic: '이동 방법 알아보기',
    question: `처음 도형을 한 번 이동했습니다. 어떻게 이동했나요?${lines(choices.map(nameOf))}`,
    visual: grid(
      { title: '처음 도형', size: [N, N], before: shift(figure, -dx, -dy) },
      {
        title: '이동한 도형',
        size: [N, N],
        figure: shift(posed(figure, move.pose, N), dx, dy),
      },
    ),
    hint: '모양이 그대로인지, 왼쪽과 오른쪽이나 위쪽과 아래쪽이 바뀌었는지, 방향이 돌아갔는지 살펴보세요.',
    correctAnswer: at + 1,
    explanations: steps(
      [
        '두 도형 비교하기',
        move.by
          ? `모눈에서 도형의 위치를 비교하면 ${move.how} 2칸 옮겨 갔어요. 모양과 방향은 그대로예요.`
          : `처음 도형과 이동한 도형을 비교해요. ${CHANGES[move.pose]}`,
      ],
      [
        '이동 방법 고르기',
        `이렇게 바뀌는 방법은 ${nameOf(move)}예요. 그래서 답은 ${at + 1}번이에요.`,
      ],
    ),
  };
}

function turnAngle(): Draft {
  const figure = centered(FIGURES, N);
  const direction = pickOne([CLOCK, COUNTER]);
  const angle = pickOne([90, 180, 270]);
  const move = turn(direction, angle);
  const quarters = { 90: '한', 180: '두', 270: '세' }[angle];
  return {
    subtopic: '돌린 각도 알아보기',
    question: `그림과 같이 처음 도형을 ${direction} 돌렸습니다. 몇 도만큼 돌렸나요?`,
    visual: grid(
      { title: '처음 도형', size: [N, N], before: figure },
      { title: '돌린 도형', size: [N, N], figure: posed(figure, move.pose, N) },
    ),
    hint: `${direction} 직각만큼씩 돌려 보면서 몇 번 돌려야 돌린 도형과 같아지는지 세어 보세요.`,
    correctAnswer: angle,
    explanations: steps(
      ['위쪽이 어디로 갔는지 찾기', `처음 도형과 돌린 도형을 비교해요. ${CHANGES[move.pose]}`],
      [
        '돌린 각도 구하기',
        `${direction} 90°만큼씩 ${quarters} 번 돌린 것과 같아요. ${
          angle > 90 ? `90 × ${angle / 90} = ${closed(angle)}. ` : ''
        }그래서 돌린 각도는 ${angle}°예요.`,
      ],
    ),
  };
}

function sameTurn(): Draft {
  const [from, to] = shuffle([CLOCK, COUNTER]);
  const angle = pickOne([90, 180, 270]);
  const answer = 360 - angle;
  return {
    subtopic: '돌리기의 방향과 각도',
    question: `처음 도형을 ${from} ${angle}°만큼 돌린 도형은 ${to} 몇 도만큼 돌린 도형과 같나요?`,
    visual: grid({ title: '처음 도형', size: [N, N], before: centered(FIGURES, N) }),
    hint: '한 바퀴는 360°예요. 반대 방향으로 돌아서 같은 모양이 되려면 얼마나 돌려야 할까요?',
    correctAnswer: answer,
    explanations: steps(
      [`${from} ${angle}°만큼 돌리기`, CHANGES[turn(from, angle).pose]],
      [
        '반대 방향으로 돌리기',
        `한 바퀴는 360°예요. 반대 방향으로는 360°에서 ${angle}°를 뺀 만큼 돌리면 같은 모양이 돼요.`,
      ],
      [
        '각도 구하기',
        `360 - ${angle} = ${closed(answer)}. 그래서 ${to} ${answer}°만큼 돌린 도형과 같아요.`,
      ],
    ),
  };
}

function slideDistance(difficulty: Difficulty): Draft {
  const direction = pickOne(difficulty === 'easy' ? [RIGHT, LEFT] : DIRECTIONS);
  const [dx, dy] = direction.by;
  const figure = randomFigure(SMALL_FIGURES);
  const [w, h] = sizeOf(figure);
  const across = dx !== 0;
  const long = across ? w : h;
  const size: Point = across ? [10, 5] : [5, 9];
  const room = across ? 10 : 9;
  // At least one empty square between the two, which is the number children count by mistake
  const distance = randomInt(long + 1, room - long);
  const start = randomInt(0, room - long - distance) + (dx + dy > 0 ? 0 : distance);
  const before = across ? shift(figure, start, 1) : shift(figure, 1, start);
  const inCm = difficulty !== 'easy' && Math.random() < 0.5;
  const unit = inCm ? 'cm' : '칸';
  // Compare by a side, not by a corner such as the tip of a flag
  const ends = across ? ['왼쪽', '오른쪽'] : ['위쪽', '아래쪽'];
  const along = figure.map((p) => p[across ? 0 : 1]);
  const flat = along.some((v, i) => v === long && along[(i + 1) % along.length] === long);
  const side = ends[flat ? 1 : 0];
  return {
    subtopic: '평면도형 밀기',
    question: `${inCm ? '모눈 한 칸의 길이는 1cm입니다. ' : ''}도형 가를 ${direction.to} 밀었더니 도형 나가 되었습니다. 몇 ${unit} 밀었나요?`,
    visual: grid({ size, before, figure: shift(before, dx * distance, dy * distance) }),
    hint: '두 도형 사이의 빈칸을 세면 안 돼요. 도형 가의 한 변이 도형 나의 어느 변으로 갔는지 찾아 그 사이를 세어 보세요.',
    correctAnswer: distance,
    explanations: steps(
      [
        '같은 변끼리 비교하기',
        `밀어도 모양과 방향은 그대로예요. 도형 가의 가장 ${side}에 있는 변과 도형 나의 가장 ${side}에 있는 변을 비교해요.`,
      ],
      [
        '이동한 거리 세기',
        `같은 변끼리 ${distance}칸 떨어져 있어요. 두 도형 사이의 빈칸 ${distance - long}칸만 세면 도형의 ${across ? '가로' : '세로'} ${long}칸을 빠뜨리게 돼요. ${
          inCm ? `한 칸이 1cm니까 ${distance}칸은 ${distance}cm예요. ` : ''
        }그래서 ${distance}${unit} 밀었어요.`,
      ],
    ),
  };
}

function slideGap(): Draft {
  const direction = pickOne(DIRECTIONS);
  const across = direction.by[0] !== 0;
  const [w, h] = shuffle([2, 3, 4, 5, 6]);
  const long = across ? w : h;
  const gap = randomInt(2, 7);
  const distance = long + gap;
  const askGap = Math.random() < 0.5;
  const [near, far] = {
    오른쪽으로: ['오른쪽', '왼쪽'],
    왼쪽으로: ['왼쪽', '오른쪽'],
    위로: ['위쪽', '아래쪽'],
    아래로: ['아래쪽', '위쪽'],
  }[direction.to] as [string, string];
  const between = `처음 직사각형의 ${near} 변과 민 직사각형의 ${far} 변 사이`;
  const name = across ? '가로' : '세로';
  return {
    subtopic: '밀기 전과 후의 간격',
    question: `모눈에 가로가 ${w}칸, 세로가 ${h}칸인 직사각형이 있습니다. 이 직사각형을 ${direction.to} ${
      askGap
        ? `${distance}칸 밀었습니다. ${between}는 몇 칸인가요?`
        : `밀었습니다. ${between}가 ${gap}칸입니다. 몇 칸 밀었나요?`
    }`,
    hint: '모눈에 직접 그려 보세요. 민 거리는 처음 직사각형과 민 직사각형의 같은 변끼리 비교한 거리예요.',
    correctAnswer: askGap ? gap : distance,
    explanations: steps(
      [
        '같은 변끼리 비교하기',
        `${near} 변끼리 비교한 거리가 민 거리예요. 민 거리는 직사각형의 ${name} ${long}칸에 두 직사각형 사이의 간격을 더한 것과 같아요.`,
      ],
      askGap
        ? [
            '간격 구하기',
            `민 거리 ${distance}칸에서 ${name} ${long}칸을 빼면 간격이에요. ${distance} - ${long} = ${closed(gap)}. 그래서 두 변 사이는 ${gap}칸이에요.`,
          ]
        : [
            '민 거리 구하기',
            `간격 ${gap}칸에 ${name} ${long}칸을 더하면 민 거리예요. ${gap} + ${long} = ${closed(distance)}. 그래서 ${distance}칸 밀었어요.`,
          ],
    ),
  };
}

// Dots stay off the border, so there is room for their names
const DOT_GRID: Point = [8, 6];
const inside = ([x, y]: Point) => x > 0 && y > 0 && x < DOT_GRID[0] && y < DOT_GRID[1];
const sameSpot = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

// A start and an end up to 6 squares across and 4 squares up or down
function dotPair(across: boolean, upright: boolean, min: number): { from: Point; to: Point } {
  for (;;) {
    const from: Point = [randomInt(1, 7), randomInt(1, 5)];
    const to: Point = [across ? randomInt(1, 7) : from[0], upright ? randomInt(1, 5) : from[1]];
    const [dx, dy] = [Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])];
    if ((!across || dx >= min) && (!upright || dy >= min) && dx !== dy) return { from, to };
  }
}
// "오른쪽으로 3칸, 위로 2칸" without the parts that do not move
const partsOf = ([dx, dy]: Point) =>
  [
    { ...(dx > 0 ? RIGHT : LEFT), count: Math.abs(dx) },
    { ...(dy > 0 ? DOWN : UP), count: Math.abs(dy) },
  ].filter((part) => part.count > 0);
const pathOf = (move: Point) =>
  partsOf(move)
    .map((part) => `${part.to} ${part.count}칸`)
    .join(', ');
const twoDots = (from: Point, to: Point) =>
  grid({
    size: DOT_GRID,
    dots: [
      { at: from, name: 'ㄱ' },
      { at: to, name: 'ㄴ' },
    ],
  });
const COUNT_HINT =
  '점이 있던 자리는 세지 않아요. 모눈의 선을 따라 한 칸 움직일 때마다 1, 2, 3, … 하고 세어 보세요.';

function dotMove(difficulty: Difficulty): Draft {
  const subtopic = '점의 이동';
  if (difficulty === 'easy') {
    const across = Math.random() < 0.6;
    const { from, to } = dotPair(across, !across, 2);
    const [part] = partsOf([to[0] - from[0], to[1] - from[1]]);
    const inCm = Math.random() < 0.4;
    const unit = inCm ? 'cm' : '칸';
    return {
      subtopic,
      question: `${inCm ? '모눈 한 칸의 길이는 1cm입니다. ' : ''}점 ㄱ을 ${part.to} 몇 ${unit} 이동하면 점 ㄴ의 위치에 오나요?`,
      visual: twoDots(from, to),
      hint: COUNT_HINT,
      correctAnswer: part.count,
      explanations: steps(
        ['방향 알아보기', `점 ㄴ으로 가려면 점 ㄱ에서 ${part.to} 가야 해요.`],
        [
          '칸 수 세기',
          `점 ㄱ의 자리는 빼고 한 칸씩 움직이며 세면 ${part.count}칸이에요. ${
            inCm ? `한 칸이 1cm니까 ${part.count}칸은 ${part.count}cm예요. ` : ''
          }그래서 ${part.to} ${part.count}${unit} 이동하면 돼요.`,
        ],
      ),
    };
  }
  const { from, to } = dotPair(true, true, 1);
  const parts = shuffle(partsOf([to[0] - from[0], to[1] - from[1]]));
  const [given, asked] = parts;
  const askFirst = Math.random() < 0.5;
  const texts = [`${given.to} ${given.count}칸`, `${asked.to} □칸`];
  return {
    subtopic,
    question: `점 ㄱ을 ${(askFirst ? texts.reverse() : texts).join(', ')} 이동하면 점 ㄴ의 위치에 옵니다. □ 안에 알맞은 수는 얼마인가요?`,
    visual: twoDots(from, to),
    hint: `${COUNT_HINT} 어느 방향부터 이동해도 도착하는 위치는 같아요.`,
    correctAnswer: asked.count,
    explanations: steps(
      [
        '아는 방향으로 먼저 이동하기',
        `점 ㄱ을 ${given.to} ${given.count}칸 이동하면 점 ㄴ과 같은 ${given.by[0] ? '세로선' : '가로선'} 위에 놓여요.`,
      ],
      [
        '남은 방향의 칸 수 세기',
        `그 자리에서 ${asked.to} ${asked.count}칸 이동하면 점 ㄴ의 위치예요. □ 안에 알맞은 수는 ${asked.count}${copula(asked.count)}.`,
      ],
    ),
  };
}

function dotDistance(): Draft {
  const { from, to } = dotPair(true, true, 1);
  const [a, b] = partsOf([to[0] - from[0], to[1] - from[1]]);
  const answer = a.count + b.count;
  return {
    subtopic: '점이 이동한 거리',
    question:
      '모눈 한 칸의 길이는 1cm입니다. 점 ㄱ이 모눈의 선을 따라 가장 짧은 길로 점 ㄴ의 위치까지 이동하면 모두 몇 cm를 이동하나요?',
    visual: twoDots(from, to),
    hint: '모눈의 선을 따라서만 갈 수 있어요. 옆으로 몇 cm, 위나 아래로 몇 cm를 가야 하는지 나누어 세어 보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '두 방향으로 나누어 세기',
        `점 ㄴ의 위치까지 가려면 ${a.to} ${a.count}cm, ${b.to} ${b.count}cm 이동해야 해요.`,
      ],
      [
        '두 거리 더하기',
        `${a.count} + ${b.count} = ${closed(answer)}. 그래서 모두 ${answer}cm를 이동해요.`,
      ],
    ),
  };
}

// Which of three dots is where the point lands, or where it was before
function dotSpot(subtopic: string, oneWay: boolean, before: boolean): Draft {
  for (;;) {
    const across = Math.random() < 0.6;
    const { from, to } = oneWay ? dotPair(across, !across, 2) : dotPair(true, true, 1);
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const at = (x: number, y: number): Point => [from[0] + x, from[1] + y];
    const [stepX, stepY] = [Math.sign(dx), Math.sign(dy)];
    // One square short because the start was counted. After a move of 2 squares that dot would stand between two others
    // with no room for its name, so one square too far or a wrong direction takes its place.
    const miscounted =
      Math.abs(dx + dy) > 2
        ? at(dx - stepX, dy - stepY)
        : pickOne([at(dx + stepX, dy + stepY), at(-dy, -dx)]);
    // Besides that: the other way, and the two counts mixed up
    const wrong = shuffle(
      oneWay
        ? [at(-dx, -dy), miscounted, at(dy, dx)]
        : [
            at(-dx, -dy),
            at(dx, -dy),
            at(-dx, dy),
            at(Math.sign(dx) * Math.abs(dy), Math.sign(dy) * Math.abs(dx)),
          ],
    ).filter((spot) => inside(spot) && !sameSpot(spot, to) && !sameSpot(spot, from));
    // Looking for the start, one of the wrong dots is always the one reached by going on
    const ahead = at(-dx, -dy);
    if (wrong.length < 2 || (before && !inside(ahead))) continue;
    const picked = before ? [ahead, ...wrong.filter((spot) => !sameSpot(spot, ahead))] : wrong;
    const spots = shuffle([to, ...picked.slice(0, 2)]);
    const answer = spots.indexOf(to) + 1;
    const path = pathOf(before ? [-dx, -dy] : [dx, dy]);
    const back = pathOf([dx, dy]);
    // "오른쪽으로 간 것은 왼쪽으로, 위로 간 것은 아래로"
    const turnedBack = partsOf([-dx, -dy])
      .map((part, i) => `${part.to} 간 것은 ${partsOf([dx, dy])[i].to}`)
      .join(', ');
    return {
      subtopic,
      question: before
        ? `어떤 점을 ${path} 이동했더니 점 ㄱ의 위치에 왔습니다. 이동하기 전의 위치에 있는 점은 ①~③ 중에서 몇 번인가요?`
        : `점 ㄱ을 ${path} 이동한 위치에 있는 점은 ①~③ 중에서 몇 번인가요?`,
      visual: grid({
        size: DOT_GRID,
        dots: [{ at: from, name: 'ㄱ' }, ...spots.map((spot, i) => ({ at: spot, name: MARKS[i] }))],
      }),
      hint: before ? '점 ㄱ에서 이동한 방향과 반대로 같은 칸 수만큼 되돌아가 보세요.' : COUNT_HINT,
      correctAnswer: answer,
      explanations: before
        ? steps(
            [
              '반대 방향으로 되돌아가기',
              `이동하기 전의 위치는 점 ㄱ에서 거꾸로 되돌아가면 찾을 수 있어요. ${turnedBack} 되돌아가요.`,
            ],
            ['위치 찾기', `점 ㄱ에서 ${back} 되돌아가면 ${answer}번 점이에요.`],
          )
        : steps(
            ['방향과 칸 수 확인하기', `점 ㄱ에서 ${path} 이동해요. 점 ㄱ의 자리는 세지 않아요.`],
            ['위치 찾기', `그렇게 이동해서 도착하는 점은 ${answer}번이에요.`],
          ),
    };
  }
}

interface Fact {
  question: string;
  right: string;
  wrong: string[];
  why: string;
}
const LEFT_RIGHT = '왼쪽과 오른쪽';
const UP_DOWN = '위쪽과 아래쪽';
const facts: Record<'medium' | 'hard', Fact[]> = {
  medium: [
    ...slides.map((m) => ({
      question: `도형을 ${m.how} 밀었을 때 바뀌는 것은 무엇인가요?`,
      right: '도형의 위치',
      wrong: ['도형의 모양', '도형의 크기'],
      why: '밀면 모양과 크기는 그대로이고 위치만 바뀌어요.',
    })),
    ...flips.map((m) => {
      const [right, other] = m.pose === 'flipX' ? [LEFT_RIGHT, UP_DOWN] : [UP_DOWN, LEFT_RIGHT];
      return {
        question: `도형을 ${m.how} 뒤집었을 때 서로 바뀌는 부분은 어디인가요?`,
        right,
        wrong: [other, '바뀌는 부분이 없어요'],
        why: `${m.how} 뒤집으면 ${right}이 서로 바뀌어요.`,
      };
    }),
    ...[CLOCK, COUNTER].map((direction) => ({
      question: `어떤 도형이든 ${direction} 360°만큼 돌리면 항상 어떤 모양이 되나요?`,
      right: '처음 도형과 같은 모양',
      wrong: ['처음 도형을 오른쪽으로 뒤집은 모양', '처음 도형을 위로 뒤집은 모양'],
      why: '360°는 한 바퀴예요. 한 바퀴를 돌리면 처음 도형과 같아져요.',
    })),
  ],
  hard: [
    ...flips.map((m, i) => {
      // 오른쪽 and 왼쪽, 위 and 아래 are next to each other in the list
      const pair = flips[i % 2 ? i - 1 : i + 1];
      const others = flips.filter((f) => f.pose !== m.pose);
      return {
        question: `어떤 도형이든 ${m.how} 뒤집은 모양과 항상 같은 것은 무엇인가요?`,
        right: `${pair.how} 뒤집은 모양`,
        wrong: [`${others[i % 2].how} 뒤집은 모양`, '시계 방향으로 180°만큼 돌린 모양'],
        why: `${m.how} 뒤집어도, ${pair.how} 뒤집어도 ${m.pose === 'flipX' ? LEFT_RIGHT : UP_DOWN}이 서로 바뀌어서 모양이 같아요.`,
      };
    }),
    ...[
      [CLOCK, COUNTER],
      [COUNTER, CLOCK],
    ].map(([from, to]) => ({
      question: `어떤 도형이든 ${from} 180°만큼 돌린 모양과 항상 같은 것은 무엇인가요?`,
      right: `${to} 180°만큼 돌린 모양`,
      wrong: [`${to} 90°만큼 돌린 모양`, `${to} 270°만큼 돌린 모양`],
      why: '180°는 한 바퀴의 절반이에요. 그래서 어느 방향으로 돌려도 위쪽이 아래쪽으로 가서 모양이 같아요.',
    })),
  ],
};

function moveFact(difficulty: 'medium' | 'hard'): Draft {
  const fact = pickOne(facts[difficulty]);
  const choices = shuffle([fact.right, ...fact.wrong]);
  const answer = choices.indexOf(fact.right) + 1;
  return {
    subtopic: '이동한 도형의 특징',
    question: `${fact.question}${lines(choices)}`,
    hint: 'ㄴ자 모양을 하나 그려서 직접 이동해 보고 처음 모양과 비교해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      ['이동한 모양 떠올리기', fact.why],
      [
        '알맞은 것 고르기',
        `알맞은 것은 ${fact.right}${copula(fact.right)}. 그래서 답은 ${answer}번이에요.`,
      ],
    ),
  };
}

// The same move again and again, one small grid for each stage
function stages(figure: Point[], pose: Pose, n: number): Panel[] {
  let stage = figure;
  return Array.from({ length: 4 }, (_, i) => {
    if (i > 0) stage = posed(stage, pose, n);
    return { title: `${i + 1}번째`, size: [n, n] as Point, figure: stage };
  });
}

function patternRule(): Draft {
  const choices = threeMoves([], [slides[0], ...flips, ...turns(90)]);
  const move = pickOne(choices);
  const answer = choices.indexOf(move) + 1;
  return {
    subtopic: '무늬의 규칙 알아보기',
    question: `한 도형을 같은 방법으로 반복해서 이동하여 무늬를 만들었습니다. 어떤 방법으로 이동했나요?${lines(choices.map(nameOf))}`,
    visual: grid(...stages(centered(SMALL_FIGURES, 3), move.pose, 3)),
    hint: '1번째 모양과 2번째 모양을 비교하고, 다음 모양도 같은 방법으로 바뀌는지 확인해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '이웃한 두 모양 비교하기',
        move.by
          ? `모양과 방향은 그대로예요. 1번째 모양을 ${move.how} 밀면 2번째 모양의 자리에 와요.`
          : `다음 모양으로 갈 때마다 ${CHANGES[move.pose]}`,
      ],
      ['규칙 고르기', `${nameOf(move)}를 반복해서 만든 무늬예요. 그래서 답은 ${answer}번이에요.`],
    ),
  };
}

function patternStage(): Draft {
  const move = pickOne(turns(90));
  const n = randomInt(5, 16);
  const answer = ((n - 1) % 4) + 1;
  // Whole rounds of four shapes before the one asked for
  const rounds = (n - answer) / 4;
  return {
    subtopic: '무늬에서 모양 찾기',
    question: `도형을 ${move.how}씩 돌리는 규칙으로 무늬를 만듭니다. ${n}번째 모양은 1번째부터 4번째까지의 모양 중에서 몇 번째 모양과 같나요?`,
    visual: grid(...stages(centered(SMALL_FIGURES, 3), move.pose, 3)),
    hint: '90°만큼씩 몇 번 돌리면 처음 모양으로 돌아오는지 생각해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '반복되는 모양의 수 찾기',
        '90°만큼씩 네 번 돌리면 360°, 한 바퀴예요. 한 바퀴를 돌면 처음 모양으로 돌아와요. 그래서 모양 4개가 차례로 되풀이돼요.',
      ],
      ['4개씩 묶기', `모양을 4개씩 묶으면 ${rounds}묶음이 ${rounds * 4}번째까지예요.`],
      [
        '같은 모양 찾기',
        `${n} - ${rounds * 4} = ${closed(answer)}. ${n}번째 모양은 다음 묶음의 ${answer}번째예요. 그래서 ${answer}번째 모양과 같아요.`,
      ],
    ),
  };
}

const TYPES: Record<Difficulty, (() => Draft)[]> = {
  easy: [
    () => dotMove('easy'),
    () => dotSpot('점의 위치 찾기', true, false),
    () => slideDistance('easy'),
    flipResult,
    () => turnResult('easy'),
    () => nameTheMove('easy'),
  ],
  medium: [
    () => dotMove('medium'),
    () => dotSpot('점의 위치 찾기', false, false),
    dotDistance,
    () => slideDistance('medium'),
    () => turnResult('medium'),
    turnAngle,
    () => nameTheMove('medium'),
    () => moveFact('medium'),
    patternRule,
  ],
  hard: [
    () => dotSpot('이동하기 전의 위치 찾기', false, true),
    slideGap,
    figureBefore,
    sameTurn,
    () => moveFact('hard'),
    patternStage,
  ],
};

export function generateMovesProblem(difficulty: Difficulty): Problem {
  return {
    id: `moves_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'moves',
    difficulty,
    answerType: 'number',
    ...pickOne(TYPES[difficulty])(),
  };
}
