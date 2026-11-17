import type { Difficulty, Problem, StepExplanation } from '../../types/math';
import { josa, pickOne, randomInt, shuffle } from '../mathHelpers';

// △ = □ × m + c covers every rule: × m (c = 0), + c or - c (m = 1) and two-step rules such as □ × 2 + 1
export interface Rule {
  m: number;
  c: number;
}

export const applyRule = (r: Rule, x: number) => x * r.m + r.c;
const tail = (c: number) => (c > 0 ? ` + ${c}` : c < 0 ? ` - ${-c}` : '');
// "7 × 4", "□ + 3", "□ × 2 + 1"
export const ruleExpr = (r: Rule, v: string | number) =>
  `${v}${r.m === 1 ? '' : ` × ${r.m}`}${tail(r.c)}`;
// "△ ÷ 4", "△ - 3", "(△ - 1) ÷ 2"
const inverseExpr = (r: Rule, v: string) =>
  r.m === 1 ? `${v}${tail(-r.c)}` : r.c === 0 ? `${v} ÷ ${r.m}` : `(${v}${tail(-r.c)}) ÷ ${r.m}`;
// Equations that undo the rule one step at a time: "21 - 1 = 20, 20 ÷ 2 = 10"
const undo = (r: Rule, y: number) =>
  [
    r.c !== 0 && `${y}${tail(-r.c)} = ${y - r.c}`,
    r.m !== 1 && `${y - r.c} ÷ ${r.m} = ${(y - r.c) / r.m}`,
  ]
    .filter(Boolean)
    .join(', ');

const VOWEL_FORM = { 과: '와', 을: '를', 이: '가', 은: '는' } as const;
// Particle after a word or symbol; □ and △ are read 네모 and 세모, so they take the vowel form
const p = (word: string, particle: keyof typeof VOWEL_FORM) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return `${word}${code >= 0 && code % 28 ? particle : VOWEL_FORM[particle]}`;
};

// Two quantities where y = rule(x). forward asks for y from x, backward asks for x from y.
interface Scenario {
  x: string;
  xUnit: string;
  y: string;
  yUnit: string;
  rule: Rule;
  start: number; // first x of a table
  range: [number, number]; // x values asked about in a sentence
  fact: string;
  forward: (x: number) => string;
  backward: (y: number) => string;
}

// [owner, its counter, parts per owner, part, its counter]
const COUNTS: [string, string, number, string, string][] = [
  ['자동차', '대', 4, '바퀴', '개'],
  ['두발자전거', '대', 2, '바퀴', '개'],
  ['세발자전거', '대', 3, '바퀴', '개'],
  ['문어', '마리', 8, '다리', '개'],
  ['개미', '마리', 6, '다리', '개'],
  ['꽃', '송이', 5, '꽃잎', '장'],
  ['탁자', '개', 4, '의자', '개'],
];

function counting(): Scenario {
  const [owner, unit, k, part, partUnit] = pickOne(COUNTS);
  return {
    x: `${owner} 수`,
    xUnit: unit,
    y: `${part} 수`,
    yUnit: partUnit,
    rule: { m: k, c: 0 },
    start: 1,
    range: [2, 9],
    fact: `${owner} 한 ${unit}에는 ${p(part, '이')} ${k}${partUnit} 있습니다.`,
    forward: (x) => `${p(owner, '이')} ${x}${unit}이면 ${p(part, '은')} 모두 몇 ${partUnit}인가요?`,
    backward: (y) =>
      `${p(part, '이')} 모두 ${y}${partUnit}이면 ${p(owner, '은')} 몇 ${unit}인가요?`,
  };
}

function buying(): Scenario {
  const item = pickOne(['지우개', '사탕', '풍선', '구슬']);
  const k = pickOne([10, 20]);
  return {
    x: `${item} 수`,
    xUnit: '개',
    y: '값',
    yUnit: '원',
    rule: { m: k, c: 0 },
    start: 1,
    range: [2, 9],
    fact: `${item} 한 개의 값은 ${k}원입니다.`,
    forward: (x) => `${p(item, '을')} ${x}개 사면 값은 모두 몇 원인가요?`,
    backward: (y) => `${item} 값으로 모두 ${y}원을 냈다면 ${p(item, '을')} 몇 개 샀나요?`,
  };
}

function moving(): Scenario {
  const [who, k] = pickOne<[string, number]>([
    ['자전거', 10],
    ['배', 20],
  ]);
  return {
    x: '걸린 시간',
    xUnit: '시간',
    y: '간 거리',
    yUnit: 'km',
    rule: { m: k, c: 0 },
    start: 1,
    range: [2, 9],
    fact: `${p(who, '이')} 한 시간에 ${k}km씩 일정한 빠르기로 갑니다.`,
    forward: (x) => `${x}시간 동안 간 거리는 몇 km인가요?`,
    backward: (y) => `${y}km를 가는 데 걸린 시간은 몇 시간인가요?`,
  };
}

function ages(): Scenario {
  const older = pickOne(['형', '누나', '언니', '오빠']);
  const c = randomInt(2, 5);
  return {
    x: '동생의 나이',
    xUnit: '살',
    y: `${older}의 나이`,
    yUnit: '살',
    rule: { m: 1, c },
    start: randomInt(5, 8),
    range: [6, 12],
    fact: `${p(older, '은')} 동생보다 ${c}살 많습니다.`,
    forward: (x) => `동생이 ${x}살일 때 ${p(older, '은')} 몇 살인가요?`,
    backward: (y) => `${p(older, '이')} ${y}살일 때 동생은 몇 살인가요?`,
  };
}

// Hours ahead of Seoul all year round; every time asked about stays between 오후 1시 and 오후 11시
function cities(): Scenario {
  const [city, c] = pickOne<[string, number]>([
    ['베이징', -1],
    ['싱가포르', -1],
    ['방콕', -2],
    ['하노이', -2],
    ['괌', 1],
  ]);
  return {
    x: '서울의 오후 시각',
    xUnit: '시',
    y: `${city}의 오후 시각`,
    yUnit: '시',
    rule: { m: 1, c },
    start: randomInt(3, 4),
    range: [3, 9],
    fact: `${city}의 시각은 서울의 시각보다 ${Math.abs(c)}시간 ${c > 0 ? '빠릅니다' : '느립니다'}.`,
    forward: (x) => `서울이 오후 ${x}시일 때 ${p(city, '은')} 오후 몇 시인가요?`,
    backward: (y) => `${p(city, '이')} 오후 ${y}시일 때 서울은 오후 몇 시인가요?`,
  };
}

// Cutting a log: pieces = cuts + 1, or the other way round cuts = pieces - 1
function logs(): Scenario {
  const fact = '통나무를 한 번 자르면 2도막, 두 번 자르면 3도막이 됩니다.';
  const pieces = (cuts: number) => `통나무를 ${cuts}번 자르면 몇 도막이 되나요?`;
  const cuts = (n: number) => `통나무를 ${n}도막으로 자르려면 몇 번 잘라야 하나요?`;
  const [x, xUnit, y, yUnit] = ['자른 횟수', '번', '도막 수', '도막'];
  return Math.random() < 0.5
    ? {
        x,
        xUnit,
        y,
        yUnit,
        rule: { m: 1, c: 1 },
        start: 1,
        range: [3, 9],
        fact,
        forward: pieces,
        backward: cuts,
      }
    : {
        x: y,
        xUnit: yUnit,
        y: x,
        yUnit: xUnit,
        rule: { m: 1, c: -1 },
        start: 2,
        range: [4, 10],
        fact,
        forward: cuts,
        backward: pieces,
      };
}

const ONE_STEP = [counting, counting, buying, moving, ages, cities, logs];

// Shapes joined in a row share one matchstick, so each new shape adds one fewer than its sides
function sticks(): Scenario {
  const [shape, m] = pickOne<[string, number]>([
    ['삼각형', 2],
    ['정사각형', 3],
    ['정오각형', 4],
    ['정육각형', 5],
  ]);
  return {
    x: `${shape} 수`,
    xUnit: '개',
    y: '성냥개비 수',
    yUnit: '개',
    rule: { m, c: 1 },
    start: 1,
    range: [8, 12],
    fact: `성냥개비로 ${p(shape, '을')} 한 줄로 이어 붙여 만들고 있습니다.`,
    forward: (x) => `${p(shape, '을')} ${x}개 만들려면 성냥개비는 몇 개 필요한가요?`,
    backward: (y) => `성냥개비 ${y}개로 만들 수 있는 ${p(shape, '은')} 몇 개인가요?`,
  };
}

function tables(): Scenario {
  return {
    x: '탁자 수',
    xUnit: '개',
    y: '의자 수',
    yUnit: '개',
    rule: { m: 2, c: 2 },
    start: 1,
    range: [8, 12],
    fact: '탁자를 한 줄로 이어 붙이고 둘레에 의자를 놓고 있습니다.',
    forward: (x) => `탁자를 ${x}개 이어 붙이면 의자를 몇 개 놓을 수 있나요?`,
    backward: (y) => `의자를 ${y}개 놓으려면 탁자를 몇 개 이어 붙여야 하나요?`,
  };
}

function sequence(): Scenario {
  return {
    x: '순서',
    xUnit: '번째',
    y: '수',
    yUnit: '',
    rule: { m: randomInt(2, 5), c: randomInt(1, 4) },
    start: 1,
    range: [8, 12],
    fact: '수를 규칙에 따라 늘어놓았습니다.',
    forward: (x) => `${x}번째 수는 얼마인가요?`,
    backward: (y) => `${josa(y, '은')} 몇 번째 수인가요?`,
  };
}

const TWO_STEP = [sticks, sticks, tables, sequence];

// A table told in one sentence: "자동차 수가 1, 2, 3, 4대일 때 바퀴 수는 차례로 4, 8, 12, ?개입니다."
const tableText = (s: Scenario, xs: (number | string)[], ys: (number | string)[]) =>
  `${p(s.x, '이')} ${xs.join(', ')}${s.xUnit}일 때 ${p(s.y, '은')} 차례로 ${ys.join(', ')}${s.yUnit}입니다.`;

const describe = (s: Scenario, r: Rule) =>
  r.c === 0
    ? `${p(s.y, '은')} ${s.x}의 ${r.m}배예요.`
    : r.m === 1
      ? `${p(s.y, '은')} ${s.x}보다 항상 ${Math.abs(r.c)}만큼 ${r.c > 0 ? '커요' : '작아요'}.`
      : `${p(s.x, '이')} 1씩 커질 때 ${p(s.y, '은')} ${r.m}씩 커지고, ${p(s.x, '이')} 1일 때 ${p(s.y, '은')} ${r.m + r.c}입니다. 그래서 ${s.x}에 ${josa(r.m, '을')} 곱하고 ${josa(r.c, '을')} 더하면 ${p(s.y, '이')} 돼요.`;

// Steps from the rule to the answer; value is x when forward and y otherwise
function solve(s: Scenario, value: number, forward: boolean): StepExplanation[] {
  const r = s.rule;
  const formula = `(${s.y}) = ${ruleExpr(r, `(${s.x})`)}`;
  return [
    { title: '1단계: 대응 관계 찾기', content: describe(s, r) },
    {
      title: '2단계: 식으로 나타내기',
      content: forward ? formula : `${formula}이므로 (${s.x}) = ${inverseExpr(r, `(${s.y})`)}`,
    },
    {
      title: '3단계: 계산하기',
      content: forward ? `${ruleExpr(r, value)} = ${applyRule(r, value)}` : undo(r, value),
    },
    {
      title: '답',
      content: forward ? `${applyRule(r, value)}${s.yUnit}` : `${(value - r.c) / r.m}${s.xUnit}`,
    },
  ];
}

const TABLE_HINT =
  '같은 순서끼리 짝 지어진 두 수를 비교해 보세요. 곱했는지, 더했는지, 뺐는지 규칙을 찾으면 돼요.';
const INVERSE = { '×': '÷', '÷': '×', '+': '-', '-': '+' } as const;
const OPS = ['×', '÷', '+', '-'] as const;

const TYPES = {
  easy: ['table_fill', 'table_fill', 'find_rule', 'word'],
  medium: ['pick_formula', 'use_formula', 'table_back', 'word_back'],
  hard: ['arrange', 'arrange_back', 'pick_formula', 'use_formula'],
} as const;

export function generatePatternsProblem(difficulty: Difficulty): Problem {
  const id = `pt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'patterns' as const, difficulty, answerType: 'number' as const };

  if (type === 'use_formula') {
    const hard = difficulty === 'hard';
    const k = randomInt(2, 9);
    const r: Rule = hard
      ? { m: randomInt(2, 5), c: pickOne([1, 2, 3, 4, 5, -1, -2]) }
      : pickOne([
          { m: k, c: 0 },
          { m: 1, c: k },
          { m: 1, c: -k },
        ]);
    // x stays above what is subtracted so △ is a natural number
    const x = randomInt(2, 10) + (r.m === 1 && r.c < 0 ? -r.c : 0);
    const y = applyRule(r, x);
    const forward = Math.random() < (hard ? 0.5 : 0.3);
    return {
      ...base,
      subtopic: '식을 이용해 값 구하기',
      question: `□와 △ 사이의 대응 관계를 식으로 나타내면 △ = ${ruleExpr(r, '□')}입니다. ${
        forward ? `□가 ${x}일 때 △는` : `△가 ${y}일 때 □는`
      } 얼마인가요?`,
      hint: forward
        ? '식의 □ 자리에 수를 넣고 계산해 보세요.'
        : '△ 자리에 수를 넣고, 계산 순서를 거꾸로 되짚어 □를 구해 보세요.',
      correctAnswer: forward ? y : x,
      explanations: forward
        ? [
            {
              title: '1단계: 식에 수 넣기',
              content: `□ 자리에 ${josa(x, '을')} 넣으면 △ = ${ruleExpr(r, x)}`,
            },
            { title: '2단계: 계산하기', content: `${ruleExpr(r, x)} = ${y}` },
            { title: '답', content: `△ = ${y}` },
          ]
        : [
            {
              title: '1단계: 식에 수 넣기',
              content: `△ 자리에 ${josa(y, '을')} 넣으면 ${ruleExpr(r, '□')} = ${y}`,
            },
            { title: '2단계: 거꾸로 계산하기', content: undo(r, y) },
            { title: '답', content: `□ = ${x}` },
          ],
    };
  }

  let s = pickOne(difficulty === 'hard' ? TWO_STEP : ONE_STEP)();
  // easy keeps to × and + rules; ± 1 is left out of formula choices, where × 1 and ÷ 1 would mean the same
  while (
    (difficulty === 'easy' && s.rule.c < 0) ||
    (type === 'pick_formula' && Math.abs(s.rule.c) === 1 && s.rule.m === 1)
  ) {
    s = pickOne(ONE_STEP)();
  }
  const r = s.rule;

  if (type === 'word' || type === 'word_back') {
    const forward = type === 'word';
    const x = randomInt(...s.range);
    return {
      ...base,
      subtopic: '생활 속 대응 관계',
      question: `${s.fact} ${forward ? s.forward(x) : s.backward(applyRule(r, x))}`,
      hint: forward
        ? `${p(s.x, '이')} 변할 때 ${p(s.y, '이')} 어떻게 변하는지 생각해 식을 세워 보세요.`
        : `${p(s.x, '과')} ${s.y} 사이의 대응 관계를 식으로 나타낸 다음 거꾸로 계산해 보세요.`,
      correctAnswer: forward ? applyRule(r, x) : x,
      explanations: solve(s, forward ? x : applyRule(r, x), forward),
    };
  }

  if (type === 'arrange' || type === 'arrange_back') {
    const forward = type === 'arrange';
    const xs = [1, 2, 3, 4];
    const x = forward ? pickOne([10, 15, 20]) : randomInt(...s.range);
    return {
      ...base,
      subtopic: '배열 규칙',
      question: `${s.fact} ${tableText(
        s,
        xs,
        xs.map((v) => applyRule(r, v)),
      )} ${forward ? s.forward(x) : s.backward(applyRule(r, x))}`,
      hint: `${p(s.x, '이')} 1씩 커질 때 ${p(s.y, '이')} 얼마씩 커지는지 먼저 찾고, ${p(s.x, '이')} 1일 때의 값과 비교해 식을 세워 보세요.`,
      correctAnswer: forward ? applyRule(r, x) : x,
      explanations: solve(s, forward ? x : applyRule(r, x), forward),
    };
  }

  if (type === 'table_fill' || type === 'table_back') {
    // table_fill hides a y under consecutive xs; table_back hides an x, with uneven gaps so it cannot be read off the x row
    const forward = type === 'table_fill';
    const gaps = forward ? [1, 1, 1] : shuffle([1, 2, 3]);
    const xs = [s.start];
    for (const g of gaps) xs.push(xs[xs.length - 1] + g);
    const ys = xs.map((v) => applyRule(r, v));
    const blank = randomInt(1, 3);
    const hide = (values: number[]) => values.map((v, i) => (i === blank ? '?' : v));
    return {
      ...base,
      subtopic: '대응표 채우기',
      question: `${
        forward ? tableText(s, xs, hide(ys)) : tableText(s, hide(xs), ys)
      } ?에 알맞은 수를 구하세요.`,
      hint: TABLE_HINT,
      correctAnswer: forward ? ys[blank] : xs[blank],
      explanations: solve(s, forward ? xs[blank] : ys[blank], forward),
    };
  }

  const xs = [0, 1, 2, 3].map((i) => s.start + i);
  const ys = xs.map((v) => applyRule(r, v));
  const twoStep = r.m !== 1 && r.c !== 0;
  const k = r.c === 0 ? r.m : Math.abs(r.c);

  if (type === 'find_rule') {
    const times = r.c === 0;
    return {
      ...base,
      subtopic: '대응 관계 찾기',
      question: `${tableText(s, xs, ys)} ${
        times
          ? `${p(s.y, '은')} ${s.x}의 몇 배인가요?`
          : `${p(s.y, '과')} ${s.x}의 차는 항상 얼마인가요?`
      }`,
      hint: TABLE_HINT,
      correctAnswer: k,
      explanations: [
        {
          title: '1단계: 짝 지어진 수 비교하기',
          content: [0, 1, 2]
            .map((i) => (times ? `${ys[i]} ÷ ${xs[i]} = ${k}` : `${ys[i]} - ${xs[i]} = ${k}`))
            .join(', '),
        },
        { title: '2단계: 대응 관계 말하기', content: describe(s, r) },
        { title: '답', content: times ? `${k}배` : `${k}` },
      ],
    };
  }

  // pick_formula. One step: the four choices are one form each of × k, ÷ k, + k and - k, which never mean the same.
  // Two steps: the wrong choices fit the first pair of the table at most.
  const op = r.c === 0 ? '×' : r.c > 0 ? '+' : '-';
  const ops = shuffle([...OPS]);
  const rules = shuffle([
    r,
    { m: r.m + r.c, c: 0 },
    { m: 1, c: r.m + r.c },
    { m: r.m + 1, c: r.c },
  ]);
  const options = twoStep
    ? rules.map((o) => `△ = ${ruleExpr(o, '□')}`)
    : ops.map((o) => (Math.random() < 0.5 ? `△ = □ ${o} ${k}` : `□ = △ ${INVERSE[o]} ${k}`));
  const answer = (twoStep ? rules.indexOf(r) : ops.indexOf(op)) + 1;
  const last = xs.length - 1;
  return {
    ...base,
    subtopic: '대응 관계를 식으로 나타내기',
    question: `${twoStep ? `${s.fact} ` : ''}${tableText(s, xs, ys)} ${p(s.x, '을')} □, ${p(s.y, '을')} △라고 할 때, 두 양 사이의 대응 관계를 식으로 바르게 나타낸 것은 몇 번인가요? ${options
      .map((o, i) => `${'①②③④'[i]} ${o}`)
      .join(', ')}`,
    hint: '표의 수를 식의 □와 △ 자리에 넣어 보세요. 모든 짝에서 맞는 식이 정답이에요.',
    correctAnswer: answer,
    explanations: [
      { title: '1단계: 대응 관계 찾기', content: describe(s, r) },
      {
        title: '2단계: 식으로 나타내기',
        content: `${p(s.x, '을')} □, ${p(s.y, '을')} △로 나타내면 △ = ${ruleExpr(r, '□')}${
          twoStep ? '' : ` 또는 □ = ${inverseExpr(r, '△')}`
        }입니다.`,
      },
      {
        title: '3단계: 표에서 확인하기',
        content: `□가 ${xs[last]}일 때 ${ruleExpr(r, xs[last])} = ${ys[last]}`,
      },
      { title: '답', content: `${answer}번` },
    ],
  };
}
