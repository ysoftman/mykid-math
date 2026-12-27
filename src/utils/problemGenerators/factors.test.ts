import { expect, test } from 'bun:test';
import type { Difficulty, Problem } from '../../types/math';
import { commonDivisions, generateFactorProblem } from './factors';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const factorsOf = (n: number) => range(1, n).filter((d) => n % d === 0);
const commonFactors = (a: number, b: number) => factorsOf(a).filter((d) => b % d === 0);
const firstCommonMultiple = (a: number, b: number, from = 1) =>
  range(from, a * b + from).find((x) => x % a === 0 && x % b === 0) as number;
const texts = (p: Problem) => [p.hint, ...p.explanations.flatMap((e) => [e.title, e.content])];
const step = (p: Problem, title: string) =>
  p.explanations.find((e) => e.title.endsWith(`: ${title}`))?.content;

function each(run: (p: Problem, difficulty: Difficulty) => void, runs = RUNS) {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < runs; i++) run(generateFactorProblem(difficulty), difficulty);
  }
}

// The answer worked out by counting and searching, from nothing but the numbers in the question
const ANSWERS: Record<string, (n: number[], question: string) => number | number[]> = {
  '배수의 개수': ([, limit, k]) => range(1, limit).filter((x) => x % k === 0).length,
  '공배수의 개수': ([, limit, a, b]) =>
    range(1, limit).filter((x) => x % a === 0 && x % b === 0).length,
  '최소공배수 문장제': ([a, b]) => firstCommonMultiple(a, b),
  '최대공약수 활용': ([width, height], question) => {
    const side = Math.max(...commonFactors(width, height));
    return question.includes('몇 장') ? (width / side) * (height / side) : side;
  },
  '최소공배수 활용': ([a, b], question) => {
    const side = firstCommonMultiple(a, b);
    return question.includes('몇 장') ? (side / a) * (side / b) : side;
  },
  '공배수 활용': ([a, b]) => firstCommonMultiple(a, b, 100),
  '약수 찾기': ([n]) => factorsOf(n).length,
  최대공약수: ([a, b]) => Math.max(...commonFactors(a, b)),
  최소공배수: ([a, b]) => firstCommonMultiple(a, b),
  '공약수 찾기': ([a, b]) => commonFactors(a, b).length,
  '배수 찾기': ([k, nth]) => range(1, k * nth).filter((x) => x % k === 0)[nth - 1],
  '범위 안의 배수': ([from, to, k]) => range(from, to).filter((x) => x % k === 0).length,
  // Every number that fits; there must be exactly one
  '최대공약수와 최소공배수의 관계': ([g, l, a]) =>
    range(1, l).filter(
      (x) => Math.max(...commonFactors(a, x)) === g && firstCommonMultiple(a, x) === l,
    ),
  '약수와 배수의 관계': ([a, b]) => factorsOf(b).filter((d) => d % a === 0).length,
  '나누는 수 구하기': ([a, r1, b, r2]) =>
    Math.max(...range(1, Math.max(a, b)).filter((d) => a % d === r1 && b % d === r2)),
  '나누어지는 수 구하기': ([a, b, r]) =>
    range(10, 99).find((x) => x % a === r && x % b === r) as number,
  '실생활 활용 (문장제)': ([a, b]) => Math.max(...commonFactors(a, b)),
};

test('every answer follows from the question by counting or searching', () => {
  for (const difficulty of DIFFICULTIES) {
    const seen = new Set<string>();
    for (let i = 0; i < RUNS; i++) {
      const p = generateFactorProblem(difficulty);
      seen.add(p.subtopic);
      expect(p.topicId).toBe('factors');
      expect(p.answerType).toBe('number');
      // One line, so that the numbers are read in the order they are written
      expect(p.question).not.toContain('\n');
      const found = ANSWERS[p.subtopic](numbers(p.question), p.question);
      expect(`${p.question} → ${[found].flat().join(', ')}`).toBe(
        `${p.question} → ${p.correctAnswer}`,
      );
    }
    expect([...seen].sort()).toEqual(Object.keys(ANSWERS).sort());
  }
});

test('a common factor can be found by dividing in your head', () => {
  // 68 and 85 share only 17, and 39 and 65 only 13: no child tries those
  each((p) => {
    if (!['공약수 찾기', '최대공약수'].includes(p.subtopic)) return;
    const [a, b] = numbers(p.question);
    const { divisors } = commonDivisions(a, b);
    expect(`${p.question}: ${Math.max(...divisors)}`).not.toMatch(/: (13|17|19|23)$/);
  });
});

test('hints point to the first step without working it out', () => {
  each((p) => {
    // "4 × 1, 4 × 2, 4 × 3, ..." is the only place a hint brings numbers of its own
    const given = new Set([...numbers(p.question), 1, 2, 3]);
    expect(numbers(p.hint).filter((n) => !given.has(n))).toEqual([]);
    expect(p.hint).toMatch(/(보세요|돼요|할까요\?|이에요|예요)[.!]?$/);
    if (p.subtopic === '나누는 수 구하기') {
      // Subtracting the remainders is the first step, so the hint leaves the results out
      const [a, r1, b, r2] = numbers(p.question);
      expect(numbers(p.hint)).toEqual([a, r1, b]);
      expect(a - r1).not.toBe(b - r2);
    }
  });
});

test('wording stays within what a fifth grader has learned and reads like speech', () => {
  each((p) => {
    for (const text of texts(p)) {
      // 이상, 이하, 초과 and 미만 are taught a term later, in the unit on ranges of numbers
      expect(text).not.toMatch(/이상|이하|초과|미만/);
      expect(text).not.toMatch(/입니다|습니다|이므로|하므로|되므로|→/);
    }
    for (const { content } of p.explanations) {
      // One thought to a line, short enough to read in one go
      for (const line of content.split('\n')) expect(line.length).toBeLessThanOrEqual(48);
      expect(content.split('\n').length).toBeLessThanOrEqual(6);
    }
    expect(p.question).toMatch(/(요\?|구하세요\.)$/);
  }, 1000);
});

test('the last step says the answer with its unit', () => {
  const units = new Map<string, Set<string>>();
  each((p) => {
    const last = p.explanations.at(-1)?.content ?? '';
    const unit = p.question.match(/몇 ?(cm|개|장|분|명)/)?.[1] ?? '';
    units.set(p.subtopic, (units.get(p.subtopic) ?? new Set()).add(unit));
    expect(`${p.subtopic}: ${last}`).toMatch(
      new RegExp(`(?<!\\d)${p.correctAnswer}${unit}(?!\\d)`),
    );
  }, 1000);
  const withUnit = [...units].filter(([, set]) => !set.has('')).map(([subtopic]) => subtopic);
  expect(withUnit.sort()).toEqual([
    '공배수의 개수',
    '공약수 찾기',
    '배수의 개수',
    '범위 안의 배수',
    '실생활 활용 (문장제)',
    '약수 찾기',
    '약수와 배수의 관계',
    '최대공약수 활용',
    '최소공배수 문장제',
    '최소공배수 활용',
  ]);
});

test('a greatest common factor is worked out by dividing, one true line at a time', () => {
  const withFactor = new Set<string>();
  each((p) => {
    const dividing = step(p, '공약수로 계속 나누기');
    if (!dividing) return;
    withFactor.add(p.subtopic);
    const [first, ...lines] = dividing.split('\n');
    let [a, b] = numbers(first);
    const [x, y] = [a, b];
    const divisors: number[] = [];
    for (const line of lines.slice(0, -1)) {
      const [, d, nextA, nextB] = line.match(/^(\d+)으?로 나누면 (\d+), (\d+)$/) ?? [];
      expect(`${line}: ${a / Number(d)}, ${b / Number(d)}`).toBe(`${line}: ${nextA}, ${nextB}`);
      divisors.push(Number(d));
      [a, b] = [Number(nextA), Number(nextB)];
    }
    // The divisions stop only once nothing but 1 divides both
    expect(lines.at(-1)).toStartWith(`${a}`);
    expect(numbers(lines.at(-1) ?? '').slice(0, 2)).toEqual([a, b]);
    expect(commonFactors(a, b)).toEqual([1]);
    const greatest = Math.max(...commonFactors(x, y));
    expect(divisors.reduce((product, d) => product * d, 1)).toBe(greatest);
    const product = step(p, '나눈 수로 최대공약수 구하기') ?? '';
    expect(product).toContain(
      divisors.length > 1 ? `${divisors.join(' × ')} = ${greatest}` : `최대공약수는 ${greatest}`,
    );
  });
  expect([...withFactor].sort()).toEqual([
    '공약수 찾기',
    '나누는 수 구하기',
    '실생활 활용 (문장제)',
    '최대공약수',
    '최대공약수 활용',
    '최소공배수',
  ]);
});

test('a least common multiple is the first shared number in a list of multiples', () => {
  const withMultiple = new Set<string>();
  each((p) => {
    const listing = step(p, '최소공배수 구하기');
    if (!listing || p.subtopic === '최소공배수') return;
    withMultiple.add(p.subtopic);
    const [intro, list, found] = listing.split('\n');
    const [big, small] = numbers(intro);
    expect(big).toBeGreaterThan(small);
    const multiples = numbers(list);
    expect(multiples).toEqual(multiples.map((_, i) => big * (i + 1)));
    expect(multiples.filter((m) => m % small === 0)).toEqual([firstCommonMultiple(big, small)]);
    expect(multiples.length).toBeLessThanOrEqual(10);
    expect(numbers(found)).toEqual([small, multiples.at(-1) as number]);
  });
  expect([...withMultiple].sort()).toEqual([
    '공배수 활용',
    '공배수의 개수',
    '나누어지는 수 구하기',
    '최소공배수 활용',
  ]);
});

test('the least common multiple of two numbers is built on their greatest common factor', () => {
  each((p) => {
    if (p.subtopic !== '최소공배수') return;
    const [a, b] = numbers(p.question);
    const greatest = Math.max(...commonFactors(a, b));
    expect(p.explanations.at(-1)?.content.split('\n')[1]).toBe(
      `${greatest} × ${a / greatest} × ${b / greatest} = ${a} × ${b / greatest} = ${p.correctAnswer}`,
    );
  }, 1000);
});

test('factor pairs list every factor once, also for a square number', () => {
  let squares = 0;
  each((p) => {
    if (p.subtopic !== '약수 찾기') return;
    const [n] = numbers(p.question);
    const pairs = (
      step(p, `곱해서 ${n}${/[2459]$/.test(`${n}`) ? '가' : '이'} 되는 두 수 찾기`) ?? ''
    )
      .split('\n')[1]
      .split(', ')
      .map(numbers);
    for (const [x, y] of pairs) expect(x * y).toBe(n);
    const [, list, note] = (step(p, '약수 모두 쓰기') ?? '').split('\n');
    expect(numbers(list)).toEqual(factorsOf(n));
    expect(new Set(pairs.flat()).size).toBe(Number(p.correctAnswer));
    const root = Math.sqrt(n);
    if (Number.isInteger(root)) {
      squares++;
      expect(note).toBe(`${root} × ${root}처럼 같은 수끼리 곱한 짝은 한 번만 써요.`);
    } else expect(note).toBeUndefined();
  });
  expect(squares).toBeGreaterThan(0);
});

test('finding the other number divides by one-digit numbers only', () => {
  each((p) => {
    if (p.subtopic !== '최대공약수와 최소공배수의 관계') return;
    const [g, l, a] = numbers(p.question);
    const lines = (step(p, '□ 구하기') ?? '').split('\n');
    expect(lines[1]).toBe(`${l} ÷ ${g} = ${l / g}`);
    expect(lines[2]).toBe(`${l / g} ÷ ${a / g} = ${Number(p.correctAnswer) / g}`);
    expect(Math.max(g, a / g)).toBeLessThan(10);
  }, 1000);
});

test('the smallest three-digit common multiple is reached from the last two-digit one', () => {
  let exact = 0;
  each((p) => {
    if (p.subtopic !== '공배수 활용') return;
    const [a, b] = numbers(p.question);
    const least = firstCommonMultiple(a, b);
    const answer = Number(p.correctAnswer);
    const last = p.explanations.at(-1)?.content ?? '';
    if (100 % least === 0) {
      exact++;
      expect(answer).toBe(100);
      expect(last).toContain(`100 ÷ ${least} = ${100 / least}\n`);
    } else {
      expect(last).toContain(`100 ÷ ${least} = ${Math.floor(100 / least)} ... ${100 % least}\n`);
      expect(last).toContain(`${least} × ${Math.floor(100 / least)} = ${answer - least}`);
      expect(last).toContain(`${answer - least} + ${least} = ${answer}`);
      expect(answer - least).toBeLessThan(100);
    }
  });
  expect(exact).toBeGreaterThan(0);
});

test('commonDivisions divides by the smallest common factor until none is left', () => {
  expect(commonDivisions(24, 36)).toEqual({
    steps: ['2로 나누면 12, 18', '2로 나누면 6, 9', '3으로 나누면 2, 3'],
    divisors: [2, 2, 3],
  });
  expect(commonDivisions(21, 49)).toEqual({ steps: ['7로 나누면 3, 7'], divisors: [7] });
  expect(commonDivisions(8, 15)).toEqual({ steps: [], divisors: [] });
});
