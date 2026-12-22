import { expect, spyOn, test } from 'bun:test';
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
    ...(await import('../audio')),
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
  const { DecimalDivLab, DecimalsLab, DecimalMulLab, sound } = await loadLabs();
  const pop = spyOn(sound, 'playPop').mockImplementation(() => {});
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
  pop.mockRestore();
});
