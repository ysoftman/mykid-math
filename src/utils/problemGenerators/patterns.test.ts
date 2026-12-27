import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { importLabs } from '../testHelpers';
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

// The answer of a sentence problem, worked out from the sentence alone
function solveSentence(question: string): number {
  const n = (re: RegExp) => Number(question.match(re)?.[1]);
  if (question.includes('통나무')) {
    return question.includes('몇 도막') ? n(/(\d+)번 자르면 몇/) + 1 : n(/(\d+)도막으로/) - 1;
  }
  if (question.includes('시각')) {
    const ahead = n(/(\d+)시간 (?:빠|느)/) * (question.includes('빠릅니다') ? 1 : -1);
    const given = n(/오후 (\d+)시일 때/);
    return question.includes('서울은 오후 몇 시') ? given - ahead : given + ahead;
  }
  if (question.includes('살 많습니다')) {
    const older = n(/(\d+)살 많/);
    const given = n(/(\d+)살일 때/);
    return question.includes('동생은 몇 살') ? given - older : given + older;
  }
  // So many for each one: "한 봉지에 10개씩", "한 대에는 바퀴가 4개"
  const [fact, ask] = question.split(/(?<=니다\.) /);
  const each = Number(fact.match(/\d+/)?.[0]);
  const given = Number(ask.match(/\d+/)?.[0]);
  return /모두 몇|간 거리는 몇/.test(ask) ? given * each : given / each;
}

test('sentence problems are answered by what the sentence says', () => {
  const seen = new Set<string>();
  each((p) => {
    if (p.subtopic !== '생활 속 대응 관계') return;
    seen.add(p.question);
    expect(`${p.question} → ${solveSentence(p.question)}`).toBe(
      `${p.question} → ${p.correctAnswer}`,
    );
  });
  expect(seen.size).toBeGreaterThan(100);
});

test('a hidden first-row number is found from the other row, not from its own row', () => {
  const lastOfOne = new Set<number>();
  for (let i = 0; i < RUNS * 4; i++) {
    const p = generatePatternsProblem('medium');
    if (p.subtopic !== '대응표 채우기') continue;
    const table = parseTable(p.question);
    const xs = table?.xs ?? [];
    const blank = xs.indexOf(null);
    expect(blank).toBeGreaterThan(0);
    const full = xs.map((x) => x ?? (p.correctAnswer as number));
    const gaps = full.slice(1).map((x, k) => x - full[k]);
    // The first row goes up by uneven steps, so counting on does not give the number
    expect(gaps.every((g) => g >= 1)).toBe(true);
    expect(new Set(gaps).size).toBeGreaterThan(1);
    // The three numbers left do not look like an even run either: "1, 3, ?, 7" would suggest 5
    const [a, b, c] = [0, 1, 2, 3].filter((k) => k !== blank);
    expect((full[b] - full[a]) * (c - b)).not.toBe((full[c] - full[b]) * (b - a));
    if (blank === 3 && full[0] === 1) lastOfOne.add(p.correctAnswer as number);
  }
  // It used to be 7 whenever the first row started at 1 and hid its last number
  expect(lastOfOne.size).toBeGreaterThan(1);
});

test('explanations and hints are told in plain 해요체, one idea at a time', () => {
  each((p) => {
    const texts = [p.hint, ...p.explanations.map((e) => e.content)];
    for (const text of texts) expect(text).not.toMatch(/니다|이므로|므로/);
    p.explanations.forEach(({ title, content }, i) => {
      // Short lines: a step is told in lines a child can read at a glance
      for (const line of content.split('\n')) expect(line.length).toBeLessThanOrEqual(55);
      // Working backwards says in words which calculation undoes the rule, after the number is put in
      if (title.endsWith('거꾸로 계산하기')) {
        expect(content).toMatch(/^[^\n]*(나눠요|빼요|더해요)\.\n\d/);
        expect(p.explanations[i - 1].title).toMatch(/식에 수 넣기$/);
      }
    });
  });
});

test('a rule with two calculations is found from the table in two steps', () => {
  let found = 0;
  each((p) => {
    const table = parseTable(p.question);
    if (!table || table.m === 1 || table.c === 0) return;
    found++;
    const { known, m, c } = table;
    const [grow, compare] = p.explanations;
    expect(grow.title).toBe('1단계: 늘어나는 수 찾기');
    expect(grow.content).toContain(`${known.map(([, y]) => y).join(', ')}`);
    expect(grow.content).toContain(`${m}씩 커져요`);
    expect(compare.title).toBe('2단계: 곱한 수와 비교하기');
    expect(compare.content).toContain(`${known.map(([x]) => x * m).join(', ')}`);
    expect(compare.content).toContain(`이보다 항상 ${c}만큼 커요`);
    expect(p.explanations[2].content).toContain(`× ${m} + ${c}`);
  });
  expect(found).toBeGreaterThan(RUNS / 2);
});

test('the lab opens with the concept card and an example of the scene shown', async () => {
  const { PatternsLab } = await importLabs(() => import('../../components/Lab/PatternsLab'));
  const html = renderToStaticMarkup(createElement(PatternsLab));
  const seen = html.replace(/<[^>]+>/g, '').replaceAll('\u2060', '');
  expect(seen.indexOf('핵심 개념')).toBeGreaterThan(0);
  expect(seen.indexOf('핵심 개념')).toBeLessThan(seen.indexOf('자동차와 바퀴'));
  expect(seen).toContain('관계를 대응 관계라고 해요.');
  // The example is the table and the formula of the first scene
  expect(seen).toContain('자동차 수 1, 2, 3 → 바퀴 수 4, 8, 12: △ = □ × 4');
  expect(seen).toContain('3 × 4 = 12');
  expect(html).not.toMatch(/NaN|undefined/);
});
