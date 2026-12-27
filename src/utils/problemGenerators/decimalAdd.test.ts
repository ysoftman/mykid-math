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
      // "0.80이에요. 끝자리 0을 생략하면 0.8이에요." is the only other place where a last 0 is written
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

const of = (subtopic: string) => all.filter((p) => p.subtopic === subtopic);
const step = (p: Problem, title: RegExp) => p.explanations.find((e) => title.test(e.title));
// The digit of a written number in a named place: 4 for "소수 둘째 자리" of "0.045"
const digitIn = (text: string, place: string) => {
  const [whole, part = ''] = text.split('.');
  const up = ['일의 자리', '십의 자리', '백의 자리'].indexOf(place);
  return up >= 0 ? whole.at(-1 - up) : part[PLACE.indexOf(place.replace(' 자리', '')) - 1];
};

// 0.5 + 0.25 was once called 0.3: the friend's 0.30 lost its 0 and no longer showed the mistake
test('the wrong answer of the friend is the mistake the explanation names', () => {
  const problems = of('잘못된 계산 바르게 고치기');
  expect(problems.length).toBeGreaterThan(100);
  for (const p of problems) {
    const [, x, op, y, wrong] =
      p.question.match(/친구가 (\S+) ([+-]) (\S+?)[을를] (\S+?)(?:이라고|라고)/) ?? [];
    const digits = (text: string) => Number(text.replace('.', ''));
    // The first number has one decimal place and the second has two
    expect([x.split('.')[1].length, y.split('.')[1].length]).toEqual([1, 2]);
    expect(wrong.split('.')[1]).toHaveLength(2);
    const why = p.explanations[0].content;
    if (op === '+') {
      // Written with the right ends in line, 1.6 + 2.93 is 16 + 293
      expect(digits(wrong)).toBe(digits(x) + digits(y));
      expect(why).toContain(`${x}의 ${x.at(-1)}`);
    } else {
      // The last digit is brought down and the rest is taken away as it should be
      expect(digits(wrong)).toBe(
        digits(x) * 10 - (digits(y) - Number(y.at(-1))) + Number(y.at(-1)),
      );
      expect(why).toMatch(new RegExp(`^${x}[은는] 소수 둘째 자리가 비어 있어요\\.`));
    }
    expect(why).toContain(`${y}의 ${y.at(-1)}`);
    expect(count(wrong)).not.toBe(solve(p));
  }
});

// The three places used to share one sentence
test('a sum is worked out one place a line and the lines spell the answer', () => {
  let seen = 0;
  for (const p of all) {
    const lines = step(p, /같은 자리끼리 (더하기|빼기)/)?.content.split('\n');
    if (!lines) continue;
    seen++;
    expect(lines[0]).toBe('오른쪽 끝자리부터 차례로 계산해요.');
    const last = p.explanations
      .map((e) => e.content)
      .join('\n')
      .match(/(\d+\.\d+|\d+) ([+-]) (\d+\.\d+) = (\d+\.\d\d)/);
    if (!last) throw new Error(`${p.subtopic}: no sum in ${p.explanations.at(-1)?.content}`);
    const [, x, op, y, result] = last;
    const pad = (text: string) => (count(text) / 10).toString().padStart(3, '0');
    const written: Record<string, string> = {};
    let moved = false;
    for (const line of lines.slice(1)) {
      const [, place, said] = line.match(/^(일의|소수 첫째|소수 둘째) 자리는 (.*)$/) ?? [];
      expect(written[place]).toBeUndefined();
      const at = 2 - ['소수 둘째', '소수 첫째', '일의'].indexOf(place);
      const [a, b] = [Number(pad(x)[at]), Number(pad(y)[at])];
      const value = Number(said.match(/= (\d+)(?:이에요|예요)\./)?.[1]);
      // Each line starts from the digits of the two numbers in that place
      const carried = moved ? 1 : 0;
      if (op === '+') {
        expect(said).toContain(moved ? `${a} + ${b} + 1 = ` : `${a} + ${b} = `);
        expect(value).toBe(a + b + carried);
        expect(said.includes('받아올림한 1도')).toBe(moved);
        moved = value > 9 && place !== '일의';
        expect(said.includes('윗자리로 받아올림해요')).toBe(moved);
      } else {
        const borrow = a - carried < b;
        expect(said).toContain(`${borrow ? a + 10 : a}${moved ? ' - 1' : ''} - ${b} = `);
        expect(value).toBe(a + (borrow ? 10 : 0) - carried - b);
        expect(said.includes('아랫자리로 1을 받아내림했으니')).toBe(moved);
        expect(said.includes('윗자리에서 10을 받아내림해')).toBe(borrow);
        moved = borrow;
      }
      written[place] = String(place === '일의' ? value : value % 10);
    }
    expect(written['소수 둘째']).toBeDefined();
    expect(`${written.일의 ?? '0'}.${written['소수 첫째']}${written['소수 둘째']}`).toBe(result);
  }
  expect(seen).toBeGreaterThan(500);
});

// "9.33 > 9.3이므로 답은 9.3초예요" gave no reason for choosing the smaller number
test('a comparison says which number is wanted and why', () => {
  const problems = of('소수로 나타낸 양 비교하기');
  for (const p of problems) {
    const bigger = /더 (멀리|무거운)/.test(p.question);
    const [first, ...rest] = p.explanations.map((e) => e.content);
    expect(first).toMatch(
      /(수록|클수록|작을수록).*요\. 그래서 두 수 중 더 (큰|작은) 수를 찾아요\.$/,
    );
    expect(first.includes('더 큰 수')).toBe(bigger);
    const [x, y] = p.question.match(/\d+\.\d+/g) ?? [];
    const [big, small] = count(x) > count(y) ? [x, y] : [y, x];
    const answer = bigger ? big : small;
    const unit = p.question.match(/몇 (\S+?)인가요/)?.[1];
    const last = rest.at(-1) ?? '';
    expect(last.startsWith(`${big} > ${small}`)).toBe(true);
    expect(last).toMatch(
      new RegExp(
        `더 ${bigger ? '큰' : '작은'} 수는 ${answer}(이에요|예요)\\. 답은 ${answer}${unit}(이에요|예요)\\.$`,
      ),
    );
    // The place that decides is named with the digit each number has there
    const [, place, a, b] =
      step(p, /높은 자리부터 비교하기/)?.content.match(
        /(\S+(?: \S+)? 자리) 숫자는 \S+?[이가] (\d), \S+?[이가] (\d)/,
      ) ?? [];
    expect(a).toBe(digitIn(big, place) ?? '0');
    expect(b).toBe(digitIn(small, place) ?? '0');
    expect(Number(a)).toBeGreaterThan(Number(b));
    // A 0 is written after the shorter number only when the last place decides
    const padded = step(p, /자리 수 맞추기/)?.content.match(
      /^(\S+?)[은는] 끝에 0을 붙여 (\S+?)(?:으로|로) 생각해요/,
    );
    const longest = Math.max(x.length, y.length);
    expect(Boolean(padded)).toBe(x.length !== y.length && digitIn(small, place) === undefined);
    if (padded) expect(padded[2]).toBe(padded[1].padEnd(longest, '0'));
  }
});

// The explanation once only said "숫자가 한 자리씩 옮겨져요" without the number of the question
test('10 times and 1/10 are shown with a digit of the number and its places', () => {
  const problems = of('소수 사이의 관계');
  let moves = 0;
  for (const p of problems) {
    const answer = formatAnswer(p);
    const said = step(p, /숫자 옮기기/)?.content;
    if (!said) {
      // "4.5는 0.045의 몇 배인가요?"
      const [, small, low, digit, big, high] =
        p.explanations[0].content.match(
          /^(\S+)의 (\S+(?: \S+)? 자리) 숫자 (\d)[은는] (\S+)에서 (\S+(?: \S+)? 자리)에 있어요\.$/,
        ) ?? [];
      expect(p.question.startsWith(big)).toBe(true);
      expect(digitIn(small, low)).toBe(digit);
      expect(digitIn(big, high)).toBe(digit);
      expect(p.explanations.at(-1)?.content).toMatch(new RegExp(`${small}의 ${answer}배예요\\.$`));
      continue;
    }
    moves++;
    const [, source, before, digit, after] =
      said.match(/^(\S+)의 (\S+(?: \S+)? 자리) 숫자 (\d)[은는] (\S+(?: \S+)? 자리)로 옮겨져요\./) ??
      [];
    expect(p.question).toContain(source);
    expect(digitIn(source, before)).toBe(digit);
    expect(digitIn(answer, after)).toBe(digit);
    // A 0 is written in front only when the number falls below 1
    expect(said.endsWith('빈자리에는 0을 써요.')).toBe(
      count(answer) < 1000 && count(answer) < count(source),
    );
    const direction = step(p, /숫자가 옮겨지는 방향/)?.content ?? '';
    expect(direction.includes('왼쪽')).toBe(count(answer) > count(source));
    expect(direction.includes('두 자리')).toBe(
      [100, 0.01].includes(Math.round((count(answer) / count(source)) * 100) / 100),
    );
  }
  expect(moves).toBeGreaterThan(100);
});

// "지우개 100개는 몇 kg인가요?" comes about once in 750 problems, so it is asked for until it shows
test('the weight of many things says first how many times one of them it is', () => {
  const stories: Problem[] = [];
  for (let i = 0; i < 100000 && stories.length < 20; i++) {
    const p = generateDecimalAddProblem('medium');
    if (p.context === '여러 개의 무게') stories.push(p);
  }
  expect(stories).toHaveLength(20);
  for (const p of stories) {
    expect(solve(p)).toBe(count(formatAnswer(p)));
    expect(p.explanations.map((e) => e.title.replace(/^\d단계: /, ''))).toEqual([
      '몇 배인지 알아보기',
      '숫자가 옮겨지는 방향 알아보기',
      '숫자 옮기기',
      '수로 나타내기',
    ]);
    const [, one, many] = p.question.match(/(0\.\d+)kg.*?(10+)개/) ?? [];
    expect(p.explanations[0].content).toContain(`${one}의 ${many}배를 구해요.`);
    expect(p.explanations.at(-1)?.content).toMatch(
      new RegExp(`답은 ${formatAnswer(p)}kg이에요\\.$`),
    );
  }
});

test('a story ends with the answer and its unit, after saying why it adds or subtracts', () => {
  for (const p of [...of('생활 속 소수의 덧셈과 뺄셈'), ...of('두 번 계산하는 소수 문제')]) {
    const unit = p.question.match(/몇 (kg|L|m|초)/)?.[1];
    const last = p.explanations.at(-1)?.content ?? '';
    expect(last).toMatch(
      new RegExp(`${formatAnswer(p).replace('.', '\\.')}${unit}(이에요|예요)\\.$`),
    );
    const first = p.explanations[0].content;
    const adds = p.subtopic.startsWith('두 번')
      ? !p.question.includes('리본')
      : !/더 (빨랐|큰)|꺼낸/.test(p.question);
    expect(first).toMatch(adds ? /더해요\./ : /빼요\./);
    // The hint names the idea, not the numbers
    expect(p.hint).not.toMatch(/\d/);
  }
  // Each of the two calculations of a long story says what it finds before the numbers
  for (const p of of('두 번 계산하는 소수 문제')) {
    expect(p.explanations).toHaveLength(3);
    for (const { content } of p.explanations.slice(0, 2)) {
      const lines = content.split('\n');
      expect(lines[0]).toMatch(/(더해요|빼요)\.$/);
      expect(lines.at(-1)).toMatch(/^\d+(\.\d+)? [+-] \d+\.\d+ = \d+\.\d+(이에요|예요)\.$/);
    }
  }
});

test('squares that are not colored are counted from the 100 of a sheet', () => {
  const problems = of('모눈에 나타낸 소수').filter((p) => p.question.includes('색칠하지 않은'));
  expect(problems.length).toBeGreaterThan(20);
  for (const p of problems) {
    const { filled } = (p.visual as Visual).grids[0];
    expect(p.explanations[1].content).toContain(`100 - ${filled} = ${100 - filled}칸`);
  }
});

test('more than 9 of a unit are split into tens and ones', () => {
  const problems = of('자릿값을 모아 소수 만들기');
  let split = 0;
  for (const p of problems) {
    const lines = p.explanations[0].content.split('\n');
    expect(lines).toHaveLength(p.question.match(/개/g)?.length ?? 0);
    for (const line of lines) {
      const [, unit, many, rest] = line.match(/^(\S+)이 (\d+)개이면 (.*)$/) ?? [];
      const value = count(unit) * Number(many);
      expect(count(rest.match(/(\S+?)(?:이에요|예요)\.$/)?.[1] ?? '')).toBe(value);
      const parts = [...rest.matchAll(/(\d+)개는 ([\d.]+)/g)];
      expect(parts.length).toBe(Number(many) > 9 ? 2 : 0);
      if (parts.length === 0) continue;
      split++;
      expect(parts.map((m) => Number(m[1])).reduce((a, b) => a + b)).toBe(Number(many));
      for (const [, n, worth] of parts) expect(count(worth)).toBe(count(unit) * Number(n));
    }
    // A place that is left out is named before the sum
    const empty = step(p, /빈자리 살펴보기/)
      ?.content.match(/^(.*)는 비어 있어요/)?.[1]
      .split(', ');
    const used = [...p.question.matchAll(/([\d.]+)이 \d+개/g)].map((m) =>
      ['1', '0.1', '0.01', '0.001'].indexOf(m[1]),
    );
    const missing = PLACE.slice(0, Math.max(...used)).filter((_, i) => !used.includes(i));
    expect(empty ?? []).toEqual(missing.map((name) => `${name} 자리`));
  }
  expect(split).toBeGreaterThan(40);
});

// Words such as 소수점 아래 are kept, but "바로 아래" and "소수점 위" pointed up and down on a number written sideways
test('places are told to the left and the right of the point', () => {
  for (const p of all) {
    for (const text of texts(p)) expect(text).not.toMatch(/소수점 (바로 아래|위)/);
  }
});

test('an explanation sentence holds one thought', () => {
  for (const p of all) {
    for (const { content } of p.explanations) {
      for (const sentence of content.split(/\n|(?<=[요?]\.) /)) {
        if (sentence.length > 62) throw new Error(`${p.subtopic}: ${sentence}`);
        expect(sentence).not.toMatch(/이므로|이며/);
      }
    }
  }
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
  expect(text).toContain('0.01이 62개와 25개라서 모두 87개예요.');
  expect(text).toContain('처음 수 3.25, 지금 수 3.25의 자릿값 표');
});

// The text a lab reads out: a drawn fraction keeps only its "10분의 1" form
const read = (html: string) =>
  html
    .replace(
      /<span aria-hidden="true"[^>]*><span[^>]*>[^<]*<\/span><span[^>]*>[^<]*<\/span><\/span>/g,
      '',
    )
    .replace(/<[^>]+>/g, '');

test('the lab opens with the ideas of the unit, before the steps to try', async () => {
  const { DecimalAddLab } = await importLabs(() => import('../../components/Lab/DecimalAddLab'));
  const html = renderToStaticMarkup(createElement(DecimalAddLab));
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
  expect(html.indexOf('핵심 개념')).toBeGreaterThan(html.indexOf('소수의 덧셈과 뺄셈 연구실'));
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('aria-label="실험 순서"'));
  // The example is the sum the lab starts on
  expect(read(card)).toContain('0.62 + 0.25는 0.01이 62개와 25개라서 모두 87개, 0.87이에요.');
  expect(read(card)).toContain('10분의 1이 되면 오른쪽으로');
  expect(read(html)).not.toMatch(/이므로|NaN|undefined/);
});

test('the lab draws every fraction and its two amber boxes say different things', async () => {
  const { DecimalAddLab } = await importLabs(() => import('../../components/Lab/DecimalAddLab'));
  const html = renderToStaticMarkup(createElement(DecimalAddLab));
  // No "1/10" left as plain text, the heading of the second part included
  expect(html.replace(/<[^>]+>/g, '')).not.toMatch(/\d\/\d/);
  expect(read(html)).toContain('2. 10배, 10분의 1이 되면 숫자가 자리를 옮겨요');
  // The card says to line the points up; the box at the end adds the 0 that evens the places out
  const card = html.match(/<section aria-labelledby="[^"]+"[^>]*>.*?<\/section>/)?.[0] ?? '';
  const box = read(html.slice(html.lastIndexOf('기억해요:')));
  expect(read(card)).toContain('소수점끼리 맞추고');
  expect(box).not.toContain('소수점');
  expect(box).toContain(
    '끝에 0을 붙여 자리 수를 같게 해요. 0.5 + 0.25는 0.5를 0.50으로 생각하면 0.75예요.',
  );
});
