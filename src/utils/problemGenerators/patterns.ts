import type { Difficulty, Problem, StepExplanation } from '../../types/math';
import { copula, josa, pickOne, randomInt, shuffle, since } from '../mathHelpers';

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
// Why each of those equations is the right one: "2를 곱해서 20이 되었으니 20을 2로 나눠요."
function undoWords(r: Rule, y: number) {
  const k = Math.abs(r.c);
  if (r.c === 0) {
    return `${josa(r.m, '을')} 곱해서 ${josa(y, '이')} 되었으니 ${josa(y, '을')} ${josa(r.m, '으로')} 나눠요.`;
  }
  if (r.m === 1) {
    return r.c > 0
      ? `${josa(k, '을')} 더해서 ${josa(y, '이')} 되었으니 ${y}에서 ${josa(k, '을')} 빼요.`
      : `${josa(k, '을')} 빼서 ${josa(y, '이')} 되었으니 ${y}에 ${josa(k, '을')} 더해요.`;
  }
  return r.c > 0
    ? `나중에 더한 ${josa(k, '을')} 먼저 빼고, 곱한 ${josa(r.m, '으로')} 나눠요.`
    : `나중에 뺀 ${josa(k, '을')} 먼저 더하고, 곱한 ${josa(r.m, '으로')} 나눠요.`;
}
// "20 × 2 = 40, 40 + 2 = 42": the multiplication first, then what is added or taken away
const apply = (r: Rule, x: number) =>
  [
    r.m !== 1 && `${x} × ${r.m} = ${x * r.m}`,
    r.c !== 0 && `${x * r.m}${tail(r.c)} = ${x * r.m + r.c}`,
  ]
    .filter(Boolean)
    .join(', ');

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
    fact: `${owner} 한 ${unit}에는 ${josa(part, '이')} ${k}${partUnit} 있습니다.`,
    forward: (x) =>
      `${josa(owner, '이')} ${x}${unit}이면 ${josa(part, '은')} 모두 몇 ${partUnit}인가요?`,
    backward: (y) =>
      `${josa(part, '이')} 모두 ${y}${partUnit}이면 ${josa(owner, '은')} 몇 ${unit}인가요?`,
  };
}

// Prices in round hundreds would pass 200 from the third item on, so tens come from packs instead
function packing(): Scenario {
  const [item, pack] = pickOne([
    ['지우개', '상자'],
    ['사탕', '봉지'],
    ['풍선', '봉지'],
    ['구슬', '봉지'],
  ]);
  const k = pickOne([10, 20]);
  return {
    x: `${pack} 수`,
    xUnit: pack,
    y: `${item} 수`,
    yUnit: '개',
    rule: { m: k, c: 0 },
    start: 1,
    range: [2, 9],
    fact: `${josa(item, '이')} 한 ${pack}에 ${k}개씩 들어 있습니다.`,
    forward: (x) => `${x}${pack}에 들어 있는 ${josa(item, '은')} 모두 몇 개인가요?`,
    backward: (y) => `${josa(item, '이')} 모두 ${y}개이면 몇 ${pack}인가요?`,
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
    fact: `${josa(who, '이')} 한 시간에 ${k}km씩 일정한 빠르기로 갑니다.`,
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
    fact: `${josa(older, '은')} 동생보다 ${c}살 많습니다.`,
    forward: (x) => `동생이 ${x}살일 때 ${josa(older, '은')} 몇 살인가요?`,
    backward: (y) => `${josa(older, '이')} ${y}살일 때 동생은 몇 살인가요?`,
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
    forward: (x) => `서울이 오후 ${x}시일 때 ${josa(city, '은')} 오후 몇 시인가요?`,
    backward: (y) => `${josa(city, '이')} 오후 ${y}시일 때 서울은 오후 몇 시인가요?`,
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

const ONE_STEP = [counting, counting, packing, moving, ages, cities, logs];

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
    fact: `성냥개비로 ${josa(shape, '을')} 한 줄로 이어 붙여 만들고 있습니다.`,
    forward: (x) => `${josa(shape, '을')} ${x}개 만들려면 성냥개비는 몇 개 필요한가요?`,
    backward: (y) => `성냥개비 ${y}개로 만들 수 있는 ${josa(shape, '은')} 몇 개인가요?`,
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
  `${josa(s.x, '이')} ${xs.join(', ')}${s.xUnit}일 때 ${josa(s.y, '은')} 차례로 ${ys.join(', ')}${s.yUnit}입니다.`;

// The rule in words. A rule with two calculations is told the way it is calculated.
const describe = (s: Scenario, r: Rule) =>
  r.c === 0
    ? `${josa(s.y, '은')} ${s.x}의 ${r.m}배예요.`
    : r.m === 1
      ? `${josa(s.y, '은')} ${s.x}보다 항상 ${Math.abs(r.c)}만큼 ${r.c > 0 ? '커요' : '작아요'}.`
      : `${s.x}에 ${josa(r.m, '을')} 곱하고 ${josa(Math.abs(r.c), '을')} ${r.c > 0 ? '더하면' : '빼면'} ${josa(s.y, '이')} 돼요.`;

type Pairs = [x: number, y: number][];

// How the rule shows in the pairs of a table. A rule with two calculations is found in two steps:
// how much y grows, then how far it is from x times that number.
function findRule(s: Scenario, pairs: Pairs = []): StepExplanation[] {
  const r = s.rule;
  if (r.m !== 1 && r.c !== 0 && pairs.length > 0) {
    const ys = pairs.map(([, y]) => y);
    const products = pairs.map(([x]) => x * r.m);
    return [
      {
        title: '1단계: 늘어나는 수 찾기',
        content: `${josa(s.x, '이')} 1씩 커질 때 ${josa(s.y, '은')} ${josa(ys.join(', '), '으로')} ${r.m}씩 커져요.`,
      },
      {
        title: '2단계: 곱한 수와 비교하기',
        content: `${s.x}에 ${josa(r.m, '을')} 곱하면 ${products.join(', ')}${copula(products[products.length - 1])}.\n${josa(s.y, '은')} 이보다 항상 ${Math.abs(r.c)}만큼 ${r.c > 0 ? '커요' : '작아요'}.`,
      },
    ];
  }
  // Two pairs of the table are enough to show a rule with one calculation
  const seen = pairs.slice(0, 2).map(([x, y]) => `${ruleExpr(r, x)} = ${y}`);
  const last = pairs[Math.min(pairs.length, 2) - 1]?.[1];
  return [
    {
      title: '1단계: 대응 관계 찾기',
      content: `${seen.length > 0 ? `짝 지어진 두 수를 비교하면 ${seen.join(', ')}${copula(last)}.\n` : ''}${describe(s, r)}`,
    },
  ];
}

// Steps from the rule to the answer; value is x when forward and y otherwise
function solve(s: Scenario, value: number, forward: boolean, pairs?: Pairs): StepExplanation[] {
  const r = s.rule;
  const found = findRule(s, pairs);
  const formula = `(${s.y}) = ${ruleExpr(r, `(${s.x})`)}`;
  const rest: [string, string][] = forward
    ? [
        ['식으로 나타내기', formula],
        ['계산하기', `${s.x} ${josa(value, '을')} 식에 넣어요.\n${apply(r, value)}`],
      ]
    : [
        ['식으로 나타내기', formula],
        [
          '식에 수 넣기',
          `${josa(s.y, '이')} ${since(value)} ${ruleExpr(r, `(${s.x})`)} = ${value}`,
        ],
        ['거꾸로 계산하기', `${undoWords(r, value)}\n${undo(r, value)}`],
      ];
  return [
    ...found,
    ...rest.map(([title, content], i) => ({
      title: `${found.length + i + 1}단계: ${title}`,
      content,
    })),
    {
      title: '답',
      content: forward ? `${applyRule(r, value)}${s.yUnit}` : `${(value - r.c) / r.m}${s.xUnit}`,
    },
  ];
}

// Whether the numbers left in a row, once the one at blank is hidden, go up by the same amount per place.
// "1, 3, ?, 7" would look as if 5 were missing whatever the other row says.
function evenlySpaced(gaps: number[], blank: number) {
  const at = [0];
  for (const g of gaps) at.push(at[at.length - 1] + g);
  const [a, b, c] = [0, 1, 2, 3].filter((i) => i !== blank);
  return (at[b] - at[a]) * (c - b) === (at[c] - at[b]) * (b - a);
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
            {
              title: '2단계: 계산하기',
              content: `${hard ? '곱셈을 먼저 계산해요.\n' : ''}${apply(r, x)}`,
            },
            { title: '답', content: `△ = ${y}` },
          ]
        : [
            {
              title: '1단계: 식에 수 넣기',
              content: `△ 자리에 ${josa(y, '을')} 넣으면 ${ruleExpr(r, '□')} = ${y}`,
            },
            { title: '2단계: 거꾸로 계산하기', content: `${undoWords(r, y)}\n${undo(r, y)}` },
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
        ? `${josa(s.x, '이')} 변할 때 ${josa(s.y, '이')} 어떻게 변하는지 생각해 식을 세워 보세요.`
        : `${josa(s.x, '과')} ${s.y} 사이의 대응 관계를 식으로 나타낸 다음 거꾸로 계산해 보세요.`,
      correctAnswer: forward ? applyRule(r, x) : x,
      explanations: solve(s, forward ? x : applyRule(r, x), forward),
    };
  }

  if (type === 'arrange' || type === 'arrange_back') {
    const forward = type === 'arrange';
    const xs = [1, 2, 3, 4];
    const pairs = xs.map((v): [number, number] => [v, applyRule(r, v)]);
    const x = forward ? pickOne([10, 15, 20]) : randomInt(...s.range);
    return {
      ...base,
      subtopic: '배열 규칙',
      question: `${s.fact} ${tableText(
        s,
        xs,
        xs.map((v) => applyRule(r, v)),
      )} ${forward ? s.forward(x) : s.backward(applyRule(r, x))}`,
      hint: `${josa(s.x, '이')} 1씩 커질 때 ${josa(s.y, '이')} 얼마씩 커지는지 먼저 찾아보세요. 그다음 그 수를 ${s.x}에 곱해서 ${josa(s.y, '과')} 비교해 보세요.`,
      correctAnswer: forward ? applyRule(r, x) : x,
      explanations: solve(s, forward ? x : applyRule(r, x), forward, pairs),
    };
  }

  if (type === 'table_fill' || type === 'table_back') {
    // table_fill hides a y under consecutive xs. table_back hides an x: the gaps between the xs are uneven,
    // and the three xs left are never evenly spaced, so the first row alone neither gives nor suggests a number.
    const forward = type === 'table_fill';
    let gaps = [1, 1, 1];
    let blank = randomInt(1, 3);
    while (!forward && evenlySpaced(gaps, blank)) {
      // Two sets of gaps, so the last number of the first row is not the same every time
      gaps = shuffle(
        pickOne([
          [1, 2, 3],
          [1, 2, 2],
        ]),
      );
      blank = randomInt(1, 3);
    }
    const xs = [s.start];
    for (const g of gaps) xs.push(xs[xs.length - 1] + g);
    const ys = xs.map((v) => applyRule(r, v));
    const hide = (values: number[]) => values.map((v, i) => (i === blank ? '?' : v));
    return {
      ...base,
      subtopic: '대응표 채우기',
      question: `${
        forward ? tableText(s, xs, hide(ys)) : tableText(s, hide(xs), ys)
      } ?에 알맞은 수를 구하세요.`,
      hint: TABLE_HINT,
      correctAnswer: forward ? ys[blank] : xs[blank],
      explanations: solve(
        s,
        forward ? xs[blank] : ys[blank],
        forward,
        // The pairs that the table shows in full
        xs.flatMap((v, i): [number, number][] => (i === blank ? [] : [[v, ys[i]]])),
      ),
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
          ? `${josa(s.y, '은')} ${s.x}의 몇 배인가요?`
          : `${josa(s.y, '과')} ${s.x}의 차는 항상 얼마인가요?`
      }`,
      hint: TABLE_HINT,
      correctAnswer: k,
      explanations: [
        {
          title: '1단계: 짝 지어진 수 비교하기',
          content: `${times ? `${josa(s.y, '을')} ${josa(s.x, '으로')} 나누어 봐요.` : `${s.y}에서 ${josa(s.x, '을')} 빼 봐요.`}\n${[
            0, 1, 2,
          ]
            .map((i) => (times ? `${ys[i]} ÷ ${xs[i]} = ${k}` : `${ys[i]} - ${xs[i]} = ${k}`))
            .join(', ')}`,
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
  const found = findRule(
    s,
    xs.map((v, i): [number, number] => [v, ys[i]]),
  );
  return {
    ...base,
    subtopic: '대응 관계를 식으로 나타내기',
    question: `${twoStep ? `${s.fact} ` : ''}${tableText(s, xs, ys)} ${josa(s.x, '을')} □, ${josa(s.y, '을')} △라고 할 때, 두 양 사이의 대응 관계를 식으로 바르게 나타낸 것은 몇 번인가요? ${options
      .map((o, i) => `${'①②③④'[i]} ${o}`)
      .join(', ')}`,
    hint: '표의 수를 식의 □와 △ 자리에 넣어 보세요. 모든 짝에서 맞는 식이 정답이에요.',
    correctAnswer: answer,
    explanations: [
      ...found,
      {
        title: `${found.length + 1}단계: 식으로 나타내기`,
        content: `${josa(s.x, '을')} □, ${josa(s.y, '을')} △로 나타내면 △ = ${ruleExpr(r, '□')}${
          twoStep
            ? ''
            : `\n${josa(`거꾸로 □ = ${inverseExpr(r, '△')}`, '으로')} 써도 같은 관계예요.`
        }`,
      },
      {
        title: `${found.length + 2}단계: 표에서 확인하기`,
        content: `□에 ${josa(xs[last], '을')} 넣으면 ${ruleExpr(r, xs[last])} = ${josa(ys[last], '으로')} 표의 △와 같아요.`,
      },
      { title: '답', content: `${answer}번` },
    ],
  };
}
