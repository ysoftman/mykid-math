import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ShapePatternDiagram } from '../../components/Quiz/ShapePatternDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { type Cell, generateRelationsProblem, ORDINALS, SHAPES } from './relations';

type Visual = Extract<ProblemVisual, { kind: 'shape-pattern' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '크기가 같은 두 양을 식으로 나타내기',
    '등호가 있는 식 완성하기',
    '등호의 뜻 알기',
    '옳은 식인지 판단하기',
    '수의 배열에서 규칙 찾기',
    '모양의 배열에서 규칙 찾기',
    '계산식의 배열에서 규칙 찾기',
  ],
  medium: [
    '크기가 같은 두 양을 식으로 나타내기',
    '등호가 있는 식 완성하기',
    '크기가 같은 두 양 찾기',
    '옳지 않은 식 고치기',
    '등호의 뜻 알기',
    '수의 배열에서 규칙 찾기',
    '수 배열표에서 규칙 찾기',
    '모양의 배열에서 규칙 찾기',
    '모양의 규칙을 식으로 나타내기',
    '계산식의 배열에서 규칙 찾기',
    '다음에 이어질 계산식 찾기',
  ],
  hard: [
    '등호가 있는 식 완성하기',
    '옳지 않은 식 고치기',
    '옳은 식인지 판단하기',
    '수의 배열에서 규칙 찾기',
    '수 배열표에서 규칙 찾기',
    '모양의 배열에서 규칙 찾기',
    '모양의 규칙을 식으로 나타내기',
    '계산식의 배열에서 규칙 찾기',
    '곱셈식의 배열에서 규칙 찾기',
    '계산 결과 추측하기',
  ],
};
const CHOICES = [
  '옳은 식인지 판단하기',
  '크기가 같은 두 양 찾기',
  '모양의 규칙을 식으로 나타내기',
  '다음에 이어질 계산식 찾기',
];
// Everything else stays at 200 or below
const LIMITS: Record<string, number> = {
  '곱셈식의 배열에서 규칙 찾기': 999,
  '계산 결과 추측하기': 1234321,
};

const plain = (text: string) => text.replaceAll('\u00a0', ' ').replaceAll('\uFEFF', '');
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

// One side of an equation, with one kind of operation at most
function value(side: string): number {
  const parts = side.trim().split(' ');
  return parts.slice(2).reduce((total, part, i) => {
    if (i % 2) return total;
    const n = Number(part);
    const op = parts[i + 1];
    return op === '+' ? total + n : op === '-' ? total - n : op === '×' ? total * n : total / n;
  }, Number(parts[0]));
}
const holds = (equation: string) => {
  const [left, right] = equation.split(' = ').map(value);
  return left === right;
};
// The only whole number that makes the equation true
function fill(equation: string): number {
  const found: number[] = [];
  const most = equation.includes('×') ? 1000 : 200;
  for (let n = 1; n <= most; n++) if (holds(equation.replace('□', String(n)))) found.push(n);
  expect(found).toHaveLength(1);
  return found[0];
}
// Grade 4 does not mix operations here
const mixed = (side: string) => new Set(side.match(/[+\-×÷]/g)).size > 1;
const equationsOf = (text: string) => {
  const found = text.match(/[\d□]+(?: [+\-×÷] [\d□]+)* = [\d□]+(?: [+\-×÷] [\d□]+)*/g) ?? [];
  for (const e of found) expect(e.split(' = ').some(mixed)).toBe(false);
  return found;
};

// Every simple way to read a list of numbers. Each gives the next number when all of the list fits.
function readings(list: number[]): number[] {
  const gaps = list.slice(1).map((n, i) => n - list[i]);
  const ratios = list.slice(1).map((n, i) => n / list[i]);
  const last = list[list.length - 1];
  const even = (values: number[]) => values.every((v) => Math.abs(v - values[0]) < 1e-9);
  const found: number[] = [];
  if (even(gaps)) found.push(last + gaps[0]);
  if (even(ratios)) found.push(last * ratios[0]);
  const second = gaps.slice(1).map((n, i) => n - gaps[i]);
  if (even(second)) found.push(last + gaps[gaps.length - 1] + second[0]);
  const gapRatios = gaps.slice(1).map((n, i) => n / gaps[i]);
  if (even(gapRatios)) found.push(last + gaps[gaps.length - 1] * gapRatios[0]);
  if (list.length > 3 && list.every((n, i) => i < 2 || n === list[i - 1] + list[i - 2])) {
    found.push(last + list[list.length - 2]);
  }
  return found;
}

const rank = (word: string) => ORDINALS.indexOf(word) + 1;
// The number of squares goes on with the same gap, or with a gap that grows by the same amount
function goOn(counts: number[], to: number): number {
  const list = [...counts];
  while (list.length < to) {
    const [next, ...others] = new Set(readings(list).map(Math.round));
    // 1, 4, 7 grows steadily; no other reading may disagree
    expect(others).toEqual([]);
    list.push(next);
  }
  return list[to - 1];
}

function solve(p: Problem): number {
  const [head, ...lines] = plain(p.question).split('\n');
  const options = lines.map((l) => l.slice(2));
  const only = (test: (option: string) => boolean) => {
    const right = options.filter(test);
    expect(right).toHaveLength(1);
    return options.indexOf(right[0]) + 1;
  };
  const n = numbers(head);
  const counts = ((p.visual as Visual | undefined)?.stages ?? [])
    .map((cells) => cells.length)
    .filter((c) => c > 0);

  switch (p.subtopic) {
    case '크기가 같은 두 양을 식으로 나타내기': {
      if (head.includes('□')) return fill(equationsOf(head)[0]);
      const [a, b, c] = n;
      return head.includes('줄') ? (a * b) / c : head.includes('남은') ? c - (a - b) : a + b - c;
    }
    case '등호가 있는 식 완성하기':
      return fill(equationsOf(head)[0]);
    case '등호의 뜻 알기': {
      const answer = fill(equationsOf(head)[0]);
      // What the friend wrote is the result of the left side, and it is wrong
      const wrote = head.match(/계산한 (\d+)/)?.[1];
      if (wrote) {
        expect(Number(wrote)).toBe(value(equationsOf(head)[0].split(' = ')[0]));
        expect(Number(wrote)).not.toBe(answer);
      }
      return answer;
    }
    case '옳은 식인지 판단하기':
      return only((o) => holds(o) !== head.includes('옳지 않은'));
    case '크기가 같은 두 양 찾기':
      return only((o) => value(o) === value(head.match(/^\d+ [+-] \d+/)?.[0] ?? ''));
    case '옳지 않은 식 고치기': {
      const [equation] = equationsOf(head);
      expect(holds(equation)).toBe(false);
      const wrong = head.match(/되려면 (\d+) 대신/)?.[1] ?? '';
      // Only the last number of the equation is meant
      expect(numbers(equation).filter((x) => x === Number(wrong))).toHaveLength(1);
      expect(equation.endsWith(` ${wrong}`)).toBe(true);
      return fill(equation.replace(new RegExp(`${wrong}$`), '□'));
    }
    case '수의 배열에서 규칙 찾기': {
      const list = (head.split('  ')[1] ?? '').split(', ');
      const hidden = list.indexOf('□');
      expect(list.length - 1).toBeGreaterThanOrEqual(4);
      const fits = new Set<number>();
      if (hidden === list.length - 1) {
        for (const next of readings(list.slice(0, -1).map(Number))) fits.add(next);
        const gaps = list.slice(1, -1).map((x, i) => Math.abs(Number(x) - Number(list[i])));
        const steady = new Set(gaps).size === 1;
        const ratio = Math.max(
          Number(list[1]) / Number(list[0]),
          Number(list[0]) / Number(list[1]),
        );
        if (!steady && ![2, 3].includes(ratio)) expect(p.difficulty).toBe('hard');
      } else {
        for (let x = 1; x <= 200; x++) {
          const full = list.map((v) => (v === '□' ? x : Number(v)));
          if (readings(full).length > 0) fits.add(x);
        }
      }
      expect([...fits]).toHaveLength(1);
      return [...fits][0];
    }
    case '수 배열표에서 규칙 찾기': {
      if (head.startsWith('수 배열표의')) {
        const row = numbers(head.split('…')[0]);
        const down = numbers(head.split('…')[1])[0];
        return goOn(row, 5) + down * (rank(head.match(/커집니다\. (\S+) 줄/)?.[1] ?? '') - 1);
      }
      const [, right, , down, start, along, below] = numbers(
        head.replace('한 칸', '1칸').replace('한 칸', '1칸'),
      );
      if (head.includes('↘')) return down + right;
      if (head.includes('↙')) return down - right;
      return start + right * along + down * below;
    }
    case '모양의 배열에서 규칙 찾기': {
      expect(counts).toHaveLength(4);
      if (head.includes('더 많은가요')) return goOn(counts, 5) - counts[3];
      const which = head.match(/사각형이 (\d+)개인/)?.[1];
      if (!which) return goOn(counts, rank(head.match(/\. (\S+) 모양을/)?.[1] ?? ''));
      const stage = [5, 6, 7, 8].filter((s) => goOn(counts, s) === Number(which));
      expect(stage).toHaveLength(1);
      return stage[0];
    }
    case '모양의 규칙을 식으로 나타내기': {
      const target = goOn(counts, rank(head.match(/찾아 (\S+) 모양/)?.[1] ?? ''));
      return only((o) => value(o) === target);
    }
    case '계산식의 배열에서 규칙 찾기':
    case '곱셈식의 배열에서 규칙 찾기': {
      const equations = equationsOf(head);
      expect(equations).toHaveLength(4);
      for (const e of equations.slice(0, 3)) expect(holds(e)).toBe(true);
      return fill(equations[3]);
    }
    case '다음에 이어질 계산식 찾기': {
      const shown = equationsOf(head);
      expect(shown).toHaveLength(3);
      for (const e of [...shown, ...options]) expect(holds(e)).toBe(true);
      const rows = shown.map(numbers);
      const next = rows[2].map((x, i) => goOn([rows[0][i], rows[1][i], x], 4));
      return only((o) => String(numbers(o)) === String(next));
    }
    case '계산 결과 추측하기': {
      const shown = equationsOf(head);
      expect(shown).toHaveLength(3);
      for (const e of shown) expect(holds(e)).toBe(true);
      const [, asked, ask] = head.match(/추측하면 (\d+ × \d+)의 계산 결과(.+)$/) ?? [];
      const result = String(value(asked));
      const digit = ask.match(/숫자 (\d)/)?.[1];
      if (digit) return result.split(digit).length - 1;
      return ask.includes('한가운데') ? Number(result[(result.length - 1) / 2]) : result.length;
    }
  }
  throw new Error(`unknown subtopic: ${p.subtopic}`);
}

// Problems whose question must not print the answer as a number of its own
const HIDDEN = [
  '등호가 있는 식 완성하기',
  '옳지 않은 식 고치기',
  '수의 배열에서 규칙 찾기',
  '계산식의 배열에서 규칙 찾기',
];

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  const kinds: Record<string, Set<string>> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateRelationsProblem(difficulty);
    seen.add(p.subtopic);
    kinds[p.subtopic] ??= new Set();
    kinds[p.subtopic].add(JSON.stringify([p.question, p.visual]));
    expect(p.topicId).toBe('relations');
    expect(p.answerType).toBe('number');
    const answer = Number(p.correctAnswer);
    try {
      expect(solve(p)).toBe(answer);
      expect(Number.isInteger(answer) && answer > 0).toBe(true);
      const question = plain(p.question);
      const shown = numbers(question);
      expect(Math.max(answer, ...shown)).toBeLessThanOrEqual(LIMITS[p.subtopic] ?? 200);
      // 동치 관계는 두 자리 수의 범위에서 다룬다
      if (/등호|옳|크기가 같은/.test(p.subtopic)) {
        expect(Math.max(answer, ...shown)).toBeLessThan(100);
      }
      if (HIDDEN.includes(p.subtopic)) expect(shown).not.toContain(answer);
      expect(
        question
          .split('\n')
          .slice(1)
          .map((l) => l.slice(0, 2)),
      ).toEqual(CHOICES.includes(p.subtopic) ? ['① ', '② ', '③ '] : []);
      expect(new Set(question.split('\n')).size).toBe(question.split('\n').length);
      expect(question).not.toMatch(/[a-zA-Z]/);
      // The hint speaks about the rule, not about the numbers of this problem
      expect(numbers(p.hint)).toEqual([]);
      const last = p.explanations.at(-1)?.content ?? '';
      expect(numbers(last)).toContain(answer);
    } catch (e) {
      throw new Error(`${p.subtopic}: ${p.question} → ${answer}\n${e}`);
    }
  }
  expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  // Enough different questions that none comes back within a set of ten
  for (const [subtopic, set] of Object.entries(kinds)) {
    if (set.size < 12) throw new Error(`${subtopic}: only ${set.size} questions`);
  }
});

const stepOf = (p: Problem, title: string) =>
  plain(p.explanations.find((e) => e.title.endsWith(`: ${title}`))?.content ?? '');
// true for words of getting larger, false for words of getting smaller
function larger(words: string): boolean {
  const up = /커|큰|배/.test(words);
  if (up === /작|나[누눈눌]/.test(words)) throw new Error(`no single direction in "${words}"`);
  return up;
}

test('the reason for the number in □ goes the way the numbers of the equation go', () => {
  const found = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const p = generateRelationsProblem(DIFFICULTIES[i % 3]);
    const reason = stepOf(p, '□ 안의 수 구하기');
    const rule = stepOf(p, '크기가 같아지는 규칙');
    const compared = stepOf(p, '같은 자리의 수 비교하기');
    if (!compared) continue;
    const texts = [p.question, ...p.explanations.map((e) => e.content)].map(plain);
    // "옳지 않은 식 고치기" asks for the last number of its equation
    const equation = p.subtopic.includes('고치기')
      ? equationsOf(texts[0])[0].replace(/\d+$/, '□')
      : (texts.flatMap(equationsOf).find((e) => e.includes('□')) ?? '');
    const [a, op, b, , c, , d] = equation.split(' ');
    // The number next to □, and the one in its place on the other side
    const [known, match] = { [a]: [b, d], [b]: [a, c], [c]: [d, b], [d]: [c, a] }['□'].map(Number);
    const grew = known > match;
    try {
      // The numbers compared are the ones in the place where □ is not
      expect(compared.startsWith(a === '□' || c === '□' ? '뒤의 수끼리' : '앞의 수끼리')).toBe(
        true,
      );
      expect(numbers(compared).slice(0, 2)).toEqual([known, match]);
      expect(larger(compared)).toBe(grew);
      if (op === '-') {
        expect(rule).toContain('똑같이 커지거나 똑같이 작아져야');
      } else {
        const [, one, other] = rule.match(/한 수[가를] (.+?) 다른 수는 (.+?)요\./) ?? [];
        expect([larger(one), larger(other)]).toEqual([grew, !grew]);
      }
      const result = reason.match(/□는 \d+보다 \d+만큼 (\S+) 수/)?.[1];
      if (op === '×') expect(larger(reason.split('. ')[0])).toBe(!grew);
      else expect(larger(result ?? '')).toBe(op === '+' ? !grew : grew);
      // The step ends with the calculation that gives the number for □
      const [found] = equationsOf(reason).slice(-1);
      expect(reason.endsWith(found)).toBe(true);
      expect(holds(found)).toBe(true);
      expect(value(found.split(' = ')[1])).toBe(fill(equation));
    } catch (e) {
      throw new Error(`${equation}: ${compared} ${rule} ${reason}\n${e}`);
    }
    found.add(`${op} ${grew}`);
  }
  expect(found.size).toBe(6);
});

test('the rule of a calculation array says how its numbers change and why', () => {
  const found = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const p = generateRelationsProblem(i % 2 ? 'easy' : 'medium');
    if (!/^(계산식의 배열에서|다음에 이어질)/.test(p.subtopic)) continue;
    const shown = equationsOf(plain(p.question)).slice(0, 3);
    const rows = shown.map(numbers);
    if (rows.some((r) => r.length !== 3)) continue; // a sum that gets longer
    const op = shown[0].split(' ')[1];
    const rule = stepOf(p, '규칙 찾기');
    const columns = [0, 1, 2].map((c) => rows.map((r) => r[c]));
    const steady = columns.map((c) => new Set(c).size === 1);
    // Adding the same amount to both numbers says nothing about a product or a quotient
    const byTimes = '×÷'.includes(op) && !steady[0] && !steady[1];
    try {
      if (byTimes) {
        expect(rule).not.toMatch(/\d씩/);
        expect(rule).toContain('항상 같아요');
        expect(steady[2]).toBe(true);
      }
      if (byTimes && op === '÷') {
        const factors = [2, 3, 4];
        expect(rule).toContain('똑같이');
        expect([...rule.matchAll(/(\d+)배/g)].map((m) => Number(m[1]))).toEqual(factors);
        for (const c of columns.slice(0, 2)) {
          expect(c.slice(1)).toEqual(factors.slice(0, 2).map((f) => c[0] * f));
        }
      } else if (byTimes) {
        expect(rule).toMatch(/앞의 수는 2배.*뒤의 수는 2로 나눈/);
        for (const [x, y] of rows.slice(1).map((r, j) => [r[0] / rows[j][0], rows[j][1] / r[1]])) {
          expect([x, y]).toEqual([2, 2]);
        }
      } else {
        ['앞의 수는', '뒤의 수는', '계산 결과는'].forEach((name, c) => {
          const said = rule.split(name)[1].match(/^ (?:그대로|항상 같|(\d+)씩 (커|작))/);
          const step = Number(said?.[1] ?? 0) * (said?.[2] === '작' ? -1 : 1);
          expect(said).not.toBeNull();
          expect(columns[c]).toEqual([0, 1, 2].map((j) => columns[c][0] + step * j));
        });
      }
    } catch (e) {
      throw new Error(`${p.question}: ${rule}\n${e}`);
    }
    found.add(`${op} ${byTimes}`);
  }
  expect([...found].sort()).toEqual(['+ false', '- false', '× false', '× true', '÷ true']);
});

test('the hint for guessing a result names a number that gets longer', () => {
  const found = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const p = generateRelationsProblem('hard');
    if (p.subtopic !== '계산 결과 추측하기') continue;
    const question = plain(p.question);
    const products = question.match(/\d+ × \d+/g) ?? [];
    expect(products).toHaveLength(4);
    // How many digits each of the two numbers gains from row to row
    const [first, second] = [0, 1].map((side) => {
      const lengths = products.map((x) => x.split(' × ')[side].length);
      return lengths.slice(1).map((n, j) => n - lengths[j]);
    });
    const [one, two] = [p.hint.includes('곱해지는 수'), p.hint.includes('곱하는 수')];
    try {
      expect(one || two).toBe(true);
      if (one) expect(first).toEqual([1, 1, 1]);
      if (two) expect(second).toEqual([1, 1, 1]);
    } catch (e) {
      throw new Error(`${question}: ${p.hint}\n${e}`);
    }
    found.add(String(second));
  }
  // Both kinds: only the first number gets longer, or both do
  expect([...found].sort()).toEqual(['0,0,0', '1,1,1']);
});

test('right and wrong equations come as the first, second and third choice', () => {
  const found = new Set<string>();
  for (let i = 0; i < 1500; i++) {
    const p = generateRelationsProblem(i % 2 ? 'easy' : 'hard');
    if (p.subtopic !== '옳은 식인지 판단하기') continue;
    found.add(`${p.question.includes('옳지 않은') ? '옳지 않은' : '옳은'} ${p.correctAnswer}`);
  }
  expect(found.size).toBe(6);
});

test('growing gaps between numbers are left to hard', () => {
  let growing = 0;
  for (let i = 0; i < 1500; i++) {
    const p = generateRelationsProblem('hard');
    if (p.subtopic !== '수의 배열에서 규칙 찾기' || !p.explanations[0].title.endsWith('차 구하기'))
      continue;
    growing++;
    // Five numbers show four gaps, enough to tell the rule
    expect(numbers(p.question)).toHaveLength(5);
  }
  expect(growing).toBeGreaterThan(20);
});

test('a calculation array marks the rows it leaves out with …', () => {
  const found = new Set<string>();
  const results = new Set<number>();
  for (let i = 0; i < 6000; i++) {
    const p = generateRelationsProblem(DIFFICULTIES[i % 3]);
    if (!/^(계산식|곱셈식)의 배열에서/.test(p.subtopic)) continue;
    const question = plain(p.question);
    const shown = equationsOf(question);
    const rows = shown.map((e) => e.replace('□', String(p.correctAnswer)));
    const sizes = rows.map((r) => numbers(r.split(' = ')[0]).length);
    // Where a row stands: by how many numbers it adds when the sums get longer, or else by its second number
    const longer = sizes[1] > sizes[0];
    const at = longer ? sizes : rows.map((r) => numbers(r)[1]);
    const even = at[2] - at[1] === at[1] - at[0];
    // 40, 20, 10 goes on by halving, not by a steady step
    const next = even ? at[2] + (at[2] - at[1]) : (at[2] * at[2]) / at[1];
    const skipped = at[3] !== next;
    try {
      // Without the mark, 4, 9, 16 would be read on to 25 although the last row is two rows further
      expect(question.includes('…')).toBe(skipped);
      if (skipped) expect(question).toContain(`, …, ${shown[3]}`);
      // The explanation works from the row itself, never from a row the question does not show
      const last = plain(p.explanations.at(-1)?.content ?? '');
      if (skipped && longer) {
        expect(last).toMatch(/□가 있는 식은/);
        results.add(Number(p.correctAnswer));
      }
    } catch (e) {
      throw new Error(`${question}\n${e}`);
    }
    found.add(`${p.subtopic.slice(0, 3)} ${longer ? 'longer' : 'same'} ${skipped}`);
  }
  expect([...found].sort()).toEqual([
    '계산식 longer false',
    '계산식 longer true',
    '계산식 same false',
    '곱셈식 same false',
    '곱셈식 same true',
  ]);
  // More than the two results 36 and 49
  expect(results.size).toBeGreaterThanOrEqual(6);
});

test('explanations are told in short lines of plain 해요체 and end by saying the answer', () => {
  for (let i = 0; i < 6000; i++) {
    const p = generateRelationsProblem(DIFFICULTIES[i % 3]);
    try {
      for (const text of [p.hint, ...p.explanations.map((e) => e.content)].map(plain)) {
        expect(text).not.toMatch(/니다|므로|하여야/);
      }
      for (const { content } of p.explanations) {
        for (const line of plain(content).split('\n')) expect(line.length).toBeLessThanOrEqual(55);
      }
      // The last line is a full sentence with the answer in it, not a bare calculation
      const last = plain(p.explanations.at(-1)?.content ?? '')
        .split('\n')
        .at(-1);
      expect(last).toMatch(/요\.$/);
      expect(numbers(last ?? '')).toContain(Number(p.correctAnswer));
    } catch (e) {
      throw new Error(`${p.subtopic}: ${JSON.stringify(p.explanations)}\n${e}`);
    }
  }
});

test('judging equations shows both sides of every choice', () => {
  let judged = 0;
  for (let i = 0; i < 1500; i++) {
    const p = generateRelationsProblem(i % 2 ? 'easy' : 'hard');
    if (p.subtopic !== '옳은 식인지 판단하기') continue;
    judged++;
    const options = plain(p.question)
      .split('\n')
      .slice(1)
      .map((l) => l.slice(2));
    const lines = stepOf(p, '양쪽의 크기 비교하기').split('\n');
    expect(lines).toHaveLength(3);
    lines.forEach((line, k) => {
      const [left, right] = options[k].split(' = ');
      expect(line.startsWith(`${'①②③'[k]} 왼쪽 ${left}`)).toBe(true);
      expect(line).toContain(`오른쪽 ${right}`);
      // Each side is worked out, and the line says whether the two results are the same
      for (const e of equationsOf(line)) expect(holds(e)).toBe(true);
      expect(numbers(line.split('오른쪽')[0]).at(-1)).toBe(value(left));
      expect(numbers(line).at(-1)).toBe(value(right));
      expect(line.endsWith(holds(options[k]) ? '같아요.' : '달라요.')).toBe(true);
    });
  }
  expect(judged).toBeGreaterThan(100);
});

test('every stage keeps the squares of the one before and has no square twice', () => {
  const pictures = new Map<string, Cell[][]>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < 1000; i++) {
      const { visual, question } = generateRelationsProblem(difficulty);
      if (visual?.kind !== 'shape-pattern') continue;
      pictures.set(JSON.stringify(visual.stages), visual.stages);
      // The fifth stage is drawn as "?" exactly when the question is about it
      expect(visual.stages.length === 5).toBe(question.includes('다섯째'));
      expect(visual.stages[4] ?? []).toEqual([]);
    }
  }
  for (const rule of Object.values(SHAPES)) {
    const stages = [1, 2, 3, 4, 5, 6].map(rule);
    pictures.set(JSON.stringify(stages), stages);
  }
  expect(pictures.size).toBeGreaterThan(15);
  for (const stages of pictures.values()) {
    const sets = stages.filter((s) => s.length > 0).map((s) => new Set(s.map(String)));
    sets.forEach((set, i) => {
      expect(set.size).toBe(stages[i].length);
      if (i > 0) for (const cell of sets[i - 1]) expect(set.has(cell)).toBe(true);
    });
  }
});

test('the picture draws every square alike and colors new ones on request', () => {
  const stages = [1, 2, 3, 4].map(SHAPES.stairs);
  const draw = (props: object) =>
    renderToStaticMarkup(
      createElement(ShapePatternDiagram, { kind: 'shape-pattern', stages, ...props }),
    );
  const rects = (html: string) => html.match(/<rect [^>]*>/g) ?? [];
  const quiz = draw({ stages: [...stages, []] });
  expect(rects(quiz)).toHaveLength(1 + 3 + 6 + 10);
  expect(new Set(rects(quiz).map((r) => r.replace(/ [xy]="[^"]*"/g, ''))).size).toBe(1);
  expect(quiz).toContain('첫째 1개, 둘째 3개, 셋째 6개, 넷째 10개, 다섯째 물음표');
  expect(quiz).toContain('>?<');

  const lab = rects(draw({ showNew: true }));
  const fills = lab.map((r) => r.match(/fill="([^"]+)"/)?.[1]);
  // Stage 1 has nothing before it; the others add 2, 3 and 4 squares
  expect(fills.filter((f) => f === '#fbbf24')).toHaveLength(2 + 3 + 4);
  // Only the color differs, not the size or the line
  expect(new Set(lab.map((r) => r.replace(/ (x|y|fill)="[^"]*"/g, ''))).size).toBe(1);
});

test('the lab shows both activities', async () => {
  const { RelationsLab } = await importLabs(() => import('../../components/Lab/RelationsLab'));
  const html = renderToStaticMarkup(createElement(RelationsLab));
  expect(html).toContain('저울의 왼쪽은 12 + 8, 오른쪽은 10 + 8. 왼쪽으로 기울었어요.');
  expect(html).toContain('왼쪽 12 + 8 = 20, 오른쪽 10 + 8 = 18');
  expect(html).toContain('사각형으로 만든 모양의 배열: 첫째 1개, 둘째 3개, 셋째 5개');
  expect(html).not.toMatch(/NaN|undefined/);

  // The concept card comes before the activities and speaks of the calculation chosen in the first one
  const seen = html.replace(/<[^>]+>/g, '').replaceAll('\u2060', '');
  expect(seen.indexOf('핵심 개념')).toBeGreaterThan(0);
  expect(seen.indexOf('핵심 개념')).toBeLessThan(seen.indexOf('1. 양쪽의 크기가 같을까요?'));
  expect(seen).toContain('덧셈에서는 한 수가 커진 만큼 다른 수가 작아지면 더한 값이 같아요.');
  const [example] = equationsOf(seen.slice(seen.indexOf('핵심 개념'), seen.indexOf('값을 바꿔요')));
  expect(example).toBe('12 + 8 = 10 + 10');
  expect(holds(example)).toBe(true);
  // The shapes are counted in squares, the word the problems use
  expect(seen).toContain('셋째 모양은 둘째 모양보다 사각형이 2개 많아요.');
  expect(seen).not.toMatch(/\d칸/);
});
