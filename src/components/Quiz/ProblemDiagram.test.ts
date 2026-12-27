import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SymmetryFigureId } from '../../types/math';
import { ProblemDiagram } from './ProblemDiagram';

type Corner = [number, number];

const FIGURES: SymmetryFigureId[] = [
  'square',
  'rectangle',
  'equilateral-triangle',
  'isosceles-triangle',
  'rhombus',
  'parallelogram',
  'hexagon',
  'trapezoid',
];

// The corners of every figure as its card draws them
const html = renderToStaticMarkup(
  createElement(ProblemDiagram, {
    visual: { kind: 'shape-set', shapes: FIGURES.map((figure) => ({ figure, label: figure })) },
  }),
);
const cards = [...html.matchAll(/<svg viewBox="([^"]+)"[^>]*>\s*<polygon points="([^"]+)"[^>]*>/g)];
const drawn = Object.fromEntries(
  cards.map(([, , points], i) => [
    FIGURES[i],
    points.split(' ').map((corner) => corner.split(',').map(Number) as Corner),
  ]),
) as Record<SymmetryFigureId, Corner[]>;

const at = (corners: Corner[], i: number) => corners[(i + corners.length) % corners.length];
const sidesOf = (corners: Corner[]) =>
  corners.map(([x, y], i) => Math.hypot(at(corners, i + 1)[0] - x, at(corners, i + 1)[1] - y));
// The angle at corner i in degrees, or the one between any two directions
const between = ([ax, ay]: Corner, [bx, by]: Corner) =>
  (Math.acos((ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by))) * 180) / Math.PI;
const anglesOf = (corners: Corner[]) =>
  corners.map(([x, y], i) => {
    const [before, after] = [at(corners, i - 1), at(corners, i + 1)];
    return between([before[0] - x, before[1] - y], [after[0] - x, after[1] - y]);
  });
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);

test('every figure of a shape set is drawn, well inside its card', () => {
  expect(cards).toHaveLength(FIGURES.length);
  for (const [, viewBox] of cards) expect(viewBox).toBe('0 0 200 180');
  for (const figure of FIGURES)
    for (const [x, y] of drawn[figure]) {
      expect(x, figure).toBeGreaterThanOrEqual(10);
      expect(x, figure).toBeLessThanOrEqual(190);
      expect(y, figure).toBeGreaterThanOrEqual(10);
      expect(y, figure).toBeLessThanOrEqual(170);
    }
});

test('the regular figures have sides and angles that are all the same', () => {
  // The base of the 정삼각형 was 136 to sides of 139.7, and two sides of the 정육각형 70 to the others' 68.5
  const corners = { square: 4, 'equilateral-triangle': 3, hexagon: 6 } as const;
  for (const [figure, n] of Object.entries(corners) as [SymmetryFigureId, number][]) {
    expect(drawn[figure]).toHaveLength(n);
    expect(spread(sidesOf(drawn[figure])), figure).toBeLessThan(0.05);
    expect(spread(anglesOf(drawn[figure])), figure).toBeLessThan(0.05);
  }
});

test('the 평행사변형 cannot be taken for a 마름모 or a 직사각형', () => {
  // With sides of 120 and 112.6 and corners of 78° it looked like a 마름모, which has two lines of symmetry
  const corners = drawn.parallelogram;
  const [top, right, bottom, left] = sidesOf(corners);
  expect(top).toBeCloseTo(bottom, 5);
  expect(right).toBeCloseTo(left, 5);
  expect(Math.max(top, right) / Math.min(top, right)).toBeGreaterThan(1.3);
  for (const angle of anglesOf(corners)) expect(Math.abs(angle - 90)).toBeGreaterThan(20);
  // Neither do its 대각선 look as long as each other or cross at a right angle
  const [ac, bd] = [0, 1].map((i): Corner => {
    const [from, to] = [corners[i], corners[i + 2]];
    return [to[0] - from[0], to[1] - from[1]];
  });
  const lengths = [ac, bd].map(([x, y]) => Math.hypot(x, y));
  expect(Math.max(...lengths) / Math.min(...lengths)).toBeGreaterThan(1.3);
  expect(Math.abs(between(ac, bd) - 90)).toBeGreaterThan(20);
});

test('the other figures keep the shape their name says', () => {
  const [wide, tall] = sidesOf(drawn.rectangle);
  expect(spread(anglesOf(drawn.rectangle))).toBeLessThan(0.05);
  expect(wide / tall).toBeGreaterThan(1.3);
  // A 마름모 that is no 정사각형
  expect(spread(sidesOf(drawn.rhombus))).toBeLessThan(0.05);
  for (const angle of anglesOf(drawn.rhombus)) expect(Math.abs(angle - 90)).toBeGreaterThan(15);
  // Two sides the same and the third clearly shorter
  const [right, base, left] = sidesOf(drawn['isosceles-triangle']);
  expect(right).toBeCloseTo(left, 5);
  expect(right / base).toBeGreaterThan(1.2);
  // One pair of sides parallel, and two corners on the base that differ at a glance
  const [topLeft, topRight, bottomRight, bottomLeft] = anglesOf(drawn.trapezoid);
  expect(topLeft + bottomLeft).toBeCloseTo(180, 5);
  expect(topRight + bottomRight).toBeCloseTo(180, 5);
  expect(Math.abs(bottomLeft - bottomRight)).toBeGreaterThan(15);
});
