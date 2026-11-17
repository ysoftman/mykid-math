import type { Difficulty, Problem, ProblemVisual, StepExplanation } from '../../types/math';
import { gcd, pickOne, randomInt, shuffle } from '../mathHelpers';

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

// A number of students that makes percent of it a whole number; 20 and 100 always do
const totalFor = (percent: number, totals = TOTALS) =>
  pickOne(totals.filter((t) => (t * percent) % 100 === 0));

interface Item {
  label: string;
  percent: number;
}

// Four different multiples of 5 that add up to 100, largest first like a textbook graph
function survey(ok: (items: Item[]) => boolean = () => true) {
  const theme = pickOne(THEMES);
  for (;;) {
    const three = [randomInt(1, 10), randomInt(1, 10), randomInt(1, 10)].map((n) => n * 5);
    const percents = [...three, 100 - three[0] - three[1] - three[2]].sort((a, b) => b - a);
    if (percents[3] < 5 || new Set(percents).size < 4) continue;
    const labels = shuffle(theme.labels);
    const items = percents.map((percent, i) => ({ label: labels[i], percent }));
    if (ok(items)) return { title: theme.title, items };
  }
}

export function generateGraphsProblem(difficulty: Difficulty): Problem {
  const id = `graph_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const base = { id, topicId: 'graphs' as const, difficulty, answerType: 'number' as const };
  const type = pickOne(
    difficulty === 'easy'
      ? ['read', 'rank', 'sum', 'diff', 'times']
      : difficulty === 'medium'
        ? ['hidden', 'count', 'data', 'length', 'times']
        : ['total', 'hidden_count', 'data', 'length'],
  );

  if (type === 'data') {
    // medium: out of 20 or 50; hard: out of 40 or 200
    const { title, items } = survey();
    const { label, percent } = pickOne(items);
    const total = totalFor(percent, difficulty === 'medium' ? [20, 50] : [40, 200]);
    const count = (total * percent) / 100;
    return {
      ...base,
      subtopic: '자료를 보고 백분율 구하기',
      question: `학생 ${total}명의 ${title}을 조사했더니 ${label} 항목이 ${count}명이었습니다. ${label} 항목은 전체의 몇 %인가요?`,
      hint: '백분율은 (항목의 수) ÷ (전체 수) × 100으로 구해요.',
      correctAnswer: percent,
      explanations: [
        {
          title: '1단계: 식 세우기',
          content: `(${label}인 학생 수) ÷ (전체 학생 수) × 100 = ${count} ÷ ${total} × 100`,
        },
        {
          title: '2단계: 계산하기',
          content: `${count}/${total} × 100 = ${percent}이므로 ${percent}%예요.`,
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
  const intro = `학생들의 ${title}을 조사하여 나타낸 ${graphName}입니다.`;
  const who = (label: string) => `${title}이 ${label}인 학생`;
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
  const hiddenStep = (target: Item): StepExplanation => {
    const others = items.filter((i) => i !== target).map((i) => i.percent);
    return {
      title: '가려진 백분율 구하기',
      content: `백분율의 합계는 100%이므로 100 - (${others.join(' + ')}) = ${target.percent}, ${target.label}의 백분율은 ${target.percent}%예요.`,
    };
  };
  const countStep = (total: number, { label, percent }: Item): StepExplanation => ({
    title: '학생 수 구하기',
    content: `(전체 학생 수) × (백분율)/100이므로 ${total} × ${percent}/100 = ${(total * percent) / 100}, ${label}인 학생은 ${(total * percent) / 100}명이에요.`,
  });

  if (type === 'read') {
    const item = pickOne(items);
    return make(
      '그래프에서 백분율 읽기',
      `${who(item.label)}은 전체의 몇 %인가요?`,
      `${graphName}에서 ${item.label} 칸에 적힌 백분율을 찾아보세요.`,
      item.percent,
      [
        {
          title: '그래프 읽기',
          content: `${graphName}에서 ${item.label} 칸을 찾으면 ${item.percent}%라고 적혀 있어요.`,
        },
      ],
    );
  }

  if (type === 'rank') {
    const most = Math.random() < 0.5;
    const item = most ? items[0] : items[3];
    return make(
      '가장 많은 항목과 적은 항목',
      `가장 ${most ? '많은' : '적은'} 학생이 고른 항목은 전체의 몇 %인가요?`,
      `${graphName}에서 차지하는 부분이 가장 ${most ? '넓은' : '좁은'} 항목을 찾아보세요.`,
      item.percent,
      [
        { title: '백분율 읽기', content: items.map(read).join(', ') },
        {
          title: '크기 비교하기',
          content: `백분율이 가장 ${most ? '높은' : '낮은'} 항목은 ${item.label}이고 ${item.percent}%예요.`,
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
      `두 항목의 백분율을 읽은 다음 ${sum ? '더해요' : '큰 쪽에서 작은 쪽을 빼요'}.`,
      answer,
      [
        { title: '백분율 읽기', content: `${read(a)}, ${read(b)}` },
        {
          title: sum ? '더하기' : '빼기',
          content: `${a.percent} ${sum ? '+' : '-'} ${b.percent} = ${answer}이므로 ${answer}%예요.`,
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
      '두 항목의 백분율을 읽은 다음 큰 쪽을 작은 쪽으로 나누어요.',
      answer,
      [
        { title: '백분율 읽기', content: `${read(a)}, ${read(b)}` },
        {
          title: '나누기',
          content: `${a.percent} ÷ ${b.percent} = ${answer}이므로 ${answer}배예요.`,
        },
      ],
    );
  }

  if (hidden && type === 'hidden') {
    return make(
      '가려진 항목의 백분율',
      `${hidden.label}의 백분율이 가려져 있습니다. ${who(hidden.label)}은 전체의 몇 %인가요?`,
      '백분율의 합계는 항상 100%예요. 100%에서 나머지 항목의 백분율을 모두 빼요.',
      hidden.percent,
      [hiddenStep(hidden)],
    );
  }

  if (hidden) {
    const total = totalFor(hidden.percent);
    return make(
      '가려진 항목의 수 구하기',
      `${hidden.label}의 백분율이 가려져 있습니다. 조사한 학생이 모두 ${total}명일 때 ${who(hidden.label)}은 몇 명인가요?`,
      '먼저 100%에서 나머지 백분율을 빼서 가려진 백분율을 구하고, 전체 학생 수에 그 비율을 곱해요.',
      (total * hidden.percent) / 100,
      [hiddenStep(hidden), countStep(total, hidden)],
    );
  }

  if (type === 'count') {
    const item = pickOne(items);
    const total = totalFor(item.percent, [20, 50, 100]);
    return make(
      '백분율로 항목의 수 구하기',
      `조사한 학생이 모두 ${total}명일 때 ${who(item.label)}은 몇 명인가요?`,
      '(항목의 수) = (전체 수) × (백분율)/100이에요.',
      (total * item.percent) / 100,
      [{ title: '백분율 읽기', content: read(item) }, countStep(total, item)],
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
      `${who(item.label)}이 ${count}명일 때 조사한 학생은 모두 몇 명인가요?`,
      '전체는 100%예요. 주어진 백분율이 몇 명인지 이용해 100%가 몇 명인지 구해요.',
      total,
      [
        { title: '백분율 읽기', content: `${read(item)}, 이 ${item.percent}%가 ${count}명이에요.` },
        ...(unit === item.percent
          ? []
          : [
              {
                title: `${unit}%의 학생 수 구하기`,
                content: `${item.percent}%는 ${unit}%의 ${item.percent / unit}배이므로 ${unit}%는 ${count} ÷ ${item.percent / unit} = ${unitCount}, ${unitCount}명이에요.`,
              },
            ]),
        {
          title: '전체 학생 수 구하기',
          content: `100%는 ${unit}%의 ${100 / unit}배이므로 ${unitCount} × ${100 / unit} = ${total}, 전체는 ${total}명이에요.`,
        },
      ],
    );
  }

  const item = pickOne(items.filter((i) => (length * i.percent) % 100 === 0));
  const answer = (length * item.percent) / 100;
  return make(
    '띠그래프에서 길이 구하기',
    `이 띠그래프의 전체 길이가 ${length}cm일 때 ${item.label} 항목이 차지하는 부분의 길이는 몇 cm인가요?`,
    '띠그래프에서 각 항목의 길이는 (전체 길이) × (백분율)/100이에요.',
    answer,
    [
      { title: '백분율 읽기', content: read(item) },
      {
        title: '길이 구하기',
        content: `${length} × ${item.percent}/100 = ${answer}이므로 ${answer}cm예요.`,
      },
    ],
  );
}
