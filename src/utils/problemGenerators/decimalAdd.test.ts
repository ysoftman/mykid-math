import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DecimalGridDiagram } from '../../components/Quiz/DecimalGridDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { importLabs } from '../testHelpers';
import { generateDecimalAddProblem } from './decimalAdd';

type Visual = Extract<ProblemVisual, { kind: 'decimal-grid' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '모눈에 나타낸 소수',
    '소수 쓰기',
    '소수 읽기',
    '자릿값을 모아 소수 만들기',
    '소수의 자릿값',
    '소수 사이의 관계',
    '소수로 나타낸 양 비교하기',
    '소수 한 자리 수의 덧셈',
    '소수 한 자리 수의 뺄셈',
    '생활 속 소수의 덧셈과 뺄셈',
  ],
  medium: [
    '모눈에 나타낸 소수',
    '소수 쓰기',
    '소수 읽기',
    '자릿값을 모아 소수 만들기',
    '소수의 자릿값',
    '소수 사이의 관계',
    '소수로 나타낸 양 비교하기',
    '□에 들어갈 수 있는 숫자',
    '소수의 오른쪽 끝자리 0',
    '소수 두 자리 수의 덧셈',
    '소수 두 자리 수의 뺄셈',
    '자리 수가 다른 소수의 계산',
    '잘못된 계산 바르게 고치기',
    '생활 속 소수의 덧셈과 뺄셈',
  ],
  hard: [
    '자릿값을 모아 소수 만들기',
    '같은 숫자가 나타내는 수 비교하기',
    '소수 사이의 관계',
    '□에 들어갈 수 있는 숫자',
    '숫자 카드로 소수 만들기',
    '소수 두 자리 수의 덧셈',
    '소수 두 자리 수의 뺄셈',
    '자리 수가 다른 소수의 계산',
    '잘못된 계산 바르게 고치기',
    '어떤 소수 구하기',
    '두 번 계산하는 소수 문제',
  ],
};
const CHOICES = ['소수 읽기', '소수의 오른쪽 끝자리 0'];

// Whole counts of 0.001 taken from the written digits, so the check itself has no float error
const count = (text: string) => {
  const [whole, part = ''] = text.split('.');
  return Number(whole + part.padEnd(3, '0'));
};
const counts = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(count);
const PLACE = ['일의', '소수 첫째', '소수 둘째', '소수 셋째'];
const READ: Record<string, string> = {
  영: '0',
  일: '1',
  이: '2',
  삼: '3',
  사: '4',
  오: '5',
  육: '6',
  칠: '7',
  팔: '8',
  구: '9',
};
const readBack = (said: string) => {
  const [whole, part] = said.split(' 점 ');
  const [tens, ones] = whole.includes('십') ? whole.split('십') : ['영', whole];
  const digit = (s: string, none: string) => READ[s] ?? none;
  const n = Number(digit(tens, '1')) * 10 + Number(digit(ones, '0'));
  return `${n}.${[...part].map((c) => READ[c] ?? '(a word such as 십)').join('')}`;
};

// The answer in 0.001s, worked out again from the question and the picture
function solve(p: Problem): number {
  const q = p.question;
  const n = counts(q);
  const options = q
    .split('\n')
    .slice(1)
    .map((line) => line.slice(2));
  const only = (fits: boolean[]) => {
    expect(fits.filter(Boolean)).toHaveLength(1);
    return (fits.indexOf(true) + 1) * 1000;
  };

  switch (p.subtopic) {
    case '모눈에 나타낸 소수': {
      const { grids } = p.visual as Visual;
      const colored = grids.reduce((sum, g) => sum + g.filled, 0);
      return (q.includes('색칠하지 않은') ? grids.length * 100 - colored : colored) * 10;
    }
    case '소수 쓰기':
      return count(readBack(q.match(/‘(.+)’/)?.[1] ?? ''));
    case '소수 읽기': {
      const asked = q.match(/^\d+\.\d+/)?.[0];
      return only(options.map((o) => readBack(o) === asked));
    }
    case '소수의 오른쪽 끝자리 0': {
      if (q.startsWith('나머지')) {
        const values = options.map(count);
        return only(values.map((v) => values.filter((w) => w === v).length === 1));
      }
      // Leaving out any one 0 keeps the size
      return only(
        options.map((o) =>
          [...o].some((c, i) => c === '0' && count(o.slice(0, i) + o.slice(i + 1)) === count(o)),
        ),
      );
    }
    case '자릿값을 모아 소수 만들기':
      return [...q.matchAll(/([\d.]+)이 (\d+)개/g)].reduce(
        (sum, [, unit, many]) => sum + count(unit) * Number(many),
        0,
      );
    case '소수의 자릿값': {
      const digits = (q.match(/^\S+?(?=에서)/)?.[0] ?? '').replace('.', '');
      expect(new Set(digits).size).toBe(digits.length);
      const place = PLACE.findIndex((name) => q.includes(`${name} 자리 숫자는`));
      if (place >= 0) return Number(digits[place]) * 1000;
      const digit = q.match(/숫자 (\d)/)?.[1] ?? '';
      // In the ones place the answer would already be in the question
      expect(digits.indexOf(digit)).toBeGreaterThan(0);
      return (Number(digit) * 1000) / 10 ** digits.indexOf(digit);
    }
    case '같은 숫자가 나타내는 수 비교하기': {
      const digits = (q.match(/^\S+?(?=에서)/)?.[0] ?? '').replace('.', '');
      const [high, low] = [...q.matchAll(/(일의|소수 ..) 자리 숫자 (\d)/g)].map(([, name, d]) => {
        expect(digits[PLACE.indexOf(name)]).toBe(d);
        return PLACE.indexOf(name);
      });
      return 1000 * 10 ** (low - high);
    }
    case '소수 사이의 관계': {
      const part = q.match(/1\/(10+)/)?.[1];
      const times = q.match(/(10+)배/)?.[1];
      if (q.includes('몇 배')) return (n[0] / n[1]) * 1000;
      const factor = Number(part ?? times ?? 0);
      if (q.startsWith('어떤 수')) {
        const given = n.at(-1) ?? 0;
        return part ? given * factor : given / factor;
      }
      const many = q.match(/ (10+)개/)?.[1];
      return part ? n[0] / factor : n[0] * Number(many ?? factor);
    }
    case '소수로 나타낸 양 비교하기':
      expect(n).toHaveLength(2);
      expect(n[0]).not.toBe(n[1]);
      return /더 (멀리|무거운)/.test(q) ? Math.max(...n) : Math.min(...n);
    case '□에 들어갈 수 있는 숫자': {
      const [, left, sign, right] = q.match(/ {2}(\S+) ([<>]) (\S+)$/) ?? [];
      return (
        1000 *
        [...'0123456789'].filter((d) => {
          const gap = count(left.replace('□', d)) - count(right);
          return sign === '>' ? gap > 0 : gap < 0;
        }).length
      );
    }
    case '숫자 카드로 소수 만들기': {
      const [x, y, z] = n.map((v) => v / 1000);
      const made = [
        [x, y, z],
        [x, z, y],
        [y, x, z],
        [y, z, x],
        [z, x, y],
        [z, y, x],
      ].map(([a, b, c]) => count(`${a}.${b}${c}`));
      return q.includes('가장 큰') ? Math.max(...made) : Math.min(...made);
    }
    case '잘못된 계산 바르게 고치기': {
      const right = q.includes(' + ') ? n[0] + n[1] : n[0] - n[1];
      // The answer called wrong is wrong
      expect(n[2]).not.toBe(right);
      return right;
    }
    case '어떤 소수 구하기':
      return q.includes('더했더니') ? n[1] - n[0] : n[1] + n[0];
    case '생활 속 소수의 덧셈과 뺄셈':
      return /몇 \S+ 더 (빨랐|큰)|꺼낸/.test(q) ? Math.abs(n[0] - n[1]) : n[0] + n[1];
    case '두 번 계산하는 소수 문제':
      if (q.includes('퍼냈')) return n[0] + n[1] - n[2];
      return q.includes('리본') ? n[0] - n[1] - n[2] : n[0] + n[1] + n[2];
    default:
      return q.includes(' + ') ? n[0] + n[1] : n[0] - n[1];
  }
}

const samples = DIFFICULTIES.map((difficulty) => ({
  difficulty,
  problems: Array.from({ length: RUNS }, () => generateDecimalAddProblem(difficulty)),
}));
const all = samples.flatMap((s) => s.problems);
const texts = (p: Problem) => [
  p.question,
  p.hint,
  ...p.explanations.flatMap((e) => [e.title, e.content]),
];

test('every difficulty has its own mix of question types', () => {
  for (const { difficulty, problems } of samples) {
    const seen = new Set(problems.map((p) => p.subtopic));
    expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  }
});

test('answers follow from the question and the picture', () => {
  for (const p of all) {
    const answer = solve(p);
    if (answer !== count(formatAnswer(p))) {
      throw new Error(
        `${p.subtopic}: ${answer / 1000} for "${p.question}", not ${p.correctAnswer}`,
      );
    }
    expect(answer).toBeGreaterThan(0);
  }
});

test('no float error is ever shown', () => {
  for (const p of all) {
    for (const text of [...texts(p), formatAnswer(p)]) {
      expect(text).not.toMatch(/\d\.\d{4}|\de-/);
      // "2.0이고, 소수 끝자리 0을 생략하면 2" is the only other place where a last 0 is written
      if (text === p.question && p.subtopic !== '소수의 오른쪽 끝자리 0') {
        expect(text).not.toMatch(/\d\.\d*0(?!\d)/);
      }
    }
  }
});

test('a 0 written at the end of the answer is accepted', () => {
  for (const p of all) {
    const answer = formatAnswer(p);
    const longer = answer.includes('.') ? `${answer}0` : `${answer}.00`;
    expect(checkAnswer(p, longer)).toBe('correct');
  }
});

test('hints and explanations are written in the 해요 style', () => {
  for (const p of all) {
    for (const text of [p.hint, ...p.explanations.map((e) => e.content)]) {
      expect(text).not.toMatch(/니다/);
      expect(text).toMatch(/[요?]\.?$/);
      // 킬로그램이에요, but 미터예요, 리터예요 and 초예요
      expect(text).not.toMatch(/kg예요|[\d ](?:k?m|L|초)이에요/);
    }
  }
});

test('10 is carried or borrowed at most once in a step', () => {
  for (const p of all) {
    for (const [, x, op, y] of p.explanations
      .map((e) => e.content)
      .join('\n')
      .matchAll(/(\d+\.\d+|\d+) ([+-]) (\d+\.\d+) = /g)) {
      const [a, b] = [count(x) / 10, count(y) / 10];
      let moved = 0;
      let times = 0;
      for (const unit of [1, 10]) {
        const [d, e] = [Math.floor(a / unit) % 10, Math.floor(b / unit) % 10];
        moved = Number(op === '+' ? d + e + moved > 9 : d - moved < e);
        times += moved;
      }
      if (times > 1) throw new Error(`${p.subtopic}: ${x} ${op} ${y}`);
    }
  }
});

test('hints and questions do not give the answer away', () => {
  for (const p of all) {
    const answer = formatAnswer(p);
    // The place units in a hint are not the answer, nor is a digit where the answer is a count
    const fixed = /^(0\.1|0\.01|1|10|0|100)$/;
    const counted = [...CHOICES, '□에 들어갈 수 있는 숫자'].includes(p.subtopic);
    if (!counted && !fixed.test(answer)) {
      expect(p.hint.match(/\d+(?:\.\d+)?/g) ?? []).not.toContain(answer);
    }
    if (/덧셈|뺄셈|계산|어떤 소수|소수 쓰기/.test(p.subtopic)) {
      expect(p.question.match(/\d+(?:\.\d+)?/g) ?? []).not.toContain(answer);
    }
  }
});

test('pictures show the numbers of the question', () => {
  let drawn = 0;
  for (const p of all) {
    if (p.visual?.kind !== 'decimal-grid' || p.subtopic === '모눈에 나타낸 소수') continue;
    drawn++;
    const [a, b] = counts(p.question).map((v) => v / 10);
    const total = (key: 'filled' | 'more' | 'crossed') =>
      (p.visual as Visual).grids.reduce((sum, g) => sum + (g[key] ?? 0), 0);
    expect(total('filled')).toBe(a);
    expect(total(p.question.includes(' + ') ? 'more' : 'crossed')).toBe(b);
    expect(p.visual.grids.length).toBeLessThanOrEqual(2);
    for (const { filled, more = 0, crossed = 0 } of p.visual.grids) {
      expect(filled + more).toBeLessThanOrEqual(100);
      expect(crossed).toBeLessThanOrEqual(filled);
    }
  }
  expect(drawn).toBeGreaterThan(100);
});

// The crossed squares were colored too, so counting all colored squares of 1.7 - 0.4 gives 1.7
test('the hint and the label of a picture lead to the answer', () => {
  let drawn = 0;
  for (const p of all) {
    if (p.visual?.kind !== 'decimal-grid' || p.subtopic === '모눈에 나타낸 소수') continue;
    drawn++;
    const labels = [
      ...renderToStaticMarkup(createElement(DecimalGridDiagram, p.visual)).matchAll(
        /aria-label="([^"]+)"/g,
      ),
    ].map((m) => m[1]);
    expect(labels).toHaveLength(p.visual.grids.length);
    const told = (pattern: RegExp) =>
      labels.reduce((sum, label) => sum + Number(label.match(pattern)?.[1] ?? 0), 0) / 100;
    if (p.question.includes(' - ')) {
      expect(p.hint).toContain('×표가 있는 칸을 빼고 남은 칸');
      expect(told(/남은 칸이 (\d+)칸/)).toBe(p.correctAnswer as number);
      expect(told(/뺀 칸이 (\d+)칸/)).toBe(counts(p.question)[1] / 1000);
      expect(labels.join()).not.toContain('색칠');
    } else {
      expect(p.hint).toContain('색칠한 칸을 세어');
      expect(p.hint).not.toContain('×');
      expect(labels.join()).not.toMatch(/남은|뺀/);
    }
  }
  expect(drawn).toBeGreaterThan(100);
});

test('the grid draws 100 equal squares a sheet', () => {
  const draw = (grids: Visual['grids']) =>
    renderToStaticMarkup(createElement(DecimalGridDiagram, { kind: 'decimal-grid', grids }));
  const html = draw([
    { filled: 100, crossed: 5 },
    { filled: 23, crossed: 23 },
  ]);
  const sheets = html.split('role="img"').slice(1);
  expect(sheets).toHaveLength(2);
  sheets[1] = sheets[1].slice(0, sheets[1].indexOf('<ul'));
  for (const sheet of sheets) {
    const looks = [...sheet.matchAll(/<div class="([^"]*size-\(--cell\)[^"]*)"/g)].map((m) => m[1]);
    expect(looks).toHaveLength(100);
    // Colored, crossed out and empty squares differ in color only: no border, shadow or gap of their own
    for (const look of looks) expect(look).toMatch(/^size-\(--cell\) bg-[a-z]+(-\d+)?$/);
  }
  expect(sheets.map((s) => s.match(/<path/g)?.length)).toEqual([5, 23]);
  expect(html).toContain('뺀 칸');
  expect(html).not.toContain('더 색칠한 칸');
  expect(html).toContain('100칸 중 남은 칸이 95칸, ×표로 뺀 칸이 5칸인 모눈');
  expect(html).toContain('100칸 중 ×표로 뺀 칸이 23칸인 모눈');
  // A sheet that keeps all of its squares next to one that does not
  expect(draw([{ filled: 100 }, { filled: 70, crossed: 40 }])).toContain(
    '100칸 중 남은 칸이 100칸인 모눈',
  );
  expect(draw([{ filled: 35 }])).toContain('100칸 중 35칸을 색칠한 모눈');
  // Nothing to tell apart, so no key
  expect(draw([{ filled: 35 }])).not.toContain('<ul');
  expect(draw([{ filled: 35, more: 28 }])).toContain(
    '100칸 중 35칸을 색칠하고 28칸을 더 색칠한 모눈',
  );
});

test('choices are numbered and all different', () => {
  for (const p of all) {
    const lines = p.question.split('\n').slice(1);
    expect(lines.map((l) => l[0]).join('')).toBe(CHOICES.includes(p.subtopic) ? '①②③' : '');
    expect(new Set(lines.map((l) => l.slice(2))).size).toBe(lines.length);
  }
});

test('the lab opens with a sum and the place value table', async () => {
  const { DecimalAddLab } = await importLabs(() => import('../../components/Lab/DecimalAddLab'));
  const text = renderToStaticMarkup(createElement(DecimalAddLab)).replace(/<[^>]+>/g, '');
  expect(text).toContain('0.62 + 0.25 = 0.87');
  expect(text).toContain('0.01이 62개와 25개이므로 모두 87개예요.');
  expect(text).toContain('처음 수 3.25, 지금 수 3.25의 자릿값 표');
});
