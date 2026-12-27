import { expect, test } from 'bun:test';
import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FractionBarsDiagram } from '../../components/Quiz/FractionBarsDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { gcd } from '../mathHelpers';
import { importLabs } from '../testHelpers';
import { fractionBars, generateFractionAddProblem, mixedText } from './fractionAdd';

type Visual = Extract<ProblemVisual, { kind: 'fraction-bars' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 3000;
const NOTE = ' (1보다 크면 가분수로)';
const MISTAKE = '분수 계산 실수 바로잡기';
const PICTURE = '띠 그림을 보고 계산하기';
const STORY = '분수의 덧셈과 뺄셈 활용';
const CHOICE = '바르게 계산한 분수식 고르기';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '1을 두 분수로 가르기',
    '모아서 1 만들기',
    '분모가 같은 진분수의 덧셈',
    '분모가 같은 진분수의 뺄셈',
    '1에서 진분수 빼기',
    MISTAKE,
    PICTURE,
    STORY,
  ],
  medium: [
    '모아서 1 만들기',
    '분모가 같은 진분수의 덧셈',
    '자연수에서 진분수 빼기',
    '분모가 같은 대분수의 덧셈',
    '분모가 같은 대분수의 뺄셈',
    MISTAKE,
    PICTURE,
    STORY,
    CHOICE,
  ],
  hard: [
    '받아올림이 있는 대분수의 덧셈',
    '받아내림이 있는 대분수의 뺄셈',
    '자연수에서 대분수 빼기',
    '대분수와 가분수의 계산',
    '□ 안에 알맞은 분수 구하기',
    '어떤 수를 찾아 바르게 계산하기',
    STORY,
    CHOICE,
  ],
};

const NUMBER = '(?:\\d+[와과] )?\\d+/\\d+|\\d+';
// "2와 3/5" as [2, 3, 5], "3/5" as [0, 3, 5] and "2" as [2, 0, 1]
function parse(text: string): [whole: number, num: number, den: number] {
  const mixed = text.match(/^(?:(\d+)[와과] )?(\d+)\/(\d+)$/);
  return mixed ? [Number(mixed[1] ?? 0), Number(mixed[2]), Number(mixed[3])] : [Number(text), 0, 1];
}
const numbersIn = (text: string) =>
  [...text.matchAll(new RegExp(NUMBER, 'g'))].map((m) => parse(m[0]));
// The one denominator of a question, and every number in it counted in cells of 1/den
function cellsIn(text: string): { den: number; cells: number[] } {
  const numbers = numbersIn(text);
  const dens = new Set(numbers.filter(([, num]) => num > 0).map(([, , den]) => den));
  expect(dens.size).toBe(1);
  const [den] = dens;
  return { den, cells: numbers.map(([whole, num]) => whole * den + num) };
}
const compute = (a: number, op: string, b: number) => (op === '+' ? a + b : a - b);

const barsOf = (p: Problem) => p.visual as Visual;
const total = (visual: Visual, key: 'filled' | 'more' | 'crossed') =>
  visual.bars.reduce((sum, bar) => sum + (bar[key] ?? 0), 0);

// The result in cells of 1/den, worked out again from the question and the picture only
function solve(p: Problem): { den: number; result: number } {
  const body = p.question.replace(NOTE, '');
  if (p.subtopic === PICTURE) {
    const { den } = barsOf(p);
    const [filled, more] = [total(barsOf(p), 'filled'), total(barsOf(p), 'more')];
    const crossed = total(barsOf(p), 'crossed');
    expect(more > 0).toBe(body.includes('노란색'));
    expect(crossed > 0).toBe(body.includes('×표'));
    return { den, result: filled + more - crossed };
  }
  if (p.subtopic === MISTAKE) {
    const [, expr, wrong] = body.match(/^\S+ (.+?[+-].+?)[을를] (\S+?)으?로 잘못/) ?? [];
    const { den, cells } = cellsIn(expr);
    const result = compute(cells[0], expr.includes('+') ? '+' : '-', cells[1]);
    const [whole, num, wrongDen] = parse(wrong);
    expect((whole + num / wrongDen) * den).not.toBeCloseTo(result, 9);
    return { den, result };
  }
  if (p.subtopic === '1을 두 분수로 가르기') {
    const [, a, den, same] = body.match(/가르면 (\d+)\/(\d+)[와과] □\/(\d+)입니다/) ?? [];
    expect(same).toBe(den);
    return { den: Number(den), result: Number(den) - Number(a) };
  }
  const { den, cells } = cellsIn(body.replace('1이 되었습니다', ''));
  const sum = cells.reduce((s, n) => s + n, 0);
  switch (p.subtopic) {
    case '모아서 1 만들기':
      return { den, result: den - sum };
    case '□ 안에 알맞은 분수 구하기': {
      const [first, second] = cells;
      if (/^□ - /.test(body)) return { den, result: first + second };
      return { den, result: /^□ \+ /.test(body) ? second - first : first - second };
    }
    case '어떤 수를 찾아 바르게 계산하기': {
      const [b, seen] = cells;
      return { den, result: body.includes('잘못하여 더했더니') ? seen - b * 2 : seen + b * 2 };
    }
    case STORY: {
      if (body.startsWith('피자')) return { den, result: den - cells[0] };
      if (body.startsWith('물이')) return { den, result: cells[0] - cells[1] - cells[2] };
      if (body.includes('겹쳐서')) return { den, result: cells[0] + cells[1] - cells[2] };
      if (body.includes('어제보다')) return { den, result: cells[0] * 2 + cells[1] };
      return { den, result: /모두|이은/.test(body) ? sum : cells[0] - cells[1] };
    }
  }
  const [, op] = body.match(/\d ([+-]) \d/) ?? [];
  return { den, result: compute(cells[0], op, cells[1]) };
}

function checkChoice(p: Problem) {
  const [ask, ...lines] = p.question.split('\n');
  expect(ask).toBe('바르게 계산한 것은 몇 번인가요?');
  expect(lines.map((line) => line[0])).toEqual(['①', '②', '③']);
  const right = lines.flatMap((line, i) => {
    const [, a, op, b, shown] =
      line.match(new RegExp(`^. (${NUMBER}) ([+-]) (${NUMBER}) = (${NUMBER})$`)) ?? [];
    const { den, cells } = cellsIn(`${a} ${op} ${b}`);
    const [whole, num, shownDen] = parse(shown);
    return Math.abs(whole + num / shownDen - compute(cells[0], op, cells[1]) / den) < 1e-9
      ? [i + 1]
      : [];
  });
  expect(right).toEqual([Number(p.correctAnswer)]);
  // Both wrong lines are explained
  const others = ['①은', '②는', '③은'].filter((_, i) => i + 1 !== p.correctAnswer);
  for (const name of others) expect(p.explanations[0].content).toContain(name);
}

test.each(DIFFICULTIES)('%s answers match an independent calculation', (difficulty) => {
  const counts: Record<string, number> = {};
  const kinds: Record<string, Set<string>> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateFractionAddProblem(difficulty);
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    kinds[p.subtopic] ??= new Set();
    kinds[p.subtopic].add(p.question + JSON.stringify(p.visual ?? ''));
    expect(p.topicId).toBe('fractionAdd');
    expect(p.difficulty).toBe(difficulty);
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');

    if (p.subtopic === CHOICE) {
      checkChoice(p);
      continue;
    }
    expect(p.question).not.toContain('\n');
    const { den, result } = solve(p);
    const why = `${p.subtopic}: ${p.question}`;
    expect(den).toBeGreaterThanOrEqual(3);
    expect(den).toBeLessThanOrEqual(12);
    expect(result).toBeGreaterThan(0);
    expect(Math.floor(result / den)).toBeLessThanOrEqual(5);

    if (p.subtopic === '1을 두 분수로 가르기') {
      expect(p.correctAnswer).toBe(result);
    } else if (/자연수 부분은|분자는/.test(p.question)) {
      // Only a mixed number has both parts, and the numerator is not one that 약분 would change
      expect(result).toBeGreaterThan(den);
      expect(gcd(result, den)).toBe(1);
      expect(p.correctAnswer).toBe(
        p.question.includes('분자는') ? result % den : Math.floor(result / den),
      );
    } else if (result % den === 0) {
      expect([why, p.answerType, p.correctAnswer]).toEqual([why, 'number', result / den]);
      expect(p.question).not.toContain(NOTE);
    } else {
      // The numerators are added over the same denominator and nothing is left to reduce
      expect([why, p.correctAnswer]).toEqual([why, { num: result, den }]);
      expect(gcd(result, den)).toBe(1);
    }

    const last = p.explanations.at(-1)?.content ?? '';
    expect(last.match(/\d+(?:\/\d+)?/g) ?? []).toContain(formatAnswer(p));
    if (result > den && result % den > 0) {
      expect(difficulty).not.toBe('easy');
      expect(last).toContain(mixedText(result, den));
      if (p.answerType === 'fraction') {
        expect(p.question).toContain(NOTE);
        // Both as an improper fraction and as a mixed number
        expect(last).toContain(`${result}/${den}`);
      } else {
        // A part of the mixed number is asked, so the improper fraction would only be in the way
        expect(last).not.toContain(`${result}/${den}`);
      }
    }
    if (difficulty === 'easy') expect(p.question).not.toContain(NOTE);
  }
  expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.25);
  for (const [subtopic, set] of Object.entries(kinds)) {
    expect([subtopic, set.size >= 20]).toEqual([subtopic, true]);
  }
});

// The answer box has one field for a whole number and two for a fraction, so it tells them apart
test('a whole number is the answer now and then, far from half of the time', () => {
  const CAN_BE_WHOLE: Record<Difficulty, string[]> = {
    easy: ['분모가 같은 진분수의 덧셈', '리본 잇기'],
    medium: ['분모가 같은 대분수의 뺄셈', '무게 비교'],
    hard: ['받아올림이 있는 대분수의 덧셈', '대분수와 가분수의 계산'],
  };
  for (const difficulty of DIFFICULTIES) {
    const all: Record<string, number> = {};
    const whole: Record<string, number> = {};
    for (let i = 0; i < RUNS * 10; i++) {
      const p = generateFractionAddProblem(difficulty);
      if (p.subtopic === CHOICE || p.subtopic === '1을 두 분수로 가르기') continue;
      const type = p.context ?? p.subtopic;
      all[type] = (all[type] ?? 0) + 1;
      if (p.answerType === 'number' && !/자연수 부분은|분자는/.test(p.question)) {
        whole[type] = (whole[type] ?? 0) + 1;
      }
    }
    for (const type of Object.keys(all)) {
      const share = (whole[type] ?? 0) / all[type];
      expect([type, share, share < 0.25]).toEqual([type, share, true]);
    }
    for (const type of CAN_BE_WHOLE[difficulty]) {
      const share = (whole[type] ?? 0) / all[type];
      expect([type, share, share > 0.03]).toEqual([type, share, true]);
    }
  }
});

test('regrouping happens exactly where the type says so', () => {
  for (let i = 0; i < RUNS; i++) {
    for (const difficulty of ['medium', 'hard'] as const) {
      const p = generateFractionAddProblem(difficulty);
      if (!/대분수의 (덧셈|뺄셈)/.test(p.subtopic)) continue;
      const { den, cells } = cellsIn(p.question.replace(NOTE, ''));
      const [a, b] = cells.map((n) => n % den);
      const crossing = p.subtopic.includes('덧셈') ? a + b >= den : a < b;
      expect(crossing).toBe(p.subtopic.startsWith('받아'));
    }
  }
});

test('the picture shows the numbers of the question', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionAddProblem(difficulty);
      // Hard is worked out without a picture
      if (difficulty === 'hard') expect(p.visual).toBeUndefined();
      if (!p.visual) continue;
      const visual = barsOf(p);
      for (const { filled, more = 0, crossed = 0 } of visual.bars) {
        expect(filled + more).toBeLessThanOrEqual(visual.den);
        expect(crossed).toBeLessThanOrEqual(filled);
      }
      // Only the last bar may have empty cells
      for (const bar of visual.bars.slice(0, -1)) {
        expect(bar.filled + (bar.more ?? 0)).toBe(visual.den);
      }
      if (p.subtopic === PICTURE) continue;
      const body =
        p.subtopic === MISTAKE
          ? p.question.split(/[을를] \S+ 잘못/)[0]
          : p.question.replace(/1을 두 분수로|1이 되었습니다/, '');
      const { den, cells } = cellsIn(body);
      expect(visual.den).toBe(den);
      expect(total(visual, 'filled')).toBe(cells[0]);
      if (total(visual, 'more')) expect(total(visual, 'more')).toBe(cells[1]);
      if (total(visual, 'crossed')) expect(total(visual, 'crossed')).toBe(cells[1]);
    }
  }
});

test('hints and wording stay within grade 4', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateFractionAddProblem(difficulty);
      const text = [p.subtopic, p.question, p.hint, ...p.explanations.map((e) => e.content)];
      expect(text.join(' ')).not.toMatch(/약분|통분|기약|NaN|undefined/);
      // 0/7 and 7/1 never come up
      expect(text.join(' ')).not.toMatch(/(?<!\d)0\/\d|\/1(?!\d)/);
      if (p.answerType === 'fraction') {
        expect(p.hint).not.toContain(formatAnswer(p));
        // The answer does not already stand in the question
        const given = p.question.match(/(?:\d+[와과] )?\d+\/\d+/g) ?? [];
        const f = p.correctAnswer as { num: number; den: number };
        expect(given).not.toContain(mixedText(f.num, f.den));
      }
    }
  }
});

// ---- what the explanations say ----
const told = (p: Problem) => [p.hint, ...p.explanations.map((e) => e.content)];
const eachProblem = (check: (p: Problem, difficulty: Difficulty) => void) => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) check(generateFractionAddProblem(difficulty), difficulty);
  }
};
// A number of a text as a fraction over one denominator: "2와 3/5" is 13/5, "2" is 2/1
const amount = (text: string) => {
  const [whole, num, den] = parse(text);
  return (whole * den + num) / den;
};
const SIDE = `(?:${NUMBER})(?: [+-] (?:${NUMBER}))*`;
const CHAIN = new RegExp(`${SIDE}(?: = ${SIDE})+`, 'g');
const sideValue = (side: string) => {
  const parts = side.match(new RegExp(`${NUMBER}|[+-]`, 'g')) ?? [];
  let sum = amount(parts[0]);
  for (let i = 1; i < parts.length; i += 2) {
    sum = compute(sum, parts[i], amount(parts[i + 1]));
  }
  return sum;
};
// Every "a + b = c = d" that is not true. An equation with □ in it is a question, not a result.
function falseEquations(text: string): string[] {
  const plain = text
    .replace(new RegExp(`□ [+-] (?:${NUMBER}) = (?:${NUMBER})`, 'g'), ' ; ')
    .replace(new RegExp(`(?:${NUMBER}) - □ = (?:${NUMBER})`, 'g'), ' ; ');
  return [...plain.matchAll(CHAIN)]
    .map(([chain]) => chain)
    .filter((chain) => {
      const [first, ...rest] = chain.split(' = ').map(sideValue);
      return rest.some((value) => Math.abs(value - first) > 1e-9);
    });
}

test('every calculation in a hint or an explanation is true', () => {
  expect(falseEquations('3과 1/5 - 2/5 = 2와 6/5 - 2/5 = 2와 4/5')).toEqual([]);
  expect(falseEquations('2와 7/8 = 16/8 + 7/8 = 22/8')).toHaveLength(1);
  expect(falseEquations('□ + 2 = 5이면 □ = 5 - 2예요.')).toEqual([]);
  eachProblem((p) => {
    for (const text of told(p)) {
      const wrong = falseEquations(text);
      if (wrong.length > 0) throw new Error(`${wrong[0]} in "${text}" (${p.question})`);
    }
  });
});

test('explanations and hints speak plainly, a short line at a time', () => {
  eachProblem((p) => {
    for (const text of told(p)) expect(text).not.toMatch(/입니다|습니다|합니다|됩니다|므로/);
    for (const { content } of p.explanations) {
      for (const line of content.split('\n')) {
        if (line.length > 45) throw new Error(`${line.length} letters: ${line}`);
      }
    }
    expect(p.explanations.length).toBeGreaterThanOrEqual(2);
    expect(p.explanations.length).toBeLessThanOrEqual(5);
  });
});

test('a mixed number becomes an improper fraction one step at a time', () => {
  // The types whose result is first found as a mixed number
  const MIXED_FIRST = [
    '자연수에서 진분수 빼기',
    '분모가 같은 대분수의 덧셈',
    '분모가 같은 대분수의 뺄셈',
    '받아올림이 있는 대분수의 덧셈',
    '받아내림이 있는 대분수의 뺄셈',
    '자연수에서 대분수 빼기',
    '□ 안에 알맞은 분수 구하기',
    '어떤 수를 찾아 바르게 계산하기',
  ];
  const seen = new Set<string>();
  eachProblem((p) => {
    const last = p.explanations.at(-1);
    if (typeof p.correctAnswer === 'number') {
      expect(last?.title).not.toContain('가분수로 나타내기');
      return;
    }
    const { num, den } = p.correctAnswer;
    const [whole, rest] = [Math.floor(num / den), num % den];
    if (last?.title.includes('가분수로 나타내기')) {
      seen.add(p.subtopic);
      expect(whole).toBeGreaterThan(0);
      // "2와 7/8 = 16/8 + 7/8 = 23/8", after why 2 is 16/8
      expect(last.content).toContain(
        `${mixedText(num, den)} = ${whole * den}/${den} + ${rest}/${den} = ${num}/${den}`,
      );
      expect(last.content).toMatch(
        whole === 1
          ? new RegExp(`^자연수 1은 ${den}/${den}[와과] 같아요\\.`)
          : new RegExp(
              `^자연수 ${whole}[은는] ${den}/${den}[이가] ${whole}개라서 ${whole * den}/${den}`,
            ),
      );
    } else if (MIXED_FIRST.includes(p.subtopic)) {
      // Left out only where the result is below 1
      expect([p.question, whole]).toEqual([p.question, 0]);
    }
  });
  for (const subtopic of [...MIXED_FIRST, STORY]) {
    expect([subtopic, seen.has(subtopic)]).toEqual([subtopic, true]);
  }
});

test('borrowing and carrying show where the new numerator comes from', () => {
  let [borrowed, carried] = [0, 0];
  eachProblem((p) => {
    if (p.subtopic === '받아내림이 있는 대분수의 뺄셈') {
      const { den, cells } = cellsIn(p.question.replace(NOTE, '').split('를 계산하여')[0]);
      const [whole, num] = [Math.floor(cells[0] / den), cells[0] % den];
      const [title, content] = [p.explanations[0].title, p.explanations[0].content];
      expect(title).toContain('1을 분수로 바꾸기');
      expect(content).toContain(`자연수 ${whole}에서 1을 꺼내`);
      // 3과 1/5 is 2와 6/5 because 5/5 + 1/5 = 6/5
      expect(content).toContain(`${den}/${den} + ${num}/${den} = ${den + num}/${den}`);
      borrowed++;
    }
    if (p.subtopic === '받아올림이 있는 대분수의 덧셈') {
      const { den, cells } = cellsIn(p.question.replace(NOTE, '').split(/[을를] 계산하여/)[0]);
      const part = (cells[0] % den) + (cells[1] % den);
      const join = p.explanations.find((e) => e.title.includes('자연수와 분수 합치기'));
      expect(join?.content).toMatch(
        part === den
          ? new RegExp(`^${den}/${den}[은는] 1이에요\\.`)
          : new RegExp(
              `^${den}/${den}[이가] 1이니까 ${part}/${den}[은는] 1과 ${part - den}/${den}`,
            ),
      );
      carried++;
    }
  });
  expect(Math.min(borrowed, carried)).toBeGreaterThan(100);
});

test('a story says why it adds or takes away and ends on the answer with its unit', () => {
  const contexts = new Set<string>();
  eachProblem((p) => {
    if (p.subtopic !== STORY) return;
    contexts.add(p.context ?? '');
    const unit = p.question
      .match(/몇 (km|kg|m|L)인가요|몇 (kg) 더/)
      ?.slice(1)
      .find(Boolean);
    const closing = p.explanations.at(-1)?.content.split('\n').at(-1) ?? '';
    const answer = formatAnswer(p);
    if (unit) expect(closing).toContain(`${answer}${unit}`);
    else expect(closing).toContain(`한 판의 ${answer}`);
    // The first step gives the reason before the 식
    const [why, ...rest] = p.explanations[0].content.split('\n');
    expect(why).toMatch(/[가-힣]요\.$/);
    expect(rest.join('\n')).toMatch(/\d [+-] \d/);
  });
  expect(contexts.size).toBe(9);
});

test('a part of a mixed number is named in the last line', () => {
  let asked = 0;
  eachProblem((p) => {
    const part = p.question.match(/대분수로 나타내면 (자연수 부분|분자)[은는]/)?.[1];
    if (!part) return;
    asked++;
    const closing = p.explanations.at(-1)?.content.split('\n').at(-1) ?? '';
    expect(closing).toMatch(
      new RegExp(
        `^대분수 \\d+[와과] \\d+/\\d+의 ${part}[은는] ${p.correctAnswer}(이에요|예요)\\.$`,
      ),
    );
  });
  expect(asked).toBeGreaterThan(100);
});

test('hints open the way without counting or calculating the answer', () => {
  const EXAMPLE: [RegExp, string][] = [
    [/^□ \+ /, '□ + 2 = 5이면 □ = 5 - 2예요.'],
    [/ - □ = /, '5 - □ = 2이면 □ = 5 - 2예요.'],
    [/^□ - /, '□ - 2 = 3이면 □ = 3 + 2예요.'],
  ];
  eachProblem((p) => {
    // Counting the empty cells is the answer itself
    if (p.subtopic === '1을 두 분수로 가르기') expect(p.hint).not.toContain('색칠하지 않은');
    if (p.subtopic === '□ 안에 알맞은 분수 구하기') {
      const example = EXAMPLE.find(([shape]) => shape.test(p.question))?.[1];
      expect(p.hint.startsWith(example as string)).toBe(true);
    }
    if (p.subtopic === '어떤 수를 찾아 바르게 계산하기') {
      // "어떤 수" is written as □ before anything is calculated
      const mistake = p.question.includes('잘못하여 더했더니') ? '+' : '-';
      expect(p.explanations[0].content).toMatch(
        new RegExp(`잘못 계산한 식: □ \\${mistake} \\d+/\\d+ = `),
      );
    }
    if (p.subtopic === CHOICE) {
      // Each wrong line: what went wrong, then the whole right equation
      const lines = p.explanations[0].content.split('\n');
      expect(lines).toHaveLength(4);
      for (const i of [1, 3])
        expect(lines[i]).toMatch(/^바르게 계산하면 .+ [+-] .+ = .+(이에요|예요)\.$/);
      expect(p.explanations[1].content).toContain(`정답은 ${p.correctAnswer}번이에요.`);
    }
  });
});

type Attrs = Record<string, string>;
const draw = (props: Omit<ComponentProps<typeof FractionBarsDiagram>, 'kind'>) => {
  const html = renderToStaticMarkup(
    createElement(FractionBarsDiagram, { kind: 'fraction-bars', ...props }),
  );
  const rects: Attrs[] = [...html.matchAll(/<rect ([^>]*)>/g)].map(([, attrs]) =>
    Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])),
  );
  return { html, rects };
};
// Contrast of two colors as WCAG defines it
const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

test('every cell is the same size with the same visible line, colored or not', () => {
  for (const den of [3, 7, 12]) {
    const { html, rects } = draw({
      den,
      bars: [{ filled: den }, { filled: 2, crossed: 1 }, { filled: 1, more: 1 }],
    });
    expect(rects).toHaveLength(den * 3);
    for (const key of ['width', 'height', 'stroke', 'stroke-width']) {
      expect(new Set(rects.map((r) => r[key])).size).toBe(1);
    }
    expect(Number(rects[0].width) * den).toBeCloseTo(300, 6);
    // filled, added, crossed and empty cells
    const fills = new Set(rects.map((r) => r.fill));
    expect(fills.size).toBe(4);
    for (const fill of fills) expect(contrast(rects[0].stroke, fill)).toBeGreaterThan(3);
    expect(html).toContain('role="img"');
    expect(html).toMatch(/aria-label="[^"]*[가-힣]/);
    // One cross for the one crossed cell
    expect(html.match(/stroke="#be123c"/g)).toHaveLength(1);
  }
  // A 1 that is not cut yet is as long as a bar of cells
  const { rects } = draw({ den: 5, bars: [{ filled: 5, uncut: true }, { filled: 5 }] });
  expect(rects).toHaveLength(6);
  expect(rects[0].width).toBe('300');
  expect(rects[0].x).toBe(rects[1].x);
});

test('bars run on past 1 and lose cells from the end', () => {
  expect(fractionBars(5, 3, { more: 4 }).bars).toEqual([
    { filled: 3, more: 2 },
    { filled: 0, more: 2 },
  ]);
  expect(fractionBars(5, 6, { crossed: 3 }).bars).toEqual([
    { filled: 5, crossed: 2 },
    { filled: 1, crossed: 1 },
  ]);
});

test('the lab renders both activities', async () => {
  const { FractionAddLab } = await importLabs(() => import('../../components/Lab/FractionAddLab'));
  const html = renderToStaticMarkup(createElement(FractionAddLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity|약분|통분/);
  // 3/5 + 4/5 runs on into a second bar
  expect(html).toContain('3칸과 4칸을 이어 붙이면 7칸이고, 띠 2개에 걸쳐 있어요.');
  // 3과 1/5 - 1과 3/5 starts with three whole bars, not cut yet
  expect(html).toContain('쪼개지 않은 1이 3개, 1을 5칸으로 나눈 칸이 1칸 있어요.');
  expect(html).toContain('1을 5칸으로 쪼개기');
  expect(html.match(/role="img"/g)).toHaveLength(2);
  // The ideas of the unit come first, before how to use the lab
  expect(html).toContain('핵심 개념');
  expect(html.indexOf('핵심 개념')).toBeLessThan(html.indexOf('실험 순서'));
  expect(html).toContain('뺄 칸이 모자라면 자연수 1을 분모와 같은 칸 수로 쪼개요.');
  // The box at the end warns of the two common slips. What a child reads, each stacked fraction as [a/b]:
  const reminder = html
    .slice(html.indexOf('기억해요:'))
    .replace(/<span class="sr-only">[^<]*<\/span>/g, '')
    .replace(
      /<span class="px-0.5">([^<]*)<\/span><span class="px-0.5 border-t[^"]*">([^<]*)<\/span>/g,
      '[$1/$2]',
    )
    .replace(/<[^>]+>/g, '');
  expect(reminder).toBe(
    '기억해요: [3/5] + [4/5]는 [1/5]짜리 칸이 7개라서 [7/10]이 아니라 [7/5]이에요. 자연수에서 1을 꺼내 쪼갰으면 자연수를 1만큼 줄이는 것을 잊지 마세요.',
  );
});
