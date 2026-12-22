import { expect, test } from 'bun:test';
import type { Difficulty } from '../../types/math';
import { lcm } from '../mathHelpers';
import { generateFractionProblem } from './fractions';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

test.each(DIFFICULTIES)('%s sums and differences keep a small common denominator', (difficulty) => {
  const seen: Record<string, Set<string>> = {
    '분수의 덧셈 (통분)': new Set(),
    '분수의 뺄셈 (통분)': new Set(),
  };
  for (let i = 0; i < 10000; i++) {
    const p = generateFractionProblem(difficulty);
    if (!(p.subtopic in seen)) continue;
    seen[p.subtopic].add(p.question);
    const [a, b] = [...p.question.matchAll(/\d+\/(\d+)/g)].map((m) => Number(m[1]));
    expect(a).not.toBe(b);
    // 7/9 + 2/7 would need 63
    if (lcm(a, b) > 40) throw new Error(`common denominator ${lcm(a, b)} in "${p.question}"`);
  }
  // The limit must leave enough kinds to avoid repeats
  for (const questions of Object.values(seen)) expect(questions.size).toBeGreaterThanOrEqual(20);
});
