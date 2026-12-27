import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProblemDiagram } from '../../components/Quiz/ProblemDiagram';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { checkAnswer, formatAnswer } from '../answer';
import { josa } from '../mathHelpers';
import { importLabs } from '../testHelpers';
import { generateVolumeProblem } from './volume';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const RUNS = 1500;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '쌓기나무로 부피 구하기',
    '직육면체의 부피',
    '정육면체의 부피',
    '밑면의 넓이와 높이로 부피 구하기',
    '부피의 단위 m³',
    '직육면체의 겉넓이',
    '정육면체의 겉넓이',
  ],
  medium: [
    '직육면체의 부피',
    '정육면체의 부피',
    '부피로 높이 구하기',
    '두 직육면체의 부피 비교',
    'm³와 cm³의 관계',
    '1m³를 채우는 정육면체',
    '직육면체의 겉넓이',
    '정육면체의 겉넓이',
    '전개도로 겉넓이 구하기',
  ],
  hard: [
    '부피가 같은 직육면체의 높이',
    '상자에 넣을 수 있는 정육면체의 수',
    'm로 잰 상자에 넣을 수 있는 정육면체의 수',
    '잘라 만든 가장 큰 정육면체의 부피',
    '단위를 m로 바꾸어 부피 구하기',
    '모서리를 늘린 직육면체의 부피',
    '모서리를 늘린 직육면체의 겉넓이',
    '전개도로 겉넓이 구하기',
    '전개도에서 옆면의 넓이',
    '겉넓이로 한 면의 넓이 구하기',
    '겉넓이로 한 모서리 구하기',
  ],
};
// The only type that has to show a number over 200
const UNIT_SUBTOPIC = 'm³와 cm³의 관계';

type Visual<K extends ProblemVisual['kind']> = Extract<ProblemVisual, { kind: K }>;
const numbers = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

// Counts the six faces one by one instead of using "three faces × 2"
const surface = (a: number, b: number, c: number) => a * b + a * b + b * c + b * c + a * c + a * c;
// Counts unit cubes one by one instead of multiplying
function count(a: number, b: number, c: number) {
  let n = 0;
  for (let x = 0; x < a; x++) for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) n++;
  return n;
}
// The whole number whose square or cube is n, found by trying
function root(n: number, power: 2 | 3) {
  const edge = Array.from({ length: 20 }, (_, i) => i + 1).find((e) => e ** power === n);
  if (!edge) throw new Error(`${n} is not a power of ${power}`);
  return edge;
}

// The answer worked out again from the question and the picture only
function solve({ question, subtopic, visual }: Problem): number {
  const n = numbers(question.replace(/(cm|m)[²³]/g, '$1'));
  switch (subtopic) {
    case '쌓기나무로 부피 구하기': {
      const total = (visual as Visual<'block-stack'>).heights.flat().reduce((x, y) => x + y, 0);
      if (question.includes('층으로')) expect(n[1] * n[2]).toBe(total);
      return total;
    }
    case '직육면체의 부피':
      return count(n[0], n[1], n[2]);
    case '정육면체의 부피':
      return question.startsWith('부피가') ? root(n[0], 3) : count(n[0], n[0], n[0]);
    case '밑면의 넓이와 높이로 부피 구하기':
      return n[0] * n[1];
    case '부피의 단위 m³':
      return question.includes('쌓았어요') ? count(n[1], n[2], n[3]) : count(n[0], n[1], n[2]);
    case '직육면체의 겉넓이':
      return surface(n[0], n[1], n[2]);
    case '정육면체의 겉넓이':
      return surface(n[0], n[0], n[0]);
    case '부피로 높이 구하기':
      return n[2] / n[0] / n[1];
    case '두 직육면체의 부피 비교':
      return Math.abs(count(n[0], n[1], n[2]) - count(n[3], n[4], n[5]));
    case UNIT_SUBTOPIC:
      expect(n[0]).toBe(100);
      return n[2] / (n[0] * n[0] * n[0]);
    case '1m³를 채우는 정육면체':
      return 100 / n[0];
    case '부피가 같은 직육면체의 높이':
      return count(n[0], n[1], n[2]) / n[3] / n[4];
    case '상자에 넣을 수 있는 정육면체의 수':
      // Volume of the box over the volume of one cube
      for (const edge of n.slice(0, 3)) expect(edge % n[3]).toBe(0);
      return (n[0] * n[1] * n[2]) / n[3] ** 3;
    case 'm로 잰 상자에 넣을 수 있는 정육면체의 수': {
      const cube = n.at(-1) ?? 0;
      const [a, b, c] = n.length === 2 ? [n[0], n[0], n[0]] : n;
      expect(100 % cube).toBe(0);
      return (a * b * c * 1000000) / cube ** 3;
    }
    case '잘라 만든 가장 큰 정육면체의 부피': {
      const fits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((e) =>
        n.slice(0, 3).every((edge) => e <= edge),
      );
      return Math.max(...fits) ** 3;
    }
    case '단위를 m로 바꾸어 부피 구하기': {
      const edges = [...question.matchAll(/(?:가로|세로|높이) (\d+)(cm|m)/g)].map(
        ([, value, unit]) => (unit === 'cm' ? Number(value) / 100 : Number(value)),
      );
      expect(question.match(/\dcm/g)).toHaveLength(1);
      return count(edges[0], edges[1], edges[2]);
    }
    case '모서리를 늘린 직육면체의 부피':
    case '모서리를 늘린 직육면체의 겉넓이': {
      const box = n.slice(0, 3);
      const names = ['가로', '세로', '높이'];
      const change = question.split('직육면체의 ')[1];
      const larger = box.map((edge, i) => {
        if (change.startsWith('모든')) return edge * n[3];
        if (change.includes('각각')) return change.includes(names[i]) ? edge * n[3] : edge;
        return edge * Number(change.match(new RegExp(`${names[i]}를 (\\d)배`))?.[1] ?? 1);
      });
      expect(larger).not.toEqual(box);
      const size = subtopic.endsWith('부피') ? count : surface;
      return size(larger[0], larger[1], larger[2]) / size(box[0], box[1], box[2]);
    }
    case '전개도로 겉넓이 구하기': {
      const drawn = (visual as Visual<'cuboid-net'>).size;
      if (question.startsWith('그림은')) {
        expect(drawn).toEqual([n[0], n[1], n[2]]);
        return surface(n[0], n[1], n[2]);
      }
      // "옆면 4개의 넓이의 합은 108cm²": the 4 is a count of faces
      const [bottom, , side] = n;
      expect(bottom * 2 + side).toBe(surface(...drawn));
      return bottom + bottom + side;
    }
    case '전개도에서 옆면의 넓이':
      expect((visual as Visual<'cuboid-net'>).size).toEqual([n[0], n[1], n[2]]);
      return n[0] * n[2] + n[1] * n[2] + n[0] * n[2] + n[1] * n[2];
    case '겉넓이로 한 면의 넓이 구하기': {
      if (question.includes('정육면체')) return n[0] / 6;
      const [a, b, c] = (visual as Visual<'cuboid'>).size;
      // 색칠한 면 is the top, and the two given areas belong to the other two visible faces
      expect((visual as Visual<'cuboid'>).highlight).toBe('top');
      expect([n[0], n[1], n[2]]).toEqual([surface(a, b, c), a * c, b * c]);
      return (n[0] - n[1] * 2 - n[2] * 2) / 2;
    }
    case '겉넓이로 한 모서리 구하기':
      return root(n[0] / 6, 2);
  }
  throw new Error(`unknown subtopic: ${subtopic}`);
}

test.each(DIFFICULTIES)('%s problems match an independent calculation', (difficulty) => {
  const seen = new Set<string>();
  for (let i = 0; i < RUNS; i++) {
    const p = generateVolumeProblem(difficulty);
    seen.add(p.subtopic);
    const answer = p.correctAnswer as number;
    expect(p.topicId).toBe('volume');
    expect(p.answerType).toBe('number');
    expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
    expect(p.question).not.toContain('\n');
    expect(Number.isInteger(answer) && answer > 0).toBe(true);
    expect(checkAnswer(p, formatAnswer(p))).toBe('correct');
    if (solve(p) !== answer) throw new Error(`${p.subtopic}: ${answer} for "${p.question}"`);

    const largest = Math.max(answer, ...numbers(p.question));
    expect(largest).toBeLessThanOrEqual(p.subtopic === UNIT_SUBTOPIC ? 9000000 : 200);

    // The unit asked for fits what is asked
    const unit = p.question.match(/몇 (cm³|cm²|cm|m³|배|개)[^몇]*$/)?.[1] ?? '';
    const last = p.explanations.at(-1)?.content ?? '';
    expect(last).toContain(`${answer}${unit}`);
    expect(p.hint).not.toContain(`${answer}${unit}`);
    expect(p.explanations.map((e) => e.title.slice(0, 5))).toEqual(
      p.explanations.map((_, k) => `${k + 1}단계: `),
    );
  }
  expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
});

test('pictures carry the numbers of the question and mark the asked length', () => {
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateVolumeProblem(difficulty);
      const { visual, question, subtopic } = p;
      // Two boxes at once have no picture
      expect(visual === undefined).toBe(subtopic === '두 직육면체의 부피 비교');
      if (visual?.kind === 'block-stack') {
        // A full box: every cell is as tall as the others
        expect(new Set(visual.heights.flat()).size).toBe(1);
        expect(visual.views).toEqual(['iso']);
        if (question.includes('줄')) {
          const [, a, b, c] = numbers(question);
          expect([visual.heights[0].length, visual.heights.length, visual.heights[0][0]]).toEqual([
            a,
            b,
            c,
          ]);
        }
        continue;
      }
      if (visual?.kind !== 'cuboid' && visual?.kind !== 'cuboid-net') continue;
      const names = { width: '가로', depth: '세로', height: '높이' };
      for (const [key, label] of Object.entries(visual.labels ?? {})) {
        expect(label).toMatch(/^(\?|\d+(cm|m))$/);
        const name = names[key as keyof typeof names];
        if (label === '?') {
          expect(question).toMatch(
            visual.size[0] === visual.size[2] ? /모서리는|높이는/ : /높이는/,
          );
          const drawn = visual.size[['width', 'depth', 'height'].indexOf(key)];
          expect(drawn).toBe(p.correctAnswer as number);
        } else if (question.includes(`${name} `) || question.includes(`${name}가 `)) {
          expect(question).toMatch(new RegExp(`${name}가? ${label}`));
        } else {
          expect(question).toContain(label);
        }
      }
      expect(question.includes('색칠한')).toBe('highlight' in visual);
      // A box with three equal edges is called a cube
      const cube = new Set(visual.size).size === 1;
      expect(/^(?!.*직육면체).*정육면체/.test(question)).toBe(cube);
    }
  }
});

test('wording and arithmetic in explanations are right', () => {
  const particle = /(\d+)(과|와|을|를|이|가|은|는|으로|로)(?=[\s,.!?:)]|$)/g;
  const consonant = { 와: '과', 를: '을', 가: '이', 는: '은', 로: '으로' } as Record<
    string,
    string
  >;
  let sums = 0;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateVolumeProblem(difficulty);
      const texts = [p.question, p.hint, ...p.explanations.map((e) => e.content)];
      expect(texts.join(' ')).not.toMatch(/역수|거꾸로 나눗셈|GCD|LCM|\[/);
      // Things with a familiar size look wrong with random edges, such as a pencil case 8cm deep
      expect(p.question).not.toContain('필통');
      for (const text of texts) {
        for (const [, value, word] of text.matchAll(particle)) {
          const form = (consonant[word] ?? word) as Parameters<typeof josa>[1];
          expect(`${value}${word}`).toBe(josa(value, form));
        }
        // Every "expression = expression = number": all sides have the same value
        for (const [run] of text.matchAll(/[\d+\-×÷() ]*=[\d+\-×÷() =]*/g)) {
          const sides = run
            .split('=')
            .map((side) => side.replaceAll('×', '*').replaceAll('÷', '/').trim())
            .filter((side) => /\d/.test(side));
          const values = sides.map((side) => new Function(`return ${side}`)() as number);
          // "1m = 100cm" and "가로 × 세로 = 6cm²" leave one side only
          if (new Set(values).size > 1) throw new Error(`${p.subtopic}: "${run}" in "${text}"`);
          sums += values.length > 1 ? 1 : 0;
        }
      }
    }
  }
  expect(sums).toBeGreaterThan(RUNS);
});

test('no subtopic takes over a run of back-to-back questions', () => {
  // The same rule as generateProblem: the last 30 questions are skipped
  const key = (p: Problem) => p.question + JSON.stringify(p.visual ?? '');
  for (const difficulty of DIFFICULTIES) {
    const recent: string[] = [];
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      let p = generateVolumeProblem(difficulty);
      for (let k = 0; k < 20 && recent.includes(key(p)); k++) p = generateVolumeProblem(difficulty);
      expect(recent).not.toContain(key(p));
      recent.push(key(p));
      if (recent.length > 30) recent.shift();
      counts[p.subtopic] = (counts[p.subtopic] ?? 0) + 1;
    }
    expect(Math.max(...Object.values(counts)) / 2000).toBeLessThan(0.4);
  }
});

test('a box given in m and cm does not show its volume as one of the edges', () => {
  let seen = 0;
  for (let i = 0; i < RUNS * 2; i++) {
    const p = generateVolumeProblem('hard');
    if (p.subtopic !== '단위를 m로 바꾸어 부피 구하기') continue;
    seen++;
    const edges = [...p.question.matchAll(/(?:가로|세로|높이) (\d+)(cm|m)/g)].map(
      ([, value, unit]) => (unit === 'cm' ? Number(value) / 100 : Number(value)),
    );
    // Two edges of 1m leave the third edge as the answer, as in 6m × 1m × 100cm
    expect(edges.filter((edge) => edge === 1).length).toBeLessThan(2);
    expect(edges).not.toContain(p.correctAnswer as number);
  }
  expect(seen).toBeGreaterThan(100);
});

test('the surface of a box is explained face by face', () => {
  let seen = 0;
  for (const difficulty of ['easy', 'medium'] as const) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateVolumeProblem(difficulty);
      if (p.subtopic !== '직육면체의 겉넓이') continue;
      seen++;
      const [a, b, c] = numbers(p.question);
      const [faces, sum, pairs] = p.explanations.map((e) => e.content);
      // One face on each line, then their sum, then the faces opposite
      expect(faces.split('\n')).toEqual([
        `위(가로 × 세로): ${a} × ${b} = ${a * b}cm²`,
        `앞(가로 × 높이): ${a} × ${c} = ${a * c}cm²`,
        `옆(세로 × 높이): ${b} × ${c} = ${b * c}cm²`,
      ]);
      const three = a * b + a * c + b * c;
      expect(sum).toContain(`${a * b} + ${a * c} + ${b * c} = ${three}cm²`);
      expect(pairs).toContain('합동(모양과 크기가 같음)');
      expect(pairs).toContain(`${three} × 2 = ${p.correctAnswer}cm²`);
    }
  }
  expect(seen).toBeGreaterThan(100);
});

test('explanations say what is worked out and split products that carry', () => {
  let split = 0;
  for (const difficulty of DIFFICULTIES) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateVolumeProblem(difficulty);
      // A hint points at the idea and the first move, not at a formula
      expect(p.hint).not.toMatch(/[=×÷]/);
      expect(p.hint.match(/[.?](?= |$)/g)?.length).toBeLessThanOrEqual(2);
      for (const { content } of p.explanations) {
        const lines = content.split('\n');
        // Words come before the first calculation, and no line runs on
        expect(lines[0]).toMatch(/[가-힣]/);
        expect(content).not.toMatch(/이므로|이며/);
        for (const line of lines) {
          if (line.length > 50)
            throw new Error(`${p.subtopic}: ${line.length} letters in "${line}"`);
        }
        // 24 × 6 carries, so the next line splits it into 20 × 6 and 4 × 6
        for (const [, m, n] of content.matchAll(/(\d{2,}) × (\d) = \d/g)) {
          const [ones, times] = [Number(m) % 10, Number(n)];
          if (times < 3 || ones * times < 10) continue;
          const tens = Number(m) - ones;
          expect(content).toContain(`${tens} × ${n} = ${tens * times}`);
          expect(content).toContain(`${ones} × ${n} = ${ones * times}`);
          split++;
        }
      }
    }
  }
  expect(split).toBeGreaterThan(100);
});

test('steps name the boxes and units they work on', () => {
  const seen = new Set<string>();
  for (const difficulty of ['medium', 'hard'] as const) {
    for (let i = 0; i < RUNS; i++) {
      const p = generateVolumeProblem(difficulty);
      const [first, second] = p.explanations;
      if (p.subtopic === '부피가 같은 직육면체의 높이') {
        // "이 직육면체의 가로" could be either box
        expect(p.question).not.toContain('이 직육면체');
        const clay = p.question.includes('찰흙');
        expect(first.title).toContain(clay ? '처음 찰흙' : '직육면체 가');
        expect(second.title).toContain(clay ? '새 직육면체' : '직육면체 나');
        seen.add(clay ? 'clay' : 'boxes');
      }
      if (p.subtopic === UNIT_SUBTOPIC) {
        expect(first.content).toContain('100 × 100 × 100 = 1000000cm³');
        expect(first.content).toContain('1m³ = 1000000cm³');
        seen.add('unit');
      }
      if (p.subtopic === '정육면체의 부피' && p.question.startsWith('부피가')) {
        // Cubes of 2, 3, ... up to the edge, one on each line
        const edge = p.correctAnswer as number;
        const tried = Array.from({ length: edge - 1 }, (_, k) => k + 2);
        expect(first.content.split('\n').slice(2)).toEqual(
          tried.map((e) => `${e} × ${e} × ${e} = ${e ** 3}`),
        );
        seen.add('cube');
      }
    }
  }
  expect([...seen].sort()).toEqual(['boxes', 'clay', 'cube', 'unit']);
});

// Labels and corner points of a sketch as they are drawn in its 240 × 190 view box
function drawnSketch(visual: Visual<'cuboid'>) {
  const html = renderToStaticMarkup(createElement(ProblemDiagram, { visual }));
  expect(html).toContain('viewBox="0 0 240 190"');
  const labels = [...html.matchAll(/<text ([^>]*)>([^<]+)<\/text>/g)].map(
    ([, attributes, text]) => {
      const value = (name: string) =>
        attributes.match(new RegExp(` ?${name}="([^"]+)"`))?.[1] ?? '';
      // Bold 15px text as measured in Chrome: 200cm is 51.8 wide, 20cm 41.8, 5m 23.5
      const width = [...text].reduce((sum, ch) => sum + ({ m: 13.8, c: 8.6 }[ch] ?? 9.8), 0);
      const share = { start: 0, middle: 0.5, end: 1 }[value('text-anchor')] ?? Number.NaN;
      const left = Number(value('x')) - width * share;
      return { text, left, right: left + width, y: Number(value('y')) };
    },
  );
  return { labels, faces: [...html.matchAll(/<polygon points="([^"]+)"/g)].map((m) => m[1]) };
}
function expectInside(visual: Visual<'cuboid'>) {
  const { labels, faces } = drawnSketch(visual);
  expect(labels).toHaveLength(Object.keys(visual.labels ?? {}).length);
  for (const { text, left, right, y } of labels) {
    if (!(left > -0.1 && right < 240.1 && y > 9 && y < 181)) {
      throw new Error(`"${text}" of ${visual.size.join(' × ')} is cut off: ${left} to ${right}`);
    }
  }
  for (const [x, y] of faces.flatMap((f) => f.split(' ').map((p) => p.split(',').map(Number)))) {
    expect(x > 0 && x < 240 && y > 0 && y < 190).toBe(true);
  }
}

test('edge labels of a sketch are never cut off', () => {
  const edges = [1, 2, 3, 6, 20];
  const texts = ['5m', '20cm', '200cm'];
  for (const a of edges)
    for (const b of edges)
      for (const c of edges)
        for (const width of texts)
          for (const depth of texts)
            for (const height of texts)
              expectInside({ kind: 'cuboid', size: [a, b, c], labels: { width, depth, height } });

  // Each edge of the problems that mix m and cm turns up as the long label
  const long = new Set<string>();
  for (let i = 0; i < RUNS * 2; i++) {
    const { visual } = generateVolumeProblem('hard');
    if (visual?.kind !== 'cuboid') continue;
    expectInside(visual);
    for (const [edge, text] of Object.entries(visual.labels ?? {})) {
      if (/^\d{3}cm$/.test(text)) long.add(edge);
    }
  }
  expect([...long].sort()).toEqual(['depth', 'height', 'width']);
});

test('labels up to two digits leave the sketch where it was', () => {
  const fronts: [Visual<'cuboid'>['size'], string][] = [
    [[16, 4, 12], '50.0,149.7 172.7,149.7 172.7,57.7 50.0,57.7'],
    [[5, 3, 4], '50.0,153.5 165.5,153.5 165.5,61.1 50.0,61.1'],
    [[2, 6, 6], '83.8,160.0 122.2,160.0 122.2,64.0 83.8,64.0'],
  ];
  for (const [size, front] of fronts) {
    const plain = drawnSketch({ kind: 'cuboid', size }).faces;
    const corners = plain[0].split(' ').map((p) => p.split(',').map((n) => Number(n).toFixed(1)));
    expect(corners.join(' ')).toBe(front);
    for (const text of ['?', '5m', '9cm', '20cm']) {
      const labels = { width: text, depth: text, height: text };
      expect(drawnSketch({ kind: 'cuboid', size, labels }).faces).toEqual(plain);
    }
  }
});

// Every straight line of the dashed or the solid paths, as its two ends in a fixed order
function drawnLines(html: string, dashed: boolean): string[] {
  return [...html.matchAll(/<path d="([^"]+)"([^>]*)>/g)]
    .filter(([, , attributes]) => attributes.includes('stroke-dasharray') === dashed)
    .flatMap(([, d]) => d.split('M').filter(Boolean))
    .flatMap((part) => {
      const points = part.replace('Z', '').split('L');
      if (part.endsWith('Z')) points.push(points[0]);
      return points.slice(1).map((point, i) => [points[i], point].sort().join(' to '));
    });
}

test('the lab and its drawings render for every size', async () => {
  const { BoxSketch, PairNet, VolumeLab } = await importLabs(
    () => import('../../components/Lab/VolumeLab'),
  );

  const lab = renderToStaticMarkup(createElement(VolumeLab));
  expect(lab).not.toMatch(/NaN|undefined|Infinity/);
  // 5 × 3 × 4 box, then the 1m³ box filled with 50cm cubes
  for (const text of [
    '5 × 3 × 4 = 60cm³',
    // In two pieces, so a phone breaks the line before the equals sign and not inside the sum
    '<span class="inline-block">(15 + 20 + 12) × 2</span> <span class="inline-block">= 94cm²</span>',
    '15 × 2 + 64 = 94cm²',
    '2 × 2 × 2 = 8개',
    '2m³ = 2000000cm³',
  ]) {
    expect(lab).toContain(text);
  }
  // The ideas of the unit come first, in words a child can read alone
  expect(lab.indexOf('핵심 개념')).toBeGreaterThan(-1);
  expect(lab.indexOf('핵심 개념')).toBeLessThan(lab.indexOf('모서리 길이를 바꿔 보세요'));
  expect(lab).toContain('부피는 1cm³ 쌓기나무가 몇 개 들어가는지를 나타내요.');
  expect(lab).toContain('합동(모양과 크기가 같음)\u2060이라');
  expect(lab).not.toContain('이므로');

  const sizes = [1, 2, 5, 10].flatMap((a) =>
    [1, 5, 10].flatMap((b) => [1, 4, 10].map((c): [number, number, number] => [a, b, c])),
  );
  for (const size of sizes) {
    const labels: [string, string, string] = [`${size[0]}cm`, `${size[1]}cm`, `${size[2]}cm`];
    for (const floors of [1, size[2]]) {
      const html = renderToStaticMarkup(
        createElement(BoxSketch, { size, floors, labels, title: '상자' }),
      );
      expect(html).not.toMatch(/NaN|undefined|Infinity/);
      // A handful of elements however many cubes there are
      expect((html.match(/<path/g) ?? []).length).toBeLessThanOrEqual(5);
      const path = [...html.matchAll(/ d="([^"]+)"/g)].flatMap(
        (m) => m[1].match(/[\d.-]+ [\d.-]+/g) ?? [],
      );
      for (const point of path) {
        const [x, y] = point.split(' ').map(Number);
        expect(x >= 45 && x <= 260 && y >= 8 && y <= 200).toBe(true);
      }
      // A dashed line drawn twice, or over a solid one, does not look dashed
      const empty = drawnLines(html, true);
      expect(empty).toHaveLength(floors < size[2] ? 7 : 0);
      expect(new Set([...empty, ...drawnLines(html, false)]).size).toBe(
        empty.length + new Set(drawnLines(html, false)).size,
      );
    }
    const net = renderToStaticMarkup(createElement(PairNet, { size }));
    const rects = [
      ...net.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g),
    ];
    expect(rects).toHaveLength(6);
    // Drawn to scale: the area of the six faces is the surface of the box
    const unit = Number(rects[0][3]) / size[0];
    const area = rects.reduce((sum, m) => sum + Number(m[3]) * Number(m[4]), 0) / unit ** 2;
    expect(area).toBeCloseTo(surface(...size), 6);
    for (const [, x, y, width, height] of rects.map((m) => [...m].map(Number))) {
      expect(x >= 40 && x + width <= 310 && y >= 0 && y + height <= 215).toBe(true);
    }
    // The faces meet at five dashed folds, and the solid cuts go once around the net
    const folds = drawnLines(net, true);
    const cuts = drawnLines(net, false);
    expect(folds).toHaveLength(5);
    expect(cuts).toHaveLength(12);
    expect(new Set([...folds, ...cuts]).size).toBe(17);
    // A face too thin for its name is still named, beside the net or in the line of text under it
    const names = [...net.matchAll(/>(위|아래|옆|앞|뒤)<\/text>/g)].map((m) => m[1]);
    expect(names).toContain('위');
    expect(names).toContain('아래');
    expect(net.includes('왼쪽부터 옆, 앞, 옆, 뒤')).toBe(names.length < 6);
  }
});
