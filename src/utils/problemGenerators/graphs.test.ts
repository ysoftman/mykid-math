import { expect, test } from 'bun:test';
import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { generateGraphsProblem } from './graphs';

type Graph = Extract<ProblemVisual, { kind: 'ratio-graph' }>;

const RUNS = 600;
const SUBTOPICS: Record<Difficulty, string[]> = {
  easy: [
    '그래프에서 백분율 읽기',
    '가장 많은 항목과 적은 항목',
    '백분율의 합과 차',
    '백분율이 몇 배인지 구하기',
  ],
  medium: [
    '가려진 항목의 백분율',
    '백분율로 항목의 수 구하기',
    '자료를 보고 백분율 구하기',
    '띠그래프에서 길이 구하기',
    '백분율이 몇 배인지 구하기',
  ],
  hard: [
    '전체 수 구하기',
    '가려진 항목의 수 구하기',
    '자료를 보고 백분율 구하기',
    '띠그래프에서 길이 구하기',
  ],
};
const NO_VISUAL = ['자료를 보고 백분율 구하기'];

const group = (text: string, pattern: RegExp) => {
  const m = text.match(pattern);
  if (!m) throw new Error(`${pattern} not in "${text}"`);
  return m.slice(1);
};

// What a child reads off the picture: the caption of each part, with a "?" worked out from the rest
function readGraph(graph: Graph) {
  const read = graph.items.map((i) =>
    i.text === '?' ? null : Number.parseInt(i.text ?? `${i.percent}%`, 10),
  );
  const known = read.reduce<number>((sum, p) => sum + (p ?? 0), 0);
  return new Map(graph.items.map((i, n) => [i.label, read[n] ?? 100 - known]));
}

// The answer worked out again from the question sentence and the picture only
function expected(p: Problem): number {
  const q = p.question;
  if (p.subtopic === '자료를 보고 백분율 구하기') {
    const [total, count] = group(q, /학생 (\d+)명의 .+ 항목이 (\d+)명이었습니다/).map(Number);
    return (count / total) * 100;
  }
  const percents = readGraph(p.visual as Graph);
  const of = (label: string) => {
    const percent = percents.get(label);
    if (percent === undefined) throw new Error(`${label} is not in the graph of "${q}"`);
    return percent;
  };
  switch (p.subtopic) {
    case '그래프에서 백분율 읽기':
    case '가려진 항목의 백분율':
      return of(group(q, /이 (\S+)인 학생은 전체의 몇 %/)[0]);
    case '가장 많은 항목과 적은 항목':
      return (q.includes('가장 많은') ? Math.max : Math.min)(...percents.values());
    case '백분율의 합과 차': {
      if (q.includes('또는')) {
        const [a, b] = group(q, /이 (\S+) 또는 (\S+)인 학생/);
        return of(a) + of(b);
      }
      const [a, b] = group(q, /두 항목 (\S+), (\S+)의 백분율의 차/);
      return Math.abs(of(a) - of(b));
    }
    case '백분율이 몇 배인지 구하기': {
      const [a, b] = group(q, /(\S+)의 백분율은 (\S+)의 백분율의 몇 배/);
      return of(a) / of(b);
    }
    case '백분율로 항목의 수 구하기':
    case '가려진 항목의 수 구하기': {
      const [total, label] = group(q, /모두 (\d+)명일 때 .+이 (\S+)인 학생은 몇 명/);
      return (Number(total) * of(label)) / 100;
    }
    case '전체 수 구하기': {
      const [label, count] = group(q, /이 (\S+)인 학생이 (\d+)명일 때/);
      return (Number(count) / of(label)) * 100;
    }
    case '띠그래프에서 길이 구하기': {
      const [length, label] = group(q, /전체 길이가 (\d+)cm일 때 (\S+) 항목이/);
      return (Number(length) * of(label)) / 100;
    }
  }
  throw new Error(`unknown subtopic ${p.subtopic}`);
}

test.each(['easy', 'medium', 'hard'] as Difficulty[])(
  '%s problems match what the sentence and the graph say',
  (difficulty) => {
    const seen = new Set<string>();
    const graphs = new Set<string>();
    for (let i = 0; i < RUNS; i++) {
      const p = generateGraphsProblem(difficulty);
      seen.add(p.subtopic);
      const answer = p.correctAnswer as number;
      expect(p.topicId).toBe('graphs');
      expect(p.answerType).toBe('number');
      expect(JSON.stringify(p)).not.toMatch(/NaN|undefined|Infinity/);
      expect(p.question).not.toContain('\n');
      expect(Number.isInteger(answer) && answer > 0 && answer <= 200).toBe(true);
      expect(expected(p)).toBeCloseTo(answer, 9);

      if (NO_VISUAL.includes(p.subtopic)) {
        expect(p.visual).toBeUndefined();
        continue;
      }
      const graph = p.visual as Graph;
      expect(graph.kind).toBe('ratio-graph');
      graphs.add(graph.type);
      expect(p.question).toContain(graph.type === 'band' ? '띠그래프' : '원그래프');
      if (p.subtopic === '띠그래프에서 길이 구하기') expect(graph.type).toBe('band');

      // Parts fill exactly 100%, in steps of 5%, and differ so largest and smallest are unique
      const sizes = graph.items.map((item) => item.percent);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(100);
      expect(sizes.every((s) => s >= 5 && s % 5 === 0)).toBe(true);
      expect(new Set(sizes).size).toBe(sizes.length);
      expect(new Set(graph.items.map((item) => item.label)).size).toBe(sizes.length);

      // Only the "가려진" problems hide a caption, and exactly one; no shown caption gives the answer away
      const hidden = graph.items.filter((item) => item.text !== undefined);
      expect(hidden.map((item) => item.text)).toEqual(p.subtopic.startsWith('가려진') ? ['?'] : []);
      if (hidden.length) expect(p.question).toContain(`${hidden[0].label}의 백분율이 가려져`);
    }
    expect([...seen].sort()).toEqual([...SUBTOPICS[difficulty]].sort());
    expect([...graphs].sort()).toEqual(['band', 'pie']);
  },
);
