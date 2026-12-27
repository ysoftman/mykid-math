import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BlockDiagram } from '../../components/Quiz/BlockDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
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

test('a sketch shows the top of every stack', () => {
  let sketches = 0;
  each((p, h) => {
    if (!views(p).includes('iso')) return;
    sketches++;
    // Seen from the front right, the top of a stack shows when nothing nearer is taller.
    // A cube below it may be covered on every side, which the next test allows for.
    h.forEach((row, r) => {
      row.forEach((v, c) => {
        if (r > 0) expect(v).toBeLessThanOrEqual(h[r - 1][c]);
        if (c > 0) expect(v).toBeLessThanOrEqual(row[c - 1]);
      });
    });
  });
  expect(sketches).toBeGreaterThan(0);
});

// The faces of one cube as the sketch draws them, in cube edges from the front left of the floor
const FACES = [
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  [
    [0, 1],
    [1, 1],
    [1.5, 1.5],
    [0.5, 1.5],
  ],
  [
    [1, 0],
    [1.5, 0.5],
    [1.5, 1.5],
    [1, 1],
  ],
];
// Four samples per cube edge, set off every line a face can have
const RES = 4;
const COVERED = FACES.map((outline) => {
  const samples: number[][] = [];
  for (let i = 0; i < 1.5 * RES; i++) {
    for (let j = 0; j < 1.5 * RES; j++) {
      const [x, y] = [i / RES + 1 / 8, j / RES + 1 / 16];
      const inside = outline.every(([x1, y1], k) => {
        const [x2, y2] = outline[(k + 1) % outline.length];
        return (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1) > 0;
      });
      if (inside) samples.push([i, j]);
    }
  }
  return samples;
});
// A sketch of up to 3 × 3 stacks, one floor taller than the app ever builds
const FLOORS = 4;
const WIDE = (3 + 3 / 2) * RES;
const picture = new Int32Array(WIDE * (FLOORS + 3 / 2) * RES);

// Paints the cubes in the order of the sketch and tells which face ends up on every sample
function paint(h: number[][]) {
  picture.fill(0);
  let hash = 0;
  for (let r = 0; r < h.length; r++) {
    for (let c = 0; c < h[r].length; c++) {
      for (let z = 0; z < h[r][c]; z++) {
        const depth = (h.length - 1 - r) / 2;
        const [i0, j0] = [(c + depth) * RES, (z + depth) * RES];
        for (let face = 0; face < COVERED.length; face++) {
          for (const [i, j] of COVERED[face])
            picture[(j0 + j) * WIDE + i0 + i] = 1 + face + 3 * (i0 + 100 * j0);
        }
      }
    }
  }
  for (let k = 0; k < picture.length; k++) hash = (Math.imul(hash, 31) + picture[k]) | 0;
  return hash;
}

// The faces of the drawing itself, back in cube edges
function drawnFaces(heights: number[][]) {
  const html = renderToStaticMarkup(
    createElement(BlockDiagram, { kind: 'block-stack', heights, views: ['iso'] }),
  );
  const [width, height] = (html.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [])
    .slice(1)
    .map(Number);
  const polygons = [...html.matchAll(/<polygon [^>]*points="([^"]*)"/g)].map(([, points]) =>
    points.split(' ').map((point) => point.split(',').map(Number)),
  );
  const unit = polygons[0][1][0] - polygons[0][0][0];
  const pad = (width - (heights[0].length + heights.length / 2) * unit) / 2;
  return polygons.map((points) =>
    points.map(([x, y]) => [(x - pad) / unit, (height - pad - y) / unit].map((v) => v.toFixed(3))),
  );
}

test('a sketch and its top view fit exactly one stack', () => {
  const sketches = new Map<string, number[][]>();
  each((p, h) => {
    if (views(p).includes('iso')) sketches.set(JSON.stringify(h), h);
  });
  expect(sketches.size).toBeGreaterThan(20);

  const byFootprint = new Map<string, number[][][]>();
  for (const h of sketches.values()) {
    // The drawing has the faces this test paints, in the same order
    const model = h.flatMap((row, r) =>
      row.flatMap((v, c) =>
        Array.from({ length: v }, (_, z) =>
          FACES.map((outline) =>
            outline.map(([x, y]) =>
              [c + (h.length - 1 - r) / 2 + x, z + (h.length - 1 - r) / 2 + y].map((n) =>
                n.toFixed(3),
              ),
            ),
          ),
        ).flat(),
      ),
    );
    expect(drawnFaces(h)).toEqual(model);
    const footprint = JSON.stringify(h.map((row) => row.map((v) => v > 0)));
    byFootprint.set(footprint, [...(byFootprint.get(footprint) ?? []), h]);
  }

  for (const stacks of byFootprint.values()) {
    const shown = new Map<number, { stack: string; faces: Int32Array }[]>();
    for (const h of stacks) {
      const hash = paint(h);
      shown.set(hash, [...(shown.get(hash) ?? []), { stack: String(h), faces: picture.slice() }]);
    }
    // Every other way to put 1 to FLOORS cubes on the cells of the top view paints another picture
    const cells = stacks[0].flatMap((row, r) => row.flatMap((v, c) => (v > 0 ? [[r, c]] : [])));
    const trial = stacks[0].map((row) => row.map(() => 0));
    for (let code = 0; code < FLOORS ** cells.length; code++) {
      let rest = code;
      for (const [r, c] of cells) {
        trial[r][c] = 1 + (rest % FLOORS);
        rest = Math.floor(rest / FLOORS);
      }
      for (const twin of shown.get(paint(trial)) ?? []) {
        if (twin.faces.every((face, k) => face === picture[k]))
          expect(String(trial)).toBe(twin.stack);
      }
    }
  }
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

const ROWS = ['뒤쪽 줄', '가운데 줄', '앞쪽 줄'];
const rowNames = (h: number[][]) => (h.length === 2 ? [ROWS[0], ROWS[2]] : ROWS);
const said = (p: Problem) => p.explanations.map((e) => e.content).join('\n');
const filled = (values: number[]) => values.filter((v) => v > 0);

test('the three-view explanation writes the numbers of the stack cell by cell', () => {
  let checked = 0;
  each((p, h) => {
    if (p.subtopic !== '위, 앞, 옆에서 본 모양') return;
    checked++;
    const [front, side] = [columnMaxes(h), rowMaxes(h)];
    const text = said(p);
    expect(text).toContain(`놓인 자리예요. 모두 ${filled(h.flat()).length}곳이에요.`);
    expect(text).toContain(`왼쪽 줄부터 ${front.map((v) => `${v}층`).join(', ')}이에요.`);
    expect(text).toContain(
      `앞쪽 줄 ${side[2]}층, 가운데 줄 ${side[1]}층, 뒤쪽 줄 ${side[0]}층이에요.`,
    );
    h.forEach((row, r) => {
      expect(text).toContain(`${ROWS[r]}(${side[r]}층): ${row.join(', ')}`);
      // The rule the explanation gives: the lower of what the column and the row allow
      row.forEach((v, c) => {
        if (v > 0) expect(v).toBe(Math.min(front[c], side[r]));
      });
    });
  });
  expect(checked).toBeGreaterThan(0);
});

test('every calculation in an explanation is right and starts from the stack', () => {
  const lines = { sketch: 0, rows: 0, sums: 0 };
  each((p, h) => {
    const text = said(p);
    for (const [, left, right] of text.matchAll(/^(?:.*: )?(\d+(?: [+×-] \d+)+) = (\d+)$/gm)) {
      const n = left.split(/ [+×-] /).map(Number);
      const value = left.includes('×')
        ? n.reduce((a, b) => a * b)
        : left.includes('-')
          ? n[0] - n[1]
          : sum(n);
      expect(`${left} = ${value}`).toBe(`${left} = ${right}`);
      lines.sums++;
    }
    const names = rowNames(h);
    if (p.subtopic === '쌓기나무의 개수') {
      // Read off the sketch: the stacks of each row from the left
      h.forEach((row, r) => {
        expect(text).toContain(`${names[r]}: ${filled(row).join(', ')}\n`);
      });
      lines.sketch++;
    }
    if (text.includes('줄마다 먼저 더해요')) {
      h.forEach((row, r) => {
        const stacks = filled(row);
        const total = stacks.length > 1 ? ` = ${sum(row)}` : '';
        expect(text).toContain(`${names[r]}: ${stacks.join(' + ')}${total}\n`);
      });
      expect(text).toContain(`${h.map((row) => sum(row)).join(' + ')} = ${sum(h.flat())}`);
      lines.rows++;
    } else if (text.includes('자리마다 쌓인 수를 모두 더해요')) {
      expect(filled(h.flat()).length).toBeLessThanOrEqual(5);
      expect(text).toContain(`${filled(h.flat()).join(' + ')} = ${sum(h.flat())}`);
    }
    if (p.question.includes('체 모양을 만들려면')) {
      const tall = Math.max(...h.flat());
      const edge = Math.max(h.length, h[0].length, tall);
      const size = p.question.includes('정육면체')
        ? [edge, edge, edge]
        : [h[0].length, h.length, tall];
      expect(text).toContain(`가로 ${h[0].length}칸, 세로 ${h.length}칸, 높이 ${tall}층이에요.`);
      expect(text).toContain(`${size.join(' × ')} = ${size[0] * size[1] * size[2]}\n`);
      expect(text).toContain(
        `${size[0] * size[1] * size[2]} - ${sum(h.flat())} = ${p.correctAnswer}`,
      );
    }
  });
  expect(Math.min(...Object.values(lines))).toBeGreaterThan(0);
});

test('a view explanation reads every line of the top view', () => {
  const ORDER = ['첫째', '둘째', '셋째'];
  const seen = new Set<string>();
  // "2, 1, 3 중 가장 큰 수는 3", or the one number of a line with a single stack
  const listed = (line?: string) => (line?.match(/\d+/g) ?? []).map(Number);
  const reading = (stacks: number[]) =>
    stacks.length > 1 ? [...stacks, Math.max(...stacks)] : stacks;
  each((p, h) => {
    if (p.subtopic !== '앞과 옆에서 본 모양') return;
    const text = said(p);
    const q = p.question;
    const fromRight = q.includes('오른쪽 옆에서 본');
    expect(p.hint).toContain(
      fromRight ? '가로줄(왼쪽에서 오른쪽으로 이어진 줄)' : '세로줄(뒤에서 앞으로 이어진 줄)',
    );
    expect(text).toContain(p.hint);
    const one = q.match(/왼쪽에서 (첫째|둘째|셋째) 줄은/);
    if (one) {
      seen.add('column');
      const stacks = filled(h.map((row) => row[ORDER.indexOf(one[1])]));
      const [line] = text.match(new RegExp(`왼쪽에서 ${one[1]} 줄에 쓰인 수는 .*`)) ?? [];
      expect(listed(line)).toEqual(stacks);
    } else if (fromRight) {
      seen.add('right');
      const names = rowNames(h);
      // The front row comes first, as it is on the left of this view
      expect(names.map((name) => text.indexOf(`\n${name}: `) < 0)).toEqual(names.map(() => false));
      expect(text.indexOf(`${names.at(-1)}: `)).toBeLessThan(text.indexOf(`${names[0]}: `));
      h.forEach((row, r) => {
        const [, line] = text.match(new RegExp(`${names[r]}: (.*)`)) ?? [];
        expect(listed(line)).toEqual(reading(filled(row)));
      });
      const view = [...rowMaxes(h)].reverse();
      expect(text).toContain(`왼쪽부터 ${view.map((v) => `${v}칸`).join(', ')}이에요.`);
    } else {
      seen.add(q.includes('가장 높은 줄') ? 'tallest' : 'front');
      h[0].forEach((_, c) => {
        const [, line] = text.match(new RegExp(`${ORDER[c]} 줄: (.*)`)) ?? [];
        expect(listed(line)).toEqual(reading(filled(h.map((row) => row[c]))));
      });
      const view = columnMaxes(h);
      if (q.includes('가장 높은 줄'))
        expect(text).toContain(`세로줄마다 찾은 ${view.join(', ')} 중에서`);
      else expect(text).toContain(`왼쪽부터 ${view.map((v) => `${v}칸`).join(', ')}이에요.`);
    }
  });
  expect([...seen].sort()).toEqual(['column', 'front', 'right', 'tallest']);
});

test('a floor question counts the stacks that reach the floor', () => {
  const floors = new Set<number>();
  each((p, h) => {
    const floor = Number(p.question.match(/(\d)층에 쌓인/)?.[1]);
    if (!floor) return;
    floors.add(floor);
    const text = `${p.hint}\n${said(p)}`;
    expect(text).toContain(`자리는 ${h.flat().filter((v) => v >= floor).length}곳이에요.`);
    // Every written number reaches the first floor, so "1 이상인 수" would only puzzle
    if (floor === 1) expect(text).not.toMatch(/1 이상|1보다 작/);
    else expect(text).toContain(`${floor}보다 작으면 그 자리는 ${floor}층까지 닿지 않아요.`);
  });
  expect(floors.size).toBeGreaterThan(1);
});

test('a hint points at the first step and leaves the calculation to the child', () => {
  each((p) => {
    expect(p.hint).not.toMatch(/=|×|모두 더해 보세요|이상인 수/);
    // "1개씩" tells what a written number means, not how many there are
    expect(p.hint.replaceAll('1개씩', '')).not.toContain(p.explanations.at(-1)?.content ?? '');
  });
});

test('the lab opens with its key ideas', async () => {
  const { BlocksLab } = await importLabs(() => import('../../components/Lab/BlocksLab'));
  const lab = renderToStaticMarkup(createElement(BlocksLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  expect(lab).toContain('핵심 개념');
  expect(lab.replaceAll('오른쪽 옆', '')).not.toContain('옆');
});
