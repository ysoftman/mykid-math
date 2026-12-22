import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AFTER, BEFORE, GridMoveDiagram } from '../../components/Quiz/GridMoveDiagram';
import type { Difficulty, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateMovesProblem, SMALL_FIGURES } from './moves';

type Point = [number, number];
type Visual = Extract<ProblemVisual, { kind: 'grid-move' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 700;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '점의 이동',
    '점의 위치 찾기',
    '평면도형 밀기',
    '평면도형 뒤집기',
    '평면도형 돌리기',
    '이동 방법 알아보기',
  ],
  medium: [
    '점의 이동',
    '점의 위치 찾기',
    '점이 이동한 거리',
    '평면도형 밀기',
    '평면도형 돌리기',
    '돌린 각도 알아보기',
    '이동 방법 알아보기',
    '이동한 도형의 특징',
    '무늬의 규칙 알아보기',
  ],
  hard: [
    '이동하기 전의 위치 찾기',
    '밀기 전과 후의 간격',
    '처음 도형 찾기',
    '돌리기의 방향과 각도',
    '이동한 도형의 특징',
    '무늬에서 모양 찾기',
  ],
};
// Problems without a picture
const TEXT_ONLY = ['밀기 전과 후의 간격', '이동한 도형의 특징'];

// A figure as a picture of quarter squares, so that moves are checked without any corner formula.
// "+" is a quarter square cut in half by a slanted side.
const FINE = 4;
type Picture = string[];
function paint(figure: Point[], n: number): Picture {
  const mark = (x: number, y: number) => {
    let inside = false;
    for (const [i, [x1, y1]] of figure.entries()) {
      const [x2, y2] = figure[(i + 1) % figure.length];
      if (y1 > y === y2 > y) continue;
      const side = x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
      if (Math.abs(x - side) < 1e-9) return '+';
      if (x < side) inside = !inside;
    }
    return inside ? '#' : '.';
  };
  return Array.from({ length: n * FINE }, (_, r) =>
    Array.from({ length: n * FINE }, (_, c) => mark((c + 0.5) / FINE, (r + 0.5) / FINE)).join(''),
  );
}
const mirror = (p: Picture): Picture => p.map((row) => [...row].reverse().join(''));
const upsideDown = (p: Picture): Picture => [...p].reverse();
const quarter = (p: Picture): Picture =>
  p.map((_, r) =>
    p
      .map((row) => row[r])
      .reverse()
      .join(''),
  );
// Without the empty rows and columns around it, so only the look of the figure counts
const look = (p: Picture): string => {
  const rows = p.filter((row) => /[#+]/.test(row));
  const from = Math.min(...rows.map((row) => row.search(/[#+]/)));
  const to = Math.max(...rows.map((row) => row.replace(/\.+$/, '').length));
  return rows.map((row) => row.slice(from, to)).join('/');
};

// "오른쪽으로 뒤집", "시계 반대 방향으로 90°만큼 돌"
function apply(how: string, p: Picture): Picture {
  const angle = how.match(/시계 (반대 )?방향으로 (\d+)°/);
  if (angle) {
    const quarters = Number(angle[2]) / 90;
    let turned = p;
    for (let i = 0; i < (angle[1] ? 4 - quarters : quarters); i++) turned = quarter(turned);
    return turned;
  }
  if (how.includes('뒤집')) return /오른쪽|왼쪽/.test(how) ? mirror(p) : upsideDown(p);
  if (/밀|처음 도형과 같은/.test(how)) return p;
  throw new Error(`unknown move: ${how}`);
}
const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const onlyMatch = (looks: string[], target: string) => {
  expect(new Set(looks).size).toBe(looks.length);
  expect(looks.filter((l) => l === target)).toHaveLength(1);
  return looks.indexOf(target) + 1;
};
const choicesOf = (question: string) =>
  question
    .split('\n')
    .slice(1)
    .map((line, i) => {
      expect(line.startsWith(`${'①②③'[i]} `)).toBe(true);
      return line.slice(2);
    });
const STEPS: Record<string, Point> = {
  오른쪽으로: [1, 0],
  왼쪽으로: [-1, 0],
  위로: [0, -1],
  아래로: [0, 1],
};
const walk = (text: string): Point => {
  let [x, y] = [0, 0];
  for (const [, to, n] of text.matchAll(/(오른쪽으로|왼쪽으로|위로|아래로) (\d+)칸/g)) {
    x += STEPS[to][0] * Number(n);
    y += STEPS[to][1] * Number(n);
  }
  return [x, y];
};
const L_SHAPE = paint(SMALL_FIGURES[0], 3);

// The answer worked out again from the question and the picture only
function solve(question: string, subtopic: string, visual?: Visual): number {
  const panels = visual?.panels ?? [];
  const n = numbers(question);
  const pictures = panels.map((p) => paint(p.figure ?? p.before ?? [], p.size[0]));
  const looks = pictures.map(look);
  const dots = Object.fromEntries((panels[0]?.dots ?? []).map((d) => [d.name, d.at]));
  const gap = () => [dots.ㄴ[0] - dots.ㄱ[0], dots.ㄴ[1] - dots.ㄱ[1]];

  switch (subtopic) {
    case '점의 이동': {
      const [dx, dy] = gap();
      const [, asked] =
        question.match(/(오른쪽으로|왼쪽으로|위로|아래로) (?:몇 (?:칸|cm)|□칸)/) ?? [];
      const answer = dx * STEPS[asked][0] + dy * STEPS[asked][1];
      // Walking the path in the question with the answer filled in ends at ㄴ
      const path = question.replace(/몇 (칸|cm)|□칸/, `${answer}칸`);
      expect(walk(path)).toEqual([dx, dy]);
      return answer;
    }
    case '점이 이동한 거리':
      return gap().reduce((sum, d) => sum + Math.abs(d), 0);
    case '점의 위치 찾기':
    case '이동하기 전의 위치 찾기': {
      const [dx, dy] = walk(question);
      const sign = subtopic === '점의 위치 찾기' ? 1 : -1;
      const target = `${[dots.ㄱ[0] + dx * sign, dots.ㄱ[1] + dy * sign]}`;
      expect(new Set(Object.values(dots).map(String)).size).toBe(4);
      return onlyMatch(
        ['①', '②', '③'].map((m) => `${dots[m]}`),
        target,
      );
    }
    case '평면도형 밀기': {
      const [{ before = [], figure = [], size }] = panels;
      const [, to] = question.match(/도형 가를 (\S+) 밀었더니/) ?? [];
      const moved = figure.map(([x, y], i): Point => [x - before[i][0], y - before[i][1]]);
      expect(new Set(moved.map(String)).size).toBe(1);
      const answer = Math.abs(moved[0][0] + moved[0][1]);
      expect(moved[0]).toEqual([STEPS[to][0] * answer + 0, STEPS[to][1] * answer + 0]);
      for (const [x, y] of [...before, ...figure]) {
        expect(x >= 0 && y >= 0 && x <= size[0] && y <= size[1]).toBe(true);
      }
      return answer;
    }
    case '밀기 전과 후의 간격': {
      const [w, h, given] = n;
      expect(w).not.toBe(h);
      const long = /오른쪽으로|왼쪽으로/.test(question) ? w : h;
      return question.endsWith('몇 칸 밀었나요?') ? given + long : given - long;
    }
    case '평면도형 뒤집기':
    case '평면도형 돌리기':
      return onlyMatch(looks.slice(1), look(apply(question, pictures[0])));
    case '처음 도형 찾기': {
      // Moving each choice must give the figure in the first grid
      const moved = pictures.slice(1).map((p) => look(apply(question, p)));
      return onlyMatch(moved, looks[0]);
    }
    case '이동 방법 알아보기':
    case '무늬의 규칙 알아보기': {
      const results = choicesOf(question).map((c) => look(apply(c, pictures[0])));
      const answer = onlyMatch(results, looks[1]);
      const rule = choicesOf(question)[answer - 1];
      pictures.forEach((p, i) => {
        if (i > 0) expect(look(apply(rule, pictures[i - 1]))).toBe(look(p));
      });
      return answer;
    }
    case '돌린 각도 알아보기': {
      const direction = question.includes('시계 반대') ? '시계 반대 방향으로' : '시계 방향으로';
      const angles = [90, 180, 270];
      const results = angles.map((a) => look(apply(`${direction} ${a}°만큼`, pictures[0])));
      return angles[onlyMatch(results, looks[1]) - 1];
    }
    case '돌리기의 방향과 각도': {
      const [first, second] = question.split('돌린 도형은');
      const target = look(apply(first, pictures[0]));
      const angles = [90, 180, 270];
      const results = angles.map((a) => look(apply(second.replace('몇 도', `${a}°`), pictures[0])));
      return angles[onlyMatch(results, target) - 1];
    }
    case '무늬에서 모양 찾기': {
      expect(new Set(looks).size).toBe(4);
      let stage = pictures[0];
      for (let i = 1; i < n[1]; i++) {
        stage = apply(question, stage);
        if (i < 4) expect(look(stage)).toBe(looks[i]);
      }
      expect(n[1]).toBeGreaterThan(4);
      return onlyMatch(looks, look(stage));
    }
    case '이동한 도형의 특징': {
      const choices = choicesOf(question);
      if (question.includes('밀었을 때')) return choices.indexOf('도형의 위치') + 1;
      if (question.includes('서로 바뀌는')) {
        const right = /오른쪽으로|왼쪽으로/.test(question.split('\n')[0]) ? '왼쪽과' : '위쪽과';
        return choices.findIndex((c) => c.startsWith(right)) + 1;
      }
      const target = look(apply(question.split('\n')[0].replace('360°', '0°'), L_SHAPE));
      return onlyMatch(
        choices.map((c) => look(apply(c, L_SHAPE))),
        target,
      );
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent check of the picture', (difficulty) => {
  const counts: Record<string, number> = {};
  const asked = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateMovesProblem(difficulty);
    const visual = p.visual as Visual | undefined;
    counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    asked.add(p.question + JSON.stringify(visual));
    expect(p.topicId).toBe('moves');
    expect(p.answerType).toBe('number');
    expect(visual === undefined).toBe(TEXT_ONLY.includes(p.subtopic));
    expect(solve(p.question, p.subtopic, visual)).toBe(p.correctAnswer as number);
    // The hint gives neither the number of a choice nor a count away
    expect(p.hint).not.toMatch(/답은|[①②③]|\d번이/);
    // Out of scope: moving corners, 5th grade symmetry, a flip and a turn in one question
    const text = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join(' ');
    expect(text.replaceAll('cm', '')).not.toMatch(/꼭짓점|대칭|대응|[A-Za-z]/);
    expect(p.question.split('\n')[0]).not.toMatch(/뒤집.*돌|돌.*뒤집/);
  }
  expect(Object.keys(counts).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  expect(Math.max(...Object.values(counts)) / RUNS).toBeLessThan(0.3);
  expect(asked.size).toBeGreaterThan(RUNS * 0.6);
});

test('every figure looks different after each flip and turn', () => {
  for (const figure of SMALL_FIGURES) {
    const p = paint(figure, 3);
    const turned = [p, quarter(p), quarter(quarter(p)), quarter(quarter(quarter(p)))];
    expect(new Set([...turned, ...turned.map(mirror)].map(look)).size).toBe(8);
  }
});

const draw = (visual: Visual) => renderToStaticMarkup(createElement(GridMoveDiagram, visual));

test('grids keep one scale and draw their lines over the figures', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const line = luminance('#475569');
  for (const fill of [BEFORE, AFTER, '#ffffff']) {
    expect((luminance(fill) + 0.05) / (line + 0.05)).toBeGreaterThanOrEqual(3);
  }
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < 100; i++) {
      const { visual } = generateMovesProblem(difficulty);
      if (visual?.kind !== 'grid-move') continue;
      const html = draw(visual);
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      const grids = html.split('<svg').slice(1);
      expect(grids).toHaveLength(visual.panels.length);
      // The width in CSS is the same share of the squares across for every grid
      const widths = [...html.matchAll(/width:calc\((min\(.+?\)) \* ([\d.]+)\)/g)];
      expect(widths).toHaveLength(grids.length);
      expect(new Set(widths.map((w) => w[1])).size).toBe(1);
      grids.forEach((g, k) => {
        const [across] = visual.panels[k].size;
        expect(Number(widths[k][2]) * 24).toBeCloseTo(across * 24 + 2, 6);
        expect(g).toContain('stroke="#475569"');
        // A fill never covers a line, and has no outline of its own
        expect(g.lastIndexOf('<polygon')).toBeLessThan(g.indexOf('<path'));
        expect(g).not.toMatch(/<polygon[^>]*stroke/);
      });
    }
  }
});

test('names stay clear of the lines, the points and each other', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < 300; i++) {
      const { visual } = generateMovesProblem(difficulty);
      if (visual?.kind !== 'grid-move') continue;
      for (const panel of visual.panels) {
        if (!panel.dots && !(panel.before && panel.figure)) continue;
        const html = draw({ kind: 'grid-move', panels: [panel] });
        const places = panel.dots
          ? [
              ...html.matchAll(
                /translate\((\d+)px, (\d+)px\)"[^>]*><circle[^>]*><\/circle><text x="(-?\d+)" y="(-?\d+)"/g,
              ),
            ].map((m) => [Number(m[1]) + Number(m[3]), Number(m[2]) + Number(m[4])])
          : [...html.matchAll(/<text x="(\d+)" y="(\d+)"/g)].map((m) => [+m[1], +m[2]]);
        expect(places).toHaveLength(panel.dots?.length ?? 2);
        // Each in the middle of a square of its own
        for (const [x, y] of places) expect([x % 24, y % 24]).toEqual([12, 12]);
        expect(new Set(places.map(String)).size).toBe(places.length);
        if (panel.dots) continue;
        expect(html).toContain('처음 도형 가와 민 도형 나');
        [panel.before, panel.figure].forEach((f, k) => {
          const picture = paint(f as Point[], 10);
          const [c, r] = places[k].map((v) => Math.floor(v / 24) * FINE);
          for (let a = 0; a < FINE; a++) {
            expect(picture[r + a].slice(c, c + FINE)).toBe('#'.repeat(FINE));
          }
        });
      }
    }
  }
});

test('the lab starts with a slide and the point in its first place', async () => {
  const { MovesLab } = await importLabs(() => import('../../components/Lab/MovesLab'));
  const html = renderToStaticMarkup(createElement(MovesLab)).replaceAll('<!-- -->', '');
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  expect(html).toContain('오른쪽으로 4칸 밀기');
  // The first figure is 2 squares wide
  expect(html).toContain('사이의 빈칸은 2칸이지만, 같은 변끼리 비교하면 4칸');
  expect(html).toContain('translate(96px, 0px)');
  expect(html).toContain('오른쪽으로 4칸, 위로 2칸 이동한 곳');
  for (const svg of html.match(/<svg[^>]*>/g) ?? []) {
    expect(svg).toMatch(/role="img" aria-label="[^"]+"|aria-hidden="true"/);
  }
});
