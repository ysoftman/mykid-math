import { expect, test } from 'bun:test';
import type { Difficulty, Problem } from '../../types/math';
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
  '위, 앞, 옆에서 본 모양': /위, 앞, 옆에서 본 모양입니다/,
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
    '위, 앞, 옆에서 본 모양',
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
    } else if (q.includes('위, 앞, 옆에서 본 모양')) {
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
