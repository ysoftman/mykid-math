import { expect, test } from 'bun:test';
import { createElement, type FC, isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { gcd } from '../mathHelpers';
import { importLabs } from '../testHelpers';
import { generateDecimalDivProblem } from './decimalDiv';
import { generateDecimalProblem } from './decimals';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const NUMBER = /\d+(?:\.\d+)?/g;

const numbers = (text: string) => (text.match(NUMBER) ?? []).map(Number);
// "3/4" or "0.7" as a number
const toNumber = (text: string) => {
  const [num, den = 1] = text.split('/').map(Number);
  return num / den;
};
// Numbers matched by the groups of a pattern that must be in the text
const read = (text: string, pattern: RegExp) => {
  const match = text.match(pattern);
  if (!match) throw new Error(`${pattern} not in "${text}"`);
  return match.slice(1).map(Number);
};

const DIV_SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '소수 ÷ 자연수',
    '몫의 소수점 위치',
    '몫을 소수로 나타내기',
    '0.1, 0.01의 개수로 나누기',
    '소수의 나눗셈 문장제',
  ],
  medium: [
    '소수 ÷ 자연수',
    '0을 내려 계산하는 나눗셈',
    '몫의 소수 첫째 자리가 0인 나눗셈',
    '몫의 소수점 위치',
    '몫을 소수로 나타내기',
    '소수의 나눗셈',
    '자릿수가 다른 소수의 나눗셈',
    '자연수 ÷ 소수',
    '몫이 같은 나눗셈',
    '소수의 나눗셈 문장제',
    '곱셈식에서 모르는 수 구하기',
    '몫을 반올림하여 나타내기',
    '나누어 주고 남는 양',
  ],
  hard: [
    '몫을 소수로 나타내기',
    '소수의 나눗셈',
    '자릿수가 다른 소수의 나눗셈',
    '자연수 ÷ 소수',
    '몫이 같은 나눗셈',
    '소수의 나눗셈 문장제',
    '곱셈식에서 모르는 수 구하기',
    '몫을 반올림하여 나타내기',
    '나누어 주고 남는 양',
  ],
};

// [total, part] of each story, read from the sentence
const STORY_PATTERNS: [pattern: RegExp, totalFirst: boolean][] = [
  [/^끈 ([\d.]+)m를 (\d+)명이/, true],
  [/상자 (\d+)개의 무게를 재었더니 ([\d.]+)kg/, false],
  [/^주스 ([\d.]+)L를 병 (\d+)개에/, true],
  [/걸어 (\d+)일 동안 모두 ([\d.]+)km/, false],
  [/^길이가 ([\d.]+)m인 철사를 ([\d.]+)m씩/, true],
  [/^쌀 ([\d.]+)kg을 한 봉지에 ([\d.]+)kg씩/, true],
  [/^우유 ([\d.]+)L를 한 컵에 ([\d.]+)L씩/, true],
  [/도서관까지의 거리는 ([\d.]+)km이고, 집에서 학교까지의 거리는 ([\d.]+)km/, true],
  [/^철근 ([\d.]+)m의 무게가 ([\d.]+)kg/, false],
  [/^페인트 ([\d.]+)L로 벽 ([\d.]+)m²/, false],
  [/^넓이가 ([\d.]+)m²인 .* 세로가 ([\d.]+)m이면/, true],
  [/^파란 끈의 길이는 ([\d.]+)m, 빨간 끈의 길이는 ([\d.]+)m/, true],
];

// The answer worked out again from the question only
function solveDivision({ question, subtopic }: Problem): number {
  switch (subtopic) {
    case '몫을 반올림하여 나타내기': {
      const [a, b] = numbers(question);
      const places = question.includes('첫째') ? 1 : 2;
      const cut = Math.floor((a * 10 ** (places + 1)) / b);
      return Math.floor((cut + 5) / 10) / 10 ** places;
    }
    case '나누어 주고 남는 양': {
      const [total, each] = numbers(question);
      expect(Number.isInteger(each)).toBe(true);
      return (Math.round(total * 10) % (each * 10)) / 10;
    }
    case '몫의 소수점 위치': {
      const [product, n, quotient] = read(question, /^(\d+) ÷ (\d+) = (\d+)임을/);
      expect(product / n).toBe(quotient);
      const [a, b] = read(question, /이용하여 ([\d.]+) ÷ ([\d.]+)의 몫/);
      return a / b;
    }
    case '0.1, 0.01의 개수로 나누기': {
      const [a, unitA, countA, b, unitB, countB] = numbers(question);
      expect(unitA).toBe(unitB);
      expect(a).toBeCloseTo(unitA * countA, 9);
      expect(b).toBeCloseTo(unitB * countB, 9);
      const [c, d] = read(question, /([\d.]+) ÷ ([\d.]+)의 몫/);
      expect([c, d]).toEqual([a, b]);
      return a / b;
    }
    case '몫이 같은 나눗셈': {
      const [, a, b, c, d] = question.match(/: {2}([\d.]+) ÷ ([\d.]+) = (\S+) ÷ (\S+)$/) ?? [];
      const quotient = Number(a) / Number(b);
      return c === '□' ? quotient * Number(d) : Number(c) / quotient;
    }
    case '곱셈식에서 모르는 수 구하기': {
      const [by, result] = question.includes('□')
        ? read(question, /□ × ([\d.]+) = ([\d.]+)$/)
        : read(question, /어떤 수에 ([\d.]+)[을를] 곱했더니 ([\d.]+)[이가] 되었습니다/);
      return result / by;
    }
    case '소수의 나눗셈 문장제': {
      const story = STORY_PATTERNS.find(([pattern]) => pattern.test(question));
      if (!story) throw new Error(`unknown story: ${question}`);
      const [x, y] = read(question, story[0]);
      return story[1] ? x / y : y / x;
    }
    default: {
      const [a, b] = read(question, /([\d.]+) ÷ ([\d.]+)(?:의 몫을 소수로 나타내세요\.)?$/);
      return a / b;
    }
  }
}

// What every problem of both units keeps to
function checkCommon(p: Problem, largest = 200) {
  const text = JSON.stringify(p);
  expect(text).not.toMatch(/NaN|undefined|Infinity/);
  // Float error would show up as a long tail such as 0.30000000000000004
  expect(text).not.toMatch(/\d\.\d{4,}/);
  expect(p.question).not.toContain('\n');
  expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
  expect(p.explanations.map((e) => e.title.match(/^(\d+)단계: /)?.[1])).toEqual(
    p.explanations.map((_, i) => String(i + 1)),
  );
  const last = p.explanations.at(-1)?.content ?? '';
  expect(last.match(/\d+(?:\.\d+)?(?:\/\d+)?/g)?.map(toNumber)).toContain(
    toNumber(formatAnswer(p)),
  );
  if (p.answerType === 'number') {
    const answer = Number(p.correctAnswer);
    expect(answer).toBeGreaterThan(0);
    if (Math.max(answer, ...numbers(p.question)) > largest) {
      throw new Error(`${p.subtopic}: too large in "${p.question}"`);
    }
  }
}

test.each(DIFFICULTIES)('%s divisions match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateDecimalDivProblem(difficulty);
    seen.add(p.subtopic);
    expect(p.topicId).toBe('decimalDiv');
    expect(p.answerType).toBe('number');
    checkCommon(p);
    const answer = Number(p.correctAnswer);
    expect(solveDivision(p)).toBeCloseTo(answer, 9);
    // Neither the question nor the hint gives the answer away (10 and 100 are multipliers)
    expect(numbers(p.question)).not.toContain(answer);
    if (answer !== 10 && answer !== 100) expect(numbers(p.hint)).not.toContain(answer);
  }
  expect([...seen].sort()).toEqual([...DIV_SUBTOPICS[difficulty]].sort());
});

test('each kind of division has the numbers its name promises', () => {
  const places = (n: number) => String(n).split('.')[1]?.length ?? 0;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateDecimalDivProblem(difficulty);
      const answer = Number(p.correctAnswer);
      const [a, b] = numbers(p.question);
      if (p.subtopic === '소수 ÷ 자연수') {
        expect([places(a) > 0, places(b), places(answer)]).toEqual([true, 0, places(a)]);
      } else if (p.subtopic === '0을 내려 계산하는 나눗셈') {
        expect([places(a), places(b), places(answer)]).toEqual([1, 0, 2]);
      } else if (p.subtopic === '몫의 소수 첫째 자리가 0인 나눗셈') {
        expect(String(answer)).toMatch(/^[1-4]\.0[1-9]$/);
        expect(places(b)).toBe(0);
      } else if (p.subtopic === '소수의 나눗셈') {
        expect(places(a)).toBe(places(b));
        expect(places(a)).toBeGreaterThan(0);
        expect(places(answer)).toBe(difficulty === 'hard' ? 1 : 0);
      } else if (p.subtopic === '자릿수가 다른 소수의 나눗셈') {
        expect(places(a)).not.toBe(places(b));
        expect(Math.min(places(a), places(b))).toBe(1);
      } else if (p.subtopic === '자연수 ÷ 소수') {
        expect([places(a), places(b), places(answer)]).toEqual([
          0,
          difficulty === 'hard' ? 2 : 1,
          0,
        ]);
      } else if (p.subtopic === '몫을 소수로 나타내기') {
        expect([places(a), places(b)]).toEqual([0, 0]);
        expect(gcd(a, b)).toBe(1);
        expect(places(answer)).toBeGreaterThan(0);
      } else if (p.subtopic === '몫을 반올림하여 나타내기') {
        // Rounding must change something, and the written answer keeps every asked place
        expect(places(answer)).toBe(difficulty === 'hard' ? 2 : 1);
        expect(Math.abs(a / b - answer)).toBeGreaterThan(1e-6);
      } else if (p.subtopic === '나누어 주고 남는 양') {
        expect(places(answer)).toBe(1);
        expect(answer).toBeLessThan(b);
        expect(a).toBeGreaterThan(b);
      }
    }
  }
});

// Dividing by a decimal is 2nd term work, so easy only has the version that counts 0.1 and 0.01
test('easy divides by natural numbers', () => {
  for (let i = 0; i < RUNS; i++) {
    const p = generateDecimalDivProblem('easy');
    if (p.subtopic === '0.1, 0.01의 개수로 나누기') continue;
    expect(p.explanations.map((e) => e.title).join()).not.toContain('소수점 옮기기 (');
    for (const [, divisor] of p.question.matchAll(/÷ ([\d.]+)/g)) {
      expect(Number.isInteger(Number(divisor))).toBe(true);
    }
  }
});

const titlesOf = (p: Problem) => p.explanations.map((e) => e.title.replace(/^\d+단계: /, ''));
const linesOf = (p: Problem, title: string) => {
  const step = p.explanations.find((e) => e.title.replace(/^\d+단계: /, '') === title);
  if (!step) throw new Error(`no step "${title}" in ${p.subtopic}: ${p.question}`);
  return step.content.split('\n');
};
const eachDivision = (check: (p: Problem) => void) => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) check(generateDecimalDivProblem(difficulty));
  }
};
// A decimal as a whole count of thousandths, so products are compared without float error
const thousandths = (n: number) => Math.round(n * 1000);
// How a sentence ends after a number: 영, 일, 삼, 육, 칠 and 팔 end in a consonant
const endOf = (n: number | string) => ('013678'.includes(String(n).slice(-1)) ? '이에요' : '예요');
// After a unit it goes by how the unit is read: 킬로그램, 도막 and 컵 end in a consonant
const UNIT_END: Record<string, string> = {
  kg: '이에요',
  도막: '이에요',
  컵: '이에요',
  m: '예요',
  km: '예요',
  L: '예요',
  'm²': '예요',
  개: '예요',
  배: '예요',
};

// Every other unit says "이에요/예요"; these explanations ended in "입니다"
test('explanations and hints are in the spoken tone of the other units', () => {
  const seen = new Set<string>();
  eachDivision((p) => {
    for (const text of [p.hint, ...p.explanations.map((e) => e.content)]) {
      for (const line of text.split('\n')) {
        if (/습니다|입니다|합니다|됩니다/.test(line)) throw new Error(`${p.subtopic}: "${line}"`);
        // A sentence ends in 요, or the line is the expression the sentence above announced
        if (!/(요[.!]|\d|\d\.\.\.)$/.test(line)) throw new Error(`${p.subtopic}: "${line}"`);
        // A fraction is read from its numerator, as in 75/100예요
        for (const [, n, end] of line.matchAll(/(\d+(?:\.\d+)?)(?:\/\d+)?(이에요|예요)/g)) {
          expect(`${n}${end}`).toBe(`${n}${endOf(n)}`);
          seen.add(end);
        }
        for (const [, unit, end] of line.matchAll(/\d(m²|km|kg|m|L|도막|개|컵|배)(이에요|예요)/g)) {
          expect(`${unit}${end}`).toBe(`${unit}${UNIT_END[unit]}`);
          seen.add(`${unit}${end}`);
        }
      }
    }
    // The question keeps the tone of a textbook
    expect(p.question).toMatch(/(세요|나요\?|가요\?)/);
  });
  expect([...seen].sort()).toEqual(
    [...Object.entries(UNIT_END).map(([unit, end]) => `${unit}${end}`), '예요', '이에요'].sort(),
  );
});

test('explanations are in short spoken lines', () => {
  eachDivision((p) => {
    for (const { content } of p.explanations) {
      // "~이므로" and "~되도록 ... 합니다: 식" were the long written forms
      expect(content).not.toMatch(/이므로|되도록/);
      for (const line of content.split('\n')) {
        expect(line.length).toBeGreaterThan(0);
        if (line.length > 46) throw new Error(`${p.subtopic}: long line "${line}"`);
      }
    }
  });
});

// "247 ÷ 19 = 13" was given with no way to reach it
test('a division beyond the times table is worked out from the largest place of the quotient', () => {
  const plain = /^(\d+) ÷ (\d+) = (\d+)(?:이에요|예요)\.$/;
  const byProduct = /^(\d+) × (\d+) = (\d+)(?:이라서|라서) (\d+) ÷ (\d+) = (\d+)(?:이에요|예요)\.$/;
  const taking = /^(\d+) × (\d+) = (\d+)이고, (\d+) - (\d+) = (\d+)[이가] 남아요\.$/;
  const dividing = /^(\d+) ÷ (\d+) = (\d+)(?:이라서|라서) 몫은 ([\d +]+) = (\d+)(?:이에요|예요)\.$/;
  const multiplying =
    /^(\d+) × (\d+) = (\d+)(?:이라서|라서) 몫은 ([\d +]+) = (\d+)(?:이에요|예요)\.$/;
  const kinds = { plain: 0, product: 0, twoParts: 0, threeParts: 0, twoDigitDivisor: 0 };
  eachDivision((p) => {
    const step = p.explanations.find((e) => /: 자연수의 나눗셈(으로)? 계산하기$/.test(e.title));
    if (!step) return;
    const lines = step.content.split('\n');
    // The dividend still has a decimal point, so the step first says to leave it out
    if (step.title.endsWith('나눗셈으로 계산하기')) {
      expect(lines.shift()).toBe('소수점이 없다고 생각하고 자연수처럼 나눠요.');
    }
    let quotient: number;
    if (lines.length === 1 && plain.test(lines[0])) {
      const [a, b, q] = read(lines[0], plain);
      expect([b * q, q < 10, b < 10]).toEqual([a, true, true]);
      kinds.plain++;
      quotient = q;
    } else if (lines.length === 1) {
      const [b, q, a, a2, b2, q2] = read(lines[0], byProduct);
      expect([b * q, a2, b2, q2]).toEqual([a, a, b, q]);
      // One line is enough for 36 × 5 = 180 and for 8 × 20 = 160
      expect(/^[1-9]0*$/.test(String(q))).toBe(true);
      kinds.product++;
      quotient = q;
    } else {
      // 195 is taken away as 100, then 90, and the 5 that is left is divided
      const last = lines.pop() ?? '';
      const taken = lines.map((line) => read(line, taking));
      const divisor = taken[0][0];
      const byTable = divisor < 10;
      const [x, y, z] = read(last, byTable ? dividing : multiplying);
      const [left, by, tail] = byTable ? [x, y, z] : [z, x, y];
      const sum = (last.match(byTable ? dividing : multiplying)?.[4] ?? '')
        .split(' + ')
        .map(Number);
      const q = Number(last.match(/= (\d+)(?:이에요|예요)\.$/)?.[1]);
      let rest = divisor * q;
      for (const [i, [b, part, product, from, minus, remains]] of taken.entries()) {
        expect([b, part, product, from, minus]).toEqual([divisor, sum[i], b * part, rest, product]);
        rest -= product;
        expect(remains).toBe(rest);
      }
      expect([left, by, tail * divisor]).toEqual([rest, divisor, rest]);
      // Each part is one place of the quotient: 100 + 90 + 5
      expect(sum).toEqual([...taken.map((t) => t[1]), tail]);
      expect(sum.map(String).every((part) => /^[1-9]0*$/.test(part))).toBe(true);
      expect(sum.map((part) => String(part).length)).toEqual(
        [...sum.map((part) => String(part).length)].sort((m, n) => n - m),
      );
      expect(new Set(sum.map((part) => String(part).length)).size).toBe(sum.length);
      expect(sum.reduce((m, n) => m + n, 0)).toBe(q);
      kinds[sum.length === 3 ? 'threeParts' : 'twoParts']++;
      if (!byTable) kinds.twoDigitDivisor++;
      quotient = q;
    }
    // The natural quotient has the digits of the answer
    expect([1, 10, 100].map((scale) => quotient / scale)).toContain(Number(p.correctAnswer));
  });
  // A quotient of 100 or more is the rarest, a few dozen in a run
  for (const count of Object.values(kinds)) expect(count).toBeGreaterThan(5);
});

test('moving both decimal points says that the quotient stays the same', () => {
  let moved = 0;
  eachDivision((p) => {
    const step = p.explanations.find((e) => /: 소수점 옮기기 \(10+배\)$/.test(e.title));
    if (!step) return;
    moved++;
    const [how, same, ...rest] = step.content.split('\n');
    expect(rest).toEqual([]);
    const [divisor, factor] = read(
      how,
      /^나누는 수 ([\d.]+)[이가] 자연수가 되게 두 수에 (10+)[을를] 곱해요\.$/,
    );
    expect(step.title.endsWith(`(${factor}배)`)).toBe(true);
    const [a, b, a2, b2] = read(
      same,
      /^([\d.]+) ÷ ([\d.]+)[과와] ([\d.]+) ÷ (\d+)[은는] 몫이 같아요\.$/,
    );
    expect(b).toBe(divisor);
    expect([thousandths(a) * factor, thousandths(b) * factor]).toEqual([
      thousandths(a2),
      thousandths(b2),
    ]);
    // Just far enough for the divisor to be a natural number
    expect(Number.isInteger(b2)).toBe(true);
    expect(Number.isInteger(b2 / 10) && Number.isInteger((b * factor) / 100)).toBe(false);
    expect(a / b).toBeCloseTo(Number(p.correctAnswer), 9);
  });
  expect(moved).toBeGreaterThan(1000);
});

test('bringing down a 0 is its own step', () => {
  let brought = 0;
  eachDivision((p) => {
    const titles = titlesOf(p);
    if (!titles.includes('끝자리에 0 붙이기')) {
      if (p.subtopic === '0을 내려 계산하는 나눗셈') throw new Error(`no 0 in ${p.question}`);
      return;
    }
    brought++;
    expect(['0을 내려 계산하는 나눗셈', '소수의 나눗셈']).toContain(p.subtopic);
    expect(titles.slice(titles.indexOf('끝자리에 0 붙이기'))).toEqual([
      '끝자리에 0 붙이기',
      '자연수의 나눗셈으로 계산하기',
      '몫에 소수점 찍기',
    ]);
    const [why, how] = linesOf(p, '끝자리에 0 붙이기');
    const [value] = read(why, /^([\d.]+)의 끝자리까지 나누어도 나머지가 남아요\.$/);
    const [from, to] = (
      how.match(/^그래서 ([\d.]+)[을를] ([\d.]+)으로 생각하고 0을 내려 계산해요\.$/) ?? []
    ).slice(1);
    expect(Number(from)).toBe(value);
    // 1.3 becomes 1.30, and 48 becomes 48.0
    expect(to).toBe(from.includes('.') ? `${from}0` : `${from}.0`);
    const [padded, whole, part] = (
      linesOf(p, '몫에 소수점 찍기')[0].match(/^([\d.]+)[은는] (\d+)의 1\/(10+)이에요\.$/) ?? []
    ).slice(1);
    expect(padded).toBe(to);
    expect(Number(whole)).toBe(Number(to.replace('.', '')));
    expect(Number(part)).toBe(10 ** to.split('.')[1].length);
  });
  expect(brought).toBeGreaterThan(300);
});

test('a quotient with 0 in its first decimal place is found in two parts', () => {
  eachDivision((p) => {
    if (p.subtopic !== '몫의 소수 첫째 자리가 0인 나눗셈') return;
    const [dividend, n] = numbers(p.question);
    const answer = Number(p.correctAnswer);
    const whole = Math.floor(answer);
    const part = Math.round((answer - whole) * 100);
    expect(titlesOf(p)).toEqual([
      '두 부분으로 갈라 생각하기',
      '자연수 부분 나누기',
      '소수 부분 나누기',
      '두 몫 더하기',
    ]);
    expect(numbers(linesOf(p, '두 부분으로 갈라 생각하기').join(' '))).toEqual([
      dividend,
      whole * n,
      (part * n) / 100,
      n,
    ]);
    expect(thousandths(whole * n) + thousandths((part * n) / 100)).toBe(thousandths(dividend));
    expect(linesOf(p, '자연수 부분 나누기')).toEqual([
      `${whole * n} ÷ ${n} = ${whole}${endOf(whole)}.`,
    ]);
    // 42 ÷ 7 = 6 in the times table gives 0.42 ÷ 7 = 0.06
    expect(numbers(linesOf(p, '소수 부분 나누기').join(' '))).toEqual([
      part * n,
      n,
      part,
      (part * n) / 100,
      n,
      part / 100,
    ]);
    expect(linesOf(p, '두 몫 더하기')).toEqual([
      `${whole} + ${part / 100} = ${answer}${endOf(answer)}.`,
      '소수 첫째 자리의 0을 빠뜨리지 않도록 조심해요.',
    ]);
  });
});

test('a quotient is written as a decimal through a fraction over 10, 100 or 1000', () => {
  const split = /^(\d+) × (\d+) = (\d+) × (\d+) \+ (\d+) × (\d+) = (\d+) \+ (\d+) = (\d+)$/;
  const seen = { mixed: 0, split: 0 };
  eachDivision((p) => {
    if (p.subtopic !== '몫을 소수로 나타내기') return;
    const [a, b] = numbers(p.question);
    const den = [10, 100, 1000].find((d) => d % b === 0) ?? 0;
    const factor = den / b;
    // 19 ÷ 4 needed 19 × 25; as 4와 3/4 it needs 3 × 25
    const mixed = a > b && factor >= 25;
    const whole = mixed ? Math.floor(a / b) : 0;
    const num = a - whole * b;
    const make = `분모를 ${den}으로 만들기`;
    expect(titlesOf(p)).toEqual([
      '분수로 나타내기',
      ...(mixed ? ['대분수로 바꾸기'] : []),
      make,
      '소수로 나타내기',
    ]);
    expect(linesOf(p, '분수로 나타내기')).toEqual([
      '나눗셈의 몫은 분수로 나타낼 수 있어요.',
      `${a} ÷ ${b} = ${a}/${b}`,
    ]);
    if (mixed) {
      seen.mixed++;
      expect(num).toBeLessThan(b);
      const [said, written] = linesOf(p, '대분수로 바꾸기');
      expect(numbers(said)).toEqual([a, b, whole, num]);
      expect(said).toMatch(/^\d+ ÷ \d+의 몫은 \d+이고 \d+[이가] 남아요\.$/);
      expect(written).toMatch(
        new RegExp(`^그래서 ${a}/${b} = ${whole}[과와] ${num}/${b}${endOf(num)}\\.$`),
      );
    }
    const [bottom, top, product, ...rest] = linesOf(p, make);
    expect(rest).toEqual([]);
    expect(read(bottom, /^분모 (\d+)에 (\d+)[을를] 곱하면 (\d+)이 돼요\.$/)).toEqual([
      b,
      factor,
      den,
    ]);
    expect(
      read(top, /^분자에도 (\d+)[을를] 곱하면 (\d+)\/(\d+) = (\d+)\/(\d+)(?:이에요|예요)\.$/),
    ).toEqual([factor, num, b, num * factor, den]);
    // What is left beyond the times table, such as 13 × 25 and 7 × 125, is shown in two parts
    const beyond = (num >= 10 && factor >= 25) || (num > 1 && factor === 125);
    expect(product !== undefined).toBe(beyond);
    if (product) {
      seen.split++;
      const [x, y, m1, n1, m2, n2, part1, part2, total] = read(product, split);
      expect([x, y, total]).toEqual([num, factor, num * factor]);
      expect([m1 * n1, m2 * n2, part1 + part2]).toEqual([part1, part2, total]);
      expect(factor === 125 ? [m1, m2, n1 + n2] : [n1, n2, m1 + m2]).toEqual(
        factor === 125 ? [x, x, y] : [y, y, x],
      );
    }
    const [value, last] = linesOf(p, '소수로 나타내기');
    const places = String(den).length - 1;
    if (mixed) {
      const decimal = (num * factor) / den;
      expect(value).toMatch(new RegExp(`^${num * factor}/${den} = ${decimal}(이에요|예요)\\.$`));
      expect(last).toMatch(
        new RegExp(
          `^자연수 부분 ${whole}[을를] 더하면 ${whole} \\+ ${decimal} = ${p.correctAnswer}${endOf(String(p.correctAnswer))}\\.$`,
        ),
      );
    } else {
      expect(value).toBe(`분모가 ${den}이면 소수 ${['한', '두', '세'][places - 1]} 자리 수예요.`);
      expect(last).toBe(
        `${num * factor}/${den} = ${p.correctAnswer}${endOf(String(p.correctAnswer))}.`,
      );
      // The numerator never ends in 0, so the decimal has exactly that many places
      expect(String(p.correctAnswer).split('.')[1]).toHaveLength(places);
    }
  });
  for (const count of Object.values(seen)) expect(count).toBeGreaterThan(20);
});

// "15 ÷ 7 = 2.14..." appeared with no sign of how the digits were found
test('rounding a quotient walks through the long division one digit at a time', () => {
  const names = ['첫째', '둘째', '셋째'];
  eachDivision((p) => {
    if (p.subtopic !== '몫을 반올림하여 나타내기') return;
    const [a, b] = numbers(p.question);
    const places = p.question.includes('첫째') ? 1 : 2;
    expect(titlesOf(p)).toEqual([
      '자연수 부분 구하기',
      ...names.slice(0, places + 1).map((name) => `소수 ${name} 자리 구하기`),
      '몫 모아 쓰기',
      '반올림하기',
    ]);
    const texts = p.explanations.map((e) => e.content);
    let left = a % b;
    expect(numbers(texts[0])).toEqual([a, b, Math.floor(a / b), left]);
    let quotient = `${Math.floor(a / b)}.`;
    for (let i = 1; i <= places + 1; i++) {
      const brought = left * 10;
      const digit = Math.floor(brought / b);
      expect(texts[i]).toMatch(
        /^남은 \d+ 뒤에 0을 붙여 \d+[을를] 만들어요\.\n\d+ ÷ \d+의 몫은 \d이고 \d+[이가] 남아요\.$/,
      );
      expect(numbers(texts[i])).toEqual([left, 0, brought, brought, b, digit, brought % b]);
      left = brought % b;
      quotient += digit;
    }
    // The division never comes out even, which is why the answer is rounded
    expect(left).toBeGreaterThan(0);
    // The quotient goes on, so it ends the line as it is: no "2.16...입니다"
    expect(texts[places + 2]).toBe(`구한 숫자를 차례로 써요.\n${a} ÷ ${b} = ${quotient}...`);
    const digit = Number(quotient.at(-1));
    const [why, result, ...rest] = texts[places + 3].split('\n');
    expect(rest).toEqual([]);
    expect(why).toMatch(
      new RegExp(
        `^소수 ${names[places]} 자리 숫자 ${digit}[은는] ${digit >= 5 ? '5 이상이라서 올려요' : '5보다 작아서 버려요'}\\.$`,
      ),
    );
    expect(result).toBe(
      `반올림하여 소수 ${names[places - 1]} 자리까지 나타내면 ${p.correctAnswer}${endOf(String(p.correctAnswer))}.`,
    );
  });
});

test('what is left over is found by taking away and checked by multiplying back', () => {
  const things: Record<string, string> = { m: '끈', kg: '쌀', L: '물' };
  eachDivision((p) => {
    if (p.subtopic !== '나누어 주고 남는 양') return;
    const [totalText, eachText] = p.question.match(NUMBER) ?? [];
    const unit = p.question.match(/몇 (m|kg|L)인가요\?$/)?.[1] ?? '';
    // In tenths, so nothing is rounded
    const total = Math.round(Number(totalText) * 10);
    const each = Number(eachText);
    const count = Math.floor(total / (each * 10));
    const rest = (total - count * each * 10) / 10;
    expect(titlesOf(p)).toEqual(['몫을 자연수까지 구하기', '남는 양 구하기', '답 구하기']);

    const [below, above, shared, ...more] = linesOf(p, '몫을 자연수까지 구하기');
    expect(more).toEqual([]);
    expect(below).toMatch(/^\d+ × \d+ = \d+[은는] [\d.]+보다 작아요\.$/);
    expect(above).toMatch(/^\d+ × \d+ = \d+[은는] [\d.]+보다 커요\.$/);
    expect(numbers(below)).toEqual([each, count, each * count, Number(totalText)]);
    expect(numbers(above)).toEqual([each, count + 1, each * (count + 1), Number(totalText)]);
    expect(each * count * 10).toBeLessThan(total);
    expect(each * (count + 1) * 10).toBeGreaterThan(total);
    expect(shared).toMatch(
      new RegExp(
        `^그래서 몫은 ${count}이고, .*${count}(도막을 자를|봉지에 담을|통에 담을) 수 있어요\\.$`,
      ),
    );

    const [how, taken] = linesOf(p, '남는 양 구하기');
    expect(how).toMatch(/^전체에서 (자른|봉지에 담은|통에 담은) 만큼을 빼면 남는 양이에요\.$/);
    expect(taken).toBe(
      `${totalText} - ${each} × ${count} = ${totalText} - ${each * count} = ${rest}`,
    );

    // 나누는 수 × 몫 + 남는 양 = 나누어지는 수
    expect(linesOf(p, '답 구하기')).toEqual([
      `남는 ${things[unit]}은 ${rest}${unit}${UNIT_END[unit]}.`,
      `확인하기: ${each} × ${count} + ${rest} = ${totalText}`,
    ]);
    expect(p.question).toContain(things[unit]);
    expect(each * count * 10 + Math.round(rest * 10)).toBe(total);
    expect(rest).toBe(Number(p.correctAnswer));
  });
});

test('a story says in words what is divided, and ends with the unit', () => {
  eachDivision((p) => {
    if (p.subtopic !== '소수의 나눗셈 문장제') return;
    const story = STORY_PATTERNS.find(([pattern]) => pattern.test(p.question));
    if (!story) throw new Error(`unknown story: ${p.question}`);
    const [x, y] = read(p.question, story[0]);
    const [total, part] = story[1] ? [x, y] : [y, x];
    const unit = p.question.match(
      /몇 (m²|km|kg|m|L|도막|개|컵|배)(?:인가요|이 되나요| 필요한가요)\?$/,
    )?.[1];
    expect(unit).toBeTruthy();
    const [words, expression] = p.explanations[0].content.split('\n');
    expect(p.explanations[0].title).toBe('1단계: 식 세우기');
    expect(words).toMatch(/^\(.+\) ÷ \(.+\)으?로 구해요\.$/);
    expect(expression).toBe(`${total} ÷ ${part}`);
    // The same words as the hint, which asks for the expression
    expect(p.hint.startsWith(words.replace('구해요.', '식을 세워 보세요.'))).toBe(true);
    const last = p.explanations[p.explanations.length - 1];
    expect(last.title).toMatch(/^\d단계: 답 구하기$/);
    expect(
      ['이라서', '라서'].map(
        (since) =>
          `${total} ÷ ${part} = ${p.correctAnswer}${since} 답은 ${p.correctAnswer}${unit}${UNIT_END[unit ?? '']}.`,
      ),
    ).toContain(last.content);
  });
});

const RELATION = [
  '소수를 분수로',
  '분수를 소수로',
  '분모가 10, 100인 분수로 고치기',
  '소수와 크기가 같은 분수',
  '분수와 소수의 크기 비교',
  '분수와 소수 세 수의 크기 비교',
  '대분수를 소수로',
  '분수와 소수 사이의 수',
];
const DECIMAL_BASICS = [
  '소수점의 이동',
  '소수의 크기 비교',
  '소수의 덧셈',
  '소수의 뺄셈',
  '길이·무게·들이 단위 바꾸기',
  '소수의 크기 (0.1, 0.01의 개수)',
  '더해서 자연수 만들기',
  '소수 실생활 문제',
];
const DECIMAL_SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [...DECIMAL_BASICS, ...RELATION.slice(0, 3), RELATION[4]],
  medium: [...DECIMAL_BASICS, ...RELATION],
  hard: [...DECIMAL_BASICS, ...RELATION.filter((s) => s !== '분모가 10, 100인 분수로 고치기')],
};
const DECIMAL_LIMITS: Record<string, number> = {
  '소수점의 이동': 1000,
  '길이·무게·들이 단위 바꾸기': 999,
  '소수의 크기 (0.1, 0.01의 개수)': 399,
};

// The answer to a decimals problem worked out from the question, or undefined for the unchanged basics
function solveDecimal({ question, subtopic }: Problem): number | undefined {
  // Fractions and decimals in the order they are written
  const values = (question.match(/\d+\/\d+|\d+\.\d+/g) ?? []).map(toNumber);
  const bigger = /큰|많이|긴/.test(question);
  const pick = () => (bigger ? Math.max(...values) : Math.min(...values));
  switch (subtopic) {
    case '소수점의 이동': {
      if (question.includes('×')) {
        const [value, factor] = read(question, /: {2}([\d.]+) × (10+)$/);
        return value * factor;
      }
      const [value, factor] = read(question, /^([\d.]+)의 1\/(10+)은 얼마인가요\?$/);
      return value / factor;
    }
    case '길이·무게·들이 단위 바꾸기': {
      const [, value, from, to] = question.match(/^([\d.]+)(\w+)[은는] 몇 (\w+)인가요\?$/) ?? [];
      const base: Record<string, number> = {
        mm: 1,
        cm: 10,
        m: 1000,
        g: 1,
        kg: 1000,
        mL: 1,
        L: 1000,
      };
      return (Number(value) * base[from]) / base[to];
    }
    case '소수를 분수로':
    case '분수를 소수로':
      expect(values).toHaveLength(1);
      return values[0];
    case '분모가 10, 100인 분수로 고치기': {
      const [num, den, base] = read(question, /(\d+)\/(\d+) = □\/(\d+)$/);
      return (num * base) / den;
    }
    case '소수와 크기가 같은 분수': {
      const [value, den] = read(question, /([\d.]+) = □\/(\d+)$/);
      return value * den;
    }
    case '분수와 소수의 크기 비교':
      expect(values).toHaveLength(2);
      expect(new Set(values).size).toBe(2);
      return pick();
    case '분수와 소수 세 수의 크기 비교':
      expect(values).toHaveLength(3);
      expect(new Set(values).size).toBe(3);
      return pick();
    case '대분수를 소수로': {
      const [whole, num, den] = read(question, /^(\d+)[과와] (\d+)\/(\d+)[을를]/);
      return whole + num / den;
    }
    case '분수와 소수 사이의 수': {
      const [low, high] = values;
      expect(low).toBeLessThan(high);
      return Array.from({ length: 100 }, (_, i) => i / 10).filter((n) => n > low && n < high)
        .length;
    }
    case '소수 실생활 문제': {
      if (question.includes('소수로 쓰세요')) return pick();
      const [a, b] = numbers(question);
      return /모두 섞었|이어 붙였/.test(question) ? a + b : a - b;
    }
  }
}

test.each(DIFFICULTIES)('%s decimals match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  let relation = 0;
  for (let i = 0; i < RUNS; i++) {
    const p = generateDecimalProblem(difficulty);
    seen.add(p.subtopic);
    if (RELATION.includes(p.subtopic)) relation++;
    expect(p.topicId).toBe('decimals');
    checkCommon(p, DECIMAL_LIMITS[p.subtopic]);
    // Decimals are only multiplied by 10, 100 and 1000 here, and dividing is grade 6 work
    if (p.question.includes('×')) expect(p.subtopic).toBe('소수점의 이동');
    for (const text of [
      p.question,
      p.hint,
      ...p.explanations.flatMap((e) => [e.title, e.content]),
    ]) {
      expect(text).not.toMatch(/÷|나눗셈|나누기|나눠/);
      // Reducing a fraction is the one place that still says 나누면
      if (/나누/.test(text)) expect(text).toMatch(/분모와 분자를 .*나누/);
    }
    const answer = solveDecimal(p);
    if (answer !== undefined) expect(toNumber(formatAnswer(p))).toBeCloseTo(answer, 9);
  }
  expect([...seen].sort()).toEqual([...DECIMAL_SUBTOPICS[difficulty]].sort());
  // How fractions and decimals relate is the heart of the unit
  expect(relation / RUNS).toBeGreaterThan(0.42);
});

test('no subtopic takes over a run of back-to-back questions', () => {
  for (const generate of [generateDecimalDivProblem, generateDecimalProblem]) {
    for (const difficulty of DIFFICULTIES) {
      const recent: string[] = [];
      const counts: Record<string, number> = {};
      for (let i = 0; i < 2000; i++) {
        // The app skips a question that is among the last 30
        let p = generate(difficulty);
        for (let k = 0; k < 20 && recent.includes(p.question); k++) p = generate(difficulty);
        expect(recent).not.toContain(p.question);
        recent.push(p.question);
        if (recent.length > 30) recent.shift();
        counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
      }
      expect(Math.max(...Object.values(counts)) / 2000).toBeLessThan(0.3);
    }
  }
});

const loadLabs = () =>
  importLabs(async () => ({
    ...(await import('../../components/Lab/DecimalDivLab')),
    ...(await import('../../components/Lab/DecimalsLab')),
    ...(await import('../../components/Lab/DecimalMulLab')),
  }));

test('the decimal labs render without throwing', async () => {
  const { DecimalDivLab, DecimalsLab, DecimalMulLab } = await loadLabs();
  const [division, grid, product] = [DecimalDivLab, DecimalsLab, DecimalMulLab].map((lab) =>
    renderToStaticMarkup(createElement(lab)),
  );
  for (const html of [division, grid, product]) {
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
    // Text only: styles and coordinates may hold long decimals
    expect(html.replace(/<[^>]*>/g, ' ')).not.toMatch(/\d\.\d{4,}/);
    for (const [svg] of html.matchAll(/<svg[^>]*>/g)) {
      expect(svg).toMatch(/role="img"/);
      expect(svg).toMatch(/aria-label="[^"]*[가-힣]/);
    }
  }
  // 2.4 ÷ 0.4 in 0.1s, 1.56 ÷ 1.2 before the points move, and 13.4L shared into 3L bottles
  expect(division).toContain('2.4 ÷ 0.4 = 6');
  expect(division).toContain('1.56 ÷ 1.2 = 1.3');
  expect(division).toContain('4통에 담고 1.4L가 남아요');
  // 35 squares are 0.35 = 35/100 = 7/20, which is less than 2/5
  expect(grid.match(/<rect/g)).toHaveLength(202);
  expect(grid.match(/fill="#34d399"/g)).toHaveLength(30);
  expect(grid.match(/fill="#a7f3d0"/g)).toHaveLength(5);
  expect(grid.match(/fill="#38bdf8"/g)).toHaveLength(40);
  expect(grid).toContain('0.35 &lt; 0.4');
  // 0.6 × 0.4 covers 24 squares of the product grid
  expect(product.match(/fill="#fb923c"/g)).toHaveLength(24);
  expect(product).toContain('0.6 × 0.4 = 0.24');
});

interface Control {
  onChange?: (event: { target: { value: string } }) => void;
  onClick?: () => void;
}

// Every slider or button of a lab, in the order they are written
function controls(node: ReactNode, tag: 'input' | 'button'): Control[] {
  if (Array.isArray(node)) return node.flatMap((child) => controls(child, tag));
  if (!isValidElement<Control & { children?: ReactNode }>(node)) return [];
  return [...(node.type === tag ? [node.props] : []), ...controls(node.props.children, tag)];
}

// The markup after moving every slider to the given values, then pressing buttons by their position.
// The lab runs inside Probe, so its own handlers set the state while Probe renders, one step per pass.
function renderWith(Lab: FC, sliders: number[], presses: number[] = []): string {
  const steps = [
    (tree: ReactNode) => {
      const inputs = controls(tree, 'input');
      expect(inputs).toHaveLength(sliders.length);
      for (const [i, value] of sliders.entries()) {
        inputs[i].onChange?.({ target: { value: String(value) } });
      }
    },
    ...presses.map((at) => (tree: ReactNode) => controls(tree, 'button')[at].onClick?.()),
  ];
  const Probe = () => {
    const tree = (Lab as (props: object) => ReactNode)({});
    steps.shift()?.(tree);
    return tree;
  };
  return renderToStaticMarkup(createElement(Probe));
}

// The sentences as they are read: a drawn fraction keeps only its "20분의 7" form, and labels are included
function spoken(html: string): string {
  const labels = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
  const text = html
    .replace(
      /<span aria-hidden="true"[^>]*><span[^>]*>[^<]*<\/span><span[^>]*>[^<]*<\/span><\/span>/g,
      '',
    )
    .replace(/<\/?(?:span|strong)\b[^>]*>/g, '')
    .replace(/<[^>]*>/g, '\n');
  return [text, ...labels].join('\n');
}

function expectParticles(text: string) {
  // [after a consonant, after a vowel]; 일, 칠, 팔 end in ㄹ, which takes 로
  const forms = [
    ['과', '와'],
    ['을', '를'],
    ['이', '가'],
    ['은', '는'],
    ['으로', '로'],
    ['이에요', '예요'],
  ];
  const pattern = /(\d)(으로|로|이에요|예요|과|와|을|를|이|가|은|는)(?![가-힣])/g;
  for (const match of text.matchAll(pattern)) {
    const [, digit, word] = match;
    const [consonant, vowel] = forms.find((pair) => pair.includes(word)) ?? [];
    const ends = (consonant === '으로' ? '036' : '013678').includes(digit);
    if (word !== (ends ? consonant : vowel)) {
      const around = text.slice(Math.max(0, match.index - 15), match.index + 8);
      throw new Error(`wrong particle in "${around}"`);
    }
  }
}

test('particles after numbers fit wherever the sliders of the decimal labs are', async () => {
  const { DecimalDivLab, DecimalsLab, DecimalMulLab } = await loadLabs();
  const range = (min: number, max: number) =>
    Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const check = (html: string, ...shown: string[]) => {
    const text = spoken(html);
    // The controls really moved
    for (const part of shown) expect(text).toContain(part);
    expect(text).not.toMatch(/NaN|undefined|Infinity|\d\.\d{4,}/);
    expectParticles(text);
    return text;
  };

  // The last digit decides the particle, so the positions below show every last digit and both ends of the sliders
  const products = new Map<string, string>();
  for (const width of range(1, 9)) {
    for (const height of range(1, width)) {
      const product = `${width / 10} × ${height / 10} = ${(width * height) / 100}`;
      products.set(product, check(renderWith(DecimalMulLab, [width, height]), product));
    }
  }
  expect(products.get('0.6 × 0.4 = 0.24')).toContain('= 0.24예요.');
  expect(products.get('0.4 × 0.4 = 0.16')).toContain('= 0.16이에요.');
  expect(products.get('0.5 × 0.4 = 0.2')).toContain('= 0.20이에요.');

  // Buttons: 4 steps, then the 9 fractions to compare with; the second loop picks the equal ones
  for (const cells of [...range(1, 20), 99, 100]) {
    check(renderWith(DecimalsLab, [cells], [4 + (cells % 9)]), `${cells}칸 / 100칸`);
  }
  for (const [fraction, cells] of [50, 25, 75, 40, 80, 70, 35, 52, 62].entries()) {
    check(renderWith(DecimalsLab, [cells], [4 + fraction]), '두 수의 크기가 같아요');
  }

  // Sliders: groups, size, total in tenths, each. Buttons: 2 units, 5 expressions, × 10, start over.
  // The activities do not affect each other, so one render checks a division (56) and a sharing (56) together
  const divisions = range(2, 8).flatMap((groups) => range(2, 9).map((size) => ({ groups, size })));
  const sharings = range(2, 5).flatMap((each) =>
    [...range(50, 59), 119, 120, 121, 200].map((total) => ({ total, each })),
  );
  expect(sharings).toHaveLength(divisions.length);
  for (const [i, { groups, size }] of divisions.entries()) {
    const { total, each } = sharings[i];
    const unit = (groups + size) % 2;
    const scale = unit === 0 ? 10 : 100;
    check(
      renderWith(DecimalDivLab, [groups, size, total, each], [unit]),
      `${(groups * size) / scale} ÷ ${size / scale} = ${groups}`,
      `${Math.floor(total / (each * 10))}통에 담고`,
    );
  }
  const quotients = [8, 12, 1.3, 24, 4];
  for (const [i, quotient] of quotients.entries()) {
    for (const times of [0, 1, 2]) {
      const presses = [2 + i, ...Array.from({ length: times }, () => 7)];
      const text = check(renderWith(DecimalDivLab, [6, 4, 134, 3], presses), `= ${quotient}\n`);
      expect(text.includes('두 수에 × 100')).toBe(times === 2);
    }
  }
});

test('the division lab opens with the ideas of the unit, before the steps to try', async () => {
  const { DecimalDivLab } = await loadLabs();
  const html = renderToStaticMarkup(createElement(DecimalDivLab));
  const card = html.match(/<section aria-labelledby="[^"]+"[^>]*>.*?<\/section>/)?.[0] ?? '';
  expect(card).toContain('핵심 개념');
  const points = [...card.matchAll(/<li\b.*?<\/li>/g)].map((m) => m[0].replace(/<[^>]+>/g, ''));
  expect(points.length).toBeGreaterThanOrEqual(2);
  expect(points.length).toBeLessThanOrEqual(3);
  for (const point of points) {
    expect(point.length).toBeLessThanOrEqual(45);
    expect(point).toMatch(/요\.$/);
  }
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('aria-label="실험 순서"'));
  expect(html.indexOf('핵심 개념')).toBeGreaterThan(html.indexOf('소수의 나눗셈 실험실'));
  // The worked example is the division the lab starts on, and its numbers are right
  expect(card).toContain('2.4 ÷ 0.4');
  expect(card).toContain('24 ÷ 4');
  expect(html).toContain('2.4 ÷ 0.4 = 6');
  expectParticles(spoken(card));
});

test('the division lab tells what to press next in plain words', async () => {
  const { DecimalDivLab } = await loadLabs();
  // 3.6 ÷ 0.15 is the fourth expression: its divisor needs × 10 twice
  const said = (times: number) =>
    spoken(
      renderWith(DecimalDivLab, [6, 4, 134, 3], [5, ...Array.from({ length: times }, () => 7)]),
    );
  // "10을 더 곱해 보세요" was shown before anything had been multiplied
  expect(said(0)).toContain('나누는 수가 소수예요. 두 수에 10을 곱해 보세요.');
  expect(said(1)).toContain('나누는 수가 아직 소수예요. 두 수에 10을 한 번 더 곱해 보세요.');
  expect(said(2)).toContain('나누는 수가 자연수 15가 되었어요. 이제 360 ÷ 15를 계산하면 돼요.');
  const text = said(0);
  expect(text).not.toContain('이므로');
  expect(text).toContain('2.4는 0.1이 24개, 0.4는 0.1이 4개라서 24 ÷ 4와 몫이 같아요.');
  // What is left keeps the decimal point of the amount shared: 1.4L, not 14L
  expect(text).toContain('13.4L를 3L씩 담으면 14L가 아니라 1.4L가 남아요.');
  expect(text).toContain('4통에 담고 1.4L가 남아요');
  expect(text).toContain('3 × 4 + 1.4 = 13.4');
});
