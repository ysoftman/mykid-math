import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CubeNetsDiagram,
  CuboidNetDiagram,
  ShortEdgeNote,
} from '../../components/Quiz/CuboidNetDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateSolidsProblem } from './solids';

type NetVisual = Extract<ProblemVisual, { kind: 'cuboid-net' }>;
type Vector = [number, number, number];
type Rect = { x: number; y: number; width: number; height: number };
type Face = Rect & { letter: string; origin: Vector; u: Vector; v: Vector; up: Vector };
type Segment = { x1: number; y1: number; x2: number; y2: number };

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const PARALLEL = '전개도에서 평행한 면';
const JOIN = '전개도를 접었을 때 맞닿는 변';
const FIND = '정육면체의 전개도 찾기';
const CHOICE_SUBTOPICS = [PARALLEL, JOIN];
const SKETCH_SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '면·모서리·꼭짓점의 수',
    '정육면체의 모서리 길이의 합',
    '직육면체의 모서리 길이의 합',
    '정육면체의 전개도',
    '길이가 같은 모서리',
    '평행한 면',
    '직육면체의 겨냥도',
  ],
  medium: [
    '면·모서리·꼭짓점의 수',
    '정육면체의 모서리 길이의 합',
    '직육면체의 모서리 길이의 합',
    '수직인 면',
    '한 꼭짓점에서 만나는 모서리와 면',
    '평행한 면',
    '직육면체의 겨냥도',
  ],
  hard: [
    '직육면체의 모서리 길이의 합',
    '정육면체의 한 모서리 길이',
    '직육면체의 높이 구하기',
    '구성 요소의 수 계산',
    '한 꼭짓점에서 만나는 모서리와 면',
    '수직인 면',
  ],
};
const NET_SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [PARALLEL, '전개도의 접는 선', '전개도에서 한 면의 둘레와 넓이'],
  medium: [
    PARALLEL,
    '전개도에서 수직인 면',
    FIND,
    '전개도를 만들 때 자른 모서리',
    '전개도에서 변의 길이',
    '전개도에서 이어진 네 면의 길이',
    '정육면체 전개도의 둘레',
  ],
  hard: [
    '전개도에서 두 면에 모두 수직인 면',
    FIND,
    JOIN,
    '전개도로 가로·세로 구하기',
    '직육면체 전개도의 둘레',
  ],
};

const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
const add = (a: Vector, b: Vector, k = 1) => a.map((n, i) => n + b[i] * k) as Vector;
const dot = (a: Vector, b: Vector) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const minus = (a: Vector) => a.map((n) => -n) as Vector;
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);

function tags(html: string, name: string) {
  return [...html.matchAll(new RegExp(`<${name}([^>]*)>([^<]*)`, 'g'))].map(([, attrs, text]) => ({
    text,
    attrs: Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])),
  }));
}

// Reads the net back from the drawn SVG and folds it into a box, using none of the generator's tables
function readNet(visual: NetVisual) {
  const html = renderToStaticMarkup(createElement(CuboidNetDiagram, visual));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  const texts = tags(html, 'text').map(({ text, attrs }) => ({
    text,
    x: Number(attrs.x),
    y: Number(attrs.y),
  }));
  const rects: Rect[] = tags(html, 'rect').map(({ attrs }) => ({
    x: Number(attrs.x),
    y: Number(attrs.y),
    width: Number(attrs.width),
    height: Number(attrs.height),
  }));
  expect(rects).toHaveLength(6);

  const letterIn = (r: Rect) =>
    texts.find(
      (t) =>
        /^[가-바]$/.test(t.text) &&
        t.x > r.x &&
        t.x < r.x + r.width &&
        t.y > r.y &&
        t.y < r.y + r.height,
    )?.text ?? '';
  const faces: Face[] = [
    {
      ...rects[0],
      letter: letterIn(rects[0]),
      origin: [0, 0, 0],
      u: [1, 0, 0],
      v: [0, 1, 0],
      up: [0, 0, 1],
    },
  ];
  // Each face that shares a whole side with a folded one stands up from it at a right angle
  for (const f of faces) {
    for (const r of rects) {
      if (faces.some((g) => near(g.x, r.x) && near(g.y, r.y))) continue;
      const row = near(f.y, r.y) && near(f.height, r.height);
      const column = near(f.x, r.x) && near(f.width, r.width);
      const letter = letterIn(r);
      if (row && near(f.x + f.width, r.x)) {
        faces.push({
          ...r,
          letter,
          origin: add(f.origin, f.u, f.width),
          u: f.up,
          v: f.v,
          up: minus(f.u),
        });
      } else if (row && near(r.x + r.width, f.x)) {
        faces.push({
          ...r,
          letter,
          origin: add(f.origin, f.up, r.width),
          u: minus(f.up),
          v: f.v,
          up: f.u,
        });
      } else if (column && near(f.y + f.height, r.y)) {
        faces.push({
          ...r,
          letter,
          origin: add(f.origin, f.v, f.height),
          u: f.u,
          v: f.up,
          up: minus(f.v),
        });
      } else if (column && near(r.y + r.height, f.y)) {
        faces.push({
          ...r,
          letter,
          origin: add(f.origin, f.up, r.height),
          u: f.u,
          v: minus(f.up),
          up: f.v,
        });
      }
    }
  }
  expect(faces).toHaveLength(6);

  const sides = faces.flatMap((face) => {
    const [x2, y2] = [face.x + face.width, face.y + face.height];
    const at = (x: number, y: number) =>
      add(add(face.origin, face.u, x - face.x), face.v, y - face.y)
        .map((n) => Math.abs(n).toFixed(1))
        .join();
    return [
      [face.x, face.y, x2, face.y],
      [x2, face.y, x2, y2],
      [face.x, y2, x2, y2],
      [face.x, face.y, face.x, y2],
    ].map(([ax, ay, bx, by]) => ({
      face,
      length: bx - ax + by - ay,
      middle: { x: (ax + bx) / 2, y: (ay + by) / 2 },
      // Two sides with the same edge touch in the folded box
      edge: [at(ax, ay), at(bx, by)].sort().join(' '),
    }));
  });
  const lines = tags(html, 'line');
  const segment = (attrs: Record<string, string>): Segment => ({
    x1: Number(attrs.x1),
    y1: Number(attrs.y1),
    x2: Number(attrs.x2),
    y2: Number(attrs.y2),
  });
  const outline = (tags(html, 'polygon')[0].attrs.points ?? '')
    .split(' ')
    .map((point) => point.split(',').map(Number));
  return {
    html,
    texts,
    faces,
    sides,
    folds: lines.filter((l) => l.attrs['stroke-dasharray']).map((l) => segment(l.attrs)),
    marked: lines.filter((l) => !l.attrs['stroke-dasharray']).map((l) => segment(l.attrs)),
    perimeter: outline.reduce((sum, [x, y], i) => {
      const [px, py] = outline.at(i - 1) ?? [];
      return sum + Math.abs(x - px) + Math.abs(y - py);
    }, 0),
  };
}
type Net = ReturnType<typeof readNet>;

const sideNearest = (net: Net, x: number, y: number) =>
  net.sides.reduce((best, side) =>
    Math.hypot(side.middle.x - x, side.middle.y - y) <
    Math.hypot(best.middle.x - x, best.middle.y - y)
      ? side
      : best,
  );

// Pixels per cm, which has to be the same for every length written on the net
function scaleOf(net: Net): number {
  const scales = net.texts
    .filter(({ text }) => text.endsWith('cm'))
    .map(({ text, x, y }) => sideNearest(net, x, y).length / Number.parseInt(text, 10));
  expect(scales.length).toBeGreaterThan(0);
  for (const scale of scales) expect(scale).toBeCloseTo(scales[0], 6);
  return scales[0];
}

const namedFace = (net: Net, letter: string) => {
  const face = net.faces.find((f) => f.letter === letter);
  if (!face) throw new Error(`no face ${letter}`);
  return face;
};
const isParallel = (a: Face, b: Face) => a !== b && near(Math.abs(dot(a.up, b.up)), 1);
const isPerpendicular = (a: Face, b: Face) => near(dot(a.up, b.up), 0);

const rowHeight = (net: Net) =>
  net.faces.find((f) => net.faces.filter((g) => near(g.y, f.y)).length === 4)?.height ?? 0;

const SIDES = ['위쪽 변', '오른쪽 변', '아래쪽 변', '왼쪽 변'];

// The explanation has to name the faces by the letters drawn on this very net
function checkExplanations(p: Problem, net: Net) {
  const [first, last] = [p.explanations[0].content, p.explanations.at(-1)?.content ?? ''];
  const perpendicular = /수직인 면$/.test(p.subtopic);
  expect(first.includes('마주')).toBe(perpendicular || p.subtopic === PARALLEL);
  if (first.includes('마주')) {
    const pairs = [...first.matchAll(/면 ([가-바])와 면 ([가-바])/g)];
    expect(pairs.length).toBeGreaterThan(0);
    for (const [, a, b] of pairs) {
      expect(isParallel(namedFace(net, a), namedFace(net, b))).toBe(true);
    }
  }
  expect(first.includes('맞닿아')).toBe([JOIN, '전개도에서 변의 길이'].includes(p.subtopic));
  if (first.includes('맞닿아')) {
    const named = [...first.matchAll(/면 ([가-바])의 (\S+ 변)/g)].map(
      ([, letter, side]) =>
        net.sides.filter((s) => s.face === namedFace(net, letter))[SIDES.indexOf(side)],
    );
    expect(named).toHaveLength(2);
    expect(named[0].face).not.toBe(named[1].face);
    expect(named[0].edge).toBe(named[1].edge);
    const [{ x1, y1, x2, y2 }] = net.marked;
    expect(near(named[0].middle.x, (x1 + x2) / 2) && near(named[0].middle.y, (y1 + y2) / 2)).toBe(
      true,
    );
  }
  // "나머지 면 가, 다, 라, 마가 ... 4개예요." lists exactly the faces that are counted
  const list = last.match(/^(?:나머지|남은) 면 ([가-바](?:, [가-바])*)가/)?.[1].split(', ');
  expect(list !== undefined).toBe(perpendicular);
  if (list) {
    const asked = [...p.question.matchAll(/면 ([가-바])와/g)].map((m) => namedFace(net, m[1]));
    const right = net.faces.filter((f) => asked.every((face) => isPerpendicular(f, face)));
    expect(list).toEqual(right.map((f) => f.letter).sort());
  }
  if (p.subtopic === '전개도에서 한 면의 둘레와 넓이') {
    expect(first.match(/^면 ([가-바])는/)?.[1]).toBe(p.question.match(/면 ([가-바])의/)?.[1]);
  }
  // The face named in the last step is the choice that was right
  const picked = last.match(/면 ([가-바])(?:를 고르면|에 있으므로).* (\d)번/);
  if (CHOICE_SUBTOPICS.includes(p.subtopic)) {
    expect(p.question.split('\n')[Number(picked?.[2])]).toEndWith(`면 ${picked?.[1]}`);
  } else expect(picked).toBeNull();
}

function solveNet(p: Problem, net: Net): number {
  const [first, ...choices] = p.question.split('\n');
  const letters = [...first.matchAll(/면 ([가-바])(?=[와의 ])/g)].map((m) => m[1]);
  const pick = (fits: (face: Face) => boolean) => {
    const right = choices.filter((c) => fits(namedFace(net, c.at(-1) ?? '')));
    expect(right).toHaveLength(1);
    return '①②③④'.indexOf(right[0][0]) + 1;
  };
  // The side a "?" stands next to, measured on the drawing
  const unknown = () => {
    const mark = net.texts.filter(({ text }) => text === '?');
    expect(mark).toHaveLength(1);
    return sideNearest(net, mark[0].x, mark[0].y).length / scaleOf(net);
  };
  const row = () => {
    const widths = net.faces
      .filter((f) => net.faces.filter((g) => near(g.y, f.y)).length === 4)
      .map((f) => f.width);
    expect(widths).toHaveLength(4);
    const long = widths.reduce((a, b) => a + b, 0);
    // Questions call it the longer side of the rectangle, so it has to be longer than 높이
    expect(p.question).toContain('긴 변');
    expect(long).toBeGreaterThan(rowHeight(net));
    return long / scaleOf(net);
  };

  switch (p.subtopic) {
    case PARALLEL: {
      const face = namedFace(net, letters[0]);
      const meets = (other: Face) =>
        net.sides.some(
          (s) => s.face === face && net.sides.some((t) => t.face === other && t.edge === s.edge),
        );
      expect(first).toMatch(/(평행한|만나지 않는) 면은 몇 번/);
      return pick((other) => {
        expect(isParallel(face, other)).toBe(!meets(other));
        return isParallel(face, other);
      });
    }
    case JOIN: {
      expect(net.marked).toHaveLength(1);
      const { x1, y1, x2, y2 } = net.marked[0];
      const face = namedFace(net, letters[0]);
      const side = net.sides.find(
        (s) =>
          s.face === face && near(s.middle.x, (x1 + x2) / 2) && near(s.middle.y, (y1 + y2) / 2),
      );
      expect(side).toBeDefined();
      // The face that owns the colored side touches it too, so it must not be a choice
      expect(choices.some((c) => c.endsWith(letters[0]))).toBe(false);
      return pick((other) => net.sides.some((s) => s.face === other && s.edge === side?.edge));
    }
    case '전개도에서 수직인 면':
    case '전개도에서 두 면에 모두 수직인 면': {
      expect(letters).toHaveLength(p.subtopic.includes('두 면') ? 2 : 1);
      expect(new Set(letters).size).toBe(letters.length);
      return net.faces.filter((f) =>
        letters.every((letter) => isPerpendicular(f, namedFace(net, letter))),
      ).length;
    }
    case '전개도의 접는 선':
      return net.folds.length;
    case '전개도를 만들 때 자른 모서리':
      return new Set(net.sides.map((s) => s.edge)).size - net.folds.length;
    case '전개도에서 한 면의 둘레와 넓이': {
      const face = namedFace(net, letters[0]);
      const [w, h] = [face.width / scaleOf(net), face.height / scaleOf(net)];
      return first.includes('둘레') ? (w + h) * 2 : w * h;
    }
    case '전개도에서 변의 길이':
      return unknown();
    case '전개도에서 이어진 네 면의 길이':
      return row();
    case '전개도로 가로·세로 구하기':
      expect(row()).toBeCloseTo(numbers(first)[0], 6);
      return unknown();
    case '정육면체 전개도의 둘레':
    case '직육면체 전개도의 둘레':
      return net.perimeter / scaleOf(net);
  }
  throw new Error(`unknown subtopic: ${p.subtopic}`);
}

type Cell = [number, number];

// Rolls a die over the squares: it is a net when all six faces of the die touch the paper
function foldsToCube(cells: Cell[]): boolean {
  const down = new Map<string, number>();
  const roll = (row: number, col: number, [d, u, n, s, e, w]: number[]) => {
    if (down.has(`${row},${col}`) || !cells.some(([r, c]) => r === row && c === col)) return;
    down.set(`${row},${col}`, d);
    roll(row, col + 1, [e, w, n, s, u, d]);
    roll(row, col - 1, [w, e, n, s, d, u]);
    roll(row - 1, col, [n, s, u, d, e, w]);
    roll(row + 1, col, [s, n, d, u, e, w]);
  };
  roll(...cells[0], [0, 1, 2, 3, 4, 5]);
  return cells.length === 6 && down.size === 6 && new Set(down.values()).size === 6;
}

// The same shape turned or flipped gives the same key
function shapeKey(cells: Cell[]): string {
  const keys: string[] = [];
  let turned = cells;
  for (let i = 0; i < 4; i++) {
    turned = turned.map(([r, c]) => [c, -r]);
    for (const shape of [turned, turned.map(([r, c]): Cell => [r, -c])]) {
      const top = Math.min(...shape.map(([r]) => r));
      const left = Math.min(...shape.map(([, c]) => c));
      keys.push(
        shape
          .map(([r, c]) => `${r - top},${c - left}`)
          .sort()
          .join(' '),
      );
    }
  }
  return keys.sort()[0];
}

// The squares of each numbered picture as they are drawn
function drawnNets(visual: Extract<ProblemVisual, { kind: 'cube-nets' }>): Cell[][] {
  const html = renderToStaticMarkup(createElement(CubeNetsDiagram, visual));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  const figures = html.split('<figure').slice(1);
  expect(tags(html, 'figcaption').map((t) => t.text)).toEqual([
    ...'①②③④'.slice(0, visual.nets.length),
  ]);
  return figures.map((figure) => {
    const cells = tags(figure, 'rect').map(({ attrs }): Cell => {
      const size = Number(attrs.width);
      return [Number(attrs.y) / size, Number(attrs.x) / size];
    });
    const [row, col] = cells[0];
    const moved = cells.map(([r, c]): Cell => [Math.round(r - row), Math.round(c - col)]);
    // Every pair of neighbors shares one dashed line, and the rest of the sides are solid
    const lines = tags(figure, 'line');
    const folds = lines.filter((l) => l.attrs['stroke-dasharray']).length;
    expect(folds * 2 + (lines.length - folds)).toBe(24);
    return moved;
  });
}

const COUNTS: Record<string, number> = { 면: 6, 모서리: 12, 꼭짓점: 8 };
const VISIBLE: Record<string, number> = { 면: 3, 모서리: 9, 꼭짓점: 7 };

function solveSketch({ subtopic, question }: Problem): number {
  const n = numbers(question);
  const part = question.match(/(면|모서리|꼭짓점)(은|는|의 수를)/)?.[1] ?? '';
  switch (subtopic) {
    case '면·모서리·꼭짓점의 수':
      return COUNTS[part];
    case '정육면체의 모서리 길이의 합':
      return n[0] * 12;
    case '직육면체의 모서리 길이의 합':
      return (n[0] + n[1] + n[2]) * 4;
    case '정육면체의 한 모서리 길이':
      return n[0] / 12;
    case '직육면체의 높이 구하기':
      return n[2] / 4 - n[0] - n[1];
    case '정육면체의 전개도':
      return 6;
    case '길이가 같은 모서리':
    case '수직인 면':
      return 4;
    case '평행한 면':
      return question.includes('몇 쌍') ? 3 : 1;
    case '직육면체의 겨냥도':
      return question.includes('보이지 않는') ? COUNTS[part] - VISIBLE[part] : VISIBLE[part];
    case '한 꼭짓점에서 만나는 모서리와 면':
      return 3;
    case '구성 요소의 수 계산':
      if (question.includes('많나요')) return 12 - 6;
      return question.includes('모두 더하면') ? 6 + 12 + 8 : 6 + 8;
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  const netQuestions = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateSolidsProblem(difficulty);
    const { visual } = p;
    const answer = p.correctAnswer as number;
    seen.add(p.subtopic);
    expect(p.topicId).toBe('solids');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(answer).toBeGreaterThan(0);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(200);
    // 부피 and 겉넓이 belong to grade 6
    expect(JSON.stringify(p)).not.toMatch(/부피|겉넓이/);

    const lines = p.question.split('\n');
    expect(lines.slice(1).map((l) => l[0])).toEqual(
      CHOICE_SUBTOPICS.includes(p.subtopic) ? ['①', '②', '③', '④'] : [],
    );
    expect(new Set(lines.slice(1).map((l) => l.slice(2))).size).toBe(lines.length - 1);

    // Every problem has a picture, and a length written on it is one from the question
    if (visual?.kind === 'cube-nets') {
      const nets = drawnNets(visual);
      expect(p.subtopic).toBe(FIND);
      expect(nets).toHaveLength(difficulty === 'hard' ? 4 : 3);
      // The choices are only in the picture, so the question says which numbers to pick from
      expect(p.question).toContain(`그림의 ①~${'①②③④'[nets.length - 1]} 중에서`);
      expect(new Set(nets.map(shapeKey)).size).toBe(nets.length);
      const wanted = !p.question.includes('아닌');
      const right = nets.flatMap((net, k) => (foldsToCube(net) === wanted ? [k + 1] : []));
      expect(right).toEqual([answer]);
      continue;
    }
    expect(['cuboid', 'cuboid-net']).toContain(visual?.kind ?? '');
    if (visual?.kind !== 'cuboid' && visual?.kind !== 'cuboid-net') continue;
    for (const label of Object.values(visual.labels ?? {})) {
      if (label.endsWith('cm')) expect(p.question).toContain(label);
      else expect(['?', '가로', '세로', '높이']).toContain(label);
    }
    if (visual.kind === 'cuboid') {
      expect(solveSketch(p)).toBe(answer);
      if (visual.highlight === 'top' || visual.highlight === 'bottom') {
        expect(p.question).toContain('색칠한 면');
      }
      continue;
    }

    netQuestions.add(p.question + JSON.stringify(visual));
    const net = readNet(visual);
    expect(solveNet(p, net)).toBeCloseTo(answer, 6);
    expect(p.question).toContain('전개도');
    expect(net.html).toContain(
      `aria-label="${p.question.includes('정육면체') ? '정육면체' : '직육면체'}의 전개도"`,
    );
    // Faces and sides are only talked about when they are marked on the picture
    expect(
      net.faces
        .map((f) => f.letter)
        .sort()
        .join(''),
    ).toBe(visual.letters ? '가나다라마바' : '');
    checkExplanations(p, net);
    const words = [p.question, p.hint, ...p.explanations.map((e) => e.content)];
    expect(/면 [가-바](?![가-힣])|면 [가-바][와의는를에]/.test(words.join('\n'))).toBe(
      visual.letters !== undefined,
    );
    // Letters are shuffled, so a hint that names one would point at a different face every time
    expect(p.hint).not.toMatch(/면 [가-바]/);
    expect(p.question.includes('색칠한 변')).toBe(net.marked.length > 0 && !visual.mark?.text);
    expect(p.question.includes('?로 표시한 변')).toBe(visual.mark?.text === '?');
    const given = p.question.match(/가로 (\d+)cm, 세로 (\d+)cm, 높이 (\d+)cm/);
    if (given) {
      expect(visual.size).toEqual(given.slice(1).map(Number) as NetVisual['size']);
      expect(new Set(visual.size).size).toBe(3);
    }
  }
  expect([...seen].sort()).toEqual(
    [...SKETCH_SUBTOPICS[difficulty], ...NET_SUBTOPICS[difficulty]].sort(),
  );
  expect(netQuestions.size).toBeGreaterThan(200);
});

test('explanations are numbered and end with the answer', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateSolidsProblem(difficulty);
      expect(p.explanations.map((e) => e.title.slice(0, 3))).toEqual(
        p.explanations.map((_, k) => `${k + 1}단계`),
      );
      const last = p.explanations.at(-1)?.content ?? '';
      expect(numbers(last)).toContain(p.correctAnswer as number);
    }
  }
});

test('questions about two faces and joined sides cover every case', () => {
  const answers = new Set<unknown>();
  const joins = new Set<string>();
  const sides = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const p = generateSolidsProblem(i % 2 ? 'hard' : 'medium');
    if (p.subtopic === '전개도에서 두 면에 모두 수직인 면') answers.add(p.correctAnswer);
    if (p.visual?.kind !== 'cuboid-net' || !p.visual.mark) continue;
    const { face, side } = p.visual.mark;
    (p.subtopic === JOIN ? joins : sides).add(`${face} ${side}`);
  }
  expect([...answers].sort()).toEqual([2, 4]);
  expect(joins.size).toBe(14);
  expect(sides.size).toBe(6);
});

test('letters are shuffled, so any two letters can be parallel faces', () => {
  const pairs = new Set<string>();
  const layouts = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const { visual } = generateSolidsProblem(DIFFICULTIES[i % 3]);
    if (visual?.kind !== 'cuboid-net' || !visual.letters) continue;
    layouts.add(visual.letters);
    const [top, left, front, right, back, bottom] = visual.letters;
    for (const pair of [
      [top, bottom],
      [left, right],
      [front, back],
    ]) {
      pairs.add(pair.sort().join(''));
    }
  }
  // Every pair out of six letters
  expect(pairs.size).toBe(15);
  expect(layouts.size).toBeGreaterThan(400);
});

test('cube net problems use all 11 nets and leave out the look-alikes that do not fold', () => {
  const nets = new Set<string>();
  const others = new Set<string>();
  for (let i = 0; i < 6000; i++) {
    const { visual } = generateSolidsProblem(i % 2 ? 'hard' : 'medium');
    if (visual?.kind !== 'cube-nets') continue;
    for (const net of visual.nets) (foldsToCube(net) ? nets : others).add(shapeKey(net));
  }
  expect(nets.size).toBe(11);
  expect(others.size).toBeGreaterThanOrEqual(8);
});

test('nets of any size stay inside the picture with the labels clear of each other', () => {
  const sizes: NetVisual['size'][] = [
    [1, 1, 1],
    [10, 10, 10],
    [10, 1, 1],
    [1, 10, 1],
    [1, 1, 10],
    [5, 3, 4],
    [2, 10, 10],
    [10, 2, 9],
  ];
  for (const size of sizes) {
    const [w, d, h] = size;
    const net = readNet({
      kind: 'cuboid-net',
      size,
      labels: { width: `${w}cm`, depth: `${d}cm`, height: `${h}cm` },
      letters: '가나다라마바',
      mark: { face: 'back', side: 'right', text: '?' },
    });
    expect(net.html).toContain('viewBox="0 0 280 200"');
    for (const { x, y, width, height } of net.faces) {
      expect(Math.min(x, y)).toBeGreaterThan(5);
      expect(x + width).toBeLessThan(275);
      expect(y + height).toBeLessThan(195);
      expect(Math.min(width, height)).toBeGreaterThan(20);
    }
    // About 9 units per character, written to the left, centered or to the right of its point
    const boxes = net.texts.map(({ text, x, y }) => {
      const wide = [...text].length * 9;
      const from = !text.endsWith('cm')
        ? x - wide / 2
        : text === `${w}cm` && near(x, net.faces[0].x + net.faces[0].width / 2)
          ? x - wide / 2
          : x - wide;
      return { text, left: from, right: from + wide, top: y - 8, bottom: y + 8 };
    });
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(280);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(200);
      for (const other of boxes) {
        if (other === box) continue;
        const apart =
          box.right <= other.left ||
          other.right <= box.left ||
          box.bottom <= other.top ||
          other.bottom <= box.top;
        expect(apart).toBe(true);
      }
    }
  }
});

test('the short edge note appears exactly when the lab cannot draw to scale', () => {
  for (let w = 1; w <= 10; w++) {
    for (let d = 1; d <= 10; d++) {
      for (let h = 1; h <= 10; h++) {
        const size: NetVisual['size'] = [w, d, h];
        const net = renderToStaticMarkup(
          createElement(CuboidNetDiagram, { kind: 'cuboid-net', size }),
        );
        // The first face is 가로 × 세로 and the second 세로 × 높이
        const [top, left] = tags(net, 'rect').map(({ attrs }) => attrs);
        const scales = [
          Number(top.width) / w,
          Number(top.height) / d,
          Number(left.width) / d,
          Number(left.height) / h,
        ];
        const toScale = Math.max(...scales) - Math.min(...scales) < 0.01;
        const note = renderToStaticMarkup(createElement(ShortEdgeNote, { size }));
        expect(note.includes('짧은 변')).toBe(!toScale);
      }
    }
  }
});

test('the lab shows a net that follows the sliders and leaves grade 6 content out', async () => {
  const { SolidsLab } = await importLabs(() => import('../../components/Lab/SolidsLab'));
  const lab = renderToStaticMarkup(createElement(SolidsLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity|부피|겉넓이|cm³|cm²/);
  expect(lab).toContain('aria-label="직육면체의 전개도"');
  expect(lab).toContain('(5 + 3 + 4) × 4 = 48cm');
  expect(lab).toContain('(5 + 3) × 2 = 16cm');
  // 1 × 1 × 10 makes the four faces in a row 4cm wide and 10cm high, so it is not always the longer side
  expect(lab).toContain('옆으로 이어진 네 면의 전체 가로 길이');
  expect(lab).not.toContain('긴 변');
  expect(lab).not.toContain('짧은 변');
  // 가 starts out chosen: one face in its color, one parallel, four perpendicular
  const net = lab.split('aria-label="직육면체의 전개도"')[1].split('</svg>')[0];
  const fills = tags(net, 'rect').map(({ attrs }) => attrs.fill);
  expect(fills).toEqual(['#c4b5fd', ...Array(4).fill('#a7f3d0'), '#fcd34d']);
  expect(lab).toContain('평행한 면 1개');
  expect(lab).toContain('수직인 면 4개');
  // The two example nets fold into a cube and are not the same net turned or flipped
  const examples = lab
    .split('<figure')
    .slice(1)
    .map((figure) =>
      tags(figure, 'rect').map(({ attrs }): Cell => {
        const size = Number(attrs.width);
        return [Math.floor(Number(attrs.y) / size), Math.floor(Number(attrs.x) / size)];
      }),
    );
  expect(examples.map(foldsToCube)).toEqual([true, true]);
  expect(new Set(examples.map(shapeKey)).size).toBe(2);
});
