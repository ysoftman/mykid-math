import { expect, test } from 'bun:test';
import type { Difficulty } from '../../types/math';
import { KID_CALL } from '../profile';
import { generateMixedOpsProblem, ruleText, solve } from './mixedOps';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 500;
const EXPR = /^[\d ()+\-×÷]+$/;
const CALC_SUBTOPICS: Record<string, RegExp> = {
  '덧셈과 뺄셈이 섞인 식': /^[+-]+$/,
  '곱셈과 나눗셈이 섞인 식': /^[×÷]+$/,
  '덧셈, 뺄셈, 곱셈이 섞인 식': /^(?=.*[+-])(?=.*×)[-+×]+$/,
  '덧셈, 뺄셈, 나눗셈이 섞인 식': /^(?=.*[+-])(?=.*÷)[-+÷]+$/,
  '덧셈, 뺄셈, 곱셈, 나눗셈이 섞인 식': /^(?=.*\+)(?=.*-)(?=.*×)(?=.*÷)/,
};
const OTHER_SUBTOPICS = [
  '혼합 계산 문장제',
  '( )가 있는 식과 없는 식 비교',
  '가장 먼저 계산할 부분 찾기',
];

// Independent of the generator's own stepper: JavaScript decides the order of operations
const calc = (expr: string): number => {
  expect(expr).toMatch(EXPR);
  return new Function(`return ${expr.replace(/×/g, '*').replace(/÷/g, '/')}`)();
};
const operators = (expr: string) => (expr.match(/[-+×÷]/g) ?? []).join('');
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b);

test('solve follows brackets, then × ÷, then + - from the left', () => {
  expect(solve('20 - (3 + 4) × 2')?.map((s) => s.value)).toEqual([7, 14, 6]);
  expect(solve('24 ÷ 4 × 3 - 2 + 5')?.map((s) => s.part)).toEqual([
    '24 ÷ 4',
    '6 × 3',
    '18 - 2',
    '16 + 5',
  ]);
  expect(solve('7 - 9 + 5')).toBeNull();
  expect(solve('10 ÷ 4 + 2')).toBeNull();
});

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  let withBrackets = 0;
  for (let i = 0; i < RUNS; i++) {
    const p = generateMixedOpsProblem(difficulty);
    seen.add(p.subtopic);
    const answer = p.correctAnswer as number;
    const contents = p.explanations.map((e) => e.content);
    const texts = [p.question, p.hint, ...contents];
    expect(p.topicId).toBe('mixedOps');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(Number.isInteger(answer) && answer > 0).toBe(true);

    for (const text of texts) {
      // No decimals, no negative numbers (a minus must sit between two operands), nothing above 100
      expect(text).not.toMatch(/\d\.\d/);
      expect(text).not.toMatch(/(?<![\d)] )-\s?\d/);
      expect(Math.max(0, ...numbers(text))).toBeLessThanOrEqual(100);
    }
    // Every "a = b = c" in the solution must hold, with natural numbers on each side.
    // A long one is written down the page, each line after the first starting with "=".
    for (const line of contents.flatMap((c) => c.replace(/\n= /g, ' = ').split('\n'))) {
      expect(line).not.toStartWith('=');
      if (!line.includes(' = ')) continue;
      const values = line.split(' = ').map(calc);
      expect(new Set(values).size).toBe(1);
      expect(Number.isInteger(values[0]) && values[0] >= 0).toBe(true);
    }
    // Short enough to read in one go, and never in the stiff 합니다 style
    for (const line of contents.flatMap((c) => c.split('\n'))) {
      expect(line.length).toBeLessThanOrEqual(48);
    }
    expect([p.hint, ...contents].join(' ')).not.toMatch(/입니다|습니다|이므로/);

    const lines = p.question.split('\n');
    let expr: string;
    if (p.subtopic in CALC_SUBTOPICS) {
      expr = p.question.split(':  ')[1];
      expect(operators(expr)).toMatch(CALC_SUBTOPICS[p.subtopic]);
      expect(calc(expr)).toBe(answer);
      expect(p.explanations).toHaveLength(operators(expr).length);
      expect(contents[contents.length - 1]).toEndWith(` = ${answer}`);
    } else if (p.subtopic === '혼합 계산 문장제') {
      expr = contents[0].split('\n')[1];
      expect(calc(expr)).toBe(answer);
      // The expression uses exactly the numbers given in the story
      expect(numbers(expr)).toEqual(numbers(p.question));
      expect(contents[contents.length - 1]).toMatch(new RegExp(`^${answer}[가-힣]+$`));
    } else if (p.subtopic === '( )가 있는 식과 없는 식 비교') {
      const [, plain, bracketed] =
        p.question.match(/^두 식 (.+)[와과] (.+)의 계산 결과의 차/) ?? [];
      expr = bracketed;
      expect(expr).toContain('(');
      expect(plain).toBe(expr.replace(/[()]/g, ''));
      expect(Math.abs(calc(expr) - calc(plain))).toBe(answer);
    } else {
      expect(p.subtopic).toBe('가장 먼저 계산할 부분 찾기');
      expr = lines[1];
      const choices = lines.slice(2).map((l) => l.slice(2));
      expect(lines.slice(2).map((l) => l[0])).toEqual([...'①②③④'.slice(0, choices.length)]);
      expect(choices).toHaveLength(operators(expr).length);
      expect(new Set(choices).size).toBe(choices.length);
      const scope = expr.match(/\(([^()]+)\)/)?.[1] ?? expr;
      const first = (scope.match(/\d+ [×÷] \d+/) ?? scope.match(/\d+ [+-] \d+/))?.[0];
      expect(choices[answer - 1]).toBe(first as string);
      expect(contents[contents.length - 1]).toBe(`${answer}번`);
    }

    // easy: two operations; medium: three or more, or brackets; hard: three or more
    const count = operators(expr).length;
    if (difficulty === 'easy') expect(count).toBe(2);
    else if (difficulty === 'hard') expect(count).toBeGreaterThanOrEqual(3);
    else expect(count >= 3 || expr.includes('(')).toBe(true);
    if (expr.includes('(')) withBrackets++;
  }

  const expected = [...Object.keys(CALC_SUBTOPICS), ...OTHER_SUBTOPICS].filter(
    (s) => difficulty !== 'easy' || s !== '덧셈, 뺄셈, 곱셈, 나눗셈이 섞인 식',
  );
  expect([...seen].sort()).toEqual(expected.sort());
  expect(withBrackets).toBeGreaterThan(0);
  expect(withBrackets).toBeLessThan(RUNS);
});

test.each(DIFFICULTIES)('%s first-step questions have only one place to start', (difficulty) => {
  const seen = new Set<string>();
  for (let i = 0; i < 4000; i++) {
    const p = generateMixedOpsProblem(difficulty);
    if (p.subtopic !== '가장 먼저 계산할 부분 찾기') continue;
    const [, expr, ...choices] = p.question.split('\n');
    seen.add(expr);
    // Brackets around a part make it go first; in 9 × 3 + 9 × 7 or 20 + 5 - 3 two parts keep the result
    const starts = [...expr.matchAll(/\b(?=(\d+ [-+×÷] \d+))/g)].filter(({ index, 1: part }) => {
      const value = calc(part);
      if (!Number.isInteger(value) || value < 0) return false;
      const end = index + part.length;
      return calc(`${expr.slice(0, index)}(${part})${expr.slice(end)}`) === calc(expr);
    });
    expect(`${expr}: ${starts.map((m) => m[1]).join(', ')}`).toBe(
      `${expr}: ${choices[Number(p.correctAnswer) - 1].slice(2)}`,
    );
  }
  expect(seen.size).toBeGreaterThan(200);
});

test('the class story uses the size of a real class', () => {
  let stories = 0;
  for (let i = 0; i < 4000; i++) {
    const { question } = generateMixedOpsProblem('hard');
    if (!question.includes('결석')) continue;
    stories++;
    const size = Number(question.match(/^한 반에 (\d+)명씩/)?.[1]);
    expect(size).toBeGreaterThanOrEqual(15);
    expect(size).toBeLessThanOrEqual(30);
  }
  expect(stories).toBeGreaterThan(0);
});

// Each ( ) is worked out first and leaves one number behind
const afterBrackets = (expr: string) => operators(expr.replace(/\([^()]+\)/g, '0'));

test.each(DIFFICULTIES)('%s hints name only the rules the expression needs', (difficulty) => {
  const hints = new Set<string>();
  for (let i = 0; i < RUNS * 4; i++) {
    const p = generateMixedOpsProblem(difficulty);
    if (!(p.subtopic in CALC_SUBTOPICS)) continue;
    const expr = p.question.split(':  ')[1];
    const left = afterBrackets(expr);
    const mulDiv = left.replace(/[+-]/g, '').length;
    const addSub = left.length - mulDiv;
    const mixed = mulDiv > 0 && addSub > 0;
    hints.add(p.hint);
    // 10 ÷ (7 - 2) has a ÷ and a -, yet nothing in it goes "before + and -"
    expect(`${expr}: ${p.hint.includes('( ) 안을 가장 먼저')}`).toBe(
      `${expr}: ${expr.includes('(')}`,
    );
    expect(`${expr}: ${p.hint.includes('덧셈과 뺄셈보다 먼저')}`).toBe(`${expr}: ${mixed}`);
    // 4 × 9 ÷ 2 inside a longer expression: × and ÷ still go from the left
    expect(`${expr}: ${p.hint.includes('곱셈과 나눗셈끼리는 앞에서부터')}`).toBe(
      `${expr}: ${mixed && /[×÷]{2}/.test(left)}`,
    );
    // Left to right is a rule only while two or more operations of the same rank wait
    const inOrder = mixed ? addSub > 1 : left.length > 1;
    const only = left.includes('+') || left.includes('-') ? '덧셈과 뺄셈만' : '곱셈과 나눗셈만';
    expect(`${expr}: ${/만 (있는 식은|남으면) 앞에서부터 차례로/.test(p.hint)}`).toBe(
      `${expr}: ${inOrder}`,
    );
    if (inOrder && !mixed) expect(p.hint).toContain(only);
    // The first step that uses a rule says it, and no rule is said twice
    const said = p.explanations
      .flatMap((e) => e.content.split('\n'))
      .filter((l) => l.endsWith('.'));
    expect(said.join(' ')).toBe(p.hint);
    expect(new Set(said).size).toBe(said.length);
  }
  expect(hints.size).toBeGreaterThanOrEqual(difficulty === 'easy' ? 4 : 5);
});

test('ruleText names the two operations that are left', () => {
  const [first, second] = solve('20 - 6 + 3 - 2') ?? [];
  expect(ruleText(first)).toBe('덧셈과 뺄셈만 있는 식은 앞에서부터 차례로 계산해요.');
  expect(ruleText(second, false)).toBe('덧셈과 뺄셈만 남으면 앞에서부터 차례로 계산해요.');
  expect(ruleText((solve('24 ÷ 4 × 3') ?? [])[0])).toBe(
    '곱셈과 나눗셈만 있는 식은 앞에서부터 차례로 계산해요.',
  );
  expect(ruleText((solve('20 - (3 + 4) × 2') ?? [])[0])).toBe(
    '( )가 있으면 ( ) 안을 가장 먼저 계산해요.',
  );
  expect(ruleText((solve('20 - 7 × 2') ?? [])[0])).toBe(
    '곱셈과 나눗셈은 덧셈과 뺄셈보다 먼저 계산해요.',
  );
});

test.each(DIFFICULTIES)(
  '%s stories hint at the first step and write ( ) only where needed',
  (difficulty) => {
    const stories = new Set<string>();
    for (let i = 0; i < RUNS * 2; i++) {
      const p = generateMixedOpsProblem(difficulty);
      if (p.subtopic !== '혼합 계산 문장제') continue;
      const [words, expr, note] = p.explanations[0].content.split('\n');
      stories.add(words);
      // The hint leaves the numbers and the finished expression to the child
      expect(p.hint).not.toMatch(/\d|[×÷]| [-+] /);
      expect(p.hint).toMatch(/(보세요|해요|빼요|묶어요)\.$/);
      expect(p.hint.includes('( )로 묶어요')).toBe(expr.includes('('));
      // In this unit ( ) means "work this out first", so the words use them exactly as the numbers do
      const shape = (text: string) => text.replace(/[^()+\-×÷]/g, '');
      expect(shape(words)).toBe(shape(expr));
      expect(note ?? '').toBe(expr.includes('(') ? '먼저 계산할 부분을 ( )로 묶었어요.' : '');
      // Whoever is named afterwards is one of the people who shared
      if (p.question.includes(KID_CALL)) expect(p.question).toContain(`그중 한 명인 ${KID_CALL}는`);
      expect(p.question).toMatch(/(인가요|되나요)\?$/);
    }
    expect(stories.size).toBe(4);
  },
);

test.each(DIFFICULTIES)('%s comparisons say where each expression starts', (difficulty) => {
  let stacked = 0;
  for (let i = 0; i < RUNS * 2; i++) {
    const p = generateMixedOpsProblem(difficulty);
    if (p.subtopic !== '( )가 있는 식과 없는 식 비교') continue;
    const [, plain, bracketed] = p.question.match(/^두 식 (.+)[와과] (.+)의 계산 결과의 차/) ?? [];
    const [first, second, third] = p.explanations.map((e) => e.content.split('\n'));
    const start = (expr: string) => (solve(expr) ?? [])[0];
    expect(first[0]).toStartWith('( )가 없으면 ');
    expect(first[0]).toContain(
      start(plain).rule === 'left' ? '앞에서부터 차례로' : `${start(plain).part}부터`,
    );
    expect(second[0]).toBe(`( )가 있으면 ( ) 안의 ${start(bracketed).part}부터 계산해요.`);
    // The whole calculation follows, down the page once it has three or more steps
    for (const [lines, expr] of [
      [first, plain],
      [second, bracketed],
    ] as const) {
      const count = operators(expr).length;
      if (count > 2) {
        stacked++;
        expect(lines).toHaveLength(count + 2);
        expect(lines[1]).toBe(expr);
        for (const line of lines.slice(2)) expect(calc(line.replace(/^= /, ''))).toBe(calc(expr));
      } else {
        expect(lines).toHaveLength(2);
        expect(lines[1]).toStartWith(`${expr} = `);
      }
    }
    const [big, small] = [calc(plain), calc(bracketed)].sort((a, b) => b - a);
    expect(third[1]).toBe(`${big} - ${small} = ${p.correctAnswer}`);
    expect(third[2]).toContain(`${p.correctAnswer}만큼`);
  }
  expect(stacked > 0).toBe(difficulty !== 'easy');
});
