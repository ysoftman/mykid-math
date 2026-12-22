import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NumberLineDiagram } from '../../components/Quiz/NumberLineDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { josa } from '../mathHelpers';
import { KID_CALL } from '../profile';
import { importLabs } from '../testHelpers';
import { approximate, generateRoundingProblem } from './rounding';

type Visual = Extract<ProblemVisual, { kind: 'number-line' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const CHOICES = ['수직선을 보고 범위 말하기', '알맞은 어림 방법 고르기'];
const LINES = ['수직선을 보고 범위 말하기', '수직선에 나타낸 수의 범위'];
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '범위에 드는 수 찾기',
    '수의 범위',
    '범위에 드는 가장 큰 수와 작은 수',
    ...LINES,
    '생활 속 수의 범위',
    '자연수 어림하기',
    '소수 어림하기',
    '어림의 활용',
    '알맞은 어림 방법 고르기',
  ],
  medium: [
    '범위에 드는 수 찾기',
    '수의 범위',
    '범위에 드는 가장 큰 수와 작은 수',
    ...LINES,
    '생활 속 수의 범위',
    '범위에 따른 요금',
    '자연수 어림하기',
    '소수 어림하기',
    '어림의 활용',
    '알맞은 어림 방법 고르기',
    '어림의 활용 (돈)',
    '어림하기 전의 수',
  ],
  hard: [
    '범위에 드는 수 찾기',
    '수의 범위',
    '수직선에 나타낸 수의 범위',
    '두 범위에 모두 드는 수',
    '생활 속 수의 범위',
    '범위에 따른 요금',
    '자연수 어림하기',
    '소수 어림하기',
    '어림한 값의 차',
    '어림하기 전의 수',
    '어림의 활용 (돈)',
  ],
};
// Everything else stays within 200
const LIMITS: Record<string, number> = {
  '자연수 어림하기': 900,
  '어림한 값의 차': 500,
  '어림하기 전의 수': 399,
  '범위에 따른 요금': 10000,
  '어림의 활용 (돈)': 10000,
};

const numbers = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

// Every "N 이상", "N 미만", ... in a text, with or without a unit, as one test
function rule(text: string): (n: number) => boolean {
  const parts = [...text.matchAll(/(\d+(?:\.\d+)?)(?:cm|kg|세|번|℃|분)? (이상|이하|초과|미만)/g)];
  expect(parts.length).toBeGreaterThan(0);
  return (n) =>
    parts.every(([, end, word]) => {
      if (n === Number(end)) return word === '이상' || word === '이하';
      return word === '이상' || word === '초과' ? n > Number(end) : n < Number(end);
    });
}
const naturals = (inside: (n: number) => boolean) =>
  Array.from({ length: 500 }, (_, i) => i + 1).filter(inside);

const PLACES = ['백의 자리', '십의 자리', '일의 자리', '소수 첫째 자리', '소수 둘째 자리'];

// Rounds the written digits by hand: cut the text after the place, then add one there if it goes up
function byDigits(written: string, method: string, place: string): number {
  const [whole, decimals = ''] = written.split('.');
  // Digits after the place that is kept; negative places are left of the ones
  const keep = PLACES.indexOf(place) - 2;
  expect(keep).toBeGreaterThanOrEqual(-2);
  const digits = whole + decimals;
  const cut = whole.length + keep;
  const kept = Number(digits.slice(0, cut) || '0');
  const rest = digits.slice(cut);
  const up =
    method === '올림'
      ? /[1-9]/.test(rest)
      : method === '반올림'
        ? '56789'.includes(rest[0])
        : false;
  return Number(`${kept + (up ? 1 : 0)}e${-keep}`);
}

function visualRule({ range = {} }: Visual): (n: number) => boolean {
  const { from, to } = range;
  return (n) =>
    (!from || n > from.value || (from.closed && n === from.value)) &&
    (!to || n < to.value || (to.closed && n === to.value));
}

// Which method each situation calls for, decided here from its wording
function methodFor(question: string): string {
  if (question.includes('가장 가까운')) return '반올림';
  if (/모두 담으려고|모두 타려고|필요한데|지폐로만/.test(question)) return '올림';
  expect(question).toMatch(/팔려고|잘라서|묶어서|지폐로 바꾸려고/);
  return '버림';
}

// The answer worked out again from the question and the picture only
function solve(p: Problem): number {
  const q = p.question;
  const n = numbers(q);
  switch (p.subtopic) {
    case '범위에 드는 수 찾기': {
      const [list, asked] = q.split(' 중에서 ');
      return numbers(list).filter(rule(asked)).length;
    }
    case '수의 범위':
    case '두 범위에 모두 드는 수':
      return naturals(rule(q)).length;
    case '범위에 드는 가장 큰 수와 작은 수': {
      const inside = naturals(rule(q));
      const [least, most] = [inside[0], inside[inside.length - 1]];
      if (q.includes('합은')) return most + least;
      if (q.includes('차는')) return most - least;
      return q.includes('가장 큰') ? most : least;
    }
    case '수직선을 보고 범위 말하기': {
      const { min, max, step = 1 } = p.visual as Visual;
      const drawn = visualRule(p.visual as Visual);
      // Compare at every tick and halfway between, inside the line and at its ends
      const points = Array.from(
        { length: ((max - min) / step) * 2 + 1 },
        (_, i) => min + (i * step) / 2,
      );
      const right = q
        .split('\n')
        .slice(1)
        .map((line) => points.every((x) => rule(line.slice(2))(x) === drawn(x)));
      expect(right.filter(Boolean)).toHaveLength(1);
      return right.indexOf(true) + 1;
    }
    case '수직선에 나타낸 수의 범위': {
      const visual = p.visual as Visual;
      const inside = naturals(visualRule(visual)).filter((x) => x >= visual.min && x <= visual.max);
      if (q.includes('몇 개')) return inside.length;
      if (q.includes('합은')) return inside[0] + inside[inside.length - 1];
      return q.includes('가장 큰') ? inside[inside.length - 1] : inside[0];
    }
    case '생활 속 수의 범위': {
      if (q.includes('적어도')) {
        // Every total from 1 up, kept when it needs exactly that many
        const [cap, count] = n;
        const fits = naturals((x) => Math.ceil(x / cap) === count);
        return q.includes('많을') ? fits[fits.length - 1] : fits[0];
      }
      const [condition, values] = q.split(/(?<=[요]\.) /);
      const list = numbers(values);
      // The first number is how many there are
      expect(list).toHaveLength(list[0] + 1);
      return list.slice(1).filter(rule(condition)).length;
    }
    case '범위에 따른 요금': {
      const [table, asked] = q.split('이에요. ');
      const rows = table.split('원, ').map((row) => {
        const [when, fee] = row.split('이면 ');
        return { inside: rule(when), fee: Number(fee.replace('원', '')) };
      });
      expect(rows).toHaveLength(3);
      return numbers(asked).reduce((sum, amount) => {
        const matching = rows.filter((row) => row.inside(amount));
        expect(matching).toHaveLength(1);
        return sum + matching[0].fee;
      }, 0);
    }
    case '자연수 어림하기':
    case '소수 어림하기': {
      const written = q.match(/^[\d.]+(?=[을를] )/)?.[0] ?? '';
      const below = q.match(/ ((?:소수 )?\S+ 자리)에서 반올림/)?.[1];
      if (below) {
        const names = [...PLACES, '소수 셋째 자리'];
        return byDigits(written, '반올림', names[names.indexOf(below) - 1]);
      }
      const [, method, place] = q.match(/ (올림|버림|반올림)하여 (.+ 자리)까지/) ?? [];
      return byDigits(written, method, place);
    }
    case '어림의 활용': {
      const length = q.includes('색연필');
      const value = byDigits(String(n[0]), methodFor(q), length ? '일의 자리' : '십의 자리');
      return /몇 (봉지|번)|상자는|고리는/.test(q) ? value / 10 : value;
    }
    case '알맞은 어림 방법 고르기': {
      const options = q
        .split('\n')
        .slice(1)
        .map((line) => line.slice(2));
      expect([...options].sort()).toEqual(['반올림', '버림', '올림']);
      return options.indexOf(methodFor(q)) + 1;
    }
    case '어림의 활용 (돈)': {
      if (q.includes('지폐')) {
        const thousands = Math.floor(n[0] / 1000);
        return (methodFor(q) === '올림' ? thousands + 1 : thousands) * 1000;
      }
      const [count, each, price] = n;
      const packs = Math.floor(count / each);
      return (methodFor(q) === '올림' ? packs + 1 : packs) * price;
    }
    case '어림한 값의 차': {
      const found = [...q.matchAll(/(반올림|올림|버림)하여 (\S+ 자리)까지/g)];
      expect(found).toHaveLength(2);
      const [a, b] = found.map(([, method, place]) => byDigits(String(n[0]), method, place));
      return Math.abs(a - b);
    }
    case '어림하기 전의 수': {
      const method = q.match(/반올림|올림|버림/)?.[0] ?? '';
      const at = q.match(/(\S의 자리)에서 반올림/)?.[1];
      const place = at ? PLACES[PLACES.indexOf(at) - 1] : (q.match(/(\S의 자리)까지/)?.[1] ?? '');
      const target = Number(q.match(/(\d+)이 되는/)?.[1]);
      const before = naturals(
        (x) => byDigits(String(x).padStart(3, '0'), method, place) === target,
      );
      if (q.includes('몇 개')) return before.filter(rule(q)).length;
      return q.includes('가장 큰') ? before[before.length - 1] : before[0];
    }
  }
  throw new Error(`unknown subtopic: ${p.subtopic}`);
}

test('approximate follows the textbook rules at and around the halfway digit', () => {
  for (const [n, unit, up, down, half] of [
    [340, 10, 340, 340, 340],
    [341, 10, 350, 340, 340],
    [344, 10, 350, 340, 340],
    [345, 10, 350, 340, 350],
    [302, 100, 400, 300, 300],
    [349, 100, 400, 300, 300],
    [350, 100, 400, 300, 400],
    [997, 10, 1000, 990, 1000],
  ]) {
    expect(approximate(n, unit, '올림')).toBe(up);
    expect(approximate(n, unit, '버림')).toBe(down);
    expect(approximate(n, unit, '반올림')).toBe(half);
  }
});

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const counts: Record<string, number> = {};
  const questions: Record<string, Set<string>> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateRoundingProblem(difficulty);
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    questions[p.subtopic] ??= new Set();
    questions[p.subtopic].add(p.question + JSON.stringify(p.visual ?? ''));
    const answer = p.correctAnswer as number;
    expect(p.topicId).toBe('rounding');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity|\$/);
    if (Math.abs(solve(p) - answer) > 1e-9) {
      throw new Error(`${p.subtopic}: ${answer}, not ${solve(p)} in "${p.question}"`);
    }
    expect(answer).toBeGreaterThan(0);
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
    const largest = Math.max(answer, ...numbers(p.question));
    expect(largest).toBeLessThanOrEqual(LIMITS[p.subtopic] ?? 200);

    // Numbered steps that end with the answer as it is displayed
    expect(p.explanations.length).toBeGreaterThanOrEqual(2);
    p.explanations.forEach((e, k) => {
      expect(e.title.startsWith(`${k + 1}단계: `)).toBe(true);
    });
    expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(answer);

    // Only numbered choices take more than one line
    const lines = p.question.split('\n');
    expect(lines.slice(1).map((line) => line[0])).toEqual(
      CHOICES.includes(p.subtopic) ? ['①', '②', '③'] : [],
    );
    expect(new Set(lines).size).toBe(lines.length);
    // A drawing exactly where the question speaks of one
    expect(p.visual?.kind).toBe(LINES.includes(p.subtopic) ? 'number-line' : undefined);
    expect(p.question.includes('수직선')).toBe(LINES.includes(p.subtopic));
  }
  expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.3);
  for (const [subtopic, seen] of Object.entries(questions)) {
    if (seen.size < 30) throw new Error(`${subtopic} has only ${seen.size} questions`);
  }
});

test('the ends of a range are among the numbers to pick from', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateRoundingProblem(difficulty);
      const [list, asked] =
        p.subtopic === '범위에 드는 수 찾기'
          ? p.question.split(' 중에서 ')
          : p.subtopic === '생활 속 수의 범위' && !p.question.includes('적어도')
            ? p.question.split(/(?<=요\.) /).reverse()
            : [];
      if (!list) continue;
      const ends = [...asked.matchAll(/([\d.]+)[^\d\s]* (?:이상|이하|초과|미만)/g)].map((m) =>
        Number(m[1]),
      );
      expect(ends.length).toBe(difficulty === 'easy' ? 1 : 2);
      const values = numbers(list);
      for (const end of ends) expect(values).toContain(end);
      // Something falls inside and something outside
      expect(p.correctAnswer as number).toBeGreaterThan(1);
      expect(p.correctAnswer as number).toBeLessThan(values.length);
    }
  }
});

test('life and fee problems name what they count and do not stack particles', () => {
  const checked = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateRoundingProblem(difficulty);
      if (p.subtopic === '범위에 따른 요금') {
        // "준영이가 무게가 3kg인 상자를" has two subjects in a row
        expect(p.question).not.toMatch(new RegExp(`${KID_CALL}가 \\S+가 `));
        checked.add(p.question.includes('짜리 상자') ? 'box' : 'bike');
      }
      if (p.subtopic !== '생활 속 수의 범위' || p.question.includes('적어도')) continue;
      const last = p.explanations.at(-1)?.content ?? '';
      const [, condition, noun, values, count] =
        last.match(
          /^(.+(?:이상|이하|초과|미만))(?:인| 한) (\S+)[은는] (.+)(?:인|을 한) (\d+)\S+[.]$/,
        ) ?? [];
      // "키가 130cm 이상인 학생은 135cm, 130cm인 2명이에요": the same condition and noun as the question
      expect(p.question).toContain(condition);
      expect(p.question).toContain(noun);
      const inside = numbers(values).filter(rule(condition));
      expect(inside).toHaveLength(Number(count));
      expect(numbers(values)).toEqual(inside);
      expect(Number(count)).toBe(p.correctAnswer as number);
      // "71번을 넘은" would read as more than 71
      expect(p.question + last).not.toContain('넘은');
      checked.add(condition.replace(/[\d.]+/g, 'N'));
    }
  }
  // box and bike fees, 5 one-ended and 4 two-ended situations
  expect(checked.size).toBe(11);
});

test('approximation problems really change the number, and ties have one answer', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateRoundingProblem(difficulty);
      const [n] = numbers(p.question);
      if (/^(자연수|소수) 어림하기$/.test(p.subtopic)) {
        expect(p.correctAnswer).not.toBe(n);
        // Textbooks write 0.5, not 0.50
        expect(p.question).not.toMatch(/\d\.\d*0(?!\d)/);
      }
      // Halfway numbers have no nearest one
      if (p.question.includes('가장 가까운')) expect(String(n)).not.toMatch(/5$/);
      // 40 itself is the least number cut down to 40, so that is not worth asking
      if (p.subtopic === '어림하기 전의 수' && !p.question.includes('몇 개')) {
        expect(p.correctAnswer).not.toBe(numbers(p.question)[0]);
      }
    }
  }
});

test('particles and copulas follow the number or word before them', () => {
  const pairs = { 과: '와', 을: '를', 이: '가', 은: '는', 으로: '로' } as const;
  const base = Object.fromEntries(Object.entries(pairs).map(([a, b]) => [b, a]));
  const particle = /(\d+(?:\.\d+)?)(과|와|을|를|이|가|은|는|으로|로)(?=[\s,.!?:)]|$)/g;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateRoundingProblem(difficulty);
      for (const text of [p.question, p.hint, ...p.explanations.map((e) => e.content)]) {
        for (const [, n, word] of text.matchAll(particle)) {
          expect(`${n}${word}`).toBe(josa(n, (base[word] ?? word) as keyof typeof pairs));
        }
        for (const [, last, copula] of text.matchAll(/([\d가-힣])(이에요|예요)/g)) {
          const consonant = /\d/.test(last)
            ? '013678'.includes(last)
            : (last.charCodeAt(0) - 0xac00) % 28 > 0;
          // "사람이에요", but "거예요" and "m예요"
          expect(`${last}${copula}`).toBe(`${last}${consonant ? '이에요' : '예요'}`);
        }
        expect(text).not.toMatch(/역수|\[/);
      }
    }
  }
});

const attributes = (html: string, tag: string) =>
  [...html.matchAll(new RegExp(`<${tag} ([^>]*)>([^<]*)`, 'g'))].map(([, attrs, content]) => ({
    ...Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])),
    content,
  })) as Record<string, string>[];

function checkLine(visual: Visual) {
  const html = renderToStaticMarkup(createElement(NumberLineDiagram, visual));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  expect(html).toContain('role="img"');
  // Written numbers never touch: 9 units is a wide estimate of one 14px digit
  const labels = attributes(html, 'text')
    .map((t) => ({ at: Number(t.x), half: (t.content.length * 9) / 2, text: t.content }))
    .sort((a, b) => a.at - b.at);
  labels.forEach((label, i) => {
    expect(label.at - label.half).toBeGreaterThanOrEqual(0);
    expect(label.at + label.half).toBeLessThanOrEqual(320);
    if (i > 0) {
      expect(label.at - label.half).toBeGreaterThan(labels[i - 1].at + labels[i - 1].half);
      expect(Number(label.text)).toBeGreaterThan(Number(labels[i - 1].text));
    }
  });
  expect(labels.length).toBeGreaterThanOrEqual(2);
  const ends = [visual.range?.from, visual.range?.to].filter((end) => end !== undefined);
  // Closed dots are filled, open dots are white, in the order they stand on the line
  expect(attributes(html, 'circle').map((c) => c.fill !== 'white')).toEqual(
    ends.map((end) => end.closed),
  );
  for (const end of ends) expect(labels.map((l) => l.text)).toContain(String(end.value));
  // One arrowhead for each side that runs off the line
  expect(attributes(html, 'polygon')).toHaveLength(ends.length ? 2 - ends.length : 0);
  return labels.map((l) => l.text);
}

test('number lines in problems write their ends and never overlap numbers', () => {
  let lines = 0;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const { visual, question } = generateRoundingProblem(difficulty);
      if (visual?.kind !== 'number-line') continue;
      lines++;
      checkLine(visual);
      // Room on both sides of every end
      for (const end of [visual.range?.from, visual.range?.to]) {
        if (!end) continue;
        expect(end.value).toBeGreaterThan(visual.min);
        expect(end.value).toBeLessThan(visual.max);
        if (question.includes('①')) expect(question).toContain(`${end.value} `);
      }
    }
  }
  expect(lines).toBeGreaterThan(300);
});

test('crowded number lines thin their numbers out', () => {
  const line = (min: number, max: number, step?: number, range?: Visual['range']) =>
    checkLine({ kind: 'number-line', min, max, step, range });
  expect(line(0, 12)).toHaveLength(13);
  expect(line(10, 40)).toEqual(['10', '15', '20', '25', '30', '35', '40']);
  expect(line(300, 400, 10)).toEqual(['300', '350', '400']);
  expect(line(3.4, 3.5, 0.01)).toEqual(['3.4', '3.45', '3.5']);
  expect(line(3, 4, 0.1)).toEqual(['3', '3.5', '4']);
  // Ends next to each other are both written, pushed apart
  const near = { from: { value: 110, closed: true }, to: { value: 120, closed: false } };
  expect(line(0, 200, 10, near)).toEqual(expect.arrayContaining(['110', '120']));
});

test('the lab shows the range and all three approximations', async () => {
  const { RoundingLab } = await importLabs(() => import('../../components/Lab/RoundingLab'));
  const lab = renderToStaticMarkup(createElement(RoundingLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  expect(lab).toContain('3 이상 8 미만인 수');
  expect(lab).toContain('범위에 드는 자연수: 3, 4, 5, 6, 7 → 모두 5개');
  expect(lab).toContain('347에서 올림하면 350, 버림하면 340, 반올림하면 350');
});
