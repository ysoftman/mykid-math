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
