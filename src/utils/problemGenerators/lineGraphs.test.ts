import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AxisGraphDiagram } from '../../components/Quiz/AxisGraphDiagram';
import type { Difficulty, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateLineGraphsProblem } from './lineGraphs';

type Visual = Extract<ProblemVisual, { kind: 'axis-graph' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const FEATURES = '꺾은선그래프의 특징';
const PICK = '막대그래프와 꺾은선그래프 고르기';
const WAVE = '물결선으로 줄일 부분 찾기';
const STEEP = '변화가 가장 큰 때와 없는 때';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    FEATURES,
    PICK,
    '꺾은선그래프의 가로와 세로',
    '꺾은선그래프의 눈금 한 칸',
    '꺾은선그래프에서 값 읽기',
    '꺾은선그래프에서 알맞은 때 찾기',
    '두 점 사이에 변한 양',
  ],
  medium: [
    PICK,
    WAVE,
    STEEP,
    '가장 많이 변한 때의 변한 양',
    '처음과 마지막의 차',
    '조사하지 않은 값 짐작하기',
    '자료를 꺾은선그래프로 나타내기',
  ],
  hard: [
    PICK,
    '가장 많이 변한 때의 변한 양',
    '조사하지 않은 값 짐작하기',
    '자료를 꺾은선그래프로 나타내기',
    '꺾은선그래프에서 지워진 값 구하기',
    '꺾은선그래프의 눈금 바꾸기',
    '차를 이용하여 때 찾기',
  ],
};

// Written out by hand, independent of the generator's own list
const TRUE_STATEMENTS = [
  '시간에 따라 변하는 모습을 알아보기 쉽습니다.',
  '조사하지 않은 중간의 값을 짐작할 수 있습니다.',
  '선이 많이 기울어질수록 변화가 큽니다.',
  '선이 기울어지지 않은 곳은 변화가 없습니다.',
  '자료의 값을 점으로 찍고 점들을 선분으로 이어 그립니다.',
  '선이 오른쪽 위로 올라가면 값이 커진 것입니다.',
  '필요 없는 부분을 물결선으로 줄이면 변화가 더 잘 보입니다.',
];
const FALSE_STATEMENTS = [
  '자료의 값을 막대의 길이로 나타냅니다.',
  '선이 많이 기울어질수록 변화가 작습니다.',
  '선이 기울어지지 않은 곳은 변화가 가장 큽니다.',
  '점들을 이을 때에는 둥글게 굽은 선을 씁니다.',
  '선이 오른쪽 아래로 내려가면 값이 커진 것입니다.',
  '종류별 수를 비교할 때 가장 알맞습니다.',
  '물결선은 자료의 값이 있는 부분을 줄일 때 씁니다.',
];
const RISE = /올랐|자랐|늘었|길어졌/;
const MORE = /더 (높|큽|큰|많|무|깁|긴)/;

const numbers = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const round = (n: number) => Math.round(n * 1000) / 1000;
// The only one that fits; more than one would make the answer unclear
function only<T>(list: T[], fits: (item: T, i: number) => boolean): number {
  const found = list.flatMap((item, i) => (fits(item, i) ? [i] : []));
  expect(found).toHaveLength(1);
  return found[0];
}

// Where the line is at a height, in labels from the left: 0.5 is halfway to the second point.
// A flat part at that height gives both of its ends.
const meets = (values: number[], height: number) => {
  const found = values.slice(1).flatMap((end, i) => {
    const [a, b] = [values[i] - height, end - height];
    if (a * b > 0) return [];
    return a === b ? [i, i + 1] : [round(i + a / (a - b))];
  });
  return [...new Set(found)];
};

// The answer worked out again from the question and the picture only
function solve(question: string, subtopic: string, visual?: Visual): number {
  const [body, ...lines] = question.split('\n');
  const choices = lines.map((line) => line.slice(2));
  const ask = body.split('. ').slice(1).join('. ');

  if (subtopic === FEATURES) {
    for (const c of choices) expect([...TRUE_STATEMENTS, ...FALSE_STATEMENTS]).toContain(c);
    const wanted = body.includes('알맞지 않은') ? FALSE_STATEMENTS : TRUE_STATEMENTS;
    return only(choices, (c) => wanted.includes(c)) + 1;
  }
  if (subtopic === PICK) {
    const overTime = (c: string) => /동안/.test(c);
    for (const c of choices) expect(overTime(c)).toBe(!/별 (학생 )?수/.test(c));
    if (body.includes('짝 지었습니다')) {
      return only(choices, (c) => overTime(c) !== c.endsWith('→ 꺾은선그래프')) + 1;
    }
    return only(choices, (c) => overTime(c) === body.startsWith('꺾은선그래프')) + 1;
  }
  if (subtopic === WAVE) {
    const values = [...body.matchAll(/ (\d+(?:\.\d+)?)(?:cm|°C)(?=[,입])/g)].map((m) =>
      Number(m[1]),
    );
    expect(values).toHaveLength(5);
    return (
      only(choices, (c) => {
        const [low, high] = numbers(c);
        return values.every((v) => v < low || v > high);
      }) + 1
    );
  }

  if (!visual) throw new Error(`no picture: ${subtopic}`);
  const { items, step, from = 0, unit } = visual;
  const values = items.map((item) => item.value ?? Number.NaN);
  const changes = values.slice(1).map((v, i) => round(v - values[i]));
  // Labels in the order they appear in the sentence, "3일" but not the end of "13일"
  const named = (text: string) =>
    items
      .map(({ label }, i) => ({ i, at: text.search(new RegExp(`(?<!\\d)${label}`)) }))
      .filter(({ at }) => at >= 0)
      .sort((a, b) => a.at - b.at)
      .map(({ i }) => i);
  const amounts = [...ask.matchAll(/(\d+(?:\.\d+)?)(°C|cm|kg|L|g|회|개|권)/g)].map((m) => {
    expect(m[2]).toBe(unit);
    return Number(m[1]);
  });
  const labelNumber = (i: number) => numbers(items[i].label)[0];
  // The whole line counts, as values between two points are read from it too
  const onlyMoment = (height: number) => {
    const found = meets(values, height);
    if (found.length !== 1) throw new Error(`${height} at ${found}: ${ask} ${values}`);
    return found[0];
  };

  switch (subtopic) {
    case '꺾은선그래프의 가로와 세로': {
      const across = /시각|날짜|조사한 주|지난 시간|요일|^월$/;
      const up = /온도$|기온$|키$|물의 양$|무게$|길이$|기록$|판매량$/;
      const target = ask.includes('가로가')
        ? (c: string) => across.test(c)
        : ask.includes('세로가')
          ? (c: string) => up.test(c)
          : (c: string) => c.endsWith('의 변화');
      return only(choices, target) + 1;
    }
    case '꺾은선그래프의 눈금 한 칸':
      return step;
    case '꺾은선그래프에서 값 읽기':
      return values[named(ask)[0]];
    case '꺾은선그래프에서 알맞은 때 찾기':
      return labelNumber(onlyMoment(amounts[0]));
    case '두 점 사이에 변한 양': {
      const [a, b] = named(ask);
      expect(b - a).toBe(1);
      expect(RISE.test(ask)).toBe(values[b] > values[a]);
      return Math.abs(changes[a]);
    }
    case STEEP: {
      expect(choices).toHaveLength(4);
      expect(choices.map(named)).toEqual([0, 1, 2, 3].map((i) => [i, i + 1]));
      const sizes = changes.map(Math.abs);
      if (ask.includes('없는')) return only(sizes, (s) => s === 0) + 1;
      const [first, second] = [...sizes].sort((a, b) => b - a);
      expect(round((first - second) / step)).toBeGreaterThanOrEqual(2);
      return sizes.indexOf(first) + 1;
    }
    case '가장 많이 변한 때의 변한 양': {
      const sizes = changes.map((c) => (RISE.test(ask) ? c : -c)).filter((c) => c > 0);
      const [first, second] = [...sizes].sort((a, b) => b - a);
      expect(round((first - second) / step)).toBeGreaterThanOrEqual(2);
      return first;
    }
    case '처음과 마지막의 차':
      expect(named(ask)).toEqual([0, 4]);
      return Math.abs(round(values[4] - values[0]));
    case '조사하지 않은 값 짐작하기': {
      const [asked, known] = ask.split(/(?<=[을를]) (?=오|낮|\d)/);
      const [a, b] = named(known);
      expect(b - a).toBe(1);
      // The moment asked about is exactly halfway and not in the graph
      const minutes = (text: string) => {
        const [hour, half = 0] = numbers(text);
        return (/오후/.test(text) ? hour + 12 : hour) * 60 + half;
      };
      expect(minutes(asked) * 2).toBe(minutes(items[a].label) + minutes(items[b].label));
      return round((values[a] + values[b]) / 2);
    }
    case '자료를 꺾은선그래프로 나타내기': {
      const [i] = named(ask);
      expect(items[i].value).toBeNull();
      expect(amounts[1]).toBe(from);
      expect(body).not.toContain('나타낸');
      return round((amounts[0] - from) / step);
    }
    case '꺾은선그래프에서 지워진 값 구하기': {
      const hidden = items.findIndex((item) => item.value === null);
      if (ask.includes('변한 양이 같습니다')) {
        expect(values[hidden - 1]).not.toBe(values[hidden + 1]);
        return round((values[hidden - 1] + values[hidden + 1]) / 2);
      }
      const [i, ref] = named(ask);
      expect(i).toBe(hidden);
      expect(Math.abs(i - ref)).toBeGreaterThan(1);
      return round(values[ref] + (MORE.test(ask) ? amounts[0] : -amounts[0]));
    }
    case '꺾은선그래프의 눈금 바꾸기': {
      const [a, b] = named(ask);
      expect(amounts[0]).not.toBe(step);
      expect(b - a).toBe(1);
      return Math.abs(changes[a]) / amounts[0];
    }
    case '차를 이용하여 때 찾기': {
      const value = round(values[named(ask)[0]] + (MORE.test(ask) ? amounts[0] : -amounts[0]));
      return labelNumber(onlyMoment(value));
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const counts: Record<string, number> = {};
  const distinct: Record<string, Set<string>> = {};
  for (let i = 0; i < RUNS; i++) {
    const p = generateLineGraphsProblem(difficulty);
    const visual = p.visual as Visual | undefined;
    const answer = p.correctAnswer as number;
    const text = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join('\n');
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    distinct[p.subtopic] ??= new Set();
    distinct[p.subtopic].add(p.question + JSON.stringify(visual));
    expect(p.topicId).toBe('lineGraphs');
    expect(p.answerType).toBe('number');
    expect(answer).toBeGreaterThan(0);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(200);
    // No floating point tails, and grams end in a consonant
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity|\d\.\d{2}/);
    expect(text).not.toMatch(/g(를|가|는|와|로|예요)/);
    expect(p.explanations.at(-1)?.content).toContain(String(answer));

    if (!close(solve(p.question, p.subtopic, visual), answer)) {
      throw new Error(`${p.subtopic}: ${answer} for ${p.question} ${JSON.stringify(visual)}`);
    }

    expect(visual === undefined).toBe([FEATURES, PICK, WAVE].includes(p.subtopic));
    if (!visual) continue;
    expect(visual).toMatchObject({ kind: 'axis-graph', type: 'line' });
    expect(visual.items).toHaveLength(5);
    const from = visual.from ?? 0;
    const rows = round((visual.to - from) / visual.step);
    expect(rows).toBeGreaterThanOrEqual(5);
    expect(rows).toBeLessThanOrEqual(30);
    // Every 5th line has a number, and so does the top one
    expect(rows % 5).toBe(0);
    const shown = visual.items.filter((item) => item.value !== null);
    expect(shown.length).toBe(/지워진|나타내고 있습니다/.test(p.question) ? 4 : 5);
    for (const { value } of shown) {
      const cells = round(((value as number) - from) / visual.step);
      expect(Number.isInteger(cells) && cells > 0 && cells <= rows).toBe(true);
    }
    // Easy graphs start at 0, and steps of 0.1 are left for hard
    if (difficulty === 'easy') expect(from).toBe(0);
    if (difficulty !== 'hard') expect(visual.step).toBeGreaterThanOrEqual(1);
    if (i % 5 === 0) {
      const html = renderToStaticMarkup(createElement(AxisGraphDiagram, visual));
      expect(html).toContain('꺾은선그래프');
      expect(html.includes('>?</text>')).toBe(shown.length === 4);
    }
  }
  expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.3);
  for (const seen of Object.values(distinct)) expect(seen.size).toBeGreaterThan(60);
});

test('explanations read the points of the picture', () => {
  let read = 0;
  let found = 0;
  for (let i = 0; i < 4500; i++) {
    const p = generateLineGraphsProblem(DIFFICULTIES[i % 3]);
    if (!p.visual) continue;
    const { items, unit } = p.visual as Visual;
    const valueAt = (text: string) =>
      items.find(({ label }) => new RegExp(`^${label}(?!\\d)`).test(text))?.value;
    for (const { title, content } of p.explanations) {
      if (!title.endsWith('그래프 읽기')) continue;
      // "1일의 키는 3cm, 3일의 키는 5cm예요."
      for (const part of content.split(', ')) {
        read++;
        expect(`${part} ${valueAt(part)}`).toBe(`${part} ${numbers(part).at(-1)}`);
      }
    }
    // "세로 눈금이 14°C인 점을 찾아 아래로 내려가면 오후 4시예요."
    const [, height, label] =
      p.explanations.at(-1)?.content.match(/세로 눈금이 (.+)인 점을 찾아 .+ 내려가면 (.+)\./) ?? [];
    if (!height) continue;
    found++;
    expect(`${valueAt(label)}${unit}`).toBe(height);
    expect(numbers(label)[0]).toBe(p.correctAnswer as number);
  }
  expect(read).toBeGreaterThan(500);
  expect(found).toBeGreaterThan(200);
});

// Asking for a height the line meets only once must not leave just the graphs that keep rising
test.each([
  ['easy', '꺾은선그래프에서 알맞은 때 찾기'],
  ['hard', '차를 이용하여 때 찾기'],
] as [Difficulty, string][])(
  '%s graphs asking for a moment stay varied',
  (difficulty, subtopic) => {
    const places = [0, 0, 0, 0, 0];
    let turning = 0;
    let total = 0;
    for (let i = 0; i < 14000; i++) {
      const p = generateLineGraphsProblem(difficulty);
      if (p.subtopic !== subtopic) continue;
      const { items } = p.visual as Visual;
      const changes = items.slice(1).map((item, k) => Number(item.value) - Number(items[k].value));
      total++;
      places[items.findIndex(({ label }) => numbers(label)[0] === p.correctAnswer)]++;
      if (changes.some((c) => c > 0) && changes.some((c) => c < 0)) turning++;
    }
    // About 2000 graphs: 20% for each place and 24 to 28% that turn, with room for chance
    for (const count of places) expect(count / total).toBeGreaterThan(0.14);
    expect(turning / total).toBeGreaterThan(0.18);
  },
);

test('answers given as a number of a choice are spread over the choices', () => {
  const seen: Record<string, Set<number>> = {};
  for (let i = 0; i < 3000; i++) {
    const p = generateLineGraphsProblem(DIFFICULTIES[i % 3]);
    const lines = p.question.split('\n').slice(1);
    if (!lines.length) continue;
    expect(lines.map((l) => l[0]).join('')).toBe('①②③④'.slice(0, p.subtopic === STEEP ? 4 : 3));
    expect(new Set(lines.map((l) => l.slice(2))).size).toBe(lines.length);
    seen[p.subtopic] ??= new Set();
    seen[p.subtopic].add(p.correctAnswer as number);
  }
  for (const [subtopic, answers] of Object.entries(seen)) {
    expect([...answers].sort()).toEqual(subtopic === STEEP ? [1, 2, 3, 4] : [1, 2, 3]);
  }
});

test('hard steepest parts have a bigger change the other way or steps of 0.1', () => {
  for (let i = 0; i < 1500; i++) {
    const p = generateLineGraphsProblem('hard');
    if (p.subtopic !== '가장 많이 변한 때의 변한 양') continue;
    const { items, step } = p.visual as Visual;
    if (step < 1) continue;
    const values = items.map((item) => item.value as number);
    const sizes = values.slice(1).map((v, k) => Math.abs(v - values[k]));
    expect(Math.max(...sizes)).toBeGreaterThan(p.correctAnswer as number);
  }
});

test('the lab renders both activities', async () => {
  const { LineGraphsLab } = await importLabs(() => import('../../components/Lab/LineGraphsLab'));
  const html = renderToStaticMarkup(createElement(LineGraphsLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  expect(html).toContain('꺾은선그래프 연구실');
  expect(html).toContain('변화가 가장 커요');
  expect(html).toContain('물결선');
  expect(html.match(/<svg[^>]*role="img"/g)?.length).toBeGreaterThanOrEqual(2);
});
