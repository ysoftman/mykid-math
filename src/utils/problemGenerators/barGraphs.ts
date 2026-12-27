import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, since, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Visual = Extract<ProblemVisual, { kind: 'axis-graph' }>;

interface Theme {
  // What was looked into, with its 을 or 를. One square of 1 fits a class, anything more a whole school.
  about: (step: number) => string;
  title: string;
  // What the length of a bar means. This and every `of` end in 수, so they take 는, 를 and 가.
  count: string;
  unit: string;
  // What one bar stands for
  item: string;
  // Written on the axis when it differs from item
  axis?: string;
  // Counts the items: "과일은 모두 몇 가지인가요"
  counter: string;
  labels: string[];
  of: (label: string) => string;
  steps?: number[];
  // Labels such as 1반, 2반 stay in order
  inOrder?: boolean;
}

const pupils = (step: number) => (step === 1 ? `${KID_CALL}네 반` : '어느 초등학교');

const survey = (
  topic: string,
  item: string,
  counter: string,
  labels: string[],
  of: (label: string) => string,
): Theme => ({
  about: (step) => `${pupils(step)} 학생들이 ${josa(topic, '을')}`,
  title: `${topic}별 학생 수`,
  count: '학생 수',
  unit: '명',
  item,
  counter,
  labels,
  of,
});

const THEMES: Theme[] = [
  survey(
    '좋아하는 과일',
    '과일',
    '가지',
    ['사과', '딸기', '포도', '귤', '수박'],
    (l) => `${josa(l, '을')} 좋아하는 학생 수`,
  ),
  survey(
    '좋아하는 운동',
    '운동',
    '가지',
    ['축구', '야구', '농구', '수영', '줄넘기'],
    (l) => `${josa(l, '을')} 좋아하는 학생 수`,
  ),
  survey(
    '배우고 싶은 악기',
    '악기',
    '가지',
    ['피아노', '기타', '드럼', '하모니카', '플루트'],
    (l) => `${josa(l, '을')} 배우고 싶은 학생 수`,
  ),
  survey(
    '가고 싶은 장소',
    '장소',
    '곳',
    ['박물관', '과학관', '동물원', '놀이공원', '수족관'],
    (l) => `${l}에 가고 싶은 학생 수`,
  ),
  {
    about: () => `${KID_CALL}네 학교 4학년의 반별 빈 병 수를`,
    title: '반별로 모은 빈 병 수',
    count: '빈 병 수',
    unit: '개',
    item: '반',
    counter: '개 반',
    labels: ['1반', '2반', '3반', '4반', '5반'],
    of: (l) => `${l}이 모은 빈 병 수`,
    inOrder: true,
  },
  {
    about: () => '어느 지역의 마을별 나무 수를',
    title: '마을별 나무 수',
    count: '나무 수',
    unit: '그루',
    item: '마을',
    counter: '곳',
    labels: ['햇살', '달빛', '별빛', '무지개', '은하'],
    of: (l) => `${l} 마을의 나무 수`,
  },
  {
    about: () => `${KID_CALL}네 반 학급 문고의 종류별 책 수를`,
    title: '학급 문고의 종류별 책 수',
    count: '책 수',
    unit: '권',
    item: '종류',
    counter: '가지',
    labels: ['동화책', '과학책', '만화책', '위인전', '역사책'],
    of: (l) => `${l} 수`,
  },
  {
    about: () => `${KID_CALL}네 모둠 학생들의 줄넘기 횟수를`,
    title: '학생별 줄넘기 횟수',
    count: '줄넘기 횟수',
    unit: '번',
    item: '학생',
    counter: '명',
    axis: '이름',
    labels: ['민준', '서연', '지훈', '하은', '예린'],
    of: (l) => `${l}이의 줄넘기 횟수`,
    steps: [2, 5, 10],
  },
  {
    about: () => '어느 동물원의 동물 수를',
    title: '동물원에 있는 동물 수',
    count: '동물 수',
    unit: '마리',
    item: '동물',
    counter: '가지',
    labels: ['사슴', '원숭이', '토끼', '펭귄', '여우'],
    of: (l) => `${l} 수`,
    steps: [1, 2, 5],
  },
];

// Lines on the value axis of every graph
const CELLS = 10;
const MARKS = ['①', '②', '③'];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

interface Bar {
  label: string;
  value: number;
}

// Four or five bars of different lengths, each a whole number of squares
function makeGraph(stepSizes: number[], ok: (bars: Bar[], step: number) => boolean = () => true) {
  const theme = pickOne(THEMES.filter((t) => stepSizes.some((s) => (t.steps ?? [s]).includes(s))));
  const step = pickOne(stepSizes.filter((s) => (theme.steps ?? [s]).includes(s)));
  const horizontal = Math.random() < 0.35;
  for (;;) {
    const size = pickOne([4, 4, 5]);
    const cells = shuffle(Array.from({ length: CELLS }, (_, i) => i + 1)).slice(0, size);
    const labels = theme.inOrder ? theme.labels : shuffle(theme.labels);
    const bars = cells.map((cell, i) => ({ label: labels[i], value: cell * step }));
    const total = sum(bars.map((bar) => bar.value));
    // A class has about 30 students, and totals stay easy to add up
    if (total > (step === 1 ? 30 : 200) || Math.max(...cells) < 5 || !ok(bars, step)) continue;

    const { about, title, unit, item, axis = item } = theme;
    return {
      ...theme,
      axis,
      step,
      bars,
      total,
      horizontal,
      // The axis with the numbers
      side: horizontal ? '가로' : '세로',
      intro: `${about(step)} 조사하여 나타낸 막대그래프입니다.`,
      amount: (n: number) => `${n}${unit}`,
      visual: (...hidden: Bar[]): Visual => ({
        kind: 'axis-graph',
        type: 'bar',
        title,
        unit,
        itemUnit: axis,
        to: CELLS * step,
        step,
        items: bars.map((bar) => (hidden.includes(bar) ? { ...bar, value: null } : bar)),
        horizontal,
      }),
    };
  }
}
type Graph = ReturnType<typeof makeGraph>;

// "10명이면", "5마리면"
const when = (text: string) => `${text}${copula(text) === '이에요' ? '이면' : '면'}`;
const listOf = (g: Graph, bars = g.bars) =>
  bars.map((bar) => `${bar.label} ${g.amount(bar.value)}`).join(', ');
const addUp = (bars: Bar[]) => bars.map((bar) => bar.value).join(' + ');
// How the size of one square follows from the numbers on the axis
const cellSize = (g: Graph) =>
  `5칸이 ${since(g.amount(g.step * 5))} 한 칸은 ${g.step * 5} ÷ 5 = ${g.amount(g.step)}${copula(g.unit)}.`;
const cellStep = (g: Graph): Step => [
  '눈금 한 칸의 크기 알아보기',
  `${g.side} 눈금 0부터 ${g.step * 5}까지가 5칸이에요.\n${cellSize(g)}`,
];
const readBar = (g: Graph, { label, value }: Bar) => {
  const cells = value / g.step;
  return g.step === 1
    ? `${label} 막대는 ${cells}칸이에요.\n한 칸이 ${since(g.amount(1))} ${cells}칸은 ${g.amount(value)}${copula(g.unit)}.`
    : `${label} 막대는 ${cells}칸이에요.\n한 칸이 ${since(g.amount(g.step))} ${cells} × ${g.step} = ${g.amount(value)}${copula(g.unit)}.`;
};
// One bar on each line, so no bar is read in the head only
const readAll = (g: Graph, bars = g.bars): Step => [
  '막대 읽기',
  g.step === 1
    ? `한 칸이 ${since(g.amount(1))} 칸 수와 ${josa(g.count, '이')} 같아요.\n${listOf(g, bars)}${copula(g.unit)}.`
    : `막대의 칸 수에 한 칸의 크기 ${josa(g.step, '을')} 곱해요.${bars
        .map(
          ({ label, value }) =>
            `\n${label} ${value / g.step}칸: ${value / g.step} × ${g.step} = ${g.amount(value)}`,
        )
        .join('')}`,
];
const choiceLines = (choices: string[]) => choices.map((c, i) => `\n${MARKS[i]} ${c}`).join('');

// Two different bars, the longer one first, that pass the test
function pickPair(g: Graph, ok: (longer: Bar, shorter: Bar) => boolean = () => true) {
  return pickOne(
    g.bars.flatMap((a) =>
      g.bars.filter((b) => a.value > b.value && ok(a, b)).map((b) => [a, b] as const),
    ),
  );
}
const hasMultiple = (bars: Bar[]) =>
  bars.some((a) => bars.some((b) => a.value > b.value && a.value % b.value === 0));

// Statements about one graph: `good` is true, `bad` is not, and `why` says what the graph really shows
function facts(g: Graph) {
  const [first, second] = [...g.bars].sort((a, b) => b.value - a.value);
  const [long, short] = pickPair(g);
  const gap = long.value - short.value;
  const [multiple, unit] = pickPair(g, (a, b) => a.value % b.value === 0);
  const times = multiple.value / unit.value;
  const more = (n: number) =>
    `${g.of(long.label)}는 ${g.of(short.label)}보다 ${g.amount(n)} 더 많습니다.`;
  const total = (n: number) => `${g.count}의 합계는 ${g.amount(n)}입니다.`;
  return {
    most: {
      good: `${josa(g.count, '이')} 가장 많은 ${josa(g.item, '은')} ${first.label}입니다.`,
      bad: `${josa(g.count, '이')} 가장 많은 ${josa(g.item, '은')} ${second.label}입니다.`,
      why: `가장 긴 막대는 ${first.label}${copula(first.label)}`,
    },
    gap: {
      good: more(gap),
      bad: more(gap === g.step ? gap + g.step : gap + pickOne([-g.step, g.step])),
      why: `${long.value} - ${short.value} = ${since(gap)} ${g.amount(gap)} 더 많아요`,
    },
    times: {
      good: `${g.of(multiple.label)}는 ${g.of(unit.label)}의 ${times}배입니다.`,
      bad: `${g.of(multiple.label)}는 ${g.of(unit.label)}의 ${times + 1}배입니다.`,
      why: `${multiple.value} ÷ ${unit.value} = ${since(times)} ${times}배예요`,
    },
    total: {
      good: total(g.total),
      bad: total(g.total + pickOne([-g.step, g.step])),
      why: `모두 더하면 ${addUp(g.bars)} = ${g.amount(g.total)}${copula(g.unit)}`,
    },
    cell: {
      good: `${g.side} 눈금 한 칸은 ${josa(g.amount(g.step), '을')} 나타냅니다.`,
      bad: `${g.side} 눈금 한 칸은 ${josa(g.amount(pickOne([1, 2, 5, 10].filter((s) => s !== g.step))), '을')} 나타냅니다.`,
      why: `눈금 5칸이 ${since(g.amount(g.step * 5))} 한 칸은 ${g.amount(g.step)}${copula(g.unit)}`,
    },
  };
}
type FactId = keyof ReturnType<typeof facts>;

const TYPES = {
  easy: ['axis', 'cell', 'read', 'rank', 'table', 'draw_cells'],
  medium: [
    'diff',
    'sum',
    'draw_bar',
    'missing',
    'times',
    'count_over',
    'facts',
    'pictograph',
    'needed',
  ],
  hard: ['missing_two', 'missing_cells', 'rescale', 'by_cells', 'best_step', 'facts'],
} as const;

export function generateBarGraphsProblem(difficulty: Difficulty): Problem {
  const id = `barGraphs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'barGraphs' as const, difficulty, answerType: 'number' as const };

  if (type === 'axis') {
    const g = makeGraph([1, 2, 5]);
    const lying = g.horizontal ? g.count : g.axis;
    const standing = g.horizontal ? g.axis : g.count;
    const { ask, answer } = pickOne([
      { ask: '가로가', answer: lying },
      { ask: '세로가', answer: standing },
      { ask: '막대의 길이가', answer: g.count },
    ]);
    const choices = shuffle([
      g.axis,
      g.count,
      pickOne(['조사한 날짜', '조사한 까닭', '조사한 방법']),
    ]);
    const number = choices.indexOf(answer) + 1;
    return {
      ...base,
      subtopic: '막대그래프의 가로와 세로',
      question: `${g.intro} 이 막대그래프에서 ${ask} 나타내는 것은 몇 번인가요?${choiceLines(choices)}`,
      visual: g.visual(),
      hint: '눈금의 수가 어느 쪽에 적혀 있는지, 막대의 이름이 어느 쪽에 적혀 있는지 살펴보세요. 막대의 길이는 눈금의 수로 읽어요.',
      correctAnswer: number,
      explanations: steps(
        [
          '가로와 세로 살펴보기',
          `눈금의 수가 적힌 쪽이 ${g.count}, 막대의 이름이 적힌 쪽이 ${g.axis}${copula(g.axis)}.\n그래서 가로는 ${josa(lying, '을')}, 세로는 ${josa(standing, '을')} 나타내요.\n막대의 길이는 ${josa(g.count, '을')} 나타내요.`,
        ],
        [
          '번호 찾기',
          `${ask} 나타내는 것은 ${answer}${copula(answer)}.\n그래서 답은 ${number}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'cell') {
    const g = makeGraph([1, 2, 5, 10]);
    return {
      ...base,
      subtopic: '막대그래프 눈금 한 칸의 크기',
      question: `${g.intro} ${g.side} 눈금 한 칸은 몇 ${josa(g.unit, '을')} 나타내나요?`,
      visual: g.visual(),
      hint: `${g.side} 눈금에 적힌 두 수 사이가 몇 칸으로 나누어져 있는지 세어 보세요.`,
      correctAnswer: g.step,
      explanations: steps(
        [
          '눈금의 칸 수 세기',
          `${g.side} 눈금에서 0과 ${g.step * 5} 사이는 5칸으로 나누어져 있어요.`,
        ],
        ['한 칸의 크기 구하기', cellSize(g)],
      ),
    };
  }

  if (type === 'read') {
    const g = makeGraph([1, 2, 5]);
    const bar = pickOne(g.bars);
    return {
      ...base,
      subtopic: '막대그래프에서 수 읽기',
      question: `${g.intro} ${g.of(bar.label)}는 몇 ${g.unit}인가요?`,
      visual: g.visual(),
      hint: `${g.side} 눈금 한 칸이 몇 ${josa(g.unit, '을')} 나타내는지 먼저 알아보고, 막대가 몇 칸인지 세어 보세요.`,
      correctAnswer: bar.value,
      explanations: steps(cellStep(g), ['막대 읽기', readBar(g, bar)]),
    };
  }

  if (type === 'rank') {
    const g = makeGraph([1, 2, 5]);
    const most = Math.random() < 0.5;
    const pick = most ? Math.max : Math.min;
    const at = g.bars.findIndex((bar) => bar.value === pick(...g.bars.map((b) => b.value)));
    const bar = g.bars[at];
    const [word, length] = most ? ['많은', '긴'] : ['적은', '짧은'];
    const from = g.horizontal ? '위' : '왼쪽';
    const hint =
      '막대의 길이가 길수록 수가 많아요. 수를 하나하나 읽지 않아도 길이만 비교하면 돼요.';
    if (Math.random() < 0.5) {
      return {
        ...base,
        subtopic: '가장 많은 것과 적은 것 찾기',
        question: `${g.intro} ${josa(g.count, '이')} 가장 ${word} ${g.item}의 막대는 ${from}에서 몇 번째에 있나요?`,
        visual: g.visual(),
        hint,
        correctAnswer: at + 1,
        explanations: steps(
          [
            '막대의 길이 비교하기',
            `막대가 ${most ? '길수록' : '짧을수록'} ${josa(g.count, '이')} ${most ? '많아요' : '적어요'}.\n가장 ${length} 막대는 ${bar.label} 막대예요.`,
          ],
          ['위치 찾기', `${bar.label} 막대는 ${from}에서 ${at + 1}번째에 있어요.`],
        ),
      };
    }
    return {
      ...base,
      subtopic: '가장 많은 것과 적은 것 찾기',
      question: `${g.intro} 가장 ${length} 막대가 나타내는 ${josa(g.count, '은')} 몇 ${g.unit}인가요?`,
      visual: g.visual(),
      hint: `먼저 가장 ${length} 막대를 찾고, 그 막대의 끝이 어느 눈금에 닿는지 살펴보세요.`,
      correctAnswer: bar.value,
      explanations: steps(
        ['막대의 길이 비교하기', `가장 ${length} 막대는 ${bar.label} 막대예요.`],
        cellStep(g),
        ['막대 읽기', readBar(g, bar)],
      ),
    };
  }

  if (type === 'table') {
    const g = makeGraph([1, 2, 5, 10]);
    const byGraph = Math.random() < 0.6;
    const aim = pickOne(
      byGraph
        ? [
            `${g.item}별 ${josa(g.count, '을')} 한눈에 비교하기에`,
            `${josa(g.count, '이')} 가장 많은 ${josa(g.item, '을')} 한눈에 찾기에`,
          ]
        : [
            `조사한 ${g.count}의 합계를 바로 알아보기에`,
            `${g.item}별 ${josa(g.count, '을')} 눈금을 읽지 않고 바로 알아보기에`,
          ],
    );
    const answer = byGraph ? '막대그래프' : '표';
    const order = shuffle(['표', '막대그래프']);
    const number = order.indexOf(answer) + 1;
    return {
      ...base,
      subtopic: '표와 막대그래프 비교하기',
      question: `${g.about(g.step)} 조사하여 표와 막대그래프로 각각 나타냈습니다. ${aim} 더 편리한 것은 ① ${order[0]}, ② ${order[1]} 중 몇 번인가요?`,
      hint: '표에는 수가 그대로 적혀 있고, 막대그래프에는 수가 막대의 길이로 나타나 있어요.',
      correctAnswer: number,
      explanations: steps(
        [
          '표와 막대그래프의 특징',
          '표에는 수가 숫자로 적혀 있어서 수와 합계를 바로 알 수 있어요.\n막대그래프는 막대의 길이만 보고도 어느 것이 많고 적은지 한눈에 비교할 수 있어요.',
        ],
        [
          '번호 찾기',
          `${aim} 더 편리한 것은 ${answer}${copula(answer)}.\n그래서 답은 ${number}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'draw_cells' || type === 'draw_bar') {
    const g = makeGraph(type === 'draw_cells' ? [1, 2, 5] : [2, 5, 10]);
    const bar = pickOne(g.bars);
    const cells = bar.value / g.step;
    const hint =
      '막대가 한 칸 길어질 때마다 눈금 한 칸의 크기만큼 수가 커져요. 나타낼 수가 되려면 몇 칸이 필요한지 생각해 보세요.';
    const divide: Step = [
      '막대의 칸 수 구하기',
      `${josa(g.amount(bar.value), '은')} ${g.amount(g.step)}씩 몇 칸인지 나눗셈으로 구해요.\n${bar.value} ÷ ${g.step} = ${since(cells)} ${bar.label} 막대는 ${cells}칸으로 그려요.`,
    ];
    if (type === 'draw_cells') {
      return {
        ...base,
        subtopic: '자료를 막대그래프로 나타내기',
        question: `${g.of(bar.label)}는 ${g.amount(bar.value)}입니다. 세로 눈금 한 칸이 ${josa(g.amount(g.step), '을')} 나타내는 막대그래프를 그릴 때, ${bar.label} 막대는 몇 칸으로 그려야 하나요?`,
        hint,
        correctAnswer: cells,
        explanations: steps(
          [
            '눈금 한 칸의 크기 확인하기',
            `세로 눈금 한 칸이 ${josa(g.amount(g.step), '을')} 나타내요.`,
          ],
          divide,
        ),
      };
    }
    return {
      ...base,
      subtopic: '막대그래프 완성하기',
      question: `${g.about(g.step)} 조사하여 막대그래프로 나타내고 있습니다. ${g.of(bar.label)}가 ${g.amount(bar.value)}이면 ${bar.label} 막대는 몇 칸으로 그려야 하나요?`,
      visual: g.visual(bar),
      hint: `그래프에서 ${g.side} 눈금 한 칸의 크기를 먼저 알아보세요. 그다음 나타낼 수가 되려면 막대가 몇 칸이어야 하는지 생각해 보세요.`,
      correctAnswer: cells,
      explanations: steps(cellStep(g), divide),
    };
  }

  if (type === 'diff') {
    const g = makeGraph([2, 5, 10]);
    const far = Math.random() < 0.4;
    const sorted = [...g.bars].sort((a, b) => b.value - a.value);
    const [long, short] = far ? [sorted[0], sorted[sorted.length - 1]] : pickPair(g);
    const gap = long.value - short.value;
    return {
      ...base,
      subtopic: '막대그래프에서 차 구하기',
      question: far
        ? `${g.intro} 가장 긴 막대와 가장 짧은 막대가 나타내는 ${g.count}의 차는 몇 ${g.unit}인가요?`
        : `${g.intro} ${g.of(long.label)}는 ${g.of(short.label)}보다 몇 ${g.unit} 더 많은가요?`,
      visual: g.visual(),
      hint: `${g.side} 눈금 한 칸의 크기를 먼저 알아보세요. 그다음 두 막대가 각각 몇 칸인지 세어 수를 읽어 보세요.`,
      correctAnswer: gap,
      explanations: steps(cellStep(g), readAll(g, [long, short]), [
        '차 구하기',
        `큰 수에서 작은 수를 빼요.\n${long.value} - ${short.value} = ${since(gap)} ${far ? `차는 ${g.amount(gap)}${copula(g.unit)}` : `${g.amount(gap)} 더 많아요`}.`,
      ]),
    };
  }

  if (type === 'sum') {
    const g = makeGraph([2, 5, 10]);
    const all = Math.random() < 0.6;
    const bars = all ? g.bars : shuffle(g.bars).slice(0, 2);
    const total = sum(bars.map((bar) => bar.value));
    return {
      ...base,
      subtopic: '막대그래프에서 합 구하기',
      question: all
        ? `${g.intro} 조사한 ${g.count}의 합계는 몇 ${g.unit}인가요?`
        : `${g.intro} ${g.of(bars[0].label)}와 ${g.of(bars[1].label)}를 더하면 몇 ${g.unit}인가요?`,
      visual: g.visual(),
      hint: `${g.side} 눈금 한 칸의 크기를 먼저 알아보세요. 그다음 막대가 나타내는 수를 하나씩 읽어 보세요.`,
      correctAnswer: total,
      explanations: steps(cellStep(g), readAll(g, bars), [
        '더하기',
        `읽은 ${all ? '수를 모두' : '두 수를'} 더해요.\n${addUp(bars)} = ${since(total)} ${all ? '합계는 ' : ''}${g.amount(total)}${copula(g.unit)}.`,
      ]),
    };
  }

  if (type === 'missing' || type === 'missing_cells') {
    const g = makeGraph(type === 'missing' ? [1, 2, 5] : [2, 5, 10]);
    const bar = pickOne(g.bars);
    const others = g.bars.filter((b) => b !== bar);
    const cells = bar.value / g.step;
    const known = sum(others.map((b) => b.value));
    const drawn: Step = [
      '그려진 막대의 수 더하기',
      `${addUp(others)} = ${g.amount(known)}${copula(g.unit)}.`,
    ];
    const rest: Step = [
      '합계에서 빼기',
      `합계 ${g.amount(g.total)}에서 그려진 막대의 수 ${josa(g.amount(known), '을')} 빼요.\n${g.total} - ${known} = ${since(bar.value)} ${g.of(bar.label)}는 ${g.amount(bar.value)}${copula(g.unit)}.`,
    ];
    const given = `${g.intro} ${g.count}의 합계가 ${g.amount(g.total)}일 때,`;
    return type === 'missing'
      ? {
          ...base,
          subtopic: '모르는 막대의 수 구하기',
          question: `${given} ${g.of(bar.label)}는 몇 ${g.unit}인가요?`,
          visual: g.visual(bar),
          hint: '합계는 모든 막대가 나타내는 수를 더한 값이에요. 그래프에 그려진 막대의 수부터 하나씩 읽어 보세요.',
          correctAnswer: bar.value,
          explanations: steps(cellStep(g), readAll(g, others), drawn, rest),
        }
      : {
          ...base,
          subtopic: '모르는 막대의 칸 수 구하기',
          question: `${given} ${bar.label} 막대는 몇 칸으로 그려야 하나요?`,
          visual: g.visual(bar),
          hint: '합계는 모든 막대가 나타내는 수를 더한 값이에요. 그려진 막대의 수를 읽어 모르는 막대의 수부터 구해 보세요.',
          correctAnswer: cells,
          explanations: steps(cellStep(g), readAll(g, others), drawn, rest, [
            '칸 수 구하기',
            `${josa(g.amount(bar.value), '은')} ${g.amount(g.step)}씩 몇 칸인지 구해요.\n${bar.value} ÷ ${g.step} = ${since(cells)} ${bar.label} 막대는 ${cells}칸으로 그려야 해요.`,
          ]),
        };
  }

  if (type === 'missing_two') {
    const byTimes = Math.random() < 0.6;
    const ok = (a: Bar, b: Bar) =>
      byTimes ? a.value % b.value === 0 && a.value / b.value <= 4 : a.value > b.value;
    const g = makeGraph([1, 2, 5, 10], (bars) =>
      bars.some((a) => bars.some((b) => a.value > b.value && ok(a, b))),
    );
    const [long, short] = pickPair(g, ok);
    const target = pickOne([long, short]);
    const others = g.bars.filter((b) => b !== long && b !== short);
    const both = long.value + short.value;
    const times = long.value / short.value;
    const gap = long.value - short.value;
    const known = sum(others.map((b) => b.value));
    const last: Step | false = target === long && [
      `${long.label} 막대 구하기`,
      byTimes
        ? `${long.label} 막대는 ${short.label} 막대의 ${times}배예요.\n${short.value} × ${times} = ${since(long.value)} ${g.of(long.label)}는 ${g.amount(long.value)}${copula(g.unit)}.`
        : `${long.label} 막대는 ${short.label} 막대보다 ${g.amount(gap)} 더 많아요.\n${short.value} + ${gap} = ${since(long.value)} ${g.of(long.label)}는 ${g.amount(long.value)}${copula(g.unit)}.`,
    ];
    return {
      ...base,
      subtopic: '모르는 막대 두 개 구하기',
      question: `${g.intro} ${g.count}의 합계는 ${g.amount(g.total)}이고, ${g.of(long.label)}는 ${g.of(short.label)}${byTimes ? `의 ${times}배입니다` : `보다 ${g.amount(gap)} 더 많습니다`}. ${g.of(target.label)}는 몇 ${g.unit}인가요?`,
      visual: g.visual(long, short),
      hint: byTimes
        ? '합계에서 그려진 막대의 수를 빼면 모르는 두 막대의 합이 돼요. 그 합이 작은 쪽의 몇 배인지 생각해 보세요.'
        : '합계에서 그려진 막대의 수를 빼면 모르는 두 막대의 합이 돼요. 더 많은 만큼 빼면 두 막대의 길이가 같아져요.',
      correctAnswer: target.value,
      explanations: steps(
        cellStep(g),
        readAll(g, others),
        [
          '모르는 두 막대의 합 구하기',
          `그려진 막대의 수를 더하면 ${addUp(others)} = ${g.amount(known)}${copula(g.unit)}.\n합계 ${g.amount(g.total)}에서 빼면 ${g.total} - ${known} = ${g.amount(both)}${copula(g.unit)}.\n그래서 ${long.label} 막대와 ${short.label} 막대의 합은 ${g.amount(both)}${copula(g.unit)}.`,
        ],
        byTimes
          ? [
              `${short.label} 막대 구하기`,
              `${long.label} 막대는 ${short.label} 막대의 ${times}배예요.\n두 막대를 더하면 ${short.label} 막대의 1 + ${times} = ${times + 1}배가 돼요.\n${both} ÷ ${times + 1} = ${since(short.value)} ${g.of(short.label)}는 ${g.amount(short.value)}${copula(g.unit)}.`,
            ]
          : [
              `${short.label} 막대 구하기`,
              `${long.label} 막대에서 더 많은 ${josa(g.amount(gap), '을')} 덜어 내면 두 막대가 같아져요.\n${both} - ${gap} = ${since(short.value * 2)} ${short.label} 막대의 2배가 ${g.amount(short.value * 2)}${copula(g.unit)}.\n${short.value * 2} ÷ 2 = ${since(short.value)} ${g.of(short.label)}는 ${g.amount(short.value)}${copula(g.unit)}.`,
            ],
        last,
      ),
    };
  }

  if (type === 'times') {
    const g = makeGraph([2, 5, 10], hasMultiple);
    const [long, short] = pickPair(g, (a, b) => a.value % b.value === 0);
    const times = long.value / short.value;
    return {
      ...base,
      subtopic: '막대의 길이로 몇 배인지 알아보기',
      question: `${g.intro} ${g.of(long.label)}는 ${g.of(short.label)}의 몇 배인가요?`,
      visual: g.visual(),
      hint: '수를 읽지 않아도 돼요. 두 막대의 칸 수를 세어 긴 막대가 짧은 막대의 몇 배인지 알아보세요.',
      correctAnswer: times,
      explanations: steps(
        [
          '막대의 칸 수 세기',
          `${long.label} 막대는 ${long.value / g.step}칸, ${short.label} 막대는 ${short.value / g.step}칸이에요.`,
        ],
        [
          '몇 배인지 구하기',
          `${long.value / g.step}칸이 ${short.value / g.step}칸의 몇 배인지 나눗셈으로 구해요.\n${long.value / g.step} ÷ ${short.value / g.step} = ${since(times)} ${times}배예요.`,
        ],
      ),
    };
  }

  if (type === 'count_over') {
    const g = makeGraph([2, 5, 10]);
    const more = Math.random() < 0.5;
    const sorted = [...g.bars].sort((a, b) => (more ? b.value - a.value : a.value - b.value));
    // The limit is the length of a bar, which itself is not counted
    const limit = sorted[randomInt(1, sorted.length - 1)].value;
    const counted = g.bars.filter((bar) => (more ? bar.value > limit : bar.value < limit));
    const word = more ? '많은' : '적은';
    const names = counted.map((bar) => bar.label).join(', ');
    const same = g.bars.find((bar) => bar.value === limit) as Bar;
    return {
      ...base,
      subtopic: '기준보다 많거나 적은 항목의 수',
      question: `${g.intro} ${josa(g.count, '이')} ${g.amount(limit)}보다 ${word} ${josa(g.item, '은')} 모두 몇 ${g.counter}인가요?`,
      visual: g.visual(),
      hint: `${g.side} 눈금에서 기준이 되는 수를 찾아 막대의 끝과 비교해 보세요. 기준과 똑같은 막대는 세지 않아요.`,
      correctAnswer: counted.length,
      explanations: steps(cellStep(g), readAll(g), [
        `${g.amount(limit)}보다 ${word} ${g.item} 세기`,
        `${same.label} 막대는 ${josa(g.amount(limit), '과')} 같아서 세지 않아요.\n${g.amount(limit)}보다 ${word} ${josa(g.item, '은')} ${names}${copula(names)}.\n세어 보면 모두 ${counted.length}${g.counter}${copula(g.counter)}.`,
      ]),
    };
  }

  if (type === 'pictograph') {
    const step = pickOne([2, 5]);
    const theme = pickOne(THEMES.filter((t) => t.unit !== '번'));
    const label = pickOne(theme.labels);
    const tens = randomInt(1, step === 2 ? 2 : 4);
    const ones = step === 2 ? randomInt(1, 4) * 2 : 5;
    const value = tens * 10 + ones;
    const n = (v: number) => `${v}${theme.unit}`;
    return {
      ...base,
      subtopic: '그림그래프를 막대그래프로 나타내기',
      question: `${josa(theme.title, '을')} 나타낸 그림그래프에서 큰 그림은 ${n(10)}, 작은 그림은 ${josa(n(1), '을')} 나타냅니다. ${josa(label, '은')} 큰 그림 ${tens}개, 작은 그림 ${ones}개입니다. 세로 눈금 한 칸이 ${josa(n(step), '을')} 나타내는 막대그래프로 바꾸면 ${label} 막대는 몇 칸인가요?`,
      hint: '먼저 큰 그림과 작은 그림이 나타내는 수를 각각 구해서 그림그래프가 나타내는 수를 알아보세요.',
      correctAnswer: value / step,
      explanations: steps(
        [
          '그림그래프 읽기',
          `큰 그림 ${tens}개는 ${n(tens * 10)}, 작은 그림 ${ones}개는 ${n(ones)}${copula(theme.unit)}.\n더하면 ${tens * 10} + ${ones} = ${n(value)}${copula(theme.unit)}.`,
        ],
        [
          '막대의 칸 수 구하기',
          `${josa(n(value), '은')} ${n(step)}씩 몇 칸인지 나눗셈으로 구해요.\n${value} ÷ ${step} = ${since(value / step)} ${label} 막대는 ${value / step}칸이에요.`,
        ],
      ),
    };
  }

  if (type === 'needed') {
    const g = makeGraph([2, 5, 10]);
    const longest = Math.max(...g.bars.map((bar) => bar.value));
    const cells = longest / g.step;
    return {
      ...base,
      subtopic: '막대그래프에 필요한 눈금의 칸 수',
      question: `${g.about(g.step)} 조사한 결과는 ${listOf(g)}입니다. 세로 눈금 한 칸이 ${josa(g.amount(g.step), '을')} 나타내는 막대그래프를 그리려면 세로 눈금은 적어도 몇 칸 있어야 하나요?`,
      hint: '가장 큰 수까지 나타낼 수 있어야 해요. 가장 큰 수가 몇 칸이 되는지 구해 보세요.',
      correctAnswer: cells,
      explanations: steps(
        [
          '가장 큰 수 찾기',
          `가장 긴 막대까지 그릴 수 있어야 해요.\n가장 큰 수는 ${g.amount(longest)}${copula(g.unit)}.`,
        ],
        [
          '칸 수 구하기',
          `${josa(g.amount(longest), '은')} ${g.amount(g.step)}씩 몇 칸인지 구해요.\n${longest} ÷ ${g.step} = ${since(cells)} 눈금은 적어도 ${cells}칸 있어야 해요.`,
        ],
      ),
    };
  }

  if (type === 'rescale') {
    // Both sizes of one square show every bar as whole squares, 20 at most
    const [before, after] = pickOne([
      [1, 2],
      [2, 1],
      [5, 10],
      [10, 5],
      [5, 2],
    ]);
    const g = makeGraph([before], (bars) =>
      bars.every((bar) => bar.value % after === 0 && bar.value / after <= 20),
    );
    const bar = pickOne(g.bars);
    const cells = bar.value / after;
    return {
      ...base,
      subtopic: '눈금 한 칸의 크기를 바꾸어 나타내기',
      question: `${g.intro} ${g.side} 눈금 한 칸이 ${josa(g.amount(after), '을')} 나타내도록 바꾸어 다시 그리면 ${bar.label} 막대는 몇 칸이 되나요?`,
      visual: g.visual(),
      hint: '눈금 한 칸의 크기를 바꾸어도 막대가 나타내는 수는 그대로예요. 먼저 그래프에서 그 수를 읽어 보세요.',
      correctAnswer: cells,
      explanations: steps(
        cellStep(g),
        ['막대 읽기', readBar(g, bar)],
        [
          '새 눈금으로 나타내기',
          `${bar.label} 막대가 나타내는 수 ${josa(g.amount(bar.value), '은')} 그대로예요.\n한 칸이 ${josa(g.amount(after), '이')} 되면 ${bar.value} ÷ ${after} = ${since(cells)} ${cells}칸이 돼요.`,
        ],
      ),
    };
  }

  if (type === 'by_cells') {
    const g = makeGraph([2, 5, 10]);
    const [known, target] = shuffle(g.bars);
    const cells = known.value / g.step;
    const gap = Math.abs(target.value - known.value) / g.step;
    const longer = target.value > known.value;
    return {
      ...base,
      subtopic: '막대의 칸 수로 수 구하기',
      question: `${g.about(g.step)} 조사하여 막대그래프로 나타냈습니다. ${known.label} 막대는 ${cells}칸이고 ${josa(g.amount(known.value), '을')} 나타냅니다. ${target.label} 막대가 ${known.label} 막대보다 ${gap}칸 더 ${longer ? '길 때' : '짧을 때'}, ${g.of(target.label)}는 몇 ${g.unit}인가요?`,
      hint: '칸 수와 수를 모두 아는 막대로 눈금 한 칸의 크기를 먼저 구해 보세요.',
      correctAnswer: target.value,
      explanations: steps(
        [
          '눈금 한 칸의 크기 구하기',
          cells === 1
            ? `${known.label} 막대 1칸이 ${since(g.amount(known.value))} 한 칸은 ${g.amount(g.step)}${copula(g.unit)}.`
            : `${known.label} 막대 ${cells}칸이 ${g.amount(known.value)}${copula(g.unit)}.\n한 칸은 ${known.value} ÷ ${cells} = ${g.amount(g.step)}${copula(g.unit)}.`,
        ],
        [
          `${target.label} 막대의 칸 수 구하기`,
          `${target.label} 막대는 ${known.label} 막대보다 ${gap}칸 더 ${longer ? '길어요' : '짧아요'}.\n${cells} ${longer ? '+' : '-'} ${gap} = ${since(target.value / g.step)} ${target.value / g.step}칸이에요.`,
        ],
        [
          '수 구하기',
          `한 칸이 ${since(g.amount(g.step))} ${target.value / g.step}칸은 ${target.value / g.step} × ${g.step} = ${g.amount(target.value)}${copula(g.unit)}.`,
        ],
      ),
    };
  }

  if (type === 'best_step') {
    const rows = pickOne([8, 10]);
    const sizes = [1, 2, 5, 10];
    const smaller = (step: number) => sizes.filter((s) => s < step);
    const g = makeGraph([2, 5, 10], (bars, step) => {
      const longest = Math.max(...bars.map((bar) => bar.value));
      return longest <= rows * step && smaller(step).every((s) => longest > rows * s);
    });
    const longest = Math.max(...g.bars.map((bar) => bar.value));
    const tried = [...smaller(g.step), g.step];
    // The biggest size that is still too small
    const below = Math.max(...smaller(g.step));
    return {
      ...base,
      subtopic: '알맞은 눈금 한 칸의 크기 정하기',
      question: `${g.about(g.step)} 조사한 결과는 ${listOf(g)}입니다. 세로 눈금이 ${rows}칸인 막대그래프로 나타내려고 합니다. 눈금 한 칸의 크기를 ${sizes.map(g.amount).join(', ')} 중에서 고를 때, 자료를 모두 나타낼 수 있는 가장 작은 크기는 몇 ${g.unit}인가요?`,
      hint: '눈금 한 칸의 크기에 칸 수를 곱하면 나타낼 수 있는 가장 큰 수가 돼요. 그 수를 자료의 가장 큰 수와 비교해 보세요.',
      correctAnswer: g.step,
      explanations: steps(
        [
          '가장 큰 수 찾기',
          `가장 큰 수까지 나타낼 수 있어야 해요.\n가장 큰 수는 ${g.amount(longest)}${copula(g.unit)}.`,
        ],
        [
          '나타낼 수 있는 가장 큰 수 구하기',
          `눈금이 ${since(`${rows}칸`)} 한 칸의 크기에 ${josa(rows, '을')} 곱해요.${tried
            .map((s) => `\n한 칸이 ${g.amount(s)}일 때: ${rows} × ${s} = ${g.amount(rows * s)}까지`)
            .join('')}`,
        ],
        [
          '크기 정하기',
          `한 칸이 ${when(g.amount(below))} ${g.amount(rows * below)}까지라서 ${josa(g.amount(longest), '을')} 나타낼 수 없어요.\n한 칸이 ${when(g.amount(g.step))} ${g.amount(rows * g.step)}까지라서 나타낼 수 있어요.\n그래서 가장 작은 크기는 ${g.amount(g.step)}${copula(g.unit)}.`,
        ],
      ),
    };
  }

  // facts: medium has one true statement out of three, hard one false statement out of three
  const hard = difficulty === 'hard';
  // Leaves room for a total that is one square too big and still not over 200
  const g = makeGraph(
    [2, 5, 10],
    (bars) => hasMultiple(bars) && sum(bars.map((bar) => bar.value)) <= 190,
  );
  const list = facts(g);
  const kinds: FactId[] = hard
    ? ['most', 'gap', 'times', 'total']
    : ['most', 'gap', 'times', 'cell'];
  const [odd, ...others] = shuffle(kinds).slice(0, 3);
  const choices = shuffle([
    { text: hard ? list[odd].bad : list[odd].good, why: list[odd].why, odd: true },
    ...others.map((kind) => ({
      text: hard ? list[kind].good : list[kind].bad,
      why: list[kind].why,
      odd: false,
    })),
  ]);
  const number = choices.findIndex((choice) => choice.odd) + 1;
  const word = hard ? '알맞지 않은' : '알맞은';
  return {
    ...base,
    subtopic: '막대그래프를 보고 알 수 있는 사실',
    question: `${g.intro} 막대그래프를 보고 알 수 있는 사실로 ${word} 것은 몇 번인가요?${choiceLines(choices.map((choice) => choice.text))}`,
    visual: g.visual(),
    hint: `${g.side} 눈금 한 칸의 크기를 먼저 알아보고, 번호마다 막대를 읽어 맞는지 확인해 보세요.`,
    correctAnswer: number,
    explanations: steps(
      cellStep(g),
      readAll(g),
      [
        '하나씩 확인하기',
        choices
          .map(
            (choice, i) =>
              `${MARKS[i]} ${choice.odd === hard ? '틀려요' : '맞아요'}. ${choice.why}.`,
          )
          .join('\n'),
      ],
      ['번호 찾기', `${word} 것은 ${number}번이에요.`],
    ),
  };
}
