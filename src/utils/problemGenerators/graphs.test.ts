import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProblemDiagram } from '../../components/Quiz/ProblemDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateGraphsProblem } from './graphs';

type Graph = Extract<ProblemVisual, { kind: 'ratio-graph' }>;
type Bands = Extract<ProblemVisual, { kind: 'band-graphs' }>;

const RUNS = 1000;
const PICK_GRAPH = '알맞은 그래프 고르기';
const TWO_BANDS = '두 띠그래프 비교하기';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '그래프에서 백분율 읽기',
    '가장 많은 항목과 적은 항목',
    '백분율의 합과 차',
    '백분율이 몇 배인지 구하기',
    PICK_GRAPH,
  ],
  medium: [
    '가려진 항목의 백분율',
    '백분율로 항목의 수 구하기',
    '자료를 보고 백분율 구하기',
    '띠그래프에서 길이 구하기',
    '백분율이 몇 배인지 구하기',
    PICK_GRAPH,
    TWO_BANDS,
  ],
  hard: [
    '전체 수 구하기',
    '가려진 항목의 수 구하기',
    '자료를 보고 백분율 구하기',
    '띠그래프에서 길이 구하기',
    PICK_GRAPH,
    TWO_BANDS,
  ],
};
const NO_VISUAL = ['자료를 보고 백분율 구하기', PICK_GRAPH];

const group = (text: string, pattern: RegExp) => {
  const m = text.match(pattern);
  if (!m) throw new Error(`${pattern} not in "${text}"`);
  return m.slice(1);
};

// What a child reads off the picture: the caption of each part, with a "?" worked out from the rest
function readGraph(graph: Graph) {
  const read = graph.items.map((i) =>
    i.text === '?' ? null : Number.parseInt(i.text ?? `${i.percent}%`, 10),
  );
  const known = read.reduce<number>((sum, p) => sum + (p ?? 0), 0);
  return new Map(graph.items.map((i, n) => [i.label, read[n] ?? 100 - known]));
}

// The graphs that fit what a sentence wants to find out, told from its wording
function fitting(text: string): string[] {
  const fits = [
    ...(/많고 적음/.test(text) ? [['막대그래프']] : []),
    ...(/동안 .+의 변화|해마다 .+의 변화/.test(text) ? [['꺾은선그래프']] : []),
    ...(/전체.*에 대한 .+의 비율|하루 24시간에 대한 .+의 비율/.test(text)
      ? [['띠그래프', '원그래프']]
      : []),
  ];
  // Exactly one purpose, or the sentence could be argued either way
  if (fits.length !== 1) throw new Error(`${fits.length} purposes in "${text}"`);
  return fits[0];
}

function pickedGraph(q: string): number {
  const [ask, ...lines] = q.split('\n');
  expect(lines.map((l) => l.slice(0, 2)).join('')).toBe('① ② ③ ④ '.slice(0, lines.length * 2));
  const choices = lines.map((l) => l.slice(2));
  expect(new Set(choices).size).toBe(choices.length);
  // Both would be right for a ratio, so they never meet in one question; 그림그래프 is not taught here
  expect(q.includes('띠그래프') && q.includes('원그래프')).toBe(false);
  expect(q).not.toContain('그림그래프');

  let right: boolean[];
  if (ask.endsWith('가장 알맞은 그래프는 몇 번인가요?')) {
    expect(choices).toHaveLength(3);
    right = choices.map((c) => fitting(ask).includes(c));
  } else {
    expect(choices).toHaveLength(4);
    const wanted = ask.match(/^다음 중 (\S+그래프)로 나타내기에 가장 알맞은 것은/)?.[1];
    if (wanted) {
      right = choices.map((c) => fitting(c).includes(wanted));
    } else {
      expect(ask).toContain('알맞지 않게 고른 것은');
      right = choices.map((c) => {
        const [aim, graph] = c.split(' → ');
        const wrong = !fitting(aim).includes(graph);
        // A bar graph of a change or a ratio is not plainly wrong, so it is never the odd one out
        if (wrong) expect(graph).not.toBe('막대그래프');
        return wrong;
      });
    }
  }
  expect(right.filter(Boolean)).toHaveLength(1);
  return right.indexOf(true) + 1;
}

function bandGap(q: string, { kind, bands }: Bands): number {
  expect(kind).toBe('band-graphs');
  // The numbers are read off the two graphs, which are named the way the sentence names them
  expect(q).not.toMatch(/\d+%/);
  expect(bands.map((band) => band.title)).toEqual([group(q, /^(\d+년 전)과 올해에/)[0], '올해']);
  const [before, after] = bands.map(
    ({ items }) => new Map(items.map(({ label, percent }) => [label, percent])),
  );
  for (const year of [before, after]) {
    expect(year.size).toBe(4);
    expect([...year.values()].reduce((a, b) => a + b, 0)).toBe(100);
    expect([...year.values()].every((v) => v >= 5 && v % 5 === 0)).toBe(true);
  }
  expect([...after.keys()]).toEqual([...before.keys()]);
  const grew = (label: string) => (after.get(label) ?? 0) - (before.get(label) ?? 0);

  const named = q.match(/ (\S+)의 백분율은 \d+년 전보다 (늘었|줄었)습니다/);
  if (named) {
    const change = grew(named[1]);
    expect(change > 0).toBe(named[2] === '늘었');
    return Math.abs(change);
  }
  const sign = group(q, /가장 많이 (늘어난|줄어든) 항목/)[0] === '늘어난' ? 1 : -1;
  const [first, second] = [...before.keys()].map((l) => grew(l) * sign).sort((a, b) => b - a);
  // One clear winner, with at least one more item moving the same way to compare it with
  expect(first).toBeGreaterThan(second);
  expect(second).toBeGreaterThan(0);
  return first;
}

// The answer worked out again from the question sentence and the picture only
function expected(p: Problem): number {
  const q = p.question;
  if (p.subtopic === PICK_GRAPH) return pickedGraph(q);
  if (p.subtopic === TWO_BANDS) return bandGap(q, p.visual as Bands);
  if (p.subtopic === '자료를 보고 백분율 구하기') {
    const [total, count] = group(q, /학생 (\d+)명[이의] .+ 항목이 (\d+)명이었습니다/).map(Number);
    return (count / total) * 100;
  }
  const percents = readGraph(p.visual as Graph);
  const of = (label: string) => {
    const percent = percents.get(label);
    if (percent === undefined) throw new Error(`${label} is not in the graph of "${q}"`);
    return percent;
  };
  switch (p.subtopic) {
    case '그래프에서 백분율 읽기':
    case '가려진 항목의 백분율':
      return of(group(q, /이 (\S+)인 학생은 전체의 몇 %/)[0]);
    case '가장 많은 항목과 적은 항목':
      return (q.includes('가장 많은') ? Math.max : Math.min)(...percents.values());
    case '백분율의 합과 차': {
      if (q.includes('또는')) {
        const [a, b] = group(q, /이 (\S+) 또는 (\S+)인 학생/);
        return of(a) + of(b);
      }
      const [a, b] = group(q, /두 항목 (\S+), (\S+)의 백분율의 차/);
      return Math.abs(of(a) - of(b));
    }
    case '백분율이 몇 배인지 구하기': {
      const [a, b] = group(q, /(\S+)의 백분율은 (\S+)의 백분율의 몇 배/);
      return of(a) / of(b);
    }
    case '백분율로 항목의 수 구하기':
    case '가려진 항목의 수 구하기': {
      const [total, label] = group(q, /모두 (\d+)명일 때 .+이 (\S+)인 학생은 몇 명/);
      return (Number(total) * of(label)) / 100;
    }
    case '전체 수 구하기': {
      const [label, count] = group(q, /이 (\S+)인 학생이 (\d+)명일 때/);
      return (Number(count) / of(label)) * 100;
    }
    case '띠그래프에서 길이 구하기': {
      const [length, label] = group(q, /전체 길이가 (\d+)cm일 때 (\S+) 항목이/);
      return (Number(length) * of(label)) / 100;
    }
  }
  throw new Error(`unknown subtopic ${p.subtopic}`);
}

test.each(['easy', 'medium', 'hard'] as Difficulty[])(
  '%s problems match what the sentence and the graph say',
  (difficulty) => {
    const seen = new Set<string>();
    const graphs = new Set<string>();
    for (let i = 0; i < RUNS; i++) {
      const p = generateGraphsProblem(difficulty);
      seen.add(p.subtopic);
      const answer = p.correctAnswer as number;
      expect(p.topicId).toBe('graphs');
      // Nobody picks or likes a blood type
      if (p.question.includes('학생들의 혈액형'))
        expect(JSON.stringify(p)).not.toMatch(/고른|좋아하는/);
      // 학생들이 좋아하는 과일 but 학생들의 혈액형, and a student is never called a fruit: 좋아하는 과일이 딸기인 학생
      const texts = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join('\n');
      expect(texts).not.toMatch(/(학생들|명)(의 좋아하는|이 (혈액형|장래 희망))/);
      for (const [, before] of texts.matchAll(/(.*?)[^\s(]+인 학생/g))
        expect(before).toMatch(/(과일|운동|계절|과목|혈액형|장래 희망)이 (\S+ 또는 )?$/);
      expect(p.answerType).toBe('number');
      expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
      if (p.subtopic !== PICK_GRAPH) expect(p.question).not.toContain('\n');
      expect(p.explanations.at(-1)?.content).toMatch(new RegExp(`(?<!\\d)${answer}(?!\\d)`));
      expect(Number.isInteger(answer) && answer > 0 && answer <= 200).toBe(true);
      expect(expected(p)).toBeCloseTo(answer, 9);

      if (NO_VISUAL.includes(p.subtopic)) {
        expect(p.visual).toBeUndefined();
        continue;
      }
      // expected() has already checked both bands
      if (p.subtopic === TWO_BANDS) continue;
      const graph = p.visual as Graph;
      expect(graph.kind).toBe('ratio-graph');
      graphs.add(graph.type);
      expect(p.question).toContain(graph.type === 'band' ? '띠그래프' : '원그래프');
      if (p.subtopic === '띠그래프에서 길이 구하기') expect(graph.type).toBe('band');

      // Parts fill exactly 100%, in steps of 5%, and differ so largest and smallest are unique
      const sizes = graph.items.map((item) => item.percent);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(100);
      expect(sizes.every((s) => s >= 5 && s % 5 === 0)).toBe(true);
      expect(new Set(sizes).size).toBe(sizes.length);
      expect(new Set(graph.items.map((item) => item.label)).size).toBe(sizes.length);

      // Only the "가려진" problems hide a caption, and exactly one; no shown caption gives the answer away
      const hidden = graph.items.filter((item) => item.text !== undefined);
      expect(hidden.map((item) => item.text)).toEqual(p.subtopic.startsWith('가려진') ? ['?'] : []);
      if (hidden.length) expect(p.question).toContain(`${hidden[0].label}의 백분율이 가려져`);
    }
    expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
    expect([...graphs].sort()).toEqual(['band', 'pie']);
  },
);

// A sum worked out the way it is written, × and ÷ first; "15/100" is 15 divided by 100
function workOut(written: string): number {
  const number = (text: string) => {
    const [top, bottom = '1'] = text.split('/');
    return Number(top) / Number(bottom);
  };
  const terms = written.split(/ (?=[+-] )/).map((term) => {
    const [first, ...rest] = term.replace(/^[+-] /, '').split(/ (?=[×÷] )/);
    const product = rest.reduce(
      (value, factor) =>
        factor[0] === '×' ? value * number(factor.slice(2)) : value / number(factor.slice(2)),
      number(first),
    );
    return term.startsWith('- ') ? -product : product;
  });
  return terms.reduce((a, b) => a + b, 0);
}
const NUMBER = '\\d+(?:/\\d+)?';
const SIDE = `${NUMBER}(?: [+\\-×÷] ${NUMBER})*`;
const SUMS = new RegExp(`${SIDE}(?: = ${SIDE})+`, 'g');

// How the last step names the answer, with its unit
const ENDINGS: Record<string, (answer: number) => string> = {
  '그래프에서 백분율 읽기': (answer) => `${answer}%예요.`,
  '가장 많은 항목과 적은 항목': (answer) => `${answer}%예요.`,
  '백분율의 합과 차': (answer) => `${answer}%예요.`,
  '가려진 항목의 백분율': (answer) => `${answer}%예요.`,
  '자료를 보고 백분율 구하기': (answer) => `${answer}%예요.`,
  [TWO_BANDS]: (answer) => `두 백분율의 차는 ${answer}%예요.`,
  '백분율이 몇 배인지 구하기': (answer) => `${answer}배예요.`,
  '백분율로 항목의 수 구하기': (answer) => `${answer}명이에요.`,
  '가려진 항목의 수 구하기': (answer) => `${answer}명이에요.`,
  '전체 수 구하기': (answer) => `${answer}명이에요.`,
  '띠그래프에서 길이 구하기': (answer) => `${answer}cm예요.`,
  [PICK_GRAPH]: (answer) => `답은 ${answer}번이에요.`,
};

test('hints point at the idea and leave the formula to the child', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as Difficulty[]) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateGraphsProblem(difficulty);
      // No formula such as "(전체 수) × (백분율)/100", and no number but the 100% of the whole
      expect(p.hint).not.toMatch(/[×÷=]|\/100/);
      const numbers = p.hint.replace(/\d+년 전/g, '').match(/\d+/g) ?? [];
      expect(numbers.every((n) => n === '100')).toBe(true);
      // A narrow part has its percent in the legend, so it is not "written in the part"
      expect([p.hint, ...p.explanations.map((e) => e.content)].join('\n')).not.toContain(
        '칸에 적힌',
      );
      if (p.subtopic === '그래프에서 백분율 읽기') expect(p.hint).toContain('그래프 바깥');
    }
  }
});

test('explanations say one short thing per line in plain words and add up', () => {
  const finalOf = (syllable: string) => (syllable.charCodeAt(0) - 0xac00) % 28;
  let sums = 0;
  for (const difficulty of ['easy', 'medium', 'hard'] as Difficulty[]) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateGraphsProblem(difficulty);
      const answer = p.correctAnswer as number;
      expect(p.explanations.map((e) => e.title.split(':')[0])).toEqual(
        p.explanations.map((_, n) => `${n + 1}단계`),
      );
      expect(p.explanations.at(-1)?.content).toEndWith(ENDINGS[p.subtopic](answer));
      for (const text of [p.hint, ...p.explanations.map((e) => e.content)]) {
        // Spoken the way the rest of the app speaks, never the textbook's 입니다 or 이므로
        expect(text).not.toMatch(/입니다|습니다|이므로/);
        // "수영이에요" but "야구예요", "귤을" but "포도를", whatever the item is
        for (const [found, syllable, ending] of text.matchAll(
          /([가-힣])'?(이에요|예요|을|를)(?=[\s,.])/g,
        )) {
          // The season is a word of its own, not 가 with a particle
          if (found === '가을') continue;
          const consonant = finalOf(syllable) !== 0;
          if ('이에요을'.includes(ending) !== consonant) throw new Error(`"${found}" in "${text}"`);
        }
      }
      for (const { title, content } of p.explanations) {
        const written = content.split('\n').flatMap((line) => {
          if (line.length > 60) throw new Error(`${line.length} letters in one line: ${line}`);
          return [...line.matchAll(SUMS)].map(([sum]) => sum);
        });
        for (const sum of written) {
          const values = sum.split(' = ').map(workOut);
          for (const value of values) expect(value).toBeCloseTo(values[0], 9);
          sums++;
        }
        // A step with a sum also says what the sum is for
        if (written.length && !/[가-힣]+요[.,]/.test(content))
          throw new Error(`${title} only calculates: ${content}`);
      }

      const said = p.explanations.map((e) => e.content);
      if (p.subtopic === '자료를 보고 백분율 구하기') {
        // The share is written as a fraction first, then turned into a percent
        const [total, count] = group(p.question, /학생 (\d+)명[이의] .+ 항목이 (\d+)명이었습니다/);
        expect(said[0]).toContain(`분수로 나타내면 ${count}/${total}`);
        expect(said[1].split('\n')[1]).toStartWith(`${count}/${total} × 100 = `);
      }
      if (/항목의 수 구하기|길이 구하기/.test(p.subtopic)) {
        // The whole, times the percent out of 100
        const whole = group(p.question, /(?:모두|전체 길이가) (\d+)(?:명|cm)일 때/)[0];
        expect(said.at(-1)).toMatch(new RegExp(`^${whole} × \\d+/100 = \\d+/100 = ${answer}\n`));
      }
      if (p.subtopic.startsWith('가려진')) {
        // The three captions that show are added before they are taken from 100
        expect(said[0]).toMatch(/^보이는 백분율을 모두 더하면 \d+ \+ \d+ \+ \d+ = \d+/);
        expect(said[1]).toMatch(/^백분율의 합계는 100%예요\.\n100 - \d+ = \d+/);
      }
    }
  }
  expect(sums).toBeGreaterThan(RUNS);
});

test('two bands are drawn to scale, share their colors and say every percent aloud', () => {
  for (let i = 0; i < 1000; i++) {
    const p = generateGraphsProblem(i % 2 ? 'medium' : 'hard');
    if (p.subtopic !== TWO_BANDS) continue;
    const { bands } = p.visual as Bands;
    const figures = renderToStaticMarkup(
      createElement(ProblemDiagram, { visual: p.visual as Bands }),
    )
      .split('<figure')
      .slice(1);
    expect(figures).toHaveLength(2);
    const colors = figures.map((figure, n) => {
      const { title, items } = bands[n];
      expect(figure).toContain(`>${title}</figcaption>`);
      expect(figure).toContain(
        `aria-label="${title}: ${items.map((item) => `${item.label} ${item.percent}%`).join(', ')}"`,
      );
      const parts = [
        ...figure.matchAll(/<rect x="([\d.]+)"[^>]* width="([\d.]+)"[^>]* fill="(\S+)"/g),
      ];
      const total = parts.reduce((sum, part) => sum + Number(part[2]), 0);
      expect(parts.map((part) => (Number(part[2]) / total) * 100)).toEqual(
        items.map((item) => expect.closeTo(item.percent, 9)),
      );
      // Each part starts where the one before it ends
      parts.slice(1).forEach((part, k) => {
        expect(Number(part[1])).toBeCloseTo(Number(parts[k][1]) + Number(parts[k][2]), 9);
      });
      return parts.map((part) => part[3]);
    });
    expect(colors[0]).toEqual(colors[1]);
    expect(new Set(colors[0]).size).toBe(4);
  }
});

test('choosing a graph covers every graph, every position and enough different questions', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as Difficulty[]) {
    const answers = new Set<unknown>();
    const questions = new Set<string>();
    const named = new Set<string>();
    for (let i = 0; i < 4000; i++) {
      const p = generateGraphsProblem(difficulty);
      if (p.subtopic !== PICK_GRAPH) continue;
      answers.add(p.correctAnswer);
      questions.add(p.question);
      for (const [name] of p.question.matchAll(/(막대|꺾은선|띠|원)그래프/g)) named.add(name);
      // The hint says how to think, not which graph or number to pick
      expect(p.hint).not.toMatch(/그래프로|\d|[①②③④]/);
    }
    expect([...answers].sort()).toEqual(difficulty === 'easy' ? [1, 2, 3] : [1, 2, 3, 4]);
    expect([...named].sort()).toEqual(['꺾은선그래프', '띠그래프', '막대그래프', '원그래프']);
    expect(questions.size).toBeGreaterThan(100);
  }
});

test('the lab shows the graph that fits the chosen purpose', async () => {
  const { GraphsLab } = await importLabs(() => import('../../components/Lab/GraphsLab'));
  const lab = renderToStaticMarkup(createElement(GraphsLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  expect(lab).toContain('띠그래프와 원그래프 실험실');
  expect(lab).toContain('막대그래프가 알맞아요');
  expect(lab).toContain('막대그래프: 동화책 16권, 과학책 12권, 만화책 8권, 역사책 4권');
  // The ideas come first and are about the graph on show, which is the band at the start
  const concept = lab.match(/<section aria-labelledby[^>]*>.*?<\/section>/)?.[0] ?? '';
  expect(concept).toContain('핵심 개념');
  expect(concept.match(/<li/g)).toHaveLength(3);
  expect(concept).toContain('띠그래프는');
  expect(concept).not.toContain('원그래프');
  expect(concept).toContain('8 ÷ 20 × 100 = 40%');
  expect(lab.indexOf(concept)).toBeLessThan(lab.indexOf('백분율 = (항목의 수) ÷ (전체 수) × 100'));
  expect(lab).not.toMatch(/이므로|나타내므로/);
});

test('every number of students the lab can show is a whole percent', async () => {
  const { surveyRows } = await importLabs(() => import('../../components/Lab/GraphsLab'));
  let states = 0;
  for (let a = 1; a <= 17; a++) {
    for (let b = 1; a + b <= 18; b++) {
      for (let c = 1; a + b + c <= 19; c++) {
        states++;
        expect(surveyRows([a, b, c]).map((row) => row.percent)).toEqual(
          [a, b, c, 20 - a - b - c].map((count) => count * 5),
        );
      }
    }
  }
  expect(states).toBe(969);
});
