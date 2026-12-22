import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrismDiagram } from '../../components/Quiz/PrismDiagram';
import type { Difficulty, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { importLabs } from '../testHelpers';
import { generatePrismsProblem } from './prisms';

type Visual = Extract<ProblemVisual, { kind: 'prism' }>;
type Point = { x: number; y: number };
type Edge = { from: Point; to: Point; dashed: boolean };

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const MATCH = '전개도에서 맞닿는 변';
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '각기둥과 각뿔의 이름',
    '밑면과 옆면의 모양',
    '밑면과 옆면의 수',
    '각기둥의 구성 요소',
    '각뿔의 구성 요소',
    '각기둥과 각뿔의 높이',
    '각기둥 전개도의 면의 수',
  ],
  medium: [
    '각기둥과 각뿔의 이름',
    '각기둥의 구성 요소',
    '각뿔의 구성 요소',
    '밑면의 변의 수 구하기',
    '각기둥과 각뿔 비교',
    '각기둥 전개도의 옆면의 가로',
    '전개도를 접어 만든 각기둥',
    MATCH,
    '모든 모서리의 길이의 합',
  ],
  hard: [
    '각기둥의 구성 요소',
    '각뿔의 구성 요소',
    '밑면의 변의 수 구하기',
    '각기둥과 각뿔 비교',
    '모든 모서리의 길이의 합',
    '모서리의 길이의 합으로 길이 구하기',
    '옆면의 가로로 밑면의 한 변 구하기',
    '각기둥 전개도의 둘레',
  ],
};

// 면, 모서리, 꼭짓점 of each solid, written out by hand
const COUNTS: Record<string, Record<string, number>> = {
  삼각기둥: { 면: 5, 모서리: 9, 꼭짓점: 6 },
  사각기둥: { 면: 6, 모서리: 12, 꼭짓점: 8 },
  오각기둥: { 면: 7, 모서리: 15, 꼭짓점: 10 },
  육각기둥: { 면: 8, 모서리: 18, 꼭짓점: 12 },
  칠각기둥: { 면: 9, 모서리: 21, 꼭짓점: 14 },
  팔각기둥: { 면: 10, 모서리: 24, 꼭짓점: 16 },
  삼각뿔: { 면: 4, 모서리: 6, 꼭짓점: 4 },
  사각뿔: { 면: 5, 모서리: 8, 꼭짓점: 5 },
  오각뿔: { 면: 6, 모서리: 10, 꼭짓점: 6 },
  육각뿔: { 면: 7, 모서리: 12, 꼭짓점: 7 },
  칠각뿔: { 면: 8, 모서리: 14, 꼭짓점: 8 },
  팔각뿔: { 면: 9, 모서리: 16, 꼭짓점: 9 },
};
const SOLIDS = Object.keys(COUNTS);
const PREFIXES = ['삼각', '사각', '오각', '육각', '칠각', '팔각'];
const sidesOf = (text: string) => PREFIXES.indexOf(text.slice(0, 2)) + 3;
const kindOf = (name: string) => (name.endsWith('기둥') ? '각기둥' : '각뿔');
// The one solid that fits, so a question with two answers fails here
const only = (fits: (name: string) => boolean) => {
  const found = SOLIDS.filter(fits);
  expect(found).toHaveLength(1);
  return found[0];
};
const nameIn = (text: string) => text.match(/[삼사오육칠팔]각(?:기둥|뿔)/g) ?? [];
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const length = (label?: string) => Number(label?.replace('cm', ''));

const attribute = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
const lines = (html: string) =>
  [...html.matchAll(/<line[^>]*>/g)].map(([tag]) => ({
    from: { x: Number(attribute(tag, 'x1')), y: Number(attribute(tag, 'y1')) },
    to: { x: Number(attribute(tag, 'x2')), y: Number(attribute(tag, 'y2')) },
    stroke: attribute(tag, 'stroke'),
    dashed: tag.includes('stroke-dasharray'),
  }));
const draw = (visual: Visual) => renderToStaticMarkup(createElement(PrismDiagram, visual));
const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;

// Folds the drawn net in the head: both marks are looked up by where they are on the picture
function meets(visual: Visual, first: string, second: string) {
  const html = draw(visual);
  const all = lines(html);
  const base = (html.match(/<polygon[^>]*points="([^"]*)"/)?.[1] ?? '').split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return { x, y };
  });
  // The upper base stands on its lowest edge, the fold it shares with a side face
  const ground = Math.max(...base.map((p) => p.y));
  const shared = base.filter((p) => Math.abs(p.y - ground) < 0.01).sort((a, b) => a.x - b.x);
  expect(shared).toHaveLength(2);
  const [left, right] = shared;
  // Around the base from the left end of the fold, passing its right end first
  const start = base.indexOf(left);
  const step = base[(start + 1) % base.length] === right ? 1 : -1;
  const around = base.map((_, k) => base[(start + step * k + base.length * k) % base.length]);
  // How many edges to the right of the fold a mark sits, on the base or along the row of side faces
  const place = (text: string) => {
    const mark = all.filter((l) => l.stroke === '#d97706')[
      visual.marks?.findIndex((m) => m.text === text) ?? -1
    ];
    if (Math.abs(mark.from.y - ground) < 0.01 && Math.abs(mark.to.y - ground) < 0.01) {
      const steps = (Math.min(mark.from.x, mark.to.x) - left.x) / (right.x - left.x);
      return (Math.round(steps) + visual.sides) % visual.sides;
    }
    return around.findIndex((p, k) => {
      const next = around[(k + 1) % around.length];
      return (
        (near(p, mark.from) && near(next, mark.to)) || (near(p, mark.to) && near(next, mark.from))
      );
    });
  };
  expect(place(first)).toBeGreaterThan(0);
  return place(first) === place(second);
}

// The answer worked out again from the question and the picture only
function solve(question: string, subtopic: string, visual?: Visual): number {
  const [body, ...choices] = question.split('\n');
  const options = choices.map((choice) => choice.slice(2));
  const n = numbers(body);
  const names = nameIn(body);
  const labels = visual?.labels ?? {};
  const pick = (right: string) => {
    expect(options.filter((option) => option === right)).toHaveLength(1);
    expect(new Set(options).size).toBe(3);
    return options.indexOf(right) + 1;
  };
  const drawn = () => {
    if (!visual) throw new Error('no picture');
    return PREFIXES[visual.sides - 3] + (visual.solid === 'pyramid' ? '뿔' : '기둥');
  };
  const regular = () => sidesOf(body.match(/정([삼사오육칠팔]각)형/)?.[1] ?? '');
  const kind = body.includes('각뿔') ? '각뿔' : '각기둥';
  const asked = body.match(/(면|모서리|꼭짓점)[은는] 모두 몇 개인가요/)?.[1] ?? '';

  switch (subtopic) {
    case '각기둥과 각뿔의 이름': {
      if (body.startsWith('그림과 같은')) return pick(drawn());
      const count = [...body.matchAll(/(면|모서리|꼭짓점)[이가] (\d+)개/g)];
      if (count.length > 0) {
        const fits = (name: string) =>
          count.every(([, part, c]) => COUNTS[name][part] === Number(c));
        return pick(
          only((name) => fits(name) && (count.length > 1 || name.endsWith(kind.slice(1)))),
        );
      }
      const base = body.match(/([삼사오육칠팔]각)형/)?.[1];
      return pick(`${base}${body.includes('모두 직사각형') ? '기둥' : '뿔'}`);
    }
    case '밑면과 옆면의 모양': {
      if (body.includes('밑면은')) return pick(`${names[0].slice(0, 2)}형`);
      return pick(kindOf(names[0]) === '각기둥' ? '직사각형' : '삼각형');
    }
    case '밑면과 옆면의 수':
      if (body.includes('의 밑면은')) return kindOf(names[0]) === '각기둥' ? 2 : 1;
      return sidesOf(names[0]);
    case '각기둥 전개도의 면의 수':
      return body.includes('옆면은') ? sidesOf(names[0]) : COUNTS[names[0]].면;
    case '각기둥의 구성 요소':
    case '각뿔의 구성 요소': {
      if (body.includes('막대는')) return COUNTS[names[0]].모서리;
      if (body.includes('고무찰흙은')) return COUNTS[names[0]].꼭짓점;
      const given = body.match(/^(면|모서리|꼭짓점)[이가] (\d+)개인/);
      if (given) {
        const name = only((s) => kindOf(s) === kind && COUNTS[s][given[1]] === Number(given[2]));
        return COUNTS[name][asked];
      }
      const base = body.match(/^밑면이 ([삼사오육칠팔]각)형인/)?.[1];
      return COUNTS[base ? base + kind.slice(1) : names[0]][asked];
    }
    case '밑면의 변의 수 구하기': {
      const parts = ['면', '모서리', '꼭짓점'].filter((part) =>
        new RegExp(`(^|, |와 )${part}(의 수|이 |가 |,)`).test(body),
      );
      return sidesOf(
        only(
          (s) =>
            kindOf(s) === kind && parts.reduce((sum, part) => sum + COUNTS[s][part], 0) === n[0],
        ),
      );
    }
    case '각기둥과 각뿔 비교': {
      const two = body.match(/(면|모서리|꼭짓점)의 수의 (합|차)/);
      if (two) {
        const [a, b] = names.map((name) => COUNTS[name][two[1]]);
        return two[2] === '합' ? a + b : a - b;
      }
      const more = body.match(/의 (면|모서리|꼭짓점)보다 몇 개 더/)?.[1];
      if (more) return COUNTS[names[0]][more] - COUNTS[names[1]][more];
      if (body.includes('면의 수가 같은')) {
        const other = body.match(/같은 (각기둥|각뿔)이/)?.[1];
        const name = only((s) => kindOf(s) === other && COUNTS[s].면 === COUNTS[names[0]].면);
        return COUNTS[name][asked];
      }
      const [, from, part, count, to] =
        body.match(/(각기둥|각뿔)의 (면|모서리|꼭짓점)[이가] (\d+)개일 때, (각기둥|각뿔)의/) ?? [];
      expect(from).not.toBe(to);
      const known = only((s) => kindOf(s) === from && COUNTS[s][part] === Number(count));
      return COUNTS[known.slice(0, 2) + to.slice(1)][asked];
    }
    case '각기둥과 각뿔의 높이': {
      const h = length(labels.height);
      if (visual?.solid === 'pyramid') {
        // Height and side edge are two sides of a right triangle, so the side edge is the longer one
        const e = length(labels.edge);
        const radius = Math.sqrt(e * e - h * h);
        expect(radius).toBeGreaterThan(0);
        const side = 2 * radius * Math.sin(Math.PI / visual.sides);
        expect(visual.size?.[0]).toBeCloseTo(side, 1);
        if (labels.base) expect(length(labels.base)).toBeCloseTo(side, 9);
      } else {
        expect(labels.base).not.toBe(labels.height);
      }
      expect(names[0]).toBe(drawn());
      return h;
    }
    case '각기둥 전개도의 옆면의 가로':
      expect(labels).toEqual({ base: `${n[0]}cm`, width: '?' });
      return n[0] * regular();
    case '옆면의 가로로 밑면의 한 변 구하기':
      expect(labels).toEqual({ base: '?', width: `${n[0]}cm` });
      return n[0] / regular();
    case '전개도를 접어 만든 각기둥':
      expect(names[0]).toBe(drawn());
      expect(labels.width).not.toBe(labels.height);
      return length(body.includes('높이는') ? labels.height : labels.width);
    case '각기둥 전개도의 둘레': {
      // Every edge of every face, minus both sides of each fold: 2 bases and the row of side faces
      const sides = regular();
      const all = sides * n[0] * 2 + sides * (n[0] + n[1]) * 2;
      return all - (sides - 1) * n[1] * 2 - 2 * n[0] * 2;
    }
    case MATCH: {
      if (!visual) throw new Error('no picture');
      const right = ['①', '②', '③'].filter((text) => meets(visual, '㉠', text));
      expect(right).toHaveLength(1);
      return '①②③'.indexOf(right[0]) + 1;
    }
    case '모든 모서리의 길이의 합': {
      if (names.length > 0) return n[0] * COUNTS[names[0]].모서리;
      return kind === '각기둥' ? regular() * (n[0] * 2 + n[1]) : regular() * (n[0] + n[1]);
    }
    case '모서리의 길이의 합으로 길이 구하기': {
      if (names.length > 0) return n[0] / COUNTS[names[0]].모서리;
      const [side, total] = n;
      return total / regular() - side * (kind === '각기둥' ? 2 : 1);
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const counts: Record<string, number> = {};
  const questions = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generatePrismsProblem(difficulty);
    const answer = p.correctAnswer as number;
    const visual = p.visual as Visual | undefined;
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    questions.add(p.question + JSON.stringify(visual ?? ''));

    expect(p.topicId).toBe('prisms');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(200);
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
    expect(solve(p.question, p.subtopic, visual)).toBe(answer);

    // Only the two subtopics with written choices use more than one line
    const [body, ...choices] = p.question.split('\n');
    const written = ['각기둥과 각뿔의 이름', '밑면과 옆면의 모양'].includes(p.subtopic);
    expect(choices.map((choice) => choice[0])).toEqual(written ? ['①', '②', '③'] : []);
    // Numbers given in the sentence are never the answer itself
    if (!written) expect(numbers(body)).not.toContain(answer);

    expect(p.hint).not.toMatch(/\d/);
    expect(p.explanations.map((e) => e.title.split(':')[0])).toEqual(
      p.explanations.map((_, k) => `${k + 1}단계`),
    );
    expect(p.explanations.at(-1)?.content).toMatch(new RegExp(`(?<!\\d)${answer}(번|개|cm)`));

    if (!visual) continue;
    expect(visual.sides).toBeGreaterThanOrEqual(3);
    expect(visual.sides).toBeLessThanOrEqual(8);
    // A picture is read, not told: the name is in no label, and lengths come from the question
    const labels = Object.values(visual.labels ?? {});
    for (const label of labels) {
      expect(label).toMatch(/^(\?|\d+cm)$/);
      if (label !== '?' && !body.startsWith('그림과 같은')) expect(body).toContain(label);
    }
    if (!body.startsWith('그림과 같은')) expect(labels).not.toContain(`${answer}cm`);
    // The solid in the picture is the one in the question
    const [name] = nameIn(body);
    if (name) {
      expect(sidesOf(name)).toBe(visual.sides);
      expect(kindOf(name)).toBe(visual.solid === 'pyramid' ? '각뿔' : '각기둥');
    }
    const base = body.match(/정([삼사오육칠팔]각)형/)?.[1];
    if (base) expect(sidesOf(base)).toBe(visual.sides);
    // Side edges reach past the middle of the base, or the faces of the pyramid would never close
    if (visual.solid === 'pyramid' && visual.labels?.base && visual.size) {
      const side = visual.size[0];
      const radius = side / (2 * Math.sin(Math.PI / visual.sides));
      const edges = [length(visual.labels.edge), answer].filter((e) => !Number.isNaN(e));
      expect(Math.max(...edges)).toBeGreaterThan(radius);
      expect(visual.size[1]).toBeGreaterThan(0);
    }
  }
  expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.3);
  expect(questions.size).toBeGreaterThan(200);
});

test('choices put the right answer in every place', () => {
  const places: Record<string, Set<unknown>> = {};
  for (let i = 0; i < 3000; i++) {
    const p = generatePrismsProblem(i % 2 ? 'easy' : 'medium');
    if (!/이름|모양$|맞닿는/.test(p.subtopic)) continue;
    places[p.subtopic] ??= new Set();
    places[p.subtopic].add(p.correctAnswer);
  }
  expect(Object.keys(places)).toHaveLength(3);
  for (const seen of Object.values(places)) expect([...seen].sort()).toEqual([1, 2, 3]);
});

// Corners of the convex hull, by gift wrapping
function hull(points: Point[]) {
  const start = points.reduce((a, p) => (p.x < a.x || (p.x === a.x && p.y < a.y) ? p : a));
  const corners = [start];
  for (;;) {
    const last = corners[corners.length - 1];
    const next = points
      .filter((p) => !near(p, last))
      .reduce((a, p) =>
        (a.x - last.x) * (p.y - last.y) - (a.y - last.y) * (p.x - last.x) < 0 ? p : a,
      );
    if (near(next, start)) return corners;
    corners.push(next);
  }
}

test('sketches dash exactly the edges that are out of sight', () => {
  // Seen from above, the front of the base is on the outline of the drawing and its back is inside it.
  // So an edge of the base shows when it lies on the outline, and an edge going up from a corner
  // of the base shows when that corner does.
  const sizes: ([number, number] | undefined)[] = [undefined, [2, 12], [9, 3], [5, 5], [6, 10]];
  for (const solid of ['prism', 'pyramid'] as const) {
    for (let sides = 3; sides <= 8; sides++) {
      for (const size of sizes) {
        const edges: Edge[] = lines(draw({ kind: 'prism', solid, sides, size }));
        expect(edges).toHaveLength(sides * (solid === 'prism' ? 3 : 2));
        const corners: Point[] = [];
        for (const p of edges.flatMap((e) => [e.from, e.to])) {
          if (!corners.some((c) => near(c, p))) corners.push(p);
        }
        expect(corners).toHaveLength(solid === 'prism' ? sides * 2 : sides + 1);
        // No two corners run into each other
        for (const [i, a] of corners.entries()) {
          for (const b of corners.slice(i + 1))
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(5);
        }
        const outline = hull(corners);
        const place = (p: Point) => outline.findIndex((c) => near(c, p));
        const degree = (p: Point) => edges.filter((e) => near(e.from, p) || near(e.to, p)).length;
        // Bottom corners: the lower end of an upright edge, or every corner but the top of the pyramid
        const apex = corners.reduce((a, c) => (c.y < a.y ? c : a));
        const isBottom = (p: Point) =>
          solid === 'pyramid'
            ? !near(p, apex)
            : edges.some(
                (e) =>
                  Math.abs(e.from.x - e.to.x) < 0.01 && near(e.from.y > e.to.y ? e.from : e.to, p),
              );
        expect(corners.filter(isBottom)).toHaveLength(sides);
        for (const corner of corners.filter(isBottom)) expect(degree(corner)).toBe(3);
        let hidden = 0;
        for (const edge of edges) {
          const [a, b] = [place(edge.from), place(edge.to)];
          const ends = [edge.from, edge.to].filter(isBottom);
          let visible = true;
          if (ends.length === 2) {
            const gap = Math.abs(a - b);
            visible = a >= 0 && b >= 0 && (gap === 1 || gap === outline.length - 1);
          } else if (ends.length === 1) {
            visible = place(ends[0]) >= 0;
          }
          expect(edge.dashed).toBe(!visible);
          if (!visible) hidden++;
        }
        expect(hidden).toBeGreaterThanOrEqual(3);
      }
    }
  }
});

test('nets have a row of side faces as wide as the perimeter of each base', () => {
  for (let sides = 3; sides <= 8; sides++) {
    for (const size of [undefined, [2, 12], [9, 3]] as ([number, number] | undefined)[]) {
      const html = draw({ kind: 'prism', solid: 'prism-net', sides, size });
      const row = html.match(/<rect[^>]*>/)?.[0] ?? '';
      const bases = [...html.matchAll(/<polygon[^>]*points="([^"]*)"/g)].map(([, text]) =>
        text.split(' ').map((pair) => {
          const [x, y] = pair.split(',').map(Number);
          return { x, y };
        }),
      );
      expect(bases).toHaveLength(2);
      const top = Number(attribute(row, 'y'));
      const bottom = top + Number(attribute(row, 'height'));
      for (const [i, base] of bases.entries()) {
        expect(base).toHaveLength(sides);
        const edges = base.map((p, k) => {
          const next = base[(k + 1) % sides];
          return Math.hypot(next.x - p.x, next.y - p.y);
        });
        for (const edge of edges) expect(edge).toBeCloseTo(edges[0], 6);
        expect(edges.reduce((sum, edge) => sum + edge, 0)).toBeCloseTo(
          Number(attribute(row, 'width')),
          6,
        );
        // One base stands on the row and the other hangs below it
        const touching = base.filter((p) => Math.abs(p.y - (i === 0 ? top : bottom)) < 0.01);
        expect(touching).toHaveLength(2);
        for (const p of base) expect(i === 0 ? p.y <= top + 0.01 : p.y >= bottom - 0.01).toBe(true);
      }
      // Folds: between neighboring side faces and where each base is joined
      expect(lines(html).filter((l) => l.dashed)).toHaveLength(sides + 1);
    }
  }
});

test('pictures stay inside the frame and keep the name to themselves', () => {
  const labels = { base: '12cm', height: '15cm', edge: '17cm', width: '96cm' };
  for (const solid of ['prism', 'pyramid', 'prism-net'] as const) {
    for (let sides = 3; sides <= 8; sides++) {
      for (const size of [undefined, [2, 15], [12, 3]] as ([number, number] | undefined)[]) {
        const html = draw({ kind: 'prism', solid, sides, size, labels });
        expect(html).not.toMatch(/NaN|undefined|Infinity/);
        expect(html).toContain('role="img"');
        expect(html).toMatch(/aria-label="입체도형의 (겨냥도|전개도)"/);
        expect(html).toContain('12cm');
        for (const { from, to } of lines(html)) {
          for (const p of [from, to]) {
            expect(p.x).toBeGreaterThanOrEqual(3);
            expect(p.x).toBeLessThanOrEqual(237);
            expect(p.y).toBeGreaterThanOrEqual(3);
            expect(p.y).toBeLessThanOrEqual(187);
          }
        }
        // A bold 15px letter is at most about 9.5px wide
        for (const [tag, text] of html.matchAll(/<text[^>]*>([^<]*)/g)) {
          const x = Number(attribute(tag, 'x'));
          const wide = text.length * 9.5;
          const start = { start: x, middle: x - wide / 2, end: x - wide }[
            attribute(tag, 'text-anchor') as 'start' | 'middle' | 'end'
          ];
          expect(start).toBeGreaterThanOrEqual(0);
          expect(start + wide).toBeLessThanOrEqual(240);
          expect(Number(attribute(tag, 'y'))).toBeLessThanOrEqual(182);
        }
      }
    }
  }
});

test('a prism is drawn to scale, or says that a low height is drawn taller', () => {
  // Every size the sliders of the lab can reach
  for (let sides = 3; sides <= 8; sides++) {
    for (let side = 2; side <= 9; side++) {
      const around = side * sides;
      const before = { prism: '', 'prism-net': '' };
      for (let height = 2; height <= 15; height++) {
        const at = `${sides} sides, ${side} x ${height}`;
        const labels = { base: `${side}cm`, height: `${height}cm` };
        const [sketch, net] = (['prism', 'prism-net'] as const).map((solid) => {
          const html = draw({ kind: 'prism', solid, sides, size: [side, height], labels });
          // Another height always gives another picture, not only another label
          const picture = html.replace(/<text.*?<\/text>|<p .*?<\/p>/g, '');
          if (picture === before[solid]) throw new Error(`same ${solid}: ${at}`);
          before[solid] = picture;
          return html;
        });
        const row = net.match(/<rect[^>]*>/)?.[0] ?? '';
        const [wide, tall] = ['width', 'height'].map((name) => Number(attribute(row, name)));
        const toScale = Math.abs(tall / wide - height / around) < 1e-6;
        for (const html of [sketch, net]) {
          if (html.includes('실제보다') === toScale) throw new Error(`note: ${at}`);
        }
        // The longer of two lengths is also the longer one in the picture
        for (const [drawn, real] of [
          [wide, around],
          [wide / sides, side],
        ]) {
          const order = Math.abs(tall - drawn) < 1e-6 ? 0 : Math.sign(tall - drawn);
          if (order !== Math.sign(height - real)) throw new Error(`order: ${at}`);
        }
      }
    }
  }
});

test('no line of a sketch runs through a label', () => {
  // Whether a segment passes through a box, by cutting it down to the part inside each pair of sides
  const crosses = ({ from, to }: { from: Point; to: Point }, box: { min: Point; max: Point }) => {
    let [start, end] = [0, 1];
    for (const axis of ['x', 'y'] as const) {
      const run = to[axis] - from[axis];
      const [a, b] = [box.min[axis] - from[axis], box.max[axis] - from[axis]];
      if (run === 0) {
        if (a > 0 || b < 0) return false;
        continue;
      }
      start = Math.max(start, Math.min(a / run, b / run));
      end = Math.min(end, Math.max(a / run, b / run));
    }
    return start < end;
  };
  const cases: [Visual['solid'], Visual['labels']][] = [
    ['prism', { height: '높이' }],
    ['prism', { base: '9cm', height: '12cm' }],
    ['pyramid', { height: '높이' }],
    ['pyramid', { height: '12cm', edge: '13cm' }],
    ['pyramid', { base: '8cm', height: '15cm', edge: '17cm' }],
  ];
  const sizes: ([number, number] | undefined)[] = [undefined, [2, 15], [5, 5], [8, 15], [12, 3]];
  for (const [solid, labels] of cases) {
    for (let sides = 3; sides <= 8; sides++) {
      for (const size of sizes) {
        const html = draw({ kind: 'prism', solid, sides, size, labels });
        const texts = [...html.matchAll(/<text[^>]*>([^<]*)/g)];
        expect(texts).toHaveLength(Object.keys(labels ?? {}).length);
        for (const [tag, text] of texts) {
          const [x, y] = [Number(attribute(tag, 'x')), Number(attribute(tag, 'y'))];
          const wide = [...text].reduce((sum, letter) => sum + (letter >= '가' ? 15 : 9.5), 0);
          const left = { start: x, middle: x - wide / 2, end: x - wide }[
            attribute(tag, 'text-anchor') as 'start' | 'middle' | 'end'
          ];
          expect(left).toBeGreaterThanOrEqual(0);
          expect(left + wide).toBeLessThanOrEqual(240);
          const box = { min: { x: left, y: y - 7 }, max: { x: left + wide, y: y + 7 } };
          for (const edge of lines(html)) {
            if (crosses(edge, box)) throw new Error(`${solid} ${sides} ${size}: ${text}`);
          }
        }
      }
    }
  }
});

test('the lab shows the counts, the rule and the net', async () => {
  const { PrismsLab } = await importLabs(() => import('../../components/Lab/PrismsLab'));
  const lab = renderToStaticMarkup(createElement(PrismsLab)).replaceAll('<!-- -->', '');
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  for (const text of ['육각기둥', '6 + 2 = 8', '6 × 3 = 18', '6 × 2 = 12', '4 × 6 = 24cm']) {
    expect(lab).toContain(text);
  }
  expect(lab).toContain('입체도형의 전개도');
});
