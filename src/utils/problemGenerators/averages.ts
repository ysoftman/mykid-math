import type { Difficulty, Problem } from '../../types/math';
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

const DAYS = ['월요일', '화요일', '수요일', '목요일', '금요일'];
const COUNT_WORD = ['', '한', '두', '세', '네', '다섯'];

// data and one() take '는', meanOf() takes '은'/'이'
const SCORE_SETS = [
  {
    data: `${KID_CALL}의 수학 시험 점수`,
    unit: '점',
    labels: ['1회', '2회', '3회', '4회', '5회'],
    meanOf: (n: number) => `${KID_CALL}의 1회부터 ${n}회까지 수학 시험 점수의 평균`,
    one: (label: string) => `${label} 점수`,
  },
  {
    data: `${KID_CALL}의 과목별 점수`,
    unit: '점',
    labels: ['국어', '수학', '영어', '과학', '사회'],
    meanOf: (n: number) => `${KID_CALL}의 ${COUNT_WORD[n]} 과목 점수의 평균`,
    one: (label: string) => `${label} 점수`,
  },
  {
    data: `${KID_CALL}의 요일별 줄넘기 횟수`,
    unit: '번',
    labels: DAYS,
    meanOf: (n: number) => `${KID_CALL}가 ${n}일 동안 한 줄넘기 횟수의 평균`,
    one: (label: string) => `${label}의 줄넘기 횟수`,
  },
  {
    data: `${KID_CALL}가 요일별로 읽은 책의 쪽수`,
    unit: '쪽',
    labels: DAYS,
    meanOf: (n: number) => `${KID_CALL}가 ${n}일 동안 읽은 쪽수의 평균`,
    one: (label: string) => `${label}에 읽은 쪽수`,
  },
];

// "월요일 60쪽, 화요일 30쪽" pairs each value with its label
function listValues(set: (typeof SCORE_SETS)[number], values: number[]): string {
  return values.map((v, i) => `${set.labels[i]} ${v}${set.unit}`).join(', ');
}

// n values in [10, 100] whose average is exactly mean: deviations of ±10 or ±20 that cancel out
function valuesWithMean(n: number, mean: number): number[] {
  for (;;) {
    const deltas = Array.from({ length: n - 1 }, () => pickOne([-20, -10, 0, 10, 20]));
    const last = -deltas.reduce((a, b) => a + b, 0);
    const values = [...deltas, last].map((d) => mean + d);
    if (values.every((v) => v >= 10 && v <= 100) && new Set(values).size > 1) return values;
  }
}

// Picking the kind first keeps 0, 1/2 and 1 equally likely.
// why is the reason a solution gives for that event, in words a child would use.
const CHANCES = [
  {
    word: '불가능하다',
    num: 0,
    den: 1,
    events: [
      { text: '1부터 6까지 적힌 주사위를 한 번 굴릴 때 7이 나올', why: '주사위에는 7이 없어요.' },
      {
        text: '빨간 구슬만 5개 든 주머니에서 파란 구슬을 꺼낼',
        why: '주머니에 파란 구슬이 없어요.',
      },
      {
        text: '전부 파란색으로 칠한 회전판에서 화살이 빨간색에 멈출',
        why: '회전판에 빨간색 칸이 없어요.',
      },
      {
        text: '흰 바둑돌만 들어 있는 통에서 검은 바둑돌을 꺼낼',
        why: '통에 검은 바둑돌이 없어요.',
      },
    ],
  },
  {
    word: '반반이다',
    num: 1,
    den: 2,
    events: [
      {
        text: '동전을 한 번 던질 때 그림 면이 나올',
        why: '그림 면과 숫자 면, 둘 중 하나가 나와요.',
      },
      {
        text: '주사위를 한 번 굴릴 때 짝수가 나올',
        why: '주사위의 수 6개 중 짝수는 2, 4, 6으로 3개, 절반이에요.',
      },
      {
        text: '주사위를 한 번 굴릴 때 3 이하의 수가 나올',
        why: '주사위의 수 6개 중 3 이하는 1, 2, 3으로 3개, 절반이에요.',
      },
      {
        text: '빨간 구슬 3개와 파란 구슬 3개가 든 주머니에서 빨간 구슬을 꺼낼',
        why: '구슬 6개 중 빨간 구슬이 3개, 절반이에요.',
      },
      {
        text: '똑같은 크기의 4칸 중 2칸이 노란색인 회전판에서 화살이 노란색에 멈출',
        why: '4칸 중 2칸이 노란색, 절반이에요.',
      },
    ],
  },
  {
    word: '확실하다',
    num: 1,
    den: 1,
    events: [
      {
        text: '빨간 구슬만 5개 든 주머니에서 빨간 구슬을 꺼낼',
        why: '주머니에 빨간 구슬만 있어요.',
      },
      {
        text: '1부터 6까지 적힌 주사위를 한 번 굴릴 때 6 이하의 수가 나올',
        why: '주사위의 수는 모두 6 이하예요.',
      },
      {
        text: '전부 파란색으로 칠한 회전판에서 화살이 파란색에 멈출',
        why: '회전판이 모두 파란색이에요.',
      },
      {
        text: '흰 바둑돌만 들어 있는 통에서 흰 바둑돌을 꺼낼',
        why: '통에 흰 바둑돌만 있어요.',
      },
    ],
  },
];

// Chances that are only put into words, never as 0, 1/2 or 1
const LIKELY_CHANCES = [
  {
    word: '~아닐 것 같다',
    events: [
      {
        text: '주사위를 한 번 굴릴 때 1이 나올',
        why: '주사위의 수 6개 중 1은 하나뿐이라 절반보다 적어요.',
      },
      {
        text: '빨간 구슬 1개와 파란 구슬 5개가 든 주머니에서 빨간 구슬을 꺼낼',
        why: '구슬 6개 중 빨간 구슬은 1개뿐이라 절반보다 적어요.',
      },
      {
        text: '똑같은 크기의 4칸 중 1칸이 노란색인 회전판에서 화살이 노란색에 멈출',
        why: '4칸 중 노란색은 1칸뿐이라 절반보다 적어요.',
      },
      {
        text: '1부터 10까지 적힌 카드 중 한 장을 뽑을 때 10이 나올',
        why: '카드 10장 중 10은 한 장뿐이라 절반보다 적어요.',
      },
    ],
  },
  {
    word: '~일 것 같다',
    events: [
      {
        text: '주사위를 한 번 굴릴 때 5 이하의 수가 나올',
        why: '주사위의 수 6개 중 5 이하는 5개라서 절반보다 많아요.',
      },
      {
        text: '빨간 구슬 5개와 파란 구슬 1개가 든 주머니에서 빨간 구슬을 꺼낼',
        why: '구슬 6개 중 빨간 구슬이 5개라서 절반보다 많아요.',
      },
      {
        text: '똑같은 크기의 4칸 중 3칸이 노란색인 회전판에서 화살이 노란색에 멈출',
        why: '4칸 중 노란색이 3칸이라서 절반보다 많아요.',
      },
      {
        text: '1부터 10까지 적힌 카드 중 한 장을 뽑을 때 9 이하의 수가 나올',
        why: '카드 10장 중 9 이하는 9장이라서 절반보다 많아요.',
      },
    ],
  },
];

// From least to most likely
const CHANCE_ORDER = ['불가능하다', '~아닐 것 같다', '반반이다', '~일 것 같다', '확실하다'];

// "줄넘기 기록은", "수학 점수는"; measureIs is the measure with its subject particle
const GROUP_RECORDS = [
  { thing: '줄넘기 기록은', unit: '번', measure: '기록', measureIs: '기록이' },
  { thing: '수학 점수는', unit: '점', measure: '점수', measureIs: '점수가' },
  { thing: '제기차기 기록은', unit: '개', measure: '기록', measureIs: '기록이' },
];

type Draft = Pick<
  Problem,
  'subtopic' | 'question' | 'hint' | 'correctAnswer' | 'explanations' | 'answerType'
>;

const MEAN_TYPES: Record<Difficulty, string[]> = {
  easy: ['mean', 'total', 'above_mean'],
  medium: ['mean', 'missing', 'total', 'compare_groups', 'above_mean'],
  hard: ['mean', 'missing', 'raise_mean', 'compare_groups', 'above_mean'],
};

const CHANCE_TYPES: Record<Difficulty, string[]> = {
  easy: [
    'half_chance',
    'chance_fraction',
    'chance_word',
    'chance_compare',
    'chance_equal',
    'chance_predict',
  ],
  medium: [
    'half_chance',
    'chance_fraction',
    'chance_word',
    'chance_compare',
    'chance_rank',
    'chance_equal',
    'chance_fair',
    'chance_predict',
    'chance_decide',
  ],
  hard: [
    'chance_fraction',
    'chance_word',
    'chance_compare',
    'chance_rank',
    'chance_equal',
    'chance_fair',
    'chance_predict',
    'chance_decide',
  ],
};

// One choice per line; MathText turns each "\n" into a line break
const choiceLines = (lines: string[]) => lines.map((l, i) => `${'①②③'[i]} ${l}`).join('\n');

// all is what the total counts, as in "전체 칸 수"
const DEVICES = [
  {
    name: '회전판',
    topic: '회전판은',
    unit: '칸',
    all: '칸',
    red: '빨간색',
    blue: '파란색',
    same: (total: number) => `똑같은 크기의 ${total}칸으로 나눈 회전판이`,
    mixed: '각각 똑같은 크기의 칸으로 나눈 회전판이',
    rest: '빨간색이 아닌 칸은 모두 파란색입니다. ',
    event: (color: string) => `화살이 ${color}에 멈출`,
    part: (total: number, red: number) => `${total}칸 중 빨간색이 ${red}칸인 회전판`,
  },
  {
    name: '주머니',
    topic: '주머니는',
    unit: '개',
    all: '구슬',
    red: '빨간 구슬',
    blue: '파란 구슬',
    same: (total: number) => `구슬이 ${total}개씩 들어 있는 주머니가`,
    mixed: '구슬이 들어 있는 주머니가',
    rest: '빨간 구슬이 아닌 것은 모두 파란 구슬입니다. ',
    event: (color: string) => `${color}을 꺼낼`,
    part: (total: number, red: number) =>
      `빨간 구슬 ${red}개와 파란 구슬 ${total - red}개가 든 주머니`,
  },
];

// Every kind takes '을' and is counted in '개'
const MIXES = [
  { box: '주머니', kinds: ['빨간 구슬', '파란 구슬', '노란 구슬'] },
  { box: '봉지', kinds: ['딸기 맛 사탕', '포도 맛 사탕', '레몬 맛 사탕'] },
  { box: '상자', kinds: ['빨간 공', '파란 공', '노란 공'] },
];

const OUTCOME_RECORDS = [
  {
    names: ['맑음', '흐림', '비'],
    unit: '일',
    data: (list: string, total: number) => `지난 ${total}일 동안의 날씨는 ${list}입니다.`,
    next: '내일의 날씨로',
    thing: '날씨는',
  },
  {
    names: ['빨간 구슬', '파란 구슬', '노란 구슬'],
    unit: '번',
    data: (list: string) =>
      `속이 보이지 않는 주머니에서 구슬을 한 개 꺼내 보고 다시 넣기를 되풀이했더니 ${list}이 나왔습니다.`,
    next: '다음에 꺼낼 때 나올',
    thing: '구슬은',
  },
  {
    names: ['딸기 맛', '초콜릿 맛', '바닐라 맛'],
    unit: '개',
    data: (list: string) => `어느 가게에서 오늘 팔린 아이스크림은 ${list}입니다.`,
    next: '다음 손님이 고를',
    thing: '아이스크림은',
  },
];

const PLAYER_RECORDS = [
  { game: '자유투', next: '다음 자유투를 넣을', hit: '성공', miss: '실패', missed: '실패한' },
  {
    game: '활쏘기',
    next: '다음 화살을 과녁에 맞힐',
    hit: '명중',
    miss: '빗나감',
    missed: '빗나간',
  },
  { game: '고리 던지기', next: '다음 고리를 걸', hit: '성공', miss: '실패', missed: '실패한' },
];

// good: the choice is best when the event is likely; otherwise when it is unlikely
const DECISIONS = [
  {
    intro: '체험 학습을 갈 때를 정하려고 지난해의 날씨를 조사했습니다.',
    ask: '비를 맞지 않으려면 체험 학습을 가기에 가장 알맞다고 판단할 수 있는 때는',
    names: ['봄', '여름', '가을'],
    unit: '일',
    count: '비 온 날',
    amount: '비 온 날의 수',
    event: '비가 올',
    good: false,
  },
  {
    intro: '버스 세 대가 최근에 늦게 온 횟수를 조사했습니다.',
    ask: '약속 시간에 늦지 않으려면 타기에 가장 알맞다고 판단할 수 있는 버스는',
    names: ['초록 버스', '파란 버스', '빨간 버스'],
    unit: '번',
    count: '늦게 온 횟수',
    amount: '늦게 온 횟수',
    event: '버스가 늦게 올',
    good: false,
  },
  {
    intro: '제비가 들어 있는 상자가 세 개 있습니다.',
    ask: '당첨 제비를 뽑으려면 고르기에 가장 알맞다고 판단할 수 있는 상자는',
    names: ['가 상자', '나 상자', '다 상자'],
    unit: '개',
    count: '당첨 제비',
    amount: '당첨 제비의 수',
    event: '당첨 제비를 뽑을',
    good: true,
  },
  {
    intro: '세 종류의 씨앗을 심어 싹이 튼 씨앗의 수를 조사했습니다.',
    ask: '싹이 잘 트는 씨앗을 심으려면 고르기에 가장 알맞다고 판단할 수 있는 씨앗은',
    names: ['가 씨앗', '나 씨앗', '다 씨앗'],
    unit: '개',
    count: '싹이 튼 씨앗',
    amount: '싹이 튼 씨앗의 수',
    event: '싹이 틀',
    good: true,
  },
];

// n numbers in [min, max] that are at least gap apart
function spread(n: number, min: number, max: number, gap = 1): number[] {
  const all = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  for (;;) {
    const picked = shuffle(all).slice(0, n);
    const sorted = [...picked].sort((a, b) => a - b);
    if (sorted.every((v, i) => i === 0 || v - sorted[i - 1] >= gap)) return picked;
  }
}

const extreme = (values: number[], most: boolean) =>
  values.indexOf((most ? Math.max : Math.min)(...values));

// Different totals are only compared through the half: one part above it, one equal, one below
function aroundHalf(totals: number[], margin: number, most: boolean) {
  for (;;) {
    const [a, b, c] = shuffle(totals);
    const parts = [randomInt(a / 2 + margin, a - 1), b / 2, randomInt(1, c / 2 - margin)];
    // Mostly keep the ones where the biggest or smallest count is not the answer
    if (extreme(parts, most) === (most ? 0 : 2) && Math.random() < 0.9) continue;
    return shuffle([a, b, c].map((total, i) => ({ total, part: parts[i] })));
  }
}

const NUMBERS = ['1번', '2번', '3번'];

const ORDINALS = ['첫', '두', '세', '네'];

// One line per choice: "1번: 8개의 절반은 4개, 빨간 구슬은 3개라서 절반보다 적어요."
// what is the thing counted with its topic particle, such as "빨간 구슬은"
function besideHalf(
  names: string[],
  items: { total: number; part: number }[],
  unit: string,
  what: string,
) {
  return items
    .map(({ total, part }, i) => {
      const half = total / 2;
      const result =
        part === half ? '딱 절반이에요' : `절반보다 ${part > half ? '많아요' : '적어요'}`;
      return `${names[i]}: ${total}${unit}의 절반은 ${half}${unit}, ${what} ${because(`${part}${unit}`)} ${result}.`;
    })
    .join('\n');
}

function chanceCompare(difficulty: Difficulty): Draft {
  const device = pickOne(DEVICES);
  const most = Math.random() < 0.5;
  const [size, amount, end] = most ? ['높은', '많은', '높아요'] : ['낮은', '적은', '낮아요'];
  const ask = (color: string) =>
    `${device.event(color)} 가능성이 가장 ${size} ${device.topic} 몇 번인가요?`;
  const base = { subtopic: '가능성 비교하기', answerType: 'number' } as const;

  if (difficulty === 'hard') {
    const items = aroundHalf([4, 6, 8, 10, 12], 1, most);
    const answer = extreme(
      items.map(({ total, part }) => part / total),
      most,
    );
    // A bag only tells its two colors, so its total has to be added up first
    const bag = device.name === '주머니';
    return {
      ...base,
      question: `${device.mixed} 세 개 있습니다. ${ask(device.red)}\n${choiceLines(items.map(({ total, part }) => device.part(total, part)))}`,
      hint: `전체 수가 서로 다르니 ${device.red}의 수만 보면 안 돼요. ${device.red}이 전체의 절반보다 많은지 적은지 살펴보세요.`,
      correctAnswer: answer + 1,
      explanations: steps(
        bag && [
          `전체 ${device.all} 수 구하기`,
          `${device.red}과 ${device.blue}의 수를 더해요.\n${items
            .map(({ total, part }, i) => `${i + 1}번: ${part} + ${total - part} = ${total}개`)
            .join('\n')}`,
        ],
        ['전체의 절반과 비교하기', besideHalf(NUMBERS, items, device.unit, josa(device.red, '은'))],
        [
          '가능성 비교하기',
          `절반보다 많으면 가능성이 반반보다 높고, 적으면 반반보다 낮아요.\n그래서 가능성이 가장 ${size} 것은 ${answer + 1}번이에요.`,
        ],
      ),
    };
  }

  // easy asks about red, whose number is given; medium asks about blue, the rest
  const easy = difficulty === 'easy';
  const total = pickOne(easy ? [6, 8, 10] : [8, 10, 12]);
  const reds = spread(3, 1, total - 1);
  const color = easy ? device.red : device.blue;
  const counts = easy ? reds : reds.map((r) => total - r);
  const answer = extreme(counts, most);
  const compare: Step = [
    '가능성 비교하기',
    `전체 ${device.all} 수가 같으면 ${color}이 많을수록 가능성이 높아요.\n${color}이 가장 ${amount} ${answer + 1}번이 가능성이 가장 ${end}.`,
  ];
  return {
    ...base,
    question: `${device.same(total)} 세 개 있습니다. ${easy ? '' : device.rest}${ask(color)}\n${choiceLines(reds.map((r) => `${device.red}이 ${r}${device.unit}인 ${device.name}`))}`,
    hint: easy
      ? `전체 ${device.all} 수가 모두 같아요. ${color}의 수를 비교해 보세요.`
      : `먼저 전체에서 ${device.red}의 수를 빼서 ${color}의 수를 구해 보세요.`,
    correctAnswer: answer + 1,
    explanations: easy
      ? steps(
          [
            `${device.red}의 수 살펴보기`,
            `${josa(device.red, '은')} ${reds.map((r, i) => `${i + 1}번 ${r}${device.unit}`).join(', ')}${copula(device.unit)}.`,
          ],
          compare,
        )
      : steps(
          [
            `${color}의 수 구하기`,
            `전체에서 ${device.red}의 수를 빼요.\n${reds.map((r, i) => `${i + 1}번: ${total} - ${r} = ${total - r}${device.unit}`).join('\n')}`,
          ],
          compare,
        ),
  };
}

function chanceRank(difficulty: Difficulty): Draft {
  const device = pickOne(DEVICES);
  const most = Math.random() < 0.5;
  // hard gives red but asks about blue, which turns the order around
  const hard = difficulty === 'hard';
  const total = pickOne([8, 10, 12]);
  const reds = spread(4, 1, total - 1);
  const names = ['가', '나', '다', '라'].map((n) => `${n} ${device.name}`);
  const color = hard ? device.blue : device.red;
  const items = reds.map((r, i) => ({ name: names[i], red: r, count: hard ? total - r : r }));
  const sorted = [...items].sort((a, b) => (most ? b.count - a.count : a.count - b.count));
  const target = pickOne(items);
  const place = sorted.indexOf(target) + 1;
  const [size, amount, less, end] = most
    ? ['높은', '많은', '많을수록', '높아요']
    : ['낮은', '적은', '적을수록', '낮아요'];
  const line = sorted.map((s) => `${s.name}(${s.count}${device.unit})`).join(', ');

  return {
    subtopic: '가능성의 순서 알아보기',
    answerType: 'number',
    question: `${device.same(total)} 네 개 있습니다. ${device.red}은 ${items.map((s) => `${s.name}에 ${s.red}${device.unit}`).join(', ')}입니다. ${hard ? device.rest : ''}${device.event(color)} 가능성이 ${size} 순서대로 놓으면 ${target.name.split(' ')[0]} ${device.topic} 몇 번째인가요?`,
    hint: hard
      ? `전체 수가 같을 때 ${device.red}이 많을수록 ${color}은 적어져요. ${color}의 수를 먼저 구해 보세요.`
      : `전체 수가 같으니 ${color}이 많을수록 가능성이 높아요. ${color}의 수를 순서대로 놓아 보세요.`,
    correctAnswer: place,
    explanations: steps(
      hard && [
        `${color}의 수 구하기`,
        `전체에서 ${device.red}의 수를 빼요.\n${items.map((s) => `${s.name}: ${total} - ${s.red} = ${s.count}${device.unit}`).join('\n')}`,
      ],
      [
        `${color}이 ${amount} 순서대로 놓기`,
        `전체 ${device.all} 수가 같으면 ${color}이 ${less} 가능성이 ${end}.\n${line}`,
      ],
      [
        '순서 찾기',
        `가능성이 ${size} 순서대로 놓으면 ${target.name.split(' ')[0]} ${device.topic} ${ORDINALS[place - 1]} 번째(${place})예요.`,
      ],
    ),
  };
}

function chanceEqual(difficulty: Difficulty): Draft {
  const { box, kinds } = pickOne(MIXES);
  const [many, few, other] = shuffle(kinds);
  const base = { subtopic: '가능성이 같아지게 하기', answerType: 'number' } as const;

  if (difficulty === 'medium') {
    // Two other kinds together must match the first; the answer never repeats a given number
    let [a, b, c] = [0, 0, 0];
    while (a - b - c < 2 || [b, c].includes(a - b - c)) {
      [a, b, c] = [randomInt(6, 12), randomInt(1, 5), randomInt(1, 5)];
    }
    const add = a - b - c;
    return {
      ...base,
      question: `${box}에 ${many} ${a}개, ${few} ${b}개, ${other} ${c}개가 들어 있습니다. 한 개를 꺼낼 때 ${many}을 꺼낼 가능성이 '반반이다'가 되려면 ${few}을 몇 개 더 넣어야 하나요?`,
      hint: `반반이 되려면 ${many}의 수와 나머지를 모두 더한 수가 같아야 해요.`,
      correctAnswer: add,
      explanations: steps(
        [`'반반이다'의 뜻 생각하기`, `반반이 되려면 ${many}과 나머지의 수가 같아야 해요.`],
        [`${many}이 아닌 것의 수 구하기`, `${few}과 ${other}을 더해요.\n${b} + ${c} = ${b + c}개`],
        [
          '더 넣을 개수 구하기',
          `나머지가 ${many}처럼 ${a}개가 되어야 해요.\n${a} - ${b + c} = ${because(add)} ${few}을 ${add}개 더 넣어야 해요.`,
        ],
      ),
    };
  }

  if (difficulty === 'hard' && Math.random() < 0.5) {
    // Same total, some turned into the other kind: only the part above the half moves
    const half = randomInt(4, 8);
    const move = pickOne(
      Array.from({ length: half - 2 }, (_, i) => i + 2).filter((d) => d !== half - d && d < half),
    );
    const total = half * 2;
    return {
      ...base,
      question: `${box}에 ${many} ${half + move}개와 ${few} ${half - move}개가 들어 있습니다. 한 개를 꺼낼 때 ${many}을 꺼낼 가능성이 '반반이다'가 되려면 ${many} 몇 개를 ${josa(few, '으로')} 바꾸어 넣어야 하나요?`,
      hint: '바꾸어 넣으면 전체 수는 그대로예요. 전체의 절반이 몇 개인지 먼저 구해 보세요.',
      correctAnswer: move,
      explanations: steps(
        [
          '전체의 수 구하기',
          `바꾸어 넣어도 전체 수는 그대로예요.\n${half + move} + ${half - move} = ${total}개`,
        ],
        [
          '전체의 절반 구하기',
          `반반이 되려면 ${many}이 전체의 절반이어야 해요.\n${total} ÷ 2 = ${half}개`,
        ],
        [
          '바꿀 개수 구하기',
          `${many}이 ${half}개가 되도록 줄여요.\n${half + move} - ${half} = ${because(move)} ${move}개를 ${josa(few, '으로')} 바꾸어 넣어야 해요.`,
        ],
      ),
    };
  }

  let [a, b] = [0, 0];
  while (a - b < 2 || a === b * 2) {
    [a, b] =
      difficulty === 'easy'
        ? [randomInt(4, 9), randomInt(1, 7)]
        : [randomInt(6, 12), randomInt(1, 10)];
  }
  const add = a - b;
  if (difficulty === 'easy') {
    return {
      ...base,
      question: `${box}에 ${many} ${a}개와 ${few} ${b}개가 들어 있습니다. 한 개를 꺼낼 때 ${many}을 꺼낼 가능성과 ${few}을 꺼낼 가능성이 같아지려면 ${few}을 몇 개 더 넣어야 하나요?`,
      hint: '두 가지의 수가 같으면 꺼낼 가능성도 같아요.',
      correctAnswer: add,
      explanations: steps(
        [
          '가능성이 같아지는 때 생각하기',
          `두 가지의 수가 같으면 꺼낼 가능성도 같아요.\n${few}도 ${many}처럼 ${a}개가 되어야 해요.`,
        ],
        ['더 넣을 개수 구하기', `${a} - ${b} = ${because(add)} ${few}을 ${add}개 더 넣어야 해요.`],
      ),
    };
  }

  // The first box is at the half, so the second one has to reach it too
  const same = pickOne([2, 3, 4, 5].filter((n) => n !== add && n !== a && n !== b));
  return {
    ...base,
    question: `가 ${box}에는 ${many} ${same}개와 ${few} ${same}개가, 나 ${box}에는 ${many} ${a}개와 ${few} ${b}개가 들어 있습니다. 두 ${box}에서 ${many}을 꺼낼 가능성이 같아지려면 나 ${box}에 ${few}을 몇 개 더 넣어야 하나요?`,
    hint: `가 ${box}에서 ${many}을 꺼낼 가능성을 먼저 말로 나타내 보세요.`,
    correctAnswer: add,
    explanations: steps(
      [
        `가 ${box}의 가능성`,
        `가 ${box}에는 두 가지가 ${same}개씩 똑같이 들어 있어요.\n그래서 ${many}을 꺼낼 가능성은 '반반이다'예요.`,
      ],
      [
        `나 ${box}도 반반이 되게 하기`,
        `나 ${box}도 두 가지의 수가 같아야 해요.\n${a} - ${b} = ${because(add)} ${few}을 ${add}개 더 넣어야 해요.`,
      ],
    ),
  };
}

function chanceFair(difficulty: Difficulty): Draft {
  const base = { subtopic: '공정한 놀이 만들기', answerType: 'number' } as const;

  if (difficulty === 'hard') {
    // One color is already at the fair share, so only the other two have to change
    const share = randomInt(3, 6);
    const move = pickOne([1, 2, 3, 4, 5].filter((d) => d < share && d !== share - d));
    const total = share * 3;
    const [many, middle, few] = shuffle(['빨간색', '파란색', '노란색']);
    const parts = shuffle([
      `${many} ${share + move}칸`,
      `${middle} ${share}칸`,
      `${few} ${share - move}칸`,
    ]);
    return {
      ...base,
      question: `똑같은 크기의 ${total}칸으로 나눈 회전판에 ${parts.join(', ')}이 칠해져 있습니다. ${KID_CALL}와 친구 두 명이 색을 하나씩 골라 화살이 자기 색에 멈추면 이깁니다. 세 명이 이길 가능성이 모두 같은 공정한 놀이가 되려면 ${many} 몇 칸을 ${few}으로 바꾸어 칠해야 하나요?`,
      hint: '세 가지 색의 칸 수가 모두 같아야 공정해요. 한 가지 색이 몇 칸이어야 하는지 먼저 구해 보세요.',
      correctAnswer: move,
      explanations: steps(
        [
          '한 가지 색의 칸 수 구하기',
          `공정하려면 세 가지 색의 칸 수가 모두 같아야 해요.\n${total} ÷ 3 = ${share}칸`,
        ],
        [
          '바꾸어 칠할 칸 수 구하기',
          `${many}은 ${share}칸보다 ${share + move} - ${share} = ${move}칸 많아요.\n${many} ${move}칸을 ${few}으로 바꾸면 모두 ${share}칸이 돼요.`,
        ],
      ),
    };
  }

  const { word, people, total } = pickOne([
    ...[6, 9, 12, 15].map((n) => ({ word: '세', people: 3, total: n })),
    ...[8, 12, 16].map((n) => ({ word: '네', people: 4, total: n })),
  ]);
  const colors = ['빨간색', '파란색', '노란색', '초록색'].slice(0, people);
  const color = pickOne(colors);
  const share = total / people;
  return {
    ...base,
    question: `똑같은 크기의 ${total}칸으로 나눈 회전판을 ${colors.join(', ')}으로 모두 칠하려고 합니다. ${word} 명이 색을 하나씩 골라 화살이 자기 색에 멈추면 이깁니다. ${word} 명이 이길 가능성이 모두 같은 공정한 놀이가 되려면 ${color}은 몇 칸을 칠해야 하나요?`,
    hint: '이길 가능성이 모두 같으려면 색마다 칸 수가 같아야 해요.',
    correctAnswer: share,
    explanations: steps(
      ['공정한 놀이의 뜻 생각하기', `공정하려면 ${word} 가지 색의 칸 수가 모두 같아야 해요.`],
      [
        '칸 수를 똑같이 나누기',
        `${total} ÷ ${people} = ${because(share)} ${color}은 ${share}칸을 칠해야 해요.`,
      ],
    ),
  };
}

function chancePredict(difficulty: Difficulty): Draft {
  const most = Math.random() < 0.5;
  const [size, amount] = most ? ['높다고', '많은'] : ['낮다고', '적은'];
  const base = { subtopic: '자료로 가능성 예상하기', answerType: 'number' } as const;

  if (difficulty === 'easy') {
    const record = pickOne(OUTCOME_RECORDS);
    const counts = spread(3, 1, 12, 2);
    const total = counts.reduce((a, b) => a + b, 0);
    const list = record.names.map((n, i) => `${n} ${counts[i]}${record.unit}`).join(', ');
    const choices = shuffle(record.names);
    const target = record.names[extreme(counts, most)];
    const answer = choices.indexOf(target) + 1;
    return {
      ...base,
      question: `${record.data(list, total)} 이 자료를 보고 ${record.next} 가능성이 가장 ${size} 예상할 수 있는 ${record.thing} 몇 번인가요?\n${choiceLines(choices)}`,
      hint: '지금까지 많이 일어난 일일수록 다음에도 일어날 가능성이 높다고 예상할 수 있어요.',
      correctAnswer: answer,
      explanations: steps(
        ['자료의 수 비교하기', `${list} 중에서\n가장 ${amount} 것은 '${target}'${copula(target)}.`],
        [
          '가능성 예상하기',
          `${most ? '많이' : '적게'} 일어난 일일수록 다음에 일어날 가능성도 ${most ? '높다고' : '낮다고'} 예상해요.\n실제로는 다를 수도 있지만, 자료를 보면 답은 ${answer}번이에요.`,
        ],
      ),
    };
  }

  const record = pickOne(PLAYER_RECORDS);
  const names = ['가 선수', '나 선수', '다 선수'];
  const intro = `세 선수의 최근 ${record.game} 기록입니다. 이 기록을 보고 ${record.next} 가능성이 가장 ${size} 예상할 수 있는 선수는 몇 번인가요?`;

  if (difficulty === 'hard') {
    const items = aroundHalf([10, 12, 14, 16, 20], 2, most);
    const answer = extreme(
      items.map(({ total, part }) => part / total),
      most,
    );
    return {
      ...base,
      question: `${intro}\n${choiceLines(items.map(({ total, part }, i) => `${names[i]}: ${total}번 중 ${part}번 ${record.hit}`))}`,
      hint: `던지거나 쏜 횟수가 서로 다르니 ${record.hit}한 횟수가 전체의 절반보다 많은지 적은지 살펴보세요.`,
      correctAnswer: answer + 1,
      explanations: steps(
        ['전체의 절반과 비교하기', besideHalf(names, items, '번', josa(record.hit, '은'))],
        [
          '가능성 예상하기',
          `절반보다 많으면 가능성이 반반보다 높고, 적으면 반반보다 낮다고 예상해요.\n가능성이 가장 ${size} 예상할 수 있는 선수는 ${names[answer]}, 답은 ${answer + 1}번이에요.`,
        ],
      ),
    };
  }

  // One line tells the misses instead, which must be turned into hits before comparing
  const hits = spread(3, 1, 9, 2);
  const odd = randomInt(0, 2);
  const answer = extreme(hits, most);
  return {
    ...base,
    question: `${intro}\n${choiceLines(hits.map((h, i) => `${names[i]}: 10번 중 ${i === odd ? `${10 - h}번 ${record.miss}` : `${h}번 ${record.hit}`}`))}`,
    hint: `한 선수는 ${record.missed} 횟수가 적혀 있어요. ${record.hit}한 횟수로 바꾸어 비교해 보세요.`,
    correctAnswer: answer + 1,
    explanations: steps(
      [
        `${record.hit}한 횟수로 바꾸기`,
        `${names[odd]}는 ${record.missed} 횟수만 적혀 있어요.\n${record.hit}한 횟수는 10 - ${10 - hits[odd]} = ${hits[odd]}번이에요.`,
      ],
      [
        `${record.hit}한 횟수 비교하기`,
        `${hits.map((h, i) => `${names[i]} ${h}번`).join(', ')}이에요.\n모두 10번씩이라 ${record.hit}한 횟수가 많을수록 가능성이 높다고 예상해요.`,
      ],
      [
        '가능성 예상하기',
        `가능성이 가장 ${size} 예상할 수 있는 선수는 ${names[answer]}, 답은 ${answer + 1}번이에요.`,
      ],
    ),
  };
}

function chanceDecide(difficulty: Difficulty): Draft {
  const { intro, ask, names, unit, count, amount, event, good } = pickOne(DECISIONS);
  const hard = difficulty === 'hard';
  const items = hard
    ? aroundHalf([10, 12, 14, 16, 20], 2, good)
    : spread(3, 1, 9, 2).map((part) => ({ total: 10, part }));
  const answer = extreme(
    items.map(({ total, part }) => part / total),
    good,
  );
  const lines = items.map(
    ({ total, part }, i) => `${names[i]}: ${total}${unit} 중 ${count} ${part}${unit}`,
  );

  return {
    subtopic: '가능성에 근거하여 판단하기',
    answerType: 'number',
    question: `${intro} ${ask} 몇 번인가요?\n${choiceLines(lines)}`,
    hint: `${event} 가능성이 높아야 좋은지 낮아야 좋은지 먼저 생각해 보세요.${hard ? ' 전체 수가 서로 다르니 전체의 절반과 비교해 보세요.' : ''}`,
    correctAnswer: answer + 1,
    explanations: steps(
      [
        '어떤 가능성이 필요한지 생각하기',
        `${event} 가능성이 ${good ? '높을수록' : '낮을수록'} 알맞아요.`,
      ],
      [
        '가능성 비교하기',
        hard
          ? besideHalf(names, items, unit, josa(count, '은'))
          : `전체 수가 모두 같으니 ${amount}를 그대로 비교해요.\n${items.map(({ part }, i) => `${names[i]} ${part}${unit}`).join(', ')}`,
      ],
      [
        '판단하기',
        `${event} 가능성이 가장 ${good ? '높다고' : '낮다고'} 예상할 수 있는 것은 ${names[answer]}${copula(names[answer])}.\n그래서 답은 ${answer + 1}번이에요.`,
      ],
    ),
  };
}

const CHANCE_DRAFTS: Record<string, (difficulty: Difficulty) => Draft> = {
  chance_compare: chanceCompare,
  chance_rank: chanceRank,
  chance_equal: chanceEqual,
  chance_fair: chanceFair,
  chance_predict: chancePredict,
  chance_decide: chanceDecide,
};

export function generateAveragesProblem(difficulty: Difficulty): Problem {
  const id = `avg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  // Half the problems are about the mean, however many chance types there are
  const type = pickOne((Math.random() < 0.5 ? MEAN_TYPES : CHANCE_TYPES)[difficulty]);

  const draft = CHANCE_DRAFTS[type]?.(difficulty);
  if (draft) return { id, topicId: 'averages', difficulty, ...draft };

  if (type === 'compare_groups') {
    // Groups of different sizes: the bigger group can have the bigger total but the smaller mean
    const record = pickOne(GROUP_RECORDS);
    const hard = difficulty === 'hard';
    const sizes = shuffle(hard ? [4, 5] : [3, 4]);
    // medium: means in tens, 10 or 20 apart; hard: means in fives, 5, 10 or 15 apart
    const highMean = hard ? randomInt(12, 17) * 5 : randomInt(6, 8) * 10;
    const gap = hard ? pickOne([5, 10, 15]) : pickOne([10, 20]);
    const lowMean = highMean - gap;
    const askGap = Math.random() < 0.5;
    const groups = shuffle([highMean, lowMean]).map((mean, i) => ({
      name: i === 0 ? '가' : '나',
      size: sizes[i],
      mean,
      values: valuesWithMean(sizes[i], mean),
    }));
    const [first, second] = groups;
    const high = first.mean === highMean ? first : second;
    const meanStep = (g: (typeof groups)[number]): Step => {
      const sum = g.mean * g.size;
      return [
        `${g.name} 모둠의 평균`,
        `${josa(record.measure, '을')} 모두 더하면 ${g.values.join(' + ')} = ${sum}${copula(sum)}.\n${g.size}명으로 나누면 ${sum} ÷ ${g.size} = ${g.mean}, 평균은 ${g.mean}${record.unit}${copula(record.unit)}.`,
      ];
    };

    return {
      id,
      topicId: 'averages',
      subtopic: '두 모둠의 평균 비교',
      difficulty,
      question: `${first.name} 모둠 ${first.size}명의 ${record.thing} ${first.values.join(', ')}${record.unit}이고, ${second.name} 모둠 ${second.size}명의 ${record.thing} ${second.values.join(', ')}${record.unit}입니다. ${askGap ? `두 모둠의 평균은 몇 ${record.unit} 차이가 나나요?` : `평균이 더 높은 모둠의 평균은 몇 ${record.unit}인가요?`}`,
      hint: `인원수가 다르면 합계가 아니라 평균으로 비교해야 해요. 모둠마다 (${record.measure}의 합) ÷ (인원수)를 구해 보세요.`,
      answerType: 'number',
      correctAnswer: askGap ? gap : highMean,
      explanations: steps(
        meanStep(first),
        meanStep(second),
        askGap
          ? [
              '평균의 차 구하기',
              `높은 평균에서 낮은 평균을 빼요.\n${highMean} - ${lowMean} = ${because(gap)} 두 모둠의 평균은 ${gap}${record.unit} 차이가 나요.`,
            ]
          : [
              '평균 비교하기',
              `${highMean} > ${because(lowMean)} 평균이 더 높은 모둠은 ${high.name} 모둠이에요.\n${high.name} 모둠의 평균은 ${highMean}${record.unit}${copula(record.unit)}.`,
            ],
      ),
    };
  }

  if (type === 'above_mean') {
    // A value equal to the mean is not above it: 60, 80, 50, 90, 70 has mean 70 and two values above
    const record = pickOne(GROUP_RECORDS);
    const count = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 5 : 6;
    const mean = difficulty === 'hard' ? randomInt(9, 16) * 5 : randomInt(4, 8) * 10;
    const values = valuesWithMean(count, mean);
    const above = values.filter((v) => v > mean);
    const sum = mean * count;

    return {
      id,
      topicId: 'averages',
      subtopic: '평균보다 높은 자료의 수',
      difficulty,
      question: `모둠 학생 ${count}명의 ${record.thing} ${values.join(', ')}${record.unit}입니다. ${record.measureIs} 평균보다 높은 학생은 몇 명인가요?`,
      hint: '먼저 평균을 구한 다음, 평균과 하나씩 비교해 보세요. 평균과 같은 값은 평균보다 높은 것이 아니에요.',
      answerType: 'number',
      correctAnswer: above.length,
      explanations: steps(
        [
          '평균 구하기',
          `${josa(record.measure, '을')} 모두 더하면 ${values.join(' + ')} = ${sum}${copula(sum)}.\n${count}명으로 나누면 ${sum} ÷ ${count} = ${mean}, 평균은 ${mean}${record.unit}${copula(record.unit)}.`,
        ],
        [
          '평균보다 높은 값 세기',
          `${values.includes(mean) ? `평균과 같은 ${josa(`${mean}${record.unit}`, '은')} 평균보다 높지 않으니 세지 않아요.\n` : ''}평균 ${mean}${record.unit}보다 높은 것은 ${above.map((v) => `${v}${record.unit}`).join(', ')}${copula(record.unit)}.\n그래서 모두 ${above.length}명이에요.`,
        ],
      ),
    };
  }

  if (type === 'chance_word') {
    // Three events with different chances; easy keeps to 불가능하다, 반반이다, 확실하다
    const picked = shuffle(difficulty === 'easy' ? CHANCES : [...CHANCES, ...LIKELY_CHANCES]).slice(
      0,
      3,
    );
    const events = picked.map((c) => pickOne(c.events));
    // hard asks half the time for the most or least likely one instead of a named word
    const order = difficulty === 'hard' && Math.random() < 0.5 ? pickOne(['높은', '낮은']) : '';
    const ranks = picked.map((c) => CHANCE_ORDER.indexOf(c.word));
    const target = order
      ? ranks.indexOf((order === '높은' ? Math.max : Math.min)(...ranks))
      : randomInt(0, 2);
    const list = choiceLines(events.map((e) => `${e.text} 가능성`));
    const byChance = [...picked].sort(
      (a, b) => CHANCE_ORDER.indexOf(a.word) - CHANCE_ORDER.indexOf(b.word),
    );

    return {
      id,
      topicId: 'averages',
      subtopic: '가능성을 말로 나타내기',
      difficulty,
      question: order
        ? `다음 중 일이 일어날 가능성이 가장 ${order} 것은 몇 번인가요?\n${list}`
        : `다음 중 가능성이 '${picked[target].word}'인 것은 몇 번인가요?\n${list}`,
      hint:
        difficulty === 'easy'
          ? `가능성은 '불가능하다', '반반이다', '확실하다' 같은 말로 나타낼 수 있어요. 하나씩 절대 일어나지 않는 일인지, 반드시 일어나는 일인지 따져 보세요.`
          : `가능성은 낮은 것부터 '불가능하다', '~아닐 것 같다', '반반이다', '~일 것 같다', '확실하다'로 나타내요. 하나씩 절반보다 많이 일어나는지 적게 일어나는지 따져 보세요.`,
      answerType: 'number',
      correctAnswer: target + 1,
      explanations: steps(
        [
          '하나씩 가능성 따져 보기',
          picked.map((c, i) => `${i + 1}번: ${events[i].why} 그래서 '${c.word}'예요.`).join('\n'),
        ],
        [
          '답 고르기',
          order
            ? `가능성이 낮은 것부터 놓으면 ${byChance.map((c) => `'${c.word}'`).join(', ')} 순서예요.\n그래서 가능성이 가장 ${order} 것은 ${target + 1}번이에요.`
            : `가능성이 '${picked[target].word}'인 것은 ${target + 1}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'mean') {
    const count = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 5;
    const set = pickOne(SCORE_SETS);
    const mean = difficulty === 'hard' ? randomInt(6, 16) * 5 : randomInt(3, 8) * 10;
    const values = valuesWithMean(count, mean);
    const sum = mean * count;

    return {
      id,
      topicId: 'averages',
      subtopic: '평균 구하기',
      difficulty,
      question: `${set.data}는 ${listValues(set, values)}입니다. 평균은 몇 ${set.unit}인가요?`,
      hint: '평균은 (자료를 모두 더한 값) ÷ (자료의 수)예요. 먼저 모두 더해 보세요.',
      answerType: 'number',
      correctAnswer: mean,
      explanations: steps(
        ['모두 더하기', `자료 ${count}개를 모두 더해요.\n${values.join(' + ')} = ${sum}`],
        [
          '자료의 수로 나누기',
          `더한 값을 자료의 수 ${josa(count, '으로')} 나눠요.\n${sum} ÷ ${count} = ${because(mean)} 평균은 ${mean}${set.unit}이에요.`,
        ],
      ),
    };
  }

  if (type === 'missing') {
    const count = difficulty === 'hard' ? 5 : 4;
    const set = pickOne(SCORE_SETS);
    const mean = randomInt(4, 8) * 10;
    const values = valuesWithMean(count, mean);
    const known = values.slice(0, -1);
    const missing = values[count - 1];
    const knownSum = known.reduce((a, b) => a + b, 0);

    return {
      id,
      topicId: 'averages',
      subtopic: '평균으로 모르는 값 구하기',
      difficulty,
      question: `${set.meanOf(count)}은 ${mean}${set.unit}입니다. ${listValues(set, known)}일 때 ${set.one(set.labels[count - 1])}는 몇 ${set.unit}인가요?`,
      hint: '평균에 자료의 수를 곱하면 전체 합을 알 수 있어요. 먼저 전체 합부터 구해 보세요.',
      answerType: 'number',
      correctAnswer: missing,
      explanations: steps(
        [
          '전체 합 구하기',
          `평균에 자료의 수를 곱하면 전체 합이에요.\n${mean} × ${count} = ${mean * count}`,
        ],
        ['아는 값 더하기', `아는 값을 모두 더해요.\n${known.join(' + ')} = ${knownSum}`],
        [
          '모르는 값 구하기',
          `전체 합에서 아는 값의 합을 빼요.\n${mean * count} - ${knownSum} = ${because(missing)} ${set.one(set.labels[count - 1])}는 ${missing}${set.unit}이에요.`,
        ],
      ),
    };
  }

  if (type === 'total') {
    const count = randomInt(3, 5);
    // easy keeps the mean at 30 or less; otherwise the total stays within 200
    const mean = randomInt(2, difficulty === 'easy' ? 6 : Math.floor(200 / count / 5)) * 5;
    const total = mean * count;

    return {
      id,
      topicId: 'averages',
      subtopic: '평균으로 전체 합 구하기',
      difficulty,
      question: `${KID_CALL}는 ${count}일 동안 하루 평균 ${mean}개씩 문제를 풀었습니다. ${count}일 동안 푼 문제는 모두 몇 개인가요?`,
      hint: '평균은 날마다 똑같이 풀었다고 생각한 개수예요. 날마다 평균만큼 풀었다면 모두 몇 개일지 생각해 보세요.',
      answerType: 'number',
      correctAnswer: total,
      explanations: steps(
        [
          '평균의 뜻 생각하기',
          `하루 평균 ${mean}개는 날마다 ${mean}개씩 푼 것과 전체 개수가 같다는 뜻이에요.`,
        ],
        [
          '전체 개수 구하기',
          `${mean}개씩 ${count}일이니까 평균에 날수를 곱해요.\n${mean} × ${count} = ${because(total)} 모두 ${total}개예요.`,
        ],
      ),
    };
  }

  if (type === 'raise_mean') {
    // Pick the needed score first so answers spread over 65..95 instead of piling up at 100.
    // Raising the mean by `rise` over count + 1 tests needs oldMean + rise × (count + 1).
    const needed = randomInt(13, 19) * 5;
    const options = [2, 3, 4].flatMap((count) =>
      [5, 10].map((rise) => ({ count, rise, oldMean: needed - rise * (count + 1) })),
    );
    const { count, rise, oldMean } = pickOne(
      options.filter((o) => o.oldMean >= 50 && o.oldMean % 10 === 0),
    );
    const newMean = oldMean + rise;
    const next = count + 1;

    return {
      id,
      topicId: 'averages',
      subtopic: '평균 올리기',
      difficulty,
      question: `${KID_CALL}는 수학 시험을 ${count}번 봤고 평균은 ${oldMean}점입니다. ${next}번째 시험에서 몇 점을 받아야 ${next}번의 시험 점수 평균이 ${newMean}점이 되나요?`,
      hint: '평균에 시험 횟수를 곱하면 점수의 합이에요. 새 평균이 되려면 점수의 합이 얼마여야 하는지 먼저 구해 보세요.',
      answerType: 'number',
      correctAnswer: needed,
      explanations: steps(
        [
          `${next}번의 점수 합`,
          `평균이 ${newMean}점이 되려면 ${next}번의 점수 합이 ${newMean}점의 ${next}배여야 해요.\n${newMean} × ${next} = ${newMean * next}점${
            // 55 × 4 is easier as 50 × 4 and 5 × 4
            newMean % 10 === 0
              ? ''
              : `\n(${newMean - 5} × ${next} = ${(newMean - 5) * next}에 5 × ${next} = ${josa(5 * next, '을')} 더하면 쉬워요.)`
          }`,
        ],
        [
          `지금까지 ${count}번의 점수 합`,
          `지금 평균이 ${oldMean}점이니까 ${oldMean} × ${count} = ${oldMean * count}점이에요.`,
        ],
        [
          `${next}번째 시험 점수`,
          `두 합의 차가 ${next}번째 시험 점수예요.\n${newMean * next} - ${oldMean * count} = ${because(needed)} ${needed}점을 받아야 해요.`,
        ],
      ),
    };
  }

  if (type === 'half_chance') {
    // Not 4, whose answer 2 is also the number it is divided by
    const total = pickOne([6, 8, 10]);
    const half = total / 2;
    const spinner = Math.random() < 0.5;
    const red = spinner ? '빨간색 칸' : '빨간 구슬';

    return {
      id,
      topicId: 'averages',
      subtopic: '가능성이 반반인 경우',
      difficulty,
      question: spinner
        ? `똑같은 크기의 ${total}칸으로 나눈 회전판이 있습니다. 화살이 빨간색에 멈출 가능성이 '반반이다'가 되려면 빨간색은 몇 칸이어야 하나요?`
        : `주머니에 구슬이 ${total}개 들어 있습니다. 빨간 구슬을 꺼낼 가능성이 '반반이다'가 되려면 빨간 구슬은 몇 개여야 하나요?`,
      hint: `'반반이다'는 일어날 때와 일어나지 않을 때가 똑같다는 뜻이에요. ${red}이 전체의 얼마만큼이어야 할지 생각해 보세요.`,
      answerType: 'number',
      correctAnswer: half,
      explanations: steps(
        [
          `'반반이다'의 뜻 생각하기`,
          `가능성이 '반반이다'가 되려면 ${red}이 전체의 절반이어야 해요.`,
        ],
        [
          '전체의 절반 구하기',
          `${total} ÷ 2 = ${because(half)} ${red}은 ${half}${spinner ? '칸이어야' : '개여야'} 해요.`,
        ],
      ),
    };
  }

  const chance = pickOne(CHANCES);
  const event = pickOne(chance.events);
  const value = chance.den === 1 ? `${chance.num}` : `${chance.num}/${chance.den}`;

  return {
    id,
    topicId: 'averages',
    subtopic: '가능성을 수로 나타내기',
    difficulty,
    question: `${event.text} 가능성을 수로 나타내면 얼마인가요?${difficulty === 'hard' ? '' : ' (불가능하면 0, 반반이면 1/2, 확실하면 1)'}`,
    // The question of the other levels already says which number goes with which word
    hint:
      difficulty === 'hard'
        ? `먼저 가능성을 말로 나타내 보세요. '불가능하다'는 0, '반반이다'는 1/2, '확실하다'는 1로 나타내요.`
        : '먼저 가능성을 말로 나타내 보세요. 절대 일어나지 않는 일인지, 반드시 일어나는 일인지, 절반쯤 일어나는 일인지 따져 보면 돼요.',
    answerType: 'fraction',
    correctAnswer: { num: chance.num, den: chance.den },
    explanations: steps(
      ['가능성을 말로 나타내기', `${event.why}\n그래서 가능성은 '${chance.word}'예요.`],
      [
        '수로 나타내기',
        `'불가능하다'는 0, '반반이다'는 1/2, '확실하다'는 1로 나타내요.\n그래서 답은 ${value}${copula(value)}.`,
      ],
    ),
  };
}
