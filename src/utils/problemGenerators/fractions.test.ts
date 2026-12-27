import { expect, test } from 'bun:test';
import type { Difficulty, Problem } from '../../types/math';
import { gcd, lcm, simplifyFraction } from '../mathHelpers';
import { cancelFactors, generateFractionProblem, lowestTermsStep } from './fractions';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;

type Frac = [num: number, den: number];

const expression = (p: Problem) => p.question.split(':  ')[1] ?? '';
const contents = (p: Problem) => p.explanations.map((e) => e.content);
const product = (list: number[]) => list.reduce((a, b) => a * b, 1);
const numbersIn = (texts: string[]) => texts.flatMap((t) => (t.match(/\d+/g) ?? []).map(Number));

// "2와 1/3 + 1과 1/2", "3/4 × 6" or "1/2 + 2/3 - 1/6" worked out from the left; this unit never mixes
// × with + or - in one expression
function evaluate(expr: string): Frac {
  const tokens = [...expr.matchAll(/(\d+)[와과] (\d+)\/(\d+)|(\d+)\/(\d+)|(\d+)|([+\-×])/g)];
  let total: Frac = [0, 1];
  let op = '+';
  for (const [, w, a, b, c, d, n, sign] of tokens) {
    if (sign) {
      op = sign;
      continue;
    }
    const [x, y]: Frac = w
      ? [Number(w) * Number(b) + Number(a), Number(b)]
      : c
        ? [Number(c), Number(d)]
        : [Number(n), 1];
    const [p, q] = total;
    const next: Frac =
      op === '×' ? [p * x, q * y] : op === '+' ? [p * y + x * q, q * y] : [p * y - x * q, q * y];
    const f = simplifyFraction(...next);
    total = [f.num, f.den];
  }
  return total;
}

test.each(DIFFICULTIES)('%s sums and differences keep a small common denominator', (difficulty) => {
  const seen: Record<string, Set<string>> = {
    '분수의 덧셈 (통분)': new Set(),
    '분수의 뺄셈 (통분)': new Set(),
  };
  for (let i = 0; i < 10000; i++) {
    const p = generateFractionProblem(difficulty);
    if (!(p.subtopic in seen)) continue;
    seen[p.subtopic].add(p.question);
    const [a, b] = [...p.question.matchAll(/\d+\/(\d+)/g)].map((m) => Number(m[1]));
    expect(a).not.toBe(b);
    // 7/9 + 2/7 would need 63
    if (lcm(a, b) > 40) throw new Error(`common denominator ${lcm(a, b)} in "${p.question}"`);
  }
  // The limit must leave enough kinds to avoid repeats
  for (const questions of Object.values(seen)) expect(questions.size).toBeGreaterThanOrEqual(20);
});

test('every calculation is answered by its own expression, in lowest terms', () => {
  const checked = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionProblem(difficulty);
      // "□에 알맞은 수" asks for a part of the expression, not for its value
      if (p.answerType !== 'fraction' || !expression(p)) continue;
      const answer = p.correctAnswer as { num: number; den: number };
      expect([answer.num, answer.den]).toEqual(evaluate(expression(p)));
      expect(gcd(answer.num, answer.den)).toBe(1);
      expect(answer.num).toBeGreaterThan(0);
      checked.add(p.subtopic);
    }
  }
  // Every kind that is written as an expression
  expect([...checked].sort()).toEqual(
    [
      '대분수의 곱셈',
      '대분수의 덧셈',
      '대분수의 뺄셈',
      '분모가 같은 분수의 계산',
      '분수 × 자연수',
      '분수의 곱셈',
      '분수의 덧셈 (통분)',
      '분수의 뺄셈 (통분)',
      '세 분수의 곱셈',
      '세 분수의 덧셈과 뺄셈',
      '자연수 × 분수',
    ].sort(),
  );
});

// 3과 11/12 + 3과 7/8 used to be worked out as 94/24 + 93/24 = 187/24, and 13 × 11/12 as 143/12
const WORKED_SMALL = [
  '대분수의 덧셈',
  '대분수의 뺄셈',
  '분수 × 자연수',
  '자연수 × 분수',
  '분수의 곱셈',
  '대분수의 곱셈',
  '세 분수의 곱셈',
];
test.each(DIFFICULTIES)('%s sums and products are worked out within two digits', (difficulty) => {
  const seen: Record<string, Set<string>> = {};
  for (let i = 0; i < 10000; i++) {
    const p = generateFractionProblem(difficulty);
    if (!WORKED_SMALL.includes(p.subtopic)) continue;
    seen[p.subtopic] ??= new Set();
    seen[p.subtopic].add(p.question);
    const biggest = Math.max(...numbersIn([p.question, ...contents(p)]));
    if (biggest > 99) throw new Error(`${p.subtopic}: ${biggest} in "${contents(p).join(' | ')}"`);
  }
  // The limits must leave enough kinds to avoid repeats
  expect(Object.keys(seen).length).toBeGreaterThanOrEqual(5);
  for (const questions of Object.values(seen)) expect(questions.size).toBeGreaterThanOrEqual(20);
});

test('a product is reduced before it is multiplied whenever something cancels', () => {
  const kinds = ['분수 × 자연수', '자연수 × 분수', '분수의 곱셈', '세 분수의 곱셈'];
  const seen = { reducedFirst: 0, multipliedOnly: 0 };
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionProblem(difficulty);
      if (!kinds.includes(p.subtopic)) continue;
      const parts = [...expression(p).matchAll(/(\d+)\/(\d+)|(\d+)/g)];
      const tops = parts.map(([, a, , n]) => Number(a ?? n));
      const bottoms = parts.flatMap(([, , b]) => (b ? [Number(b)] : []));
      const cancels = tops.some((t) => bottoms.some((b) => gcd(t, b) > 1));
      const titles = p.explanations.map((e) => e.title);
      // The hint says to reduce first, and the worked answer does what the hint says
      expect(titles.some((t) => t.includes('곱하기 전에 약분하기'))).toBe(cancels);
      expect(p.hint).toContain('약분');
      if (cancels) {
        // The unreduced product, such as 12/160 for 2/5 × 3/8 × 2/4, is never written out
        const raw = new RegExp(`(?<!\\d)${product(tops)}/${product(bottoms)}(?!\\d)`);
        expect(contents(p).join('\n')).not.toMatch(raw);
        // Each line names the two numbers and what they turn into
        expect(contents(p)[0]).toMatch(
          /(분자|자연수) \d+[과와] 분모 \d+[을를] \d+으?로 나누면 \d+[과와] \d+[이가] 돼요\./,
        );
      }
      seen[cancels ? 'reducedFirst' : 'multipliedOnly']++;
    }
  }
  expect(seen.reducedFirst).toBeGreaterThan(100);
  expect(seen.multipliedOnly).toBeGreaterThan(100);
});

test('cancelFactors leaves a product in lowest terms and says what it divided', () => {
  // 2/3 × 3/4 × 5/6: the biggest common factor goes first
  expect(cancelFactors([2, 3, 5], [3, 4, 6])).toEqual({
    tops: [1, 1, 5],
    bottoms: [1, 2, 6],
    notes: [
      '분자 3과 분모 3을 3으로 나누면 1과 1이 돼요.',
      '분자 2와 분모 4를 2로 나누면 1과 2가 돼요.',
    ],
  });
  // A natural number on top is called by its name
  expect(cancelFactors([6, 5], [1, 4], ['자연수', '분자']).notes).toEqual([
    '자연수 6과 분모 4를 2로 나누면 3과 2가 돼요.',
  ]);
  expect(cancelFactors([3, 5], [4, 7])).toEqual({ tops: [3, 5], bottoms: [4, 7], notes: [] });

  for (let a = 1; a <= 12; a++) {
    for (let b = 1; b <= 12; b++) {
      for (const [c, d] of [
        [5, 6],
        [9, 8],
        [12, 10],
      ]) {
        const { tops, bottoms, notes } = cancelFactors([a, c], [b, d]);
        const lowest = simplifyFraction(a * c, b * d);
        expect([product(tops), product(bottoms)]).toEqual([lowest.num, lowest.den]);
        expect(notes.length > 0).toBe(gcd(a * c, b * d) > 1);
      }
    }
  }
});

test('the last step names the number a fraction is reduced by', () => {
  // "12/140를 약분하면 3/35입니다" left out what to divide by
  expect(lowestTermsStep(12, 140)).toBe('분자 12와 분모 140을 똑같이 4로 나눠요.\n12/140 = 3/35');
  expect(lowestTermsStep(6, 2)).toBe('분자 6을 분모 2로 나누면 나누어떨어져요.\n6/2 = 6 ÷ 2 = 3');
  expect(lowestTermsStep(3, 4)).toBe('3/4은 더 이상 약분되지 않는 기약분수예요.');
});

test('a fraction of a unit is put in words that cannot be read as another fraction', () => {
  const WHOLE: Record<string, number> = { '1시간': 60, '1m': 100, 하루: 24, '1년': 12 };
  const seen = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionProblem(difficulty);
      if (p.subtopic !== '단위의 분수만큼 구하기') continue;
      const [, whole, num, den, unit] =
        p.question.match(/^(.+)의 (\d+)\/(\d+)[은는] 몇 (.+)인가요\?$/) ?? [];
      seen.add(whole);
      expect(p.correctAnswer).toBe((WHOLE[whole] / Number(den)) * Number(num));
      // "60분의 1/10은 6분" reads as 1/60, so the amount is never followed by "의" and a number
      expect([p.hint, ...contents(p)].join('\n')).not.toMatch(/\d(분|시간|개월|cm)의 \d/);
      // One part first, then as many parts as the numerator says
      expect(contents(p)[1]).toContain(`똑같이 ${den}`);
      expect(contents(p)[1]).toContain(`${WHOLE[whole]} ÷ ${den} = ${WHOLE[whole] / Number(den)}`);
      expect(contents(p).at(-1)).toContain(`${p.correctAnswer}${unit}`);
      expect(p.explanations).toHaveLength(num === '1' ? 2 : 3);
    }
  }
  expect([...seen].sort()).toEqual(Object.keys(WHOLE).sort());
});

test('a word problem says why it adds or subtracts and ends with the unit', () => {
  for (const difficulty of ['medium', 'hard'] as const) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionProblem(difficulty);
      if (p.subtopic !== '분수의 덧셈과 뺄셈 문장제') continue;
      const sum = p.question.includes('모두');
      const [first, ...lines] = contents(p)[0].split('\n');
      // The same reason opens the hint, which stops before the calculation
      expect(first).toMatch(sum ? /더해서 구해요\.$/ : /빼서 구해요\.$/);
      expect(p.hint.startsWith(first)).toBe(true);
      expect(lines).toEqual([
        expect.stringMatching(sum ? /^식: \d+\/\d+ \+ / : /^식: \d+\/\d+ - /),
      ]);
      const answer = p.correctAnswer as { num: number; den: number };
      expect(contents(p).at(-1)).toMatch(
        new RegExp(`답은 ${answer.num}/${answer.den}(L|m|km|kg)(이에요|예요)\\.$`),
      );
    }
  }
});
