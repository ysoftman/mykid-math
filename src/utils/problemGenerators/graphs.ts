import type { Difficulty, Problem, ProblemVisual, StepExplanation } from '../../types/math';
import { because, copula, gcd, josa, pickOne, randomInt, shuffle } from '../mathHelpers';

// Every title ends in a consonant, so it always takes 을 and 이
const THEMES = [
  { title: '좋아하는 과일', labels: ['사과', '딸기', '포도', '귤', '수박'] },
  { title: '좋아하는 운동', labels: ['축구', '야구', '농구', '수영', '줄넘기'] },
  { title: '좋아하는 계절', labels: ['봄', '여름', '가을', '겨울'] },
  { title: '좋아하는 과목', labels: ['국어', '수학', '과학', '체육', '음악'] },
  { title: '혈액형', labels: ['A형', 'B형', 'O형', 'AB형'] },
  { title: '장래 희망', labels: ['의사', '선생님', '과학자', '가수', '요리사'] },
];
const TOTALS = [20, 40, 50, 100, 200];
// 좋아하는 is a verb, so students take 이 before it: 학생들이 좋아하는 과일. A plain noun takes 의: 학생들의 혈액형
const whose = (title: string) => `${title.startsWith('좋아하는') ? '이' : '의'} ${title}`;
const who = (title: string, label: string) => `${title}이 ${label}인 학생`;

// A number of students that makes percent of it a whole number; 20 and 100 always do
const totalFor = (percent: number, totals = TOTALS) =>
  pickOne(totals.filter((t) => (t * percent) % 100 === 0));

// "7/20 × 100 = 7 × 5", written the way it is easiest to work out in the head for each total
function timesHundred(count: number, total: number): string {
  const start = `${count}/${total} × 100`;
  if (100 % total === 0) return `${start} = ${count} × ${100 / total}`;
  if (total % 100 === 0) return `${start} = ${count} ÷ ${total / 100}`;
  // 14/40 is 7/20, and 100 is 5 times 20
  const num = (count * 20) / total;
  return `${start} = ${num}/20 × 100 = ${num} × 5`;
}

interface Item {
  label: string;
  percent: number;
}

// Four different multiples of 5 that add up to 100, largest first like a textbook graph
function shares(): number[] {
  for (;;) {
    const three = [randomInt(1, 10), randomInt(1, 10), randomInt(1, 10)].map((n) => n * 5);
    const percents = [...three, 100 - three[0] - three[1] - three[2]].sort((a, b) => b - a);
    if (percents[3] >= 5 && new Set(percents).size === 4) return percents;
  }
}

function survey(ok: (items: Item[]) => boolean = () => true, themes = THEMES) {
  const theme = pickOne(themes);
  for (;;) {
    const labels = shuffle(theme.labels);
    const items = shares().map((percent, i) => ({ label: labels[i], percent }));
    if (ok(items)) return { title: theme.title, items };
  }
}

type Aim = 'compare' | 'change' | 'ratio';
// What someone wants to find out. 띠그래프 and 원그래프 both fit 'ratio', so one question only ever names one of them.
// Every topic is followed by 의, whatever its last letter is.
const AIMS: Record<
  Aim,
  { goal: string; ask: string; short: string; use: string; topics: string[] }
> = {
  compare: {
    goal: '항목별 수의 많고 적음',
    ask: '많고 적음을 서로 비교하려고 합니다',
    short: '많고 적음 비교',
    use: '항목별 수의 많고 적음을 비교할 때',
    topics: [
      '우리 반 학생들이 좋아하는 운동별 학생 수',
      '우리 학교의 학년별 학생 수',
      '과수원별 사과 생산량',
      '우리 모둠 학생별 줄넘기 횟수',
      '반별로 모은 빈 병 수',
      '마을별 놀이터 수',
    ],
  },
  change: {
    goal: '시간에 따른 변화',
    ask: '변화를 한눈에 알아보려고 합니다',
    short: '변화',
    use: '시간에 따른 변화를 알아볼 때',
    topics: [
      '하루 동안 교실 온도',
      '2주 동안 강낭콩 키',
      '낮 동안 운동장 그림자 길이',
      '1년 동안 아이스크림 판매량',
      '10년 동안 우리 마을 인구',
      '해마다 잰 내 키',
    ],
  },
  ratio: {
    goal: '전체에 대한 각 부분의 비율',
    ask: '비율을 한눈에 알아보려고 합니다',
    short: '비율',
    use: '전체에 대한 각 부분의 비율을 알아볼 때',
    topics: [
      '전체 학생 수에 대한 혈액형별 학생 수',
      '하루 24시간에 대한 활동별 시간',
      '한 달 용돈 전체에 대한 쓰임새별 금액',
      '마을 전체 넓이에 대한 땅의 쓰임별 넓이',
      '전체 쓰레기양에 대한 종류별 쓰레기양',
      '도서관 전체 책 수에 대한 종류별 책 수',
    ],
  },
};
const AIM_KEYS: Aim[] = ['compare', 'change', 'ratio'];

function pickGraph(difficulty: Difficulty) {
  const graphs: Record<Aim, string> = {
    compare: '막대그래프',
    change: '꺾은선그래프',
    ratio: pickOne(['띠그래프', '원그래프']),
  };
  const target = pickOne(AIM_KEYS);
  const others = AIM_KEYS.filter((aim) => aim !== target);
  // One graph per line: "막대그래프: 항목별 수의 많고 적음을 비교할 때"
  const features = {
    title: '그래프의 쓰임 떠올리기',
    content: AIM_KEYS.map((aim) => `${graphs[aim]}: ${AIMS[aim].use}`).join('\n'),
  };
  const make = (
    question: string,
    choices: string[],
    answer: number,
    ...found: StepExplanation[]
  ) => ({
    subtopic: '알맞은 그래프 고르기',
    question: `${question}\n${choices.map((c, i) => `${'①②③④'[i]} ${c}`).join('\n')}`,
    hint: '막대는 길이를, 꺾은선은 오르내리는 모양을, 띠나 원은 전체를 나눈 부분을 보는 그래프예요. 무엇을 알려고 하는지 먼저 찾아보세요.',
    correctAnswer: answer,
    explanations: [features, ...found].map((e, i) => ({ ...e, title: `${i + 1}단계: ${e.title}` })),
  });

  // easy: one aim, three graphs
  if (difficulty === 'easy') {
    const { goal, ask, topics } = AIMS[target];
    const order = shuffle(AIM_KEYS);
    const answer = order.indexOf(target) + 1;
    return make(
      `${pickOne(topics)}의 ${ask}. 가장 알맞은 그래프는 몇 번인가요?`,
      order.map((aim) => graphs[aim]),
      answer,
      {
        title: '알맞은 그래프 고르기',
        content: `알려는 것은 '${goal}'${copula(goal)}.\n그래서 ${graphs[target]}가 가장 알맞아요. 답은 ${answer}번이에요.`,
      },
    );
  }

  // Four aims in random order: the target once, and each of the other two at least once
  const aims = shuffle([target, ...others, pickOne(others)]);
  const topics = Object.fromEntries(AIM_KEYS.map((aim) => [aim, shuffle(AIMS[aim].topics)]));
  const texts = aims.map((aim) => `${topics[aim].pop()}의 ${AIMS[aim].short}`);
  const answer = aims.indexOf(target) + 1;

  // medium: one graph, four aims
  if (difficulty === 'medium') {
    return make(
      `다음 중 ${graphs[target]}로 나타내기에 가장 알맞은 것은 몇 번인가요?`,
      texts,
      answer,
      {
        title: '알려는 것 살펴보기',
        content: aims.map((aim, i) => `${i + 1}번: ${AIMS[aim].goal}`).join('\n'),
      },
      {
        title: '알맞은 것 고르기',
        content: `${graphs[target]}는 ${AIMS[target].use} 알맞아요.\n그래서 답은 ${answer}번이에요.`,
      },
    );
  }

  // hard: four pairs, one of them wrong. Bars for a change or for a ratio can be argued for, so those are never the wrong pair.
  const wrong = target === 'change' ? graphs.ratio : graphs.change;
  return make(
    '알려는 것에 맞게 그래프를 고르려고 합니다. 그래프를 알맞지 않게 고른 것은 몇 번인가요?',
    texts.map((text, i) => `${text} → ${aims[i] === target ? wrong : graphs[aims[i]]}`),
    answer,
    {
      title: '알맞지 않은 것 찾기',
      content: `${answer}번에서 알려는 것은 '${AIMS[target].goal}'${copula(AIMS[target].goal)}.\n${wrong}가 아니라 ${graphs[target]}가 알맞아요. 답은 ${answer}번이에요.`,
    },
  );
}

// Two band graphs of the same survey, years apart. "몇 % 늘었나요" could also mean a relative change, so the
// question asks for the difference of the two percentages.
function compareBands(difficulty: Difficulty) {
  const up = Math.random() < 0.5;
  const [grown, bigger] = up ? ['늘어난', '커진'] : ['줄어든', '작아진'];
  const ago = `${pickOne([5, 10, 20])}년 전`;
  // Blood types do not change over the years the way likes do
  const themes = THEMES.filter((t) => t.title !== '혈액형');
  for (;;) {
    const { title, items } = survey(undefined, themes);
    const now = shuffle(shares());
    const moved = items
      .map(({ label, percent }, i) => {
        const [low, high] = up ? [percent, now[i]] : [now[i], percent];
        return { label, before: percent, after: now[i], low, high, gap: high - low };
      })
      .filter((item) => item.gap > 0)
      .sort((a, b) => b.gap - a.gap);
    // The biggest move must be one item only, and not the only move in that direction
    if (moved.length < 2 || moved[0].gap === moved[1].gap) continue;

    const visual: ProblemVisual = {
      kind: 'band-graphs',
      bands: [
        { title: ago, items },
        { title: '올해', items: items.map(({ label }, i) => ({ label, percent: now[i] })) },
      ],
    };
    const intro = `${ago}과 올해에 학생들${whose(title)}을 조사하여 각각 띠그래프로 나타냈습니다.`;
    if (difficulty === 'medium') {
      const { label, before, after, low, high, gap } = pickOne(moved);
      return {
        subtopic: '두 띠그래프 비교하기',
        question: `${intro} ${label}의 백분율은 ${ago}보다 ${up ? '늘었습니다' : '줄었습니다'}. 두 백분율의 차는 몇 %인가요?`,
        visual,
        hint: '두 띠그래프에서 같은 항목의 백분율을 각각 찾아 큰 수에서 작은 수를 빼요.',
        correctAnswer: gap,
        explanations: [
          {
            title: '1단계: 같은 항목의 백분율 찾기',
            content: `${label}: ${ago} ${before}%, 올해 ${after}%`,
          },
          {
            title: '2단계: 차 구하기',
            content: `큰 수에서 작은 수를 빼요.\n${high} - ${low} = ${because(gap)} 두 백분율의 차는 ${gap}%예요.`,
          },
        ],
      };
    }
    return {
      subtopic: '두 띠그래프 비교하기',
      question: `${intro} 백분율이 가장 많이 ${grown} 항목을 찾아 두 백분율의 차를 구하면 몇 %인가요?`,
      visual,
      hint: `올해의 백분율이 ${ago}보다 ${bigger} 항목만 골라 차를 구한 다음, 차가 가장 큰 항목을 찾아보세요.`,
      correctAnswer: moved[0].gap,
      explanations: [
        {
          title: `1단계: ${grown} 항목의 차 구하기`,
          content: `${ago}보다 올해 백분율이 ${bigger} 항목만 살펴봐요.\n${moved.map((m) => `${m.label}: ${m.high} - ${m.low} = ${m.gap}`).join('\n')}`,
        },
        {
          title: '2단계: 차의 크기 비교하기',
          content: `차가 가장 큰 항목은 ${moved[0].label}${copula(moved[0].label)}.\n그래서 두 백분율의 차는 ${moved[0].gap}%예요.`,
        },
      ],
    };
  }
}

export function generateGraphsProblem(difficulty: Difficulty): Problem {
  const id = `graph_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const base = { id, topicId: 'graphs' as const, difficulty, answerType: 'number' as const };
  const type = pickOne(
    difficulty === 'easy'
      ? ['read', 'rank', 'sum', 'diff', 'times', 'pick_graph']
      : difficulty === 'medium'
        ? ['hidden', 'count', 'data', 'length', 'times', 'pick_graph', 'two_bands']
        : ['total', 'hidden_count', 'data', 'length', 'pick_graph', 'two_bands'],
  );

  if (type === 'pick_graph') return { ...base, ...pickGraph(difficulty) };
  if (type === 'two_bands') return { ...base, ...compareBands(difficulty) };

  if (type === 'data') {
    // medium: out of 20 or 50; hard: out of 40 or 200
    const { title, items } = survey();
    const { label, percent } = pickOne(items);
    const total = totalFor(percent, difficulty === 'medium' ? [20, 50] : [40, 200]);
    const count = (total * percent) / 100;
    return {
      ...base,
      subtopic: '자료를 보고 백분율 구하기',
      question: `학생 ${total}명${whose(title)}을 조사했더니 ${label} 항목이 ${count}명이었습니다. ${label} 항목은 전체의 몇 %인가요?`,
      hint: '백분율은 전체를 100으로 볼 때의 비율이에요. 먼저 항목의 수가 전체의 몇 분의 몇인지 분수로 나타내 보세요.',
      correctAnswer: percent,
      explanations: [
        {
          title: '1단계: 분수로 나타내기',
          content: `${label} 항목은 전체 ${total}명 중 ${count}명이에요.\n분수로 나타내면 ${count}/${total}${copula(`${count}/${total}`)}.`,
        },
        {
          title: '2단계: 백분율로 나타내기',
          content: `분수에 100을 곱하면 백분율이 돼요.\n${timesHundred(count, total)} = ${because(percent)} ${percent}%예요.`,
        },
      ],
    };
  }

  const graph = type === 'length' ? 'band' : pickOne(['band', 'pie'] as ('band' | 'pie')[]);
  const graphName = graph === 'band' ? '띠그래프' : '원그래프';
  const length = pickOne([10, 20]);
  const { title, items } = survey((list) =>
    type === 'times'
      ? list.some((a) => list.some((b) => a.percent > b.percent && a.percent % b.percent === 0))
      : type === 'length'
        ? list.some((i) => (length * i.percent) % 100 === 0)
        : true,
  );
  const hidden = type === 'hidden' || type === 'hidden_count' ? pickOne(items) : undefined;
  const visual: ProblemVisual = {
    kind: 'ratio-graph',
    type: graph,
    title: `${title}별 학생 수`,
    items: items.map((i) => (i === hidden ? { ...i, text: '?' } : i)),
  };
  const intro = `학생들${whose(title)}을 조사하여 나타낸 ${graphName}입니다.`;
  const read = ({ label, percent }: Item) => `${label}: ${percent}%`;
  const make = (
    subtopic: string,
    question: string,
    hint: string,
    correctAnswer: number,
    explanations: StepExplanation[],
  ): Problem => ({
    ...base,
    subtopic,
    question: `${intro} ${question}`,
    visual,
    hint,
    correctAnswer,
    explanations: explanations.map((e, i) => ({ ...e, title: `${i + 1}단계: ${e.title}` })),
  });

  // 100% minus the three captions that can still be read
  const hiddenSteps = (target: Item): StepExplanation[] => {
    const others = items.filter((i) => i !== target).map((i) => i.percent);
    const shown = 100 - target.percent;
    return [
      {
        title: '보이는 백분율 더하기',
        content: `보이는 백분율을 모두 더하면 ${others.join(' + ')} = ${shown}${copula(shown)}.`,
      },
      {
        title: '가려진 백분율 구하기',
        content: `백분율의 합계는 100%예요.\n100 - ${shown} = ${because(target.percent)} ${target.label}의 백분율은 ${target.percent}%예요.`,
      },
    ];
  };
  // A percent of an amount: "20 × 15/100 = 300/100 = 3"
  const partSteps = (
    whole: string,
    amount: number,
    percent: number,
    result: (part: number) => string,
  ): StepExplanation[] => [
    {
      title: '식 세우기',
      content: `${percent}%는 전체를 100으로 볼 때 ${percent}만큼이에요.\n그래서 ${whole}에 ${josa(`${percent}/100`, '을')} 곱해요.`,
    },
    {
      title: '계산하기',
      content: `${amount} × ${percent}/100 = ${amount * percent}/100 = ${(amount * percent) / 100}\n${result((amount * percent) / 100)}`,
    },
  ];
  const countSteps = (total: number, { label, percent }: Item) =>
    partSteps(
      `전체 학생 수 ${total}명`,
      total,
      percent,
      (count) => `${who(title, label)}은 ${count}명이에요.`,
    );

  if (type === 'read') {
    const item = pickOne(items);
    return make(
      '그래프에서 백분율 읽기',
      `${who(title, item.label)}은 전체의 몇 %인가요?`,
      // A narrow part has its name and percent in the legend, not inside the part
      `${graphName}에서 ${item.label}의 백분율을 찾아 읽어 보세요. 칸이 좁은 항목은 그래프 바깥에 이름과 백분율이 적혀 있어요.`,
      item.percent,
      [
        {
          title: '그래프 읽기',
          content: `${graphName}에서 ${josa(item.label, '을')} 찾으면 ${item.percent}%라고 적혀 있어요.`,
        },
        {
          title: '답하기',
          content: `${who(title, item.label)}은 전체의 ${item.percent}%예요.`,
        },
      ],
    );
  }

  if (type === 'rank') {
    const most = Math.random() < 0.5;
    const item = most ? items[0] : items[3];
    return make(
      '가장 많은 항목과 적은 항목',
      `학생 수가 가장 ${most ? '많은' : '적은'} 항목은 전체의 몇 %인가요?`,
      `${graphName}에서 차지하는 부분이 가장 ${most ? '넓은' : '좁은'} 항목을 찾아보세요.`,
      item.percent,
      [
        { title: '백분율 읽기', content: items.map(read).join(', ') },
        {
          title: '크기 비교하기',
          content: `백분율이 ${most ? '높을수록 학생 수가 많아요' : '낮을수록 학생 수가 적어요'}.\n백분율이 가장 ${most ? '높은' : '낮은'} 것은 ${item.label}의 ${item.percent}%예요.`,
        },
      ],
    );
  }

  if (type === 'sum' || type === 'diff') {
    const [a, b] = shuffle(items)
      .slice(0, 2)
      .sort((x, y) => y.percent - x.percent);
    const sum = type === 'sum';
    const answer = sum ? a.percent + b.percent : a.percent - b.percent;
    return make(
      '백분율의 합과 차',
      sum
        ? `${title}이 ${a.label} 또는 ${b.label}인 학생은 전체의 몇 %인가요?`
        : `두 항목 ${a.label}, ${b.label}의 백분율의 차는 몇 %인가요?`,
      sum
        ? "'또는'은 두 항목을 합친다는 뜻이에요. 먼저 두 항목의 백분율을 각각 읽어 보세요."
        : '먼저 두 항목의 백분율을 각각 읽어 보세요. 차는 큰 수에서 작은 수를 뺀 값이에요.',
      answer,
      [
        { title: '백분율 읽기', content: `${read(a)}, ${read(b)}` },
        {
          title: sum ? '더하기' : '빼기',
          content: `${sum ? "'또는'이니까 두 백분율을 더해요" : '큰 백분율에서 작은 백분율을 빼요'}.\n${a.percent} ${sum ? '+' : '-'} ${b.percent} = ${because(answer)} ${answer}%예요.`,
        },
      ],
    );
  }

  if (type === 'times') {
    const [a, b] = pickOne(
      items.flatMap((x) =>
        items
          .filter((y) => x.percent > y.percent && x.percent % y.percent === 0)
          .map((y) => [x, y]),
      ),
    );
    const answer = a.percent / b.percent;
    return make(
      '백분율이 몇 배인지 구하기',
      `${a.label}의 백분율은 ${b.label}의 백분율의 몇 배인가요?`,
      '먼저 두 항목의 백분율을 읽어 보세요. 작은 쪽을 몇 번 더하면 큰 쪽이 되는지 생각하면 돼요.',
      answer,
      [
        { title: '백분율 읽기', content: `${read(a)}, ${read(b)}` },
        {
          title: '나누기',
          content: `몇 배인지는 나눗셈으로 구해요.\n${a.percent} ÷ ${b.percent} = ${because(answer)} ${answer}배예요.`,
        },
      ],
    );
  }

  if (hidden && type === 'hidden') {
    return make(
      '가려진 항목의 백분율',
      `${hidden.label}의 백분율이 가려져 있습니다. ${who(title, hidden.label)}은 전체의 몇 %인가요?`,
      `${graphName} 전체는 100%예요. 먼저 보이는 백분율을 모두 더하면 얼마인지 구해 보세요.`,
      hidden.percent,
      hiddenSteps(hidden),
    );
  }

  if (hidden) {
    const total = totalFor(hidden.percent);
    return make(
      '가려진 항목의 수 구하기',
      `${hidden.label}의 백분율이 가려져 있습니다. 조사한 학생이 모두 ${total}명일 때 ${who(title, hidden.label)}은 몇 명인가요?`,
      `먼저 가려진 백분율부터 구해 보세요. ${graphName} 전체는 100%예요. 그다음 전체 학생 수의 그만큼이 몇 명인지 구해요.`,
      (total * hidden.percent) / 100,
      [...hiddenSteps(hidden), ...countSteps(total, hidden)],
    );
  }

  if (type === 'count') {
    const item = pickOne(items);
    const total = totalFor(item.percent, [20, 50, 100]);
    return make(
      '백분율로 항목의 수 구하기',
      `조사한 학생이 모두 ${total}명일 때 ${who(title, item.label)}은 몇 명인가요?`,
      '백분율은 전체를 100으로 볼 때의 비율이에요. 먼저 그래프에서 백분율을 읽고, 전체 학생 수의 그만큼이 몇 명인지 구해 보세요.',
      (total * item.percent) / 100,
      [{ title: '백분율 읽기', content: read(item) }, ...countSteps(total, item)],
    );
  }

  if (type === 'total') {
    const item = pickOne(items);
    const total = totalFor(item.percent);
    const count = (total * item.percent) / 100;
    // The largest share that divides both the item and 100%: 35% -> 5%, 20% -> 20%
    const unit = gcd(item.percent, 100);
    const unitCount = (count * unit) / item.percent;
    return make(
      '전체 수 구하기',
      `${who(title, item.label)}이 ${count}명일 때 조사한 학생은 모두 몇 명인가요?`,
      '전체는 100%예요. 주어진 백분율이 몇 명인지 이용해 100%가 몇 명인지 구해요.',
      total,
      [
        { title: '백분율 읽기', content: `${read(item)}, 이 ${item.percent}%가 ${count}명이에요.` },
        ...(unit === item.percent
          ? []
          : [
              {
                title: `${unit}%의 학생 수 구하기`,
                content: `${item.percent}%는 ${unit}%의 ${item.percent / unit}배예요.\n그래서 ${unit}%는 ${count} ÷ ${item.percent / unit} = ${unitCount}명이에요.`,
              },
            ]),
        {
          title: '전체 학생 수 구하기',
          content: `전체인 100%는 ${unit}%의 ${100 / unit}배예요.\n그래서 전체는 ${unitCount} × ${100 / unit} = ${total}명이에요.`,
        },
      ],
    );
  }

  const item = pickOne(items.filter((i) => (length * i.percent) % 100 === 0));
  const answer = (length * item.percent) / 100;
  return make(
    '띠그래프에서 길이 구하기',
    `이 띠그래프의 전체 길이가 ${length}cm일 때 ${item.label} 항목이 차지하는 부분의 길이는 몇 cm인가요?`,
    '띠 전체의 길이가 100%예요. 먼저 그래프에서 백분율을 읽고, 전체 길이의 그만큼이 몇 cm인지 구해 보세요.',
    answer,
    [
      { title: '백분율 읽기', content: read(item) },
      ...partSteps(
        `전체 길이 ${length}cm`,
        length,
        item.percent,
        (part) => `${item.label} 항목이 차지하는 부분의 길이는 ${part}cm예요.`,
      ),
    ],
  );
}
