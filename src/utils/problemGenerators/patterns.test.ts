import { expect, test } from 'bun:test';
import type { Difficulty, Problem } from '../../types/math';
import { generatePatternsProblem } from './patterns';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 500;

const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: ['대응표 채우기', '대응 관계 찾기', '생활 속 대응 관계'],
  medium: [
    '대응표 채우기',
    '대응 관계를 식으로 나타내기',
    '식을 이용해 값 구하기',
    '생활 속 대응 관계',
  ],
  hard: ['배열 규칙', '대응 관계를 식으로 나타내기', '식을 이용해 값 구하기'],
};

function each(check: (p: Problem, difficulty: Difficulty) => void) {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) check(generatePatternsProblem(difficulty), difficulty);
  }
}

// "7 × 4 + 1" with × and ÷ before + and -
function evaluate(expr: string): number {
  const tokens = expr.split(' ');
  const terms = [Number(tokens[0])];
  const signs = [1];
  for (let i = 1; i < tokens.length; i += 2) {
    const n = Number(tokens[i + 1]);
    const last = terms.length - 1;
    if (tokens[i] === '×') terms[last] *= n;
    else if (tokens[i] === '÷') terms[last] /= n;
    else {
      terms.push(n);
      signs.push(tokens[i] === '+' ? 1 : -1);
    }
  }
  return terms.reduce((sum, t, i) => sum + signs[i] * t, 0);
}

// The table sentence in the question: "자동차 수가 1, 2, 3, 4대일 때 바퀴 수는 차례로 4, 8, 12, ?개입니다."
function parseTable(question: string) {
  const list = '([\\d?]+(?:, [\\d?]+){3})';
  const found = question.match(new RegExp(`${list}[^\\d?,]*일 때 [^\\d?]*차례로 ${list}`));
  const rows = (found?.slice(1) ?? []).map((row) =>
    row.split(', ').map((v) => (v === '?' ? null : Number(v))),
  );
  if (rows.length === 0) return null;
  expect(rows).toHaveLength(2);
  const [xs, ys] = rows;
  expect(xs).toHaveLength(ys.length);
  // Fit y = x × m + c through two complete pairs, then every complete pair must agree
  const known = xs.flatMap((x, i) => {
    const y = ys[i];
    return x !== null && y !== null ? [[x, y]] : [];
  });
  expect(known.length).toBeGreaterThanOrEqual(3);
  const m = (known[1][1] - known[0][1]) / (known[1][0] - known[0][0]);
  const c = known[0][1] - known[0][0] * m;
  expect(Number.isInteger(m) && m >= 1).toBe(true);
  for (const [x, y] of known) expect(x * m + c).toBe(y);
  return { xs, ys, known, m, c };
}

// "△ = □ × 4", "□ = △ - 3", "△ = □ × 2 + 1" as a check on one (□, △) pair
function holds(formula: string, x: number, y: number): boolean {
  const [left, right] = formula.split(' = ');
  const value = { '□': x, '△': y };
  const other = left === '△' ? '□' : '△';
  expect(right.startsWith(other)).toBe(true);
  return evaluate(right.replace(other, String(value[other]))) === value[left as '□' | '△'];
}

test('every difficulty produces all of its subtopics and nothing else', () => {
  for (const difficulty of DIFFICULTIES) {
    const seen = new Set<string>();
    for (let i = 0; i < RUNS; i++) seen.add(generatePatternsProblem(difficulty).subtopic);
    expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  }
});

test('answers are natural numbers and the text is complete', () => {
  each((p, difficulty) => {
    expect(p.topicId).toBe('patterns');
    expect(p.difficulty).toBe(difficulty);
    expect(p.answerType).toBe('number');
    expect(Number.isInteger(p.correctAnswer)).toBe(true);
    expect(p.correctAnswer as number).toBeGreaterThan(0);
    expect(p.question).not.toContain('\n');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity|-\d|\d\.\d/);
    // Every number shown is a natural number small enough for mental math
    for (const n of p.question.match(/\d+/g) ?? []) expect(Number(n)).toBeLessThanOrEqual(200);
  });
});

test('table values follow one rule and that rule gives the answer', () => {
  let tables = 0;
  each((p) => {
    const table = parseTable(p.question);
    if (!table) {
      expect(['식을 이용해 값 구하기', '생활 속 대응 관계']).toContain(p.subtopic);
      return;
    }
    tables++;
    const { xs, ys, known, m, c } = table;
    const answer = p.correctAnswer as number;
    if (p.subtopic === '대응표 채우기') {
      const blank = xs.indexOf(null) >= 0 ? xs.indexOf(null) : ys.indexOf(null);
      expect(known).toHaveLength(3);
      const x = xs[blank] ?? answer;
      const y = ys[blank] ?? answer;
      expect(x * m + c).toBe(y);
      // easy hides a value of the second row under consecutive first-row values
      if (p.difficulty === 'easy') {
        expect(ys[blank]).toBeNull();
        expect(m === 1 || c === 0).toBe(true);
        expect(c).toBeGreaterThanOrEqual(0);
      } else {
        expect(xs[blank]).toBeNull();
      }
    } else if (p.subtopic === '대응 관계 찾기') {
      expect(known).toHaveLength(4);
      expect(m === 1 || c === 0).toBe(true);
      expect(answer).toBe(c === 0 ? m : c);
      expect(p.question).toContain(c === 0 ? '몇 배' : '차는');
    } else if (p.subtopic === '배열 규칙') {
      expect(known).toHaveLength(4);
      expect(m > 1 && c > 0).toBe(true);
      // The last line asks for the value at a far position, or for the position of a value
      const asked = Number(p.question.split('입니다. ').at(-1)?.match(/\d+/)?.[0]);
      expect([asked * m + c, (asked - c) / m]).toContain(answer);
      expect(Math.max(asked, answer)).toBeGreaterThan(Math.max(...known.map(([, y]) => y)));
    } else {
      expect(p.subtopic).toBe('대응 관계를 식으로 나타내기');
      const options = (p.question.match(/[①②③④] [^,①②③④]+/g) ?? []).map((o) => o.slice(2));
      expect(options).toHaveLength(4);
      expect(new Set(options).size).toBe(4);
      // Only the answer fits every pair, so no other choice says the same thing in another form
      const fits = options.map((o) => known.every(([x, y]) => holds(o, x, y)));
      expect(fits.filter(Boolean)).toHaveLength(1);
      expect(fits.indexOf(true) + 1).toBe(answer);
      // No two choices mean the same: rewritten as "△ = ...", all four differ
      const flip = { '×': '÷', '÷': '×', '+': '-', '-': '+' } as Record<string, string>;
      const canonical = options.map((o) =>
        o.startsWith('△')
          ? o
          : o.replace(/^□ = △ (.) (\d+)$/, (_, op, k) => `△ = □ ${flip[op]} ${k}`),
      );
      for (const o of canonical) expect(o).toMatch(/^△ = □/);
      expect(new Set(canonical).size).toBe(4);
    }
  });
  expect(tables).toBeGreaterThan(RUNS);
});

test('a formula in the question gives the answer in both directions', () => {
  let forward = 0;
  let backward = 0;
  each((p) => {
    if (p.subtopic !== '식을 이용해 값 구하기') return;
    const formula = p.question.match(/△ = □[^입]*/)?.[0] ?? '';
    const [, symbol, given] = p.question.match(/([□△])가 (\d+)일 때/) ?? [];
    const answer = p.correctAnswer as number;
    if (symbol === '□') {
      forward++;
      expect(holds(formula, Number(given), answer)).toBe(true);
    } else {
      backward++;
      expect(symbol).toBe('△');
      expect(holds(formula, answer, Number(given))).toBe(true);
    }
    // hard uses two-step rules such as □ × 2 + 1
    expect(/× \d+ [+-] \d+/.test(formula)).toBe(p.difficulty === 'hard');
  });
  expect(forward).toBeGreaterThan(0);
  expect(backward).toBeGreaterThan(0);
});

test('explanations calculate correctly and end at the answer', () => {
  // A purely numeric equation; "□ × 2 + 1 = 21" is skipped because its left side starts with a symbol
  const equation = /(?<![×÷+-] )(?<!\d)(\d+(?: [×÷+-] \d+)+) = (\d+)/g;
  each((p) => {
    const text = p.explanations.map((e) => e.content).join('\n');
    const equations = [...text.matchAll(equation)];
    expect(equations.length).toBeGreaterThan(0);
    for (const [, left, right] of equations) expect(evaluate(left)).toBe(Number(right));
    const answer = p.correctAnswer as number;
    expect(p.explanations.at(-1)?.title).toBe('답');
    expect(p.explanations.at(-1)?.content).toMatch(new RegExp(`(^|[^\\d])${answer}([^\\d]|$)`));
    if (['대응 관계 찾기', '대응 관계를 식으로 나타내기'].includes(p.subtopic)) return;
    expect(Number(equations.at(-1)?.[2])).toBe(answer);
    // Sentence problems start the calculation from the number the question gives
    if (p.subtopic === '생활 속 대응 관계') {
      expect(p.question.match(/\d+/g) ?? []).toContain(equations[0][1].split(' ')[0]);
    }
  });
});
