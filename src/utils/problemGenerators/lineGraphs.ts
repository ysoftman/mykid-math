import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

const MARKS = '①②③④';
const choiceLines = (choices: string[]) => choices.map((c, i) => `\n${MARKS[i]} ${c}`).join('');
// Steps of 0.1 leave tails such as 130.29999999999998
const tidy = (n: number) => Math.round(n * 10) / 10;
// g and kg are read 그램 and 킬로그램, which end in a consonant
const mark = (text: string, particle: Parameters<typeof josa>[1]) =>
  text.endsWith('g') ? `${text}${particle}` : josa(text, particle);
const ending = (text: string) => (text.endsWith('g') ? '이에요' : copula(text));
const is = (text: string) => `${text}${ending(text)}`;
// "50g이니까", "0.5cm니까", "30이니까"
const since = (text: number | string) =>
  `${text}${ending(String(text)) === '이에요' ? '이니까' : '니까'}`;

// How a change is told ("올랐나요", "오른 때") and how two values compare ("더 높습니다", "더 높은 때")
interface Way {
  did: string;
  that: string;
  end: string;
  adj: string;
}
const way = (did: string, that: string, end: string, adj: string): Way => ({
  did,
  that,
  end,
  adj,
});
const WAYS = {
  temperature: [way('올랐', '오른', '높습니다', '높은'), way('내렸', '내린', '낮습니다', '낮은')],
  height: [way('자랐', '자란', '큽니다', '큰'), way('줄었', '줄어든', '작습니다', '작은')],
  amount: [way('늘었', '늘어난', '많습니다', '많은'), way('줄었', '줄어든', '적습니다', '적은')],
  weight: [
    way('늘었', '늘어난', '무겁습니다', '무거운'),
    way('줄었', '줄어든', '가볍습니다', '가벼운'),
  ],
  length: [way('길어졌', '길어진', '깁니다', '긴'), way('짧아졌', '짧아진', '짧습니다', '짧은')],
};

interface Theme {
  // Written over the graph, and in the question
  name: string;
  intro: string;
  // 세로 and 가로
  what: string;
  when: string;
  unit: string;
  ways: Way[];
  labels: string[];
  // Follows a label in a sentence: "3학년 때의 키"
  at?: string;
  // Asks for the number in a label; left out when the labels have none
  ask?: string;
  // The moments halfway between two labels
  between?: string[];
  // The value axis: from, to, step. Everything below is counted in its squares.
  axis: [from: number, to: number, step: number];
  start: [number, number];
  // Direction of each change (0 is either way) and how many squares it can be
  signs: number[];
  size: [number, number];
}

const HOURS = ['오전 9시', '오전 10시', '오전 11시', '낮 12시', '오후 1시'];
const TWO_HOURS = ['오전 8시', '오전 10시', '낮 12시', '오후 2시', '오후 4시'];
const TWO_HOURS_BETWEEN = ['오전 9시', '오전 11시', '오후 1시', '오후 3시'];
const UP = [1, 1, 1, 1];
const DOWN = [-1, -1, -1, -1];
const EITHER = [0, 0, 0, 0];

const THEMES: Theme[] = [
  {
    name: '교실의 온도',
    intro: '어느 날 교실의 온도',
    what: '온도',
    when: '시각',
    unit: '°C',
    ways: WAYS.temperature,
    labels: HOURS,
    ask: '몇 시인가요',
    between: ['오전 9시 30분', '오전 10시 30분', '오전 11시 30분', '낮 12시 30분'],
    axis: [0, 25, 1],
    start: [8, 13],
    signs: UP,
    size: [0, 5],
  },
  {
    name: '운동장의 기온',
    intro: '어느 날 운동장의 기온',
    what: '기온',
    when: '시각',
    unit: '°C',
    ways: WAYS.temperature,
    labels: TWO_HOURS,
    ask: '몇 시인가요',
    between: TWO_HOURS_BETWEEN,
    axis: [0, 25, 1],
    start: [7, 14],
    signs: [1, 1, 1, -1],
    size: [0, 6],
  },
  {
    name: '강낭콩의 키',
    intro: `${KID_CALL}가 심은 강낭콩의 키`,
    what: '키',
    when: '날짜',
    unit: 'cm',
    ways: WAYS.height,
    labels: ['1일', '3일', '5일', '7일', '9일'],
    ask: '며칠인가요',
    between: ['2일', '4일', '6일', '8일'],
    axis: [0, 25, 1],
    start: [2, 6],
    signs: UP,
    size: [0, 7],
  },
  {
    name: '해바라기의 키',
    intro: '화단에 심은 해바라기의 키',
    what: '키',
    when: '조사한 주',
    unit: 'cm',
    ways: WAYS.height,
    labels: ['1주째', '2주째', '3주째', '4주째', '5주째'],
    ask: '몇 주째인가요',
    axis: [0, 150, 10],
    start: [2, 5],
    signs: UP,
    size: [1, 4],
  },
  {
    name: '수조에 남은 물의 양',
    intro: '물을 빼고 있는 수조에 남은 물의 양',
    what: '물의 양',
    when: '지난 시간',
    unit: 'L',
    ways: WAYS.amount,
    labels: ['1분', '3분', '5분', '7분', '9분'],
    at: ' 뒤',
    ask: '몇 분 뒤인가요',
    between: ['2분 뒤', '4분 뒤', '6분 뒤', '8분 뒤'],
    axis: [0, 50, 2],
    start: [18, 25],
    signs: DOWN,
    size: [1, 7],
  },
  {
    name: '얼음의 무게',
    intro: '녹고 있는 얼음의 무게',
    what: '무게',
    when: '지난 시간',
    unit: 'g',
    ways: WAYS.weight,
    labels: ['10분', '20분', '30분', '40분', '50분'],
    at: ' 뒤',
    ask: '몇 분 뒤인가요',
    between: ['15분 뒤', '25분 뒤', '35분 뒤', '45분 뒤'],
    axis: [0, 200, 10],
    start: [15, 20],
    signs: DOWN,
    size: [1, 6],
  },
  {
    name: '막대의 그림자 길이',
    intro: '어느 날 운동장에 세운 막대의 그림자 길이',
    what: '그림자 길이',
    when: '시각',
    unit: 'cm',
    ways: WAYS.length,
    labels: ['오전 10시', '오전 11시', '낮 12시', '오후 1시', '오후 2시'],
    ask: '몇 시인가요',
    between: ['오전 10시 30분', '오전 11시 30분', '낮 12시 30분', '오후 1시 30분'],
    axis: [0, 50, 2],
    start: [15, 24],
    signs: [-1, -1, 1, 1],
    size: [2, 7],
  },
  {
    name: `${KID_CALL}의 줄넘기 기록`,
    intro: `${KID_CALL}의 줄넘기 기록`,
    what: '기록',
    when: '요일',
    unit: '회',
    ways: WAYS.amount,
    labels: ['월요일', '화요일', '수요일', '목요일', '금요일'],
    axis: [0, 50, 2],
    start: [10, 18],
    signs: EITHER,
    size: [0, 7],
  },
  {
    name: '공책 판매량',
    intro: '어느 문구점의 공책 판매량',
    what: '판매량',
    when: '월',
    unit: '권',
    ways: WAYS.amount,
    labels: ['3월', '4월', '5월', '6월', '7월'],
    ask: '몇 월인가요',
    axis: [0, 100, 5],
    start: [6, 14],
    signs: EITHER,
    size: [0, 7],
  },
  {
    name: '아이스크림 판매량',
    intro: '어느 가게의 아이스크림 판매량',
    what: '판매량',
    when: '월',
    unit: '개',
    ways: WAYS.amount,
    labels: ['4월', '5월', '6월', '7월', '8월'],
    ask: '몇 월인가요',
    axis: [0, 200, 10],
    start: [2, 7],
    signs: UP,
    size: [1, 6],
  },
  {
    name: `${KID_CALL}의 키`,
    intro: `해마다 3월에 잰 ${KID_CALL}의 키`,
    what: '키',
    when: '학년',
    unit: 'cm',
    ways: WAYS.height,
    labels: ['1학년', '2학년', '3학년', '4학년', '5학년'],
    at: ' 때',
    ask: '몇 학년 때인가요',
    axis: [115, 145, 1],
    start: [1, 6],
    signs: UP,
    size: [4, 8],
  },
  {
    name: '은행나무의 키',
    intro: '해마다 잰 어린 은행나무의 키',
    what: '키',
    when: '해',
    unit: 'cm',
    ways: WAYS.height,
    labels: ['1년째', '2년째', '3년째', '4년째', '5년째'],
    ask: '몇 년째인가요',
    axis: [150, 200, 2],
    start: [1, 5],
    signs: UP,
    size: [2, 8],
  },
  {
    name: `${KID_CALL}의 키`,
    intro: `매달 1일에 잰 ${KID_CALL}의 키`,
    what: '키',
    when: '월',
    unit: 'cm',
    ways: WAYS.height,
    labels: ['1월', '2월', '3월', '4월', '5월'],
    ask: '몇 월인가요',
    axis: [130, 133, 0.1],
    start: [1, 6],
    signs: UP,
    size: [2, 9],
  },
  {
    name: '강아지의 무게',
    intro: '두 달마다 1일에 잰 강아지의 무게',
    what: '무게',
    when: '월',
    unit: 'kg',
    ways: WAYS.weight,
    labels: ['1월', '3월', '5월', '7월', '9월'],
    ask: '몇 월인가요',
    between: ['2월', '4월', '6월', '8월'],
    axis: [2, 5, 0.1],
    start: [1, 6],
    signs: UP,
    size: [2, 9],
  },
  {
    name: '지훈이의 체온',
    intro: '감기에 걸린 지훈이의 체온',
    what: '체온',
    when: '시각',
    unit: '°C',
    ways: WAYS.temperature,
    labels: TWO_HOURS,
    ask: '몇 시인가요',
    between: TWO_HOURS_BETWEEN,
    axis: [36, 39, 0.1],
    start: [8, 20],
    signs: EITHER,
    size: [1, 9],
  },
];

const fromZero = (t: Theme) => t.axis[0] === 0;
const whole = (t: Theme) => t.axis[2] >= 1;

interface Chart {
  theme: Theme;
  from: number;
  step: number;
  // Squares above the start of the axis, and the change over each of the four parts of the line
  cells: number[];
  changes: number[];
  values: number[];
}

// Picks another theme after `tries` graphs, so a theme that never meets the need is just passed over.
// More tries keep the themes that seldom meet it from becoming rare.
function makeChart(
  fits: (t: Theme) => boolean,
  ok: (chart: Chart) => boolean = () => true,
  tries = 1,
): Chart {
  const themes = THEMES.filter(fits);
  let theme = themes[0];
  for (let n = 0; ; n++) {
    if (n % tries === 0) theme = pickOne(themes);
    const [from, to, step] = theme.axis;
    const changes = theme.signs.map(
      (sign) => (sign || pickOne([1, -1])) * randomInt(...theme.size),
    );
    const cells = [randomInt(...theme.start)];
    for (const change of changes) cells.push(cells[cells.length - 1] + change);
    if (Math.min(...cells) < 1 || Math.max(...cells) > Math.round((to - from) / step)) continue;
    const values = cells.map((n) => tidy(from + n * step));
    const chart = { theme, from, step, cells, changes, values };
    if (ok(chart)) return chart;
  }
}

function tools(chart: Chart) {
  const { theme, from, step, values } = chart;
  const { unit, what, ways, labels } = theme;
  const at = (i: number) => `${labels[i]}${theme.at ?? ''}`;
  const amount = (n: number) => `${tidy(n)}${unit}`;
  return {
    at,
    amount,
    // "1일과 3일 사이"
    between: (i: number) => `${josa(at(i), '과')} ${at(i + 1)} 사이`,
    wayOf: (change: number) => ways[change > 0 ? 0 : 1],
    // The biggest minus the smallest of two values
    gap: (i: number, j: number) => {
      const [low, high] = [values[i], values[j]].sort((a, b) => a - b);
      const diff = tidy(high - low);
      // "20 - 18 = 2니까"
      return { low, high, diff, so: `${high} - ${low} = ${since(diff)}` };
    },
    read: (...points: number[]): Step => [
      '그래프 읽기',
      `${points.map((i) => `${at(i)}의 ${josa(what, '은')} ${amount(values[i])}`).join(', ')}${ending(unit)}.`,
    ],
    // 4학년 does not divide a decimal, so steps of 0.1 are counted up to 0.5 instead
    cell: [
      '세로 눈금 한 칸의 크기 알아보기',
      `${from > 0 ? `세로 눈금은 물결선 위의 ${amount(from)}부터 시작해요.\n` : ''}세로 눈금 ${josa(from, '과')} ${tidy(from + step * 5)} 사이가 5칸이에요.\n${
        step < 1
          ? `5칸이 ${is(amount(step * 5))}.\n${josa(step, '이')} 5개이면 ${since(tidy(step * 5))} 한 칸은 ${is(amount(step))}.`
          : `5칸이 ${since(amount(step * 5))} 한 칸은 ${step * 5} ÷ 5 = ${is(amount(step))}.`
      }`,
    ] as Step,
    shown: `${josa(theme.intro, '을')} 나타낸 꺾은선그래프입니다.`,
    list: labels.map((_, i) => `${at(i)} ${amount(values[i])}`).join(', '),
    // The point at `hidden` is left out
    visual: (hidden?: number): ProblemVisual => ({
      kind: 'axis-graph',
      type: 'line',
      title: theme.name,
      unit,
      ...(from > 0 && { from }),
      to: theme.axis[1],
      step,
      items: labels.map((label, i) => ({ label, value: i === hidden ? null : values[i] })),
    }),
  };
}

const PARTS = [0, 1, 2, 3];
const POINTS = [0, 1, 2, 3, 4];
const labelNumber = (label: string) => Number(label.match(/\d+/)?.[0]);
// The line is as high as point i nowhere else, not even between two points: a graph is also read there
const once = (cells: number[], i: number) =>
  PARTS.every((k) => {
    const [a, b] = [cells[k] - cells[i], cells[k + 1] - cells[i]];
    return k === i || k + 1 === i ? a !== b : a * b > 0;
  });
// Graphs that turn meet that less often than those that only rise or only fall
const ONCE_TRIES = 20;
// One change stands out by two squares or more
const standsOut = (sizes: number[]) => {
  const [first, second = 0] = [...sizes].sort((a, b) => b - a);
  return first - second >= 2;
};

// `why` tells what is right: the statement itself, or what it should have said
const STATEMENTS: { text: string; good: boolean; why: string }[] = [
  {
    text: '시간에 따라 변하는 모습을 알아보기 쉽습니다.',
    good: true,
    why: '선이 오르내리는 모양을 보면 시간에 따라 변하는 모습을 알 수 있어요',
  },
  {
    text: '조사하지 않은 중간의 값을 짐작할 수 있습니다.',
    good: true,
    why: '점과 점을 이은 선을 보면 중간의 값을 짐작할 수 있어요',
  },
  {
    text: '선이 많이 기울어질수록 변화가 큽니다.',
    good: true,
    why: '선이 많이 기울어질수록 변화가 커요',
  },
  {
    text: '선이 기울어지지 않은 곳은 변화가 없습니다.',
    good: true,
    why: '선이 기울어지지 않은 곳은 값이 그대로여서 변화가 없어요',
  },
  {
    text: '자료의 값을 점으로 찍고 점들을 선분으로 이어 그립니다.',
    good: true,
    why: '꺾은선그래프는 값을 점으로 찍고 점들을 선분으로 이어 그려요',
  },
  {
    text: '선이 오른쪽 위로 올라가면 값이 커진 것입니다.',
    good: true,
    why: '선이 오른쪽 위로 올라가면 값이 커진 것이에요',
  },
  {
    text: '필요 없는 부분을 물결선으로 줄이면 변화가 더 잘 보입니다.',
    good: true,
    why: '물결선으로 줄이면 눈금 한 칸을 작게 할 수 있어서 변화가 잘 보여요',
  },
  {
    text: '자료의 값을 막대의 길이로 나타냅니다.',
    good: false,
    why: '값을 막대의 길이로 나타내는 것은 막대그래프예요',
  },
  {
    text: '선이 많이 기울어질수록 변화가 작습니다.',
    good: false,
    why: '선이 많이 기울어질수록 변화가 커요',
  },
  {
    text: '선이 기울어지지 않은 곳은 변화가 가장 큽니다.',
    good: false,
    why: '선이 기울어지지 않은 곳은 변화가 없어요',
  },
  {
    text: '점들을 이을 때에는 둥글게 굽은 선을 씁니다.',
    good: false,
    why: '점들은 선분으로 이어요',
  },
  {
    text: '선이 오른쪽 아래로 내려가면 값이 커진 것입니다.',
    good: false,
    why: '선이 오른쪽 아래로 내려가면 값이 작아진 것이에요',
  },
  {
    text: '종류별 수를 비교할 때 가장 알맞습니다.',
    good: false,
    why: '종류별 수를 비교할 때에는 막대그래프가 알맞아요',
  },
  {
    text: '물결선은 자료의 값이 있는 부분을 줄일 때 씁니다.',
    good: false,
    why: '물결선은 자료의 값이 없는 부분을 줄일 때 써요',
  },
];

// Only data that clearly calls for one graph: something measured over time, or a count for each kind
const OVER_TIME = [
  '하루 동안 2시간마다 잰 연못 물의 온도',
  '한 달 동안 매주 잰 고구마 줄기의 길이',
  '한 시간 동안 10분마다 잰 욕조 물의 온도',
  '1년 동안 매달 잰 아기의 키',
  '5년 동안 해마다 잰 소나무의 높이',
  '하루 동안 1시간마다 잰 바닷물의 높이',
];
const BY_KIND = [
  '우리 반 학생들이 좋아하는 간식별 학생 수',
  '동물원에 있는 동물의 종류별 수',
  '화단에 핀 꽃의 종류별 수',
  '가고 싶은 체험 학습 장소별 학생 수',
  '바구니에 담긴 과일의 종류별 수',
  '필통에 든 학용품의 종류별 수',
];

function pickGraph(difficulty: Difficulty) {
  const [time, time2] = shuffle(OVER_TIME);
  const [kind, kind2] = shuffle(BY_KIND);
  const use =
    '시간에 따라 변하는 모습을 볼 때에는 꺾은선그래프가 알맞아요.\n종류별로 수를 비교할 때에는 막대그래프가 알맞아요.';
  const make = (
    question: string,
    choices: string[],
    right: string,
    content: string,
    found = '답은',
  ) => {
    const number = choices.indexOf(right) + 1;
    return {
      subtopic: '막대그래프와 꺾은선그래프 고르기',
      question: `${question}${choiceLines(choices)}`,
      hint: '시간이 지나면서 변하는 것인지, 종류별로 수를 비교하는 것인지 자료마다 살펴보세요.',
      correctAnswer: number,
      explanations: steps(
        ['그래프의 쓰임 떠올리기', use],
        ['알맞은 번호 찾기', `${number}번은 ${content}\n그래서 ${found} ${number}번이에요.`],
      ),
    };
  };

  if (difficulty === 'hard') {
    const wrong = `${kind} → 꺾은선그래프`;
    return make(
      '자료에 알맞은 그래프를 골라 짝 지었습니다. 그래프를 알맞지 않게 고른 것은 몇 번인가요?',
      shuffle([wrong, `${kind2} → 막대그래프`, `${time} → 꺾은선그래프`]),
      wrong,
      '종류별로 수를 비교하는 자료예요.\n꺾은선그래프가 아니라 막대그래프가 알맞아요.',
      '알맞지 않게 고른 것은',
    );
  }
  const line = difficulty === 'easy' || Math.random() < 0.5;
  return make(
    `${line ? '꺾은선그래프' : '막대그래프'}로 나타내기에 가장 알맞은 자료는 몇 번인가요?`,
    shuffle(line ? [time, kind, kind2] : [kind, time, time2]),
    line ? time : kind,
    line
      ? '시간에 따라 변하는 자료라서 꺾은선그래프가 알맞아요.\n나머지는 종류별로 수를 비교하는 자료라서 막대그래프가 알맞아요.'
      : '종류별로 수를 비교하는 자료라서 막대그래프가 알맞아요.\n나머지는 시간에 따라 변하는 자료라서 꺾은선그래프가 알맞아요.',
  );
}

function features() {
  const wanted = Math.random() < 0.5;
  const [odd] = shuffle(STATEMENTS.filter((s) => s.good === wanted));
  const others = shuffle(STATEMENTS.filter((s) => s.good !== wanted)).slice(0, 2);
  const choices = shuffle([odd, ...others]);
  const number = choices.indexOf(odd) + 1;
  const word = wanted ? '알맞은' : '알맞지 않은';
  return {
    subtopic: '꺾은선그래프의 특징',
    question: `꺾은선그래프에 대한 설명으로 ${word} 것은 몇 번인가요?${choiceLines(choices.map((s) => s.text))}`,
    hint: '꺾은선그래프를 어떻게 그리는지, 선의 기울어진 모양이 무엇을 알려 주는지 떠올려 보세요.',
    correctAnswer: number,
    explanations: steps(
      [
        '설명을 하나씩 살펴보기',
        choices.map((s, i) => `${MARKS[i]} ${s.good ? '맞아요' : '틀려요'}. ${s.why}.`).join('\n'),
      ],
      ['번호 찾기', `${word} 것은 ${number}번이에요.`],
    ),
  };
}

export function generateLineGraphsProblem(difficulty: Difficulty): Problem {
  const base = {
    id: `lineGraphs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'lineGraphs' as const,
    difficulty,
    answerType: 'number' as const,
  };
  const hard = difficulty === 'hard';
  const type = pickOne(
    difficulty === 'easy'
      ? ['features', 'axis', 'tick', 'read', 'when', 'change', 'pick_graph']
      : difficulty === 'medium'
        ? ['steepest', 'peak', 'ends', 'middle', 'plot', 'wave', 'pick_graph']
        : ['peak', 'middle', 'plot', 'hidden', 'rescale', 'shifted', 'pick_graph'],
  );

  if (type === 'pick_graph') return { ...base, ...pickGraph(difficulty) };
  if (type === 'features') return { ...base, ...features() };

  if (type === 'axis') {
    const chart = makeChart(fromZero);
    const { what, when } = chart.theme;
    const t = tools(chart);
    const { ask, answer, others } = pickOne([
      { ask: '가로가', answer: when, others: [what, '조사한 장소'] },
      { ask: '세로가', answer: what, others: [when, '조사한 장소'] },
      { ask: '꺾은선이', answer: `${what}의 변화`, others: ['조사한 장소', '눈금 한 칸의 크기'] },
    ]);
    const choices = shuffle([answer, ...others]);
    const number = choices.indexOf(answer) + 1;
    return {
      ...base,
      subtopic: '꺾은선그래프의 가로와 세로',
      question: `${t.shown} 이 그래프에서 ${ask} 나타내는 것은 몇 번인가요?${choiceLines(choices)}`,
      visual: t.visual(),
      hint: '가로와 세로에 적힌 말과 단위를 살펴보고, 선이 무엇에 따라 오르내리는지 생각해 보세요.',
      correctAnswer: number,
      explanations: steps(
        [
          '가로와 세로 살펴보기',
          `가로에는 ${josa(when, '이')} 적혀 있고, 세로에는 ${josa(what, '을')} 나타내는 눈금이 있어요.\n그래서 가로는 ${josa(when, '을')}, 세로는 ${josa(what, '을')} 나타내요.\n꺾은선은 ${what}의 변화를 나타내요.`,
        ],
        [
          '번호 찾기',
          `${ask} 나타내는 것은 ${answer}${copula(answer)}.\n그래서 답은 ${number}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'tick') {
    const chart = makeChart(fromZero);
    const { step } = chart;
    const t = tools(chart);
    return {
      ...base,
      subtopic: '꺾은선그래프의 눈금 한 칸',
      question: `${t.shown} 세로 눈금 한 칸은 몇 ${mark(chart.theme.unit, '을')} 나타내나요?`,
      visual: t.visual(),
      hint: '세로 눈금에 적힌 두 수 사이가 몇 칸으로 나누어져 있는지 세어 보세요.',
      correctAnswer: step,
      explanations: steps(
        ['눈금의 칸 수 세기', `세로 눈금 0과 ${step * 5} 사이는 5칸으로 나누어져 있어요.`],
        [
          '한 칸의 크기 구하기',
          `5칸이 ${since(t.amount(step * 5))} 한 칸은 ${step * 5} ÷ 5 = ${is(t.amount(step))}.`,
        ],
      ),
    };
  }

  if (type === 'read') {
    const chart = makeChart(fromZero);
    const t = tools(chart);
    const i = pickOne(POINTS);
    const { step } = chart;
    const value = chart.values[i];
    // Counted from the nearest number below the point, as every 5th line has one
    const extra = chart.cells[i] % 5;
    const below = value - extra * step;
    const found = `${t.at(i)}의 점은 세로 눈금 ${below}에서 ${extra}칸 위에 있어요.`;
    const worth = `한 칸이 ${since(t.amount(step))} ${extra}칸은`;
    // One square, or squares of 1, need no multiplication
    const plain = step === 1 || extra === 1;
    return {
      ...base,
      subtopic: '꺾은선그래프에서 값 읽기',
      question: `${t.shown} ${t.at(i)}의 ${josa(chart.theme.what, '은')} 몇 ${chart.theme.unit}인가요?`,
      visual: t.visual(),
      hint: `가로에서 ${josa(chart.theme.labels[i], '을')} 찾아 위로 올라가 점을 찾고, 그 점의 세로 눈금을 읽어요.`,
      correctAnswer: value,
      explanations: steps(t.cell, [
        '점의 높이 읽기',
        extra === 0
          ? `${t.at(i)}의 점은 세로 눈금 ${below}에 있어요.\n그래서 ${is(t.amount(value))}.`
          : below === 0
            ? `${found}\n${worth} ${plain ? '' : `${extra} × ${step} = `}${is(t.amount(value))}.`
            : plain
              ? `${found}\n한 칸이 ${is(t.amount(step))}.\n${below} + ${extra * step} = ${since(value)} ${is(t.amount(value))}.`
              : `${found}\n${worth} ${extra} × ${step} = ${is(t.amount(extra * step))}.\n${below} + ${extra * step} = ${since(value)} ${is(t.amount(value))}.`,
      ]),
    };
  }

  if (type === 'when') {
    const i = pickOne(POINTS);
    const chart = makeChart(
      (theme) => fromZero(theme) && !!theme.ask,
      ({ cells }) => once(cells, i),
      ONCE_TRIES,
    );
    const { what, ask, labels } = chart.theme;
    const t = tools(chart);
    const value = t.amount(chart.values[i]);
    return {
      ...base,
      subtopic: '꺾은선그래프에서 알맞은 때 찾기',
      question: `${t.shown} ${josa(what, '이')} ${value}인 때는 ${ask}?`,
      visual: t.visual(),
      hint: `세로 눈금에서 ${mark(value, '을')} 찾아 옆으로 따라가 점을 찾고, 그 점의 아래쪽을 봐요.`,
      correctAnswer: labelNumber(labels[i]),
      explanations: steps(t.cell, [
        '점 찾기',
        `세로 눈금이 ${value}인 점을 찾아 아래로 내려가면 ${is(t.at(i))}.`,
      ]),
    };
  }

  if (type === 'change') {
    const i = pickOne(PARTS);
    const chart = makeChart(fromZero, ({ changes }) => changes[i] !== 0);
    const { what, unit } = chart.theme;
    const t = tools(chart);
    const { did } = t.wayOf(chart.changes[i]);
    const { diff, so } = t.gap(i, i + 1);
    return {
      ...base,
      subtopic: '두 점 사이에 변한 양',
      question: `${t.shown} ${t.at(i)}부터 ${t.at(i + 1)}까지 ${josa(what, '은')} 몇 ${unit} ${did}나요?`,
      visual: t.visual(),
      hint: '두 때의 점을 각각 찾아 세로 눈금을 읽어 보세요. 그다음 두 값이 얼마나 차이 나는지 알아보세요.',
      correctAnswer: diff,
      explanations: steps(t.read(i, i + 1), [
        '변한 양 구하기',
        `큰 값에서 작은 값을 빼요.\n${so} ${t.amount(diff)} ${did}어요.`,
      ]),
    };
  }

  if (type === 'steepest') {
    const flat = Math.random() < 0.4;
    const chart = makeChart(whole, ({ changes }) =>
      flat ? changes.filter((c) => c === 0).length === 1 : standsOut(changes.map(Math.abs)),
    );
    const { what } = chart.theme;
    const t = tools(chart);
    const sizes = chart.changes.map(Math.abs);
    const i = sizes.indexOf(flat ? 0 : Math.max(...sizes));
    return {
      ...base,
      subtopic: '변화가 가장 큰 때와 없는 때',
      question: `${t.shown} ${what}의 변화가 ${flat ? '없는' : '가장 큰'} 때는 몇 번인가요?${choiceLines(PARTS.map(t.between))}`,
      visual: t.visual(),
      hint: '값을 모두 읽지 않아도 돼요. 이웃한 두 점을 이은 선이 얼마나 기울어져 있는지 비교해 보세요.',
      correctAnswer: i + 1,
      explanations: steps(
        [
          '선의 기울어진 정도 살펴보기',
          flat
            ? '변화가 없으면 두 점의 높이가 같아요.\n그래서 선이 기울어지지 않아요.'
            : '선이 많이 기울어질수록 변화가 커요.\n가장 많이 기울어진 선을 찾아요.',
        ],
        [
          '변한 양 비교하기',
          `사이마다 변한 양을 구해 봐요.\n${PARTS.map((k) => `${MARKS[k]} ${sizes[k] ? t.amount(t.gap(k, k + 1).diff) : '변화 없음'}`).join(', ')}\n변화가 ${flat ? '없는' : '가장 큰'} 때는 ${i + 1}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'peak') {
    // Hard reads steps of 0.1, or has an even bigger change the other way
    const sign = pickOne([1, -1]);
    const chart = makeChart(
      (theme) => (hard ? !whole(theme) || theme.signs === EITHER : whole(theme)),
      ({ theme, changes }) => {
        const asked = changes.map((c) => c * sign).filter((c) => c > 0);
        const other = Math.max(...changes.map((c) => -c * sign));
        return (
          asked.length > 1 &&
          standsOut(asked) &&
          (!hard || theme.signs !== EITHER || other > Math.max(...asked))
        );
      },
    );
    const { what, unit } = chart.theme;
    const t = tools(chart);
    const sizes = chart.changes.map((c) => c * sign);
    const i = sizes.indexOf(Math.max(...sizes));
    const { did, that } = t.wayOf(sign);
    const { diff, so } = t.gap(i, i + 1);
    // A steeper part that goes the other way is the trap of the hard graphs
    const trap = sizes.indexOf(Math.min(...sizes));
    const [up, down] = sign > 0 ? ['위', '아래'] : ['아래', '위'];
    return {
      ...base,
      subtopic: '가장 많이 변한 때의 변한 양',
      question: `${t.shown} 이웃한 두 점 사이에서 ${josa(what, '이')} 가장 많이 ${that} 때에는 몇 ${unit} ${did}나요?`,
      visual: t.visual(),
      hint: `선이 오른쪽 ${sign > 0 ? '위로 올라간' : '아래로 내려간'} 곳 가운데 가장 많이 기울어진 곳을 찾아보세요.`,
      correctAnswer: diff,
      explanations: steps(
        [
          '가장 많이 기울어진 곳 찾기',
          `선이 오른쪽 ${up}로 가장 많이 기울어진 곳은 ${is(t.between(i))}.${
            -sizes[trap] > sizes[i]
              ? `\n${t.between(trap)}는 더 많이 기울어졌어요.\n하지만 오른쪽 ${down}로 ${sign > 0 ? '내려간' : '올라간'} 곳이라서 답이 아니에요.`
              : ''
          }`,
        ],
        t.read(i, i + 1),
        ['변한 양 구하기', `큰 값에서 작은 값을 빼요.\n${so} ${t.amount(diff)} ${did}어요.`],
      ),
    };
  }

  if (type === 'ends') {
    const chart = makeChart(whole, ({ cells }) => Math.abs(cells[4] - cells[0]) > 1);
    const { what, unit } = chart.theme;
    const t = tools(chart);
    const { diff, so } = t.gap(0, 4);
    return {
      ...base,
      subtopic: '처음과 마지막의 차',
      question: `${t.shown} ${josa(t.at(0), '과')} ${t.at(4)}의 ${what}의 차는 몇 ${unit}인가요?`,
      visual: t.visual(),
      hint: '맨 왼쪽 점과 맨 오른쪽 점의 세로 눈금을 각각 읽어 보세요. 그다음 두 값이 얼마나 차이 나는지 알아보세요.',
      correctAnswer: diff,
      explanations: steps(t.cell, t.read(0, 4), [
        '차 구하기',
        `큰 값에서 작은 값을 빼요.\n${so} 차는 ${is(t.amount(diff))}.`,
      ]),
    };
  }

  if (type === 'middle') {
    // Medium lands on a grid line; hard falls between two lines or reads steps of 0.1
    const i = pickOne(PARTS);
    const chart = makeChart(
      (theme) => !!theme.between && (hard ? theme.axis[2] !== 1 : whole(theme)),
      ({ changes, step }) => {
        const size = Math.abs(changes[i]);
        return size > 1 && (size % 2 === 1) === (hard && step > 1);
      },
    );
    const { what, unit, between = [] } = chart.theme;
    const t = tools(chart);
    const { low, high, diff } = t.gap(i, i + 1);
    const half = tidy(diff / 2);
    const answer = tidy(low + half);
    const squares = Math.abs(chart.changes[i]);
    return {
      ...base,
      subtopic: '조사하지 않은 값 짐작하기',
      question: `${t.shown} ${between[i]}의 ${josa(what, '을')} ${josa(t.at(i), '과')} ${t.at(i + 1)}의 ${what}의 한가운데 값으로 짐작하면 몇 ${unit}인가요?`,
      visual: t.visual(),
      hint: '한가운데 값은 두 값에서 똑같이 떨어져 있어요. 먼저 두 점의 값을 읽고 두 값의 차를 구해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        t.read(i, i + 1),
        [
          '차의 반 구하기',
          chart.step < 1
            ? `두 점은 세로 눈금 ${squares}칸만큼 차이가 나요.\n${squares}칸의 반은 ${squares / 2}칸이에요.\n한 칸이 ${since(t.amount(chart.step))} ${squares / 2}칸은 ${is(t.amount(half))}.`
            : `두 값의 차는 ${high} - ${low} = ${diff}${copula(diff)}.\n한가운데까지는 차의 반인 ${diff} ÷ 2 = ${half}만큼이에요.`,
        ],
        [
          '한가운데 값 구하기',
          `작은 값에 차의 반을 더해요.\n${low} + ${half} = ${answer}${copula(answer)}.\n${between[i]}의 ${josa(what, '은')} ${mark(t.amount(answer), '으로')} 짐작할 수 있어요.`,
        ],
      ),
    };
  }

  if (type === 'plot') {
    const i = pickOne(POINTS);
    const chart = makeChart(
      (theme) => (hard ? !whole(theme) : whole(theme) && (theme.axis[2] > 1 || !fromZero(theme))),
      ({ cells }) => cells[i] > 2,
    );
    const { from, step, theme } = chart;
    const t = tools(chart);
    const value = chart.values[i];
    const above = tidy(value - from);
    const count = chart.cells[i];
    return {
      ...base,
      subtopic: '자료를 꺾은선그래프로 나타내기',
      question: `${josa(theme.intro, '을')} 꺾은선그래프로 나타내고 있습니다. ${t.at(i)}의 ${theme.what} ${mark(t.amount(value), '을')} 나타내는 점은 세로 눈금 ${t.amount(from)}에서 위로 몇 칸인 곳에 찍어야 하나요?`,
      visual: t.visual(i),
      hint: '세로 눈금 한 칸의 크기를 먼저 알아보고, 점을 찍을 값까지 몇 칸 올라가야 하는지 세어 보세요.',
      correctAnswer: count,
      explanations: steps(
        t.cell,
        from > 0 && [
          '시작하는 눈금과의 차 구하기',
          `${value} - ${from} = ${since(above)} ${t.amount(from)}보다 ${t.amount(above)} 위에 찍어야 해요.`,
        ],
        [
          '칸 수 구하기',
          step < 1
            ? `한 칸이 ${since(t.amount(step))} ${step}이 몇 개인지 세어 봐요.\n${josa(above, '은')} ${step}이 ${count}개인 수라서 위로 ${count}칸인 곳에 찍어요.`
            : step === 1
              ? `한 칸이 ${since(t.amount(1))} ${mark(t.amount(above), '은')} ${count}칸이에요.\n그래서 위로 ${count}칸인 곳에 찍어요.`
              : `${mark(t.amount(above), '은')} ${t.amount(step)}씩 몇 칸인지 나눗셈으로 구해요.\n${above} ÷ ${step} = ${since(count)} 위로 ${count}칸인 곳에 찍어요.`,
        ],
      ),
    };
  }

  if (type === 'wave') {
    // The number on every 5th line between the smallest and the biggest value
    const inside = ({ cells }: Chart) => (Math.floor(Math.min(...cells) / 5) + 1) * 5;
    const chart = makeChart(
      (theme) => theme.axis[0] > 5,
      (c) => inside(c) < Math.max(...c.cells),
    );
    const { from, step, theme } = chart;
    const t = tools(chart);
    const range = (a: number, b: number) => `${mark(t.amount(a), '과')} ${t.amount(b)} 사이`;
    const right = range(0, from);
    const choices = shuffle([
      right,
      range(0, from + inside(chart) * step),
      range(from, theme.axis[1]),
    ]);
    const number = choices.indexOf(right) + 1;
    const least = t.amount(Math.min(...chart.values));
    return {
      ...base,
      subtopic: '물결선으로 줄일 부분 찾기',
      question: `${josa(theme.intro, '은')} ${t.list}입니다. 꺾은선그래프로 나타낼 때 물결선으로 줄여도 되는 부분은 몇 번인가요?${choiceLines(choices)}`,
      hint: '물결선으로 줄이는 부분에는 자료의 값이 하나도 없어야 해요. 가장 작은 값을 먼저 찾아보세요.',
      correctAnswer: number,
      explanations: steps(
        ['가장 작은 값 찾기', `가장 작은 값은 ${is(least)}.`],
        [
          '값이 없는 부분 찾기',
          `${range(0, from)}에는 자료의 값이 하나도 없어요.\n나머지 두 부분에는 가장 작은 값 ${mark(least, '이')} 들어 있어서 줄일 수 없어요.\n물결선으로 줄여도 되는 부분은 ${number}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'hidden') {
    const same = Math.random() < 0.5;
    const i = same ? randomInt(1, 3) : pickOne(POINTS);
    const ref = pickOne(POINTS.filter((k) => Math.abs(k - i) > 1));
    const chart = makeChart(
      (theme) => theme.axis[2] !== 1 || !fromZero(theme),
      ({ cells, changes }) =>
        same
          ? changes[i - 1] === changes[i] && Math.abs(changes[i]) > 1
          : Math.abs(cells[i] - cells[ref]) > 1,
    );
    const { what, unit } = chart.theme;
    const t = tools(chart);
    const value = chart.values[i];
    const intro = `${josa(chart.theme.intro, '을')} 나타낸 꺾은선그래프에서 점 하나가 지워졌습니다.`;
    const ask = `지워진 ${t.at(i)}의 ${josa(what, '은')} 몇 ${unit}인가요?`;
    if (same) {
      const { low, high, diff } = t.gap(i - 1, i + 1);
      const squares = Math.abs(chart.cells[i + 1] - chart.cells[i - 1]);
      const half = tidy(diff / 2);
      return {
        ...base,
        subtopic: '꺾은선그래프에서 지워진 값 구하기',
        question: `${intro} ${t.at(i - 1)}부터 ${t.at(i)}까지 변한 양과 ${t.at(i)}부터 ${t.at(i + 1)}까지 변한 양이 같습니다. ${ask}`,
        visual: t.visual(i),
        hint: '변한 양이 두 번 똑같으니 지워진 점은 앞뒤 두 점의 한가운데 높이에 있어요.',
        correctAnswer: value,
        explanations: steps(
          t.read(i - 1, i + 1),
          [
            '한 번에 변한 양 구하기',
            chart.step < 1
              ? `두 점은 세로 눈금 ${squares}칸만큼 차이가 나요.\n똑같이 두 번 변했으니까 한 번에 ${squares / 2}칸씩 변했어요.\n한 칸이 ${since(t.amount(chart.step))} ${squares / 2}칸은 ${is(t.amount(half))}.`
              : `두 값의 차는 ${high} - ${low} = ${diff}${copula(diff)}.\n똑같이 두 번 변했으니까 한 번에 ${diff} ÷ 2 = ${half}씩 변했어요.`,
          ],
          [
            '지워진 값 구하기',
            `작은 값에 한 번에 변한 양을 더해요.\n${low} + ${half} = ${since(value)} ${t.at(i)}의 ${josa(what, '은')} ${is(t.amount(value))}.`,
          ],
        ),
      };
    }
    const more = value > chart.values[ref];
    const { diff } = t.gap(i, ref);
    return {
      ...base,
      subtopic: '꺾은선그래프에서 지워진 값 구하기',
      question: `${intro} ${t.at(i)}의 ${josa(what, '은')} ${t.at(ref)}보다 ${t.amount(diff)} 더 ${t.wayOf(more ? 1 : -1).end}. ${ask}`,
      visual: t.visual(i),
      hint: `${t.at(ref)}의 점을 먼저 읽은 다음, 문제에 나온 차를 이용해 보세요.`,
      correctAnswer: value,
      explanations: steps(t.cell, t.read(ref), [
        '지워진 값 구하기',
        `${t.at(ref)}보다 ${t.amount(diff)} 더 ${t.wayOf(more ? 1 : -1).adj} 값을 구해요.\n${chart.values[ref]} ${more ? '+' : '-'} ${diff} = ${since(value)} ${t.at(i)}의 ${josa(what, '은')} ${is(t.amount(value))}.`,
      ]),
    };
  }

  if (type === 'rescale') {
    const i = pickOne(PARTS);
    const [before, after] = pickOne([
      [1, 2],
      [2, 1],
      [5, 1],
      [10, 5],
      [10, 20],
    ]);
    const chart = makeChart(
      (theme) => fromZero(theme) && theme.axis[2] === before,
      ({ changes }) => {
        const size = Math.abs(changes[i]) * before;
        return size % after === 0 && size / after > 1;
      },
    );
    const { unit } = chart.theme;
    const t = tools(chart);
    const { diff, so } = t.gap(i, i + 1);
    const count = diff / after;
    return {
      ...base,
      subtopic: '꺾은선그래프의 눈금 바꾸기',
      question: `${t.shown} 세로 눈금 한 칸이 ${mark(t.amount(after), '을')} 나타내도록 바꾸어 다시 그리면 ${josa(t.at(i), '과')} ${t.at(i + 1)}의 점은 세로 눈금 몇 칸만큼 차이가 나나요?`,
      visual: t.visual(),
      hint: '눈금 한 칸의 크기를 바꾸어도 두 값의 차는 그대로예요. 먼저 두 값의 차를 구해 보세요.',
      correctAnswer: count,
      explanations: steps(
        t.read(i, i + 1),
        ['두 값의 차 구하기', `큰 값에서 작은 값을 빼요.\n${so} 차는 ${is(`${diff}${unit}`)}.`],
        [
          '새 눈금의 칸 수 구하기',
          `눈금을 바꾸어도 두 값의 차 ${mark(`${diff}${unit}`, '은')} 그대로예요.\n${
            after === 1
              ? `한 칸이 ${mark(t.amount(1), '이')} 되면 ${mark(`${diff}${unit}`, '은')} ${count}칸이에요.\n그래서`
              : `한 칸이 ${mark(t.amount(after), '이')} 되면 ${diff} ÷ ${after} = ${since(count)}`
          } ${count}칸만큼 차이가 나요.`,
        ],
      ),
    };
  }

  // shifted: the moment whose value is a given amount away from another one
  const [i, ref] = shuffle(POINTS);
  const chart = makeChart(
    (theme) => !!theme.ask && (theme.axis[2] !== 1 || !fromZero(theme)),
    ({ cells }) => once(cells, i) && Math.abs(cells[i] - cells[ref]) > 1,
    ONCE_TRIES,
  );
  const { what, labels, ask } = chart.theme;
  const t = tools(chart);
  const more = chart.values[i] > chart.values[ref];
  const { diff } = t.gap(i, ref);
  const value = t.amount(chart.values[i]);
  return {
    ...base,
    subtopic: '차를 이용하여 때 찾기',
    question: `${t.shown} ${t.at(ref)}보다 ${josa(what, '이')} ${t.amount(diff)} 더 ${t.wayOf(more ? 1 : -1).adj} 때는 ${ask}?`,
    visual: t.visual(),
    hint: `${t.at(ref)}의 점을 먼저 읽고, 찾는 때의 값이 얼마인지 구해 보세요.`,
    correctAnswer: labelNumber(labels[i]),
    explanations: steps(
      t.read(ref),
      [
        '찾는 값 구하기',
        `${t.at(ref)}보다 ${t.amount(diff)} 더 ${t.wayOf(more ? 1 : -1).adj} 값을 구해요.\n${chart.values[ref]} ${more ? '+' : '-'} ${diff} = ${since(chart.values[i])} ${value}인 때를 찾아요.`,
      ],
      ['그래프에서 찾기', `세로 눈금이 ${value}인 점을 찾아 아래로 내려가면 ${is(t.at(i))}.`],
    ),
  };
}
