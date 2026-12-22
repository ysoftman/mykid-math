import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FigureDiagram } from '../../components/Quiz/FigureDiagram';
import type { Difficulty, FigureShape, Problem, ProblemVisual } from '../../types/math';
import { importLabs } from '../testHelpers';
import { generateQuadsProblem } from './quads';

type Vec = [number, number];
type Visual = Extract<ProblemVisual, { kind: 'figure' }>;

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1000;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '수직인 직선 찾기',
    '평행한 직선 찾기',
    '평행선 사이의 거리',
    '그림에서 사각형 찾기',
    '사각형의 변의 길이',
    '마주 보는 각의 크기',
  ],
  medium: [
    '평행한 직선 찾기',
    '서로 수직인 변',
    '서로 평행한 변',
    '세 평행선 사이의 거리',
    '도형에서 평행한 변 사이의 거리',
    '그림에서 사각형 찾기',
    '이웃한 두 각의 크기',
    '네 변의 길이의 합',
    '사각형의 성질',
  ],
  hard: [
    '평행선의 쌍의 수',
    '세 평행선 사이의 거리',
    '도형에서 평행한 변 사이의 거리',
    '합으로 변의 길이 구하기',
    '사다리꼴을 나눈 도형',
    '이어 붙인 도형의 변의 길이',
    '이웃한 두 각의 관계',
    '마름모 안의 삼각형',
    '사각형의 성질',
  ],
};
const CHOICES = ['수직인 직선 찾기', '평행한 직선 찾기', '사각형의 성질'];

const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const dot = (u: Vec, v: Vec) => u[0] * v[0] + u[1] * v[1];
const cross = (u: Vec, v: Vec) => u[0] * v[1] - u[1] * v[0];
const size = (u: Vec) => Math.hypot(...u);
// As the sine or cosine of the angle between the two, so long and short lines count the same
const isParallel = (u: Vec, v: Vec) => Math.abs(cross(u, v)) / (size(u) * size(v)) < 0.002;
const isPerpendicular = (u: Vec, v: Vec) => Math.abs(dot(u, v)) / (size(u) * size(v)) < 0.002;
const degreeBetween = (u: Vec, v: Vec) =>
  (Math.acos(dot(u, v) / (size(u) * size(v))) * 180) / Math.PI;
// The ends of the lowest line that has one of the names
const endsOf = (lines: NonNullable<FigureShape['lines']>, ...names: string[]): [Vec, Vec] => {
  const line = lines.findLast((l) => names.includes(l.text ?? ''));
  return [line?.from ?? [0, 0], line?.to ?? [0, 0]];
};
const pairsOf = <T>(list: T[]) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));

const sidesOf = (points: Vec[]) => points.map((p, i) => minus(points[(i + 1) % points.length], p));

// A picture that can be asked by the names in the question
function read(shape: FigureShape) {
  const at: Record<string, Vec> = {};
  [...(shape.names ?? '')].forEach((name, i) => {
    at[name] = shape.points[i];
  });
  for (const l of shape.lines ?? [])
    if (/^[ㄱ-ㅎ]$/.test(l.text ?? '')) at[l.text as string] = l.to;
  const side = (name: string) => minus(at[name[1]], at[name[0]]);
  const angle = (name: string) =>
    degreeBetween(minus(at[name[0]], at[name[1]]), minus(at[name[2]], at[name[1]]));
  return { at, side, angle, length: (name: string) => size(side(name)) };
}
const lineNamed = (shape: FigureShape, name: string) => {
  const line = shape.lines?.find((l) => l.text === name);
  if (!line) throw new Error(`no line ${name}`);
  return minus(line.to, line.from);
};
// Distance from a point to the line through the two ends
const distanceTo = (p: Vec, [from, to]: [Vec, Vec]) =>
  Math.abs(cross(minus(to, from), minus(p, from))) / size(minus(to, from));

const fits: Record<string, (points: Vec[]) => boolean> = {
  '평행한 변이 한 쌍이라도 있는 사각형': (p) => parallelPairs(p) > 0,
  '평행한 변이 한 쌍도 없는 사각형': (p) => parallelPairs(p) === 0,
  '마주 보는 두 쌍의 변이 서로 평행한 사각형': (p) => parallelPairs(p) === 2,
  '네 변의 길이가 모두 같은 사각형': (p) =>
    sidesOf(p).every((s) => Math.abs(size(s) - size(sidesOf(p)[0])) < 0.01),
  '네 각이 모두 직각인 사각형': (p) =>
    sidesOf(p).every((s, i) => isPerpendicular(s, sidesOf(p)[(i + 1) % 4])),
};
fits['네 변의 길이가 모두 같고 네 각이 모두 직각인 사각형'] = (p) =>
  fits['네 변의 길이가 모두 같은 사각형'](p) && fits['네 각이 모두 직각인 사각형'](p);
const NAMED: Record<string, (points: Vec[]) => boolean> = {
  사다리꼴: fits['평행한 변이 한 쌍이라도 있는 사각형'],
  평행사변형: fits['마주 보는 두 쌍의 변이 서로 평행한 사각형'],
  마름모: fits['네 변의 길이가 모두 같은 사각형'],
  직사각형: fits['네 각이 모두 직각인 사각형'],
  정사각형: fits['네 변의 길이가 모두 같고 네 각이 모두 직각인 사각형'],
};
const parallelPairs = (points: Vec[]) =>
  pairsOf(sidesOf(points)).filter(([a, b]) => isParallel(a, b)).length;

// Whether a sentence of 사각형의 성질 is true of the picture
function holds(claim: string, shape: FigureShape): boolean {
  const { side, angle, length } = read(shape);
  const [a, b] = [...claim.matchAll(/[변각] ([ㄱ-ㅎ]+)/g)].map((m) => m[1]);
  if (claim.includes('평행')) return isParallel(side(a), side(b));
  if (claim.includes('수직')) return isPerpendicular(side(a), side(b));
  if (claim.includes('길이')) return Math.abs(length(a) - length(b)) < 0.01;
  if (claim.includes('합')) return Math.abs(angle(a) + angle(b) - numbers(claim)[0]) < 0.1;
  return Math.abs(angle(a) - angle(b)) < 0.1;
}

const only = <T>(list: T[], is: (item: T) => boolean) => {
  expect(list.filter(is)).toHaveLength(1);
  return list.findIndex(is) + 1;
};

// The answer worked out again from the picture and the words, without the generator's numbers
function solve({ subtopic, question }: Problem, { shapes, grid }: Visual): number {
  const [shape] = shapes;
  const [head, ...choices] = question.split('\n');
  const n = numbers(head);
  const asked = [...head.matchAll(/([변각]|선분) ([ㄱ-ㅎ]{2,3})/g)].map((m) => m[2]).at(-1) ?? '';
  const pic = read(shape);

  switch (subtopic) {
    case '수직인 직선 찾기':
    case '평행한 직선 찾기': {
      const own = lineNamed(shape, '가');
      const is = subtopic.startsWith('수직') ? isPerpendicular : isParallel;
      // Without the grid the right angle has its mark
      expect(Boolean(grid) || shape.rightMarks?.length === 1).toBe(true);
      return only(choices, (c) => is(own, lineNamed(shape, c.at(-1) as string)));
    }
    case '평행선 사이의 거리': {
      const [first, second] = shape.lines ?? [];
      expect(isParallel(minus(first.to, first.from), minus(second.to, second.from))).toBe(true);
      const upright = (shape.lines ?? []).filter(
        (l) => l.dashed && isPerpendicular(minus(l.to, l.from), minus(first.to, first.from)),
      );
      expect(upright).toHaveLength(1);
      expect(shape.rightMarks?.[0].at).toEqual(upright[0].to);
      const answer = numbers(upright[0].text ?? '')[0];
      expect(distanceTo(first.from, [second.from, second.to])).toBeCloseTo(answer, 1);
      return answer;
    }
    case '세 평행선 사이의 거리': {
      const height = Object.fromEntries(
        ['가', '나', '다'].map((name) => {
          const line = shape.lines?.find((l) => l.text === name);
          expect(line?.from[1]).toBe(line?.to[1] as number);
          return [name, line?.from[1] ?? 0];
        }),
      );
      const [a, b] = [...head.matchAll(/직선 ([가-다])[와 ]/g)].slice(-2).map((m) => m[1]);
      // Every distance needed is written on an upright segment, and the one asked for never is
      const upright = (shape.lines ?? []).filter((l) => l.dashed && l.from[0] === l.to[0]);
      expect(upright.length).toBe(2);
      expect(shape.rightMarks).toHaveLength(2);
      const answer = Math.abs(height[a] - height[b]);
      expect(upright.map((l) => l.text)).not.toContain(`${answer}cm`);
      return answer;
    }
    case '도형에서 평행한 변 사이의 거리': {
      const [a, b] = [...head.matchAll(/변 ([ㄱ-ㅎ]{2})/g)].map((m) => m[1]);
      expect(isParallel(pic.side(a), pic.side(b))).toBe(true);
      return distanceTo(pic.at[a[0]], [pic.at[b[0]], pic.at[b[1]]]);
    }
    case '그림에서 사각형 찾기': {
      expect(grid).toBe(true);
      expect(shapes.map((s) => s.title)).toEqual(['①', '②', '③']);
      for (const [x, y] of shapes.flatMap((s) => s.points))
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      const what =
        head
          .match(/중에서 (.+)은 몇 번|중에서 (.+)는 몇 번/)
          ?.slice(1)
          .find(Boolean) ?? '';
      const is = fits[what] ?? NAMED[what];
      return only(shapes, (s) => is(s.points));
    }
    case '사각형의 성질': {
      const kind = head.match(/은 (.+)입니다/)?.[1] ?? '';
      expect(NAMED[kind](shape.points)).toBe(true);
      const wanted = !head.includes('옳지 않은');
      return only(choices, (c) => holds(c, shape) === wanted);
    }
    case '서로 수직인 변': {
      const sides = sidesOf(shape.points);
      const right = pairsOf(sides).filter(([a, b]) => isPerpendicular(a, b));
      // Every right angle is marked, and no two sides apart from each other are perpendicular
      expect(right).toHaveLength(shape.rightAngles?.length ?? 0);
      if (head.includes('몇 쌍')) return right.length;
      const own = pic.side(asked);
      return sides.filter((s) => isPerpendicular(s, own)).length;
    }
    case '서로 평행한 변': {
      expect(grid).toBe(true);
      return parallelPairs(shape.points);
    }
    case '평행선의 쌍의 수': {
      expect(grid).toBe(true);
      const lines = [...'가나다라마'].map((name) => lineNamed(shape, name));
      return pairsOf(lines).filter(([a, b]) => isParallel(a, b)).length;
    }
    case '사각형의 변의 길이':
      return pic.length(asked);
    case '마주 보는 각의 크기':
    case '이웃한 두 각의 크기':
    case '이웃한 두 각의 관계':
    case '마름모 안의 삼각형':
      return pic.angle(asked);
    case '네 변의 길이의 합':
      return n.length === 1 ? n[0] * 4 : n[0] + n[1] + n[0] + n[1];
    case '합으로 변의 길이 구하기':
      if (head.includes('철사')) return n[0] / 4;
      return head.includes('이웃한') ? (n[0] + n[1] + n[0] + n[1]) / 4 : n[0] / 2 - n[1];
    case '사다리꼴을 나눈 도형':
      expect(isParallel(pic.side('ㄱㄴ'), pic.side('ㄹㅁ'))).toBe(true);
      expect(isParallel(pic.side('ㄱㄹ'), pic.side('ㄴㄷ'))).toBe(true);
      return head.includes('합')
        ? pic.length('ㄹㅁ') + pic.length('ㅁㄷ') + pic.length('ㄷㄹ')
        : pic.length('ㅁㄷ');
    case '이어 붙인 도형의 변의 길이': {
      const whole = head.match(/사각형 ([ㄱ-ㅎ]{4})을/)?.[1] ?? '';
      return [0, 1, 2, 3].reduce((sum, i) => sum + pic.length(whole[i] + whole[(i + 1) % 4]), 0);
    }
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

// Every length and angle in the picture is drawn as large as it says
function checkLabels(p: Problem, visual: Visual) {
  let unknown = 0;
  for (const {
    points,
    sides = [],
    angles = [],
    lines = [],
    names = '',
    rightAngles,
  } of visual.shapes) {
    const all = sidesOf(points);
    sides.forEach((text, i) => {
      if (text === '?') unknown++;
      else if (text) expect(size(all[i])).toBeCloseTo(numbers(text)[0], 1);
    });
    angles.forEach((text, i) => {
      if (!text) return;
      const back = all[(i + points.length - 1) % points.length];
      const degree = degreeBetween(all[i], [-back[0], -back[1]]);
      if (text === '?') {
        unknown++;
        expect(degree).toBeCloseTo(Number(p.correctAnswer), 0);
      } else {
        expect(degree).toBeCloseTo(numbers(text)[0], 0);
        expect(p.question).toContain(text);
      }
    });
    for (const l of lines)
      if (/\d/.test(l.text ?? ''))
        expect(size(minus(l.to, l.from))).toBeCloseTo(numbers(l.text ?? '')[0], 1);
    for (const i of rightAngles ?? [])
      expect(isPerpendicular(all[i], all[(i + points.length - 1) % points.length])).toBe(true);
    // Corner names in the question are written in the picture
    const written = names + lines.map((l) => l.text ?? '').join('');
    if (names)
      for (const letter of p.question.match(/[ㄱ-ㅎ]/g) ?? []) expect(written).toContain(letter);
  }
  const asksLabel = /변의 길이$|각의 크기$|두 각의 관계|안의 삼각형|길이 구하기/.test(p.subtopic);
  expect(unknown).toBe(asksLabel && p.subtopic !== '이어 붙인 도형의 변의 길이' ? 1 : 0);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen: Record<string, number> = {};
  const answers: Record<string, Set<number>> = {};
  const kinds = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateQuadsProblem(difficulty);
    const visual = p.visual as Visual;
    const answer = p.correctAnswer as number;
    seen[p.subtopic] = (seen[p.subtopic] ?? 0) + 1;
    answers[p.subtopic] ??= new Set();
    answers[p.subtopic].add(answer);
    kinds.add(p.question + JSON.stringify(visual));

    expect(p.topicId).toBe('quads');
    expect(p.answerType).toBe('number');
    expect(visual.kind).toBe('figure');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(Math.max(answer, ...numbers(p.question))).toBeLessThanOrEqual(180);
    try {
      expect(solve(p, visual)).toBeCloseTo(answer, 1);
      checkLabels(p, visual);
    } catch (error) {
      throw new Error(`${p.subtopic}: ${p.question}\n${JSON.stringify(visual)}\n${error}`);
    }

    // Choices are split over lines, everything else is one line
    const lines = p.question.split('\n').slice(1);
    expect(lines.map((l) => l[0])).toEqual(CHOICES.includes(p.subtopic) ? ['①', '②', '③'] : []);
    expect(new Set(lines).size).toBe(lines.length);

    expect(numbers(p.explanations.at(-1)?.content ?? '')).toContain(answer);
    // The hint gives a rule, never the number asked for
    if (answer > 4) expect(numbers(p.hint)).not.toContain(answer);

    // Words and relations of other grades stay out
    const text = [p.subtopic, p.question, p.hint, ...p.explanations.map((e) => e.content)].join(
      ' ',
    );
    expect(text).not.toMatch(
      /넓이|둘레|동위각|엇각|내각|외각|대각선|밑변|윗변|아랫변|[A-Za-z]{3,}/,
    );
    expect(p.question).not.toMatch(/(이라고|라고) (할|말할) 수 있|인가요\? .*인가요/);
  }
  expect(Object.keys(seen).sort()).toEqual([...SUBTOPICS[difficulty]].sort());
  for (const [subtopic, count] of Object.entries(seen)) {
    expect(count / RUNS).toBeLessThan(0.3);
    if (!answers[subtopic] || answers[subtopic].size < 2)
      throw new Error(`${subtopic}: one answer`);
  }
  expect(kinds.size).toBeGreaterThan(RUNS / 2);
});

test('a length beside a segment between parallel lines is not taken for that of the next one', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateQuadsProblem(difficulty);
      if (!p.subtopic.endsWith('평행선 사이의 거리')) continue;
      const lines = (p.visual as Visual).shapes[0].lines ?? [];
      const [first] = lines;
      const along = minus(first.to, first.from);
      const [width, height] = [size(along), distanceTo(first.from, endsOf(lines, '나', '다'))];
      // Drawn on a phone, the narrowest place, where a length takes about 40 pixels
      const scale = Math.min(175 / width, 160 / height);
      const middles = lines
        .filter((l) => l.dashed)
        .map(({ from, to }) => {
          const middle: Vec = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
          const levels = [from, to].map((q) => distanceTo(q, [first.from, first.to]));
          return {
            top: Math.min(...levels),
            bottom: Math.max(...levels),
            x: dot(minus(middle, first.from), along) / width,
          };
        });
      for (const [a, b] of pairsOf(middles))
        if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.01)
          expect(Math.abs(a.x - b.x) * scale).toBeGreaterThan(55);
      // Between two lines closer than this a length covers its own segment
      const lowest = difficulty === 'hard' ? 32 : 39;
      for (const { top, bottom } of middles) expect((bottom - top) * scale).toBeGreaterThan(lowest);
    }
  }
});

test('every picture draws with its labels apart from each other', () => {
  const counted = new Set<string>();
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < 60; i++) {
      const p = generateQuadsProblem(difficulty);
      const visual = p.visual as Visual;
      const html = renderToStaticMarkup(createElement(FigureDiagram, visual));
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      expect(html.match(/<svg/g)).toHaveLength(visual.shapes.length);
      // The name of a shape is the answer to a picture question, so a screen reader does not say it
      if (p.subtopic === '그림에서 사각형 찾기')
        expect(html).not.toMatch(/사다리꼴|평행사변형|마름모|직사각형|정사각형/);
      counted.add(p.subtopic);
    }
  }
  expect(counted.size).toBeGreaterThan(12);
});

test('the lab renders both activities', async () => {
  const { QuadsLab } = await importLabs(() => import('../../components/Lab/QuadsLab'));
  const html = renderToStaticMarkup(createElement(QuadsLab));
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  for (const word of ['수직', '평행선 사이의 거리', '사다리꼴', '평행사변형', '마름모', '정사각형'])
    expect(html).toContain(word);
  expect(html.match(/type="range"/g)?.length).toBeGreaterThanOrEqual(5);
  for (const [svg] of html.matchAll(/<svg[^>]*>/g)) {
    expect(svg).toContain('role="img"');
    expect(svg).toMatch(/aria-label="[^"]*[가-힣]/);
  }
});
