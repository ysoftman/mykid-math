import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlaceValueDiagram } from '../../components/Quiz/PlaceValueDiagram';
import type { Difficulty, Problem } from '../../types/math';
import { importLabs } from '../testHelpers';
import { digitGroups, generateBigNumbersProblem, readNumber, writeNumber } from './bigNumbers';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '10000 알아보기',
    '다섯 자리 수 쓰기',
    '각 자리 숫자가 나타내는 값의 합',
    '다섯 자리 수 읽고 쓰기',
    '다섯 자리 수의 뛰어 세기',
    '다섯 자리 수의 크기 비교',
  ],
  medium: [
    '만, 십만, 백만이 몇 개인 수',
    '수로 썼을 때 0의 개수',
    '숫자가 나타내는 값 고르기',
    '천만까지의 수 읽고 쓰기',
    '몇만씩 뛰어 세기',
    '천만까지의 수의 크기 비교',
    '수 카드로 큰 수 만들기',
    '수표와 지폐로 나타낸 금액',
    '더 큰 수와 더 작은 수',
  ],
  hard: [
    '억과 조 알아보기',
    '수로 썼을 때 0의 개수',
    '숫자가 나타내는 값이 몇 배인지 구하기',
    '억과 조까지의 수 읽고 쓰기',
    '몇억씩 뛰어 세기',
    '뛰어 세기 전의 수 구하기',
    '□ 안에 들어갈 수 있는 숫자의 개수',
    '억과 조까지의 수의 크기 비교',
    '더 큰 수와 더 작은 수',
  ],
};
const PLACES = '일 십 백 천 만 십만 백만 천만 억 십억 백억 천억 조 십조 백조 천조'.split(' ');
const UNIT: Record<string, number> = { 만: 1e4, 억: 1e8, 조: 1e12 };

// "35200", "3억 5200만" and "삼만 오천이백" back to a number
function toValue(text: string): number {
  let total = 0;
  for (const part of text.split(/\s/)) {
    const unit = UNIT[part.at(-1) ?? ''];
    const body = unit ? part.slice(0, -1) : part;
    let group = 0;
    if (/^\d+$/.test(body)) group = Number(body);
    else if (body === '') group = 1;
    else {
      let digit = 0;
      for (const ch of body) {
        const small = { 십: 10, 백: 100, 천: 1000 }[ch];
        if (small) {
          group += (digit || 1) * small;
          digit = 0;
        } else {
          digit = '영일이삼사오육칠팔구'.indexOf(ch);
          if (digit < 1) throw new Error(`cannot read "${text}"`);
        }
      }
      group += digit;
    }
    total += group * (unit ?? 1);
  }
  return total;
}

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const optionsOf = (question: string) =>
  question
    .split('\n')
    .slice(1)
    .map((line) => toValue(line.slice(2)));
const digitOf = (n: number, place: string) => Number(String(n).at(-1 - PLACES.indexOf(place)));

// The answer worked out again from the question and the picture only
function solve({ question, subtopic, visual }: Problem): number {
  const n = numbers(question);
  const [ask] = question.split('\n');
  const options = optionsOf(question);
  const table = visual?.kind === 'place-value' ? visual.digits : '';
  const hidden = PLACES[table.length - 1 - table.indexOf('?')];

  if (subtopic === '10000 알아보기') {
    if (question.includes('더하면')) return 10000 - n[0];
    if (question.startsWith('10000은')) return 10000 / n[1];
    return question.includes('지폐') ? 10 - n[1] : (10000 - n[0] * n[1]) / n[0];
  }
  if (subtopic === '다섯 자리 수 쓰기') {
    const total = [...question.matchAll(/(\d+)[이가] (\d)개/g)].reduce(
      (sum, [, unit, count]) => sum + Number(unit) * Number(count),
      0,
    );
    const answer = digitOf(total, hidden);
    expect(table.replace('?', String(answer))).toBe(String(total));
    return answer;
  }
  if (subtopic === '각 자리 숫자가 나타내는 값의 합') {
    return n.slice(1).reduce((left, part) => left - part, n[0]);
  }
  if (/읽고 쓰기$/.test(subtopic)) {
    const given = ask.match(/^(.+?)[을를] (?:바르게 읽은|수로 바르게 쓴)/)?.[1] ?? '';
    return options.indexOf(toValue(given)) + 1;
  }
  if (/크기 비교$/.test(subtopic)) {
    const pick = ask.includes('가장 큰') ? Math.max(...options) : Math.min(...options);
    return options.indexOf(pick) + 1;
  }
  if (subtopic === '숫자가 나타내는 값 고르기') {
    // The only place that holds the digit
    const at = String(n[0]).split('').reverse().indexOf(String(n[1]));
    expect(String(n[0]).split(String(n[1])).length).toBe(2);
    return options.indexOf(n[1] * 10 ** at) + 1;
  }
  if (subtopic === '만, 십만, 백만이 몇 개인 수') {
    return n[0] / 10 ** PLACES.indexOf(question.match(/[은는] (\S+)이 몇/)?.[1] ?? '');
  }
  if (subtopic === '수로 썼을 때 0의 개수') {
    const value = toValue(question.match(/^(.+?)[을를] 수로/)?.[1] ?? '');
    return numbers(String(value)).join('').replace(/[1-9]/g, '').length;
  }
  if (subtopic === '수 카드로 큰 수 만들기') {
    const cards = n.slice(0, 6);
    expect(new Set(cards).size).toBe(6);
    const all: number[] = [];
    const place = (made: string, left: number[]) => {
      if (left.length === 0 && made[0] !== '0') all.push(Number(made));
      for (const card of left) {
        place(
          made + card,
          left.filter((c) => c !== card),
        );
      }
    };
    place('', cards);
    const made = question.includes('가장 큰') ? Math.max(...all) : Math.min(...all);
    return digitOf(made, question.match(/이 수의 (\S+)의 자리/)?.[1] ?? '');
  }
  if (subtopic === '수표와 지폐로 나타낸 금액') {
    // 1490000 in 원, so 149 is right only when the question gives the unit after □
    const won = [...question.matchAll(/(\d*[만억조])\s원짜리 \S+ (\d+)장/g)].reduce(
      (sum, [, each, count]) => sum + toValue(each) * Number(count),
      0,
    );
    return won / (UNIT[question.match(/□(\S)\s원입니다/)?.[1] ?? ''] ?? 1);
  }
  if (subtopic === '더 큰 수와 더 작은 수') {
    const [, given, amount, way] = question.match(/^(.+)보다 (.+) 더 (큰|작은)/) ?? [];
    const result = toValue(given) + toValue(amount) * (way === '큰' ? 1 : -1);
    const answer = digitOf(result, hidden);
    expect(table.replace('?', String(answer))).toBe(String(result));
    return answer;
  }
  if (/뛰어 세기$/.test(subtopic)) {
    const count = question.match(/^(.+)에서 (.+)씩 (\d)번/);
    if (count) {
      const end = toValue(count[1]) + toValue(count[2]) * Number(count[3]);
      const place = question.match(/면 (\S+)의 자리/)?.[1];
      return place ? digitOf(end, place) : end / UNIT[question.match(/□(\S)[이가]/)?.[1] ?? ''];
    }
    const reach = question.match(/^(.+)에서 (.+)씩 .*몇 번 만에 (.+)[이가] 되/);
    if (reach) return (toValue(reach[3]) - toValue(reach[1])) / toValue(reach[2]);
    const terms = (question.match(/^(.+?)(?:으로|로|은|는) /)?.[1] ?? '').split(', ').map(toValue);
    const step = terms[1] - terms[0];
    expect(terms).toEqual([0, 1, 2, 3].map((i) => terms[0] + step * i));
    return step / (UNIT[question.match(/□(\S)씩/)?.[1] ?? ''] ?? 1);
  }
  if (subtopic === '뛰어 세기 전의 수 구하기') {
    const [, step, times, end, unit] =
      question.match(/수에서 (.+)씩 (\d)번 .*세었더니 (.+)[이가] 되었.*□(\S)입니다/) ?? [];
    return (toValue(end) - toValue(step) * Number(times)) / UNIT[unit];
  }
  if (subtopic === '억과 조 알아보기') {
    const back = question.match(/^(\S+)[이가] (\d+)개인 수는 □(\S)입니다/);
    if (back) return (toValue(back[1]) * Number(back[2])) / UNIT[back[3]];
    const [, big, small] = question.match(/^(\S+)[은는] (\S+)[이가] 몇 개/) ?? [];
    return toValue(big) / toValue(small);
  }
  if (subtopic === '숫자가 나타내는 값이 몇 배인지 구하기') {
    const digits = String(n[0]);
    const same = String(n[1]);
    expect(digits.split(same).length).toBe(3);
    return 10 ** (digits.lastIndexOf(same) - digits.indexOf(same));
  }
  if (subtopic === '□ 안에 들어갈 수 있는 숫자의 개수') {
    const [, left, sign, right] = question.match(/^(.+) ([<>]) (.+)입니다/) ?? [];
    return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => {
      const value = toValue(left.replace('□', String(digit)));
      expect(value).not.toBe(toValue(right));
      return sign === '>' ? value > toValue(right) : value < toValue(right);
    }).length;
  }
  throw new Error(`unknown subtopic ${subtopic}`);
}

const problems = DIFFICULTIES.flatMap((difficulty) =>
  Array.from({ length: RUNS }, () => generateBigNumbersProblem(difficulty)),
);

test('numbers are cut, written and read as in the textbook', () => {
  const cases: [number | string, string, string][] = [
    [10000, '1만', '만'],
    [11111, '1만 1111', '만 천백십일'],
    [35204, '3만 5204', '삼만 오천이백사'],
    [110000, '11만', '십일만'],
    [10010000, '1001만', '천일만'],
    [23570000, '2357만', '이천삼백오십칠만'],
    [100000000, '1억', '일억'],
    [352000000, '3억 5200만', '삼억 오천이백만'],
    [111000000000, '1110억', '천백십억'],
    [1000000000000, '1조', '일조'],
    [
      '4105608227435204',
      '4105조 6082억 2743만 5204',
      '사천백오조 육천팔십이억 이천칠백사십삼만 오천이백사',
    ],
  ];
  for (const [n, written, read] of cases) {
    expect(writeNumber(n).replaceAll('\u00a0', ' ')).toBe(written);
    expect(readNumber(n)).toBe(read);
    expect(toValue(read)).toBe(Number(n));
  }
  expect(digitGroups('35?70000')).toEqual(['35?7', '0000']);
  expect(digitGroups(35204)).toEqual(['3', '5204']);
});

test('each difficulty has its own kinds of problems, none of them too often', () => {
  for (const difficulty of DIFFICULTIES) {
    const counts: Record<string, number> = {};
    for (const p of problems) {
      if (p.difficulty === difficulty) counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
    expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.25);
  }
});

test('answers follow from the question and the table', () => {
  for (const p of problems) {
    const answer = solve(p);
    if (answer !== p.correctAnswer) {
      throw new Error(`${p.subtopic}: ${answer}, not ${p.correctAnswer}, in "${p.question}"`);
    }
    expect(answer).toBeGreaterThan(0);
    // Short enough to type
    expect(answer).toBeLessThan(100000);
    expect(p.visual !== undefined).toBe(p.question.includes('표에 썼습니다'));
  }
});

test('an answer counted in 만, 억 or 조 has that unit printed after □', () => {
  for (const p of problems) {
    const [ask] = p.question.split('\n');
    // "몇만 원인가요?" could be answered with 149 or with 1490000
    expect(ask).not.toMatch(/몇\s?(십|백|천)?[만억조]/);
  }
});

test('choices are three different numbers and the answer moves around', () => {
  const places: Record<string, Set<number>> = {};
  for (const p of problems) {
    if (!p.question.includes('\n')) continue;
    expect(p.question.split('\n').map((line) => line[0])).toEqual([p.question[0], '①', '②', '③']);
    expect(new Set(optionsOf(p.question)).size).toBe(3);
    places[p.subtopic] ??= new Set();
    places[p.subtopic].add(Number(p.correctAnswer));
  }
  expect(Object.keys(places).length).toBe(7);
  for (const seen of Object.values(places)) expect([...seen].sort()).toEqual([1, 2, 3]);
});

test('numbers stay in the range of the difficulty', () => {
  const limits: Record<Difficulty, number> = { easy: 1e5, medium: 1e8, hard: 1e14 };
  for (const p of problems) {
    for (const n of numbers(p.question)) expect(n).toBeLessThan(limits[p.difficulty]);
    const text = [p.question, ...p.explanations.map((e) => e.content)].join(' ');
    if (p.difficulty === 'easy') expect(p.question).not.toMatch(/십만|\d만|억|조/);
    if (p.difficulty === 'medium') expect(text).not.toMatch(/억|조/);
    // 10000만 and 10000억 are only used to reach 1억 and 1조
    if (!/몇 번 만에/.test(p.question)) expect(text).not.toMatch(/\d{5,}[만억조]/);
  }
});

test('particles fit 만, 억, 조 and numbers in words', () => {
  const vowel = ['는', '가', '를', '와', '로'];
  // 천, 만, 억 end in a consonant and 조 does not; a number in words can end in any digit
  const pattern = /([일이삼사오육칠팔구십백천만억조])(은|는|이|가|을|를|과|와|으로|로)(?=[ ,.])/g;
  let checked = 0;
  for (const p of problems) {
    const texts = [p.question.split('\n')[0], p.hint, ...p.explanations.map((e) => e.content)];
    for (const text of texts) {
      for (const [said, last, particle] of text.matchAll(pattern)) {
        const final = (last.charCodeAt(0) - 0xac00) % 28;
        const open = final === 0 || (final === 8 && particle.endsWith('로'));
        if (vowel.includes(particle) !== open) throw new Error(`"${said}" in "${text}"`);
        checked++;
      }
      // 1000000000000 is read 일조, so a particle chosen by its last digit would be wrong
      expect(text).not.toMatch(/\d0{12}(은|이|을|과|으로|이에요|이라고)/);
    }
  }
  expect(checked).toBeGreaterThan(RUNS);
});

test('hints do not give the answer away', () => {
  for (const p of problems) {
    const given = numbers(p.question);
    for (const n of numbers(p.hint)) {
      if (!given.includes(n))
        expect(`${p.subtopic}: ${n}`).not.toBe(`${p.subtopic}: ${p.correctAnswer}`);
    }
  }
});

test('hints keep to the units of the difficulty and to the step counted by', () => {
  let counted = 0;
  for (const p of problems) {
    if (p.difficulty === 'medium') expect(p.hint).not.toMatch(/억|조/);
    if (!p.question.includes('몇 번 만에')) continue;
    // "1000만이 열 개 모이면" said nothing to a child counting by 100만
    for (const amount of p.hint.match(/\d+[만억조]/g) ?? []) {
      if (!amount.startsWith('10000')) expect(p.question).toContain(amount);
    }
    counted++;
  }
  expect(counted).toBeGreaterThan(50);
});

test('explanations are short everyday sentences', () => {
  for (const p of problems) {
    for (const line of p.explanations.flatMap((e) => e.content.split('\n'))) {
      // "~이므로 ~이고 ~이므로" in one breath was hard to follow
      expect(line).not.toMatch(/므로|입니다|습니다/);
      if (line.length > 50) throw new Error(`${p.subtopic}: ${line.length} letters in "${line}"`);
    }
  }
});

test('comparing three numbers names the place that decides it', () => {
  let byPlace = 0;
  let byLength = 0;
  for (const p of problems) {
    if (!p.subtopic.endsWith('크기 비교')) continue;
    const values = optionsOf(p.question);
    const [listed, why, last] = p.explanations.map((e) => e.content.split('\n'));
    // Every choice again in one form, with its number of digits
    expect(listed.map((line) => toValue(line.slice(2, line.indexOf(' ('))))).toEqual(values);
    for (const line of listed) expect(line).toMatch(/\(\S+ 자리 수\)$/);
    for (const [i, line] of why.entries()) {
      if (line.includes('자리 수가')) byLength++;
      const said = line.match(/^(.+?)[과와] (.+?)[은는] (\S+)의 자리에서 처음 달라요\.$/);
      if (!said) continue;
      const [a, b] = [toValue(said[1]), toValue(said[2])];
      const above = 10 ** (PLACES.indexOf(said[3]) + 1);
      expect(Math.floor(a / above)).toBe(Math.floor(b / above));
      const [mine, other] = [digitOf(a, said[3]), digitOf(b, said[3])];
      expect(mine).not.toBe(other);
      expect(why[i + 1]).toStartWith(`${mine} ${a > b ? '>' : '<'} ${other}`);
      expect(a).toBe(values[Number(p.correctAnswer) - 1]);
      byPlace++;
    }
    expect(last[0].split(' > ').map(toValue)).toEqual([...values].sort((a, b) => b - a));
  }
  expect(byPlace).toBeGreaterThan(RUNS / 10);
  expect(byLength).toBeGreaterThan(RUNS / 10);
});

test('what is added to reach 10000 is counted out, not read off the finished sum', () => {
  const gaps = new Set<number>();
  for (const p of problems) {
    const near = Number(p.question.match(/^(\d+)에 얼마를 더하면 10000이 되나요\?$/)?.[1]);
    if (!near) continue;
    const gap = 10000 - near;
    const text = p.explanations.map((e) => e.content).join('\n');
    // "9990 + 10 = 10000이므로 10을 더해야 해요" only repeated the answer
    if (gap > 1) expect(text).not.toContain(`${near} + ${gap} = 10000`);
    if (gap >= 1000) expect(text).toContain(`1000이 ${near / 1000}개인 수`);
    else if (gap > 1) expect(text).toContain(`${gap - 1} + 1 = ${gap}`);
    // "9999 바로 다음 수" would be the answer itself
    else expect(p.hint).not.toContain('다음');
    gaps.add(gap);
  }
  expect([...gaps].sort((a, b) => a - b)).toEqual([1, 10, 100, 1000, 2000, 3000, 4000, 5000]);
});

test('a number written from words is shown cut into fours with its zeros filled in', () => {
  const cut = (n: number) => String(n).replace(/\B(?=(\d{4})+$)/g, '\u00a0');
  let seen = 0;
  for (const p of problems) {
    const text = p.explanations.map((e) => e.content).join('\n');
    if (p.question.includes('수로 바르게 쓴 것')) {
      expect(text).toContain(cut(optionsOf(p.question)[Number(p.correctAnswer) - 1]));
    } else if (p.subtopic === '수로 썼을 때 0의 개수') {
      const groups = cut(toValue(p.question.split(/[을를] 수로 쓰면/)[0]));
      expect(text).toContain(groups);
      expect(groups.split('0').length - 1).toBe(Number(p.correctAnswer));
      // The zeros of each group add up to the answer
      const sum = text.match(/^([\d +]+) = (\d+)/m);
      if (sum) {
        expect(numbers(sum[1]).reduce((a, b) => a + b, 0)).toBe(Number(p.correctAnswer));
        expect(Number(sum[2])).toBe(Number(p.correctAnswer));
      }
    } else continue;
    seen++;
  }
  expect(seen).toBeGreaterThan(RUNS / 5);
});

test('covering the zeros of 만, 십만 or 백만 leaves how many of them there are', () => {
  let seen = 0;
  for (const p of problems) {
    if (p.subtopic !== '만, 십만, 백만이 몇 개인 수') continue;
    const [, zeros, left] =
      p.explanations
        .map((e) => e.content)
        .join('\n')
        .match(/뒤의 0 (\d)개를 가리면 (\d+)[이가] 남아요/) ?? [];
    expect(Number(left) * 10 ** Number(zeros)).toBe(numbers(p.question)[0]);
    expect(Number(left)).toBe(Number(p.correctAnswer));
    seen++;
  }
  expect(seen).toBeGreaterThan(100);
});

test('the table shows every digit under its place and hides the asked one', () => {
  const draw = (digits: string) =>
    renderToStaticMarkup(createElement(PlaceValueDiagram, { kind: 'place-value', digits }));
  const cells = (html: string) =>
    [...html.matchAll(/<span[^>]*>([^<]+)<\/span><span[^>]*>([^<]+)<\/span>/g)].map(
      (m) => m[1] + m[2],
    );
  expect(cells(draw('3?204'))).toEqual(['만3', '천?', '백2', '십0', '일4']);
  expect(cells(draw('4105608227435204')).map((c) => c.slice(0, -1))).toEqual([...PLACES].reverse());
  expect(draw('3?204')).toContain('만의 자리 3, 천의 자리 구할 숫자, 백의 자리 2');
  for (const p of problems) {
    if (p.visual?.kind !== 'place-value') continue;
    expect(p.visual.digits).toMatch(/^\d*\?\d*$/);
    expect(p.visual.digits).not.toMatch(/^0/);
  }
});

test('the lab shows one number as digits, words and a sum, and counts on by 십만', async () => {
  const { BigNumbersLab } = await importLabs(() => import('../../components/Lab/BigNumbersLab'));
  const html = renderToStaticMarkup(createElement(BigNumbersLab));
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0|\s+/g, ' ');
  expect(text).toContain('3만 5204');
  expect(text).toContain('삼만 오천이백사');
  expect(text.replace(/ +/g, ' ')).toContain('30000 + 5000 + 200 + 4');
  expect(text).toContain('천의 자리 숫자 5는 5000을 나타내요.');
  expect(text).toContain('23억 1482만 3000');
  expect(text).toContain('십만의 자리 숫자만 5에서 8로 바뀌고');
  // The ideas of the unit come before the steps of the experiment, about the number first shown
  expect(html.indexOf('핵심 개념')).toBeGreaterThan(0);
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('실험 순서'));
  expect(text).toContain('같은 숫자라도 어느 자리에 있는지에 따라 나타내는 값이 달라요.');
  expect(text).toContain('35204에서 5는 천의 자리 숫자라서 5000을 나타내요.');
});

test('the lab says what a carry does when counting on passes 9', async () => {
  const { CountOnNote } = await importLabs(() => import('../../components/Lab/BigNumbersLab'));
  const note = (stepPlace: number, times: number) =>
    renderToStaticMarkup(createElement(CountOnNote, { stepPlace, times })).replace(/<[^>]+>/g, '');
  // 23억 1452만 3000: the 십만 digit is 5 and the 십억 digit, the highest, is 2
  expect(note(5, 4)).toBe('십만의 자리 숫자만 5에서 9로 바뀌고, 나머지 숫자는 그대로예요.');
  // After six steps the digit is 1, not 0, so the note speaks of the moment it passed 9
  expect(note(5, 5)).toBe(
    '십만의 자리 숫자가 9에서 0으로 넘어갈 때 백만의 자리 숫자가 1 커졌어요.',
  );
  expect(note(5, 6)).toBe(note(5, 5));
  expect(note(9, 7)).toBe('십억의 자리 숫자만 2에서 9로 바뀌고, 나머지 숫자는 그대로예요.');
  // There was no 백억 digit to grow by 1
  expect(note(9, 8)).toBe('십억의 자리 숫자가 9에서 0으로 넘어갈 때 백억의 자리가 새로 생겼어요.');
});
