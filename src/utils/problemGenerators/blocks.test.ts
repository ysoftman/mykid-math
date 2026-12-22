import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BlockDiagram } from '../../components/Quiz/BlockDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { generateBlocksProblem } from './blocks';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 400;

// What each subtopic asks, by difficulty
const WORDING: Record<string, RegExp> = {
  '쌓기나무의 개수':
    /^쌓기나무로 쌓은 모양과 위에서 본 모양입니다\. 쌓기나무는 모두 몇 개인가요\?$/,
  '위에서 본 모양에 수 쓰기': /썼습니다\. 쌓기나무는 모두 몇 개인가요\?$/,
  '앞과 옆에서 본 모양': /몇 층으로 보이나요\?$|정사각형은 모두 몇 칸인가요\?$/,
  '층별로 나타낸 모양': /층별로 나타낸 것입니다|\d층에 쌓인|2층 이상에 쌓인/,
  '위, 앞, 옆에서 본 모양': /위, 앞, 오른쪽 옆에서 본 모양입니다/,
  '쌓기나무 더 쌓기': /가장 작은 (정육면체|직육면체) 모양을 만들려면/,
};
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '쌓기나무의 개수',
    '위에서 본 모양에 수 쓰기',
    '앞과 옆에서 본 모양',
    '층별로 나타낸 모양',
  ],
  medium: [
    '쌓기나무의 개수',
    '위에서 본 모양에 수 쓰기',
    '앞과 옆에서 본 모양',
    '층별로 나타낸 모양',
    '쌓기나무 더 쌓기',
  ],
  hard: ['위, 앞, 옆에서 본 모양', '앞과 옆에서 본 모양', '층별로 나타낸 모양', '쌓기나무 더 쌓기'],
};

function each(check: (p: Problem, heights: number[][], difficulty: Difficulty) => void) {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateBlocksProblem(difficulty);
      expect(p.visual?.kind).toBe('block-stack');
      if (p.visual?.kind === 'block-stack') check(p, p.visual.heights, difficulty);
    }
  }
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const columnMaxes = (h: number[][]) => h[0].map((_, c) => Math.max(...h.map((row) => row[c])));
const rowMaxes = (h: number[][]) => h.map((row) => Math.max(...row));
const views = (p: Problem) => (p.visual?.kind === 'block-stack' ? p.visual.views : []);
const numbers = (p: Problem) => p.visual?.kind === 'block-stack' && p.visual.numbers === true;

// The answer worked out again from the picture data and the wording of the question
function expected(p: Problem, h: number[][]): number {
  const q = p.question;
  const total = sum(h.flat());
  const tall = Math.max(...h.flat());
  if (q.includes('정육면체')) return Math.max(h.length, h[0].length, tall) ** 3 - total;
  if (q.includes('직육면체')) return h.length * h[0].length * tall - total;
  if (q.includes('2층 이상')) return sum(h.flat().map((v) => Math.max(v - 1, 0)));
  const floor = q.match(/(\d)층에 쌓인/);
  if (floor) return h.flat().filter((v) => v >= Number(floor[1])).length;
  if (q.includes('가장 높은 줄')) return tall;
  const column = q.match(/왼쪽에서 (첫째|둘째|셋째) 줄/);
  if (column) return columnMaxes(h)[['첫째', '둘째', '셋째'].indexOf(column[1])];
  if (q.includes('오른쪽 옆에서 본 모양을 그리면')) return sum(rowMaxes(h));
  if (q.includes('앞에서 본 모양을 그리면')) return sum(columnMaxes(h));
  expect(q).toContain('몇 개인가요?');
  return total;
}

test('every difficulty produces all of its subtopics and nothing else', () => {
  for (const difficulty of DIFFICULTIES) {
    const seen = new Set<string>();
    for (let i = 0; i < RUNS; i++) seen.add(generateBlocksProblem(difficulty).subtopic);
    expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  }
});

test('every kind of question appears', () => {
  const kinds = [
    '쌓은 모양과 위에서 본 모양입니다. 쌓기나무는 모두',
    '썼습니다. 쌓기나무는 모두',
    '가장 높은 줄은',
    '왼쪽에서 둘째 줄은',
    '앞에서 본 모양을 그리면',
    '오른쪽 옆에서 본 모양을 그리면',
    '층별로 나타낸 것',
    '2층에 쌓인',
    '2층 이상에 쌓인',
    '위, 앞, 오른쪽 옆에서 본 모양',
    '직육면체',
    '정육면체',
  ];
  const questions: string[] = [];
  each((p) => questions.push(p.question));
  for (const kind of kinds) expect(questions.some((q) => q.includes(kind))).toBe(true);
});

test('stacks fit the size of their difficulty', () => {
  each((p, h, difficulty) => {
    const [rows, cols] = [h.length, h[0].length];
    for (const row of h) expect(row).toHaveLength(cols);
    for (const v of h.flat()) expect(Number.isInteger(v) && v >= 0).toBe(true);
    // No empty row or column, so the drawn footprint is as wide and deep as the grid
    expect(Math.min(...rowMaxes(h), ...columnMaxes(h))).toBeGreaterThan(0);
    expect(Math.max(...h.flat())).toBeLessThanOrEqual(difficulty === 'easy' ? 2 : 3);
    expect(rows * cols).toBeLessThanOrEqual(difficulty === 'easy' ? 6 : 9);
    expect(Math.min(rows, cols)).toBeGreaterThanOrEqual(2);
    if (difficulty === 'hard') expect([rows, cols]).toEqual([3, 3]);
    expect(p.question).not.toContain('\n');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
  });
});

test('the answer follows from the picture and the question', () => {
  each((p, h) => {
    const answer = p.correctAnswer as number;
    expect(p.answerType).toBe('number');
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(answer).toBe(expected(p, h));
    expect(p.question).toMatch(WORDING[p.subtopic]);
    expect(p.explanations.at(-1)?.title).toBe('답');
    expect(p.explanations.at(-1)?.content).toMatch(new RegExp(`^${answer}(개|칸|층)$`));
  });
});

test('each question shows the views it talks about', () => {
  each((p) => {
    const q = p.question;
    if (q.includes('쌓은 모양과 위에서 본 모양')) {
      expect(views(p)).toEqual(['iso', 'top']);
    } else if (q.includes('층별로 나타낸 것')) {
      expect(views(p)).toEqual(['layers']);
    } else if (q.includes('위, 앞, 오른쪽 옆에서 본 모양')) {
      expect(views(p)).toEqual(['top', 'front', 'side']);
      // Numbers on the top view would give the answer away
      expect(numbers(p)).toBe(false);
    } else {
      expect(q).toContain('쌓기나무의 수를 썼습니다');
      expect(views(p)).toEqual(['top']);
      expect(numbers(p)).toBe(true);
    }
  });
});

test('a sketch hides no cube', () => {
  let sketches = 0;
  each((p, h) => {
    if (!views(p).includes('iso')) return;
    sketches++;
    // Seen from the front right, a stack is fully visible when nothing nearer is taller
    h.forEach((row, r) => {
      row.forEach((v, c) => {
        if (r > 0) expect(v).toBeLessThanOrEqual(h[r - 1][c]);
        if (c > 0) expect(v).toBeLessThanOrEqual(row[c - 1]);
      });
    });
  });
  expect(sketches).toBeGreaterThan(0);
});

test('top, front and side views fit exactly one stack', () => {
  let checked = 0;
  each((p, h) => {
    if (p.subtopic !== '위, 앞, 옆에서 본 모양') return;
    checked++;
    const cells = h.flatMap((row, r) => row.flatMap((v, c) => (v > 0 ? [[r, c]] : [])));
    const tall = Math.max(...h.flat());
    const front = String(columnMaxes(h));
    const side = String(rowMaxes(h));
    let matches = 0;
    // Every way to put 1 to tall cubes on each cell of the top view
    for (let code = 0; code < tall ** cells.length; code++) {
      const trial = h.map((row) => row.map(() => 0));
      let rest = code;
      for (const [r, c] of cells) {
        trial[r][c] = 1 + (rest % tall);
        rest = Math.floor(rest / tall);
      }
      if (String(columnMaxes(trial)) === front && String(rowMaxes(trial)) === side) matches++;
    }
    expect(matches).toBe(1);
  });
  expect(checked).toBeGreaterThan(0);
});

type BlockVisual = Extract<ProblemVisual, { kind: 'block-stack' }>;

// Every figure of the drawing by its caption, with the attributes of its squares in drawing order
function figures(visual: BlockVisual) {
  const html = renderToStaticMarkup(createElement(BlockDiagram, visual));
  return new Map(
    [...html.matchAll(/<figure.*?<\/figure>/g)].map(([figure]) => [
      figure.match(/<figcaption[^>]*>(.*?)<\/figcaption>/)?.[1] ?? '',
      {
        figure,
        squares: [...figure.matchAll(/<rect ([^>]*)>/g)].map(([, attributes]) =>
          Object.fromEntries(
            [...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]),
          ),
        ),
      },
    ]),
  );
}

// Filled squares of a figure, as squares per column from left to right
function columns(squares: Record<string, string>[]) {
  const filled = squares.filter((s) => s.fill !== 'none');
  const xs = [...new Set(filled.map((s) => Number(s.x)))].sort((a, b) => a - b);
  return xs.map((x) => filled.filter((s) => Number(s.x) === x).length);
}

test('the side is always named as the right side', () => {
  each((p) => {
    const text = [p.question, p.hint, ...p.explanations.map((e) => e.content)].join(' ');
    expect(text.replaceAll('오른쪽 옆', '')).not.toContain('옆');
  });
});

test('the drawn views are what is seen from the front and from the right', () => {
  let checked = 0;
  each((p, h) => {
    if (p.visual?.kind !== 'block-stack' || !p.visual.views.includes('side')) return;
    checked++;
    const drawn = figures(p.visual);
    // Facing left from the right side, the front row is on the left hand
    const fromRight = [];
    for (let r = h.length - 1; r >= 0; r--) {
      fromRight.push([1, 2, 3].filter((floor) => h[r].some((v) => v >= floor)).length);
    }
    expect(columns(drawn.get('오른쪽 옆에서 본 모양')?.squares ?? [])).toEqual(fromRight);
    expect(columns(drawn.get('앞에서 본 모양')?.squares ?? [])).toEqual(columnMaxes(h));
  });
  expect(checked).toBeGreaterThan(0);
});

test('the top view marks the front below its front row', () => {
  each((p) => {
    if (p.visual?.kind !== 'block-stack' || !p.visual.views.includes('top')) return;
    const top = figures(p.visual).get('위에서 본 모양');
    const mark = top?.figure.match(/<text[^>]* y="([\d.]+)"[^>]*>[^<]*앞<\/text>/);
    const bottom = Math.max(...(top?.squares ?? []).map((s) => Number(s.y) + Number(s.height)));
    expect(Number(mark?.[1])).toBeGreaterThan(bottom);
  });
});

test('empty squares never cover the solid border of a filled one', () => {
  const heights = [
    [3, 1, 2],
    [1, 3, 0],
  ];
  const drawn = figures({ kind: 'block-stack', heights, views: ['layers'] });
  for (const [floor, count] of [5, 3, 2].entries()) {
    const squares = drawn.get(`${floor + 1}층`)?.squares ?? [];
    expect(squares).toHaveLength(5);
    const dashed = squares.map((s) => 'stroke-dasharray' in s);
    expect(dashed).toEqual([...Array(5 - count).fill(true), ...Array(count).fill(false)]);
    const borders = squares.slice(5 - count).map((s) => `${s.stroke} ${s['stroke-width']}`);
    expect(new Set(borders).size).toBe(1);
  }
});

test('every line stands out from the faces next to it', () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const html = renderToStaticMarkup(
    createElement(BlockDiagram, {
      kind: 'block-stack',
      heights: [
        [3, 1],
        [2, 0],
      ],
      views: ['iso', 'top', 'front', 'side', 'layers'],
    }),
  );
  const colors = (name: string) =>
    new Set([...html.matchAll(new RegExp(`${name}="(#\\w{6})"`, 'g'))].map((m) => m[1]));
  const faces = [...colors('fill')].filter((c) => light(c) > 0.3);
  expect(faces.length).toBeGreaterThanOrEqual(3);
  // The card is the warm white of the theme
  for (const line of colors('stroke')) {
    for (const face of line === '#64748b' ? ['#fffcf4'] : [...faces, '#fffcf4']) {
      const [low, high] = [light(line), light(face)].sort((a, b) => a - b);
      expect(high / low).toBeGreaterThanOrEqual(3);
    }
  }
});

test('an empty board still shows its floor', () => {
  const heights = [0, 1, 2].map(() => [0, 0, 0]);
  const drawn = figures({
    kind: 'block-stack',
    heights,
    views: ['iso', 'top', 'front', 'side', 'layers'],
  });
  for (const { figure } of drawn.values()) expect(figure).toContain('stroke-dasharray');
  expect(drawn.get('위에서 본 모양')?.squares).toHaveLength(9);
  expect(drawn.get('1층')?.squares).toHaveLength(9);
});
