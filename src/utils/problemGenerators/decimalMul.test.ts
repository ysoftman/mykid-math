import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { importLabs } from '../testHelpers';
import { generateDecimalMulProblem } from './decimalMul';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const NUMBER = /\d+(?:\.\d+)?/g;

const numbers = (text: string) => text.match(NUMBER) ?? [];
// "0.25" as its digits and decimal places, so nothing is worked out in floating point
const parts = (text: string) => {
  const [whole, decimals = ''] = text.split('.');
  return { digits: Number(whole + decimals), places: decimals.length };
};
// digits / 10^places as it is written, without the 0s at the end: (150, 3) -> "0.15"
const written = (digits: number, places: number) => {
  const padded = String(digits).padStart(places + 1, '0');
  if (places === 0) return padded;
  const text = `${padded.slice(0, -places)}.${padded.slice(-places)}`;
  return text.replace(/0+$/, '').replace(/\.$/, '');
};
const product = (x: string, y: string) => {
  const [a, b] = [parts(x), parts(y)];
  return written(a.digits * b.digits, a.places + b.places);
};
const contents = (p: Problem) => p.explanations.map((e) => e.content);
// How a sentence ends after a number: 영, 일, 삼, 육, 칠 and 팔 end in a consonant
const endOf = (n: number | string) => ('013678'.includes(String(n).slice(-1)) ? '이에요' : '예요');
// After a unit it goes by how the unit is read: 킬로그램, but 리터, 킬로미터 and 제곱미터
const UNIT_END: Record<string, string> = { kg: '이에요', L: '예요', km: '예요', 'm²': '예요' };
// The written, formal endings the other units do not use
const FORMAL = /습니다|입니다|합니다|됩니다/;
const each = (check: (p: Problem) => void) => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) check(generateDecimalMulProblem(difficulty));
  }
};

const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '자연수와 소수의 곱',
    '자연수의 곱을 이용하기',
    '곱의 소수점 아래 자리 수',
    '소수의 곱 문장제',
    '곱의 소수점 위치',
  ],
  medium: [
    '소수 한 자리끼리의 곱',
    '1보다 큰 소수의 곱',
    '자연수의 곱을 이용하기',
    '곱의 소수점 아래 자리 수',
    '소수의 곱 문장제',
    '곱의 소수점 위치',
  ],
  hard: [
    '소수 두 자리와 소수 한 자리의 곱',
    '1보다 큰 소수의 곱',
    '곱의 소수점 아래 자리 수',
    '소수의 곱 문장제',
    '곱의 소수점 위치',
  ],
};

// The two numbers that are multiplied, read from the question only
function factors({ question, subtopic }: Problem): [string, string] {
  if (subtopic === '자연수의 곱을 이용하기') {
    const [x, y, given, a, b] = numbers(question);
    expect(Number(x) * Number(y)).toBe(Number(given));
    // The decimals have the digits of the natural numbers: 23 × 7 for 2.3 × 0.07
    expect([parts(a).digits, parts(b).digits]).toEqual([Number(x), Number(y)]);
    return [a, b];
  }
  if (subtopic === '소수의 곱 문장제') {
    const square = question.match(/^한 변의 길이가 ([\d.]+)m인 정사각형/);
    if (square) return [square[1], square[1]];
    const story =
      question.match(/^1m의 무게가 ([\d.]+)kg인 철근이 있습니다\. 이 철근 ([\d.]+)m의/) ??
      question.match(/^1분에 물이 ([\d.]+)L씩 .* 이 수도꼭지로 ([\d.]+)분 동안/) ??
      question.match(/^한 시간에 ([\d.]+)km를 걷는 거북이가 있습니다\. ([\d.]+)시간 동안/);
    if (!story) throw new Error(`unknown story: ${question}`);
    return [story[1], story[2]];
  }
  const [, a, b] =
    question.match(
      subtopic === '곱의 소수점 아래 자리 수'
        ? /^([\d.]+) × ([\d.]+)의 곱은/
        : /^다음을 계산하세요: {2}([\d.]+) × ([\d.]+)$/,
    ) ?? [];
  if (!a) throw new Error(`unknown question: ${question}`);
  return [a, b];
}

test.each(DIFFICULTIES)('%s products match an exact calculation', (difficulty) => {
  const seen = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateDecimalMulProblem(difficulty);
    seen.add(p.subtopic);
    expect(p.topicId).toBe('decimalMul');
    expect(p.answerType).toBe('number');
    expect(p.id).toMatch(/^dmul_/);
    const text = JSON.stringify(p);
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
    // Float error would show up as a long tail such as 0.30000000000000004; the longest answer is 0.045
    expect(text).not.toMatch(/\d\.\d{4,}/);
    expect(p.question).not.toContain('\n');
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');

    const [a, b] = factors(p);
    const exact = product(a, b);
    const answer = String(p.correctAnswer);
    if (p.subtopic === '곱의 소수점 아래 자리 수') {
      expect(answer).toBe(String(exact.split('.')[1]?.length ?? 0));
      // 0.5 × 0.4 = 0.2 would have fewer places than the two numbers together
      expect(Number(answer)).toBe(parts(a).places + parts(b).places);
    } else {
      expect(answer).toBe(exact);
      expect(Number(answer)).toBeGreaterThan(0);
      // The answer is what the last step ends with
      expect(numbers(contents(p).at(-1) ?? '').at(-1)).toBe(answer);
    }
  }
  expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
});

test('every step is numbered, and a story ends by saying the answer with its unit', () => {
  each((p) => {
    // "답" used to stand alone after the numbered steps
    expect(p.explanations.map((e) => e.title.match(/^(\d+)단계: \S/)?.[1])).toEqual(
      p.explanations.map((_, i) => String(i + 1)),
    );
    if (p.subtopic !== '소수의 곱 문장제') return;
    const unit = p.question.match(/몇 (kg|L|km|m²)인가요\?$/)?.[1];
    expect(unit).toBeTruthy();
    const [a, b] = factors(p);
    const [first, last] = [p.explanations[0], p.explanations[p.explanations.length - 1]];
    expect(first.title).toBe('1단계: 식 세우기');
    // What is multiplied is said in words before the numbers
    expect(first.content).toMatch(/^.*\(.+\) × \(.+\)으?로 구해요\.\n/);
    expect(first.content.endsWith(`\n${a} × ${b}`)).toBe(true);
    expect(last.title).toMatch(/^\d+단계: 답 구하기$/);
    expect(last.content.endsWith(`답은 ${p.correctAnswer}${unit}${UNIT_END[unit ?? '']}.`)).toBe(
      true,
    );
  });
});

// Every other unit says "이에요/예요"; these explanations ended in "입니다"
test('explanations and hints are in the spoken tone of the other units', () => {
  const seen = new Set<string>();
  each((p) => {
    for (const text of [p.hint, ...contents(p)]) {
      for (const line of text.split('\n')) {
        if (FORMAL.test(line)) throw new Error(`${p.subtopic}: "${line}"`);
        // A sentence ends in 요, or the line is the expression the sentence above announced
        if (!/(요[.!]|\d)$/.test(line)) throw new Error(`${p.subtopic}: "${line}"`);
        for (const [, n, end] of line.matchAll(/(\d+(?:\.\d+)?)(이에요|예요)/g)) {
          expect(`${n}${end}`).toBe(`${n}${endOf(n)}`);
          seen.add(end);
        }
        for (const [, unit, end] of line.matchAll(/\d(kg|km|m²|L)(이에요|예요)/g)) {
          expect(`${unit}${end}`).toBe(`${unit}${UNIT_END[unit]}`);
          seen.add(`${unit}${end}`);
        }
      }
    }
    // The question keeps the tone of a textbook
    expect(p.question).toMatch(/(세요|인가요\?)/);
  });
  expect([...seen].sort()).toEqual(['L예요', 'kg이에요', 'km예요', 'm²예요', '예요', '이에요']);
});

test('a product beyond the times table is split at the tens, and every part is right', () => {
  const split = /^(\d+) × (\d+) = (\d+) × (\d+) \+ (\d+) × (\d+) = (\d+) \+ (\d+) = (\d+)$/;
  const plain = /^(\d+) × (\d+) = (\d+)$/;
  let splits = 0;
  each((p) => {
    const step = p.explanations.find((e) => e.title.endsWith('자연수처럼 곱하기'));
    if (!step) return;
    const [lead, line, ...rest] = step.content.split('\n');
    expect(lead).toBe('소수점이 없다고 생각하고 곱해요.');
    expect(rest).toEqual([]);
    const [a, b] = factors(p).map((f) => parts(f).digits);
    if (a < 10 && b < 10) {
      expect(line.match(plain)?.slice(1).map(Number)).toEqual([a, b, a * b]);
      return;
    }
    splits++;
    const [x, y, m1, n1, m2, n2, first, second, total] = (line.match(split) ?? [])
      .slice(1)
      .map(Number);
    expect([x, y, total]).toEqual([a, b, a * b]);
    expect([m1 * n1, m2 * n2, first + second]).toEqual([first, second, total]);
    // One number stays whole and the other is cut into its tens and ones
    const cutSecond = b >= 10;
    expect(cutSecond ? [m1, m2, n1 + n2] : [n1, n2, m1 + m2]).toEqual(
      cutSecond ? [a, a, b] : [b, b, a],
    );
    expect((cutSecond ? n1 : m1) % 10).toBe(0);
    expect(cutSecond ? n2 : m2).toBeLessThan(10);
  });
  expect(splits).toBeGreaterThan(1000);
});

// 1.9 × 4.5 needed 19 × 45 at medium, more than anything the hard level asks for
test('only hard problems multiply two numbers of two digits', () => {
  const largest: Record<string, number> = {};
  each((p) => {
    if (!p.explanations.some((e) => e.title.endsWith('자연수처럼 곱하기'))) return;
    const [a, b] = factors(p).map((f) => parts(f).digits);
    if (p.difficulty === 'easy') expect(Math.max(a, b)).toBeLessThan(10);
    if (p.difficulty === 'medium') expect(Math.min(a, b)).toBeLessThan(10);
    // 0.45 × 2.5 and 1.9 × 1.9 are as far as it goes
    expect(Math.max(a, b)).toBeLessThanOrEqual(45);
    largest[p.difficulty] = Math.max(largest[p.difficulty] ?? 0, a * b);
  });
  expect(largest.easy).toBe(81);
  expect(largest.medium).toBe(405);
  expect(largest.hard).toBe(1125);
});

test('the decimal places of both numbers are counted in words a child knows', () => {
  const kind = ['자연수', '소수 한 자리 수', '소수 두 자리 수', '소수 세 자리 수'];
  each((p) => {
    const step = p.explanations.find((e) => e.title.endsWith('소수점 아래 자리 수 세기'));
    if (!step) return;
    const [a, b] = factors(p);
    const [pa, pb] = [parts(a).places, parts(b).places];
    const [named, counted, ...rest] = step.content.split('\n');
    expect(rest).toEqual([]);
    expect(step.content).not.toContain('이므로');
    if (pa > 0 && pa === pb) {
      // "0.7은 소수 한 자리, 0.7은 소수 한 자리이므로" said the same thing twice
      expect(named).toMatch(new RegExp(`^[\\d.]+[과와] [\\d.]+[은는] 둘 다 ${kind[pa]}예요\\.$`));
    } else {
      expect(named).toMatch(
        new RegExp(`^[\\d.]+[은는] ${kind[pa]}, [\\d.]+[은는] ${kind[pb]}예요\\.$`),
      );
    }
    expect(numbers(named)).toEqual([a, b]);
    if (pa > 0 && pb > 0) {
      expect(counted).toMatch(
        new RegExp(
          `^자리 수를 더하면 ${pa} \\+ ${pb} = ${pa + pb}(이라서|라서) 곱은 ${kind[pa + pb]}예요\\.$`,
        ),
      );
      // 2 is read 이, 3 is read 삼
      expect(counted.includes(`${pa + pb}이라서`)).toBe(pa + pb === 3);
    } else {
      expect(counted).toBe(`그래서 곱도 ${kind[pa + pb]}예요.`);
    }
  });
});

test('the decimal point moves as many places as the step says', () => {
  const left = /^(\d+)에서 소수점을 왼쪽으로 (\d)칸 옮기면 ([\d.]+)(이에요|예요)\.$/;
  const right =
    /^([\d.]+)의 소수점을 오른쪽으로 (\d)칸 (옮기면|옮기고 빈자리에 0을 채우면) (\d+(?:\.\d+)?)(이에요|예요)\.$/;
  const fill = '옮길 자리가 모자라면 빈자리에 0을 채워요.';
  const seen = { fill: 0, right: 0, dropped: 0 };
  each((p) => {
    const step = p.explanations.find((e) => e.title.endsWith('소수점 찍기'));
    if (p.subtopic === '곱의 소수점 아래 자리 수') {
      expect(step).toBeUndefined();
      return;
    }
    const lines = (step?.content ?? '').split('\n');
    const toRight = lines[0].match(right);
    if (toRight) {
      seen.right++;
      const [, value, moved, how, result, ending] = toRight;
      expect(ending).toBe(endOf(result));
      const { digits, places } = parts(value);
      const shift = Number(moved);
      expect(result).toBe(
        shift >= places ? String(digits * 10 ** (shift - places)) : written(digits, places - shift),
      );
      // 1.9 × 100 = 190 has a place with no digit to move into it
      expect(how !== '옮기면').toBe(shift > places);
      expect(lines).toHaveLength(1);
      return;
    }
    // 9 moved 2 places is 0.09: the child is told where the extra 0 comes from
    const filled = lines[0] === fill;
    const [line, dropped, ...rest] = filled ? lines.slice(1) : lines;
    expect(rest).toEqual([]);
    const [, digits, moved, shown, ending] = line.match(left) ?? [];
    const places = Number(moved);
    expect(filled).toBe(digits.length < places);
    if (filled) seen.fill++;
    // The number is first written with every place, as in 0.30, and only then shortened
    const full = (Number(digits) / 10 ** places).toFixed(places);
    expect(shown).toBe(full);
    expect(ending).toBe(endOf(full));
    if (full.endsWith('0')) {
      seen.dropped++;
      // One thought per line: "0.30이고, 소수 끝자리 0을 생략하면 0.3..." ran to 55 letters
      expect(dropped).toBe(
        `소수 끝자리 0을 생략하면 ${p.correctAnswer}${endOf(String(p.correctAnswer))}.`,
      );
    } else {
      expect(dropped).toBeUndefined();
      expect(shown).toBe(String(p.correctAnswer));
    }
  });
  for (const count of Object.values(seen)) expect(count).toBeGreaterThan(100);
});

test('using a natural product starts by saying what stays the same', () => {
  each((p) => {
    if (p.subtopic !== '자연수의 곱을 이용하기') return;
    const [x, y, given] = numbers(p.question);
    const [a, b] = factors(p);
    expect(p.explanations.map((e) => e.title.replace(/^\d+단계: /, ''))).toEqual([
      '자연수의 곱과 비교하기',
      '소수점 아래 자리 수 세기',
      '소수점 찍기',
    ]);
    const [same, then] = p.explanations[0].content.split('\n');
    expect(numbers(same)).toEqual([a, b, x, y]);
    expect(same.endsWith('숫자가 같고 소수점 위치만 달라요.')).toBe(true);
    expect(then).toBe(`그래서 ${given}에서 소수점만 옮기면 돼요.`);
  });
});

test('hints name the idea without the answer', () => {
  each((p) => {
    expect(p.hint).not.toContain('\n');
    expect(p.hint.length).toBeGreaterThan(20);
    // A story names its own amounts, as in (1m의 무게), and 0.5kg × 2m is 1kg
    if (p.subtopic === '소수의 곱 문장제') {
      expect(p.hint).toMatch(/^.*\(.+\) × \(.+\)으?로 식을 세워 보세요\. 자연수처럼 곱한 다음, /);
      return;
    }
    expect(numbers(p.hint)).not.toContain(String(p.correctAnswer));
    const [a, b] = factors(p);
    for (const n of [a, b]) {
      if (!['10', '100', '0.1', '0.01', '0.001'].includes(n)) {
        expect(numbers(p.hint)).not.toContain(n);
      }
    }
  });
});

test('the lab opens with the ideas of the unit, before the steps to try', async () => {
  const { DecimalMulLab } = await importLabs(() => import('../../components/Lab/DecimalMulLab'));
  const html = renderToStaticMarkup(createElement(DecimalMulLab));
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
  expect(html.indexOf('핵심 개념')).toBeGreaterThan(html.indexOf('소수의 곱셈 자릿수 실험실'));
  // The worked example is the one the lab starts on
  expect(card).toContain('0.3 × 0.7');
  expect(html).toContain('0.3 × 0.7 = 0.21');
  // The card says what multiplying by a decimal means; the box under it keeps the rule for the point
  const text = html.replace(/<[^>]+>/g, '');
  expect(card.replace(/<[^>]+>/g, '')).toContain(
    '0.3 × 0.7은 0.3의 0.7배라서 0.3보다 작은 0.21이에요.',
  );
  expect(text).toContain('두 소수의 소수점 아래 자리 수를 더한 만큼 소수점을 왼쪽으로 옮겨요.');
  expect(text).toContain('0.3 × 10 = 3');
  expect(text).toContain('0.3 × 0.01 = 0.003');
  expect(text).not.toContain('이므로');
});
