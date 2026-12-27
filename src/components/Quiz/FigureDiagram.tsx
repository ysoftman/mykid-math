import { type CSSProperties, useMemo } from 'react';
import type { FigureShape, ProblemVisual } from '../../types/math';

type Vec = [number, number];

type Props = Extract<ProblemVisual, { kind: 'figure' }> & {
  // Two opposite corners of the area to show, in the units of the shapes. A lab that changes a shape keeps
  // its scale and its place this way.
  fit?: [Vec, Vec];
};

const SIDE = '#7c3aed';
const MARK = '#d97706';
const NUMBER = '#0f172a';
const UNKNOWN = '#4f46e5';

// One unit of the drawing is at least one pixel, so a font size here is the smallest it gets on screen
const PAD = 3;
const GAP = 8;
// The narrowest place a figure is shown in, a wrong note on a phone, leaves 200 pixels inside the frame
const FULL = 200;
// On a tablet a question, its picture and the answer box have to be seen together on 820 pixels
const TABLET_SCALE = 2;
const TABLET_HEIGHT = 320;
// Boxes to fit every shape in, tried in this order until all labels find a free spot
const CELLS: Record<'one' | 'two' | 'many', Vec[]> = {
  one: [[FULL, 160]],
  // Two next to each other in a question on a phone, then one per row
  two: [
    [126, 130],
    [FULL, 160],
  ],
  // Two next to each other even in a wrong note
  many: [
    [96, 112],
    [126, 130],
    [FULL, 160],
  ],
};

// 각도기 in pixels: edge, middle of the two rings of numbers, and the strip below the base line
const EDGE = 92.5;
const OUTER = 80;
const INNER = 68.5;
const STRIP = 8;
const TICK_FONT = 10.6;

interface Label {
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
}
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
interface Stroke {
  points: Vec[];
  width: number;
}
// `over` puts the text on its own line, with the line hidden behind it
type Spot = { x: number; y: number; cost: number; leader?: Vec; over?: boolean };

const add = (p: Vec, d: Vec, t: number): Vec => [p[0] + d[0] * t, p[1] + d[1] * t];
const mid = (a: Vec, b: Vec, t = 0.5): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const toward = (a: Vec, b: Vec): Vec => {
  const length = dist(a, b) || 1;
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};
const polar = (angle: number): Vec => [Math.cos(angle), Math.sin(angle)];
const angleOf = ([x, y]: Vec) => Math.atan2(y, x);
const same = (a: Vec, b: Vec) => dist(a, b) < 0.01;
const px = (n: number) => Number(n.toFixed(2));
const path = (points: Vec[]) => points.map(([x, y]) => `${px(x)},${px(y)}`).join(' ');
const line = (a: Vec, b: Vec) => ({ x1: px(a[0]), y1: px(a[1]), x2: px(b[0]), y2: px(b[1]) });

// Bold text cannot be measured before it is on screen, so these are the widths of common fonts, rounded up
const charWidth = (c: string) =>
  /\d/.test(c)
    ? 0.66
    : c === 'm'
      ? 0.93
      : c === '°'
        ? 0.45
        : /[.,: ]/.test(c)
          ? 0.33
          : c >= 'ㄱ'
            ? 0.95
            : /[①-⑳㉠-㉭]/.test(c)
              ? 1
              : 0.64;
const textWidth = (text: string, size: number) =>
  [...text].reduce((sum, c) => sum + charWidth(c), 0) * size;
// Half the width and half the height of the ink
const halfSize = (text: string, size: number): Vec => [
  textWidth(text, size) / 2,
  size * (/^[\d.,°cmk?: ]+$/.test(text) ? 0.38 : 0.48),
];
const boxAround = (x: number, y: number, [w, h]: Vec, pad = 0): Box => ({
  x0: x - w - pad,
  y0: y - h - pad,
  x1: x + w + pad,
  y1: y + h + pad,
});
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
// Whether a line from a to b runs through the box
function crosses(box: Box, a: Vec, b: Vec) {
  let [start, end] = [0, 1];
  for (const [from, to, low, high] of [
    [a[0], b[0], box.x0, box.x1],
    [a[1], b[1], box.y0, box.y1],
  ]) {
    if (from === to) {
      if (from <= low || from >= high) return false;
      continue;
    }
    const [t0, t1] = [(low - from) / (to - from), (high - from) / (to - from)];
    start = Math.max(start, Math.min(t0, t1));
    end = Math.min(end, Math.max(t0, t1));
  }
  return start < end;
}

const toSegment = (p: Vec, a: Vec, b: Vec) => {
  const d: Vec = [b[0] - a[0], b[1] - a[1]];
  const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1);
  return dist(p, mid(a, b, Math.min(1, Math.max(0, t))));
};
const boxToSegment = (box: Box, a: Vec, b: Vec) => {
  if (crosses(box, a, b)) return 0;
  const { x0, y0, x1, y1 } = box;
  const corners: Vec[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  return Math.min(
    ...corners.map((c) => toSegment(c, a, b)),
    ...[a, b].map(([x, y]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))),
  );
};
const boxToPath = (box: Box, points: Vec[]) =>
  Math.min(...points.slice(1).map((p, i) => boxToSegment(box, points[i], p)));
// Whether both ends of one segment lie on the straight line through the other
const inLine = ([a, b]: [Vec, Vec], ends: [Vec, Vec]) => {
  const u = toward(a, b);
  return ends.every((p) => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]) < 0.5);
};
const isInside = ([x, y]: Vec, points: Vec[]) =>
  points.reduce((inside, a, i) => {
    const b = points[(i + 1) % points.length];
    const passes = a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
    return passes ? !inside : inside;
  }, false);

// How far one can go from a point along d before meeting one of the sides
function room(from: Vec, d: Vec, sides: [Vec, Vec][]) {
  let far = Infinity;
  for (const [a, b] of sides) {
    const s: Vec = [b[0] - a[0], b[1] - a[1]];
    const w: Vec = [a[0] - from[0], a[1] - from[1]];
    const cross = d[0] * s[1] - d[1] * s[0];
    if (Math.abs(cross) < 1e-9) continue;
    const t = (w[0] * s[1] - w[1] * s[0]) / cross;
    const u = (w[0] * d[1] - w[1] * d[0]) / cross;
    if (t > 0.5 && u >= 0 && u <= 1) far = Math.min(far, t);
  }
  return far;
}

// Angle at corner i: the direction of the side to the next corner and the turn from there to the side before it
function cornerAngle(points: Vec[], i: number, open: boolean) {
  const n = points.length;
  const start = angleOf(toward(points[i], points[(i + 1) % n]));
  const end = angleOf(toward(points[i], points[(i + n - 1) % n]));
  const full = Math.PI * 2;
  const clockwise = (((end - start) % full) + full) % full;
  if (open) {
    // A straight angle is marked on its upper side
    const up = Math.abs(clockwise - Math.PI) < 1e-6 && Math.sin(start + Math.PI / 2) > 0;
    return { start, sweep: clockwise > Math.PI + 1e-6 || up ? clockwise - full : clockwise };
  }
  return { start, sweep: isClockwise(points) ? clockwise : clockwise - full };
}
const isClockwise = (points: Vec[]) =>
  points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length];
    return sum + p[0] * next[1] - next[0] * p[1];
  }, 0) > 0;

const arcPoints = (center: Vec, r: number, start: number, sweep: number): Vec[] => {
  const steps = Math.max(6, Math.ceil((Math.abs(sweep) * r) / 4));
  return Array.from({ length: steps + 1 }, (_, i) =>
    add(center, polar(start + (sweep * i) / steps), r),
  );
};
const squarePoints = (at: Vec, u: Vec, v: Vec, size: number): Vec[] => [
  add(at, u, size),
  add(add(at, u, size), v, size),
  add(at, v, size),
];

// Whether all sides start at the corner under the 각도기: one angle, or several side by side on a path that
// comes back to that corner
function isFan({ points, open, protractor }: FigureShape) {
  if (!open || protractor === undefined) return false;
  const center = points[protractor];
  return points.slice(1).every((p, i) => same(p, center) !== same(points[i], center));
}

// Texts are written one after another, and an early one can take the only good place of a later one. So when
// something ends up in the way, the lengths go before the names, and then also in the opposite order.
const ORDERS = ['names', 'lengths', 'reversed'] as const;
function layout(shape: FigureShape, scale: number, font: number, grid: boolean) {
  let best: Layout | undefined;
  for (const order of ORDERS) {
    const next = place(shape, scale, font, grid, order);
    if (!best || next.clashes < best.clashes) best = next;
    if (best.clashes < 0.4) break;
  }
  return best as Layout;
}

// Everything of one shape at one scale: strokes first, then each label at the free spot nearest to where it belongs
function place(
  shape: FigureShape,
  scale: number,
  font: number,
  grid: boolean,
  order: (typeof ORDERS)[number],
) {
  const { open = false, sides = [], angles = [], rightAngles = [], equalSides = [] } = shape;
  const flip = ([x, y]: Vec): Vec => [x * scale, -y * scale];
  let points = shape.points.map(flip);
  const n = points.length;
  const center = shape.protractor === undefined ? undefined : points[shape.protractor];
  // The sides of an angle under a 각도기 always reach just past its edge
  if (center && isFan(shape))
    points = points.map((p) => (same(p, center) ? p : add(center, toward(center, p), EDGE + 6)));
  const sideCount = open ? n - 1 : n;
  const corner = (i: number) => points[((i % n) + n) % n];
  const lines = (shape.lines ?? []).map((l) => ({ ...l, a: flip(l.from), b: flip(l.to) }));
  const diagonals = (shape.diagonals ?? []).map(([a, b]): [Vec, Vec] => [corner(a), corner(b)]);

  const outline = Array.from({ length: sideCount }, (_, i): [Vec, Vec] => [
    corner(i),
    corner(i + 1),
  ]);
  const strokes: Stroke[] = [
    ...outline.map((side) => ({ points: side, width: 3 })),
    ...diagonals.map((d) => ({ points: d, width: 2 })),
    ...lines.map(({ a, b, dashed }) => ({ points: [a, b], width: dashed ? 2 : 3 })),
  ];
  const segments = strokes.map(({ points: p }) => p as [Vec, Vec]);
  // Marks at the ends of a short side must leave room for each other
  const reach = (i: number) =>
    Math.min(dist(corner(i), corner(i - 1)), dist(corner(i), corner(i + 1)));

  const marks: Vec[][] = [];
  // The marks that say where an angle is
  const angleMarks: { at: Vec; mark: Vec[] }[] = [];
  const markAngle = (at: Vec, mark: Vec[]) => {
    marks.push(mark);
    angleMarks.push({ at, mark });
  };
  for (const i of rightAngles) {
    const size = Math.min(10, reach(i) * 0.3);
    markAngle(
      corner(i),
      squarePoints(
        corner(i),
        toward(corner(i), corner(i + 1)),
        toward(corner(i), corner(i - 1)),
        size,
      ),
    );
  }
  for (const { at, toward: ends } of shape.rightMarks ?? []) {
    const p = flip(at);
    const [u, v] = ends.map((end) => toward(p, flip(end)));
    markAngle(p, squarePoints(p, u, v, 10));
  }
  const corners = angles.flatMap((text, i) => {
    if (!text) return [];
    const { start, sweep } = cornerAngle(points, i, open);
    const wide = Math.abs(sweep);
    const right = rightAngles.includes(i);
    const radius = Math.min(wide < 0.7 ? 24 : wide < 1.9 ? 16 : 12, reach(i) * 0.4);
    if (!right) markAngle(corner(i), arcPoints(corner(i), radius, start, sweep));
    return [
      {
        text,
        at: corner(i),
        radius: right ? radius * 0.7 : radius,
        middle: start + sweep / 2,
        wide,
        // Past the ends of its sides a text no longer reads as the size of the angle
        end: open ? reach(i) : Infinity,
      },
    ];
  });
  equalSides.forEach((group, g) => {
    for (const i of group) {
      const [a, b] = outline[i];
      const u = toward(a, b);
      for (let k = 0; k <= g; k++) {
        const p = add(mid(a, b), u, (k - g / 2) * 4);
        marks.push([add(p, [-u[1], u[0]], 5), add(p, [u[1], -u[0]], 5)]);
      }
    }
  });
  strokes.push(...marks.map((m) => ({ points: m, width: 2 })));

  const boxes: Box[] = [];
  const scaleOf =
    center && protractor(center, cornerAngle(points, shape.protractor as number, open));
  // A side too short to reach the numbers is drawn on, as one does with a ruler before measuring
  const rays = outline.flatMap(([a, b]) => {
    if (!center || same(a, center) === same(b, center)) return [];
    const end = same(a, center) ? b : a;
    const tip = add(center, toward(center, end), Math.max(dist(center, end), EDGE + 6));
    return [{ from: center, end, tip }];
  });
  strokes.push(...rays.map(({ from, tip }) => ({ points: [from, tip], width: 3 })));
  if (scaleOf) {
    strokes.push({ points: scaleOf.body, width: 1.5 });
    boxes.push(...scaleOf.numbers.map((t) => boxAround(t.x, t.y, [5.5, 5.5])));
  }

  // The far end of an open side is no corner that an angle could be at
  const apexes = points.filter(
    (_, i) => !open || (i > 0 && i < n - 1 && !same(corner(i - 1), corner(i + 1))),
  );
  // Whether the size of the angle at a corner would read as that of another one there. The farther it is from its
  // own mark, the more clearly it has to stand nearer to its own corner than to others with a mark.
  const isElsewhere = ({ x, y }: Spot, half: Vec, at: Vec) => {
    const box = boxAround(x, y, half);
    const away = dist([x, y], at);
    const [own, others] = [true, false].map((mine) =>
      angleMarks.filter((m) => same(m.at, at) === mine),
    );
    const gap = Math.min(...own.map((m) => boxToPath(box, m.mark)));
    return (
      apexes.some((p) => !same(p, at) && dist([x, y], p) < away + 2.5) ||
      others.some((m) => dist([x, y], m.at) < away + gap / 2 || boxToPath(box, m.mark) < gap + 2.5)
    );
  };

  const labels: Label[] = [];
  const leaders: [Vec, Vec][] = [];
  const covers: (Box & { inside: boolean })[] = [];
  let clashes = 0;
  // Tells whether the text was written. With `free` it is only when nothing is in the way. The text of a length
  // must stand clearly nearer to its `own` segment than to any other, or it reads as the length of that one.
  // The same goes for the name of a line, which must not stand where one of the other lines `ahead` would go on.
  // And the size of an angle must stand nearer to its `corner` than to any other.
  const put = (
    text: string,
    spotsFor: (half: Vec) => Spot[],
    {
      size = font,
      free = false,
      own,
      ahead = [],
      corner: apex,
    }: {
      size?: number;
      free?: boolean;
      own?: [Vec, Vec];
      ahead?: [Vec, Vec][];
      corner?: Vec;
    } = {},
  ) => {
    const others = own ? segments.filter((s) => !inLine(own, s)) : [];
    const unknown = text === '?';
    const fontSize = unknown ? size + 2 : size;
    const half = halfSize(text, fontSize);
    let best: { spot: Spot; hits: number } | undefined;
    // The thin line starts where it leaves the box of its text
    const leaderOf = ({ x, y, leader }: Spot): [Vec, Vec] | undefined => {
      if (!leader) return undefined;
      const u = toward([x, y], leader);
      const out = Math.min((half[0] + 2.5) / Math.abs(u[0]), (half[1] + 2.5) / Math.abs(u[1]));
      return [add([x, y], u, out), leader];
    };
    for (const spot of spotsFor(half).toSorted((a, b) => a.cost - b.cost)) {
      const near = boxAround(spot.x, spot.y, half, 3);
      const thread = leaderOf(spot);
      const most = best?.hits ?? Infinity;
      let hits = 0;
      for (const box of boxes)
        if (overlap(near, box) || (thread && crosses(box, ...thread))) hits++;
      for (const { points: p, width } of strokes) {
        if (hits >= most) break;
        if (own && spot.over && p.length === 2 && inLine(own, p as [Vec, Vec])) continue;
        const box = boxAround(spot.x, spot.y, half, 2 + width / 2);
        for (let i = 1; i < p.length; i++) if (crosses(box, p[i - 1], p[i])) hits++;
      }
      if (own && hits < most) {
        const box = boxAround(spot.x, spot.y, half);
        const away = spot.over ? 0 : boxToSegment(box, ...own);
        const rivals = others.filter((s) => boxToSegment(box, ...s) < away + 2.5);
        // Above a side shorter than its text the sides next to it are just as near
        const next = rivals.every((s) => s.some((p) => own.some((q) => same(p, q))));
        const tied = next && rivals.every((s) => boxToSegment(box, ...s) > away - 0.05);
        if (rivals.length) hits += tied ? 0.4 : 2;
        if (away > 8) hits += 0.5;
        for (const ray of ahead) if (crosses(box, ...ray)) hits++;
      }
      // The thin line tells the corner too
      if (apex && hits < most && isElsewhere(spot, half, apex)) hits += spot.leader ? 0.3 : 1;
      if (hits >= most) continue;
      best = { spot, hits };
      if (!hits) break;
    }
    if (!best || (free && best.hits)) return false;
    const { x, y } = best.spot;
    clashes += best.hits;
    const leader = leaderOf(best.spot);
    if (leader) {
      leaders.push(leader);
      strokes.push({ points: leader, width: 1 });
      clashes += 0.1;
    }
    boxes.push(boxAround(x, y, half));
    if (best.spot.over)
      covers.push({ ...boxAround(x, y, half, 2), inside: !open && isInside([x, y], points) });
    labels.push({ text, x, y, size: fontSize, color: unknown ? UNKNOWN : NUMBER });
    return true;
  };
  // Distance at which a box just clears a line through its start, going away along d
  const clear = ([w, h]: Vec, d: Vec) => w * Math.abs(d[0]) + h * Math.abs(d[1]);

  // How far a text at x sticks out beside the 각도기, which takes up the whole width already
  const beyond = (x: number) => (center ? Math.max(0, Math.abs(x - center[0]) - EDGE + 4) * 12 : 0);

  const squeezed = corners.filter(({ text, at, radius, middle, wide, end }) => {
    // Only between narrow sides may the text stand far from the arc, where nobody takes it for another angle
    const reach = radius + Math.min(90, 20 / Math.sin(wide / 2));
    const inside = (half: Vec) => {
      const spots: Spot[] = [];
      for (const turn of [0, 0.15, -0.15, 0.3, -0.3]) {
        const d = polar(middle + wide * turn);
        // Never across another side, nor among the numbers of a 각도기
        const far = Math.min(
          reach,
          end,
          center && same(at, center) ? INNER - 10 : room(at, d, outline),
        );
        for (let t = radius + 4 + Math.min(...half); t < far; t += 1.5) {
          const [x, y] = add(at, d, t);
          spots.push({ x, y, cost: t + Math.abs(turn) * 30 });
        }
      }
      return spots;
    };
    return !put(text, inside, { free: true, corner: at });
  });

  const named = [
    ...[...(shape.names ?? '')].flatMap((text, i) =>
      points[i] ? [{ text, at: points[i], i }] : [],
    ),
    ...(shape.dots ?? []).map(({ at, name }) => ({ text: name, at: flip(at), i: n })),
  ];
  const writeName = ({ text, at, i }: (typeof named)[number]) => {
    // A corner passed twice, as in two angles side by side, is named once
    if (named.some((other) => other.i < i && same(other.at, at))) return;
    const isDot = i === n;
    const around = segments
      .flatMap(([a, b]) => {
        if (same(a, at)) return [toward(a, b)];
        if (same(b, at)) return [toward(b, a)];
        // Lines pass through a point that is no corner
        return isDot && toSegment(at, a, b) < 0.01 ? [toward(at, a), toward(at, b)] : [];
      })
      .map(angleOf)
      .toSorted((a, b) => a - b);
    // Into the widest gap between the lines that meet here
    let away = 0;
    let widest = 0;
    around.forEach((a, k) => {
      const gap = (around[k + 1] ?? around[0] + Math.PI * 2) - a;
      // Below a straight line rather than above it, where the angle is marked
      const below = Math.sin(a + gap / 2) > 0 ? 0.01 : 0;
      if (gap + below > widest) [widest, away] = [gap + below, a + gap / 2];
    });
    put(
      text,
      () => {
        const spots: Spot[] = [];
        for (let turn = 0; turn < 2.6; turn += 0.2)
          for (const angle of turn ? [away + turn, away - turn] : [away]) {
            // The name of a point inside the shape stays inside, as near as it can
            const far = isDot ? room(at, polar(angle), outline) : 40;
            for (let t = 9; t < Math.min(40, far); t += 1.5) {
              const [x, y] = add(at, polar(angle), t);
              // Next to the 각도기 a name goes above or below, where it needs no extra width
              spots.push({ x, y, cost: t + turn * (isDot ? 1 : 8) + beyond(x) });
            }
          }
        return spots;
      },
      // The gaps between two 대각선 of a narrow shape leave less room than the outside of a corner
      { size: isDot ? font : font + 2 },
    );
  };
  if (order === 'names') named.forEach(writeName);

  const beside = (a: Vec, b: Vec, half: Vec, ways: [Vec, number][]) => {
    const spots: Spot[] = [];
    for (const [normal, extra] of ways)
      for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.25, 0.75])
        for (let away = clear(half, normal) + 3.6; away < 60; away += 1.5) {
          const [x, y] = add(mid(a, b, t), normal, away);
          spots.push({ x, y, cost: away + extra + Math.abs(t - 0.5) * dist(a, b) * 0.6 });
        }
    // Straight to the left and right of a steep line, or above and below a flat one, a text stays level with
    // the middle of a line that is too short to go away from it at a right angle
    for (const [normal, extra] of ways) {
      const steep = Math.abs(normal[0]) > Math.abs(normal[1]);
      const d: Vec = steep ? [Math.sign(normal[0]), 0] : [0, Math.sign(normal[1])];
      const away = clear(half, normal) + 3.6;
      for (const t of [0.5, 0.42, 0.58, 0.34, 0.66]) {
        const [x, y] = add(mid(a, b, t), d, away / Math.abs(normal[steep ? 0 : 1]));
        spots.push({ x, y, cost: away + extra + 6 + Math.abs(t - 0.5) * dist(a, b) * 0.6 });
      }
    }
    return spots;
  };
  // Where each 직선 goes on past its two ends
  const ahead = lines
    .filter(({ dashed }) => !dashed)
    .flatMap(({ a, b }): [Vec, Vec][] => [
      [a, add(a, toward(b, a), 1000)],
      [b, add(b, toward(a, b), 1000)],
    ]);
  for (const { text, textAt: given, a, b } of order === 'reversed' ? lines.toReversed() : lines) {
    if (!text) continue;
    const textAt = given ?? (/[\d?]/.test(text) ? 'middle' : 'end');
    const u = toward(a, b);
    const normal: Vec = u[0] > 0 || (u[0] === 0 && u[1] < 0) ? [-u[1], u[0]] : [u[1], -u[0]];
    const back: Vec = [-normal[0], -normal[1]];
    if (textAt === 'middle') {
      const spotsFor = (half: Vec) => {
        const spots = beside(a, b, half, [
          [normal, 0],
          [back, 0.5],
        ]);
        // Only where enough of the line is left to see on both sides of the text
        const hidden = Math.min((half[0] + 2) / Math.abs(u[0]), (half[1] + 2) / Math.abs(u[1]));
        const length = dist(a, b);
        for (const t of [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7]) {
          if (Math.min(t, 1 - t) * length < hidden + 6) continue;
          const [x, y] = mid(a, b, t);
          spots.push({ x, y, cost: 60 + Math.abs(t - 0.5) * length, over: true });
        }
        return spots;
      };
      put(text, spotsFor, { own: [a, b] });
      continue;
    }
    const spotsFor = (half: Vec) => {
      const spots: Spot[] = [];
      for (const [end, d, extra] of [
        [b, u, 0],
        [a, [-u[0], -u[1]], 12],
      ] as [Vec, Vec, number][])
        for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5])
          for (let t = 4 + Math.min(...half); t < 40; t += 1.5) {
            const [x, y] = add(end, polar(angleOf(d) + turn), t);
            spots.push({ x, y, cost: t + Math.abs(turn) * 10 + extra });
          }
      return spots;
    };
    // With textAt it is the name of a point, where other lines may end as well
    put(
      text,
      spotsFor,
      given ? {} : { own: [a, b], ahead: ahead.filter((r) => !inLine([a, b], r)) },
    );
  }
  const middleOfAll: Vec = [
    points.reduce((sum, p) => sum + p[0], 0) / n,
    points.reduce((sum, p) => sum + p[1], 0) / n,
  ];
  outline.forEach(([a, b], i) => {
    const text = sides[i];
    if (!text) return;
    const u = toward(a, b);
    const left: Vec = [u[1], -u[0]];
    const right: Vec = [-u[1], u[0]];
    const m = mid(a, b);
    const outside = open
      ? (m[0] - middleOfAll[0]) * left[0] + (m[1] - middleOfAll[1]) * left[1] >= 0
      : isClockwise(points);
    put(
      text,
      (half) =>
        beside(
          a,
          b,
          half,
          outside
            ? [
                [left, 0],
                [right, 30],
              ]
            : [
                [right, 0],
                [left, 30],
              ],
        ),
      { own: [a, b] },
    );
  });
  if (order !== 'names') named.forEach(writeName);

  // No room between the sides: outside where everything else left some, with a thin line to the arc
  for (const { text, at, radius, middle } of squeezed) {
    const leader = add(at, polar(middle), radius);
    const spotsFor = () => {
      const spots: Spot[] = [];
      for (let turn = 0; turn < 6.2; turn += 0.15) {
        // Running along the arc the line would look like a part of it
        const along = Math.abs(Math.sin(turn)) * 8;
        for (let t = 14; t < 90; t += 2) {
          const [x, y] = add(leader, polar(middle + turn), t);
          spots.push({ x, y, cost: t + dist([x, y], at) * 0.5 + along + beyond(x), leader });
        }
      }
      return spots;
    };
    put(text, spotsFor, { corner: at });
  }

  // Whole squares around the shape and its labels
  const every = [...shape.points, ...(shape.lines ?? []).flatMap((l) => [l.from, l.to])];
  const range = (axis: 0 | 1): Vec => {
    const drawn = every.map((p) => p[axis]);
    const written = boxes.flatMap((b) =>
      (axis ? [-b.y0, -b.y1] : [b.x0, b.x1]).map((v) => v / scale),
    );
    return [
      Math.floor(Math.min(...drawn.map((v) => v - 0.5), ...written)),
      Math.ceil(Math.max(...drawn.map((v) => v + 0.5), ...written)),
    ];
  };
  const squares = grid ? { x: range(0), y: range(1), scale } : undefined;

  const box: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const include = (b: Box) => {
    box.x0 = Math.min(box.x0, b.x0);
    box.y0 = Math.min(box.y0, b.y0);
    box.x1 = Math.max(box.x1, b.x1);
    box.y1 = Math.max(box.y1, b.y1);
  };
  for (const { points: p, width } of strokes)
    for (const [x, y] of p) include(boxAround(x, y, [width / 2, width / 2]));
  // The extent of the drawing itself, which a title is centered under
  const body = { ...box };
  if (squares) {
    const [low, high] = [flip([squares.x[0], squares.y[0]]), flip([squares.x[1], squares.y[1]])];
    include({ x0: low[0], y0: high[1], x1: high[0], y1: low[1] });
  }
  for (const b of boxes) include(b);
  if (shape.title) {
    const half = halfSize(shape.title, 14);
    const at: Vec = [(body.x0 + body.x1) / 2, box.y1 + 7 + half[1]];
    labels.push({ text: shape.title, x: at[0], y: at[1], size: 14, color: '#475569' });
    include(boxAround(at[0], at[1], half));
  }

  return {
    shape,
    points,
    outline,
    diagonals,
    lines,
    marks,
    leaders,
    covers,
    labels,
    squares,
    scaleOf,
    rays,
    body,
    box,
    clashes,
  };
}
type Layout = ReturnType<typeof place>;

// Body, ticks and both rings of numbers of a 각도기 whose 0° lies on the side to the next corner
function protractor(center: Vec, { start, sweep }: { start: number; sweep: number }) {
  // It is turned but never mirrored: with the angle opening to the right of the side, that side lies on the left half
  const right = sweep < 0 ? start : start + Math.PI;
  const at = (degree: number, r: number) => add(center, polar(right - (degree * Math.PI) / 180), r);
  const down = polar(right + Math.PI / 2);
  const ring = (r: number, inner: boolean) =>
    Array.from({ length: 19 }, (_, i) => {
      const [x, y] = at(i * 10, r);
      const text = String(inner ? i * 10 : 180 - i * 10);
      const room = r * (Math.PI / 18) - 1.6;
      return {
        text,
        x,
        y,
        inner,
        turn: ((right - (i * Math.PI) / 18) * 180) / Math.PI + 90,
        // Like on a real one, the numbers are narrow enough to stand every 10°
        width: textWidth(text, TICK_FONT) > room ? room : undefined,
      };
    });
  return {
    center,
    body: [
      ...arcPoints(center, EDGE, right, -Math.PI),
      add(at(180, EDGE), down, STRIP),
      add(at(0, EDGE), down, STRIP),
      at(0, EDGE),
    ],
    ticks: Array.from({ length: 181 }, (_, degree) => {
      const length = degree % 10 === 0 ? 7.5 : degree % 5 === 0 ? 5.5 : 3;
      return { degree, a: at(degree, EDGE), b: at(degree, EDGE - length) };
    }),
    numbers: [...ring(OUTER, false), ...ring(INNER, true)],
  };
}

const size = ({ x0, y0, x1, y1 }: Box): Vec => [x1 - x0 + PAD * 2, y1 - y0 + PAD * 2];

// Every shape with its labels at the largest scale that fits in the cell. Nothing when the labels would take
// up more of the cell than the shapes, unless it is the last one to try.
function fitCell(shapes: FigureShape[], grid: boolean, font: number, [w, h]: Vec, last: boolean) {
  const spans = shapes.map((shape) => {
    const all = [...shape.points, ...(shape.lines ?? []).flatMap((l) => [l.from, l.to])];
    return ([0, 1] as const).map(
      (axis) => Math.max(...all.map((p) => p[axis])) - Math.min(...all.map((p) => p[axis])),
    );
  });
  const bare = Math.min(...spans.map(([sw, sh]) => Math.min(w / (sw || 1e-6), h / (sh || 1e-6))));
  let scale = bare;
  for (let i = 0; ; i++) {
    const placed = shapes.map((shape) => layout(shape, scale, font, grid));
    const fits = placed.every(({ box }) => size(box)[0] <= w && size(box)[1] <= h);
    // Angles under a 각도기 have one size only
    if (fits || shapes.every(isFan) || i > 30) return placed;
    // What the labels take up hardly changes with the scale, so the rest is left for the shape
    const next = placed.map(({ box }, k) => {
      const [bw, bh] = size(box);
      const [sw, sh] = spans[k].map((s) => s * scale || 1e-6);
      return Math.min((w - (bw - sw)) / sw, (h - (bh - sh)) / sh);
    });
    scale *= Math.min(0.98, Math.max(0.6, Math.min(...next)));
    if (!last && scale < bare / 2) return undefined;
  }
}

function arrange(shapes: FigureShape[], grid: boolean, fit?: [Vec, Vec]): Layout[] {
  const font = shapes.length > 1 ? 13 : 14;
  if (fit) {
    const [w, h] = [Math.abs(fit[1][0] - fit[0][0]), Math.abs(fit[1][1] - fit[0][1])];
    const scale = Math.min((FULL - PAD * 2) / w, 170 / h);
    const [x, y] = [
      Math.min(fit[0][0], fit[1][0]) * scale,
      -Math.max(fit[0][1], fit[1][1]) * scale,
    ];
    const box = { x0: x, y0: y, x1: x + w * scale, y1: y + h * scale };
    return shapes.map((shape) => ({ ...layout(shape, scale, font, grid), box }));
  }
  const cells = shapes.some((shape) => shape.protractor !== undefined)
    ? ([[FULL, 190]] as Vec[])
    : CELLS[shapes.length === 1 ? 'one' : shapes.length === 2 ? 'two' : 'many'];
  let best: { placed: Layout[]; clashes: number } | undefined;
  for (const cell of cells) {
    const placed = fitCell(shapes, grid, font, cell, cell === cells.at(-1));
    if (!placed) continue;
    const clashes = placed.reduce((sum, l) => sum + l.clashes, 0);
    if (!best || clashes < best.clashes) best = { placed, clashes };
    if (!clashes) break;
  }
  return best?.placed ?? [];
}

// The scale for a tablet: the largest one of all the ways to break the shapes into rows. Four shapes make
// one row or two pairs, never three and one.
function tabletUnit(sizes: Vec[]) {
  const n = sizes.length;
  const ways = Array.from({ length: n }, (_, i) => n - i)
    .filter((perRow) => n !== 4 || perRow !== 3)
    .map((perRow) => {
      const rows = Array.from({ length: Math.ceil(n / perRow) }, (_, i) =>
        sizes.slice(i * perRow, (i + 1) * perRow),
      );
      const width = Math.max(
        FULL,
        ...rows.map((row) => row.reduce((sum, [w]) => sum + w + GAP, 1 - GAP)),
      );
      const height = rows.reduce((sum, row) => sum + Math.max(...row.map(([, h]) => h)), 0);
      const free = TABLET_HEIGHT - GAP * 1.5 * (rows.length - 1);
      return `min(100cqw / ${px(width)}, ${px(Math.min(TABLET_SCALE, free / height))}px)`;
    });
  return `max(1px, ${ways.join(', ')})`;
}

const spoken = (text: string) => (text === '?' ? '모르는 값' : text);

// A side drawn there and back, as between two angles side by side, counts once
const pathSides = (points: Vec[]) =>
  new Set(points.slice(1).map((p, i) => [p, points[i]].map(String).toSorted().join('|'))).size;

const OUTLINE = new Set(['points', 'open', 'title']);
// Nothing is named, measured or marked: only an outline and the title under it
const isBare = (shape: FigureShape) =>
  Object.entries(shape).every(
    ([key, mark]) => OUTLINE.has(key) || mark === undefined || mark.length === 0,
  );
// Bare outlines, some open and some closed, are shown to be told apart, as in "which of these is a 다각형".
// There all are drawn and described alike: a fill or a word that only the closed ones get would be the answer.
const toTellApart = (shapes: FigureShape[]) =>
  shapes.every(isBare) && shapes.some(({ open }) => open) && shapes.some(({ open }) => !open);

// What the picture shows. The name of the shape can be the answer, so it stays out.
function describe(shape: FigureShape, grid: boolean, alike: boolean) {
  const { points, open, sides = [], angles = [], lines = [] } = shape;
  const n = points.length;
  const names = [...(shape.names ?? '')];
  const name = (...corners: number[]) => {
    const letters = corners.map((i) => names[(i + n) % n]);
    return letters.every(Boolean) ? ` ${letters.join('')}` : '';
  };
  const side = (i: number) => `변${name(i, i + 1)}`;
  const angle = (i: number) => `각${name(i - 1, i, i + 1)}`;
  // A point in the middle of a straight side, as where two shapes are joined, is no corner
  const isCorner = points.map(
    (_, i) => !open && Math.abs(Math.abs(cornerAngle(points, i, false).sweep) - Math.PI) > 0.01,
  );
  const namesOf = (corners: boolean) =>
    [...new Set(names.filter((_, i) => isCorner[i] === corners))].join(', ');
  const parts = [
    n > 0 &&
      (alike
        ? `선분 ${pathSides(open ? points : [...points, points[0]])}개로 그린 도형`
        : open
          ? n === 3
            ? '두 변이 만나 이루는 각'
            : `곧은 선 ${pathSides(points)}개`
          : shape.asksSides
            ? '변의 수를 세어 볼 도형'
            : `변이 ${isCorner.filter(Boolean).length}개인 도형`),
    grid && '모눈 위에 그린 그림',
    namesOf(true) && `꼭짓점 ${namesOf(true)}`,
    namesOf(false) && `점 ${namesOf(false)}`,
    ...sides.map((text, i) => text && `${side(i)} ${spoken(text)}`),
    ...angles.map((text, i) => text && `${angle(i)} ${spoken(text)}`),
    ...(shape.rightAngles ?? []).map((i) => `${angle(i)} 직각 표시`),
    ...(shape.equalSides ?? []).map(
      (group) =>
        `길이가 같다는 표시가 있는 ${names.length ? group.map(side).join(', ') : `변 ${group.length}개`}`,
    ),
    ...(shape.diagonals ?? []).map(([a, b]) => `대각선${name(a, b)}`),
    ...(shape.dots ?? []).map((dot) => `점 ${dot.name}`),
    ...lines.map(({ text, textAt, dashed }) => {
      const kind = dashed ? '점선' : '선';
      // With textAt it is the name of the point where the line ends
      if (text && textAt === 'end') return `점 ${text}까지 그은 ${kind}`;
      return `${kind}${text ? ` ${spoken(text)}` : ''}`;
    }),
    shape.rightMarks?.length && `두 선이 만나는 곳의 직각 표시 ${shape.rightMarks.length}개`,
    shape.protractor !== undefined && `각도기의 0°를 ${side(shape.protractor)}에 맞춤`,
  ].filter(Boolean);
  return `${shape.title ? `${shape.title}: ` : ''}${parts.join(', ')}`;
}

const measure = { stroke: MARK, strokeWidth: 2, strokeDasharray: '4 3' } as const;
const drawn = {
  stroke: SIDE,
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function Protractor({
  center,
  body,
  ticks,
  numbers,
  rays,
}: NonNullable<Layout['scaleOf']> & Pick<Layout, 'rays'>) {
  return (
    <>
      <polygon
        points={path(body)}
        fill="#f8fafc"
        fillOpacity="0.8"
        stroke="#64748b"
        strokeWidth="1.5"
      />
      {ticks.map(({ degree, a, b }) => (
        <line
          key={degree}
          {...line(a, b)}
          stroke="#64748b"
          strokeWidth={degree % 5 === 0 ? 1 : 0.5}
        />
      ))}
      {rays.map(({ from, end, tip }, i) => {
        const u = toward(from, tip);
        return (
          <g key={i}>
            {!same(end, tip) && (
              <line {...line(end, tip)} stroke={SIDE} strokeWidth="1.5" strokeDasharray="3 2" />
            )}
            <line {...line(from, end)} {...drawn} strokeWidth="2.5" />
            {/* Pale where it passes the numbers, so they stay readable on top of it */}
            <line
              {...line(add(from, u, INNER - 7), add(from, u, OUTER + 6))}
              stroke="#ddd6fe"
              strokeWidth="3.5"
            />
          </g>
        );
      })}
      <circle cx={px(center[0])} cy={px(center[1])} r="2.5" fill="#64748b" />
      {numbers.map(({ text, x, y, turn, inner, width }) => (
        <text
          key={`${inner}-${text}`}
          transform={`translate(${px(x)} ${px(y)}) rotate(${px(turn)})`}
          y={px(TICK_FONT * 0.36)}
          fontSize={TICK_FONT}
          fontWeight="600"
          fill={inner ? '#0e7490' : '#334155'}
          textAnchor="middle"
          textLength={width && px(width)}
          lengthAdjust={width && 'spacingAndGlyphs'}
        >
          {text}
        </text>
      ))}
    </>
  );
}

function Shape({
  shape,
  points,
  outline,
  diagonals,
  lines,
  marks,
  leaders,
  covers,
  labels,
  squares,
  scaleOf,
  rays,
  filled,
}: Layout & { filled: boolean }) {
  const span = ([from, to]: Vec) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <>
      {filled && !shape.open && points.length > 0 && (
        <polygon points={path(points)} fill="#ede9fe" />
      )}
      {/* On top of the fill, so the squares inside the shape can be counted too */}
      {squares && (
        <path
          d={[
            ...span(squares.x).map(
              (x) =>
                `M${px(x * squares.scale)} ${px(-squares.y[0] * squares.scale)}V${px(-squares.y[1] * squares.scale)}`,
            ),
            ...span(squares.y).map(
              (y) =>
                `M${px(squares.x[0] * squares.scale)} ${px(-y * squares.scale)}H${px(squares.x[1] * squares.scale)}`,
            ),
          ].join('')}
          stroke="#7c8799"
          fill="none"
        />
      )}
      {diagonals.map(([a, b], i) => (
        <line key={i} {...line(a, b)} stroke={MARK} strokeWidth="2" />
      ))}
      {lines.map(({ a, b, dashed }, i) => (
        <line key={i} {...line(a, b)} {...(dashed ? measure : drawn)} />
      ))}
      {shape.open
        ? outline.map(([a, b], i) => <line key={i} {...line(a, b)} {...drawn} />)
        : points.length > 0 && <polygon points={path(points)} {...drawn} fill="none" />}
      {covers.map(({ x0, y0, x1, y1, inside }, i) => (
        <rect
          key={i}
          x={px(x0)}
          y={px(y0)}
          width={px(x1 - x0)}
          height={px(y1 - y0)}
          fill={inside && filled ? '#ede9fe' : 'var(--color-white)'}
        />
      ))}
      {scaleOf && <Protractor {...scaleOf} rays={rays} />}
      {marks.map((m, i) => (
        <polyline key={i} points={path(m)} fill="none" stroke={MARK} strokeWidth="2" />
      ))}
      {leaders.map(([a, b], i) => (
        <line key={i} {...line(a, b)} stroke={MARK} />
      ))}
      {labels.map(({ text, x, y, size: fontSize, color }, i) => (
        <text
          key={i}
          x={px(x)}
          // Digits are about 0.72em tall, so this puts their middle on y in every browser
          y={px(y + fontSize * 0.36)}
          fill={color}
          fontSize={fontSize}
          fontWeight="700"
          textAnchor="middle"
          paintOrder="stroke"
          stroke="white"
          strokeWidth="4"
          strokeLinejoin="round"
        >
          {text}
        </text>
      ))}
    </>
  );
}

export function FigureDiagram({ shapes, grid = false, fit }: Props) {
  const placed = useMemo(() => arrange(shapes, grid, fit), [shapes, grid, fit]);
  const alike = toTellApart(shapes);
  const sizes = placed.map(({ box }) => size(box));
  // All in one row when that needs no shrinking; otherwise they wrap at the smallest readable size
  const row = Math.max(
    FULL,
    sizes.reduce((sum, [w]) => sum + w + GAP, 1 - GAP),
  );
  // Four shapes wrap as two and two, never as three and one
  const pairs =
    placed.length === 4 ? [placed.slice(0, 2), placed.slice(2)] : placed.map((l) => [l]);
  const rows = 'flex flex-wrap items-end justify-center';
  const gap = { gap: `${GAP * 1.5}px ${GAP}px` };
  const units = {
    '--unit': `clamp(1px, 100cqw / ${px(row)}, 1.5px)`,
    '--tablet-unit': tabletUnit(sizes),
  } as CSSProperties;

  return (
    <div
      className={`mx-auto w-full rounded-xl border border-slate-200 bg-white p-2 ${
        shapes.length > 1 ? 'max-w-3xl' : 'max-w-xs tablet:max-w-md'
      }`}
    >
      <div className="@container">
        <div
          className={`${rows} [--scale:var(--unit)] tablet:[--scale:var(--tablet-unit)]`}
          style={{ ...gap, ...units }}
        >
          {pairs.map((pair, p) => (
            <div key={p} className={rows} style={gap}>
              {pair.map((item, i) => {
                const [w, h] = size(item.box);
                return (
                  <svg
                    key={i}
                    viewBox={[item.box.x0 - PAD, item.box.y0 - PAD, w, h].map(px).join(' ')}
                    role="img"
                    aria-label={describe(item.shape, grid, alike)}
                    className="h-auto max-w-full overflow-visible"
                    style={{ width: `calc(${px(w)} * var(--scale))` }}
                  >
                    <Shape {...item} filled={!alike} />
                  </svg>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
