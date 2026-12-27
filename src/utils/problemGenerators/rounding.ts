import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import {
  because,
  copula,
  josa,
  pickOne,
  randomInt,
  type Step,
  shuffle,
  steps,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

type Visual = Extract<ProblemVisual, { kind: 'number-line' }>;

export interface NumRange {
  low?: { value: number; word: '이상' | '초과' };
  high?: { value: number; word: '이하' | '미만' };
}

export const METHODS = ['올림', '버림', '반올림'] as const;
type Method = (typeof METHODS)[number];

const PLACES: Record<string, string> = {
  1000: '천의 자리',
  100: '백의 자리',
  10: '십의 자리',
  1: '일의 자리',
  0.1: '소수 첫째 자리',
  0.01: '소수 둘째 자리',
  0.001: '소수 셋째 자리',
};

const METHOD_NOTES: Record<Method, string> = {
  올림: '올림은 구하려는 자리의 아래 수를 올려서 나타내는 방법이에요.',
  버림: '버림은 구하려는 자리의 아래 수를 버려서 나타내는 방법이에요.',
  반올림:
    '반올림은 구하려는 자리 바로 아래 자리의 숫자가 5보다 작으면 버리고, 5와 같거나 크면 올리는 방법이에요.',
};

const RANGE_HINT =
  '이상과 이하는 그 수도 들어가고, 초과와 미만은 그 수가 들어가지 않아요. 끝에 있는 수가 범위에 드는지 먼저 살펴보세요.';
const LINE_HINT =
  '속이 찬 점은 그 수가 들어가고, 속이 빈 점은 그 수가 들어가지 않아요. 선이 어느 쪽으로 그어졌는지도 살펴보세요.';
const CHOOSE_HINT =
  '나머지까지 모두 담거나 사야 하면 올림, 나머지를 쓸 수 없으면 버림, 가장 가까운 쪽을 찾으면 반올림으로 어림해요.';

// "35예요", "40이에요", "3명이에요" or "12cm예요"
const is = (text: number | string) => `${text}${copula(text)}`;

export const isInRange = ({ low, high }: NumRange, n: number) =>
  (!low || n > low.value || (low.word === '이상' && n === low.value)) &&
  (!high || n < high.value || (high.word === '이하' && n === high.value));

// "15 이상 20 미만", or "15cm 이상 20cm 미만" with a unit
export const rangeText = ({ low, high }: NumRange, unit = '') =>
  [low, high].flatMap((end) => (end ? [`${end.value}${unit} ${end.word}`] : [])).join(' ');

const RANGE_WORDS = {
  이상: (n: number) => `${n} 이상은 ${josa(n, '과')} 같거나 큰 수`,
  초과: (n: number) => `${n} 초과는 ${n}보다 큰 수`,
  이하: (n: number) => `${n} 이하는 ${josa(n, '과')} 같거나 작은 수`,
  미만: (n: number) => `${n} 미만은 ${n}보다 작은 수`,
};
// "15 이상은 15와 같거나 큰 수, 20 미만은 20보다 작은 수예요."
export const rangeMeaning = ({ low, high }: NumRange) =>
  `${[low, high].flatMap((end) => (end ? [RANGE_WORDS[end.word](end.value)] : [])).join(', ')}예요.`;

const isClosed = (end: NonNullable<NumRange['low' | 'high']>) =>
  end.word === '이상' || end.word === '이하';
// "15는 들어가고, 20은 들어가지 않아요." or "15와 20은 둘 다 들어가요."
function endsNote({ low, high }: NumRange): string {
  const fits = (closed: boolean, last: boolean) =>
    closed ? (last ? '들어가요' : '들어가고') : last ? '들어가지 않아요' : '들어가지 않고';
  if (low && high && isClosed(low) === isClosed(high)) {
    return `${josa(low.value, '과')} ${josa(high.value, '은')} 둘 다 ${fits(isClosed(low), true)}.`;
  }
  const ends = [low, high].flatMap((end) => (end ? [end] : []));
  return `${ends
    .map((end, i) => `${josa(end.value, '은')} ${fits(isClosed(end), i === ends.length - 1)}`)
    .join(', ')}.`;
}
// For counting natural numbers: an end such as 2.5 is no natural number, so it says where the count starts or stops
function naturalEndsNote(range: NumRange): string {
  const { low, high } = range;
  if ([low, high].every((end) => !end || Number.isInteger(end.value))) return endsNote(range);
  const one = (end: NonNullable<typeof low | typeof high>, lower: boolean) => {
    if (Number.isInteger(end.value)) return endsNote(lower ? { low } : { high });
    return lower
      ? `${end.value}보다 큰 자연수는 ${Math.floor(end.value) + 1}부터예요.`
      : `${end.value}보다 작은 자연수는 ${Math.floor(end.value)}까지예요.`;
  };
  return [low && one(low, true), high && one(high, false)].filter(Boolean).join(' ');
}

export const rangeOnLine = ({ low, high }: NumRange): Visual['range'] => ({
  from: low && { value: low.value, closed: low.word === '이상' },
  to: high && { value: high.value, closed: high.word === '이하' },
});

// Natural numbers in the range; `limit` stops a range without an upper end
export function naturalsIn(range: NumRange, limit = Number.POSITIVE_INFINITY): number[] {
  const list: number[] = [];
  const last = Math.min(range.high?.value ?? limit, limit);
  for (let n = Math.max(1, Math.floor(range.low?.value ?? 1)); n <= last; n++) {
    if (isInRange(range, n)) list.push(n);
  }
  return list;
}

// n as a multiple of unit. Both are whole numbers, so 3.47 to the tenths is approximate(347, 10, ...)
export function approximate(n: number, unit: number, method: Method): number {
  const cut = Math.floor(n / unit) * unit;
  const rest = n - cut;
  const up = method === '올림' ? rest > 0 : method === '반올림' && rest * 2 >= unit;
  return up ? cut + unit : cut;
}

// "5보다 작으니까 버려요", "5와 같으니까 올려요" or, inside a sentence, "5보다 커서 올리면"
function againstFive(digit: number, link: '니까' | '서'): string {
  const [small, same, big] =
    link === '니까' ? ['작으니까', '같으니까', '크니까'] : ['작아서', '같아서', '커서'];
  const [down, up] = link === '니까' ? ['버려요', '올려요'] : ['버리면', '올리면'];
  if (digit < 5) return `5보다 ${small} ${down}`;
  return digit === 5 ? `5와 ${same} ${up}` : `5보다 ${big} ${up}`;
}

// Works on n / scale, the number as the question shows it
function approximateSteps(n: number, unit: number, method: Method, scale = 1): Step[] {
  const place = PLACES[unit / scale];
  const cut = Math.floor(n / unit) * unit;
  const rest = (n - cut) / scale;
  const value = approximate(n, unit, method) / scale;
  const full = value.toFixed(scale > unit ? Math.round(Math.log10(scale / unit)) : 0);
  const result =
    full === String(value) ? `${is(full)}.` : `${is(full)}. 소수 끝자리 0을 생략하면 ${is(value)}.`;
  // What happens to the number below the place: it counts as one more of that place, or as nothing
  const moved =
    value > cut / scale
      ? `${josa(rest, '을')} ${josa(unit / scale, '으로')} 보고 올리면 ${cut / scale} + ${unit / scale} = ${result}`
      : `${josa(rest, '을')} 0으로 보고 버리면 ${result}`;
  if (method === '반올림') {
    const below = PLACES[unit / 10 / scale];
    const digit = Math.floor(n / (unit / 10)) % 10;
    return [
      [
        `${below} 숫자 보기`,
        `${place} 바로 아래 자리는 ${below}예요. ${n / scale}에서 ${below} 숫자는 ${is(digit)}.`,
      ],
      ['올릴지 버릴지 정하기', `${josa(digit, '은')} ${againstFive(digit, '니까')}.`],
      ['반올림하기', `${place} 아래 수 ${moved}`],
    ];
  }
  return [
    [`${place} 아래 수 찾기`, `${n / scale}에서 ${place} 아래 수는 ${is(rest)}.`],
    [`${method}하기`, moved],
  ];
}

// The same in one sentence, for a whole number
function approximateLine(n: number, unit: number, method: Method): string {
  const value = approximate(n, unit, method);
  if (method === '반올림') {
    const digit = Math.floor(n / (unit / 10)) % 10;
    return `${n}의 ${PLACES[unit / 10]} 숫자 ${josa(digit, '이')} ${againstFive(digit, '서')} ${is(value)}.`;
  }
  const rest = `${n}에서 ${PLACES[unit]} 아래 수 ${josa(n % unit, '을')}`;
  return method === '올림'
    ? `${rest} ${josa(unit, '으로')} 보고 올리면 ${is(value)}.`
    : `${rest} 0으로 보고 버리면 ${is(value)}.`;
}

const twoSided = (low: number, high: number): NumRange => ({
  low: { value: low, word: pickOne(['이상', '초과']) },
  high: { value: high, word: pickOne(['이하', '미만']) },
});
const oneSided = (value: number): NumRange =>
  Math.random() < 0.5
    ? { low: { value, word: pickOne(['이상', '초과']) } }
    : { high: { value, word: pickOne(['이하', '미만']) } };

// Different numbers around a range, always with its ends among them. Works on tenths when scale is 10.
function numbersAround(range: NumRange, size: number, spread: number, scale = 1): number[] {
  const ends = [range.low, range.high].flatMap((end) =>
    end ? [Math.round(end.value * scale)] : [],
  );
  const min = Math.max(1, Math.min(...ends) - spread);
  const max = Math.max(...ends) + spread;
  for (;;) {
    const picked = new Set(ends);
    while (picked.size < size) picked.add(randomInt(min, max));
    const list = shuffle([...picked]).map((n) => n / scale);
    const inside = list.filter((n) => isInRange(range, n)).length;
    if (inside >= 2 && inside < size) return list;
  }
}

interface LifeRule {
  range: () => NumRange;
  unit: string;
  spread: number;
  // r is the range as text, such as "130cm 이상"
  rule: (r: string) => string;
  people: string;
  ask: string;
  // Who or what falls in the range, with the values found, before the count: "키가 ...인 학생은 150cm, 140cm인"
  found: (r: string, values: string) => string;
  counter: string;
}
const LIFE_RULES: Record<'easy' | 'medium', LifeRule[]> = {
  easy: [
    {
      range: () => ({ low: { value: pickOne([110, 120, 130, 140]), word: '이상' } }),
      unit: 'cm',
      spread: 12,
      rule: (r) => `키가 ${r}인 사람만 탈 수 있는 놀이기구가 있어요.`,
      people: '학생 5명의 키가',
      ask: '이 놀이기구를 탈 수 있는 학생은',
      found: (r, values) => `키가 ${r}인 학생은 ${values}인`,
      counter: '명',
    },
    {
      range: () => ({ low: { value: pickOne([50, 60, 80, 100]), word: '이상' } }),
      unit: '번',
      spread: 15,
      rule: (r) => `줄넘기를 ${r} 한 학생은 상장을 받아요.`,
      people: '학생 5명의 줄넘기 횟수가',
      ask: '상장을 받는 학생은',
      found: (r, values) => `줄넘기를 ${r} 한 학생은 ${values}을 한`,
      counter: '명',
    },
    {
      range: () => ({ high: { value: pickOne([8, 10, 12]), word: '이하' } }),
      unit: 'kg',
      spread: 5,
      rule: (r) => `무게가 ${r}인 가방만 비행기 안에 들고 탈 수 있어요.`,
      people: '가방 5개의 무게가',
      ask: '비행기 안에 들고 탈 수 있는 가방은',
      found: (r, values) => `무게가 ${r}인 가방은 ${values}인`,
      counter: '개',
    },
    {
      range: () => ({ high: { value: pickOne([7, 8, 13]), word: '미만' } }),
      unit: '세',
      spread: 4,
      rule: (r) => `나이가 ${r}인 사람은 박물관에 무료로 들어가요.`,
      people: '관람객 5명의 나이가',
      ask: '무료로 들어가는 사람은',
      found: (r, values) => `나이가 ${r}인 사람은 ${values}인`,
      counter: '명',
    },
    {
      range: () => ({ low: { value: pickOne([15, 20, 23]), word: '초과' } }),
      unit: 'kg',
      spread: 6,
      rule: (r) => `무게가 ${r}인 짐은 요금을 더 내야 해요.`,
      people: '짐 5개의 무게가',
      ask: '요금을 더 내야 하는 짐은',
      found: (r, values) => `무게가 ${r}인 짐은 ${values}인`,
      counter: '개',
    },
  ],
  medium: [
    {
      range: () => {
        const low = pickOne([40, 45, 50]);
        return { low: { value: low, word: '초과' }, high: { value: low + 5, word: '이하' } };
      },
      unit: 'kg',
      spread: 4,
      rule: (r) => `씨름 대회에서 몸무게가 ${r}인 학생은 같은 체급이에요.`,
      people: '학생 6명의 몸무게가',
      ask: '이 체급에 드는 학생은',
      found: (r, values) => `몸무게가 ${r}인 학생은 ${values}인`,
      counter: '명',
    },
    {
      range: () => ({
        low: { value: pickOne([2, 3]), word: '이상' },
        high: { value: pickOne([7, 8]), word: '이하' },
      }),
      unit: '℃',
      spread: 4,
      rule: (r) => `온도가 ${r}인 곳에 두어야 하는 약이 있어요.`,
      people: '냉장고 6대의 온도가',
      ask: '이 약을 둘 수 있는 냉장고는',
      found: (r, values) => `온도가 ${r}인 냉장고는 ${values}인`,
      counter: '대',
    },
    {
      range: () => ({
        low: { value: 13, word: '이상' },
        high: { value: pickOne([18, 19]), word: '미만' },
      }),
      unit: '세',
      spread: 5,
      rule: (r) => `나이가 ${r}인 사람은 청소년 요금을 내요.`,
      people: '관람객 6명의 나이가',
      ask: '청소년 요금을 내는 사람은',
      found: (r, values) => `나이가 ${r}인 사람은 ${values}인`,
      counter: '명',
    },
    {
      range: () => {
        const low = pickOne([60, 70, 80]);
        return { low: { value: low, word: '이상' }, high: { value: low + 20, word: '미만' } };
      },
      unit: '번',
      spread: 12,
      rule: (r) => `줄넘기를 ${r} 한 학생은 은메달을 받아요.`,
      people: '학생 6명의 줄넘기 횟수가',
      ask: '은메달을 받는 학생은',
      found: (r, values) => `줄넘기를 ${r} 한 학생은 ${values}을 한`,
      counter: '명',
    },
  ],
};

// Everyone or everything fits only with k boats, boxes or rides, so the total is a range
const GROUPS = [
  {
    rule: (cap: number, k: number) =>
      `한 척에 ${cap}명까지 탈 수 있는 보트에 학생들이 모두 타려면 보트가 적어도 ${k}척 필요해요.`,
    things: '학생',
    counter: '명',
    used: (k: number) => `보트가 ${k}척`,
  },
  {
    rule: (cap: number, k: number) =>
      `한 상자에 ${cap}개까지 담을 수 있는 상자에 귤을 모두 담으려면 상자가 적어도 ${k}개 필요해요.`,
    things: '귤',
    counter: '개',
    used: (k: number) => `상자가 ${k}개`,
  },
  {
    rule: (cap: number, k: number) =>
      `한 번에 ${cap}명까지 탈 수 있는 케이블카에 관광객이 모두 타려면 케이블카를 적어도 ${k}번 운행해야 해요.`,
    things: '관광객',
    counter: '명',
    used: (k: number) => `운행 횟수가 ${k}번`,
  },
];

const FEES = [
  {
    ends: [
      [2, 5, 10],
      [3, 5, 10],
      [5, 10, 20],
    ],
    unit: 'kg',
    cheapest: [2, 3],
    less: [1],
    rule: '택배 요금은 무게가',
    one: (n: number) => `${KID_CALL}가 ${n}kg짜리 상자를 보내려면 얼마를 내야 하나요?`,
    two: (a: number, b: number) =>
      `${KID_CALL}가 ${a}kg짜리 상자와 ${b}kg짜리 상자를 하나씩 보내려면 모두 얼마를 내야 하나요?`,
  },
  {
    ends: [
      [30, 60, 90],
      [20, 40, 60],
      [30, 50, 80],
    ],
    unit: '분',
    cheapest: [1, 2],
    less: [5, 10],
    rule: '자전거를 빌리는 요금은 시간이',
    one: (n: number) => `${KID_CALL}가 자전거를 ${n}분 동안 빌리면 얼마를 내야 하나요?`,
    two: (a: number, b: number) =>
      `${KID_CALL}는 ${a}분, 동생은 ${b}분 동안 자전거를 빌리면 모두 얼마를 내야 하나요?`,
  },
];

// Everything here is counted in tens, so the method decides what happens to the last digit
interface Story {
  method: Method;
  setup: (n: number) => string;
  ask: string;
  // What is being worked out, with its particle, for choosing the method
  goal: string;
  why: string;
  counter: string;
  // Set when the answer is a number of tens (상자 5개) rather than the approximated number itself:
  // what one ten is made of, as in "10개씩"
  each?: string;
  // The number is a length in tenths, such as 13.7cm
  tenths?: boolean;
}
const STORIES: Story[] = [
  {
    method: '올림',
    setup: (n) => `구슬 ${n}개를 한 상자에 10개씩 모두 담으려고 해요.`,
    ask: '상자는 적어도 몇 개 필요한가요?',
    goal: '필요한 상자의 수를',
    why: '10개가 안 되는 나머지 구슬도 담아야 하니까 올림으로 어림해요.',
    counter: '개',
    each: '개',
  },
  {
    method: '올림',
    setup: (n) => `학생 ${n}명이 한 번에 10명씩 탈 수 있는 케이블카에 모두 타려고 해요.`,
    ask: '케이블카는 적어도 몇 번 운행해야 하나요?',
    goal: '케이블카를 운행해야 하는 횟수를',
    why: '10명이 안 되는 나머지 학생도 타야 하니까 올림으로 어림해요.',
    counter: '번',
    each: '명',
  },
  {
    method: '올림',
    setup: (n) => `색종이가 ${n}장 필요한데 문구점에서 10장씩 묶음으로만 팔아요.`,
    ask: '색종이를 적어도 몇 장 사야 하나요?',
    goal: '사야 하는 색종이의 수를',
    why: '모자라지 않게 한 묶음을 더 사야 하니까 올림으로 어림해요.',
    counter: '장',
  },
  {
    method: '버림',
    setup: (n) => `귤 ${n}개를 한 봉지에 10개씩 담아서 팔려고 해요.`,
    ask: '최대 몇 봉지까지 팔 수 있나요?',
    goal: '팔 수 있는 봉지의 수를',
    why: '10개가 안 되는 나머지 귤은 팔 수 없으니까 버림으로 어림해요.',
    counter: '봉지',
    each: '개',
  },
  {
    method: '버림',
    setup: (n) => `길이가 ${n}cm인 끈을 10cm씩 잘라서 고리를 만들려고 해요.`,
    ask: '고리는 최대 몇 개까지 만들 수 있나요?',
    goal: '만들 수 있는 고리의 수를',
    why: '10cm가 안 되는 나머지 끈으로는 고리를 만들 수 없으니까 버림으로 어림해요.',
    counter: '개',
    each: 'cm',
  },
  {
    method: '버림',
    setup: (n) => `사탕 ${n}개를 10개씩 묶어서 포장하려고 해요.`,
    ask: '포장할 수 있는 사탕은 최대 몇 개인가요?',
    goal: '포장할 수 있는 사탕의 수를',
    why: '10개가 안 되는 나머지 사탕은 포장할 수 없으니까 버림으로 어림해요.',
    counter: '개',
  },
  {
    method: '반올림',
    setup: (n) => `집에서 놀이터까지의 거리는 ${n}m예요.`,
    ask: '10m 단위로 가장 가까운 거리를 말하면 약 몇 m인가요?',
    goal: '10m 단위로 가장 가까운 거리를',
    why: '가장 가까운 거리를 찾아야 하니까 반올림으로 어림해요.',
    counter: 'm',
  },
  {
    method: '반올림',
    setup: (n) => `오늘 도서관에 온 사람은 ${n}명이에요.`,
    ask: '10명 단위로 가장 가까운 수를 말하면 약 몇 명인가요?',
    goal: '10명 단위로 가장 가까운 수를',
    why: '가장 가까운 수를 찾아야 하니까 반올림으로 어림해요.',
    counter: '명',
  },
  {
    method: '반올림',
    setup: (n) => `색연필의 길이는 ${n}cm예요.`,
    ask: '1cm 단위로 가장 가까운 눈금을 읽으면 몇 cm인가요?',
    goal: '1cm 단위로 가장 가까운 눈금을',
    why: '가장 가까운 눈금을 읽어야 하니까 반올림으로 어림해요.',
    counter: 'cm',
    tenths: true,
  },
];

// Whole number whose last digit is not 0, so it is no multiple of ten and its decimals end properly (3.47, not 3.50)
function notTen(min: number, max: number): number {
  let n = randomInt(min, max);
  while (n % 10 === 0) n = randomInt(min, max);
  return n;
}

// 반올림 stories ask for the nearest one, so 5 (halfway) is left out
function storyNumber(story: Story, easy: boolean): number {
  let n = easy ? notTen(21, 99) : notTen(101, 199);
  while (story.method === '반올림' && n % 10 === 5) n = easy ? notTen(21, 99) : notTen(101, 199);
  return n;
}

const TYPES = {
  easy: [
    'given_numbers',
    'count',
    'extreme',
    'line_choice',
    'line_read',
    'life',
    'natural',
    'decimal',
    'story',
    'method',
  ],
  medium: [
    'given_numbers',
    'count',
    'extreme',
    'line_choice',
    'line_read',
    'life',
    'fee',
    'natural',
    'decimal',
    'story',
    'method',
    'money',
    'before',
  ],
  hard: [
    'given_numbers',
    'count',
    'line_read',
    'overlap',
    'groups',
    'fee',
    'natural',
    'decimal',
    'gap',
    'before',
    'money',
  ],
} as const;

export function generateRoundingProblem(difficulty: Difficulty): Problem {
  const id = `rd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'rounding' as const, difficulty, answerType: 'number' as const };
  const easy = difficulty === 'easy';
  const hard = difficulty === 'hard';

  if (type === 'given_numbers') {
    // easy: one end; medium: both ends; hard: tenths such as 7.9 and 8.1 around the ends
    let range = oneSided(randomInt(11, 60));
    if (difficulty === 'medium') {
      const low = randomInt(11, 60);
      range = twoSided(low, low + randomInt(5, 12));
    } else if (hard) {
      const low = randomInt(21, 95);
      range = twoSided(low / 10, (low + randomInt(12, 30)) / 10);
    }
    const list = hard
      ? numbersAround(range, 6, 12, 10)
      : numbersAround(range, easy ? 5 : 6, easy ? 8 : 6);
    const inside = list.filter((n) => isInRange(range, n));
    return {
      ...base,
      subtopic: '범위에 드는 수 찾기',
      question: `${list.join(', ')} 중에서 ${rangeText(range)}인 수는 모두 몇 개인가요?`,
      hint: RANGE_HINT,
      correctAnswer: inside.length,
      explanations: steps(
        ['범위의 뜻 알기', rangeMeaning(range)],
        ['끝에 있는 수 살펴보기', endsNote(range)],
        [
          '범위에 드는 수 찾기',
          `${rangeText(range)}인 수는 ${is(inside.join(', '))}. 모두 ${inside.length}개예요.`,
        ],
      ),
    };
  }

  if (type === 'count') {
    // easy always starts with 이상; hard has a decimal end, as in 2.5 초과 7 이하
    let low = randomInt(10, easy ? 40 : 80);
    let high = low + randomInt(easy ? 3 : 4, easy ? 7 : 9);
    if (hard) {
      low = randomInt(1, 9) + randomInt(1, 9) / 10;
      const start = Math.ceil(low);
      high = start + randomInt(3, 7) + (Math.random() < 0.5 ? 0 : randomInt(1, 9) / 10);
    }
    const range = twoSided(low, high);
    if (easy) range.low = { value: low, word: '이상' };
    const inside = naturalsIn(range);
    return {
      ...base,
      subtopic: '수의 범위',
      question: `${rangeText(range)}인 자연수는 모두 몇 개인가요?`,
      hint: `${RANGE_HINT} 그다음 범위에 드는 자연수를 차례로 써 보세요.`,
      correctAnswer: inside.length,
      explanations: steps(
        ['범위의 뜻 알기', rangeMeaning(range)],
        ['끝에 있는 수 살펴보기', naturalEndsNote(range)],
        [
          '범위에 드는 자연수 세기',
          `범위에 드는 자연수는 ${is(inside.join(', '))}. 모두 ${inside.length}개예요.`,
        ],
      ),
    };
  }

  if (type === 'extreme') {
    const low = randomInt(10, 40);
    const range = twoSided(low, low + randomInt(4, 9));
    const inside = naturalsIn(range);
    const [least, most] = [inside[0], inside[inside.length - 1]];
    const all: Step = [
      '범위에 드는 자연수 쓰기',
      `${rangeText(range)}인 자연수는 ${is(inside.join(', '))}.`,
    ];
    if (easy) {
      const big = Math.random() < 0.5;
      return {
        ...base,
        subtopic: '범위에 드는 가장 큰 수와 작은 수',
        question: `${rangeText(range)}인 자연수 중에서 가장 ${big ? '큰' : '작은'} 수는 얼마인가요?`,
        hint: RANGE_HINT,
        correctAnswer: big ? most : least,
        explanations: steps(
          ['범위의 뜻 알기', rangeMeaning(range)],
          ['끝에 있는 수 살펴보기', endsNote(range)],
          all,
          ['답 구하기', `이 중에서 가장 ${big ? '큰' : '작은'} 수는 ${is(big ? most : least)}.`],
        ),
      };
    }
    const sum = Math.random() < 0.5;
    const answer = sum ? most + least : most - least;
    return {
      ...base,
      subtopic: '범위에 드는 가장 큰 수와 작은 수',
      question: `${rangeText(range)}인 자연수 중에서 가장 큰 수와 가장 작은 수의 ${sum ? '합은' : '차는'} 얼마인가요?`,
      hint: RANGE_HINT,
      correctAnswer: answer,
      explanations: steps(
        ['범위의 뜻 알기', rangeMeaning(range)],
        ['끝에 있는 수 살펴보기', endsNote(range)],
        all,
        ['가장 큰 수와 가장 작은 수 찾기', `가장 큰 수는 ${most}, 가장 작은 수는 ${is(least)}.`],
        sum
          ? ['합 구하기', `두 수를 더하면 ${most} + ${least} = ${is(answer)}.`]
          : ['차 구하기', `큰 수에서 작은 수를 빼면 ${most} - ${least} = ${is(answer)}.`],
      ),
    };
  }

  if (type === 'line_choice' || type === 'line_read') {
    const line = (): { range: NumRange; min: number; max: number; step: number } => {
      if (easy) {
        const value = randomInt(10, 60);
        const min = value - randomInt(3, 7);
        return { range: oneSided(value), min, max: min + 10, step: 1 };
      }
      if (hard) {
        // Ticks of 0.5 with at least one end between two whole numbers
        const min = randomInt(1, 3);
        const from = min * 2 + randomInt(1, 3);
        const to = min * 2 + randomInt(9, 11);
        if (from % 2 === 0 && to % 2 === 0) return line();
        return { range: twoSided(from / 2, to / 2), min, max: min + 6, step: 0.5 };
      }
      const low = randomInt(10, 60);
      const high = low + randomInt(4, 7);
      const min = low - randomInt(1, 2);
      return { range: twoSided(low, high), min, max: high + randomInt(1, 2), step: 1 };
    };
    const { range, min, max, step } = line();
    const visual: Visual = { kind: 'number-line', min, max, step, range: rangeOnLine(range) };
    // One step for each dot, one for the line, and one that puts them together as a range
    const ends = [range.low, range.high].flatMap((end) => (end ? [end] : []));
    const read: Step[] = [
      ...ends.map(
        (end): Step => [
          ends.length === 1
            ? '점 살펴보기'
            : `${end === range.low ? '왼쪽' : '오른쪽'} 점 살펴보기`,
          `${end.value}에 있는 점은 속이 ${isClosed(end) ? '차' : '비어'} 있어요. 그래서 ${josa(end.value, '은')} ${isClosed(end) ? '들어가요' : '들어가지 않아요'}.`,
        ],
      ),
      [
        '선 살펴보기',
        range.low && range.high
          ? `선이 ${josa(range.low.value, '과')} ${range.high.value} 사이에 그어져 있어요.`
          : `선이 ${ends[0].value}에서 ${range.low ? '오른쪽' : '왼쪽'}으로 뻗어 있어요. ${ends[0].value}보다 ${range.low ? '큰' : '작은'} 쪽이에요.`,
      ],
    ];
    const named = `수직선은 ${rangeText(range)}인 수를 나타내요.`;

    if (type === 'line_choice') {
      const right = rangeText(range);
      const { low, high } = range;
      const pool =
        low && high
          ? ['이상', '초과'].flatMap((a) =>
              ['이하', '미만'].map((b) => `${low.value} ${a} ${high.value} ${b}`),
            )
          : ['이상', '초과', '이하', '미만'].map((word) => `${(low ?? high)?.value} ${word}`);
      const wrong = shuffle(pool.filter((option) => option !== right)).slice(0, 2);
      const options = shuffle([right, ...wrong]);
      const number = options.indexOf(right) + 1;
      return {
        ...base,
        subtopic: '수직선을 보고 범위 말하기',
        question: `수직선에 나타낸 수의 범위를 바르게 말한 것은 몇 번인가요?\n${options
          .map((option, i) => `${'①②③'[i]} ${option}인 수`)
          .join('\n')}`,
        visual,
        hint: LINE_HINT,
        correctAnswer: number,
        explanations: steps(...read, ['번호 찾기', `${named} 답은 ${number}번이에요.`]),
      };
    }

    const inside = naturalsIn(range, max);
    const ask = easy ? (range.low ? 'least' : 'most') : pickOne(['count', 'count', 'sum'] as const);
    const [least, most] = [inside[0], inside[inside.length - 1]];
    // A line that runs off one side holds too many numbers to write out
    const all: Step = ['범위에 드는 자연수 쓰기', `범위에 드는 자연수는 ${is(inside.join(', '))}.`];
    const items: Record<typeof ask, { text: string; answer: number; last: Step[] }> = {
      least: {
        text: '가장 작은 수는 얼마인가요?',
        answer: least,
        last: [['답 구하기', `${rangeText(range)}인 자연수 중에서 가장 작은 수는 ${is(least)}.`]],
      },
      most: {
        text: '가장 큰 수는 얼마인가요?',
        answer: most,
        last: [['답 구하기', `${rangeText(range)}인 자연수 중에서 가장 큰 수는 ${is(most)}.`]],
      },
      count: {
        text: '',
        answer: inside.length,
        last: [all, ['개수 세기', `모두 ${inside.length}개예요.`]],
      },
      sum: {
        text: '가장 큰 수와 가장 작은 수의 합은 얼마인가요?',
        answer: least + most,
        last: [
          all,
          [
            '합 구하기',
            `가장 큰 수와 가장 작은 수를 더하면 ${most} + ${least} = ${is(least + most)}.`,
          ],
        ],
      },
    };
    const item = items[ask];
    return {
      ...base,
      subtopic: '수직선에 나타낸 수의 범위',
      question:
        ask === 'count'
          ? '수직선에 나타낸 수의 범위에 드는 자연수는 모두 몇 개인가요?'
          : `수직선에 나타낸 수의 범위에 드는 자연수 중에서 ${item.text}`,
      visual,
      hint: LINE_HINT,
      correctAnswer: item.answer,
      explanations: steps(...read, ['범위 말하기', named], ...item.last),
    };
  }

  if (type === 'life') {
    const story = pickOne(LIFE_RULES[easy ? 'easy' : 'medium']);
    const range = story.range();
    const list = numbersAround(range, easy ? 5 : 6, story.spread);
    const inside = list.filter((n) => isInRange(range, n));
    const text = rangeText(range, story.unit);
    const show = (values: number[]) => values.map((n) => `${n}${story.unit}`).join(', ');
    return {
      ...base,
      subtopic: '생활 속 수의 범위',
      question: `${story.rule(text)} ${story.people} ${show(list)}일 때, ${story.ask} 모두 몇 ${story.counter}인가요?`,
      hint: RANGE_HINT,
      correctAnswer: inside.length,
      explanations: steps(
        ['범위의 뜻 알기', rangeMeaning(range)],
        ['끝에 있는 수 살펴보기', endsNote(range)],
        [
          '범위에 드는 것 찾기',
          `${story.found(text, show(inside))} ${is(`${inside.length}${story.counter}`)}.`,
        ],
      ),
    };
  }

  if (type === 'groups') {
    const { rule, things, counter, used } = pickOne(GROUPS);
    const cap = pickOne([5, 6, 8, 10, 12, 15, 20]);
    const k = randomInt(3, 8);
    const under = cap * (k - 1);
    const big = Math.random() < 0.5;
    const answer = big ? cap * k : under + 1;
    return {
      ...base,
      subtopic: '생활 속 수의 범위',
      question: `${rule(cap, k)} ${things}은 가장 ${big ? '많을' : '적을'} 때 몇 ${counter}인가요?`,
      hint: `나머지가 조금이라도 있으면 하나가 더 필요해요. ${used(k - 1)}일 때와 ${used(k)}일 때를 비교해 보세요.`,
      correctAnswer: answer,
      explanations: steps(
        [
          `${used(k - 1)}일 때 알아보기`,
          `${used(k - 1)}이면 ${cap} × ${k - 1} = ${under}${counter}까지예요.`,
        ],
        [
          `${used(k)}일 때 알아보기`,
          `${used(k)}이면 ${cap} × ${k} = ${cap * k}${counter}까지예요.`,
        ],
        [
          '범위로 나타내기',
          `${under}${counter}보다 많아야 하나가 더 필요해요. 그래서 ${under}${counter} 초과 ${cap * k}${counter} 이하예요.`,
        ],
        [
          '답 구하기',
          big
            ? `${cap * k}${counter} 이하라서 가장 많을 때는 ${is(`${answer}${counter}`)}.`
            : `${under}${counter} 초과라서 가장 적을 때는 ${is(`${answer}${counter}`)}.`,
        ],
      ),
    };
  }

  if (type === 'fee') {
    const { ends: choices, unit, cheapest, less, rule, one, two } = pickOne(FEES);
    const ends = pickOne(choices);
    const first = pickOne(cheapest);
    const rows = ends.map((end, i) => {
      const low: NumRange['low'] = i > 0 ? { value: ends[i - 1], word: '초과' } : undefined;
      return {
        text: rangeText({ low, high: { value: end, word: '이하' } }, unit),
        fee: (first + i) * 1000,
      };
    });
    // Mostly the end of a row, where 이하 and 초과 decide the fee
    const pickIn = (row: number) => ({
      ...rows[row],
      amount: ends[row] - (Math.random() < 0.6 ? 0 : pickOne(less)),
    });
    const [a, b] = shuffle([0, 1, 2]).map(pickIn);
    const answer = hard ? a.fee + b.fee : a.fee;
    const why = (picked: typeof a): Step => [
      `${picked.amount}${unit}의 요금 찾기`,
      `${picked.amount}${unit}은 ${picked.text}에 들어가요. 그래서 ${picked.fee}원이에요.`,
    ];
    const table = rows.map(({ text, fee }) => `${text}이면 ${fee}원`).join(', ');
    return {
      ...base,
      subtopic: '범위에 따른 요금',
      question: `${rule} ${table}이에요. ${hard ? two(a.amount, b.amount) : one(a.amount)}`,
      hint: '요금표에서 어느 범위에 드는지 찾아보세요. 이하는 그 수도 들어가고, 초과는 그 수가 들어가지 않아요.',
      correctAnswer: answer,
      explanations: steps(
        ['초과와 이하의 뜻 알기', '이하는 그 수도 들어가고, 초과는 그 수가 들어가지 않아요.'],
        why(a),
        hard && why(b),
        hard && ['모두 더하기', `두 요금을 더하면 ${a.fee} + ${b.fee} = ${answer}원이에요.`],
      ),
    };
  }

  if (type === 'overlap') {
    const low = randomInt(10, 50);
    const high = low + randomInt(7, 11);
    const ranges = shuffle([
      twoSided(low, high),
      twoSided(low + randomInt(2, 4), high + randomInt(2, 6)),
    ]);
    const lists = ranges.map((range) => naturalsIn(range));
    const both = lists[0].filter((n) => lists[1].includes(n));
    return {
      ...base,
      subtopic: '두 범위에 모두 드는 수',
      question: `${rangeText(ranges[0])}이면서 ${rangeText(ranges[1])}인 자연수는 모두 몇 개인가요?`,
      hint: '두 범위에 드는 자연수를 각각 써 보고, 양쪽에 모두 있는 수를 찾아보세요. 이상과 이하는 그 수도 들어가요.',
      correctAnswer: both.length,
      explanations: steps(
        [
          '첫 번째 범위의 자연수 쓰기',
          `${rangeText(ranges[0])}인 자연수는 ${is(lists[0].join(', '))}.`,
        ],
        [
          '두 번째 범위의 자연수 쓰기',
          `${rangeText(ranges[1])}인 자연수는 ${is(lists[1].join(', '))}.`,
        ],
        ['양쪽에 모두 있는 수 찾기', `양쪽에 모두 있는 수는 ${is(both.join(', '))}.`],
        ['개수 세기', `모두 ${both.length}개예요.`],
      ),
    };
  }

  if (type === 'natural' || type === 'decimal') {
    const scale = type === 'natural' ? 1 : easy ? 10 : hard ? 1000 : 100;
    const unit = easy ? 10 : pickOne([10, 100]);
    let method = pickOne([...METHODS]);
    let n: number;
    if (type === 'natural' && hard) {
      // Numbers that invite a slip: 297 up to 300, 302 up to 400, 398 down to 300, 346 against 351
      if (unit === 10 && method === '버림') method = '반올림';
      const [from, to] =
        unit === 10
          ? [method === '올림' ? 91 : 95, 99]
          : { 올림: [1, 9], 버림: [91, 99], 반올림: [45, 54] }[method];
      n = randomInt(1, 8) * 100 + randomInt(from, to);
    } else if (type === 'natural') {
      n = easy ? notTen(11, 99) : notTen(101, 899);
    } else {
      n = easy ? notTen(11, 199) : notTen(scale + 1, scale * 10 - 1);
      // hard: half the time the kept place is 9 and goes up, as in 3.597 → 3.60
      if (hard && method !== '버림' && Math.random() < 0.5) {
        n = Math.floor(n / (unit * 10)) * unit * 10 + unit * 9 + notTen(unit / 2, unit - 1);
      }
    }
    const place = PLACES[unit / scale];
    const below = PLACES[unit / 10 / scale];
    // "일의 자리에서 반올림" means the same as "반올림하여 십의 자리까지"
    const atBelow = method === '반올림' && !easy && Math.random() < 0.4;
    const same = `${below}에서 반올림하면 ${place}까지 나타내게 돼요.`;
    return {
      ...base,
      subtopic: type === 'natural' ? '자연수 어림하기' : '소수 어림하기',
      question: atBelow
        ? `${josa(n / scale, '을')} ${below}에서 반올림하여 나타내세요.`
        : `${josa(n / scale, '을')} ${method}하여 ${place}까지 나타내세요.`,
      hint: atBelow
        ? `${same} ${METHOD_NOTES.반올림}`
        : `${METHOD_NOTES[method]} 먼저 ${method === '반올림' ? `${below} 숫자를` : `${place} 아래에 있는 수를`} 찾아보세요.`,
      correctAnswer: approximate(n, unit, method) / scale,
      explanations: steps(
        atBelow && ['구하려는 자리 알기', same],
        ...approximateSteps(n, unit, method, scale),
      ),
    };
  }

  if (type === 'story' || type === 'method') {
    const story = pickOne(STORIES);
    const n = storyNumber(story, easy);
    const scale = story.tenths ? 10 : 1;
    if (type === 'method') {
      const options = shuffle([...METHODS]);
      const number = options.indexOf(story.method) + 1;
      return {
        ...base,
        subtopic: '알맞은 어림 방법 고르기',
        question: `${story.setup(n / scale)} ${story.goal} 구하려면 어떤 방법으로 어림해야 하나요?\n${options
          .map((option, i) => `${'①②③'[i]} ${option}`)
          .join('\n')}`,
        hint: CHOOSE_HINT,
        correctAnswer: number,
        explanations: steps(
          ['상황 살펴보기', story.why],
          ['번호 찾기', `알맞은 방법은 ${is(story.method)}. 답은 ${number}번이에요.`],
        ),
      };
    }
    const value = approximate(n, 10, story.method) / scale;
    const answer = story.each ? value / 10 : value;
    return {
      ...base,
      subtopic: '어림의 활용',
      question: `${story.setup(n / scale)} ${story.ask}`,
      hint: CHOOSE_HINT,
      correctAnswer: answer,
      explanations: steps(
        ['알맞은 어림 방법 찾기', story.why],
        ...approximateSteps(n, 10, story.method, scale),
        [
          '답 구하기',
          story.each
            ? `10${story.each}씩이니까 ${value} ÷ 10 = ${is(answer)}. 답은 ${is(`${answer}${story.counter}`)}.`
            : `그래서 답은 ${is(`${answer}${story.counter}`)}.`,
        ],
      ),
    };
  }

  if (type === 'money') {
    const up = Math.random() < 0.5;
    if (hard) {
      const price = pickOne([1, 1, 2, 2, 3]) * 1000;
      const groups = randomInt(3, Math.floor(10000 / price));
      const n = (up ? groups - 1 : groups) * 10 + randomInt(1, 9);
      return {
        ...base,
        subtopic: '어림의 활용 (돈)',
        question: up
          ? `색종이가 ${n}장 필요한데 문구점에서 10장씩 묶음으로만 팔아요. 한 묶음에 ${price}원이면 색종이를 사는 데 적어도 얼마가 필요한가요?`
          : `귤 ${n}개를 한 봉지에 10개씩 담아서 한 봉지에 ${price}원씩 받고 팔려고 해요. 귤을 팔아서 받을 수 있는 돈은 최대 얼마인가요?`,
        hint: up
          ? '모자라지 않게 사려면 나머지를 올려야 하는지 버려야 하는지 생각한 다음, 몇 묶음인지 구해 보세요.'
          : '한 봉지를 채우지 못한 귤은 팔 수 없어요. 몇 봉지를 팔 수 있는지 먼저 구해 보세요.',
        correctAnswer: groups * price,
        explanations: steps(
          [
            '알맞은 어림 방법 찾기',
            up
              ? '10장이 안 되는 나머지도 사야 하니까 올림으로 어림해요.'
              : '10개가 안 되는 나머지 귤은 팔 수 없으니까 버림으로 어림해요.',
          ],
          [
            `${up ? '올림' : '버림'}하기`,
            `${josa(n, '을')} ${up ? '올림' : '버림'}하여 십의 자리까지 나타내면 ${is(groups * 10)}.`,
          ],
          [
            up ? '사야 하는 묶음의 수 구하기' : '팔 수 있는 봉지의 수 구하기',
            `10${up ? '장' : '개'}씩이니까 ${groups * 10} ÷ 10 = ${groups}${up ? '묶음이에요' : '봉지예요'}.`,
          ],
          [
            '돈 구하기',
            `한 ${up ? '묶음' : '봉지'}에 ${price}원이니까 ${price} × ${groups} = ${groups * price}원이에요.`,
          ],
        ),
      };
    }
    // From 2100 when cutting down, so that the answer is not the 1000 of "1000원짜리"
    const money = notTen(up ? 11 : 21, 99) * 100;
    const method = up ? '올림' : '버림';
    const answer = approximate(money, 1000, method);
    return {
      ...base,
      subtopic: '어림의 활용 (돈)',
      question: up
        ? `${money}원짜리 장난감을 1000원짜리 지폐로만 사려고 해요. 적어도 얼마를 내야 하나요?`
        : `저금통에 모은 동전 ${money}원을 1000원짜리 지폐로 바꾸려고 해요. 지폐로 최대 얼마까지 바꿀 수 있나요?`,
      hint: up
        ? '돈이 모자라면 장난감을 살 수 없어요. 1000원이 안 되는 나머지를 어떻게 해야 할까요?'
        : '1000원이 안 되는 나머지 돈은 지폐로 바꿀 수 없어요. 나머지를 어떻게 해야 할까요?',
      correctAnswer: answer,
      explanations: steps(
        [
          '알맞은 어림 방법 찾기',
          up
            ? '1000원이 안 되는 나머지도 내야 하니까 올림으로 어림해요.'
            : '1000원이 안 되는 나머지는 지폐로 바꿀 수 없으니까 버림으로 어림해요.',
        ],
        ...approximateSteps(money, 1000, method),
        ['답 구하기', `그래서 답은 ${answer}원이에요.`],
      ),
    };
  }

  if (type === 'gap') {
    let n = 0;
    let picks: { unit: number; method: Method; value: number }[] = [];
    do {
      n = notTen(111, 489);
      picks = [100, 10].map((unit) => {
        const method = pickOne([...METHODS]);
        return { unit, method, value: approximate(n, unit, method) };
      });
    } while (picks[0].value === picks[1].value);
    const [first, second] = picks;
    const [big, small] = [first.value, second.value].sort((a, b) => b - a);
    const phrase = ({ unit, method }: (typeof picks)[number]) =>
      `${method}하여 ${PLACES[unit]}까지 나타낸 수`;
    return {
      ...base,
      subtopic: '어림한 값의 차',
      question: `${josa(n, '을')} ${phrase(first)}와 ${phrase(second)}의 차는 얼마인가요?`,
      hint: '두 가지 방법으로 어림한 값을 각각 구한 다음, 큰 수에서 작은 수를 빼요. 어느 자리까지 나타내는지 잘 살펴보세요.',
      correctAnswer: big - small,
      explanations: steps(
        ...picks.map(
          ({ unit, method }): Step => [
            `${method}하여 ${PLACES[unit]}까지 나타내기`,
            approximateLine(n, unit, method),
          ],
        ),
        ['차 구하기', `큰 수에서 작은 수를 빼면 ${big} - ${small} = ${is(big - small)}.`],
      ),
    };
  }

  // 'before': which numbers turn into the given one
  const counting = hard && Math.random() < 0.5;
  const unit = hard && !counting ? 100 : 10;
  const method = pickOne([...METHODS]);
  const value = unit * (unit === 100 ? randomInt(method === '올림' ? 2 : 1, 3) : randomInt(2, 19));
  const [least, most] = {
    올림: [value - unit + 1, value],
    버림: [value, value + unit - 1],
    반올림: [value - unit / 2, value + unit / 2 - 1],
  }[method];
  const atBelow = method === '반올림' && Math.random() < 0.5;
  const phrase = atBelow
    ? `${PLACES[unit / 10]}에서 반올림하면 ${value}이 되는`
    : `${method}하여 ${PLACES[unit]}까지 나타내면 ${value}이 되는`;
  const [place, below] = [PLACES[unit], PLACES[unit / 10]];
  const [raised, cut] = [
    `올려서 ${josa(value, '이')} 되는 수 찾기`,
    `버려서 ${josa(value, '이')} 되는 수 찾기`,
  ];
  const together: Step = ['범위 정리하기', `그래서 ${least}부터 ${most}까지예요.`];
  const ways: Record<Method, Step[]> = {
    올림: [
      [
        raised,
        `${least}부터 ${value - 1}까지는 ${place} 아래 수를 올려서 ${josa(value, '이')} 돼요.`,
      ],
      [`${value} 살펴보기`, `${josa(value, '은')} ${place} 아래 수가 0이라서 그대로 ${is(value)}.`],
      together,
    ],
    버림: [
      [cut, `${value}부터 ${most}까지는 ${place} 아래 수를 버려서 ${josa(value, '이')} 돼요.`],
      [
        `${value + unit} 살펴보기`,
        `${josa(value + unit, '은')} 버림해도 ${because(value + unit)} 들어가지 않아요.`,
      ],
      together,
    ],
    반올림: [
      [raised, `${below} 숫자가 5, 6, 7, 8, 9일 때 올려요. ${least}부터 ${value - 1}까지예요.`],
      [cut, `${below} 숫자가 0, 1, 2, 3, 4일 때 버려요. ${value}부터 ${most}까지예요.`],
      together,
    ],
  };
  const found = ways[method];
  const hint = `${METHOD_NOTES[method]} ${value}보다 조금 작은 수와 조금 큰 수를 직접 어림해 보세요.`;
  if (counting) {
    const from = value - randomInt(3, 9);
    const to = value + randomInt(2, 9);
    const inside = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter(
      (n) => n >= least && n <= most,
    );
    return {
      ...base,
      subtopic: '어림하기 전의 수',
      question: `${from} 이상 ${to} 이하인 자연수 중에서 ${phrase} 수는 모두 몇 개인가요?`,
      hint,
      correctAnswer: inside.length,
      explanations: steps(
        ...found,
        [
          `${from} 이상 ${to} 이하인 수 고르기`,
          `이 중에서 ${from} 이상 ${to} 이하인 수는 ${is(inside.join(', '))}.`,
        ],
        ['개수 세기', `모두 ${inside.length}개예요.`],
      ),
    };
  }
  // 40 itself is the least number cut down to 40 and the greatest raised to 40, so those are not asked
  const big = method === '버림' || (method === '반올림' && Math.random() < 0.5);
  return {
    ...base,
    subtopic: '어림하기 전의 수',
    question: `${phrase} 자연수 중에서 가장 ${big ? '큰' : '작은'} 수는 얼마인가요?`,
    hint,
    correctAnswer: big ? most : least,
    explanations: steps(...found, [
      '답 구하기',
      `이 중에서 가장 ${big ? '큰' : '작은'} 수는 ${is(big ? most : least)}.`,
    ]),
  };
}
