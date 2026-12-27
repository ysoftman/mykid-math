import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProblemDiagram } from '../../components/Quiz/ProblemDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateSymmetryProblem } from './symmetry';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1000;

const problems = DIFFICULTIES.flatMap((difficulty) =>
  Array.from({ length: RUNS }, () => generateSymmetryProblem(difficulty)),
);
const texts = (p: Pick<Problem, 'question' | 'hint' | 'explanations'>) => [
  p.question,
  p.hint,
  ...p.explanations.flatMap((e) => [e.title, e.content]),
];
const render = (visual: ProblemVisual) =>
  renderToStaticMarkup(createElement(ProblemDiagram, { visual })).replaceAll('<!-- -->', '');

type Point = { x: number; y: number };
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const sorted = (name: string) => [...name].sort().join('');

// What each layout of the two triangles shows: the letters in drawing order, and every length or angle
// next to the side ("ㄱㄴ") or the corner ("ㄱ") it is written at
function drawn(visual: Extract<ProblemVisual, { kind: 'congruent-triangles' }>) {
  return [...render(visual).matchAll(/<svg.*?<\/svg>/g)].map(([svg]) => {
    const labels = [...svg.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>([^<]+)<\/text>/g)].map(
      ([, x, y, text]) => ({ x: Number(x), y: Number(y), text }),
    );
    const corners = labels.filter((l) => /^[A-Zㄱ-ㅎ]$/.test(l.text));
    expect(corners).toHaveLength(6);
    const places = [0, 3].flatMap((start) => {
      const [a, b, c] = corners.slice(start, start + 3);
      // A narrow angle is written far inside its corner, so it is only compared with other corners
      if (visual.firstAngles) return [a, b, c].map((p) => ({ ...p, name: p.text }));
      return [
        [a, b],
        [b, c],
        [c, a],
      ].map(([p, q]) => ({ ...middle(p, q), name: sorted(p.text + q.text) }));
    });
    const values = labels
      .filter((l) => /^(\d+(cm|°)|\?)$/.test(l.text))
      .map((l) => {
        const distance = (p: Point) => Math.hypot(p.x - l.x, p.y - l.y);
        const nearest = places.reduce((a, b) => (distance(b) < distance(a) ? b : a));
        return `${nearest.name} ${l.text}`;
      });
    return { letters: corners.map((l) => l.text).join(''), values: values.sort(), svg };
  });
}

// The same list read from the question
function said(question: string) {
  // The corner of 각 ㄱㄴㄷ is the middle letter; old notes say 각 B
  const corner = (name: string) => (name.length === 3 ? name[1] : name);
  return [
    ...[...question.matchAll(/변 (\S\S)(?:가|이|의 길이가) (\d+cm)/g)].map(
      ([, side, length]) => `${sorted(side)} ${length}`,
    ),
    ...[...question.matchAll(/변 (\S\S)의 길이는/g)].map(([, side]) => `${sorted(side)} ?`),
    ...[...question.matchAll(/각 ([A-Zㄱ-ㅎ]+)[가이] (\d+°)/g)].map(
      ([, angle, size]) => `${corner(angle)} ${size}`,
    ),
    ...[...question.matchAll(/각 ([A-Zㄱ-ㅎ]+)의 크기는/g)].map(
      ([, angle]) => `${corner(angle)} ?`,
    ),
  ].sort();
}

function expectPictureToMatch(question: string, visual?: ProblemVisual) {
  if (visual?.kind !== 'congruent-triangles') throw new Error(`no triangles: ${question}`);
  const [first, second] = [...question.matchAll(/삼각형 ([A-Zㄱ-ㅎ]{3})/g)].map((m) => m[1]);
  const layouts = drawn(visual);
  expect(layouts).toHaveLength(2);
  for (const { letters, values, svg } of layouts) {
    expect(letters).toBe(first + second);
    expect(svg).toContain(`>삼각형 ${first}</text>`);
    expect(svg).toContain(`>삼각형 ${second}</text>`);
    const label = svg.match(/aria-label="([^"]+)"/)?.[1] ?? '';
    expect(label).toContain(first);
    expect(label).toContain(second);
    if (question.includes('세 변의 길이가 각각')) {
      const lengths = question.match(/\d+cm/g) ?? [];
      const sides = [0, 1, 2].map((i) => sorted(first[i] + first[(i + 1) % 3]));
      expect(values).toEqual(sides.map((side, i) => `${side} ${lengths[i]}`).sort());
    } else {
      expect(values.length).toBeGreaterThan(1);
      expect(values).toEqual(said(question));
    }
  }
}

test('every kind of problem is covered', () => {
  expect(new Set(problems.map((p) => p.subtopic))).toEqual(
    new Set([
      '선대칭 도형',
      '점대칭 도형',
      '합동인 도형의 대응변',
      '합동인 도형의 대응각',
      '합동인 도형의 둘레',
      '선대칭 도형의 성질',
      '점대칭 도형의 성질',
      '선대칭 도형의 둘레',
    ]),
  );
});

test('new problems name points and figures in Korean letters only', () => {
  for (const p of problems) {
    const shown = p.visual
      ? [...render(p.visual).matchAll(/>([^<]+)<|aria-label="([^"]+)"/g)].map((m) => m[1] ?? m[2])
      : [];
    for (const text of [...texts(p), ...shown]) {
      expect(text.replaceAll('cm', '')).not.toMatch(/[A-Za-z≡]/);
    }
  }
});

test('particles after a consonant name follow its final consonant', () => {
  for (const text of problems.flatMap(texts)) {
    // 기역, 니은, 디귿, ... all end in a consonant: 점 ㄱ은, 점 ㄴ이고, 변 ㄱㄴ과
    expect(text).not.toMatch(/[ㄱ-ㅎ](?=[가-힣])(?!은|이|을|과|의|에|입)/);
  }
});

test('angles are written with three letters', () => {
  const angles = problems.filter((p) => p.subtopic === '합동인 도형의 대응각');
  for (const text of angles.flatMap(texts)) {
    expect(text).not.toMatch(/각 [ㄱ-ㅎ]{1,2}(?![ㄱ-ㅎ])/);
  }
  // The hint tells which corner the asked angle is at
  for (const { question, hint } of angles) {
    const [, asked, corner] = question.match(/각 ([ㄱ-ㅎ]([ㄱ-ㅎ])[ㄱ-ㅎ])의 크기는/) ?? [];
    expect(hint).toContain(`각 ${asked}은 꼭짓점 ${corner}`);
  }
});

test('the picture of two congruent triangles matches the question', () => {
  for (const p of problems) {
    if (p.visual?.kind === 'congruent-triangles') expectPictureToMatch(p.question, p.visual);
  }
});

// Bold letters as measured in Chrome, as a share of the font size: 20cm is 2.67 in all
const letterWidth = (ch: string) =>
  ({ c: 0.56, m: 0.86, '°': 0.46, ' ': 0.2, '1': 0.48 })[ch] ?? (ch >= 'ㄱ' ? 0.87 : 0.64);

test('labels keep clear of the sides, of each other and of the edge of the picture', () => {
  for (const { visual } of problems) {
    if (visual?.kind !== 'congruent-triangles') continue;
    for (const { svg } of drawn(visual)) {
      const boxes = [...svg.matchAll(/<text ([^>]*)>([^<]+)<\/text>/g)].map(
        ([, attributes, text]) => {
          const value = (name: string) =>
            attributes.match(new RegExp(`${name}="([^"]+)"`))?.[1] ?? '';
          const size = Number(value('font-size'));
          const width = [...text].reduce((sum, ch) => sum + letterWidth(ch) * size, 0);
          const left =
            Number(value('x')) - width * ({ middle: 0.5, end: 1 }[value('text-anchor')] ?? 0);
          const y = Number(value('y')) - (value('dominant-baseline') ? 0 : size * 0.37);
          return { text, left, right: left + width, top: y - size * 0.4, bottom: y + size * 0.4 };
        },
      );
      const [x, , width] = (svg.match(/viewBox="([^"]+)"/)?.[1] ?? '').split(' ').map(Number);
      const sides = [...svg.matchAll(/<polygon points="([^"]+)"/g)].flatMap(([, points]) => {
        const corners = points.split(' ').map((c) => c.split(',').map(Number));
        return corners.map((c, i) => [c, corners[(i + 1) % 3]]);
      });
      boxes.forEach((box, i) => {
        expect(box.left).toBeGreaterThan(x);
        expect(box.right).toBeLessThan(x + width);
        for (const other of boxes.slice(i + 1)) {
          const apart =
            box.right <= other.left ||
            other.right <= box.left ||
            box.bottom <= other.top ||
            other.bottom <= box.top;
          if (!apart)
            throw new Error(`"${box.text}" on "${other.text}" in ${JSON.stringify(visual)}`);
        }
        for (const [[x1, y1], [x2, y2]] of sides) {
          for (let step = 0; step <= 60; step++) {
            const [px, py] = [x1 + ((x2 - x1) * step) / 60, y1 + ((y2 - y1) * step) / 60];
            // The sides are drawn 4 wide
            const dx = Math.max(box.left - px, 0, px - box.right);
            const dy = Math.max(box.top - py, 0, py - box.bottom);
            if (Math.hypot(dx, dy) < 2)
              throw new Error(`"${box.text}" on a side in ${JSON.stringify(visual)}`);
          }
        }
      });
    }
  }
});

test('the crossing point and the center have a name of their own', () => {
  for (const p of problems) {
    const pair = p.question.match(/점 (\S)의 대응점은 점 (\S)(?:이고|입니다)/)?.slice(1);
    if (!pair) continue;
    const third = p.question.match(/대칭축과 점 (\S)에서|대칭의 중심은 점 (\S)입니다/);
    if (!third) continue;
    expect(new Set([...pair, third[1] ?? third[2]]).size).toBe(3);
    const [given] = (p.question.match(/\d+/g) ?? []).map(Number);
    const asksWhole = p.question.includes(`선분 ${pair.join('')}의 길이는`);
    expect(p.correctAnswer).toBe(asksWhole ? given * 2 : given / 2);
  }
});

// Lines of symmetry and the half turn of every figure, counted by hand on the drawing of each
const FIGURES: Record<string, { axes: number; turns: boolean }> = {
  정사각형: { axes: 4, turns: true },
  '정사각형이 아닌 직사각형': { axes: 2, turns: true },
  정삼각형: { axes: 3, turns: false },
  이등변삼각형: { axes: 1, turns: false },
  '정사각형이 아닌 마름모': { axes: 2, turns: true },
  평행사변형: { axes: 0, turns: true },
  정육각형: { axes: 6, turns: true },
  '일반적인 사다리꼴': { axes: 0, turns: false },
};
// The figures a text names, the longest names first so that 정사각형 is not read out of 정사각형이 아닌 직사각형
function figuresIn(text: string) {
  let rest = text;
  return Object.keys(FIGURES)
    .toSorted((a, b) => b.length - a.length)
    .filter((name) => {
      const found = rest.includes(name);
      rest = rest.replaceAll(name, '#');
      return found;
    });
}

test('lines of symmetry and half turns are those of the figures the question names', () => {
  const seen = new Set<string>();
  for (const p of problems) {
    const names = figuresIn(p.question);
    if (p.subtopic === '선대칭 도형') {
      expect(names).toHaveLength(1);
      expect(p.correctAnswer).toBe(FIGURES[names[0]].axes);
      seen.add(names[0]);
    } else if (p.subtopic === '점대칭 도형') {
      expect(names).toHaveLength(p.difficulty === 'hard' ? 5 : 4);
      expect(p.correctAnswer).toBe(names.filter((name) => FIGURES[name].turns).length);
      // The steps sort every figure of the question into the right group
      const [, turning, rest] = p.explanations.map((e) => figuresIn(e.content));
      expect(turning.toSorted()).toEqual(names.filter((name) => FIGURES[name].turns).toSorted());
      expect(turning.length + rest.length).toBe(names.length);
    }
  }
  expect(seen.size).toBe(8);
});

type Corner = [number, number];
// How many lines fold a drawn polygon onto itself and whether a half turn does, each corner landing within
// so many pixels of a corner
function symmetryOf(corners: Corner[], allowed: number) {
  const n = corners.length;
  const cx = corners.reduce((sum, c) => sum + c[0], 0) / n;
  const cy = corners.reduce((sum, c) => sum + c[1], 0) / n;
  const lands = (move: (c: Corner) => Corner) =>
    corners.every((c) => {
      const [x, y] = move(c);
      return corners.some((other) => Math.hypot(other[0] - x, other[1] - y) < allowed);
    });
  // A line of symmetry passes through the middle and through a corner or the middle of a side
  const through = corners.flatMap((c, i): Corner[] => {
    const next = corners[(i + 1) % n];
    return [c, [(c[0] + next[0]) / 2, (c[1] + next[1]) / 2]];
  });
  const axes = new Set<number>();
  for (const [x, y] of through) {
    const angle = Math.atan2(y - cy, x - cx);
    const [cos, sin] = [Math.cos(2 * angle), Math.sin(2 * angle)];
    const fold = ([px, py]: Corner): Corner => [
      cx + (px - cx) * cos + (py - cy) * sin,
      cy + (px - cx) * sin - (py - cy) * cos,
    ];
    // The same line is found from both of its ends
    if (lands(fold)) axes.add(Math.round((angle * 180) / Math.PI + 360) % 180);
  }
  return { axes: axes.size, turns: lands(([x, y]) => [2 * cx - x, 2 * cy - y]) };
}

test('every figure is drawn with the symmetry its answer counts', () => {
  const drawnFigures = new Set<string>();
  for (const p of problems) {
    if (p.visual?.kind !== 'shape-set') continue;
    const polygons = [...render(p.visual).matchAll(/<polygon points="([^"]+)"/g)].map(
      ([, points]) => points.split(' ').map((c) => c.split(',').map(Number) as Corner),
    );
    expect(polygons).toHaveLength(p.visual.shapes.length);
    p.visual.shapes.forEach(({ label }, k) => {
      const name = label.split(' · ').at(-1) ?? '';
      // Exactly, and also for an eye that is 20 pixels off on a card of 200: the 평행사변형 once had sides of
      // 120 and 113, and folded along a diagonal its corners missed each other by less than 10
      for (const allowed of [0.5, 20])
        expect(`${name}: ${JSON.stringify(symmetryOf(polygons[k], allowed))}`).toBe(
          `${name}: ${JSON.stringify(FIGURES[name])}`,
        );
      drawnFigures.add(name);
    });
  }
  expect(drawnFigures.size).toBe(8);
});

test('the triangles lean to one side, so the mirror image tells the corners apart', () => {
  // 28cm, 29cm and 30cm once stood almost upright: turned over it looked the same, and nothing in the
  // picture showed which corner lands on which
  let count = 0;
  for (const { visual } of problems) {
    if (visual?.kind !== 'congruent-triangles' || !visual.lengths) continue;
    const [ab, bc, ca] = visual.lengths;
    // How far the top corner stands from the middle of the base, as a share of the base
    expect(Math.abs(ab * ab - bc * bc) / (2 * ca * ca)).toBeGreaterThanOrEqual(0.1);
    count++;
  }
  expect(count).toBeGreaterThan(500);
});

test('the last step says the answer with its unit', () => {
  for (const p of problems) {
    const unit = /몇 cm/.test(p.question) ? 'cm' : /몇 도/.test(p.question) ? '°' : '개';
    expect(p.explanations.at(-1)?.content).toEndWith(` ${p.correctAnswer}${unit}예요.`);
    expect(p.hint).not.toMatch(new RegExp(`(?<!\\d)${p.correctAnswer}(cm|°|개)`));
  }
});

test('a step finds the matching side or angle before its size is read', () => {
  const pairs: Record<string, string> = { ㄹ: 'ㄱ', ㅁ: 'ㄴ', ㅂ: 'ㄷ' };
  for (const p of problems) {
    const [, kind, asked] = p.question.match(/(변|각) ([ㄹㅁㅂ]{2,3})의 (?:길이|크기)는/) ?? [];
    if (!asked) continue;
    const source = [...asked].map((letter) => pairs[letter]).join('');
    const step = p.explanations.find((e) => e.title.endsWith(`대응${kind} 찾기`));
    expect(step?.content).toEndWith(`${kind} ${source}이에요.`);
    // The asked angle is not given, so its size is worked out from the other two before the last step
    if (p.subtopic === '합동인 도형의 대응각' && p.difficulty === 'hard') {
      const given = [...p.question.matchAll(/(\d+)°/g)].map((m) => Number(m[1]));
      expect(given).toHaveLength(2);
      expect(p.explanations.map((e) => e.title)).toContain(`3단계: 각 ${source}의 크기 구하기`);
      expect(p.explanations[2].content).toContain(
        `${given[0]} + ${given[1]} = ${given[0] + given[1]}°`,
      );
      expect(p.explanations[2].content).toEndWith(
        `180 - ${given[0] + given[1]} = ${p.correctAnswer}°예요.`,
      );
    }
  }
});

test('explanations are short sentences, one to a line or two', () => {
  for (const p of problems) {
    for (const { content } of p.explanations) {
      for (const sentence of content.split(/\n|(?<=\.) /)) {
        // A list of figures is as long as their names
        const words = figuresIn(sentence).reduce(
          (text, name) => text.replaceAll(name, '도형'),
          sentence,
        );
        expect(words.length, sentence).toBeLessThanOrEqual(48);
        expect(sentence).not.toMatch(/이므로|이며|하고,/);
      }
    }
  }
});

// Wrong notes as the app saved them while points were still named A, B, C
const OLD_NOTES: { question: string; visual: ProblemVisual }[] = [
  {
    question:
      '삼각형 ABC와 삼각형 DEF는 서로 합동입니다. 변 AB가 13cm, 변 BC가 19cm, 변 CA가 24cm일 때, 변 FD의 길이는 몇 cm인가요?',
    visual: {
      kind: 'congruent-triangles',
      lengths: [13, 19, 24],
      firstSides: { AB: '13cm', BC: '19cm', CA: '24cm' },
      secondSides: { FD: '?' },
    },
  },
  {
    question:
      '삼각형 ABC와 삼각형 DEF는 서로 합동입니다. 각 B가 55°, 각 C가 35°일 때, 각 D의 크기는 몇 도인가요?',
    visual: {
      kind: 'congruent-triangles',
      lengths: [6.88, 12, 9.83],
      firstSides: {},
      firstAngles: { B: '55°', C: '35°' },
      secondAngles: { D: '?' },
    },
  },
  {
    question:
      '삼각형 ABC와 삼각형 DEF는 서로 합동입니다. 삼각형 ABC의 세 변의 길이가 각각 5cm, 9cm, 7cm일 때, 삼각형 DEF의 둘레는 몇 cm인가요?',
    visual: {
      kind: 'congruent-triangles',
      lengths: [5, 9, 7],
      firstSides: { AB: '5cm', BC: '9cm', CA: '7cm' },
    },
  },
  {
    // Saved before the lengths were
    question:
      '삼각형 ABC와 삼각형 DEF는 서로 합동입니다. 변 AB의 길이가 8cm일 때, 변 DE의 길이는 몇 cm인가요?',
    visual: {
      kind: 'congruent-triangles',
      firstSides: { AB: '8cm' },
      secondSides: { DE: '?' },
    },
  },
];

test('an old wrong note keeps the letters of its question in the picture', () => {
  for (const { question, visual } of OLD_NOTES) {
    expectPictureToMatch(question, visual);
    expect(render(visual)).not.toMatch(/[ㄱ-ㅎ]/);
  }
});

test('the lab uses the same names', async () => {
  const { SymmetryLab } = await importLabs(() => import('../../components/Lab/SymmetryLab'));
  const lab = renderToStaticMarkup(createElement(SymmetryLab)).replaceAll('<!-- -->', '');
  expect(lab).toContain('>도형 가</text>');
  expect(lab).toContain('>도형 나</text>');
  expect(lab).not.toMatch(/도형 [A-Z]|≡/);
});

test('the lab opens with the main ideas of the tab that is open', async () => {
  const { SymmetryLab, SYMMETRY_CONCEPTS } = await importLabs(
    () => import('../../components/Lab/SymmetryLab'),
  );
  const lab = renderToStaticMarkup(createElement(SymmetryLab)).replaceAll('<!-- -->', '');
  // Right under the title and the tabs, above the card and the picture of the tab
  const places = ['합동과 대칭 모양 연구실', '점대칭</button>', '핵심 개념', '<h4 class="flex'].map(
    (text) => lab.indexOf(text),
  );
  expect(places.every((place) => place >= 0)).toBe(true);
  expect(places).toEqual(places.toSorted((a, b) => a - b));
  for (const point of SYMMETRY_CONCEPTS.congruence.points) expect(lab).toContain(point);
  expect(lab).not.toContain(SYMMETRY_CONCEPTS.line.points[0]);
  // What a term means is said once, in the card, and not again in the text under it
  expect(lab.match(/대응각/g)).toHaveLength(
    SYMMETRY_CONCEPTS.congruence.points.join('').match(/대응각/g)?.length as number,
  );
  expect(Object.keys(SYMMETRY_CONCEPTS)).toEqual(['congruence', 'line', 'point']);
  for (const { points, example } of Object.values(SYMMETRY_CONCEPTS)) {
    expect(points.length === 2 || points.length === 3).toBe(true);
    for (const text of [...points, example]) {
      expect(text.length, text).toBeLessThanOrEqual(48);
      expect(text.replaceAll('cm', '')).not.toMatch(/[A-Za-z≡]/);
      expect(text).toMatch(/[요]\.$/);
    }
  }
  // The words of the textbook
  expect(SYMMETRY_CONCEPTS.congruence.points[0]).toContain(
    '포개었을 때 완전히 겹치는 두 도형을 합동',
  );
  expect(SYMMETRY_CONCEPTS.line.points.join(' ')).toMatch(
    /한 직선을 따라 접어서 완전히 겹치는 도형이 선대칭 도형.*대칭축/,
  );
  expect(SYMMETRY_CONCEPTS.point.points.join(' ')).toMatch(
    /한 점을 중심으로 180° 돌려서 처음 도형과 완전히 겹치는 도형이 점대칭 도형.*대칭의 중심/,
  );
});

// The tags of one kind in a rendered picture, each as its attributes
const tags = (svg: string, name: string) =>
  [...svg.matchAll(new RegExp(`<${name} ([^>]*?)/?>`, 'g'))].map(
    (tag) =>
      Object.fromEntries(
        [...tag[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((attribute) => [
          attribute[1],
          attribute[2],
        ]),
      ) as Record<string, string>,
  );
const cornersOf = (polygon: Record<string, string>): Point[] =>
  polygon.points.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return { x, y };
  });
const key = ({ x, y }: Point) => `${Math.round(x * 1000) / 1000},${Math.round(y * 1000) / 1000}`;
// The same corners, in any order
const sameCorners = (a: Point[], b: Point[]) =>
  a.map(key).toSorted().join(' ') === b.map(key).toSorted().join(' ');
const halfTurn = (p: Point, about: Point): Point => ({
  x: 2 * about.x - p.x,
  y: 2 * about.y - p.y,
});
// Every line a set of corners can be folded along swaps two of them, so it is the line through the middle of
// those two, at a right angle to the segment between them
function foldLines(corners: Point[]) {
  const lines = new Set<string>();
  for (const [i, a] of corners.entries()) {
    for (const b of corners.slice(i + 1)) {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const mid = middle(a, b);
      const folded = corners.map((p) => {
        const along = ((p.x - mid.x) * dx + (p.y - mid.y) * dy) / (dx * dx + dy * dy);
        return { x: p.x - 2 * along * dx, y: p.y - 2 * along * dy };
      });
      if (!sameCorners(folded, corners)) continue;
      // The same line found from another pair counts once: its direction and its distance from 0, 0
      const length = Math.hypot(dx, dy);
      const sign = dx < 0 || (dx === 0 && dy < 0) ? -1 : 1;
      lines.add(
        key({ x: (sign * dx) / length, y: (sign * dy) / length }) +
          ` ${key({ x: (sign * (mid.x * dx + mid.y * dy)) / length, y: 0 })}`,
      );
    }
  }
  return lines.size;
}
const centerOf = (corners: Point[]): Point => ({
  x: corners.reduce((sum, p) => sum + p.x, 0) / corners.length,
  y: corners.reduce((sum, p) => sum + p.y, 0) / corners.length,
});
// Only a half turn around the middle of its corners can put a figure back on itself
const turnsOntoItself = (corners: Point[]) =>
  sameCorners(
    corners.map((p) => halfTurn(p, centerOf(corners))),
    corners,
  );

test('the lab draws line symmetry as one figure with the axis through its middle', async () => {
  const { LineSymmetryPicture, LINE_HALF } = await importLabs(
    () => import('../../components/Lab/SymmetryLab'),
  );
  const open = renderToStaticMarkup(createElement(LineSymmetryPicture, { folded: false }));
  const [left, right, ...more] = tags(open, 'polygon').map(cornersOf);
  expect(more).toHaveLength(0);
  const axis = tags(open, 'line').find((line) => line.stroke === '#fbbf24');
  expect(axis?.x1).toBe(axis?.x2 as string);
  const axisX = Number(axis?.x1);
  const mirror = (p: Point): Point => ({ x: 2 * axisX - p.x, y: p.y });

  // The two halves are mirror images of each other, and they meet all along the axis
  expect(sameCorners(right.map(mirror), left)).toBe(true);
  const onAxis = (half: Point[]) => half.filter((p) => p.x === axisX);
  expect(onAxis(right)).toHaveLength(2);
  expect(sameCorners(onAxis(right), onAxis(left))).toBe(true);
  expect([right[0], right.at(-1)].every((p) => p?.x === axisX)).toBe(true);
  expect(right.every((p) => p.x >= axisX)).toBe(true);
  expect(left.every((p) => p.x <= axisX)).toBe(true);
  // The axis runs past both ends of the figure
  const heights = right.map((p) => p.y);
  expect(Math.min(Number(axis?.y1), Number(axis?.y2))).toBeLessThan(Math.min(...heights));
  expect(Math.max(Number(axis?.y1), Number(axis?.y2))).toBeGreaterThan(Math.max(...heights));

  // One whole figure: it folds along this line only, and a half turn does not put it back on itself
  const whole = [...right, ...left.filter((p) => p.x !== axisX)];
  expect(whole).toHaveLength(LINE_HALF.length * 2 - 2);
  expect(foldLines(whole)).toBe(1);
  expect(turnsOntoItself(whole)).toBe(false);

  // A dashed segment for each pair of matching corners, and none for a corner on the axis
  const dashed = tags(open, 'line').filter((line) => line['stroke-dasharray']);
  const offAxis = right.filter((p) => p.x !== axisX);
  expect(dashed).toHaveLength(offAxis.length);
  expect(dashed).toHaveLength(LINE_HALF.filter(([x]) => x !== 0).length);
  for (const line of dashed) {
    const [a, b] = [
      { x: Number(line.x1), y: Number(line.y1) },
      { x: Number(line.x2), y: Number(line.y2) },
    ];
    // At a right angle to the upright axis, and cut in half by it
    expect(a.y).toBe(b.y);
    expect(middle(a, b).x).toBe(axisX);
    expect(left.map(key)).toContain(key(a));
    expect(right.map(key)).toContain(key(b));
    expect(key(mirror(b))).toBe(key(a));
  }
  // The right angle is marked where each segment crosses the axis, and both parts get the same marks
  const corner = tags(open, 'path').map((path) => path.d);
  expect(corner).toHaveLength(dashed.length);
  for (const line of dashed) expect(corner.some((d) => d.includes(` ${line.y1} v `))).toBe(true);
  const marks = tags(open, 'line').filter((line) => !line.stroke && !line['stroke-dasharray']);
  expect(marks).toHaveLength(dashed.length * (dashed.length + 1));
  expect(marks.filter((mark) => Number(mark.x1) < axisX)).toHaveLength(marks.length / 2);
  expect(tags(open, 'circle')).toHaveLength(dashed.length * 2);
  expect(open).toContain('>대칭축</text>');

  // Before folding, the right half stays where it is
  expect(open).toContain(`transform:scaleX(1);transform-origin:${axisX}px `);

  // Folded: the right half is turned over the axis, and a dashed outline stays where it lay
  const folded = renderToStaticMarkup(createElement(LineSymmetryPicture, { folded: true }));
  expect(folded).toContain(`transform:scaleX(-1);transform-origin:${axisX}px `);
  const polygons = tags(folded, 'polygon');
  expect(polygons).toHaveLength(3);
  expect(polygons.filter((polygon) => polygon.style)).toHaveLength(1);
  expect(sameCorners(cornersOf(polygons[0]), left)).toBe(true);
  expect(polygons[1]['stroke-dasharray']).toBeTruthy();
  expect(polygons[1].fill).toBe('none');
  expect(sameCorners(cornersOf(polygons[1]), right)).toBe(true);
  expect(sameCorners(cornersOf(polygons[2]), right)).toBe(true);
  expect(tags(folded, 'line').filter((line) => line['stroke-dasharray'])).toHaveLength(0);
  expect(tags(folded, 'path')).toHaveLength(0);

  for (const svg of [open, folded]) {
    const label = svg.match(/aria-label="([^"]+)"/)?.[1] ?? '';
    expect(label).toMatch(/도형/);
    expect(label).not.toMatch(/[A-Za-z]|두 도형|양쪽 도형/);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  }
});

test('the lab draws point symmetry as one figure turned around its centre', async () => {
  const { PointSymmetryPicture, POINT_FIGURE } = await importLabs(
    () => import('../../components/Lab/SymmetryLab'),
  );
  const open = renderToStaticMarkup(createElement(PointSymmetryPicture, { turned: false }));
  const polygons = tags(open, 'polygon');
  expect(polygons).toHaveLength(1);
  const figure = cornersOf(polygons[0]);
  expect(figure).toHaveLength(POINT_FIGURE.length);
  const dot = tags(open, 'circle').find((circle) => circle.fill === '#fbbf24');
  const center = { x: Number(dot?.cx), y: Number(dot?.cy) };

  // A half turn around the centre puts every corner on the corner across from it
  expect(key(centerOf(figure))).toBe(key(center));
  expect(
    sameCorners(
      figure.map((p) => halfTurn(p, center)),
      figure,
    ),
  ).toBe(true);
  for (const [i, p] of figure.entries())
    expect(key(halfTurn(p, center))).toBe(key(figure[(i + figure.length / 2) % figure.length]));
  expect(turnsOntoItself(POINT_FIGURE.map(([x, y]) => ({ x, y })))).toBe(true);
  // A parallelogram that is neither a rectangle nor a rhombus: no line folds it onto itself
  expect(foldLines(figure)).toBe(0);
  const [a, b, c, d] = figure;
  expect(key({ x: b.x - a.x, y: b.y - a.y })).toBe(key({ x: c.x - d.x, y: c.y - d.y }));

  // The dashed segments join matching corners, and the centre cuts each in half
  const dashed = tags(open, 'line').filter((line) => line['stroke-dasharray']);
  expect(dashed).toHaveLength(figure.length / 2);
  for (const line of dashed) {
    const [from, to] = [
      { x: Number(line.x1), y: Number(line.y1) },
      { x: Number(line.x2), y: Number(line.y2) },
    ];
    expect(figure.map(key)).toContain(key(from));
    expect(key(halfTurn(from, center))).toBe(key(to));
    expect(key(middle(from, to))).toBe(key(center));
  }
  const marks = tags(open, 'line').filter((line) => !line.stroke && !line['stroke-dasharray']);
  expect(marks).toHaveLength(dashed.length * (dashed.length + 1));

  // The red dot sits on one corner and turns with the figure, around the same centre
  const still = `transform:rotate(0deg);transform-origin:${center.x}px ${center.y}px`;
  const mark = tags(open, 'circle').find((circle) => circle.fill === '#ef4444');
  expect(figure.map(key)).toContain(key({ x: Number(mark?.cx), y: Number(mark?.cy) }));
  expect(mark?.style).toBe(still);
  expect(polygons[0].style).toBe(still);
  expect(open).toContain('>대칭의 중심</text>');

  // Turned: the figure and its dot have gone half way round, and a dashed outline keeps the first place
  const turned = renderToStaticMarkup(createElement(PointSymmetryPicture, { turned: true }));
  const moved = `transform:rotate(180deg);transform-origin:${center.x}px ${center.y}px`;
  const after = tags(turned, 'polygon');
  expect(after).toHaveLength(2);
  expect(after[0].style).toBe(moved);
  expect(after[1].style).toBeUndefined();
  expect(after[1]['stroke-dasharray']).toBeTruthy();
  expect(after[1].fill).toBe('none');
  expect(sameCorners(cornersOf(after[1]), figure)).toBe(true);
  expect(sameCorners(cornersOf(after[0]), figure)).toBe(true);
  const dots = tags(turned, 'circle');
  expect(dots.find((circle) => circle.fill === '#ef4444')?.style).toBe(moved);
  // A ring where the dot started
  const ring = dots.find((circle) => circle.stroke === '#fca5a5');
  expect(ring?.fill).toBe('none');
  expect([ring?.cx, ring?.cy]).toEqual([mark?.cx, mark?.cy]);
  expect(ring?.style).toBeUndefined();
  expect(tags(turned, 'line').filter((line) => line['stroke-dasharray'])).toHaveLength(0);

  for (const svg of [open, turned]) {
    const label = svg.match(/aria-label="([^"]+)"/)?.[1] ?? '';
    expect(label).toMatch(/평행사변형/);
    expect(label).not.toMatch(/[A-Za-z]|두 도형/);
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  }
});

test('the lab speaks of one figure in the two symmetry tabs', async () => {
  const { SymmetryLab, SYMMETRY_NOTES } = await importLabs(
    () => import('../../components/Lab/SymmetryLab'),
  );
  for (const [tab, notes] of Object.entries(SYMMETRY_NOTES)) {
    for (const text of Object.values(notes)) {
      expect(text, tab).not.toMatch(/두 도형|양쪽 도형|[A-Za-z]|므로/);
      expect(text, tab).toMatch(/요\.$/);
    }
  }
  expect(SYMMETRY_NOTES.line.intro).toContain('도형을 대칭축을 따라 접으면');
  expect(SYMMETRY_NOTES.line.before).toContain('대칭축과 수직으로 만나고');
  expect(SYMMETRY_NOTES.line.after).toContain('도형의 양쪽이 완전히 포개졌어요.');
  expect(SYMMETRY_NOTES.point.intro).toContain('180° 돌리면 처음 도형과 완전히 겹쳐요.');
  expect(SYMMETRY_NOTES.point.before).toContain('모두 대칭의 중심을 지나고');
  expect(SYMMETRY_NOTES.point.after).toContain('빨간 점은 맞은편 꼭짓점 자리로 갔어요.');
  // The slip under every tab fits the pictures: one figure each, and the two ideas kept apart
  const lab = renderToStaticMarkup(createElement(SymmetryLab)).replaceAll('<!-- -->', '');
  const reminder = lab.slice(lab.indexOf('기억해요:')).replace(/<[^>]+>/g, '');
  expect(reminder).toContain('점대칭 도형이 모두 선대칭 도형인 것은 아니에요.');
  expect(reminder).not.toContain('포개지는 두 부분');
});
