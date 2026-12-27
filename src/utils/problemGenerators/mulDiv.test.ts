import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { importLabs } from '../testHelpers';
import { carries, generateMulDivProblem } from './mulDiv';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const SAMPLES = Object.fromEntries(
  DIFFICULTIES.map((d) => [d, Array.from({ length: RUNS }, () => generateMulDivProblem(d))]),
) as Record<Difficulty, Problem[]>;
const ALL = DIFFICULTIES.flatMap((d) => SAMPLES[d]);

const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '세 자리 수 × 몇십',
    '세 자리 수 ÷ 몇십',
    '두 자리 수 ÷ 몇십몇',
    '부분 곱으로 나누어 곱하기',
    '어림하여 곱 구하기',
    '곱셈과 나눗셈의 관계',
    '곱셈과 나눗셈 문장제',
  ],
  medium: [
    '세 자리 수 × 몇십몇',
    '세 자리 수 ÷ 몇십',
    '두 자리 수 ÷ 몇십몇',
    '세 자리 수 ÷ 몇십몇',
    '부분 곱으로 나누어 곱하기',
    '어림하여 몫 구하기',
    '계산이 맞는지 확인하기',
    '나누는 수와 나머지의 관계',
    '몫의 자릿수 알아보기',
    '곱셈과 나눗셈 문장제',
  ],
  hard: [
    '세 자리 수 × 몇십몇',
    '몫이 두 자리 수인 나눗셈',
    '어림한 몫 고치기',
    '잘못 계산한 곳 찾기',
    '바르게 계산한 값 구하기',
    '어림하여 알맞은 곱 고르기',
    '몫을 알 때 나누어지는 수 구하기',
    '나머지를 생각하는 문장제',
  ],
};
const CHOICES = ['몫의 자릿수 알아보기', '잘못 계산한 곳 찾기', '어림하여 알맞은 곱 고르기'];

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const nearest = (n: number, unit: number) => Math.round(n / unit) * unit;
// By taking the divisor away again and again
function divide(n: number, d: number) {
  let q = 0;
  let r = n;
  while (r >= d) {
    r -= d;
    q++;
  }
  return { q, r };
}
// The number of the only choice that passes
function only(values: boolean[]) {
  expect(values.filter(Boolean)).toHaveLength(1);
  return values.indexOf(true) + 1;
}

// The answer worked out again from the sentence only
function solve({ question, subtopic }: Problem): number {
  const n = numbers(question);
  switch (subtopic) {
    case '세 자리 수 × 몇십':
    case '세 자리 수 × 몇십몇': {
      const [a, b] = n.slice(-2);
      if (n.length === 5) expect(n[0] * n[1]).toBe(n[2]);
      return a * b;
    }
    case '세 자리 수 ÷ 몇십':
    case '두 자리 수 ÷ 몇십몇':
    case '세 자리 수 ÷ 몇십몇':
    case '몫이 두 자리 수인 나눗셈': {
      const { q, r } = divide(n[0], n[1]);
      expect(r > 0).toBe(question.includes('나머지'));
      if (subtopic.startsWith('몫이')) expect(q).toBeGreaterThanOrEqual(10);
      else expect(q).toBeLessThan(10);
      return question.includes('나머지는') ? r : q;
    }
    case '부분 곱으로 나누어 곱하기': {
      if (question.includes('□')) return n[1] - n[3];
      if (question.includes('=')) {
        expect(n[0] * n[1]).toBe(n[2]);
        expect(n[3] * n[4]).toBe(n[5]);
        expect(n[1] + n[4]).toBe(n[7]);
        return n[2] + n[5];
      }
      expect(n[3] + n[5]).toBe(n[1]);
      expect(n[6]).toBe(n[0]);
      expect([n[3], n[5]]).toContain(n[7]);
      return n[6] * n[7];
    }
    case '어림하여 곱 구하기': {
      // "198 × 30을 ... 198을" or "198개씩 ... 198을 ... 30상자"
      const [a, b] = question.startsWith('클립') ? [n[0], n[2]] : [n[0], n[1]];
      expect(a % 100).not.toBe(0);
      return nearest(a, 100) * b;
    }
    case '어림하여 몫 구하기': {
      const { q, r } = divide(nearest(n[0], 10), nearest(n[1], 10));
      expect(r).toBe(0);
      return q;
    }
    case '곱셈과 나눗셈의 관계':
      return question.startsWith('□ ×') ? divide(n[1], n[0]).q : n[0] * n[1];
    case '계산이 맞는지 확인하기': {
      if (question.includes('더하면')) {
        expect(n.slice(3)).toEqual([n[1], n[2], n[0]]);
        expect(divide(n[0], n[1]).q).toBe(n[2]);
        return n[0] - n[1] * n[2];
      }
      const [d, q, r] = n;
      expect(r).toBeLessThan(d);
      return d * q + r;
    }
    case '나누는 수와 나머지의 관계':
      return question.includes('어떤 수는') ? n[0] + 1 : n[0] - 1;
    case '몫의 자릿수 알아보기': {
      const long = question.startsWith('몫이 두 자리');
      return only([0, 2, 4].map((i) => divide(n[i], n[i + 1]).q >= 10 === long));
    }
    case '곱셈과 나눗셈 문장제': {
      if (/모두 몇 (장|번|mL|m)/.test(question)) return n[0] * n[1];
      const { q, r } = divide(n[0], n[1]);
      expect(r).toBe(0);
      return q;
    }
    case '어림한 몫 고치기': {
      const [total, d, guess] = n;
      if (question.includes('뺄 수 없습니다')) {
        expect(n.slice(3)).toEqual([d, guess, d * guess, d * guess, total]);
        expect(d * guess).toBeGreaterThan(total);
      } else {
        expect(n[3]).toBe(total - d * guess);
        expect(n[3]).toBeGreaterThanOrEqual(d);
      }
      const { q, r } = divide(total, d);
      expect(Math.abs(q - guess)).toBe(1);
      return r;
    }
    case '잘못 계산한 곳 찾기': {
      const [a, b, ...rest] = n;
      const [a1, ones, first, a2, tens, second, sum] = rest;
      expect([a1, a2, tens + ones]).toEqual([a, a, b]);
      // Later steps go on from the numbers written before them, so there is only one slip
      return only([first !== a * ones, second !== a * tens, sum !== first + second]);
    }
    case '바르게 계산한 값 구하기': {
      if (question.startsWith('어떤 수에')) {
        expect(n[0]).toBe(n[1]);
        return n[1] * n[2] * n[0];
      }
      expect(n[0]).toBe(n[1]);
      const { q, r } = divide(question.includes('더했더니') ? n[2] - n[1] : n[2] + n[1], n[0]);
      expect(r).toBe(0);
      return q;
    }
    case '어림하여 알맞은 곱 고르기': {
      const [a, b, ...choices] = n;
      const about = nearest(a, 100) * nearest(b, 10);
      const gaps = choices.map((c) => Math.abs(c - about));
      const [closest, next] = [...gaps].sort((x, y) => x - y);
      // The estimate alone must settle it
      expect(next).toBeGreaterThan(closest * 2);
      const answer = only(choices.map((c) => c === a * b));
      expect(gaps[answer - 1]).toBe(closest);
      return answer;
    }
    case '몫을 알 때 나누어지는 수 구하기': {
      const fits = Array.from({ length: 400 }, (_, i) => i).filter(
        (x) => divide(x, n[0]).q === n[1],
      );
      return question.includes('가장 작은') ? fits[0] : (fits.at(-1) as number);
    }
    case '나머지를 생각하는 문장제': {
      const { q, r } = divide(n[0], n[1]);
      expect(r).toBeGreaterThan(0);
      if (question.includes('남김없이')) return n[1] - r;
      return question.includes('적어도') ? q + 1 : q;
    }
  }
  throw new Error(`Unknown subtopic: ${subtopic}`);
}

test('every answer follows from the question', () => {
  for (const p of ALL) {
    if (solve(p) !== p.correctAnswer) {
      throw new Error(`${p.question}: ${p.correctAnswer}, expected ${solve(p)}`);
    }
    expect(p.answerType).toBe('number');
    expect(p.correctAnswer).toBeGreaterThan(0);
  }
});

test('each level has its own types and none takes over', () => {
  for (const difficulty of DIFFICULTIES) {
    const counts: Record<string, number> = {};
    for (const { subtopic } of SAMPLES[difficulty]) {
      counts[subtopic] = (counts[subtopic] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
    expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.25);
  }
});

test('every type comes in enough different questions', () => {
  for (const difficulty of DIFFICULTIES) {
    const seen: Record<string, Set<string>> = {};
    for (const p of SAMPLES[difficulty]) {
      seen[p.subtopic] ??= new Set();
      seen[p.subtopic].add(p.question);
    }
    for (const questions of Object.values(seen)) expect(questions.size).toBeGreaterThan(40);
  }
});

test('the question and the hint do not give the answer away', () => {
  for (const p of ALL) {
    if (CHOICES.includes(p.subtopic)) continue;
    const answer = Number(p.correctAnswer);
    if (numbers(p.question).includes(answer)) throw new Error(`${answer} in "${p.question}"`);
    if (numbers(p.hint).includes(answer)) throw new Error(`${answer} in "${p.hint}"`);
  }
});

test('numbered choices come on three lines and other questions on one', () => {
  for (const p of ALL) {
    const marks = p.question
      .split('\n')
      .slice(1)
      .map((line) => line[0]);
    expect(marks.join('')).toBe(CHOICES.includes(p.subtopic) ? '①②③' : '');
    if (p.subtopic !== '잘못 계산한 곳 찾기') continue;
    // A wrong result written as an equation would read as a fact
    expect(p.question).not.toContain('=');
  }
});

test('the numbers suit mental math', () => {
  for (const p of ALL) {
    const answer = Number(p.correctAnswer);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(6500);
    // The level decides how often a number has to be carried
    if (p.subtopic === '세 자리 수 × 몇십몇') {
      const [a, b] = numbers(p.question);
      expect(carries(a, b)).toBe(p.difficulty === 'hard' ? 1 : 0);
    }
    if (p.question.includes('÷') && !CHOICES.includes(p.subtopic)) {
      expect(Math.max(...numbers(p.question))).toBeLessThanOrEqual(303);
    }
  }
});

test('counts carries as they come up by hand', () => {
  expect(carries(120, 23)).toBe(0);
  // 5 × 2 = 10 in the ones place
  expect(carries(105, 12)).toBe(1);
  // 4060 + 812 has none, 3 × 4 = 12 has one
  expect(carries(203, 24)).toBe(1);
  // 1 from 5 × 2, 2 from 5 × 5 with 1 more from 2 × 5, then 625 + 2500 adds up with one
  expect(carries(125, 52)).toBeGreaterThan(2);
});

test('remainders in the explanations are smaller than the divisor', () => {
  for (const p of ALL) {
    for (const { content } of p.explanations) {
      // 240 ÷ 12 leaves nothing after 20 × 12, and nothing is not "0 is too small"
      expect(content).not.toContain('남은 0');
      for (const [, n, d, q, r] of content.matchAll(/(\d+) ÷ (\d+) = (\d+) \.\.\. (\d+)/g)) {
        expect(divide(Number(n), Number(d))).toEqual({ q: Number(q), r: Number(r) });
      }
    }
  }
});

const linesOf = (p: Problem) => p.explanations.flatMap((e) => e.content.split('\n'));

test('explanations are short everyday sentences that end by saying the answer', () => {
  for (const p of ALL) {
    const lines = linesOf(p);
    for (const line of lines) {
      // "…입니다. …하므로 몫은 5예요" mixed two ways of speaking in one step
      expect(line).not.toMatch(/므로|입니다|습니다/);
      if (line.length > 50) throw new Error(`${p.subtopic}: ${line.length} letters in "${line}"`);
    }
    expect(p.hint).not.toMatch(/므로|입니다|습니다/);
    // A step says what it works out: "40 × 4 = 160" alone left the child to guess why
    for (const { content } of p.explanations) expect(content).toMatch(/[가-힣]/);
    // Not a bare "19 - 1 = 18"
    expect(lines.at(-1)).toMatch(/요\.$/);
  }
});

test('nothing is taken away before it has been worked out', () => {
  let checked = 0;
  for (const p of ALL) {
    // "160 - 154 = 6" came from nowhere: 14 × 11 = 154 was never shown
    const text = [p.question, ...linesOf(p)].join('\n');
    for (const step of text.matchAll(/(\d+) - (\d+) = \d+/g)) {
      const known = numbers(text.slice(0, step.index));
      for (const n of step.slice(1, 3)) {
        if (n !== '1' && !known.includes(Number(n))) {
          throw new Error(`${n} in "${step[0]}" of "${p.question}"`);
        }
      }
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(RUNS);
});

test('multiplying by 10 is explained by the 0 it adds, not by 1 × 10', () => {
  let seen = 0;
  for (const p of ALL) {
    if (!/ × 10은 얼마인가요\?$/.test(p.question)) continue;
    const text = [p.hint, ...p.explanations.map((e) => e.content)].join('\n');
    // "110 × 1 = 110. 10은 1의 10배이므로 곱도 10배가 돼요" explained nothing
    expect(text).not.toMatch(/1의 10배|× 1 =/);
    expect(text).toContain('끝에 0이');
    seen++;
  }
  expect(seen).toBeGreaterThan(20);
});

test('answers of one type are spread out', () => {
  const share = (problems: Problem[]) => {
    const counts: Record<string, number> = {};
    for (const p of problems) counts[String(p.correctAnswer)] = (counts[p.correctAnswer] ?? 0) + 1;
    return Math.max(...Object.values(counts)) / problems.length;
  };
  // □ was 10 in almost half of them, and the estimate 6000 in more than a third
  expect(
    share(SAMPLES.medium.filter((p) => p.subtopic === '부분 곱으로 나누어 곱하기')),
  ).toBeLessThan(0.35);
  expect(share(SAMPLES.easy.filter((p) => p.subtopic === '어림하여 곱 구하기'))).toBeLessThan(0.3);
});

test('the slip in a worked product is found by checking in order', () => {
  for (const p of ALL) {
    if (p.subtopic !== '잘못 계산한 곳 찾기') continue;
    const [, b, , ones] = numbers(p.question);
    const tens = b - ones;
    const checks = p.explanations.filter((e) => e.title.includes('확인하기'));
    // One check for each line up to the wrong one, and none after it
    expect(checks).toHaveLength(Number(p.correctAnswer));
    expect(checks.at(-1)?.content).toContain('틀렸어요');
    for (const { content } of checks.slice(0, -1)) expect(content).toContain('맞아요');
    // "14의 십의 자리 숫자는 10을 나타내요" left the digit out
    if (checks.length > 1) {
      expect(checks[1].content).toMatch(
        new RegExp(`${b}의 십의 자리 숫자 ${tens / 10}[은는] ${tens}`),
      );
    }
  }
});

test('stories keep their units and their numbers apart', () => {
  for (const p of ALL) {
    const n = numbers(p.question);
    if (p.question.includes('남김없이')) {
      // "남은 20개가 24가 되면" lost the unit of the second number
      expect(p.explanations.at(-1)?.content).toContain(`${n[1]}개가 되면`);
    }
    // "60을 뺐더니 60이 되었습니다"
    if (p.question.includes('뺐더니')) expect(n[2]).not.toBe(n[1]);
  }
});

test('the lab draws each cell to the size of its product', async () => {
  const { AreaModel, MulDivLab, TakeAwayRows } = await importLabs(
    () => import('../../components/Lab/MulDivLab'),
  );
  const page = renderToStaticMarkup(createElement(MulDivLab));
  expect(page).toContain('120 × 23 = 2760');
  expect(page).not.toMatch(/NaN|undefined/);
  // The ideas of the unit come before the steps of the experiment, with the product first shown
  expect(page.indexOf('핵심 개념')).toBeGreaterThan(0);
  expect(page.indexOf('핵심 개념')).toBeLessThan(page.indexOf('실험 순서'));
  expect(page).toContain('몫은 나누는 수를 몇 번 덜어 낼 수 있는지 나타내요.');
  expect(page.replace(/<[^>]+>/g, '')).toContain('120 × 20 = 2400과 120 × 3 = 360을 더한 2760');

  const attribute = (rect: string, name: string) =>
    Number(rect.match(new RegExp(` ${name}="([\\d.]+)"`))?.[1]);
  for (const a of [100, 170, 250]) {
    for (const tens of [10, 20, 30]) {
      for (const ones of [0, 1, 5, 9]) {
        const svg = renderToStaticMarkup(createElement(AreaModel, { a, tens, ones }));
        const cells = svg.match(/<rect[^>]*>/g) ?? [];
        const products = [tens, ones].filter(Boolean).map((n) => n * a);
        expect(cells).toHaveLength(products.length);
        // The same number of square units of area for 1, whatever the numbers are
        cells.forEach((cell, i) => {
          const area = attribute(cell, 'width') * attribute(cell, 'height');
          expect(area / products[i]).toBeCloseTo(3.6, 6);
          expect(svg).toContain(`>${products[i]}</text>`);
        });
      }
    }
  }

  const rows = (total: number, divisor: number, quotient: number) => {
    const svg = renderToStaticMarkup(createElement(TakeAwayRows, { total, divisor, quotient }));
    const cells: Record<string, number> = {};
    for (const rect of svg.match(/<rect[^>]*>/g) ?? []) {
      const fill = rect.match(/fill="([^"]+)"/)?.[1] ?? '';
      cells[fill] = (cells[fill] ?? 0) + attribute(rect, 'width') / 9;
    }
    return {
      svg,
      taken: cells['#fde68a'] ?? 0,
      left: cells['#fda4af'] ?? 0,
      all: cells['#ffffff'],
    };
  };
  expect(rows(160, 25, 0)).toMatchObject({ taken: 0, left: 160, all: 160 });
  expect(rows(160, 25, 6)).toMatchObject({ taken: 150, left: 10, all: 160 });
  // Too big a guess leaves empty squares: 175 are wanted and only 160 are there
  expect(rows(160, 25, 7)).toMatchObject({ taken: 160, left: 0, all: 175 });
  expect(rows(160, 25, 7).svg).toContain('15칸이 모자라요');
});
