import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { importLabs } from '../testHelpers';
import { decimalResultText, generateDecimalProblem } from './decimals';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;

// Whole counts of 0.001 read from the written digits, so the checks themselves have no float error
const count = (text: string) => {
  if (text.includes('/')) {
    const [num, den] = text.split('/').map(Number);
    return (num * 1000) / den;
  }
  const [whole, part = ''] = text.split('.');
  return Number(whole + part.padEnd(3, '0'));
};
const NUMBER = /\d+\/\d+|\d+(?:\.\d+)?/g;
const written = (text: string) => text.match(NUMBER) ?? [];
// The decimal point of the written number moved to the right (+) or the left (-), digit by digit
const shifted = (text: string, by: number) => {
  const [whole, part = ''] = text.split('.');
  const digits = whole + part;
  const at = whole.length + by;
  const padded = at <= 0 ? '0'.repeat(1 - at) + digits : digits.padEnd(at, '0');
  const point = at <= 0 ? 1 : at;
  return Number(`${padded.slice(0, point)}.${padded.slice(point) || '0'}`);
};

const errors: string[] = [];
const all: Problem[] = [];
for (const difficulty of DIFFICULTIES) {
  for (let i = 0; i < RUNS; i++) {
    try {
      all.push(generateDecimalProblem(difficulty));
    } catch (error) {
      errors.push(`${difficulty}: ${error}`);
    }
  }
}
const of = (...subtopics: string[]) => all.filter((p) => subtopics.includes(p.subtopic));
const texts = (p: Problem) => [p.hint, ...p.explanations.map((e) => e.content)];
const step = (p: Problem, title: RegExp) => p.explanations.find((e) => title.test(e.title));
const last = (p: Problem) => p.explanations[p.explanations.length - 1].content;
const sentences = (text: string) => text.split(/\n|(?<=[요?]\.) /);

// The answer as a count of 0.001, worked out from the question alone
function solve({ question, subtopic }: Problem): number {
  const values = (question.match(/\d+\/\d+|\d+\.\d+/g) ?? []).map(count);
  const pick = () => (/큰|많이|긴/.test(question) ? Math.max(...values) : Math.min(...values));
  switch (subtopic) {
    case '소수점의 이동': {
      const times = question.match(/([\d.]+) × (10+)$/);
      if (times) return count(times[1]) * Number(times[2]);
      const [, value, factor] = question.match(/^([\d.]+)의 1\/(10+)은 얼마인가요\?$/) ?? [];
      return count(value) / Number(factor);
    }
    case '길이·무게·들이 단위 바꾸기': {
      const [, value, from, to] = question.match(/^([\d.]+)(\w+)[은는] 몇 (\w+)인가요\?$/) ?? [];
      const size: Record<string, number> = {
        mm: 1,
        cm: 10,
        m: 1000,
        g: 1,
        kg: 1000,
        mL: 1,
        L: 1000,
      };
      return (count(value) * size[from]) / size[to];
    }
    case '소수를 분수로':
    case '분수를 소수로':
      return values[0];
    case '분모가 10, 100인 분수로 고치기': {
      const [, num, den, base] = question.match(/(\d+)\/(\d+) = □\/(\d+)$/) ?? [];
      return ((Number(num) * Number(base)) / Number(den)) * 1000;
    }
    case '소수와 크기가 같은 분수': {
      const [, value, den] = question.match(/([\d.]+) = □\/(\d+)$/) ?? [];
      return count(value) * Number(den);
    }
    case '대분수를 소수로': {
      const [, whole, fraction] = question.match(/^(\d+)[과와] (\d+\/\d+)[을를]/) ?? [];
      return count(whole) + count(fraction);
    }
    case '분수와 소수 사이의 수':
      return (
        Array.from({ length: 9 }, (_, i) => (i + 1) * 100).filter(
          (n) => n > values[0] && n < values[1],
        ).length * 1000
      );
    case '소수의 크기 (0.1, 0.01의 개수)': {
      const many = question.match(/^(0\.0?1)이 (\d+)개인 수는 얼마인가요\?$/);
      if (many) return count(many[1]) * Number(many[2]);
      const [, value, unit] =
        question.match(/^([\d.]+)[은는] (0\.0?1)이 몇 개인 수인가요\?$/) ?? [];
      return (count(value) / count(unit)) * 1000;
    }
    case '더해서 자연수 만들기': {
      const [, a, target] = question.match(/([\d.]+) \+ □ = (\d+)$/) ?? [];
      return count(target) - count(a);
    }
    case '소수의 덧셈':
    case '소수의 뺄셈': {
      const [, a, op, b] = question.match(/: ([\d.]+) ([+-]) ([\d.]+)$/) ?? [];
      return op === '+' ? count(a) + count(b) : count(a) - count(b);
    }
    case '소수 실생활 문제':
      if (question.includes('소수로 쓰세요')) return pick();
      return /모두 섞었|이어 붙였/.test(question) ? values[0] + values[1] : values[0] - values[1];
    default:
      // 분수와 소수의 크기 비교, 분수와 소수 세 수의 크기 비교, 소수의 크기 비교
      return pick();
  }
}

test('1500 problems of every difficulty are made without an error', () => {
  expect(errors).toEqual([]);
  expect(all).toHaveLength(RUNS * DIFFICULTIES.length);
  for (const p of all) {
    expect(p.topicId).toBe('decimals');
    expect(p.id.startsWith('dec_')).toBe(true);
  }
});

test('answers follow from the numbers written in the question', () => {
  for (const p of all) {
    const answer = solve(p);
    if (Number.isNaN(answer)) throw new Error(`cannot read: ${p.question}`);
    expect(count(formatAnswer(p))).toBe(answer);
    if (typeof p.correctAnswer === 'object') {
      // A fraction answer is in lowest terms
      const { num, den } = p.correctAnswer;
      for (let n = 2; n <= num; n++) expect(num % n === 0 && den % n === 0).toBe(false);
    }
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
  }
});

test('no float error is ever shown', () => {
  for (const p of all) {
    for (const text of [p.question, formatAnswer(p), ...texts(p)]) {
      expect(text).not.toMatch(/\d\.\d{4}|\de[-+]|NaN|undefined|Infinity/);
    }
  }
});

// Explanations used to be written in 합니다, with two or three facts chained by 이므로 in a sentence
test('hints and explanations are 해요 sentences that hold one thought', () => {
  for (const p of all) {
    for (const text of texts(p)) {
      expect(text).not.toMatch(/니다|이므로|이며|!/);
      for (const sentence of sentences(text)) {
        if (sentence.length > 62) throw new Error(`${p.subtopic}: ${sentence}`);
        expect(sentence).toMatch(/요\.$/);
      }
    }
    // kg and g are read 킬로그램 and 그램
    for (const text of [p.question, ...texts(p)]) {
      expect(text).not.toMatch(/\dk?g(는|가|를|로 |예요|라서)/);
      expect(text).not.toMatch(/\d(mm|cm|m|mL|L)(은|이 |을|으로|이에요|이라서)/);
    }
  }
});

test('the last step states the answer, with its unit when the question has one', () => {
  for (const p of all) {
    const answer = formatAnswer(p);
    expect(written(last(p))).toContain(answer);
    const unit =
      p.question.match(/몇 (k?m|L)(?:인가요| 더 걸었나요|인지|를 마셨는지)/)?.[1] ??
      p.question.match(/몇 (\w+)인가요\?$/)?.[1];
    if (['소수 실생활 문제', '길이·무게·들이 단위 바꾸기'].includes(p.subtopic)) {
      expect(unit).toBeTruthy();
      expect(last(p)).toContain(`${answer}${unit}`);
    }
  }
});

// "1에서 0.6을 빼면 돼요" and "100을 곱해요" used to hand over the last calculation
test('hints point at the first step and never at the answer', () => {
  for (const p of all) {
    const answer = formatAnswer(p);
    const given = [...written(p.question), '0.1', '0.01'];
    for (const number of written(p.hint)) {
      if (number === answer && !given.includes(number)) {
        throw new Error(`${p.question} -> ${p.hint}`);
      }
    }
    expect(p.hint).not.toMatch(/ = \d[\d.]*(이에요|예요)?\.? *$/);
  }
  for (const p of of('더해서 자연수 만들기')) {
    expect(p.hint).not.toMatch(/빼/);
    expect(p.hint).toMatch(/이 100?개이면 1이에요\.|바로 다음 자연수 \d(으로|로) 만들어 보세요\./);
  }
  for (const p of of('길이·무게·들이 단위 바꾸기')) {
    expect(p.hint).not.toMatch(/곱|옮기/);
    expect(p.hint).toMatch(/^1(m|cm|kg|L|mm|g|mL) = [\d.]+(m|cm|kg|L|mm|g|mL)(이에요|예요)\./);
  }
  // A half would repeat itself in the answer: 1.5 + □ = 2
  for (const p of of('더해서 자연수 만들기')) expect(p.question).not.toMatch(/\.5 \+ □|\.50 \+ □/);
});

// 75/100 used to become 3/4 in one jump, "최대공약수 25로 약분"
test('a decimal is reduced to its fraction by 2 or 5 at a time', () => {
  const problems = of('소수를 분수로');
  expect(problems.length).toBeGreaterThan(300);
  let reduced = 0;
  for (const p of problems) {
    const [decimal] = written(p.question);
    const places = decimal.split('.')[1].length;
    const first = `${Number(decimal.replace('.', ''))}/${10 ** places}`;
    expect(p.explanations[0].content).toContain(`${decimal} = ${first}`);
    const lines = step(p, /약분하기$/)?.content.split('\n') ?? [];
    let now = first;
    lines.forEach((line, i) => {
      const [, by, from, to] = line.match(/(\d)로 나누면 (\d+\/\d+) = (\d+\/\d+)/) ?? [];
      expect(['2', '5']).toContain(by);
      expect(from).toBe(now);
      const [[n, d], [m, e]] = [from, to].map((f) => f.split('/').map(Number));
      expect([m * Number(by), e * Number(by)]).toEqual([n, d]);
      expect(line.startsWith(['분모와 분자를 똑같이', '한 번 더', '또'][i])).toBe(true);
      now = to;
    });
    if (lines.length > 0) reduced++;
    expect(now).toBe(formatAnswer(p));
    expect(last(p)).toContain('공약수는 1뿐이라서 더 약분할 수 없어요.');
  }
  expect(reduced).toBeGreaterThan(100);
});

test('a fraction becomes a decimal by one multiplier for the top and the bottom', () => {
  const problems = of('분수를 소수로', '분모가 10, 100인 분수로 고치기');
  expect(problems.length).toBeGreaterThan(500);
  for (const p of problems) {
    const [num, den] = written(p.question)[0].split('/').map(Number);
    const body = p.explanations.map((e) => e.content).join('\n');
    const products = [...body.matchAll(/(\d+) × (\d+) = (\d+)/g)].map((m) =>
      m.slice(1).map(Number),
    );
    expect(products.length).toBeGreaterThan(1);
    const [, factor] = products[0];
    for (const [a, b, c] of products) {
      expect(b).toBe(factor);
      expect(a * b).toBe(c);
      expect([num, den]).toContain(a);
    }
    expect([10, 100, 1000]).toContain(den * factor);
    expect(body).toContain(`${num}/${den} = ${num * factor}/${den * factor}`);
  }
});

// "0.5 = 0.50이므로 0.5 > 0.47" skipped why: both are now counted in the same unit
test('numbers are compared as counts of one unit, after every fraction is a decimal', () => {
  const problems = all.filter((p) => step(p, /의 개수로 비교하기$/));
  expect(problems.length).toBeGreaterThan(800);
  for (const p of problems) {
    const body = p.explanations.map((e) => e.content).join('\n');
    const asked = written(p.question.replace(/몇 \w+/, ''));
    // Each fraction of the question is turned into a decimal first
    const values = asked.map((text) => {
      if (!text.includes('/')) return count(text);
      const decimal = body.match(
        // (?<!\\d): 8/25 is not the end of 18/25
        new RegExp(`(?<!\\d)${text} = \\d+/10+(?:예요|이에요)?\\.? (?:소수로 쓰면 |= )?([\\d.]+)`),
      );
      if (!decimal) throw new Error(`${text} is not converted: ${body}`);
      expect(count(decimal[1])).toBe(count(text));
      return count(text);
    });
    const { title, content } = step(p, /의 개수로 비교하기$/) ?? { title: '', content: '' };
    const unit = title.match(/: ([\d.]+)의 개수로/)?.[1] ?? '';
    // Two numbers share a line, three take a line each; the last line puts them in order
    const lines = content.split('\n');
    const order = lines[lines.length - 1];
    const counting = lines.slice(0, -1).join(' ');
    expect(lines).toHaveLength(values.length > 2 ? values.length + 1 : 2);
    const counted = [...counting.matchAll(/([\d.]+)[은는] ([\d.]+)이 (\d+)개/g)];
    expect(counted.map((m) => count(m[1]))).toEqual(values);
    for (const [, value, of, many] of counted) {
      expect(of).toBe(unit);
      expect(count(of) * Number(many)).toBe(count(value));
      // The same number of decimal places as the unit
      expect(value.split('.')[1]).toHaveLength(unit.split('.')[1].length);
    }
    // The unit is the smallest place any of the numbers needs
    expect(values.some((v) => v % (count(unit) * 10) !== 0)).toBe(true);
    const bigger = /큰|많이|긴/.test(p.question);
    const [counts, decimals] = order.split(/이?라서 /).map((side) => written(side).map(count));
    for (const side of [counts.map((n) => (n * count(unit)) / 1000), decimals]) {
      expect(side).toEqual([...values].sort((a, b) => (bigger ? b - a : a - b)));
    }
    expect(order).toContain(bigger ? ' > ' : ' < ');
    expect(count(formatAnswer(p))).toBe(decimals[0]);
  }
});

test('a decimal that has fewer places gets a 0 at its end before it is compared', () => {
  let seen = 0;
  for (const p of all) {
    const padding = step(p, /소수점 아래 자리 수 같게 하기$/);
    if (!padding) continue;
    seen++;
    const pairs = [...padding.content.matchAll(/([\d.]+)[은는] ([\d.]+)/g)];
    expect(pairs.length).toBeGreaterThan(0);
    for (const [, short, long] of pairs) {
      expect(long.length).toBeGreaterThan(short.length);
      expect(long.startsWith(short)).toBe(true);
      expect(long.slice(short.length)).toMatch(/^0+$/);
    }
    expect(padding.content).toContain('끝에 0을 붙여도 크기는 같아요.');
  }
  expect(seen).toBeGreaterThan(300);
});

// "0.25 × 100 = 25" alone did not show where the point goes or why a 0 appears
test('the decimal point is moved in the written number, a place for each 0', () => {
  const problems = of('소수점의 이동', '길이·무게·들이 단위 바꾸기');
  expect(problems.length).toBeGreaterThan(400);
  for (const p of problems) {
    const body = p.explanations.map((e) => e.content).join('\n');
    // The shared test reads "N에서 소수점을 왼쪽으로" as a move of the natural number N
    expect(body).not.toMatch(/에서 소수점을/);
    const [, from, side, many, to] =
      body.match(/([\d.]+)의 소수점을 (오른쪽|왼쪽)으로 (한|두|세) 칸 옮기면 ([\d.]+)/) ?? [];
    const places = ['', '한', '두', '세'].indexOf(many);
    expect(written(p.question)).toContain(from);
    expect(count(to)).toBe(count(String(shifted(from, side === '오른쪽' ? places : -places))));
    expect(count(to)).toBe(count(formatAnswer(p)));
    // The number gets bigger when the point goes to the right
    expect(count(to) > count(from)).toBe(side === '오른쪽');
    expect(body).toContain(`${many} 칸 옮겨`);
    // 10, 100, 1000: as many places as 0s
    const factor = body.match(/(?:1\/)?(10+)(?:배가|이|을|은 0이)/)?.[1] ?? '';
    expect(factor.length - 1).toBe(places);
    if (to !== formatAnswer(p)) expect(body).toContain(`끝자리 0을 생략하면 ${formatAnswer(p)}`);
    if (side === '왼쪽') {
      expect(body.includes('숫자가 없는 자리에는 0을 써요.')).toBe(count(to) < 1000);
      expect(body.includes('맨 끝에 소수점이 있다고 생각해요.')).toBe(!from.includes('.'));
    } else {
      const filled = (from.split('.')[1] ?? '').length < places;
      expect(body.includes('숫자가 없는 자리에는 0을')).toBe(filled);
      expect(body.includes('맨 앞의 0은 쓰지 않아요.')).toBe(count(from) < 1000);
    }
  }
});

test('a unit is changed from how the two units relate', () => {
  for (const p of of('길이·무게·들이 단위 바꾸기')) {
    const [, from, to] = p.question.match(/^[\d.]+(\w+)[은는] 몇 (\w+)인가요\?$/) ?? [];
    const size: Record<string, number> = { mm: 1, cm: 10, m: 1000, g: 1, kg: 1000, mL: 1, L: 1000 };
    const [, one, other] =
      p.explanations[0].content.match(/^1(\w+?) = ([\d.]+)(\w+?)(?:이에요|예요)\.$/) ?? [];
    expect(one).toBe(from);
    expect(count(other) * size[to]).toBe(1000 * size[from]);
    expect(p.explanations.map((e) => e.title.replace(/^\d단계: /, ''))).toEqual([
      '단위 사이의 관계 알아보기',
      '수가 어떻게 바뀌는지 알아보기',
      '소수점 옮기기',
      '답 구하기',
    ]);
    expect(p.explanations[1].content).toContain(
      size[from] > size[to]
        ? `${size[from] / size[to]}배가 돼요.`
        : `1/${size[to] / size[from]}이 돼요.`,
    );
  }
});

// The three places of a sum used to share one sentence, and a story never said why it adds
test('a sum or a difference is counted in 0.1 or worked out a place a line', () => {
  const problems = all.filter((p) => step(p, /개수 계산하기$|같은 자리끼리 (더하기|빼기)$/));
  expect(problems.length).toBeGreaterThan(300);
  let [byCount, byPlace] = [0, 0];
  for (const p of problems) {
    const [x, y] = written(p.question.replace(/몇 \w+/, ''));
    const op = solve(p) === count(x) + count(y) ? '+' : '-';
    const answer = formatAnswer(p);
    const story = p.subtopic === '소수 실생활 문제';
    if (story) {
      expect(p.explanations[0].title).toBe('1단계: 식 세우기');
      expect(p.explanations[0].content).toMatch(
        new RegExp(`(더해요|빼요)\\. 식으로 쓰면 ${x} \\${op} ${y}(이에요|예요)\\.$`),
      );
      expect(p.explanations[0].content.includes('더해요')).toBe(op === '+');
      expect(p.hint).toMatch(/먼저 식을 세워 보세요\.$/);
    }
    const counting = step(p, /개수 계산하기$/);
    if (counting) {
      byCount++;
      const [a, b] = [count(x) / 100, count(y) / 100];
      expect(Math.max(a, b)).toBeLessThan(100);
      expect(step(p, /0\.1의 개수로 생각하기$/)?.content).toMatch(
        new RegExp(`^${x}[은는] 0\\.1이 ${a}개, ${y}[은는] 0\\.1이 ${b}개예요\\.$`),
      );
      const result = op === '+' ? a + b : a - b;
      expect(counting.content).toMatch(
        new RegExp(`^${a} \\${op} ${b} = ${result}(이라서|라서) 0\\.1이 ${result}개예요\\.$`),
      );
      expect(last(p)).toContain(`0.1이 ${result}개이면 ${answer}`);
      if (!story) expect(p.hint).toContain('0.1이 몇 개인지');
      continue;
    }
    byPlace++;
    if (!story) expect(p.hint).toContain('소수점끼리 맞추어');
    const places = Math.max(...[x, y].map((n) => n.split('.')[1].length));
    const lines = step(p, /같은 자리끼리/)?.content.split('\n') ?? [];
    expect(lines[0]).toBe('오른쪽 끝자리부터 차례로 계산해요.');
    // The digits the lines leave spell the answer, from the right
    const names = ['소수 셋째', '소수 둘째', '소수 첫째', '일의', '십의'].slice(3 - places);
    const digits = (n: string) => String(count(n) / 10 ** (3 - places)).padStart(names.length, '0');
    let spelled = '';
    let moved = 0;
    lines.slice(1).forEach((line, i) => {
      const [, name, said] = line.match(/^(\S+(?: \S+)?) 자리는 (.*)$/) ?? [];
      expect(name).toBe(names[i]);
      const [a, b] = [x, y].map((n) => Number(digits(n).at(-1 - i)));
      const value = Number(said.match(/= (\d+)(?:이에요|예요)\./)?.[1]);
      const top = i === lines.length - 2;
      if (op === '+') {
        expect(value).toBe(a + b + moved);
        expect(said.includes('받아올림한 1도')).toBe(moved === 1);
        moved = Number(value > 9 && !top);
        expect(said.includes('윗자리로 받아올림해요')).toBe(moved === 1);
      } else {
        const borrow = a - moved < b;
        expect(value).toBe(a + (borrow ? 10 : 0) - moved - b);
        expect(said.includes('아랫자리로 1을 받아내림했으니')).toBe(moved === 1);
        expect(said.includes('윗자리에서 10을 받아내림해')).toBe(borrow);
        moved = Number(borrow);
      }
      spelled = String(top ? value : value % 10) + spelled;
    });
    expect(lines.length - 1).toBeGreaterThan(places);
    expect(Number(spelled)).toBe(count(answer) / 10 ** (3 - places));
    // A number with fewer places is given a 0 first: 2.7 is 2.70
    const short = [x, y].find((n) => n.split('.')[1].length < places);
    expect(step(p, /소수점 맞추기$/)?.content.includes('끝에 0을 붙여')).toBe(short !== undefined);
    if (short) expect(step(p, /소수점 맞추기$/)?.content).toContain(`${short}0`);
  }
  expect(byCount).toBeGreaterThan(100);
  expect(byPlace).toBeGreaterThan(100);
});

// "0.1이 45개이면 4.5" was stated as a fact: now 45 is split into 40 and 5
test('a count of 0.1 or 0.01 is split at the whole number', () => {
  const problems = of('소수의 크기 (0.1, 0.01의 개수)');
  expect(problems.length).toBeGreaterThan(200);
  for (const p of problems) {
    const unit = p.question.match(/0\.0?1/)?.[0] ?? '';
    const perOne = 1000 / count(unit);
    expect(p.hint).toBe(`${unit}이 ${perOne}개이면 1이에요.`);
    const [value, many] = p.question.startsWith(unit)
      ? [formatAnswer(p), Number(p.question.match(/(\d+)개인/)?.[1])]
      : [written(p.question)[0], Number(formatAnswer(p))];
    const whole = Math.floor(many / perOne) * perOne;
    const body = p.explanations.map((e) => e.content).join('\n');
    expect(body).toContain(`${unit}이 ${whole}개`);
    expect(body).toMatch(new RegExp(`${many - whole}개(이면|예요)`));
    expect(count(value)).toBe(many * count(unit));
    expect(last(p)).toMatch(
      p.question.startsWith(unit)
        ? new RegExp(`^${whole / perOne} \\+ [\\d.]+ = ${value}(이에요|예요)\\.$`)
        : new RegExp(
            `^${whole} \\+ ${many - whole} = ${many}(이라서|라서) ${unit}이 ${many}개예요\\.$`,
          ),
    );
  }
});

// "3 - 1.74 = 1.26" was the whole explanation: now 1.74 is filled up to 2, then 2 up to 3
test('a number is filled up to the next whole number, then to the target', () => {
  const problems = of('더해서 자연수 만들기');
  expect(problems.length).toBeGreaterThan(200);
  let far = 0;
  for (const p of problems) {
    const [, a, target] = p.question.match(/([\d.]+) \+ □ = (\d+)$/) ?? [];
    const unit = a.split('.')[1].length === 2 ? '0.01' : '0.1';
    const perOne = 1000 / count(unit);
    const next = Math.floor(count(a) / 1000) + 1;
    const part = (count(a) % 1000) / count(unit);
    const fill = String((perOne - part) / perOne);
    const filling = step(p, /1을 채우는 수 구하기$/)?.content ?? '';
    expect(filling).toMatch(
      new RegExp(
        `^${perOne} - ${part} = ${perOne - part}(이라서|라서) ${unit}이 ${perOne - part}개 더 있으면 1이 채워져요\\.\n${a} \\+ ${fill} = ${next}(이에요|예요)\\.$`,
      ),
    );
    const more = Number(target) - next;
    const rest = step(p, /까지 채우기$/);
    expect(rest !== undefined).toBe(more > 0);
    if (rest) {
      far++;
      expect(rest.title).toContain(`${next}에서 ${target}까지`);
      expect(rest.content).toContain(`${fill} + ${more} = ${formatAnswer(p)}`);
      expect(p.hint).toContain(`바로 다음 자연수 ${next}`);
    }
    expect(last(p)).toMatch(new RegExp(`^□에 알맞은 수는 ${formatAnswer(p)}(이에요|예요)\\.$`));
  }
  expect(far).toBeGreaterThan(30);
});

test('the one-place decimals between two numbers are listed, without the ends', () => {
  const problems = of('분수와 소수 사이의 수');
  expect(problems.length).toBeGreaterThan(100);
  let ends = 0;
  for (const p of problems) {
    const [low, high] = written(p.question).map(count);
    const [, listed, note] = step(p, /사이에 있는 수 찾기$/)?.content.split('\n') ?? [];
    const inside = written(listed).map(count);
    expect(inside).toEqual(
      Array.from({ length: 9 }, (_, i) => (i + 1) * 100).filter((n) => n > low && n < high),
    );
    expect(last(p)).toBe(`모두 ${inside.length}개예요.`);
    // An end that is itself a one-place decimal is named as not counted
    const tenths = [low, high].filter((n) => n % 100 === 0);
    expect(written(note ?? '').map(count)).toEqual(
      tenths.length === 2 ? [low, high, low, high] : [...tenths, ...tenths],
    );
    if (note) {
      ends++;
      expect(note).toContain('세지 않아요.');
      expect(note.includes('보다 커야') || note.includes('보다 크고')).toBe(low % 100 === 0);
      expect(note.includes('작아야')).toBe(high % 100 === 0);
    }
  }
  expect(ends).toBeGreaterThan(30);
});

test('a mixed number keeps its whole part and adds the decimal of its fraction', () => {
  const problems = of('대분수를 소수로');
  expect(problems.length).toBeGreaterThan(100);
  for (const p of problems) {
    const [, whole, fraction] = p.question.match(/^(\d+)[과와] (\d+\/\d+)[을를]/) ?? [];
    const part = String(count(fraction) / 1000);
    expect(p.explanations[1].content).toContain(`소수로 쓰면 ${part}`);
    expect(last(p)).toMatch(
      new RegExp(`^${whole} \\+ ${part} = ${formatAnswer(p)}(이에요|예요)\\.$`),
    );
  }
});

test('a decimal equal to a fraction goes through 100 or 1000 and is reduced once', () => {
  const problems = of('소수와 크기가 같은 분수');
  expect(problems.length).toBeGreaterThan(100);
  for (const p of problems) {
    const [, decimal, den] = p.question.match(/([\d.]+) = □\/(\d+)$/) ?? [];
    const base = 10 ** decimal.split('.')[1].length;
    const over = Number(decimal.replace('.', ''));
    const factor = base / Number(den);
    expect(p.explanations[0].content).toContain(`${decimal} = ${over}/${base}`);
    expect(p.explanations[1].content).toContain(`${den} × ${factor} = ${base}`);
    expect(p.explanations[2].content).toMatch(
      new RegExp(
        `^분모와 분자를 똑같이 ${factor}(으로|로) 나누면 ${over}/${base} = ${over / factor}/${den}(이에요|예요)\\.$`,
      ),
    );
    expect(last(p)).toMatch(new RegExp(`^□에 알맞은 수는 ${over / factor}(이에요|예요)\\.$`));
  }
});

// The milk story asked "누가 더 큰 양을 마셨는지" in words that did not fit a drink
test('a story compares with the word that fits it, and answers with the unit', () => {
  const stories = of('소수 실생활 문제').filter((p) => p.question.includes('소수로 쓰세요'));
  expect(stories.length).toBeGreaterThan(40);
  const words = new Set<string>();
  for (const p of stories) {
    const word = p.question.match(/더 (많이|적게) 마신 사람은|더 (긴|짧은) 리본은/);
    if (!word) throw new Error(p.question);
    words.add(word[1] ?? word[2]);
    // The words for the smaller one hold none of the words for the bigger one
    if (/적게|짧은/.test(p.question)) expect(p.question).not.toMatch(/큰|많이|긴/);
    expect(last(p).startsWith(word[0].replace(/은$/, ''))).toBe(true);
  }
  expect([...words].sort()).toEqual(['긴', '많이', '적게', '짧은']);
});

// decimalMul.ts writes its explanations with this, in its own 합니다 style
test('the result text other units import is unchanged', () => {
  expect(decimalResultText(15, 2)).toBe('0.15입니다.');
  expect(decimalResultText(150, 3)).toBe('0.150이고, 소수 끝자리 0을 생략하면 0.15입니다.');
  expect(decimalResultText(120, 2)).toBe('1.20이고, 소수 끝자리 0을 생략하면 1.2입니다.');
  expect(decimalResultText(300, 2)).toBe('3.00이고, 소수 끝자리 0을 생략하면 3입니다.');
  expect(decimalResultText(7, 0)).toBe('7입니다.');
});

// The text a lab reads out: a drawn fraction keeps only its "5분의 2" form
const read = (html: string) =>
  html
    .replace(
      /<span aria-hidden="true"[^>]*><span[^>]*>[^<]*<\/span><span[^>]*>[^<]*<\/span><\/span>/g,
      '',
    )
    .replace(/<[^>]+>/g, '');

test('the lab opens with the ideas of the unit, before the steps to try', async () => {
  const { DecimalsLab } = await importLabs(() => import('../../components/Lab/DecimalsLab'));
  const html = renderToStaticMarkup(createElement(DecimalsLab));
  const card = html.match(/<section aria-labelledby="[^"]+"[^>]*>.*?<\/section>/)?.[0] ?? '';
  expect(card).toContain('핵심 개념');
  const points = [...card.matchAll(/<li\b.*?<\/li>/g)].map((m) => read(m[0]));
  expect(points.length).toBeGreaterThanOrEqual(2);
  expect(points.length).toBeLessThanOrEqual(3);
  for (const point of points) {
    expect(point.length).toBeLessThanOrEqual(45);
    expect(point).toMatch(/요\.$/);
    expect(point).not.toMatch(/니다|이므로/);
  }
  expect(html.indexOf('핵심 개념')).toBeGreaterThan(html.indexOf('분수와 소수 모눈 실험실'));
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('aria-label="실험 순서"'));
  expect(read(card)).toContain('모눈 한 칸은 100분의 1이에요. 소수로 쓰면 0.01이에요.');
  // 3/4 of the 100 squares are 75 of them
  expect(read(card)).toContain('4분의 3 = 100분의 75 = 0.75라서 4분의 3은 75칸이에요.');
});

// "0.35 < 0.4이므로 0.35는 2/5보다 작아요" ran two facts into one sentence
test('the lab compares the two grids in short sentences', async () => {
  const { DecimalsLab } = await importLabs(() => import('../../components/Lab/DecimalsLab'));
  const text = read(renderToStaticMarkup(createElement(DecimalsLab))).replace(/&lt;/g, '<');
  expect(text).toContain('35칸과 40칸을 비교하면 0.35 < 0.4예요. 0.35는 5분의 2보다 작아요.');
  expect(text).not.toMatch(/이므로|같으므로|NaN|undefined/);
  // The hundred grid other labs import keeps its 100 squares and its frame
  const { HundredGrid } = await importLabs(() => import('../../components/Lab/DecimalsLab'));
  const grid = renderToStaticMarkup(
    createElement(HundredGrid, {
      label: '모눈',
      fill: (row: number) => (row < 3 ? '#111111' : '#ffffff'),
    }),
  );
  expect(grid.match(/<rect/g)).toHaveLength(101);
  expect(grid.match(/fill="#111111"/g)).toHaveLength(30);
  expect(grid).toContain('viewBox="0 0 104 104"');
  expect(grid).toContain('aria-label="모눈"');
});
