import type { Difficulty, Problem, ProblemVisual, StepExplanation } from '../../types/math';
import { pickOne, randomInt } from '../mathHelpers';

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

// Stacks never get taller toward the front or the right, so the sketch hides no cube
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
const sumText = (values: number[]) =>
  `${values.join(' + ')} = ${values.reduce((a, b) => a + b, 0)}`;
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
  const stacks = (h: Heights) => h.flat().filter((v) => v > 0);

  if (type === 'count_sketch') {
    const h = stepped(rows, cols, maxHeight);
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
            content: `위에서 본 모양의 각 자리에 쌓인 쌓기나무 수를 뒤쪽 줄부터 차례로 세어요: ${stacks(h).join(', ')}`,
          },
          { title: '모두 더하기', content: sumText(stacks(h)) },
        ],
        `${blockTotal(h)}개`,
      ),
    };
  }

  if (type === 'fill_box' || type === 'fill_cube') {
    const cube = type === 'fill_cube';
    const h = stepped(rows, cols, maxHeight);
    const edge = (g: Heights) => Math.max(rows, cols, ...g.flat());
    const boxSize = (g: Heights) => (cube ? edge(g) ** 3 : rows * cols * Math.max(...g.flat()));
    const tall = Math.max(...h.flat());
    const answer = boxSize(h) - blockTotal(h);
    return {
      ...base,
      subtopic: '쌓기나무 더 쌓기',
      question: `${SKETCH_INTRO} 쌓기나무를 더 쌓아 가장 작은 ${
        cube ? '정육면체' : '직육면체'
      } 모양을 만들려면 쌓기나무는 몇 개 더 필요한가요?`,
      visual: visual(h, ['iso', 'top']),
      hint: cube
        ? '가로, 세로, 높이 중 가장 긴 쪽에 맞추어 정육면체를 만들어요. 정육면체의 쌓기나무 수에서 지금 있는 수를 빼 보세요.'
        : '지금 모양의 가로, 세로, 높이에 꼭 맞는 직육면체를 떠올리고, 그 쌓기나무 수에서 지금 있는 수를 빼 보세요.',
      correctAnswer: answer,
      explanations: numbered(
        [
          { title: '지금 있는 쌓기나무 세기', content: sumText(stacks(h)) },
          {
            title: cube ? '정육면체의 쌓기나무 수' : '직육면체의 쌓기나무 수',
            content: cube
              ? `가로 ${cols}칸, 세로 ${rows}칸, 높이 ${tall}층 중 가장 긴 쪽에 맞추면 ${edge(h)} × ${edge(h)} × ${edge(h)} = ${boxSize(h)}`
              : `가로 ${cols}칸, 세로 ${rows}칸, 높이 ${tall}층이므로 ${cols} × ${rows} × ${tall} = ${boxSize(h)}`,
          },
          { title: '더 필요한 수 구하기', content: `${boxSize(h)} - ${blockTotal(h)} = ${answer}` },
        ],
        `${answer}개`,
      ),
    };
  }

  if (type === 'three_views') {
    let h = free(rows, cols, maxHeight);
    while (!onlyFit(h)) h = free(rows, cols, maxHeight);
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
            content: `위에서 본 모양을 보면 쌓기나무가 놓인 자리는 ${stacks(h).length}곳이에요.`,
          },
          {
            title: '자리마다 수 쓰기',
            content: `앞과 오른쪽 옆에서 본 모양에 맞게 각 자리에 쌓인 수를 뒤쪽 줄부터 차례로 쓰면 ${stacks(h).join(', ')}`,
          },
          { title: '모두 더하기', content: sumText(stacks(h)) },
        ],
        `${blockTotal(h)}개`,
      ),
    };
  }

  const h = free(rows, cols, maxHeight);
  const total = blockTotal(h);

  if (type === 'count_numbers') {
    return {
      ...base,
      subtopic: '위에서 본 모양에 수 쓰기',
      question: `${NUMBERS_INTRO} 쌓기나무는 모두 몇 개인가요?`,
      visual: visual(h, ['top'], true),
      hint: '칸에 쓰인 수는 그 자리에 쌓인 쌓기나무의 수예요. 수를 모두 더해 보세요.',
      correctAnswer: total,
      explanations: numbered(
        [
          {
            title: '칸에 쓰인 수 읽기',
            content: `뒤쪽 줄부터 차례로 읽으면 ${stacks(h).join(', ')}`,
          },
          { title: '모두 더하기', content: sumText(stacks(h)) },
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
      hint: '층마다 색칠된 칸의 수가 그 층에 놓인 쌓기나무의 수예요. 층별 수를 모두 더해 보세요.',
      correctAnswer: total,
      explanations: numbered(
        [
          {
            title: '층별로 세기',
            content: floors.map((k) => `${k}층 ${layerCount(h, k)}개`).join(', '),
          },
          { title: '모두 더하기', content: sumText(floors.map((k) => layerCount(h, k))) },
        ],
        `${total}개`,
      ),
    };
  }

  if (type === 'floor' || type === 'upper') {
    const upper = type === 'upper';
    const floor = upper ? 2 : randomInt(1, Math.max(...h.flat()));
    const answer = upper ? total - layerCount(h, 1) : layerCount(h, floor);
    return {
      ...base,
      subtopic: '층별로 나타낸 모양',
      question: `${NUMBERS_INTRO} ${
        upper ? '2층 이상에 쌓인 쌓기나무는 모두' : `${floor}층에 쌓인 쌓기나무는`
      } 몇 개인가요?`,
      visual: visual(h, ['top'], true),
      hint: upper
        ? '1층에는 수가 쓰인 자리마다 1개씩 있어요. 전체에서 1층의 쌓기나무를 빼 보세요.'
        : `${floor}층에는 ${floor} 이상인 수가 쓰인 자리에만 쌓기나무가 있어요.`,
      correctAnswer: answer,
      explanations: upper
        ? numbered(
            [
              { title: '전체 쌓기나무 세기', content: sumText(stacks(h)) },
              {
                title: '1층의 쌓기나무 세기',
                content: `수가 쓰인 자리마다 1개씩 있으므로 1층에는 ${layerCount(h, 1)}개가 있어요.`,
              },
              {
                title: '2층 이상의 쌓기나무 구하기',
                content: `${total} - ${layerCount(h, 1)} = ${answer}`,
              },
            ],
            `${answer}개`,
          )
        : numbered(
            [
              {
                title: `${floor}층에 쌓기나무가 있는 자리`,
                content: `${floor}층까지 쌓으려면 그 자리에 쌓기나무가 ${floor}개 이상 있어야 해요.`,
              },
              {
                title: '자리 세기',
                content: `${floor} 이상인 수가 쓰인 자리는 ${answer}곳이에요.`,
              },
            ],
            `${answer}개`,
          ),
    };
  }

  if (type === 'view_cells') {
    const fromFront = Math.random() < 0.5;
    const view = fromFront ? frontView(h) : sideView(h);
    const answer = view.reduce((a, b) => a + b, 0);
    return {
      ...base,
      subtopic: '앞과 옆에서 본 모양',
      question: `${NUMBERS_INTRO} ${
        fromFront ? '앞' : '오른쪽 옆'
      }에서 본 모양을 그리면 정사각형은 모두 몇 칸인가요?`,
      visual: visual(h, ['top'], true),
      hint: fromFront
        ? '앞에서 보면 세로줄마다 가장 큰 수만큼 보여요.'
        : '오른쪽 옆에서 보면 가로줄마다 가장 큰 수만큼 보여요.',
      correctAnswer: answer,
      explanations: numbered(
        [
          {
            title: '줄마다 가장 큰 수 찾기',
            content: fromFront
              ? `앞에서 보면 세로줄마다 가장 높이 쌓인 자리만큼 보여요. 세로줄의 가장 큰 수는 왼쪽부터 ${view.join(', ')}`
              : `오른쪽 옆에서 보면 가로줄마다 가장 높이 쌓인 자리만큼 보여요. 가로줄의 가장 큰 수는 앞쪽 줄부터 ${view.join(', ')}`,
          },
          { title: '모두 더하기', content: sumText(view) },
        ],
        `${answer}칸`,
      ),
    };
  }

  // tallest asks for the highest column seen from the front, column for one named column
  const front = frontView(h);
  const col = randomInt(0, cols - 1);
  const answer = type === 'tallest' ? Math.max(...front) : front[col];
  return {
    ...base,
    subtopic: '앞과 옆에서 본 모양',
    question: `${NUMBERS_INTRO} 앞에서 보았을 때 ${
      type === 'tallest' ? '가장 높은 줄은' : `왼쪽에서 ${ORDINAL[col]} 줄은`
    } 몇 층으로 보이나요?`,
    visual: visual(h, ['top'], true),
    hint: '앞에서 보면 세로줄마다 가장 큰 수만큼의 층이 보여요.',
    correctAnswer: answer,
    explanations: numbered(
      [
        {
          title: '줄마다 가장 큰 수 찾기',
          content: `앞에서 보면 세로줄마다 가장 높이 쌓인 자리만큼 보여요. 세로줄의 가장 큰 수는 왼쪽부터 ${front.join(', ')}`,
        },
        {
          title: type === 'tallest' ? '가장 높은 줄 찾기' : `왼쪽에서 ${ORDINAL[col]} 줄 찾기`,
          content:
            type === 'tallest'
              ? `이 가운데 가장 큰 수는 ${answer}`
              : `왼쪽에서 ${ORDINAL[col]} 줄의 가장 큰 수는 ${answer}`,
        },
      ],
      `${answer}층`,
    ),
  };
}
