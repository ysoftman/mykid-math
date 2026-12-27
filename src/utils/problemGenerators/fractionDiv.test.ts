import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MathText } from '../../components/MathText';
import type { Difficulty, Problem } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { gcd } from '../mathHelpers';
import { importLabs } from '../testHelpers';
import { generateFractionDivProblem } from './fractionDiv';
import { generateFractionProblem } from './fractions';

type Frac = [num: number, den: number];

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const COMPARE = '몫의 크기 비교';

const BY_NATURAL = ['자연수 ÷ 자연수', '분수 ÷ 자연수', '대분수 ÷ 자연수'];
const SAME_DEN = '분모가 같은 분수의 나눗셈';
const BOTH = ['나눗셈으로 길이 구하기', COMPARE];
const BY_FRACTION = [
  '분수의 나눗셈',
  '자연수 ÷ 분수',
  '대분수 ÷ 분수',
  '분수의 나눗셈 문장제',
  '1만큼의 양 구하기',
  '어떤 수 구하기',
];
const DIVISION: Record<Difficulty, string[]> = {
  easy: [...BY_NATURAL, ...BOTH, SAME_DEN, '똑같이 나누기 문장제'],
  medium: [...BY_NATURAL, ...BOTH, SAME_DEN, ...BY_FRACTION],
  hard: [...BOTH, ...BY_FRACTION],
};

const COMMON = [
  '크기가 같은 분수',
  '약분',
  '통분',
  '분수의 크기 비교',
  '분수의 덧셈 (통분)',
  '분수의 뺄셈 (통분)',
  '대분수의 덧셈',
  '대분수의 뺄셈',
  '분수 × 자연수',
  '자연수 × 분수',
  '분수의 곱셈',
  '어떤 수의 분수만큼 구하기',
  '단위의 분수만큼 구하기',
];
const REUSABLE = '약분할 수 있는 수 찾기';
const HARDER = [
  '세 분수의 덧셈과 뺄셈',
  '분수의 덧셈과 뺄셈 문장제',
  '대분수의 곱셈',
  '세 분수의 곱셈',
];
const GRADE5: Record<Difficulty, string[]> = {
  easy: [...COMMON, REUSABLE, '분모가 같은 분수의 계산', '대분수를 가분수로', '가분수를 대분수로'],
  medium: [...COMMON, REUSABLE, ...HARDER],
  hard: [...COMMON, ...HARDER],
};

// "2와 1/3", "3/4" and "5" in reading order, without the note about improper fractions
function fractionsIn(text: string): Frac[] {
  const found = text
    .replace('(1보다 크면 가분수로)', '')
    .matchAll(/(\d+)[와과] (\d+)\/(\d+)|(\d+)\/(\d+)|(\d+)/g);
  return [...found].map(([, w, a, b, c, d, n]) =>
    w
      ? [Number(w) * Number(b) + Number(a), Number(b)]
      : c
        ? [Number(c), Number(d)]
        : [Number(n), 1],
  );
}
const value = ([a, b]: Frac) => a / b;
const answerFraction = (p: Problem): Frac => {
  if (p.answerType !== 'fraction') return [Number(p.correctAnswer), 1];
  const f = p.correctAnswer as { num: number; den: number };
  return [f.num, f.den];
};
const expression = (p: Problem) => p.question.split(':  ')[1] ?? '';

// [dividend, divisor] read from the question alone
function divisionIn(p: Problem): [Frac, Frac] {
  const n = fractionsIn(p.question);
  switch (p.subtopic) {
    case '똑같이 나누기 문장제':
      // "7일 동안 모두 6km" names the divisor first
      return p.question.includes('일 동안') ? [n[1], n[0]] : [n[0], n[1]];
    case '나눗셈으로 길이 구하기': {
      const regular = ['정삼각형', '정사각형', '정오각형', '정육각형'].findIndex((name) =>
        p.question.includes(name),
      );
      if (regular >= 0) return [n[0], [regular + 3, 1]];
      return p.question.includes('인 삼각형') ? [[n[0][0] * 2, n[0][1]], n[1]] : [n[0], n[1]];
    }
    case '분수의 나눗셈 문장제':
      return p.question.startsWith('빵') ? [n[1], n[0]] : [n[0], n[1]];
    case '1만큼의 양 구하기':
      expect(n[2]).toEqual([1, 1]);
      return [n[1], n[0]];
    case '어떤 수 구하기': {
      // The number is found first: "3/4은 12" gives 12 ÷ 3/4, "3/4으로 ... 곱했더니 2/5" gives 2/5 ÷ 3/4
      const [[a, b], [c, d]] = [n[1], n[0]];
      const secret: Frac = [a * d, b * c];
      if (p.question.includes('곱했더니')) return [secret, n[0]];
      return p.question.includes('나눈 몫') ? [secret, n[2]] : [n[1], n[0]];
    }
  }
  const parts = fractionsIn(expression(p));
  expect(parts).toHaveLength(2);
  return [parts[0], parts[1]];
}

function checkComparison(p: Problem) {
  const [ask, ...lines] = p.question.split('\n');
  expect(lines.map((l) => l[0])).toEqual(['①', '②', '③']);
  const options = lines.map((l) => {
    const [a, b] = fractionsIn(l);
    return { a: value(a), divisor: value(b), q: value(a) / value(b) };
  });
  const quotients = options.map((o) => o.q);
  const isRight = (o: (typeof options)[number]) => {
    if (ask.includes('가장 큰')) return o.q === Math.max(...quotients);
    if (ask.includes('가장 작은')) return o.q === Math.min(...quotients);
    const limit = ask.includes('나누어지는 수보다') ? o.a : Number(ask.match(/(\d+)보다/)?.[1]);
    // Never a tie, so the wrong ones are clearly wrong
    expect(Math.abs(o.q - limit)).toBeGreaterThan(1e-9);
    return ask.includes('보다 큰') ? o.q > limit : o.q < limit;
  };
  expect(new Set(lines.map((l) => l.slice(2))).size).toBe(3);
  expect(options.flatMap((o, i) => (isRight(o) ? [i + 1] : []))).toEqual([Number(p.correctAnswer)]);
  // Each choice is explained in a sentence that says which number is compared
  const why = p.explanations.at(-1)?.content ?? '';
  for (const choice of ['①은', '②는', '③은']) {
    expect(why).toMatch(new RegExp(`${choice} (나누는 수|나누어지는 수)`));
  }
  expect(why).not.toMatch(/[<>]/);
}

test.each(DIFFICULTIES)('%s quotients match an independent calculation', (difficulty) => {
  const counts: Record<string, number> = {};
  const questions: Record<string, Set<string>> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateFractionDivProblem(difficulty);
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    questions[p.subtopic] ??= new Set();
    questions[p.subtopic].add(p.question);
    expect(p.topicId).toBe('fractionDiv');

    if (p.subtopic === COMPARE) {
      checkComparison(p);
      continue;
    }
    expect(p.question).not.toContain('\n');
    const [[a, b], [c, d]] = divisionIn(p);
    const [num, den] = answerFraction(p);
    expect(num * b * c).toBe(den * a * d);
    // Neither a given fraction nor the quotient is left unreduced
    for (const [n, m] of fractionsIn(p.question)) expect(m === 1 || gcd(n % m, m) === 1).toBe(true);
    // The quotient is not simply 1
    expect(num).not.toBe(den);
    // A fraction such as 119/36 is hard to reach in your head; a whole quotient may be bigger
    if (p.answerType === 'fraction') expect(Math.max(num, den)).toBeLessThanOrEqual(30);

    if (p.subtopic === '자연수 ÷ 자연수') expect(a % c).not.toBe(0);
    if (p.subtopic === SAME_DEN) {
      expect(b).toBe(d);
      expect(c).toBeGreaterThan(1);
      if (difficulty === 'easy') expect(den).toBe(1);
    }
    // Two lengths of one shape stay within 1 : 6, so a 6m × 1/24m rectangle never comes up
    if (/직사각형|평행사변형|인 삼각형/.test(p.question)) {
      const ratio = num / den / (c / d);
      expect(Math.max(ratio, 1 / ratio)).toBeLessThanOrEqual(6 + 1e-9);
    }
    // Hard finds the number first and then divides it, which takes one more step than medium
    if (p.subtopic === '어떤 수 구하기') {
      expect(/곱했더니|나눈 몫/.test(p.question)).toBe(difficulty === 'hard');
      // The answer does not already stand in the question
      expect(p.question.match(/\d+(?:\/\d+)?/g)?.slice(0, 3)).not.toContain(formatAnswer(p));
    }
    if (p.subtopic === '분수의 나눗셈') expect(b).not.toBe(d);
    // Only easy keeps to dividing by a natural number, apart from equal denominators
    if (difficulty === 'easy' && p.subtopic !== SAME_DEN) expect(d).toBe(1);
    if (difficulty === 'hard') expect(d).toBeGreaterThan(1);
  }

  expect(Object.keys(counts).sort()).toEqual([...DIVISION[difficulty]].sort());
  expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.25);
  for (const kinds of Object.values(questions)) expect(kinds.size).toBeGreaterThanOrEqual(15);
});

test('dividing is only in the 6th grade unit', () => {
  for (const difficulty of DIFFICULTIES) {
    const counts: Record<string, number> = {};
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionProblem(difficulty);
      counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
      expect(p.question).not.toContain('÷');
      expect(`${p.subtopic} ${p.hint}`).not.toMatch(/÷|나눗셈/);
    }
    expect(Object.keys(counts).sort()).toEqual([...GRADE5[difficulty]].sort());
    expect(Object.keys(counts).filter((s) => DIVISION[difficulty].includes(s))).toEqual([]);
    expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.15);
  }
});

test('new 5th grade fraction answers follow from the question', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionProblem(difficulty);
      const [num, den] = answerFraction(p);
      const n = fractionsIn(expression(p) || p.question);
      if (p.subtopic === '세 분수의 덧셈과 뺄셈') {
        const [op1, op2] = [...expression(p).matchAll(/ ([+-]) /g)].map((m) => m[1]);
        const [x, y, z] = n.map(value);
        const partial = op1 === '+' ? x + y : x - y;
        expect(partial).toBeGreaterThan(0);
        expect(num / den).toBeCloseTo(op2 === '+' ? partial + z : partial - z, 9);
        expect(new Set(n.map(([, d]) => d)).size).toBe(3);
        // A common denominator small enough to find in your head
        expect(24 % den === 0 || 20 % den === 0 || 18 % den === 0).toBe(true);
      } else if (p.subtopic === '분수의 덧셈과 뺄셈 문장제') {
        const [[a, b], [c, d]] = n;
        const sum = p.question.includes('모두');
        expect(num * b * d).toBe(den * (sum ? a * d + c * b : a * d - c * b));
        expect(b).not.toBe(d);
        expect(num).toBeGreaterThan(0);
      } else if (p.subtopic === '대분수의 곱셈') {
        const [[a, b], [c, d]] = n;
        expect(num * b * d).toBe(den * a * c);
        expect(a).toBeGreaterThan(b);
      } else if (p.subtopic === REUSABLE) {
        const [[a, b]] = n;
        const usable = Array.from({ length: a }, (_, k) => k + 1).filter(
          (k) => k > 1 && a % k === 0 && b % k === 0,
        );
        expect(num).toBe(p.question.includes('몇 개') ? usable.length : Math.max(...usable));
        // With a single common factor there would be nothing to look for
        expect(usable.length).toBeGreaterThan(1);
      }
    }
  }
});

test('fraction wording, sizes and explanations follow the shared rules', () => {
  for (const generate of [generateFractionDivProblem, generateFractionProblem]) {
    for (const difficulty of DIFFICULTIES) {
      for (let i = 0; i < RUNS; i++) {
        const p = generate(difficulty);
        const answer = formatAnswer(p);
        const [num, den] = answerFraction(p);
        const contents = p.explanations.map((e) => e.content);
        const all = [p.subtopic, p.question, p.hint, ...contents].join(' ');

        expect(all).not.toMatch(/NaN|undefined|Infinity|역수|거꾸로|GCD|LCM/);
        // Dividing by 1/5 is "× 5", never "× 5/1"
        expect(all).not.toMatch(/\d\/1(?!\d)/);
        expect(checkAnswer(p, answer)).toBe('correct');
        expect(num).toBeGreaterThan(0);
        if (p.answerType === 'fraction') expect(gcd(num, den)).toBe(1);
        expect(
          Math.max(num, den, ...(p.question.match(/\d+/g) ?? []).map(Number)),
        ).toBeLessThanOrEqual(200);

        // The answer box takes no mixed number, so an answer over 1 says how to write it
        if (num > den && den > 1) expect(p.question).toMatch(/가분수로|가분수인/);
        // A worked example such as "2와 1/3 = 7/3" must not be the answer itself
        expect(p.hint).not.toMatch(new RegExp(`= ${answer}(?![\\d/])`));

        const steps = p.explanations.flatMap((e) => e.title.match(/^(\d+)단계: ./)?.[1] ?? []);
        expect(steps).toEqual(steps.map((_, k) => `${k + 1}`));
        expect(steps.length).toBeGreaterThanOrEqual(1);
        const shown = contents.at(-1)?.match(/\d+(?:\.\d+)?(?:\/\d+)?/g) ?? [];
        if (!shown.includes(answer)) throw new Error(`${p.subtopic}: "${contents.at(-1)}"`);
      }
    }
  }
});

// Exact value of a calculation such as "2와 1/3 ÷ 4/5", "(3 × 4) / (5 × 4)" or "9 ÷ 3 × 4";
// null when the text is anything else
function evaluate(text: string): Frac | null {
  const tokens = text.match(/\d+[와과] \d+\/\d+|\d+\/\d+|\d+|[+\-×÷()/]|\S/g) ?? [];
  let at = 0;
  const lowest = ([n, d]: Frac): Frac => {
    const k = gcd(Math.abs(n), d) || 1;
    return [n / k, d / k];
  };
  const primary = (): Frac => {
    const token = tokens[at++] ?? '';
    if (token === '(') {
      const inside = sum();
      if (tokens[at++] !== ')') throw new Error('unclosed');
      return inside;
    }
    const [, w, a, b, c, d, n] =
      token.match(/^(?:(\d+)[와과] (\d+)\/(\d+)|(\d+)\/(\d+)|(\d+))$/) ?? [];
    if (w) return [Number(w) * Number(b) + Number(a), Number(b)];
    if (c) return [Number(c), Number(d)];
    if (n) return [Number(n), 1];
    throw new Error(`not a number: ${token}`);
  };
  // "(3 × 4) / (5 × 4)" and "(3 × 5)/2": a fraction bar under a bracket
  const factor = (): Frac => {
    const [a, b] = primary();
    if (tokens[at] !== '/') return [a, b];
    at++;
    const [c, d] = primary();
    return lowest([a * d, b * c]);
  };
  const term = (): Frac => {
    let [a, b] = factor();
    while (tokens[at] === '×' || tokens[at] === '÷') {
      const op = tokens[at++];
      const [c, d] = factor();
      [a, b] = lowest(op === '×' ? [a * c, b * d] : [a * d, b * c]);
    }
    return [a, b];
  };
  const sum = (): Frac => {
    let [a, b] = term();
    while (tokens[at] === '+' || tokens[at] === '-') {
      const op = tokens[at++];
      const [c, d] = term();
      [a, b] = lowest([op === '+' ? a * d + c * b : a * d - c * b, b * d]);
    }
    return [a, b];
  };
  try {
    const result = sum();
    return at === tokens.length ? result : null;
  } catch {
    return null;
  }
}

// The two sides of every "=", "<" and ">" in a line, as far as each side is a calculation:
// "그래서 16/5 ÷ 4 = 4/5예요." gives ["16/5 ÷ 4", "=", "4/5"]
function relationsIn(line: string): [left: string, sign: string, right: string][] {
  const RUN = String.raw`(?:\d+[와과] \d+\/\d+|[\d\s+\-×÷()/])`;
  const parts = line.split(/([=<>])/);
  const found: [string, string, string][] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const left = parts[i - 1].match(new RegExp(`${RUN}+$`))?.[0].trim() ?? '';
    const right = parts[i + 1].match(new RegExp(`^${RUN}+`))?.[0].trim() ?? '';
    // "7 ÷ 2 = 3 ... 1" is a quotient with a remainder, not an equation
    if (/^\s*\d+ \.\.\./.test(parts[i + 1])) continue;
    if (left && right) found.push([left, parts[i], right]);
  }
  return found;
}

test('every equation and comparison in a hint or a worked answer is true', () => {
  expect(evaluate('2와 1/3 ÷ 4/5')).toEqual([35, 12]);
  expect(evaluate('(3 × 4) / (5 × 4)')).toEqual([3, 5]);
  expect(evaluate('(3 × 5)/2')).toEqual([15, 2]);
  expect(evaluate('9 ÷ 3 × 4')).toEqual([12, 1]);
  expect(evaluate('1/2 + 2/3 - 1/6')).toEqual([1, 1]);
  expect(evaluate('× 2/3')).toBeNull();
  expect(relationsIn('그래서 16/5 ÷ 4 = 4/5예요.')).toEqual([['16/5 ÷ 4', '=', '4/5']]);
  expect(relationsIn('12 ÷ 4 = 3, 20 ÷ 4 = 5')).toHaveLength(2);
  expect(relationsIn('7 ÷ 2 = 3 ... 1')).toEqual([]);

  for (const generate of [generateFractionDivProblem, generateFractionProblem]) {
    for (const difficulty of DIFFICULTIES) {
      let checked = 0;
      for (let i = 0; i < RUNS; i++) {
        const p = generate(difficulty);
        const lines = [p.hint, ...p.explanations.map((e) => e.content)].flatMap((t) =>
          t.split('\n'),
        );
        for (const line of lines) {
          for (const [left, sign, right] of relationsIn(line)) {
            const [l, r] = [evaluate(left), evaluate(right)];
            if (!l || !r) continue;
            const [x, y] = [l[0] * r[1], r[0] * l[1]];
            const holds = sign === '=' ? x === y : sign === '<' ? x < y : x > y;
            if (!holds) throw new Error(`${p.subtopic}: "${left} ${sign} ${right}" in "${line}"`);
            checked++;
          }
        }
      }
      // Nearly every worked answer has a calculation to check
      expect(checked).toBeGreaterThan(RUNS);
    }
  }
});

// Kinds worked out by turning ÷ (분수) into ×
const FLIPPED = ['분수의 나눗셈', '대분수 ÷ 분수', '분수의 나눗셈 문장제'];

test('a division by a fraction is turned into a product that is reduced before it is multiplied', () => {
  const seen = { reducedFirst: 0, multipliedOnly: 0 };
  for (const difficulty of ['medium', 'hard'] as const) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionDivProblem(difficulty);
      if (!FLIPPED.includes(p.subtopic)) continue;
      const [[a, b], [c, d]] = divisionIn(p);
      const show = ([n, m]: Frac) => (m === 1 ? `${n}` : `${n}/${m}`);
      const numbered = p.explanations.filter((e) => /^\d+단계/.test(e.title));
      const flip = numbered.find((e) => e.title.endsWith('곱셈으로 바꾸기'));
      // "5/2 × 6/5 = 3" used to appear without the division it came from
      expect(flip?.content).toContain(
        `${show([a, b])} ÷ ${show([c, d])} = ${show([a, b])} × ${show([d, c])}`,
      );
      expect(flip?.content).toContain(`나누는 수 ${show([c, d])}의 분모와 분자를 바꾸어 곱해요.`);

      const cancels = gcd(a, c) > 1 || gcd(d, b) > 1;
      const last = numbered.at(-1);
      expect(last?.title.endsWith('약분하여 곱하기')).toBe(cancels);
      // 17/6 ÷ 5/6 is never multiplied out to 102/30 first
      const raw = new RegExp(`(?<!\\d)${a * d}/${b * c}(?!\\d)`);
      if (cancels) expect(numbered.map((e) => e.content).join('\n')).not.toMatch(raw);
      seen[cancels ? 'reducedFirst' : 'multipliedOnly']++;
    }
  }
  expect(seen.reducedFirst).toBeGreaterThan(100);
  expect(seen.multipliedOnly).toBeGreaterThan(100);
});

test('worked answers keep to small numbers and a word problem ends with its unit', () => {
  const UNIT: Record<string, RegExp> = {
    '똑같이 나누기 문장제':
      /^한 (명이|모둠이) .+ (\S+?)(L|m|kg)(이에요|예요)\.$|^하루에 걸은 거리는 (\S+?)km예요\.$/,
    '나눗셈으로 길이 구하기': /^(한 변은|세로는|높이는) (\S+?)m예요\.$/,
    '분수의 나눗셈 문장제':
      /^(끈은 모두 \d+도막이 돼요|병은 \d+개 필요해요|빵을 \d+개 만들 수 있어요)\.$/,
    '1만큼의 양 구하기': /(는|은) (\S+?)(km|m²|kg|L)(이에요|예요)\.$/,
  };
  const seen = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionDivProblem(difficulty);
      const contents = p.explanations.map((e) => e.content);
      const numbers = contents.flatMap((t) => (t.match(/\d+/g) ?? []).map(Number));
      // 77/9 × 9/7 used to be worked out through 693/63; only a whole-number answer may pass 99
      const limit = p.subtopic === '어떤 수 구하기' ? 200 : 99;
      if (Math.max(...numbers) > limit) throw new Error(`${p.subtopic}: ${contents.join(' | ')}`);

      if (!(p.subtopic in UNIT)) continue;
      seen.add(p.subtopic);
      // The numbered steps end by saying the answer with its unit; "다른 방법" comes after them
      const numbered = p.explanations.filter((e) => /^\d+단계/.test(e.title));
      const closing = numbered.at(-1)?.content.split('\n').at(-1) ?? '';
      expect(closing).toMatch(UNIT[p.subtopic]);
      expect(closing.match(/\d+(?:\/\d+)?/g)).toContain(formatAnswer(p));
    }
  }
  expect([...seen].sort()).toEqual(Object.keys(UNIT).sort());
});

test('both fraction labs render, and only the 6th grade one divides', async () => {
  const { FractionDivLab } = await importLabs(() => import('../../components/Lab/FractionDivLab'));
  const { FractionsLab } = await importLabs(() => import('../../components/Lab/FractionsLab'));

  const division = renderToStaticMarkup(createElement(FractionDivLab));
  expect(division).not.toMatch(/NaN|undefined|Infinity|역수|거꾸로/);
  // 1/2 ÷ 1/6 = 3 ÷ 1 and 6 ÷ 3/4 = 6 ÷ 3 × 4
  expect(division).toContain('3 ÷ 1 =');
  expect(division).toContain('6 ÷ 3 × 4 =');
  const pictures = [...division.matchAll(/role="img" aria-label="([^"]+)"/g)].map((m) => m[1]);
  expect(pictures).toHaveLength(3);
  for (const label of pictures) expect(label).toMatch(/[가-힣]/);

  const grade5 = renderToStaticMarkup(createElement(FractionsLab));
  expect(grade5).not.toMatch(/NaN|undefined|Infinity|÷|나눗셈/);
  for (const mode of ['통분과 덧셈', '통분과 뺄셈', '곱셈']) expect(grade5).toContain(mode);
});

test('each fraction lab opens with the ideas it shows', async () => {
  const { FractionDivLab } = await importLabs(() => import('../../components/Lab/FractionDivLab'));
  const { CONCEPTS, FractionsLab } = await importLabs(
    () => import('../../components/Lab/FractionsLab'),
  );
  // The card as a child reads it, with each stacked fraction written as a/b
  const card = (html: string) =>
    (html.match(/<section aria-labelledby=.*?<\/section>/)?.[0] ?? '')
      .replace(/<span class="sr-only">[^<]*<\/span>/g, '')
      .replace(
        /<span class="px-0.5">([^<]*)<\/span><span class="px-0.5 border-t[^"]*">([^<]*)<\/span>/g,
        '$1/$2',
      )
      .replace(/<\/li>|<\/h4>|<\/ul>/g, '\n')
      .replace(/<[^>]+>/g, '');
  const holds = (example: string) => {
    const sides = example.split(' = ').map((side) => evaluate(side) ?? [0, 0]);
    expect(sides.length).toBeGreaterThanOrEqual(2);
    // 6/12 and 1/2 are the same number
    const [a, b] = sides[0];
    for (const [c, d] of sides) {
      // A side that is not a calculation was read as 0/0
      expect(d).toBeGreaterThan(0);
      expect(c * b).toBe(a * d);
    }
  };

  // One tab at a time: the card follows the tab, and the first tab is the one drawn at the start
  expect(Object.keys(CONCEPTS)).toEqual(['addition', 'subtraction', 'multiplication']);
  for (const { points, example } of Object.values(CONCEPTS)) {
    expect(points.length).toBeGreaterThanOrEqual(2);
    expect(points.length).toBeLessThanOrEqual(3);
    for (const point of points) {
      // One short sentence each, and nothing from the 6th grade unit
      expect(point.length).toBeLessThanOrEqual(42);
      expect(point).toMatch(/[요]\.$/);
      expect(point).not.toMatch(/÷|나눗셈|입니다/);
    }
    holds(example);
  }
  expect(new Set(Object.values(CONCEPTS).map((c) => c.example)).size).toBe(3);
  const grade5 = card(renderToStaticMarkup(createElement(FractionsLab)));
  expect(grade5.split('\n')).toEqual([
    '핵심 개념',
    ...CONCEPTS.addition.points,
    '',
    `예${CONCEPTS.addition.example}`,
  ]);

  const division = renderToStaticMarkup(createElement(FractionDivLab));
  const [title, ...lines] = card(division).split('\n');
  expect(title).toBe('핵심 개념');
  const example = lines.at(-1) ?? '';
  const points = lines.slice(0, -2);
  expect(points).toHaveLength(3);
  for (const point of points) expect(point.length).toBeLessThanOrEqual(42);
  expect(points.join(' ')).not.toMatch(/역수|거꾸로|입니다/);
  expect(example.startsWith('예')).toBe(true);
  holds(example.slice(1));
  // The card comes before the list of steps and the three activities
  expect(division.indexOf('핵심 개념')).toBeLessThan(division.indexOf('실험 순서'));
  expect(division.indexOf('실험 순서')).toBeLessThan(
    division.indexOf('1. 몇 번 덜어 낼 수 있을까요?'),
  );
});

test('a fraction stays on one line with its whole number and particle', () => {
  const draw = (text: string) => renderToStaticMarkup(createElement(MathText, { text }));
  const kept = (text: string) =>
    [
      ...draw(text).matchAll(
        /<span class="whitespace-nowrap">(.*?)<\/span><\/span>([^<]*)<\/span>/g,
      ),
    ].map(([, before, after]) => `${before.split('<')[0]}|${after}`);
  expect(kept('넓이가 1과 4/5m²이고, 가로가 2/3m인 벽')).toEqual(['1|m²이고,', '|m인']);
  expect(kept('가능성은 반반(1/2)이에요.')).toEqual(['반반(|)이에요.']);
  expect(kept('2와 1/3 ÷ 4/5')).toEqual(['2|', '|']);
  // Nothing is lost or doubled around the kept pieces
  const plain = draw('처음 1과 4/5m를\n3/4으로 나눠요.').replace(
    /<span class="sr-only">[^<]*<\/span>/g,
    '',
  );
  expect(plain.replace(/<br\/>/g, '/').replace(/<[^>]*>/g, '')).toBe('처음 145m를/34으로 나눠요.');
});
