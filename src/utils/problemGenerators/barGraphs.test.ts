import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AxisGraphDiagram } from '../../components/Quiz/AxisGraphDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateProblemStrict as generateProblem } from '.';
import { generateBarGraphsProblem } from './barGraphs';

type Visual = Extract<ProblemVisual, { kind: 'axis-graph' }>;
type Attrs = Record<string, string>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 500;
const FACTS = '막대그래프를 보고 알 수 있는 사실';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '막대그래프의 가로와 세로',
    '막대그래프 눈금 한 칸의 크기',
    '막대그래프에서 수 읽기',
    '가장 많은 것과 적은 것 찾기',
    '표와 막대그래프 비교하기',
    '자료를 막대그래프로 나타내기',
  ],
  medium: [
    '막대그래프에서 차 구하기',
    '막대그래프에서 합 구하기',
    '막대그래프 완성하기',
    '모르는 막대의 수 구하기',
    '막대의 길이로 몇 배인지 알아보기',
    '기준보다 많거나 적은 항목의 수',
    FACTS,
    '그림그래프를 막대그래프로 나타내기',
    '막대그래프에 필요한 눈금의 칸 수',
  ],
  hard: [
    '모르는 막대 두 개 구하기',
    '모르는 막대의 칸 수 구하기',
    '눈금 한 칸의 크기를 바꾸어 나타내기',
    '막대의 칸 수로 수 구하기',
    '알맞은 눈금 한 칸의 크기 정하기',
    FACTS,
  ],
};
const TEXT_ONLY = [
  '표와 막대그래프 비교하기',
  '자료를 막대그래프로 나타내기',
  '그림그래프를 막대그래프로 나타내기',
  '막대그래프에 필요한 눈금의 칸 수',
  '막대의 칸 수로 수 구하기',
  '알맞은 눈금 한 칸의 크기 정하기',
];

const add = (values: number[]) => values.reduce((a, b) => a + b, 0);
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

const draw = (visual: Visual) => renderToStaticMarkup(createElement(AxisGraphDiagram, visual));
const tags = (html: string, tag: string): Attrs[] =>
  [...html.matchAll(new RegExp(`<${tag} ([^>]*?)/?>(?:([^<]*)</${tag}>)?`, 'g'))].map(
    ([, attrs, text]) => ({
      text,
      ...Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])),
    }),
  );

// What a child reads off the picture alone: the end of each bar against the numbers on the axis
function readPicture(visual: Visual) {
  const html = draw(visual);
  const lying = visual.horizontal ?? false;
  const [along, across] = lying ? ['x', 'y'] : ['y', 'x'];
  const texts = tags(html, 'text');
  // A number beside the axis is written 4 below its line, one under the axis exactly at its line
  const marks = texts
    .filter((t) => /^\d+$/.test(t.text) && !t['font-weight'])
    .map((t) => ({ value: Number(t.text), at: Number(t[along]) - (lying ? 0 : 4) }));
  const [first, last] = [marks[0], marks[marks.length - 1]];
  const valueAt = (at: number) =>
    first.value + ((at - first.at) / (last.at - first.at)) * (last.value - first.value);
  const rects = tags(html, 'rect');
  const bars = visual.items.map(({ label }) => {
    // A long name takes two lines, one above the other
    const name = texts.find((t) => t['font-weight'] && label.startsWith(t.text)) as Attrs;
    const middle = Number(name[across]) - (lying ? 4 : 0);
    const bar = rects.find((r) => {
      const [start, size] = lying ? [+r.y, +r.height] : [+r.x, +r.width];
      return start < middle && middle < start + size;
    });
    const end = bar && (lying ? Number(bar.x) + Number(bar.width) : Number(bar.y));
    return { label, value: end === undefined ? null : Math.round(valueAt(end) * 100) / 100 };
  });
  // Lines across the bars, one for each square
  const lines = tags(html, 'line').filter((l) => l[`${along}1`] === l[`${along}2`]);
  const cell = Math.abs(valueAt(+lines[1][`${along}1`]) - valueAt(+lines[0][`${along}1`]));
  return { bars, step: Math.round(cell * 100) / 100 };
}

const choicesOf = (question: string) =>
  question
    .split('\n')
    .slice(1)
    .map((line) => line.slice(2));

// True or not, going by the picture only
function holds(statement: string, bars: { label: string; value: number }[], step: number) {
  const value = (label: string) => bars.find((bar) => bar.label === label)?.value ?? Number.NaN;
  const named = bars
    .filter((bar) => statement.includes(bar.label))
    .sort((a, b) => statement.indexOf(a.label) - statement.indexOf(b.label))
    .map((bar) => bar.label);
  const n = numbers(statement.replace(/\d반/g, ''));
  if (statement.includes('눈금 한 칸은')) return n[0] === step;
  if (statement.includes('합계는')) return n[0] === add(bars.map((bar) => bar.value));
  if (statement.includes('가장 많은'))
    return value(named[0]) === Math.max(...bars.map((bar) => bar.value));
  if (statement.includes('더 많습니다')) return value(named[0]) - value(named[1]) === n[0];
  if (statement.includes('배입니다')) return value(named[0]) === value(named[1]) * n[0];
  throw new Error(`unknown statement "${statement}"`);
}

// The answer worked out again from the question and the picture
function solve(p: Problem): number {
  const visual = p.visual as Visual | undefined;
  const [ask] = p.question.split('\n');
  const body = ask.replace(/^.+?(막대그래프입니다|나타내고 있습니다)\. /, '');
  // 1반 and 4학년 are names, not amounts
  const n = numbers(body.replace(/\d(반|학년)/g, ''));

  if (!visual) {
    switch (p.subtopic) {
      case '표와 막대그래프 비교하기': {
        const wanted = /한눈에/.test(ask) ? '막대그래프' : '표';
        expect(/한눈에/.test(ask)).not.toBe(/합계|읽지 않고/.test(ask));
        const [, one, two] = ask.match(/① (.+), ② (.+) 중 몇 번/) ?? [];
        expect([one, two].sort()).toEqual(['막대그래프', '표']);
        return one === wanted ? 1 : 2;
      }
      case '자료를 막대그래프로 나타내기':
        return n[0] / n[1];
      case '그림그래프를 막대그래프로 나타내기': {
        const [big, small, bigs, smalls, step] = n;
        expect([big, small]).toEqual([10, 1]);
        return (big * bigs + small * smalls) / step;
      }
      case '막대그래프에 필요한 눈금의 칸 수':
        return Math.max(...n.slice(0, -1)) / n[n.length - 1];
      case '막대의 칸 수로 수 구하기': {
        const [cells, value, gap] = n;
        return (value / cells) * (ask.includes('더 길 때') ? cells + gap : cells - gap);
      }
      case '알맞은 눈금 한 칸의 크기 정하기': {
        const [data, rest] = body.split('입니다. ');
        const [rows, ...sizes] = numbers(rest);
        expect(sizes).toEqual([1, 2, 5, 10]);
        const values = numbers(data.replace(/\d(반|학년)/g, ''));
        const fits = sizes.filter((size) => Math.max(...values) <= rows * size);
        for (const value of values) expect(value % fits[0]).toBe(0);
        return fits[0];
      }
    }
    throw new Error(`no picture for ${p.subtopic}`);
  }

  const { bars, step } = readPicture(visual);
  const values = bars.map((bar) => bar.value ?? 0);
  // The items asked about, in the order the question names them
  const named = bars
    .filter((bar) => body.includes(bar.label))
    .sort((a, b) => body.indexOf(a.label) - body.indexOf(b.label));
  const read = (i: number) => named[i].value ?? Number.NaN;
  const hidden = bars.filter((bar) => bar.value === null).map((bar) => bar.label);

  switch (p.subtopic) {
    case '막대그래프의 가로와 세로': {
      const choices = choicesOf(p.question);
      const item = visual.itemUnit ?? '';
      const count = choices.find((choice) => visual.title?.endsWith(choice)) ?? '';
      expect(new Set(choices).size).toBe(3);
      const answer = ask.includes('막대의 길이가')
        ? count
        : ask.includes('가로가') === Boolean(visual.horizontal)
          ? count
          : item;
      return choices.indexOf(answer) + 1;
    }
    case '막대그래프 눈금 한 칸의 크기':
      return step;
    case '막대그래프에서 수 읽기':
      return read(0);
    case '가장 많은 것과 적은 것 찾기': {
      const target = /가장 (긴|많은)/.test(ask) ? Math.max(...values) : Math.min(...values);
      if (!ask.includes('몇 번째')) return target;
      expect(ask).toContain(visual.horizontal ? '위에서' : '왼쪽에서');
      return values.indexOf(target) + 1;
    }
    case '막대그래프에서 차 구하기':
      return ask.includes('가장 긴')
        ? Math.max(...values) - Math.min(...values)
        : read(0) - read(1);
    case '막대그래프에서 합 구하기':
      return ask.includes('합계') ? add(values) : read(0) + read(1);
    case '막대그래프 완성하기':
      expect(hidden).toEqual([named[0].label]);
      return n[0] / step;
    case '모르는 막대의 수 구하기':
      expect(hidden).toEqual([named[0].label]);
      return n[0] - add(values);
    case '모르는 막대의 칸 수 구하기':
      expect(hidden).toEqual([named[0].label]);
      return (n[0] - add(values)) / step;
    case '모르는 막대 두 개 구하기': {
      const [total, by] = n;
      const [more, less] = named.map((bar) => bar.label);
      expect([...hidden].sort()).toEqual([more, less].sort());
      const both = total - add(values);
      const small = body.includes('배입니다') ? both / (by + 1) : (both - by) / 2;
      const asked = body.slice(body.lastIndexOf('. '));
      return asked.includes(less) ? small : both - small;
    }
    case '막대의 길이로 몇 배인지 알아보기':
      return read(0) / read(1);
    case '기준보다 많거나 적은 항목의 수':
      return values.filter((v) => (ask.includes('보다 많은') ? v > n[0] : v < n[0])).length;
    case '눈금 한 칸의 크기를 바꾸어 나타내기':
      expect(n[0]).not.toBe(step);
      return read(0) / n[0];
    case FACTS: {
      const wrong = ask.includes('알맞지 않은');
      const shown = bars.map((bar) => ({ label: bar.label, value: bar.value ?? 0 }));
      const right = choicesOf(p.question).map((choice) => holds(choice, shown, step) !== wrong);
      // One answer only
      expect(right.filter(Boolean)).toHaveLength(1);
      return right.indexOf(true) + 1;
    }
  }
  throw new Error(`unknown subtopic ${p.subtopic}`);
}

test.each(DIFFICULTIES)('%s answers follow from the question and the picture', (difficulty) => {
  const seen = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateBarGraphsProblem(difficulty);
    seen.add(p.subtopic);
    const answer = solve(p);
    if (answer !== p.correctAnswer) {
      throw new Error(`${p.subtopic}: ${p.correctAnswer}, not ${answer}: ${JSON.stringify(p)}`);
    }
    expect(Number.isInteger(answer)).toBe(true);
    expect(answer).toBeGreaterThan(0);

    const text = [p.question, ...p.explanations.map((e) => e.content)].join(' ');
    expect(Math.max(answer, ...numbers(text))).toBeLessThanOrEqual(250);
    expect(Math.max(...numbers(p.question))).toBeLessThanOrEqual(200);
    // A hint never holds a number, so it cannot hold the answer
    expect(p.hint).not.toMatch(/\d/);
    // Brackets in a calculation come in grade 5
    expect(text).not.toMatch(/\([^()]*[+\-×÷][^()]*\)/);
    // Two texts run together would read "사과사과" or "명명"
    expect(text).not.toMatch(/(명명|개개|권권|번번|이이에요|undefined|NaN)/);
    expect(p.visual === undefined).toBe(TEXT_ONLY.includes(p.subtopic));
  }
  expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
});

test('the picture matches the words around it', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateBarGraphsProblem(difficulty);
      const visual = p.visual as Visual | undefined;
      const all = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join(' ');
      // The numbers are along the bottom when the bars lie down
      expect(all).not.toContain(visual?.horizontal ? '세로 눈금' : '가로 눈금');
      if (!visual) continue;
      const { step, to, items, title = '', unit } = visual;
      expect(to).toBe(step * 10);
      if (unit === '명') expect(p.question).toContain(title.replace('별 학생 수', ''));
      const shown = items.flatMap((item) => (item.value === null ? [] : [item.value]));
      for (const value of shown) {
        expect(value % step).toBe(0);
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThanOrEqual(to);
      }
      // No two bars tie, so "가장 긴 막대" is one bar
      expect(new Set(shown).size).toBe(shown.length);
      expect(new Set(items.map((item) => item.label)).size).toBe(items.length);
      expect(add(shown)).toBeLessThanOrEqual(200);
      // One class has about 30 students, a larger survey speaks of a school
      if (unit === '명') {
        expect(p.question.includes('네 반 학생들이')).toBe(step === 1);
        if (step === 1) expect(add(shown)).toBeLessThanOrEqual(30);
      }
      // Reading the picture aloud must not give the numbers away
      const [, label] = draw(visual).match(/aria-label="([^"]*)"/) ?? [];
      for (const item of items) {
        expect(label).toContain(
          `${item.label} ${item.value === null ? '물음표' : `${item.value / step}칸`}`,
        );
      }
      expect(label).not.toContain('한 칸은');
    }
  }
});

test('no kind of question takes over a run of back-to-back questions', () => {
  for (const difficulty of DIFFICULTIES) {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) {
      const { subtopic } = generateProblem('barGraphs', difficulty);
      counts[subtopic] = (counts[subtopic] ?? 0) + 1;
    }
    expect(Math.max(...Object.values(counts)) / 1000).toBeLessThan(0.3);
  }
});

test('every graph is drawn to scale, standing or lying', () => {
  const items = [
    { label: '사과', value: 8 },
    { label: '딸기', value: null },
    { label: '귤', value: 20 },
  ];
  for (const horizontal of [false, true]) {
    for (const from of [0, 4]) {
      const visual: Visual = {
        kind: 'axis-graph',
        type: 'bar',
        unit: '명',
        itemUnit: '과일',
        from,
        to: 24,
        step: 2,
        items,
        horizontal,
      };
      const html = draw(visual);
      const rects = tags(html, 'rect');
      expect(new Set(rects.map((r) => r[horizontal ? 'height' : 'width'])).size).toBe(1);
      expect(tags(html, 'text').filter((t) => t.text === '?')).toHaveLength(1);
      // 물결선 only when the axis skips a part: one white band and two waves
      expect(html.match(/ q/g)?.length ?? 0).toBe(from ? 3 : 0);
      expect(html.includes('물결선')).toBe(from > 0);
      if (!from) expect(readPicture(visual).bars).toEqual(items);
      // Every bar ends exactly on a line
      const lines = tags(html, 'line').map((l) => Number(horizontal ? l.x1 : l.y1));
      for (const r of rects) {
        const end = horizontal ? Number(r.x) + Number(r.width) : Number(r.y);
        expect(lines.some((line) => Math.abs(line - end) < 1e-6)).toBe(true);
      }
    }
  }
});

test('a broken line graph puts its points on the lines and skips a missing one', () => {
  const values = [10.4, 11, null, 14, 16];
  const html = draw({
    kind: 'axis-graph',
    type: 'line',
    unit: 'cm',
    itemUnit: '날짜',
    from: 10,
    to: 16,
    step: 0.2,
    items: values.map((value, i) => ({ label: `${i * 4 + 1}일`, value })),
  });
  const points = tags(html, 'circle');
  expect(points).toHaveLength(4);
  const lines = tags(html, 'line').filter((l) => l.y1 === l.y2);
  expect(lines).toHaveLength(31);
  for (const point of points) {
    expect(lines.some((l) => Math.abs(Number(l.y1) - Number(point.cy)) < 1e-6)).toBe(true);
  }
  // Two runs of two points, none across the gap
  expect(tags(html, 'polyline').map((l) => l.points.split(' ').length)).toEqual([2, 2]);
  expect(html).toContain('5일 10에서 5칸, 9일 물음표');
  expect(html).not.toMatch(/NaN|undefined|\d\.\d{6,}일/);
});

test('seven items with names of five letters fit without touching', () => {
  const names = ['텔레비전', '스마트폰', '컴퓨터', '라디오', '신문', '놀이공원길', '도서관'];
  for (const type of ['bar', 'line'] as const) {
    for (const horizontal of type === 'bar' ? [false, true] : [false]) {
      const html = draw({
        kind: 'axis-graph',
        type,
        title: '자료',
        unit: '명',
        itemUnit: '종류',
        to: 200,
        step: 10,
        horizontal,
        items: names.map((label, i) => ({ label, value: i === 3 ? null : (i + 1) * 20 })),
      });
      const [, height] = (html.match(/viewBox="0 0 240 ([\d.]+)"/) ?? []).map(Number);
      const names7 = tags(html, 'text').filter((t) => t['font-weight'] && t.text !== '?');
      const [, size] = (html.match(/font-size="([\d.]+)"/) ?? []).map(Number);
      // 218px is the narrowest the picture gets
      expect((size * 218) / 240).toBeGreaterThanOrEqual(10);
      expect(names7.map((t) => t.text).join('')).toBe(names.join(''));
      for (const t of names7) {
        const [x, y, width] = [Number(t.x), Number(t.y), t.text.length * size];
        const left = horizontal ? x - width : x - width / 2;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + width).toBeLessThanOrEqual(240);
        expect(y).toBeLessThanOrEqual(height);
        for (const other of names7) {
          const [ox, oy] = [Number(other.x), Number(other.y)];
          if (other === t || Math.abs(oy - y) >= size) continue;
          expect(Math.abs(ox - x)).toBeGreaterThanOrEqual((width + other.text.length * size) / 2);
        }
      }
    }
  }
});

// Each sum written out in a text, worked again from left to right: "8 + 6 + 10 = 24", "4 × 5 = 20"
const worked = (text: string) =>
  [...text.matchAll(/(\d+(?: [+\-×÷] \d+)+) = (\d+)/g)].map(([, left, right]) => {
    const [first, ...rest] = left.split(' ');
    let total = Number(first);
    for (let i = 0; i < rest.length; i += 2) {
      const n = Number(rest[i + 1]);
      if (rest[i] === '+') total += n;
      else if (rest[i] === '-') total -= n;
      else if (rest[i] === '×') total *= n;
      else total /= n;
    }
    return { left, total, right: Number(right) };
  });

test('explanations read the picture one short line at a time', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateBarGraphsProblem(difficulty);
      const visual = p.visual as Visual | undefined;
      const text = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join('\n');
      // 항목 is not a word of grade 4, and a long "~이므로" sentence is two short ones
      expect(text).not.toMatch(/항목|므로/);
      for (const { content } of p.explanations) {
        for (const line of content.split('\n')) expect(line.length).toBeLessThanOrEqual(48);
      }
      for (const { left, total, right } of worked(text)) {
        expect(`${left} = ${total}`).toBe(`${left} = ${right}`);
      }
      if (!visual) continue;
      const { bars, step } = readPicture(visual);
      const size = `${step * 5} ÷ 5 = ${step}${visual.unit}`;
      for (const { title, content } of p.explanations) {
        if (title.endsWith('눈금 한 칸의 크기 알아보기')) {
          expect(content).toContain(`눈금 0부터 ${step * 5}까지가 5칸`);
          expect(content).toContain(size);
        }
        if (title.endsWith('한 칸의 크기 구하기')) expect(content).toContain(size);
        if (!title.endsWith('막대 읽기')) continue;
        // "수영 6칸: 6 × 5 = 30명", "수영 막대는 6칸이에요", or "수영 6명" on lines of 1
        const read = bars.filter((bar) => content.includes(bar.label));
        expect(read.length).toBeGreaterThan(0);
        for (const { label, value } of read) {
          const [, count, of] =
            content.match(new RegExp(`${label}(?: 막대는)? (\\d+)(칸|${visual.unit})`)) ?? [];
          // A bar that is not drawn has no length to read
          expect(`${label} ${Number(count) * (of === '칸' ? step : 1)}`).toBe(`${label} ${value}`);
        }
      }
    }
  }
});

// The step a child is left to find; a hint that names it gives the method away
const LAST_STEP: Record<string, RegExp> = {
  '막대그래프에서 차 구하기': /빼/,
  '막대그래프에서 합 구하기': /더하|더해/,
  '자료를 막대그래프로 나타내기': /나누|나눗셈/,
  '막대그래프 완성하기': /나누|나눗셈/,
  '모르는 막대의 수 구하기': /빼/,
  '모르는 막대의 칸 수 구하기': /나누|나눗셈/,
  '그림그래프를 막대그래프로 나타내기': /나누|나눗셈/,
};

test('a hint points to the first step and leaves the last calculation out', () => {
  const seen = new Set<string>();
  for (let i = 0; i < RUNS * 3; i++) {
    const p = generateBarGraphsProblem(DIFFICULTIES[i % 3]);
    if (!LAST_STEP[p.subtopic]) continue;
    seen.add(p.subtopic);
    expect(p.hint).not.toMatch(LAST_STEP[p.subtopic]);
  }
  expect([...seen].sort()).toEqual(Object.keys(LAST_STEP).sort());
});

test('counting against a limit asks in a word of the survey and names what it counts', () => {
  let seen = 0;
  for (let i = 0; i < RUNS * 4; i++) {
    const p = generateBarGraphsProblem('medium');
    if (p.subtopic !== '기준보다 많거나 적은 항목의 수') continue;
    seen++;
    // "몇 가지", "몇 곳", "몇 개 반" or "몇 명", and never "항목은 몇 개"
    expect(p.question).toMatch(
      /보다 (많은|적은) [가-힣]+[은는] 모두 몇 (가지|곳|개 반|명)인가요\?$/,
    );
    const { bars } = readPicture(p.visual as Visual);
    const ask = p.question.replace(/^.+?막대그래프입니다\. /, '').replace(/\d(반|학년)/g, '');
    const [limit] = numbers(ask);
    const more = ask.includes('보다 많은');
    const wanted = bars.filter(({ value }) =>
      more ? Number(value) > limit : Number(value) < limit,
    );
    const last = p.explanations.at(-1)?.content ?? '';
    // The bar as long as the limit is told apart, the others are named one by one
    const [, same] = last.match(/^(.+) 막대는 .+ 같아서 세지 않아요\./) ?? [];
    expect(bars.find((bar) => bar.label === same)?.value).toBe(limit);
    const [, names = ''] =
      last.match(/보다 (?:많은|적은) [가-힣]+[은는] (.+?)(?:이에요|예요)\.\n/) ?? [];
    expect(names.split(', ').sort()).toEqual(wanted.map((bar) => bar.label).sort());
    expect(last).toMatch(new RegExp(`모두 ${p.correctAnswer}(가지|곳|개 반|명)(이에요|예요)\\.$`));
  }
  expect(seen).toBeGreaterThan(100);
});

test('each statement about a graph is called right or wrong as the picture shows', () => {
  for (const difficulty of ['medium', 'hard'] as Difficulty[]) {
    let seen = 0;
    for (let i = 0; i < RUNS * 3; i++) {
      const p = generateBarGraphsProblem(difficulty);
      if (p.subtopic !== FACTS) continue;
      seen++;
      const { bars, step } = readPicture(p.visual as Visual);
      const shown = bars.map((bar) => ({ label: bar.label, value: bar.value ?? 0 }));
      const choices = choicesOf(p.question);
      const verdicts =
        p.explanations.find((e) => e.title.endsWith('하나씩 확인하기'))?.content.split('\n') ?? [];
      expect(verdicts).toHaveLength(choices.length);
      choices.forEach((choice, k) => {
        const verdict = holds(choice, shown, step) ? '맞아요' : '틀려요';
        expect(verdicts[k].slice(0, 6)).toBe(`${'①②③'[k]} ${verdict}.`);
      });
    }
    expect(seen).toBeGreaterThan(50);
  }
});

test('a missing bar is found from the sum of the bars that are drawn', () => {
  const seen = new Set<string>();
  for (let i = 0; i < RUNS * 4; i++) {
    const p = generateBarGraphsProblem(i % 2 ? 'medium' : 'hard');
    const step = p.explanations.find((e) =>
      /그려진 막대의 수 더하기|모르는 두 막대의 합 구하기/.test(e.title),
    );
    if (!step) continue;
    seen.add(p.subtopic);
    const { bars } = readPicture(p.visual as Visual);
    const [first] = step.content.split('\n');
    expect(first).toContain(' + ');
    expect(numbers(first).at(-1)).toBe(add(bars.map((bar) => bar.value ?? 0)));
  }
  expect([...seen].sort()).toEqual(
    ['모르는 막대 두 개 구하기', '모르는 막대의 수 구하기', '모르는 막대의 칸 수 구하기'].sort(),
  );
});

test('the lab shows the same numbers in the graph, the table and the total', async () => {
  const { BarGraphsLab } = await importLabs(() => import('../../components/Lab/BarGraphsLab'));
  const html = renderToStaticMarkup(createElement(BarGraphsLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  const text = html.replace(/<[^>]*>/g, '');
  expect(text).toContain('8 + 6 + 10 + 3 = 27명');
  expect(html).toContain('사과 8칸, 딸기 6칸, 포도 10칸, 귤 3칸');
  expect(text).toContain('10 - 3 = 7명');
  // 40 trees on lines of 5
  expect(html).toContain('햇살 8칸, 달빛 4칸, 별빛 6칸, 무지개 2칸');
  expect(text).toContain('40 ÷ 5 = 8칸');
  // The missing bar: 46 - 34
  expect(text).toContain('16 + 8 + 10 + □ = 46명');
  expect(html).toContain('수영 물음표');
  // The ideas of the unit come before the experiments
  expect(text).toContain('핵심 개념');
  expect(text).toContain('5 × 2 = 10명');
  expect(text.indexOf('핵심 개념')).toBeLessThan(text.indexOf('1. 막대를 눌러'));
});
