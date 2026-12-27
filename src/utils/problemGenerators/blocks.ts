import type { Difficulty, Problem, ProblemVisual, StepExplanation } from '../../types/math';
import { copula, josa, pickOne, randomInt } from '../mathHelpers';

// heights[row][col] = cubes stacked on that cell. Row 0 is the back row, the last row is the front row.
export type Heights = number[][];
type BlockVisual = Extract<ProblemVisual, { kind: 'block-stack' }>;

export const blockTotal = (h: Heights) => h.flat().reduce((a, b) => a + b, 0);
// Tallest stack of each column, left to right as seen from the front
export const frontView = (h: Heights) => h[0].map((_, c) => Math.max(...h.map((row) => row[c])));
// Tallest stack of each row as seen from the right, where the front row is on the left
export const sideView = (h: Heights) => h.map((row) => Math.max(...row)).reverse();
// Cubes lying on the given floor
export const layerCount = (h: Heights, floor: number) => h.flat().filter((v) => v >= floor).length;

const complete = (h: Heights) =>
  sideView(h).every((v) => v > 0) && frontView(h).every((v) => v > 0);

// Stacks never get taller toward the front or the right, so every stack shows its top face in the sketch.
// A cube can still be covered on every side, but the cube standing on it tells that it is there.
function stepped(rows: number, cols: number, maxHeight: number): Heights {
  for (;;) {
    const h: Heights = [];
    for (let r = 0; r < rows; r++) {
      h.push([]);
      for (let c = 0; c < cols; c++) {
        const bound = Math.min(r ? h[r - 1][c] : maxHeight, c ? h[r][c - 1] : maxHeight);
        h[r].push(Math.max(0, bound - pickOne([0, 1])));
      }
    }
    if (complete(h) && h[0][0] >= 2 && new Set(h.flat()).size > 1) return h;
  }
}

function free(rows: number, cols: number, maxHeight: number): Heights {
  for (;;) {
    const h = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => (Math.random() < 0.15 ? 0 : randomInt(1, maxHeight))),
    );
    if (complete(h) && Math.max(...h.flat()) >= 2) return h;
  }
}

// True when no other stack has the same top, front and side views. Every cell must be as tall as its
// column and row allow, and every cell above 1 must be the only one reaching its column's or its row's height.
function onlyFit(h: Heights): boolean {
  const front = frontView(h);
  const rowMax = h.map((row) => Math.max(...row));
  return h.every((row, r) =>
    row.every((v, c) => {
      if (v === 0) return true;
      if (v !== Math.min(front[c], rowMax[r])) return false;
      const aloneInColumn = v === front[c] && h.filter((line) => line[c] === v).length === 1;
      const aloneInRow = v === rowMax[r] && row.filter((w) => w === v).length === 1;
      return v === 1 || aloneInColumn || aloneInRow;
    }),
  );
}

const ORDINAL = ['첫째', '둘째', '셋째'];
const COLUMN_NOTE = '앞에서 보면 세로줄(뒤에서 앞으로 이어진 줄)마다 가장 높은 층만큼 보여요.';
const ROW_NOTE =
  '오른쪽 옆에서 보면 가로줄(왼쪽에서 오른쪽으로 이어진 줄)마다 가장 높은 층만큼 보여요.';

// Rows of the top view by name, back row first
const rowNames = (h: Heights) =>
  h.length === 2 ? ['뒤쪽 줄', '앞쪽 줄'] : ['뒤쪽 줄', '가운데 줄', '앞쪽 줄'];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const filled = (values: number[]) => values.filter((v) => v > 0);
const sumText = (values: number[]) =>
  values.length > 1 ? `${values.join(' + ')} = ${sum(values)}` : String(values[0]);
// The stacks of one line of the top view and the tallest of them
const tallestText = (values: number[]) =>
  values.length > 1
    ? `${values.join(', ')} 중 가장 큰 수는 ${Math.max(...values)}`
    : `수가 ${values[0]} 하나뿐`;
// One line per column from the left, its stacks read from the back
const columnLines = (h: Heights) =>
  h[0]
    .map(
      (_, c) =>
        `${c ? '' : '왼쪽에서 '}${ORDINAL[c]} 줄: ${tallestText(filled(h.map((row) => row[c])))}`,
    )
    .join('\n');
// One line per row, front row first as the view from the right shows them from its left
const rowLines = (h: Heights) =>
  rowNames(h)
    .map((name, r) => `${name}: ${tallestText(filled(h[r]))}`)
    .reverse()
    .join('\n');

// Adds the stacks up in one line when there are few, row by row when the chain would get long
function addUp(h: Heights, title = '모두 더하기'): StepExplanation[] {
  const all = filled(h.flat());
  if (all.length <= 5) {
    return [{ title, content: `자리마다 쌓인 수를 모두 더해요.\n${sumText(all)}` }];
  }
  const names = rowNames(h);
  return [
    {
      title: '줄마다 더하기',
      content: `수가 많으니까 줄마다 먼저 더해요.\n${h
        .map((row, r) => `${names[r]}: ${sumText(filled(row))}`)
        .join('\n')}`,
    },
    { title, content: `줄마다 더한 수를 모두 더해요.\n${sumText(h.map((row) => sum(row)))}` },
  ];
}
const numbered = (steps: StepExplanation[], answer: string): StepExplanation[] => [
  ...steps.map((s, i) => ({ ...s, title: `${i + 1}단계: ${s.title}` })),
  { title: '답', content: answer },
];

const NUMBERS_INTRO = '위에서 본 모양의 각 자리에 그 자리에 쌓인 쌓기나무의 수를 썼습니다.';
const SKETCH_INTRO = '쌓기나무로 쌓은 모양과 위에서 본 모양입니다.';

const TYPES = {
  easy: ['count_sketch', 'count_numbers', 'column', 'floor'],
  medium: [
    'count_sketch',
    'count_numbers',
    'layers',
    'view_cells',
    'tallest',
    'column',
    'upper',
    'fill_box',
  ],
  hard: ['three_views', 'three_views', 'fill_cube', 'view_cells', 'upper'],
} as const;

export function generateBlocksProblem(difficulty: Difficulty): Problem {
  const id = `bl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const [rows, cols] =
    difficulty === 'easy'
      ? pickOne([
          [2, 2],
          [2, 3],
          [3, 2],
        ])
      : difficulty === 'medium'
        ? pickOne([
            [2, 3],
            [3, 2],
            [3, 3],
          ])
        : [3, 3];
  const maxHeight = difficulty === 'easy' ? 2 : 3;
  const base = { id, topicId: 'blocks' as const, difficulty, answerType: 'number' as const };
  const visual = (heights: Heights, views: BlockVisual['views'], numbers = false): BlockVisual => ({
    kind: 'block-stack',
    heights,
    views,
    ...(numbers && { numbers }),
  });
  const stacks = (h: Heights) => filled(h.flat());

  if (type === 'count_sketch') {
    const h = stepped(rows, cols, maxHeight);
    const names = rowNames(h);
    return {
      ...base,
      subtopic: '쌓기나무의 개수',
      question: `${SKETCH_INTRO} 쌓기나무는 모두 몇 개인가요?`,
      visual: visual(h, ['iso', 'top']),
      hint: '위에서 본 모양의 각 자리에 쌓기나무가 몇 개씩 쌓여 있는지 세어 더해 보세요.',
      correctAnswer: blockTotal(h),
      explanations: numbered(
        [
          {
            title: '자리마다 세기',
            content: `쌓은 모양을 보고 위에서 본 모양의 칸마다 몇 개씩 쌓였는지 세어요. 왼쪽 칸부터 쓰면\n${names
              .map((name, r) => `${name}: ${filled(h[r]).join(', ')}`)
              .join('\n')}`,
          },
          ...addUp(h),
        ],
        `${blockTotal(h)}개`,
      ),
    };
  }

  if (type === 'fill_box' || type === 'fill_cube') {
    const cube = type === 'fill_cube';
    const h = stepped(rows, cols, maxHeight);
    const tall = Math.max(...h.flat());
    const edge = Math.max(rows, cols, tall);
    const boxSize = cube ? edge ** 3 : rows * cols * tall;
    const answer = boxSize - blockTotal(h);
    const size = `지금 모양은 가로 ${cols}칸, 세로 ${rows}칸, 높이 ${tall}층이에요.`;
    return {
      ...base,
      subtopic: '쌓기나무 더 쌓기',
      question: `${SKETCH_INTRO} 쌓기나무를 더 쌓아 가장 작은 ${
        cube ? '정육면체' : '직육면체'
      } 모양을 만들려면 쌓기나무는 몇 개 더 필요한가요?`,
      visual: visual(h, ['iso', 'top']),
      hint: cube
        ? '정육면체는 가로, 세로, 높이에 놓인 쌓기나무의 수가 모두 같아요. 지금 모양에서 가장 긴 쪽이 몇 칸인지 찾아보세요.'
        : '지금 모양이 꼭 들어가는 가장 작은 상자를 떠올려 보세요. 그 상자를 가득 채우려면 가로, 세로, 높이에 몇 개씩 놓아야 할까요?',
      correctAnswer: answer,
      explanations: numbered(
        [
          ...addUp(h, '지금 있는 쌓기나무 세기'),
          {
            title: cube ? '가장 작은 정육면체' : '가장 작은 직육면체',
            content: cube
              ? `${size} 가장 긴 쪽은 ${edge}칸이에요.\n그래서 한 모서리에 ${edge}개씩 놓은 정육면체가 가장 작아요.\n${edge} × ${edge} × ${edge} = ${boxSize}`
              : `${size}\n이 크기에 꼭 맞는 직육면체를 가득 채우면\n${cols} × ${rows} × ${tall} = ${boxSize}`,
          },
          {
            title: '더 필요한 수 구하기',
            content: `가득 채운 수에서 지금 있는 수를 빼요.\n${boxSize} - ${blockTotal(h)} = ${answer}`,
          },
        ],
        `${answer}개`,
      ),
    };
  }

  if (type === 'three_views') {
    let h = free(rows, cols, maxHeight);
    while (!onlyFit(h)) h = free(rows, cols, maxHeight);
    const names = rowNames(h);
    const side = sideView(h);
    return {
      ...base,
      subtopic: '위, 앞, 옆에서 본 모양',
      question:
        '쌓기나무로 쌓은 모양을 위, 앞, 오른쪽 옆에서 본 모양입니다. 똑같은 모양으로 쌓는 데 필요한 쌓기나무는 몇 개인가요?',
      visual: visual(h, ['top', 'front', 'side']),
      hint: '위에서 본 모양의 각 자리에 수를 써 보세요. 앞에서 본 모양은 세로줄의 가장 높은 층, 오른쪽 옆에서 본 모양은 가로줄의 가장 높은 층을 알려 줘요.',
      correctAnswer: blockTotal(h),
      explanations: numbered(
        [
          {
            title: '쌓기나무가 놓인 자리 찾기',
            content: `위에서 본 모양의 칸이 쌓기나무가 놓인 자리예요. 모두 ${stacks(h).length}곳이에요.`,
          },
          {
            title: '앞에서 본 모양 읽기',
            content: `앞에서 본 모양은 세로줄(뒤에서 앞으로 이어진 줄)마다 가장 높은 층을 알려 줘요.\n왼쪽 줄부터 ${frontView(
              h,
            )
              .map((v) => `${v}층`)
              .join(', ')}이에요.`,
          },
          {
            title: '오른쪽 옆에서 본 모양 읽기',
            content: `오른쪽 옆에서 본 모양은 가로줄(왼쪽에서 오른쪽으로 이어진 줄)마다 가장 높은 층을 알려 줘요.\n왼쪽이 앞쪽 줄이라서 ${[
              ...names,
            ]
              .reverse()
              .map((name, i) => `${name} ${side[i]}층`)
              .join(', ')}이에요.`,
          },
          {
            title: '한 자리에 쌓을 수 있는 수',
            content:
              '한 자리에는 그 자리의 세로줄 층수와 가로줄 층수 중 작은 수보다 높이 쌓을 수 없어요.\n모든 자리에 그 작은 수를 쓰면 앞과 오른쪽 옆에서 본 모양에 꼭 맞아요.\n하나라도 더 낮게 쌓으면 위, 앞, 오른쪽 옆에서 본 모양 중 하나가 달라져요.',
          },
          {
            title: '자리마다 수 쓰기',
            content: `왼쪽 칸부터 쓰면 (빈 자리는 0)\n${h
              .map((row, r) => `${names[r]}(${Math.max(...row)}층): ${row.join(', ')}`)
              .join('\n')}`,
          },
          ...addUp(h),
        ],
        `${blockTotal(h)}개`,
      ),
    };
  }

  const h = free(rows, cols, maxHeight);
  const total = blockTotal(h);

  if (type === 'count_numbers') {
    // The example in the hint is a number the child can find in the picture
    const tall = Math.max(...h.flat());
    return {
      ...base,
      subtopic: '위에서 본 모양에 수 쓰기',
      question: `${NUMBERS_INTRO} 쌓기나무는 모두 몇 개인가요?`,
      visual: visual(h, ['top'], true),
      hint: `칸에 쓰인 수는 그 자리에 쌓인 쌓기나무의 수예요. ${josa(tall, '이')} 쓰인 자리에는 쌓기나무가 ${tall}개 쌓여 있어요.`,
      correctAnswer: total,
      explanations: numbered(
        [
          {
            title: '칸에 쓰인 수의 뜻',
            content:
              '칸에 쓰인 수는 그 자리에 쌓인 쌓기나무의 수예요. 그래서 수를 모두 더하면 전체 개수가 돼요.',
          },
          ...addUp(h),
        ],
        `${total}개`,
      ),
    };
  }

  if (type === 'layers') {
    const floors = [1, 2, 3].filter((k) => layerCount(h, k) > 0);
    return {
      ...base,
      subtopic: '층별로 나타낸 모양',
      question: '쌓기나무로 쌓은 모양을 층별로 나타낸 것입니다. 쌓기나무는 모두 몇 개인가요?',
      visual: visual(h, ['layers']),
      hint: '색칠된 칸 하나가 쌓기나무 1개예요. 층마다 색칠된 칸이 몇 개인지 먼저 세어 보세요.',
      correctAnswer: total,
      explanations: numbered(
        [
          {
            title: '층마다 세기',
            content: `색칠된 칸 하나가 쌓기나무 1개예요. 층마다 색칠된 칸을 세면\n${floors
              .map((k) => `${k}층: ${layerCount(h, k)}개`)
              .join('\n')}`,
          },
          {
            title: '모두 더하기',
            content: `층마다 센 수를 모두 더해요.\n${sumText(floors.map((k) => layerCount(h, k)))}`,
          },
        ],
        `${total}개`,
      ),
    };
  }

  if (type === 'floor' || type === 'upper') {
    const upper = type === 'upper';
    const floor = upper ? 2 : randomInt(1, Math.max(...h.flat()));
    const ground = layerCount(h, 1);
    const answer = upper ? total - ground : layerCount(h, floor);
    const reach = `칸에 쓰인 수가 ${floor}보다 작으면 그 자리는 ${floor}층까지 닿지 않아요.`;
    return {
      ...base,
      subtopic: '층별로 나타낸 모양',
      question: `${NUMBERS_INTRO} ${
        upper ? '2층 이상에 쌓인 쌓기나무는 모두' : `${floor}층에 쌓인 쌓기나무는`
      } 몇 개인가요?`,
      visual: visual(h, ['top'], true),
      hint: upper
        ? '칸에 쓰인 수가 3이면 1층, 2층, 3층에 1개씩 있다는 뜻이에요. 1층에 있는 것은 빼고 세어야 해요.'
        : floor === 1
          ? '수가 쓰인 자리에는 모두 쌓기나무가 있어요. 그 자리마다 1층에는 몇 개씩 있을까요?'
          : `${reach} ${floor}층까지 닿는 자리를 찾아보세요.`,
      correctAnswer: answer,
      explanations: upper
        ? numbered(
            [
              ...addUp(h, '전체 쌓기나무 세기'),
              {
                title: '1층의 쌓기나무 세기',
                content: `1층에는 수가 쓰인 자리마다 1개씩 있어요.\n수가 쓰인 자리가 ${ground}곳이라서 1층은 ${ground}개예요.`,
              },
              {
                title: '2층 이상의 쌓기나무 구하기',
                content: `전체에서 1층의 수를 빼요.\n${total} - ${ground} = ${answer}`,
              },
            ],
            `${answer}개`,
          )
        : numbered(
            [
              {
                title: `${floor}층에 쌓기나무가 있는 자리`,
                content:
                  floor === 1
                    ? '수가 쓰인 자리에는 모두 쌓기나무가 있어요. 그 자리마다 1층에 1개씩 놓여 있어요.'
                    : `${reach}\n${floor} 이상인 수가 쓰인 자리에만 ${floor}층에 쌓기나무가 1개씩 있어요.`,
              },
              {
                title: '자리 세기',
                content: `${floor === 1 ? '수가' : `${floor} 이상인 수가`} 쓰인 자리는 ${answer}곳이에요.`,
              },
            ],
            `${answer}개`,
          ),
    };
  }

  if (type === 'view_cells') {
    const fromFront = Math.random() < 0.5;
    const view = fromFront ? frontView(h) : sideView(h);
    const answer = sum(view);
    const where = fromFront ? '앞' : '오른쪽 옆';
    return {
      ...base,
      subtopic: '앞과 옆에서 본 모양',
      question: `${NUMBERS_INTRO} ${where}에서 본 모양을 그리면 정사각형은 모두 몇 칸인가요?`,
      visual: visual(h, ['top'], true),
      hint: fromFront ? COLUMN_NOTE : ROW_NOTE,
      correctAnswer: answer,
      explanations: numbered(
        [
          {
            title: `${where}에서 보면`,
            content: fromFront ? COLUMN_NOTE : ROW_NOTE,
          },
          {
            title: `${fromFront ? '세로줄' : '가로줄'}마다 가장 큰 수 찾기`,
            content: fromFront ? columnLines(h) : rowLines(h),
          },
          {
            title: '모두 더하기',
            content: `${where}에서 본 모양은 왼쪽부터 ${view
              .map((v) => `${v}칸`)
              .join(', ')}이에요.\n${sumText(view)}`,
          },
        ],
        `${answer}칸`,
      ),
    };
  }

  // tallest asks for the highest column seen from the front, column for one named column
  const front = frontView(h);
  const col = randomInt(0, cols - 1);
  const answer = type === 'tallest' ? Math.max(...front) : front[col];
  const written = filled(h.map((row) => row[col]));
  return {
    ...base,
    subtopic: '앞과 옆에서 본 모양',
    question: `${NUMBERS_INTRO} 앞에서 보았을 때 ${
      type === 'tallest' ? '가장 높은 줄은' : `왼쪽에서 ${ORDINAL[col]} 줄은`
    } 몇 층으로 보이나요?`,
    visual: visual(h, ['top'], true),
    hint: COLUMN_NOTE,
    correctAnswer: answer,
    explanations: numbered(
      type === 'tallest'
        ? [
            { title: '앞에서 보면', content: COLUMN_NOTE },
            { title: '세로줄마다 가장 큰 수 찾기', content: columnLines(h) },
            {
              title: '가장 높은 줄 찾기',
              content: `세로줄마다 찾은 ${front.join(', ')} 중에서 가장 큰 수는 ${answer}${copula(answer)}.`,
            },
          ]
        : [
            { title: '앞에서 보면', content: COLUMN_NOTE },
            {
              title: `왼쪽에서 ${ORDINAL[col]} 줄 살펴보기`,
              content:
                written.length > 1
                  ? `왼쪽에서 ${ORDINAL[col]} 줄에 쓰인 수는 ${written.join(', ')}${copula(
                      written[written.length - 1],
                    )}.\n이 중 가장 큰 수는 ${answer}${copula(answer)}.`
                  : `왼쪽에서 ${ORDINAL[col]} 줄에 쓰인 수는 ${answer}뿐이에요.`,
            },
          ],
      `${answer}층`,
    ),
  };
}
