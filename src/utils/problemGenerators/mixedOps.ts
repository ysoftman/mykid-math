import type { Difficulty, Problem, StepExplanation } from '../../types/math';
import { josa, pickOne, randomInt } from '../mathHelpers';
import { KID_CALL } from '../profile';

export interface CalcStep {
  // Span of the part in the expression, including its brackets once they hold a single operation
  start: number;
  end: number;
  part: string;
  value: number;
  // The expression with the part replaced by its value
  rest: string;
  rule: 'bracket' | 'muldiv' | 'left';
}

export const RULE_TEXT: Record<CalcStep['rule'], string> = {
  bracket: '( )가 있으면 ( ) 안을 가장 먼저 계산해요.',
  muldiv: '곱셈과 나눗셈은 덧셈과 뺄셈보다 먼저 계산해요.',
  left: '덧셈과 뺄셈만 있거나 곱셈과 나눗셈만 있으면 앞에서부터 차례로 계산해요.',
};

// The operation to do next in an expression such as "20 - (3 + 4) × 2": brackets, then × ÷, then + -, leftmost first
export function nextStep(expr: string): CalcStep | null {
  const bracket = /\(([^()]+)\)/.exec(expr);
  const scope = bracket ? bracket[1] : expr;
  const m = /(\d+) ([×÷]) (\d+)/.exec(scope) ?? /(\d+) ([+-]) (\d+)/.exec(scope);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  const value = m[2] === '×' ? a * b : m[2] === '÷' ? a / b : m[2] === '+' ? a + b : a - b;
  let start = (bracket ? bracket.index + 1 : 0) + m.index;
  let end = start + m[0].length;
  if (bracket && m[0] === scope) {
    start--;
    end++;
  }
  return {
    start,
    end,
    part: m[0],
    value,
    rest: expr.slice(0, start) + value + expr.slice(end),
    rule: bracket ? 'bracket' : /[×÷]/.test(m[2]) && /[+-]/.test(scope) ? 'muldiv' : 'left',
  };
}

// Every step in order, or null unless each value is a natural number up to 100 and nothing is multiplied or divided by 1
export function solve(expr: string): CalcStep[] | null {
  const steps: CalcStep[] = [];
  for (let s = nextStep(expr); s; s = nextStep(s.rest)) {
    if (!Number.isInteger(s.value) || s.value < 1 || s.value > 100) return null;
    if (/[×÷] 1$|^1 ×/.test(s.part)) return null;
    steps.push(s);
  }
  return steps;
}

const answerOf = (steps: CalcStep[]) => steps[steps.length - 1].value;

// Fills a pattern with numbers until it is solvable: N is 10 to max, n is 2 to 9
export function build(pattern: string, max: number, ok: (expr: string) => boolean = () => true) {
  for (;;) {
    const expr = pattern.replace(/[Nn]/g, (c) =>
      String(c === 'N' ? randomInt(10, max) : randomInt(2, 9)),
    );
    const steps = solve(expr);
    if (steps && ok(expr)) return { expr, steps };
  }
}

// The result, or null when a step on the way is not 0 or a natural number
function resultOf(expr: string): number | null {
  let rest = expr;
  for (let s = nextStep(rest); s; s = nextStep(rest)) {
    if (!Number.isInteger(s.value) || s.value < 0) return null;
    rest = s.rest;
  }
  return Number(rest);
}

// Whether brackets around any part but the first in order change the result.
// They do not in 9 × 3 + 9 × 7 or 20 + 5 - 3, where 9 × 7 and 5 - 3 can go first as well.
function hasOneStart(expr: string): boolean {
  const starts = [...expr.matchAll(/\b(?=(\d+ [-+×÷] \d+))/g)].filter(({ index, 1: part }) => {
    const first = `${expr.slice(0, index)}(${part})${expr.slice(index + part.length)}`;
    // A part already in brackets keeps one pair
    return resultOf(first.replace('((', '(').replace('))', ')')) === resultOf(expr);
  });
  return starts.length === 1;
}

const withoutBrackets = (expr: string) => expr.replace(/[()]/g, '');

// The same numbers with and without brackets, both solvable and with different results
export function buildBracketPair(pattern: string, max: number) {
  const { expr } = build(pattern, max, (e) => {
    const plain = solve(withoutBrackets(e));
    return !!plain && answerOf(plain) !== answerOf(solve(e) as CalcStep[]);
  });
  return [expr, withoutBrackets(expr)];
}

type Kind = 'addsub' | 'muldiv' | 'addmul' | 'adddiv' | 'all';

const KINDS: Record<Kind, { subtopic: string } & Record<Difficulty, string[]>> = {
  addsub: {
    subtopic: '덧셈과 뺄셈이 섞인 식',
    easy: ['N + n - n', 'N - n + n', 'N - (n + n)', 'N - (N - n)'],
    medium: ['N - n + N - n', 'N - (n + n) + n', 'N + n - (N - n)', 'N - (N - n) + n'],
    hard: ['N + N - (N - n) - n', 'N - (n + n) + (N - n)', 'N - (N - n) - (n - n)'],
  },
  muldiv: {
    subtopic: '곱셈과 나눗셈이 섞인 식',
    easy: ['n × n ÷ n', 'N ÷ n × n', 'N ÷ (n × n)', 'n × (N ÷ n)'],
    medium: ['N ÷ n × n ÷ n', 'n × n ÷ n × n', 'N ÷ (n × n) × n', 'n × n ÷ (N ÷ n)'],
    hard: ['n × (N ÷ n) ÷ n', 'N ÷ (N ÷ n) × n', 'N × n ÷ (n × n)'],
  },
  addmul: {
    subtopic: '덧셈, 뺄셈, 곱셈이 섞인 식',
    easy: ['N + n × n', 'N - n × n', 'n × n - n', '(n + n) × n', 'n × (N - n)'],
    medium: ['N - n × n + n', 'n × n + n × n', '(N - n) × n - N', 'N + n × (n - n)'],
    hard: [
      'N - n × (n - n) + n',
      '(n + n) × n - n × n',
      'n × (n + n) - (N - n)',
      'N + (N - N) × n - n',
    ],
  },
  adddiv: {
    subtopic: '덧셈, 뺄셈, 나눗셈이 섞인 식',
    easy: ['N + N ÷ n', 'N - N ÷ n', 'N ÷ n + n', '(N + n) ÷ n', 'N ÷ (n - n)'],
    medium: ['N - N ÷ n + n', 'N ÷ n + N ÷ n', '(N - n) ÷ n + N', 'N + N ÷ (n + n)'],
    hard: [
      'N - (N + n) ÷ n + n',
      'N ÷ (n + n) + N ÷ n',
      '(N + N) ÷ n - (n - n)',
      'N ÷ (n - n) - N ÷ n',
    ],
  },
  // Needs four operations, so easy has none
  all: {
    subtopic: '덧셈, 뺄셈, 곱셈, 나눗셈이 섞인 식',
    easy: [],
    medium: ['N + n × n - N ÷ n', 'N - N ÷ n + n × n', 'n × n - N ÷ n + n', 'N ÷ n + n × n - n'],
    hard: [
      '(N - n) ÷ n + n × n',
      'N - n × (n + n) ÷ n',
      'n × (N - n) ÷ n + N',
      'N + n × (n - n) ÷ n',
    ],
  },
};

// [pattern, question, unit, the expression in words, limits on the numbers if the story needs any];
// a to d are the numbers in the order the pattern uses them
type Fill<T> = (a: number, b: number, c: number, d: number) => T;
type Story = [string, Fill<string>, string, string, Fill<boolean>?];

const STORIES: Record<Difficulty, Story[]> = {
  easy: [
    [
      'N - n + n',
      (a, b, c) =>
        `버스에 ${a}명이 타고 있었습니다. 이번 정류장에서 ${b}명이 내리고 ${c}명이 탔습니다. 지금 버스에 타고 있는 사람은 몇 명인가요?`,
      '명',
      '(처음 사람 수) - (내린 사람 수) + (탄 사람 수)',
    ],
    [
      'N - n × n',
      (a, b, c) =>
        `사탕이 ${a}개 있습니다. 친구 ${c}명에게 ${b}개씩 나누어 주면 남는 사탕은 몇 개인가요?`,
      '개',
      '(처음 사탕 수) - (한 명에게 준 사탕 수) × (친구 수)',
    ],
    [
      'n × n + n',
      (a, b, c) =>
        `귤이 한 봉지에 ${a}개씩 ${b}봉지 있고, 낱개로 ${c}개가 더 있습니다. 귤은 모두 몇 개인가요?`,
      '개',
      '(한 봉지의 귤 수) × (봉지 수) + (낱개 귤 수)',
    ],
    [
      'N ÷ n + n',
      (a, b, c) =>
        `연필 ${a}자루를 ${b}명이 똑같이 나누어 가졌습니다. ${KID_CALL}는 나누어 받은 연필에 ${c}자루를 더 샀습니다. ${KID_CALL}가 가진 연필은 몇 자루인가요?`,
      '자루',
      '(전체 연필 수) ÷ (사람 수) + (더 산 연필 수)',
    ],
  ],
  medium: [
    [
      '(N + N) ÷ n',
      (a, b, c) =>
        `남학생 ${a}명과 여학생 ${b}명이 ${c}모둠으로 똑같이 나누어 앉으려고 합니다. 한 모둠은 몇 명인가요?`,
      '명',
      '( )를 써서 (남학생 수 + 여학생 수) ÷ (모둠 수)',
    ],
    [
      '(N - n) ÷ n',
      (a, b, c) =>
        `색종이 ${a}장 중에서 ${b}장을 쓰고, 남은 색종이를 ${c}명이 똑같이 나누어 가졌습니다. 한 명이 가진 색종이는 몇 장인가요?`,
      '장',
      '( )를 써서 (처음 색종이 수 - 쓴 색종이 수) ÷ (사람 수)',
    ],
    [
      '(n + n) × n',
      (a, b, c) =>
        `한 상자에 사과 ${a}개와 배 ${b}개를 담았습니다. ${c}상자에 담은 과일은 모두 몇 개인가요?`,
      '개',
      '( )를 써서 (사과 수 + 배 수) × (상자 수)',
    ],
    [
      'N - (n + n)',
      (a, b, c) =>
        `구슬 ${a}개 중에서 동생에게 ${b}개, 친구에게 ${c}개를 주었습니다. 남은 구슬은 몇 개인가요?`,
      '개',
      '( )를 써서 (처음 구슬 수) - (동생에게 준 수 + 친구에게 준 수)',
    ],
  ],
  hard: [
    [
      'n × n ÷ n - n',
      (a, b, c, d) =>
        `쿠키를 한 판에 ${a}개씩 ${b}판 구워 ${c}명이 똑같이 나누어 가졌습니다. ${KID_CALL}는 받은 쿠키 중 ${d}개를 먹었습니다. ${KID_CALL}에게 남은 쿠키는 몇 개인가요?`,
      '개',
      '(한 판의 쿠키 수) × (판 수) ÷ (사람 수) - (먹은 쿠키 수)',
    ],
    [
      'N - n × n - n',
      (a, b, c, d) =>
        `${a}쪽짜리 책을 하루에 ${b}쪽씩 ${c}일 동안 읽고, 오늘 ${d}쪽을 더 읽었습니다. 남은 쪽수는 몇 쪽인가요?`,
      '쪽',
      '(전체 쪽수) - (하루에 읽은 쪽수) × (읽은 날수) - (오늘 읽은 쪽수)',
    ],
    [
      '(N - n) ÷ n + n',
      (a, b, c, d) =>
        `딱지 ${a}장 중에서 ${b}장을 잃어버리고, 남은 딱지를 ${c}묶음으로 똑같이 나누었습니다. 한 묶음에 ${d}장씩 더 넣으면 한 묶음은 몇 장이 되나요?`,
      '장',
      '( )를 써서 (처음 딱지 수 - 잃어버린 수) ÷ (묶음 수) + (더 넣은 수)',
    ],
    [
      'n × (N - n) + n',
      (a, b, c, d) =>
        `한 반에 ${b}명씩 ${a}개 반이 있습니다. 반마다 ${c}명씩 결석했고, 선생님 ${d}명이 함께 왔습니다. 온 사람은 모두 몇 명인가요?`,
      '명',
      '( )를 써서 (반 수) × (한 반의 학생 수 - 결석한 학생 수) + (선생님 수)',
      // The size of a real class
      (_, b) => b >= 15 && b <= 30,
    ],
  ],
};

const numbersOf = (expr: string) => (expr.match(/\d+/g) ?? []).map(Number);

const hintFor = (expr: string) =>
  [
    expr.includes('(') ? RULE_TEXT.bracket : '',
    /[×÷]/.test(expr) && /[+-]/.test(expr) ? RULE_TEXT.muldiv : RULE_TEXT.left,
  ]
    .filter(Boolean)
    .join(' ');

const stepTitle = (s: CalcStep) =>
  s.rule === 'bracket'
    ? '( ) 안 계산하기'
    : s.rule === 'left'
      ? '앞에서부터 계산하기'
      : `${s.part.includes('×') ? '곱셈' : '나눗셈'} 먼저 계산하기`;

// One explanation per operation: the part worked out, then how the whole expression shrinks
function explain(expr: string, steps: CalcStep[], from = 1): StepExplanation[] {
  return steps.map((s, i) => {
    const before = i ? steps[i - 1].rest : expr;
    const result = `${s.part} = ${s.value}`;
    return before === s.part
      ? { title: `${i + from}단계: 남은 계산하기`, content: result }
      : { title: `${i + from}단계: ${stepTitle(s)}`, content: `${result}\n${before} = ${s.rest}` };
  });
}

// "20 - (3 + 4) = 20 - 7 = 13"
const chain = (expr: string, steps: CalcStep[]) => [expr, ...steps.map((s) => s.rest)].join(' = ');

export function generateMixedOpsProblem(difficulty: Difficulty): Problem {
  const id = `mix_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const base = { id, topicId: 'mixedOps' as const, difficulty, answerType: 'number' as const };
  const max = difficulty === 'easy' ? 30 : difficulty === 'medium' ? 40 : 50;
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => KINDS[k][difficulty].length);
  const type = pickOne<Kind | 'first_step' | 'compare' | 'word'>([
    ...kinds,
    'first_step',
    'compare',
    'word',
  ]);

  if (type === 'word') {
    const [pattern, text, unit, plan, fits] = pickOne(STORIES[difficulty]);
    const { expr, steps } = build(pattern, max, (e) => {
      const [a, b, c, d] = numbersOf(e);
      return !fits || fits(a, b, c, d);
    });
    const [a, b, c, d] = numbersOf(expr);
    const answer = answerOf(steps);
    return {
      ...base,
      subtopic: '혼합 계산 문장제',
      question: text(a, b, c, d),
      hint: `하나의 식으로 나타내 보세요. ${plan}`,
      correctAnswer: answer,
      explanations: [
        { title: '1단계: 하나의 식으로 나타내기', content: `${plan}\n${expr}` },
        ...explain(expr, steps, 2),
        { title: '답', content: `${answer}${unit}` },
      ],
    };
  }

  if (type === 'compare') {
    // a × (b ÷ c) equals a × b ÷ c, so those brackets never change the result
    const patterns = kinds
      .flatMap((k) => KINDS[k][difficulty])
      .filter((p) => p.includes('(') && !p.includes('× (N ÷'));
    const [bracketed, plain] = buildBracketPair(pickOne(patterns), max);
    const [bracketedSteps, plainSteps] = [bracketed, plain].map((e) => solve(e) as CalcStep[]);
    const [big, small] = [answerOf(bracketedSteps), answerOf(plainSteps)].sort((x, y) => y - x);
    return {
      ...base,
      subtopic: '( )가 있는 식과 없는 식 비교',
      question: `두 식 ${josa(plain, '과')} ${bracketed}의 계산 결과의 차를 구하세요.`,
      hint: `수와 기호가 같아도 ( )가 있으면 계산 순서가 달라져요. ${RULE_TEXT.bracket}`,
      correctAnswer: big - small,
      explanations: [
        { title: '1단계: ( )가 없는 식 계산하기', content: chain(plain, plainSteps) },
        { title: '2단계: ( )가 있는 식 계산하기', content: chain(bracketed, bracketedSteps) },
        {
          title: '3단계: 차 구하기',
          content: `${big} - ${small} = ${big - small}\n( )가 있으면 계산 순서가 달라져서 결과도 달라져요.`,
        },
      ],
    };
  }

  if (type === 'first_step') {
    // Each choice is one operation with the numbers on both sides of it; all choices must differ
    const choicesOf = (e: string) => {
      const nums = numbersOf(e);
      return (e.match(/[-+×÷]/g) ?? []).map((op, i) => `${nums[i]} ${op} ${nums[i + 1]}`);
    };
    let expr = '';
    let steps: CalcStep[] = [];
    let choices: string[] = [];
    // Each try takes a new pattern: some, such as n × n + n × n, always leave two places to start
    do {
      ({ expr, steps } = build(pickOne(KINDS[pickOne(kinds)][difficulty]), max));
      choices = choicesOf(expr);
    } while (new Set(choices).size < choices.length || !hasOneStart(expr));
    const answer = choices.indexOf(steps[0].part) + 1;
    return {
      ...base,
      subtopic: '가장 먼저 계산할 부분 찾기',
      question: `다음 식에서 가장 먼저 계산해야 하는 부분은 몇 번인가요?\n${expr}\n${choices.map((c, i) => `${'①②③④'[i]} ${c}`).join('\n')}`,
      hint: '( ) 안 → 곱셈과 나눗셈 → 덧셈과 뺄셈 순서로 계산하고, 같은 종류끼리는 앞에서부터 계산해요.',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 계산 순서 정하기',
          content: `${RULE_TEXT[steps[0].rule]} 그래서 ${josa(steps[0].part, '을')} 가장 먼저 계산해요.`,
        },
        { title: '2단계: 순서대로 계산하기', content: chain(expr, steps) },
        { title: '답', content: `${answer}번` },
      ],
    };
  }

  const { expr, steps } = build(pickOne(KINDS[type][difficulty]), max);
  return {
    ...base,
    subtopic: KINDS[type].subtopic,
    question: `다음을 계산하세요:  ${expr}`,
    hint: hintFor(expr),
    correctAnswer: answerOf(steps),
    explanations: explain(expr, steps),
  };
}
