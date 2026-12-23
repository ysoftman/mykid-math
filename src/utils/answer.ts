import type { Problem } from '../types/math';

export type AnswerResult = 'empty' | 'correct' | 'unreduced' | 'wrong';

// Longest answer box entry. Real answers have at most 7 digits (9km² = 9000000m²), and the cap keeps fraction checks within exact integers.
export const MAX_ANSWER_LENGTH = 10;

// Answer boxes keep only digits plus at most one separator: '.' for decimals, '/' for a typed fraction.
// Filtering here instead of type="number" also stops Safari from piling letters into the box.
export function cleanAnswerInput(value: string, separator?: '.' | '/'): string {
  let out = '';
  for (const ch of value) {
    if ((ch >= '0' && ch <= '9') || (ch === separator && !out.includes(ch))) out += ch;
  }
  return out.slice(0, MAX_ANSWER_LENGTH);
}

// Fraction input is "num/den"; a bare "3" or "3/" means the whole number 3 (= 3/1).
export function checkAnswer(problem: Problem, input: string): AnswerResult {
  const raw = input.trim();
  if (problem.answerType === 'fraction') {
    const [numText, denText = ''] = raw.split('/').map((s) => s.trim());
    if (numText === '') return 'empty';
    const num = Number(numText);
    const den = denText === '' ? 1 : Number(denText);
    if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) return 'wrong';
    const target = problem.correctAnswer as { num: number; den: number };
    // 0 over any denominator is just 0, which a kid cannot "reduce"
    if (num === target.num && (den === target.den || num === 0)) return 'correct';
    return num * target.den === den * target.num ? 'unreduced' : 'wrong';
  }
  if (!/\d/.test(raw)) return 'empty';
  const value = Number(raw);
  return Number.isFinite(value) && Math.abs(value - Number(problem.correctAnswer)) < 1e-6
    ? 'correct'
    : 'wrong';
}

// 약분 is taught in grade 5, so grade 4 is told to keep the denominator of the question instead
export const isBeforeReducing = (problem: Problem) => problem.topicId === 'fractionAdd';
export const PLAIN_FRACTION_GUIDE = '분모는 그대로 두고, 1보다 크면 가분수로 적어요.';
export const PLAIN_FRACTION_NOTICE = '값은 맞았어요! 문제에 나온 분모를 그대로 써서 적어 보세요.';

export function formatAnswer(problem: Problem): string {
  if (problem.answerType === 'fraction') {
    const f = problem.correctAnswer as { num: number; den: number };
    return f.den === 1 ? String(f.num) : `${f.num}/${f.den}`;
  }
  return String(problem.correctAnswer);
}
