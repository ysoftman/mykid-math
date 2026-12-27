// Common math helpers for elementary school grades 4-6

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const temp = b;
    b = a % b;
    a = temp;
  }
  return a;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
}

export function getFactors(n: number): number[] {
  const factors: number[] = [];
  for (let i = 1; i <= n; i++) {
    if (n % i === 0) {
      factors.push(i);
    }
  }
  return factors;
}

export function simplifyFraction(num: number, den: number): { num: number; den: number } {
  if (den === 0) return { num: 0, den: 1 };
  const common = gcd(num, den);
  return {
    num: num / common,
    den: den / common,
  };
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const VOWEL_FORM = { 과: '와', 을: '를', 이: '가', 은: '는', 으로: '로' } as const;

// Korean particle after a number or a word. A word goes by the final consonant of its last syllable,
// a number by how its last digit is read (일, 삼, 육, 칠, 팔, 십/백/천/영 end in a consonant).
// A fraction "a/b" is read "b분의 a", so its numerator decides. A final ㄹ, as in 일·칠·팔, takes 로 instead of 으로.
// Anything else, such as "cm", "°" or "□", takes the vowel form.
export function josa(n: number | string, particle: keyof typeof VOWEL_FORM): string {
  const text = String(n);
  const syllable = text.charCodeAt(text.length - 1) - 0xac00;
  const isHangul = syllable >= 0 && syllable < 11172;
  const digit = Number(text.split('/')[0].slice(-1));
  const consonant = isHangul ? syllable % 28 > 0 : [0, 1, 3, 6, 7, 8].includes(digit);
  const rieul = isHangul ? syllable % 28 === 8 : [1, 7, 8].includes(digit);
  return `${n}${consonant && !(particle === '으로' && rieul) ? particle : VOWEL_FORM[particle]}`;
}

// "이에요" after 3 or 3명, "예요" after 4 or 4개. Only the ending, so a lab can style the number on its own.
export const copula = (n: number | string) => (josa(n, '이').endsWith('이') ? '이에요' : '예요');

// A reason before what follows from it, with the same choice as 이에요/예요.
// "60이라서", "75라서", "3명이라서", "4개라서"
export const because = (n: number | string) => `${n}${copula(n) === '이에요' ? '이라서' : '라서'}`;
// "30이니까", "4니까", "10명이니까", "5마리니까"
export const since = (n: number | string) => `${n}${copula(n) === '이에요' ? '이니까' : '니까'}`;

export type Step = [title: string, content: string];
// Numbers the titles of an explanation; a step that does not apply can be passed as false
export const steps = (...list: (Step | false)[]) =>
  list
    .flatMap((step) => (step ? [step] : []))
    .map(([title, content], i) => ({ title: `${i + 1}단계: ${title}`, content }));

// Numerator in [min, den - 1] that is coprime with den, so the fraction is already in lowest terms
export function randomNumerator(den: number, min = 1): number {
  let num = randomInt(min, den - 1);
  while (gcd(num, den) !== 1) num = randomInt(min, den - 1);
  return num;
}
