import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Difficulty, Problem } from '../../types/math';
import { josa } from '../mathHelpers';
import { importLabs } from '../testHelpers';
import { generateAveragesProblem } from './averages';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 4000;

const COMPARE = '가능성 비교하기';
const RANK = '가능성의 순서 알아보기';
const EQUAL = '가능성이 같아지게 하기';
const FAIR = '공정한 놀이 만들기';
const PREDICT = '자료로 가능성 예상하기';
const DECIDE = '가능성에 근거하여 판단하기';
const CHOICES = [COMPARE, PREDICT, DECIDE, '가능성을 말로 나타내기'];

const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '평균 구하기',
    '평균으로 전체 합 구하기',
    '평균보다 높은 자료의 수',
    '가능성이 반반인 경우',
    '가능성을 수로 나타내기',
    '가능성을 말로 나타내기',
    COMPARE,
    EQUAL,
    PREDICT,
  ],
  medium: [
    '평균 구하기',
    '평균으로 모르는 값 구하기',
    '평균으로 전체 합 구하기',
    '두 모둠의 평균 비교',
    '평균보다 높은 자료의 수',
    '가능성이 반반인 경우',
    '가능성을 수로 나타내기',
    '가능성을 말로 나타내기',
    COMPARE,
    RANK,
    EQUAL,
    FAIR,
    PREDICT,
    DECIDE,
  ],
  hard: [
    '평균 구하기',
    '평균으로 모르는 값 구하기',
    '평균 올리기',
    '두 모둠의 평균 비교',
    '평균보다 높은 자료의 수',
    '가능성을 수로 나타내기',
    '가능성을 말로 나타내기',
    COMPARE,
    RANK,
    EQUAL,
    FAIR,
    PREDICT,
    DECIDE,
  ],
};

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
// "1회 90점, 2회 60점" gives [90, 60]: only the numbers that carry the unit of the data
const measured = (text: string) =>
  [...text.matchAll(/(\d+)(?:점|번|쪽)/g)].map((m) => Number(m[1]));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

// How often each event happens, counted by hand: [the event, ways it happens, all the ways]
const EVENTS: [RegExp, number, number][] = [
  [/1부터 6까지 적힌 주사위를 한 번 굴릴 때 7이 나올/, 0, 6],
  [/빨간 구슬만 5개 든 주머니에서 파란 구슬을 꺼낼/, 0, 5],
  [/전부 파란색으로 칠한 회전판에서 화살이 빨간색에 멈출/, 0, 1],
  [/흰 바둑돌만 들어 있는 통에서 검은 바둑돌을 꺼낼/, 0, 1],
  [/동전을 한 번 던질 때 그림 면이 나올/, 1, 2],
  [/^주사위를 한 번 굴릴 때 짝수가 나올/, 3, 6],
  [/^주사위를 한 번 굴릴 때 3 이하의 수가 나올/, 3, 6],
  [/빨간 구슬 3개와 파란 구슬 3개가 든 주머니에서 빨간 구슬을 꺼낼/, 3, 6],
  [/똑같은 크기의 4칸 중 2칸이 노란색인 회전판에서 화살이 노란색에 멈출/, 2, 4],
  [/빨간 구슬만 5개 든 주머니에서 빨간 구슬을 꺼낼/, 5, 5],
  [/1부터 6까지 적힌 주사위를 한 번 굴릴 때 6 이하의 수가 나올/, 6, 6],
  [/전부 파란색으로 칠한 회전판에서 화살이 파란색에 멈출/, 1, 1],
  [/흰 바둑돌만 들어 있는 통에서 흰 바둑돌을 꺼낼/, 1, 1],
  [/^주사위를 한 번 굴릴 때 1이 나올/, 1, 6],
  [/빨간 구슬 1개와 파란 구슬 5개가 든 주머니에서 빨간 구슬을 꺼낼/, 1, 6],
  [/똑같은 크기의 4칸 중 1칸이 노란색인 회전판에서 화살이 노란색에 멈출/, 1, 4],
  [/1부터 10까지 적힌 카드 중 한 장을 뽑을 때 10이 나올/, 1, 10],
  [/^주사위를 한 번 굴릴 때 5 이하의 수가 나올/, 5, 6],
  [/빨간 구슬 5개와 파란 구슬 1개가 든 주머니에서 빨간 구슬을 꺼낼/, 5, 6],
  [/똑같은 크기의 4칸 중 3칸이 노란색인 회전판에서 화살이 노란색에 멈출/, 3, 4],
  [/1부터 10까지 적힌 카드 중 한 장을 뽑을 때 9 이하의 수가 나올/, 9, 10],
];
const WORDS = ['불가능하다', '~아닐 것 같다', '반반이다', '~일 것 같다', '확실하다'];

// The event a sentence is about: "... 꺼낼 가능성" up to the word 가능성
function eventOf(text: string) {
  const event = text.slice(0, text.indexOf(' 가능성'));
  const found = EVENTS.filter(([pattern]) => pattern.test(event));
  if (found.length !== 1) throw new Error(`${found.length} events match "${text}"`);
  const [, part, total] = found[0];
  // Never, less than half, half, more than half, always
  const word = WORDS[part === 0 ? 0 : part === total ? 4 : Math.sign(part * 2 - total) + 2];
  return { event, part, total, word };
}

// A sum worked out the way it is written: × and ÷ first, then + and -
function workOut(written: string): number {
  const terms = written.split(/ (?=[+-] )/).map((term) => {
    const [first, ...rest] = term.replace(/^[+-] /, '').split(/ (?=[×÷] )/);
    const product = rest.reduce(
      (value, factor) =>
        factor[0] === '×' ? value * Number(factor.slice(2)) : value / Number(factor.slice(2)),
      Number(first),
    );
    return term.startsWith('- ') ? -product : product;
  });
  return sum(terms);
}
const SUMS = /\d+(?: [+\-×÷] \d+)*(?: = \d+(?: [+\-×÷] \d+)*)+/g;

// Position, from 1, of the only largest or smallest value
function only(values: number[], most: boolean): number {
  const best = (most ? Math.max : Math.min)(...values);
  expect(values.filter((v) => v === best)).toHaveLength(1);
  return values.indexOf(best) + 1;
}

const wantsMost = (stem: string) => {
  const [, size] = stem.match(/가능성이 가장 (높은|낮은|높다고|낮다고)/) ?? [];
  expect(size).toBeDefined();
  return size === '높은' || size === '높다고';
};

// Pulls "[part, total]" out of a choice such as "가 선수: 10번 중 3번 실패"
function share(choice: string, sameTotal?: number): [number, number] {
  const n = numbers(choice);
  if (/빨간 구슬 \d+개와 파란 구슬/.test(choice)) return [n[0], n[0] + n[1]];
  if (sameTotal) return [n[0], sameTotal];
  return [/실패|빗나감/.test(choice) ? n[0] - n[1] : n[1], n[0]];
}

// Choices with different totals can only be told apart by the half
function expectAroundHalf(shares: [number, number][]) {
  expect(new Set(shares.map(([, total]) => total)).size).toBe(3);
  expect(shares.map(([part, total]) => Math.sign(part * 2 - total)).sort()).toEqual([-1, 0, 1]);
}

// The answer worked out again from the question only
function solve({ question, subtopic, difficulty }: Problem): number {
  const [stem, ...lines] = question.split('\n');
  const choices = lines.map((l) => l.slice(2));
  const n = numbers(stem);

  if (subtopic === COMPARE) {
    const shares = choices.map((c) => share(c, difficulty === 'hard' ? undefined : n[0]));
    if (difficulty === 'hard') expectAroundHalf(shares);
    const blue = /파란색에 멈출|파란 구슬을 꺼낼/.test(stem);
    expect(blue).toBe(difficulty === 'medium');
    for (const [part, total] of shares) expect(part > 0 && part < total).toBe(true);
    return only(
      shares.map(([part, total]) => (blue ? total - part : part) / total),
      wantsMost(stem),
    );
  }
  if (subtopic === PREDICT && difficulty === 'easy') {
    const counts = choices.map((c) => Number(stem.match(new RegExp(`${c} (\\d+)`))?.[1]));
    const days = stem.match(/지난 (\d+)일/);
    if (days) expect(counts.reduce((a, b) => a + b, 0)).toBe(Number(days[1]));
    return only(counts, wantsMost(stem));
  }
  if (subtopic === PREDICT || subtopic === DECIDE) {
    const shares = choices.map((c) => share(c));
    if (difficulty === 'hard') expectAroundHalf(shares);
    else expect(shares.map(([, total]) => total)).toEqual([10, 10, 10]);
    const rates = shares.map(([part, total]) => part / total);
    if (subtopic === PREDICT) return only(rates, wantsMost(stem));
    // Rain and late buses are to be avoided, winning tickets and sprouts are wanted
    const wanted = /당첨 제비|싹이/.test(stem);
    expect(wanted).toBe(!/비를 맞지|늦지 않으려면/.test(stem));
    return only(rates, wanted);
  }
  if (subtopic === RANK) {
    const counts = Object.fromEntries(
      [...stem.matchAll(/([가-라]) (?:회전판|주머니)에 (\d+)[칸개]/g)].map((m) => [
        m[1],
        /파란색에 멈출|파란 구슬을 꺼낼/.test(stem) ? n[0] - Number(m[2]) : Number(m[2]),
      ]),
    );
    expect(new Set(Object.values(counts)).size).toBe(4);
    const [, size, name] = stem.match(/가능성이 (높은|낮은) 순서대로 놓으면 ([가-라]) /) ?? [];
    const before = Object.values(counts).filter((c) =>
      size === '높은' ? c > counts[name] : c < counts[name],
    );
    return before.length + 1;
  }
  if (subtopic === EQUAL) {
    if (stem.includes('바꾸어')) return n[0] - (n[0] + n[1]) / 2;
    if (difficulty === 'medium') return n[0] - n[1] - n[2];
    if (difficulty === 'easy') return n[0] - n[1];
    expect(n[0]).toBe(n[1]);
    return n[2] - n[3];
  }
  if (subtopic === FAIR) {
    const people = stem.includes('네 명') ? 4 : 3;
    expect(n[0] % people).toBe(0);
    if (difficulty === 'medium') return n[0] / people;
    const parts = Object.fromEntries(
      [...stem.matchAll(/(..색) (\d+)칸/g)].map((m) => [m[1], Number(m[2])]),
    );
    expect(Object.values(parts).reduce((a, b) => a + b, 0)).toBe(n[0]);
    const [, from, to] = stem.match(/(..색) 몇 칸을 (..색)으로/) ?? [];
    const move = parts[from] - n[0] / people;
    expect(parts[to] + move).toBe(n[0] / people);
    return move;
  }
  if (subtopic === '평균 구하기') {
    const values = measured(stem);
    expect(values.length).toBeGreaterThanOrEqual(3);
    expect(new Set(values).size).toBeGreaterThan(1);
    // The mean is a whole number, so nothing is left over to round
    expect(sum(values) % values.length).toBe(0);
    return sum(values) / values.length;
  }
  if (subtopic === '평균으로 모르는 값 구하기') {
    const [mean, ...known] = measured(stem);
    // "4일 동안", "1회부터 4회까지", "네 과목": as many values as the sentence says, one of them unknown
    const [, days, tests, subjects] =
      stem.match(/(\d+)일 동안|부터 (\d+)회까지|(\S+) 과목 점수의 평균/) ?? [];
    const count = Number(days ?? tests) || ['', '한', '두', '세', '네', '다섯'].indexOf(subjects);
    expect(count).toBe(known.length + 1);
    const missing = mean * count - sum(known);
    expect(missing).toBeLessThanOrEqual(100);
    return missing;
  }
  if (subtopic === '평균 올리기') {
    const [taken, mean, next, tests, target] = n;
    expect([next, tests]).toEqual([taken + 1, taken + 1]);
    expect(target).toBeGreaterThan(mean);
    const score = target * tests - mean * taken;
    expect(score).toBeLessThanOrEqual(100);
    return score;
  }
  // The other two mean types are checked by generators.test.ts
  if (subtopic === '평균으로 전체 합 구하기') return n[0] * n[1];
  if (subtopic === '가능성이 반반인 경우') return n[0] / 2;
  return Number.NaN;
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen: Record<string, number> = {};
  const questions = new Map<string, Set<string>>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateAveragesProblem(difficulty);
    seen[p.subtopic] = (seen[p.subtopic] ?? 0) + 1;
    questions.set(p.subtopic, (questions.get(p.subtopic) ?? new Set()).add(p.question));
    expect(p.topicId).toBe('averages');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);

    const lines = p.question.split('\n');
    expect(lines.slice(1).map((l) => l[0])).toEqual(
      CHOICES.includes(p.subtopic) ? ['①', '②', '③'] : [],
    );
    const expected = solve(p);
    if (Number.isNaN(expected)) continue;
    expect(p.answerType).toBe('number');
    if (p.correctAnswer !== expected) {
      throw new Error(`${p.subtopic}: ${p.correctAnswer}, expected ${expected}: ${p.question}`);
    }
    expect(expected).toBeGreaterThan(0);
    expect(Math.max(expected, ...numbers(p.question))).toBeLessThanOrEqual(200);
    expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(expected);
  }
  expect(Object.keys(seen).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(seen)) / RUNS).toBeLessThan(0.4);
  for (const subtopic of [COMPARE, RANK, EQUAL, PREDICT, DECIDE]) {
    const asked = questions.get(subtopic);
    if (asked) expect(asked.size).toBeGreaterThan(30);
  }
});

test('a chance in words or as a number follows from counting the cases', () => {
  const reasons = new Map<string, string>();
  const explain = (text: string, why: string) => {
    const { event, part, total } = eventOf(text);
    reasons.set(event, why);
    // Between never and always, the reason is where the count stands against the half
    if (part * 2 === total) expect(why).toMatch(/절반이에요|둘 중 하나/);
    else if (part > 0 && part < total)
      expect(why).toContain(part * 2 > total ? '절반보다 많아요' : '절반보다 적어요');
  };
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateAveragesProblem(difficulty);
      const [stem, ...lines] = p.question.split('\n');
      const said = p.explanations.map((e) => e.content);

      if (p.subtopic === '가능성을 수로 나타내기') {
        const { part, total, word } = eventOf(stem);
        const { num, den } = p.correctAnswer as { num: number; den: number };
        expect(p.answerType).toBe('fraction');
        // Only 0, 1/2 and 1 are taught as numbers
        expect([
          [0, 1],
          [1, 2],
          [1, 1],
        ]).toContainEqual([num, den]);
        expect(num * total).toBe(part * den);
        // The solution reasons about this event, names its word, then its number
        const [why, named] = said[0].split('\n');
        explain(stem, why);
        expect(named).toBe(`그래서 가능성은 '${word}'예요.`);
        const value = den === 1 ? `${num}` : `${num}/${den}`;
        expect(said.at(-1)).toMatch(new RegExp(`그래서 답은 ${value}(이에요|예요)\\.$`));
      }

      if (p.subtopic === '가능성을 말로 나타내기') {
        const cases = lines.map((line) => eventOf(line.slice(2)));
        expect(new Set(cases.map((c) => c.word)).size).toBe(3);
        const [, asked] = stem.match(/가능성이 '(.+)'인 것은/) ?? [];
        if (asked) expect(WORDS).toContain(asked);
        const right = asked
          ? cases.findIndex((c) => c.word === asked) + 1
          : only(
              cases.map((c) => c.part / c.total),
              wantsMost(stem),
            );
        expect(p.correctAnswer).toBe(right);
        // Every choice gets its own reason and word, one to a line
        const worked = said[0].split('\n');
        expect(worked).toHaveLength(3);
        cases.forEach(({ word }, k) => {
          const [, why] =
            worked[k].match(new RegExp(`^${k + 1}번: (.+) 그래서 '${word}'예요\\.$`)) ?? [];
          expect(why).toBeDefined();
          explain(lines[k].slice(2), why);
        });
      }
    }
  }
  // Each of the events was met, and no two share a reason that fits any event
  expect(reasons.size).toBe(EVENTS.length);
  expect(new Set(reasons.values()).size).toBe(EVENTS.length);
});

test('hints point at the idea and leave the last calculation to the child', () => {
  const NO_NUMBERS = [
    '평균으로 전체 합 구하기',
    '평균으로 모르는 값 구하기',
    '평균 올리기',
    '가능성이 반반인 경우',
  ];
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateAveragesProblem(difficulty);
      // No worked sum such as "55 × 4" or "= 220"
      expect(p.hint).not.toMatch(/\d\s*[+\-×÷]\s*\d|=\s*\d/);
      if (NO_NUMBERS.includes(p.subtopic)) expect(p.hint).not.toMatch(/\d|[×÷=]/);
      if (typeof p.correctAnswer === 'number') {
        expect(p.hint).not.toMatch(new RegExp(`(?<![\\d/])${p.correctAnswer}(?![\\d/])`));
      }
    }
  }
});

test('explanations say one short thing per line in plain words and add up', () => {
  let sums = 0;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateAveragesProblem(difficulty);
      for (const { title, content } of p.explanations) {
        // Spoken the way the rest of the app speaks, never the textbook's 입니다 or 이므로
        expect(content).not.toMatch(/입니다|습니다|이므로/);
        // A step says what it is doing; a bare sum is not an explanation
        if (!/[가-힣]+요[.,]/.test(content))
          throw new Error(`${title} only calculates: ${content}`);
        for (const line of content.split('\n')) {
          if (line.length > 60) throw new Error(`${line.length} letters in one line: ${line}`);
          for (const [written] of line.matchAll(SUMS)) {
            const values = written.split(' = ').map(workOut);
            if (new Set(values).size !== 1) throw new Error(`${written} in "${content}"`);
            sums++;
          }
        }
      }
      // Bags of different sizes can only be compared once each total is known
      if (p.subtopic === COMPARE && difficulty === 'hard' && p.question.includes('파란 구슬')) {
        expect(p.explanations.map((e) => e.title)).toEqual([
          '1단계: 전체 구슬 수 구하기',
          '2단계: 전체의 절반과 비교하기',
          '3단계: 가능성 비교하기',
        ]);
      }
    }
  }
  expect(sums).toBeGreaterThan(RUNS);
});

test('chance wording stays within the textbook and gives nothing away', () => {
  const NEW = [COMPARE, RANK, EQUAL, FAIR, PREDICT, DECIDE];
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateAveragesProblem(difficulty);
      if (!NEW.includes(p.subtopic)) continue;
      const text = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join('\n');
      // 0, 1/2 and 1 are the only chances written as numbers, and no percent
      for (const [fraction] of text.matchAll(/\d+\/\d+/g)) expect(fraction).toBe('1/2');
      expect(text).not.toMatch(/%|확률/);
      // A chance is 높다 or 낮다 throughout the unit, never 크다 or 작다
      expect(text.replaceAll('똑같은 크기', '')).not.toMatch(
        /큰|작은|크[다고]|작[다고아을]|커[요야]|클수록/,
      );
      // Hints carry no numbers, so they cannot carry the answer
      expect(p.hint).not.toMatch(/\d/);
      // A record only lets us expect, never be certain
      if (p.subtopic === PREDICT) {
        expect(p.question).toContain('예상할 수 있는');
        expect(text).not.toMatch(/반드시|확실/);
      }
      if (p.subtopic === DECIDE) expect(p.question).toContain('판단할 수 있는');
      // The answer is not one of the numbers already given
      if (p.subtopic === EQUAL || p.subtopic === FAIR) {
        expect(numbers(p.question)).not.toContain(Number(p.correctAnswer));
      }
      if (p.subtopic === RANK) {
        const place = Number(p.correctAnswer);
        const word = ['첫', '두', '세', '네'][place - 1];
        expect(p.explanations.at(-1)?.content).toEndWith(` ${word} 번째(${place})예요.`);
      }
    }
  }
});

test('particles match the word before them in every type', () => {
  const finalOf = (syllable: string) => (syllable.charCodeAt(0) - 0xac00) % 28;
  const checked: Record<string, Set<string>> = { copula: new Set(), into: new Set() };
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateAveragesProblem(difficulty);
      for (const text of [
        p.question,
        p.hint,
        ...p.explanations.flatMap((e) => [e.title, e.content]),
      ]) {
        // "70점이에요", "70개예요", "'비'예요", "(자료의 수)예요", "네 번째(4)예요", "1/2이에요"
        for (const [found, syllable, number, ending] of text.matchAll(
          /(?:([가-힣])(?:\(\d+\))?|(\d+(?:\/\d+)?))['")]*(이에요|예요)/g,
        )) {
          const consonant = syllable ? finalOf(syllable) !== 0 : josa(number, '이').endsWith('이');
          if ((ending === '이에요') !== consonant) throw new Error(`"${found}" in "${text}"`);
          checked.copula.add(found);
        }
        // "공으로", but "구슬로" after ㄹ and "횟수로" after a vowel
        for (const [found, syllable, ending] of text.matchAll(
          /([가-힣])(으로|(?<!으)로)(?=[\s,.])/g,
        )) {
          const consonant = ![0, 8].includes(finalOf(syllable));
          if ((ending === '으로') !== consonant) throw new Error(`"${found}" in "${text}"`);
          checked.into.add(found);
        }
        for (const [found, noun, particle] of text.matchAll(
          /(구슬|사탕|공|색|회전판|주머니|상자|봉지|선수|버스|씨앗|모둠)(은|는|을|를|이|가|과|와)(?=[\s,.])/g,
        )) {
          const consonant = finalOf(noun.at(-1) ?? '') !== 0;
          if ('은을이과'.includes(particle) !== consonant)
            throw new Error(`"${found}" in "${text}"`);
        }
      }
    }
  }
  // The checks above did meet both forms
  for (const found of ['점이에요', '개예요', '번이에요', "비'예요"]) {
    expect([...checked.copula]).toContain(found);
  }
  for (const found of ['슬로', '탕으로', '공으로']) expect([...checked.into]).toContain(found);
});

test('hard comparisons cannot be won by the largest or smallest count alone', () => {
  for (const subtopic of [COMPARE, PREDICT, DECIDE]) {
    let [total, byCount] = [0, 0];
    for (let i = 0; i < 12000; i++) {
      const p = generateAveragesProblem('hard');
      if (p.subtopic !== subtopic) continue;
      const [stem, ...lines] = p.question.split('\n');
      const parts = lines.map((l) => share(l.slice(2))[0]);
      const most = subtopic === DECIDE ? /당첨 제비|싹이/.test(stem) : wantsMost(stem);
      total++;
      if (parts.indexOf((most ? Math.max : Math.min)(...parts)) + 1 === p.correctAnswer) byCount++;
    }
    expect(total).toBeGreaterThan(300);
    expect(byCount / total).toBeLessThan(0.65);
  }
});

test('the lab compares two spinners and keeps its earlier sections', async () => {
  const { AveragesLab } = await importLabs(() => import('../../components/Lab/AveragesLab'));
  const html = renderToStaticMarkup(createElement(AveragesLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  expect(html).toContain('평균 = 자료 값의 합 ÷ 자료의 수');
  expect(html).toContain('가능성은 말과 수로 나타내요');
  // The ideas of the unit come first, right under the title: the mean, then the chance
  const concept = html.match(/<section aria-labelledby[^>]*>.*?<\/section>/)?.[0] ?? '';
  expect(concept).toContain('핵심 개념');
  const points = [...concept.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1]);
  expect(points).toHaveLength(3);
  expect(points[0]).toContain('평균은');
  expect(points[2]).toContain('가능성은');
  expect(concept).toContain('(80 + 90 + 70) ÷ 3 = 240 ÷ 3 = 80점');
  expect(html.indexOf(concept)).toBeLessThan(html.indexOf('평균 = 자료 값의 합 ÷ 자료의 수'));
  // Each drawing, up to its slider, has as many sections and red sections as the words beside it say
  const spinners = [
    ...html.matchAll(/<svg[^>]*aria-label="([^"]*회전판): (\d+)칸 중 (\d+)칸이 빨간색".*?<input/g),
  ];
  expect(spinners.map(([, label]) => label)).toEqual(['회전판', '가 회전판', '나 회전판']);
  expect(html).toContain('빨간 칸: 4칸 / 8칸');
  expect(html).toContain('똑같은 크기의 8칸으로 나눈 회전판');
  for (const [drawing, , total, red] of spinners) {
    expect(total).toBe('8');
    expect(drawing).toContain(`빨간 칸: ${red}칸`);
    // Only a slice from the center along the rim is a section, so the arrow does not count
    const sections = [
      ...drawing.matchAll(/<path d="(M50 50 L[^"]* A[^"]* Z)" fill="([^"]+)" stroke="([^"]+)"/g),
    ];
    expect(new Set(sections.map(([, d]) => d)).size).toBe(Number(total));
    expect(sections.filter(([, , fill]) => fill === '#f43f5e')).toHaveLength(Number(red));
    for (const [, , fill, line] of sections) expect(line).not.toBe(fill);
    // The arrow points at the middle of a section, never at a line
    const angle = Number(drawing.match(/transform="rotate\(([\d.]+) 50 50\)"/)?.[1]);
    expect(angle % (360 / Number(total))).toBe(180 / Number(total));
  }
  expect(html).toContain('가 5칸 &gt; 나 3칸');
  expect(html).toContain('빨간색에 멈출 가능성은 가 회전판이 더 높아요.');
});
