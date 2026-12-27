import type { Difficulty, Problem } from '../../types/math';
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

type Draft = Pick<Problem, 'subtopic' | 'question' | 'hint' | 'correctAnswer' | 'explanations'>;

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const digitsOf = (n: number) => [...String(n)].map(Number).reverse();

// How many times a number is carried when a × b is worked out by hand, b having one or two digits.
// The size of a carry does not matter for mental math as much as having to remember one at all.
export function carries(a: number, b: number): number {
  let count = 0;
  const columns = digitsOf(a);
  for (const digit of digitsOf(b)) {
    let carry = 0;
    columns.forEach((c, i) => {
      carry = Math.floor((c * digit + carry) / 10);
      if (carry && i < columns.length - 1) count++;
    });
  }
  let [x, y, carry] = [a * (b % 10), a * (b - (b % 10)), 0];
  while (x || y) {
    carry = (x % 10) + (y % 10) + carry > 9 ? 1 : 0;
    count += carry;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return count;
}

const TENS = range(20, 90, 10);
// 몇십몇 with a small last digit, which keeps every product within reach of mental math
const TWO_DIGITS = range(11, 65).filter((n) => n % 10 >= 1 && n % 10 <= 5);
// 300, 120, 105: three digits with at least one 0
const FACTORS = range(100, 400).filter((n) => String(n).includes('0'));

type Product = { a: number; b: number };
const products = (as: number[], bs: number[], carry: number, max: number): Product[] =>
  as
    .flatMap((a) => bs.map((b) => ({ a, b })))
    .filter(({ a, b }) => carries(a, b) === carry && a * b <= max);

// The largest product asked for, so that answers stay within four digits and full of zeros
const MAX_PRODUCT = 6000;
const BY_TENS = products(FACTORS, TENS, 0, MAX_PRODUCT);
const NO_CARRY = products(
  FACTORS.filter((a) => a > 100),
  TWO_DIGITS.filter((b) => b < 40),
  0,
  4000,
);
const ONE_CARRY = products(
  FACTORS.filter((a) => a % 5 === 0 || a % 100 < 5),
  TWO_DIGITS.filter((b) => b < 40),
  1,
  5000,
);

// n ÷ d = q ... r
type Division = { n: number; d: number; q: number; r: number };
const divisions = (
  ds: number[],
  qs: number[],
  [min, max]: [number, number],
  remainders: number[],
): Division[] =>
  ds
    .flatMap((d) => qs.filter((q) => carries(d, q) <= 1).map((q) => ({ d, q })))
    .flatMap(({ d, q }) => remainders.filter((r) => r < d).map((r) => ({ n: d * q + r, d, q, r })))
    .filter(
      ({ n, d, q, r }) =>
        n >= min &&
        n <= max &&
        // Nothing to borrow in the ones place when the product is taken away
        ((d * q) % 10) + (r % 10) < 10 &&
        // The answer must not already stand in the question
        q !== d &&
        q !== r,
    );

const ONE_DIGIT = range(2, 9);
const REMAINDERS = [...range(1, 9), ...range(10, 45, 5)];
const TENS_EVEN = divisions(TENS, ONE_DIGIT, [100, 300], [0]);
const TENS_LEFT = divisions(TENS, ONE_DIGIT, [100, 200], REMAINDERS);
const SHORT_EVEN = divisions(TWO_DIGITS, ONE_DIGIT, [20, 99], [0]);
const SHORT_LEFT = divisions(TWO_DIGITS, ONE_DIGIT, [20, 99], range(1, 9));
const LONG_EVEN = divisions(TWO_DIGITS, ONE_DIGIT, [100, 200], [0]);
const LONG_LEFT = divisions(TWO_DIGITS, ONE_DIGIT, [100, 200], range(1, 20));
const TWO_DIGIT_QUOTIENTS = range(11, 35).filter((q) => q % 10 <= 5);
const WIDE_DIVISORS = TWO_DIGITS.filter((d) => d < 35);
const WIDE_EVEN = divisions(WIDE_DIVISORS, TWO_DIGIT_QUOTIENTS, [120, 300], [0]);
const WIDE_LEFT = divisions(WIDE_DIVISORS, TWO_DIGIT_QUOTIENTS, [120, 300], range(1, 20));

const isWas = (n: number) => `${n}${copula(n) === '이에요' ? '이었' : '였'}습니다`;
const is = (text: number | string) => `${text}${copula(text)}`;

// a × k for one digit k. With a carry, 205 × 3 is easier as 200 × 3 and 5 × 3.
function byDigit(a: number, k: number): string {
  const rest = a % (a < 100 ? 10 : 100);
  const top = a - rest;
  if (!rest || !carries(a, k)) return `${a} × ${k} = ${a * k}`;
  return `${top} × ${k} = ${top * k}, ${rest} × ${k} = ${rest * k}\n${top * k} + ${rest * k} = ${because(a * k)} ${a} × ${k} = ${a * k}`;
}

// The first half of checking a division, said before it is worked out
const timesQuotient = (d: number, q: number) =>
  `나누는 수 ${josa(d, '과')} 몫 ${josa(q, '을')} 곱해요.\n${byDigit(d, q)}`;

function multiplySteps({ a, b }: Product): Step[] {
  const ones = b % 10;
  const tens = b - ones;
  const product = a * b;
  // "120 × 1 = 120, and 10 is ten times 1" would explain nothing
  const byTen = `어떤 수에 10을 곱하면 그 수 끝에 0이 하나 붙어요.\n그래서 ${a} × 10 = ${is(a * 10)}.`;
  if (b === 10) return [['10을 곱하기', byTen]];
  if (!ones) {
    return [
      [
        '몇을 먼저 곱하기',
        `${josa(b, '은')} ${b / 10}의 10배예요. 먼저 ${a}에 ${josa(b / 10, '을')} 곱해요.\n${byDigit(a, b / 10)}`,
      ],
      [
        '10배 하기',
        `곱하는 수가 10배가 되면 곱도 10배가 돼요.\n${product / 10}의 10배는 ${because(product)} ${a} × ${b} = ${is(product)}.`,
      ],
    ];
  }
  return [
    [
      '곱하는 수 나누기',
      `${josa(b, '은')} ${josa(tens, '과')} ${josa(ones, '으로')} 나눌 수 있어요.\n${a}에 ${josa(tens, '을')} 곱한 값과 ${josa(ones, '을')} 곱한 값을 더하면 돼요.`,
    ],
    [
      '몇십을 곱하기',
      tens === 10
        ? byTen
        : `먼저 ${a}에 ${josa(tens / 10, '을')} 곱해요.\n${byDigit(a, tens / 10)}\n${josa(tens, '은')} ${tens / 10}의 10배라서 ${a} × ${tens} = ${is(a * tens)}.`,
    ],
    ['몇을 곱하기', `이번에는 ${a}에 ${josa(ones, '을')} 곱해요.\n${byDigit(a, ones)}`],
    [
      '두 곱 더하기',
      `${a * tens} + ${a * ones} = ${product}\n그래서 ${a} × ${b} = ${is(product)}.`,
    ],
  ];
}

const multiplyHint = ({ b }: Product) =>
  b === 10
    ? '어떤 수에 10을 곱하면 그 수 끝에 0이 몇 개 붙는지 떠올려 보세요.'
    : b % 10
      ? `${josa(b, '을')} ${josa(b - (b % 10), '과')} ${josa(b % 10, '으로')} 나누어 각각 곱한 다음 더해 보세요.`
      : `${josa(b, '은')} ${b / 10}의 10배예요. 먼저 ${josa(b / 10, '을')} 곱하고 그 값을 10배 해 보세요.`;

const written = ({ n, d, q, r }: Division) => `${n} ÷ ${d} = ${q}${r ? ` ... ${r}` : ''}`;

function divideSteps(division: Division): Step[] {
  const { n, d, q, r } = division;
  if (q < 10 && !r) {
    return d % 10 || n % 10
      ? [
          [
            '곱셈으로 생각하기',
            `${d}에 어떤 수를 곱하면 ${josa(n, '이')} 되는지 찾아요.\n${q > 2 ? `${d} × ${q - 1} = ${d * (q - 1)}, ` : ''}${d} × ${q} = ${n}`,
          ],
          [
            '몫 구하기',
            `${n} 안에 ${josa(d, '이')} ${q}번 들어 있어요.\n그래서 ${n} ÷ ${d} = ${is(q)}.`,
          ],
        ]
      : [
          [
            '10이 몇 개인지 생각하기',
            `${josa(n, '은')} 10이 ${n / 10}개, ${josa(d, '은')} 10이 ${d / 10}개예요.\n그래서 ${n / 10} ÷ ${josa(d / 10, '을')} 계산하면 돼요.`,
          ],
          ['몫 구하기', `${n / 10} ÷ ${d / 10} = ${because(q)} ${n} ÷ ${d} = ${is(q)}.`],
        ];
  }
  const tens = q - (q % 10);
  const ones = q % 10;
  const left = n - d * tens;
  const whole: Step = ['몫 구하기', `남는 수 없이 나누어떨어지니까 ${n} ÷ ${d} = ${is(q)}.`];
  const small = `${d}보다 작으니까 더 나눌 수 없어요.\n${written(division)}`;
  if (!tens) {
    return [
      [
        '몫 찾기',
        `${d}에 어떤 수를 곱해야 ${josa(n, '을')} 넘지 않고 가장 가까운지 찾아요.\n${d} × ${q} = ${d * q}, ${d} × ${q + 1} = ${d * (q + 1)}\n${josa(d * (q + 1), '은')} ${n}보다 커서 뺄 수 없어요. 그래서 몫은 ${is(q)}.`,
      ],
      [
        '나머지 구하기',
        `${n}에서 ${josa(d * q, '을')} 빼고 남는 수가 나머지예요.\n${n} - ${d * q} = ${r}\n${josa(r, '은')} ${small}`,
      ],
    ];
  }
  // Which ten to take away is seen from the next one, which no longer fits: "14 × 10 = 140, 14 × 20 = 280"
  const first: Step = [
    '몇십 번 덜어 내기',
    `${d}씩 몇십 번 덜어 낼 수 있는지 먼저 봐요.\n${d} × ${tens} = ${d * tens}, ${d} × ${tens + 10} = ${d * (tens + 10)}\n${josa(d * (tens + 10), '은')} ${n}보다 커서 ${tens}번만 덜어 내요.\n${n} - ${d * tens} = ${left}`,
  ];
  if (!left) {
    return [
      first,
      ['몫 구하기', `남은 수가 없으니까 나누어떨어져요.\n그래서 ${n} ÷ ${d} = ${is(q)}.`],
    ];
  }
  if (left < d) {
    return [
      first,
      [
        '몫 찾기',
        `남은 ${josa(left, '은')} ${d}보다 작아서 더 덜어 낼 수 없어요.\n그래서 몫은 ${is(q)}.`,
      ],
      [
        '나머지 구하기',
        `더 덜어 낼 수 없어서 남은 ${josa(r, '이')} 나머지예요.\n${written(division)}`,
      ],
    ];
  }
  return [
    first,
    [
      '남은 수 나누기',
      `남은 ${josa(left, '을')} 다시 ${josa(d, '으로')} 나누어요.\n${
        d * ones === left
          ? `${d} × ${ones} = ${because(left)} ${ones}번 더 덜어 낼 수 있어요.`
          : `${d} × ${ones} = ${d * ones}, ${d} × ${ones + 1} = ${d * (ones + 1)}\n${josa(d * (ones + 1), '은')} ${left}보다 커서 ${ones}번만 더 덜어 내요.`
      }\n모두 ${tens} + ${ones} = ${q}번 덜어 냈으니까 몫은 ${is(q)}.`,
    ],
    r
      ? [
          '나머지 구하기',
          `남은 ${left}에서 ${josa(d * ones, '을')} 빼고 남는 수가 나머지예요.\n${left} - ${d * ones} = ${r}\n${josa(r, '은')} ${small}`,
        ]
      : whole,
  ];
}

const divideHint = ({ n, d, q, r }: Division) =>
  q > 9
    ? `먼저 ${d}의 몇십 배를 덜어 내고, 남은 수를 다시 ${josa(d, '으로')} 나누어 보세요.`
    : r
      ? `${d}에 어떤 수를 곱하면 ${josa(n, '을')} 넘지 않으면서 가장 가까운지 찾아보세요.`
      : d % 10 || n % 10
        ? `${d}에 어떤 수를 곱하면 ${josa(n, '이')} 되는지 생각해 보세요.`
        : `${josa(n, '과')} ${josa(d, '은')} 각각 10이 몇 개인 수인지 생각해 보세요.`;

// Asks for the quotient or the remainder of one division, never both at once
function askDivision(subtopic: string, division: Division): Draft {
  const { n, d, q, r } = division;
  const part = r ? pickOne(['몫', '나머지']) : '몫';
  const answer = part === '몫' ? q : r;
  const takeAway = !r && Math.random() < 0.5;
  return {
    subtopic,
    question: r
      ? `${n} ÷ ${d}의 몫과 나머지를 구할 때, ${josa(part, '은')} 얼마인가요?`
      : takeAway
        ? `${n}에서 ${d}씩 덜어 내면 몇 번 덜어 낼 수 있나요?`
        : `${n} ÷ ${d}의 몫은 얼마인가요?`,
    hint: divideHint(division),
    correctAnswer: answer,
    explanations: steps(
      takeAway && [
        '나눗셈으로 나타내기',
        `${d}씩 몇 번 덜어 낼 수 있는지는 ${n} ÷ ${d}의 몫과 같아요.`,
      ],
      ...divideSteps(division),
      !!r && ['답 구하기', `${josa(part, '은')} ${is(answer)}.`],
      takeAway && ['답 구하기', `${n}에서 ${d}씩 ${q}번 덜어 낼 수 있어요.`],
    ),
  };
}

const BY_TENS_NAME = '세 자리 수 × 몇십';

const times = (subtopic: string, pool: Product[]) => (): Draft => {
  const p = pickOne(pool);
  return {
    subtopic,
    question: `${p.a} × ${josa(p.b, '은')} 얼마인가요?`,
    hint: multiplyHint(p),
    correctAnswer: p.a * p.b,
    explanations: steps(...multiplySteps(p)),
  };
};

// "12 × 3 = 36입니다. 120 × 30은?": only the zeros are left to think about
function timesByZeros(): Draft {
  const { a, b } = pickOne(BY_TENS.filter((p) => p.a % 10 === 0));
  const zeros = a % 100 ? 10 : 100;
  const [x, y] = [a / zeros, b / 10];
  return {
    subtopic: BY_TENS_NAME,
    question: `${x} × ${y} = ${x * y}입니다. ${a} × ${josa(b, '은')} 얼마인가요?`,
    hint: `${josa(a, '은')} ${x}의 ${zeros}배이고 ${josa(b, '은')} ${y}의 10배예요. 곱은 몇 배가 될까요?`,
    correctAnswer: a * b,
    explanations: steps(
      [
        '몇 배인지 알아보기',
        `${josa(a, '은')} ${x}의 ${zeros}배예요.\n${josa(b, '은')} ${y}의 10배예요.`,
      ],
      [
        '곱은 몇 배인지 알아보기',
        `${zeros}배의 10배는 ${zeros * 10}배예요.\n그래서 곱도 ${x * y}의 ${zeros * 10}배가 돼요.`,
      ],
      [
        '곱 구하기',
        `${x * y}의 ${zeros * 10}배는 끝에 0을 ${zeros === 10 ? 2 : 3}개 붙인 수예요.\n그래서 ${a} × ${b} = ${is(a * b)}.`,
      ],
    ),
  };
}

// What is asked, what the story gives in its own words, and the answer said in full
type Story<T> = {
  question: (values: T) => string;
  given: (values: T) => string;
  answer: (result: number) => string;
};
const MULTIPLY_STORIES: Story<Product>[] = [
  {
    question: ({ a, b }) =>
      `색종이가 한 상자에 ${a}장씩 들어 있습니다. ${b}상자에 들어 있는 색종이는 모두 몇 장인가요?`,
    given: ({ a, b }) => `색종이가 ${a}장씩 ${b}상자 있어요.`,
    answer: (total) => `색종이는 모두 ${total}장이에요.`,
  },
  {
    question: ({ a, b }) =>
      `${KID_CALL}는 줄넘기를 하루에 ${a}번씩 ${b}일 동안 했습니다. 줄넘기를 모두 몇 번 했나요?`,
    given: ({ a, b }) => `줄넘기를 ${a}번씩 ${b}일 동안 했어요.`,
    answer: (total) => `줄넘기를 모두 ${total}번 했어요.`,
  },
  {
    question: ({ a, b }) =>
      `${KID_CALL}는 우유를 하루에 ${a}mL씩 마십니다. ${b}일 동안 마시는 우유는 모두 몇 mL인가요?`,
    given: ({ a, b }) => `우유를 ${a}mL씩 ${b}일 동안 마셔요.`,
    answer: (total) => `마시는 우유는 모두 ${total}mL예요.`,
  },
  {
    question: ({ a, b }) =>
      `한 바퀴가 ${a}m인 산책길이 있습니다. ${KID_CALL}가 이번 달에 이 길을 ${b}바퀴 걸었다면 걸은 거리는 모두 몇 m인가요?`,
    given: ({ a, b }) => `${a}m씩 ${b}바퀴를 걸었어요.`,
    answer: (total) => `걸은 거리는 모두 ${total}m예요.`,
  },
];
const DIVIDE_STORIES: Story<Division>[] = [
  {
    question: ({ n, d }) =>
      `사탕 ${n}개를 한 봉지에 ${d}개씩 담으려고 합니다. 봉지는 몇 개 필요한가요?`,
    given: ({ n, d }) => `사탕 ${n}개를 ${d}개씩 묶으면 몇 묶음인지 구해요.`,
    answer: (q) => `봉지는 ${q}개 필요해요.`,
  },
  {
    question: ({ n, d }) =>
      `${n}쪽인 책을 하루에 ${d}쪽씩 읽으려고 합니다. 모두 읽는 데 며칠이 걸리나요?`,
    given: ({ n, d }) => `${n}쪽을 ${d}쪽씩 나누면 며칠 동안 읽는지 구해요.`,
    answer: (q) => `모두 읽는 데 ${q}일이 걸려요.`,
  },
  {
    question: ({ n, d }) => `길이가 ${n}cm인 리본을 ${d}cm씩 자르면 모두 몇 도막이 되나요?`,
    given: ({ n, d }) => `${n}cm를 ${d}cm씩 자르면 몇 도막인지 구해요.`,
    answer: (q) => `리본은 모두 ${q}도막이 돼요.`,
  },
  {
    question: ({ n, d }) =>
      `색종이 ${n}장을 ${d}명에게 똑같이 나누어 주려고 합니다. 한 명에게 몇 장씩 줄 수 있나요?`,
    given: ({ n, d }) => `색종이 ${n}장을 ${d}명이 똑같이 나누어 가져요.`,
    answer: (q) => `한 명에게 ${q}장씩 줄 수 있어요.`,
  },
];

const story = (multiply: Product[], divide: Division[]) => (): Draft => {
  const subtopic = '곱셈과 나눗셈 문장제';
  if (Math.random() < 0.5) {
    const p = pickOne(multiply);
    const { question, given, answer } = pickOne(MULTIPLY_STORIES);
    return {
      subtopic,
      question: question(p),
      hint: `${josa(p.a, '이')} ${p.b}번 있는 것과 같으니까 곱셈식을 세워 보세요. ${multiplyHint(p)}`,
      correctAnswer: p.a * p.b,
      explanations: steps(
        [
          '식 세우기',
          `${given(p)}\n${josa(p.a, '을')} ${p.b}번 더하는 것과 같으니까 ${p.a} × ${josa(p.b, '을')} 계산해요.`,
        ],
        ...multiplySteps(p),
        ['답 구하기', answer(p.a * p.b)],
      ),
    };
  }
  const division = pickOne(divide);
  const { question, given, answer } = pickOne(DIVIDE_STORIES);
  return {
    subtopic,
    question: question(division),
    hint: `같은 양씩 나누는 상황이니까 나눗셈식을 세워 보세요. ${divideHint(division)}`,
    correctAnswer: division.q,
    explanations: steps(
      [
        '식 세우기',
        `${given(division)}\n그래서 ${division.n} ÷ ${josa(division.d, '을')} 계산해요.`,
      ],
      ...divideSteps(division),
      ['답 구하기', answer(division.q)],
    ),
  };
};

const PARTIAL = '부분 곱으로 나누어 곱하기';

function partialProduct(): Draft {
  const { a, b } = pickOne(NO_CARRY);
  const ones = b % 10;
  const tens = b - ones;
  const split = `${josa(b, '은')} ${josa(tens, '과')} ${josa(ones, '으로')} 나눌 수 있어요.`;
  if (Math.random() < 0.5) {
    return {
      subtopic: PARTIAL,
      question: `${a} × ${tens} = ${a * tens}, ${a} × ${ones} = ${a * ones}입니다. ${a} × ${josa(b, '은')} 얼마인가요?`,
      hint: `${josa(b, '을')} ${josa(tens, '과')} ${josa(ones, '으로')} 나누어 곱했어요. 두 곱을 어떻게 하면 될까요?`,
      correctAnswer: a * b,
      explanations: steps(
        [
          '곱하는 수 나누어 보기',
          `${split}\n그래서 ${a} × ${josa(tens, '과')} ${a} × ${josa(ones, '을')} 더하면 ${a} × ${josa(b, '이')} 돼요.`,
        ],
        [
          '두 곱 더하기',
          `${a * tens} + ${a * ones} = ${a * b}\n그래서 ${a} × ${b} = ${is(a * b)}.`,
        ],
      ),
    };
  }
  // 301 × 1 is 301, which already stands in the question
  const part = ones === 1 ? tens : pickOne([tens, ones]);
  return {
    subtopic: PARTIAL,
    question: `${a} × ${josa(b, '을')} ${a} × ${josa(tens, '과')} ${a} × ${josa(ones, '으로')} 나누어 계산하려고 합니다. ${a} × ${josa(part, '은')} 얼마인가요?`,
    hint:
      part === tens
        ? multiplyHint({ a, b: tens })
        : `${a}의 각 자리 숫자에 ${josa(ones, '을')} 곱해 보세요. 0이 있는 자리도 잊지 마세요.`,
    correctAnswer: a * part,
    explanations: steps(
      ['곱하는 수 나누어 보기', `${split}\n그중에서 ${a} × ${josa(part, '을')} 구해요.`],
      ...(part === tens
        ? multiplySteps({ a, b: tens })
        : ([
            [
              '몇을 곱하기',
              `${a}의 각 자리 숫자에 ${josa(ones, '을')} 곱해요.\n${a} × ${ones} = ${is(a * ones)}.`,
            ],
          ] as Step[])),
    ),
  };
}

function partialFactor(): Draft {
  // 10, 20 and 30 come equally often, though most pairs without a carry have a 몇십몇 below 20
  const tens = pickOne([10, 20, 30]);
  const { a, b } = pickOne(NO_CARRY.filter((p) => p.b - (p.b % 10) === tens));
  const ones = b % 10;
  // The tens are asked more often: taking the 2 of 23 for 2 instead of 20 is the usual mistake
  const [given, asked] = Math.random() < 0.7 ? [ones, tens] : [tens, ones];
  return {
    subtopic: PARTIAL,
    question: `${a} × ${josa(b, '은')} ${a} × ${josa(given, '과')} ${a} × □를 더한 값과 같습니다. □에 알맞은 수는 얼마인가요?`,
    hint: `${josa(b, '을')} 몇십과 몇으로 나누어 보세요.`,
    correctAnswer: asked,
    explanations: steps(
      [
        '곱하는 수 나누어 보기',
        `${b}의 십의 자리 숫자 ${josa(tens / 10, '은')} ${josa(tens, '을')} 나타내요.\n그래서 ${josa(b, '은')} ${josa(tens, '과')} ${josa(ones, '으로')} 나눌 수 있어요.`,
      ],
      [
        '두 곱으로 나타내기',
        `${a} × ${josa(b, '은')} ${a} × ${josa(tens, '과')} ${a} × ${josa(ones, '을')} 더한 값이에요.`,
      ],
      ['□ 구하기', `${a} × ${josa(given, '은')} 이미 있어요.\n그래서 □는 남은 ${is(asked)}.`],
    ),
  };
}

// 198 or 203: a few steps from a whole number of hundreds
function nearTo(hundreds: number) {
  const gap = pickOne([1, 2, 3, 4]);
  return hundreds > 100 && Math.random() < 0.5 ? hundreds - gap : hundreds + gap;
}

// A 몇백 and a 몇십 whose product has at most four digits
const ROUND_PAIRS = [100, 200, 300, 400].flatMap((hundreds) =>
  TENS.filter((b) => b <= 60 && hundreds * b <= MAX_PRODUCT).map((b) => ({ hundreds, b })),
);
const ROUND_PRODUCTS = [...new Set(ROUND_PAIRS.map(({ hundreds, b }) => hundreds * b))];

function estimateProduct(): Draft {
  // The answer is picked first: three of the eight pairs give 6000
  const about = pickOne(ROUND_PRODUCTS);
  const { hundreds, b } = pickOne(ROUND_PAIRS.filter((p) => p.hundreds * p.b === about));
  const near = nearTo(hundreds);
  const gap = Math.abs(near - hundreds);
  const other = near < hundreds ? hundreds - 100 : hundreds + 100;
  return {
    subtopic: '어림하여 곱 구하기',
    question: pickOne([
      `${near} × ${josa(b, '을')} 어림셈으로 구하려고 합니다. ${josa(near, '을')} 가장 가까운 몇백으로 어림하여 계산하면 약 얼마인가요?`,
      `클립이 한 상자에 ${near}개씩 들어 있습니다. ${josa(near, '을')} 가장 가까운 몇백으로 어림하면 ${b}상자에 든 클립은 약 몇 개인가요?`,
    ]),
    hint: `${josa(near, '이')} 어느 몇백에 가까운지 먼저 생각해 보세요. 몇백으로 바꾸면 0을 빼고 쉽게 곱할 수 있어요.`,
    correctAnswer: about,
    explanations: steps(
      [
        '몇백으로 어림하기',
        `${josa(near, '은')} ${josa(Math.min(hundreds, other), '과')} ${Math.max(hundreds, other)} 사이의 수예요.\n${hundreds}까지는 ${gap}, ${other}까지는 ${100 - gap}만큼 떨어져 있어요.\n그래서 ${hundreds}에 더 가까워요.`,
      ],
      [
        '어림한 수로 계산하기',
        `${hundreds / 100} × ${b / 10} = ${about / 1000}에 0을 3개 붙이면 돼요.\n${hundreds} × ${b} = ${about}\n그래서 약 ${is(about)}.`,
      ],
    ),
  };
}

function estimateQuotient(): Draft {
  const { n, d, q } = pickOne(TENS_EVEN.filter((x) => x.d <= 60 && x.n > 100));
  const shift = () => pickOne([-3, -2, -1, 1, 2, 3]);
  const [a, b] = [n + shift(), d + shift()];
  return {
    subtopic: '어림하여 몫 구하기',
    question: `${a} ÷ ${b}의 몫을 어림하려고 합니다. 두 수를 각각 일의 자리 숫자가 0인 가장 가까운 수로 바꾸어 계산하면 몫은 약 얼마인가요?`,
    hint: `${josa(a, '과')} ${josa(b, '을')} 계산하기 쉬운 가까운 수로 각각 바꾼 다음 나누어 보세요.`,
    correctAnswer: q,
    explanations: steps(
      [
        '가까운 수로 어림하기',
        `${josa(a, '은')} ${n}에 가장 가까워요.\n${josa(b, '은')} ${d}에 가장 가까워요.`,
      ],
      [
        '어림한 수로 계산하기',
        `${josa(n, '은')} 10이 ${n / 10}개, ${josa(d, '은')} 10이 ${d / 10}개예요.\n${n / 10} ÷ ${d / 10} = ${because(q)} ${n} ÷ ${d} = ${is(q)}.`,
      ],
      ['답 구하기', `어림하여 계산한 몫은 약 ${is(q)}.`],
    ),
  };
}

function inverse(): Draft {
  const { n, d, q } = pickOne([...TENS_EVEN, ...SHORT_EVEN]);
  const subtopic = '곱셈과 나눗셈의 관계';
  if (Math.random() < 0.5) {
    return {
      subtopic,
      question: `□ × ${d} = ${n}에서 □에 알맞은 수는 얼마인가요?`,
      hint: '곱셈식은 나눗셈식으로 바꾸어 나타낼 수 있어요. 곱을 아는 수로 나누어 보세요.',
      correctAnswer: q,
      explanations: steps(
        [
          '나눗셈식으로 바꾸기',
          `□에 ${josa(d, '을')} 곱해서 ${josa(n, '이')} 되었어요.\n그러니까 ${josa(n, '을')} ${josa(d, '으로')} 나누면 □가 나와요.\n□ = ${n} ÷ ${d}`,
        ],
        [
          '□ 구하기',
          `${d} × ${q} = ${because(n)} ${n} ÷ ${d} = ${is(q)}.\n그래서 □에 알맞은 수는 ${is(q)}.`,
        ],
      ),
    };
  }
  return {
    subtopic,
    question: `□ ÷ ${d} = ${q}에서 □에 알맞은 수는 얼마인가요?`,
    hint: '나눗셈식은 곱셈식으로 바꾸어 나타낼 수 있어요. 나누는 수와 몫을 이용해 보세요.',
    correctAnswer: n,
    explanations: steps(
      [
        '곱셈식으로 바꾸기',
        `□ 안에 ${josa(d, '이')} ${q}번 들어 있다는 뜻이에요.\n그래서 □ = ${d} × ${q}`,
      ],
      ['□ 구하기', `${byDigit(d, q)}\n그래서 □에 알맞은 수는 ${is(n)}.`],
    ),
  };
}

function checkDivision(): Draft {
  const { n, d, q, r } = pickOne([pickOne(TENS_LEFT), pickOne(SHORT_LEFT), pickOne(LONG_LEFT)]);
  const subtopic = '계산이 맞는지 확인하기';
  const multiply: Step = ['나누는 수와 몫 곱하기', timesQuotient(d, q)];
  if (Math.random() < 0.35) {
    return {
      subtopic,
      question: `${n} ÷ ${d}의 몫은 ${q}입니다. 계산이 맞는지 확인할 때 ${d} × ${q}에 얼마를 더하면 ${josa(n, '이')} 되나요?`,
      hint: '나누는 수와 몫의 곱에 나머지를 더하면 나누어지는 수가 돼요.',
      correctAnswer: r,
      explanations: steps(
        [
          '확인하는 방법 떠올리기',
          '나누는 수와 몫을 곱한 다음 나머지를 더하면 나누어지는 수가 돼요.',
        ],
        multiply,
        [
          '더할 수 구하기',
          `${d * q}에 얼마를 더해야 ${josa(n, '이')} 되는지 구해요.\n${n} - ${d * q} = ${r}\n그래서 ${josa(r, '을')} 더하면 돼요. 이 수가 나머지예요.`,
        ],
      ),
    };
  }
  const box = Math.random() < 0.5;
  return {
    subtopic,
    question: box
      ? `□ ÷ ${d} = ${q} ... ${r}에서 □에 알맞은 수는 얼마인가요?`
      : `어떤 수를 ${josa(d, '으로')} 나누었더니 몫이 ${q}, 나머지가 ${isWas(r)}. 어떤 수는 얼마인가요?`,
    hint: '나누는 수와 몫을 곱한 값에 나머지를 더하면 나누어지는 수가 돼요.',
    correctAnswer: n,
    explanations: steps(
      [
        '나누어지는 수 되돌리기',
        `${d}씩 ${q}묶음을 덜어 내고 ${josa(r, '이')} 남았어요.\n그러니까 ${d} × ${q}에 ${josa(r, '을')} 더하면 처음 수가 돼요.`,
      ],
      multiply,
      [
        '나머지 더하기',
        `${d * q} + ${r} = ${n}\n그래서 ${box ? '□에 알맞은 수는' : '어떤 수는'} ${is(n)}.`,
      ],
    ),
  };
}

function largestRemainder(): Draft {
  const d = randomInt(12, 65);
  const subtopic = '나누는 수와 나머지의 관계';
  const rule = '나머지는 나누는 수보다 항상 작아요.';
  return Math.random() < 0.7
    ? {
        subtopic,
        question: `어떤 수를 ${josa(d, '으로')} 나눌 때 나올 수 있는 나머지 중에서 가장 큰 수는 얼마인가요?`,
        hint: '나머지와 나누는 수 중에서 어느 것이 더 커야 하는지 생각해 보세요.',
        correctAnswer: d - 1,
        explanations: steps(
          [
            '나머지의 크기 알아보기',
            `${rule}\n남은 수가 ${josa(d, '과')} 같거나 크면 ${josa(d, '을')} 한 번 더 덜어 낼 수 있어요.`,
          ],
          [
            '가장 큰 나머지 구하기',
            `${d}보다 작은 수 중에서 가장 큰 수를 찾아요.\n${d} - 1 = ${because(d - 1)} 가장 큰 나머지는 ${is(d - 1)}.`,
          ],
        ),
      }
    : {
        subtopic,
        question: `어떤 수로 나눌 때 나올 수 있는 나머지 중에서 가장 큰 수가 ${d - 1}입니다. 어떤 수는 얼마인가요?`,
        hint: '나머지와 나누는 수 중에서 어느 것이 더 커야 하는지 생각해 보세요.',
        correctAnswer: d,
        explanations: steps(
          [
            '나머지의 크기 알아보기',
            `${rule}\n그래서 가장 큰 나머지는 나누는 수보다 1만큼 작아요.`,
          ],
          [
            '어떤 수 구하기',
            `나누는 수는 가장 큰 나머지보다 1만큼 커요.\n${d - 1} + 1 = ${because(d)} 어떤 수는 ${is(d)}.`,
          ],
        ),
      };
}

const CIRCLED = '①②③';
const choiceLines = (choices: string[]) => choices.map((c, i) => `\n${CIRCLED[i]} ${c}`).join('');

function quotientLength(): Draft {
  // The left two digits of the dividend against the divisor decide how long the quotient is
  const asked = pickOne([1, 2]);
  const lengths = shuffle([asked, 3 - asked, 3 - asked]);
  const used = new Set<number>();
  const choices = lengths.map((length) => {
    let left: number;
    let d: number;
    do {
      left = randomInt(12, 25);
      d = length === 2 ? left - randomInt(0, 9) : left + randomInt(1, 9);
    } while (d < 12 || used.has(d) || used.has(left));
    used.add(d).add(left);
    return { n: left * 10 + pickOne([0, 0, 5]), d, left, length };
  });
  const answer = lengths.indexOf(asked) + 1;
  const name = asked === 2 ? '두' : '한';
  return {
    subtopic: '몫의 자릿수 알아보기',
    question: `몫이 ${name} 자리 수인 나눗셈은 몇 번인가요?${choiceLines(choices.map(({ n, d }) => `${n} ÷ ${d}`))}`,
    hint: '나누어지는 수의 왼쪽 두 자리 수와 나누는 수의 크기를 비교해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '몫의 자릿수를 정하는 방법',
        '나누어지는 수의 왼쪽 두 자리 수와 나누는 수를 비교해요.\n왼쪽 두 자리 수가 같거나 크면 몫은 두 자리 수예요.\n왼쪽 두 자리 수가 더 작으면 몫은 한 자리 수예요.\n나누는 수를 10번 이상 덜어 낼 수 있는지 보는 거예요.',
      ],
      [
        '하나씩 비교하기',
        choices
          .map(
            ({ n, d, left, length }, i) =>
              `${CIRCLED[i]} ${n} ÷ ${d}: ${josa(left, '은')} ${left === d ? `${josa(d, '과')} 같아서` : `${d}보다 ${length === 1 ? '작아서' : '커서'}`} 몫은 ${length === 1 ? '한' : '두'} 자리 수예요.`,
          )
          .join('\n'),
      ],
      ['답 고르기', `몫이 ${name} 자리 수인 나눗셈은 ${answer}번이에요.`],
    ),
  };
}

// The guess is one off the quotient, and the remainder asked for must not be the same number
const FIXABLE = LONG_LEFT.filter(({ q, r }) => q >= 3 && q <= 8 && Math.abs(q - r) > 1);

function fixQuotient(): Draft {
  const division = pickOne(FIXABLE);
  const { n, d, q, r } = division;
  const over = Math.random() < 0.5;
  const guess = over ? q + 1 : q - 1;
  const product = d * guess;
  const left = n - product;
  return {
    subtopic: '어림한 몫 고치기',
    question: over
      ? `${n} ÷ ${d}의 몫을 ${josa(guess, '으로')} 어림했더니 ${d} × ${guess} = ${product}입니다. ${josa(product, '은')} ${n}보다 커서 뺄 수 없습니다. 몫을 바르게 고쳤을 때 나머지는 얼마인가요?`
      : `${n} ÷ ${d}의 몫을 ${josa(guess, '으로')} 어림했더니 ${josa(left, '이')} 남았습니다. 남은 수가 나누는 수보다 큽니다. 몫을 바르게 고쳤을 때 나머지는 얼마인가요?`,
    hint: over
      ? '뺄 수 없으면 몫을 너무 크게 어림한 거예요. 몫을 하나 작게 해 보세요.'
      : '남은 수가 나누는 수보다 크면 몫을 너무 작게 어림한 거예요. 몫을 하나 크게 해 보세요.',
    correctAnswer: r,
    explanations: steps(
      [
        '몫 고치기',
        over
          ? `${josa(product, '은')} ${n}보다 커서 뺄 수 없어요. 몫을 너무 크게 어림했어요.\n몫을 1만큼 작게 해요. ${guess} - 1 = ${q}`
          : `남은 ${josa(left, '은')} 나누는 수 ${d}보다 커요. ${josa(d, '을')} 한 번 더 뺄 수 있어요.\n몫을 1만큼 크게 해요. ${guess} + 1 = ${q}`,
      ],
      [
        '나머지 구하기',
        // Both ways go on from the number in the question, with no new multiplication
        over
          ? `${d} × ${josa(q, '은')} ${product}에서 ${josa(d, '을')} 한 번 뺀 값이에요.\n${product} - ${d} = ${d * q}\n${n} - ${d * q} = ${r}`
          : `남은 ${left}에서 ${josa(d, '을')} 한 번 더 빼요.\n${left} - ${d} = ${r}`,
      ],
      [
        '확인하기',
        `${josa(r, '은')} 나누는 수 ${d}보다 작아서 더 뺄 수 없어요.\n${written(division)}\n그래서 나머지는 ${is(r)}.`,
      ],
    ),
  };
}

function findMistake(): Draft {
  const { a, b } = pickOne(NO_CARRY);
  const ones = b % 10;
  const tens = b - ones;
  const right = [a * ones, a * tens];
  const answer = randomInt(1, 3);
  // The three usual slips: a dropped 0, 20 taken for 2, and a wrong sum
  const first = answer === 1 ? Number(String(a).replace('0', '')) * ones : right[0];
  const second = answer === 2 ? right[1] / 10 : right[1];
  const sum = first + second + (answer === 3 ? pickOne([-100, 100]) : 0);
  const wrong = (value: number) => `${josa(value, '으로')} 계산했으니까 틀렸어요.`;
  return {
    subtopic: '잘못 계산한 곳 찾기',
    question: `${KID_CALL}가 ${a} × ${josa(b, '을')} 계산한 과정입니다. 처음으로 잘못 계산한 곳은 몇 번인가요?${choiceLines(
      [
        `${a} × ${josa(ones, '을')} ${josa(first, '으로')} 계산`,
        `${a} × ${josa(tens, '을')} ${josa(second, '으로')} 계산`,
        `두 곱을 더하여 ${josa(sum, '으로')} 계산`,
      ],
    )}`,
    hint: '①부터 차례로 직접 계산하면서 같은 값이 나오는지 비교해 보세요. 0의 개수도 잘 살펴보세요.',
    correctAnswer: answer,
    // Checked in order, and no further than the first slip
    explanations: steps(
      [
        '①번 확인하기',
        `${a} × ${ones} = ${right[0]}\n${answer === 1 ? `${wrong(first)} ${a}에 있는 0을 빠뜨렸어요.` : '①번은 맞아요.'}`,
      ],
      answer >= 2 && [
        '②번 확인하기',
        `${b}의 십의 자리 숫자 ${josa(tens / 10, '은')} ${josa(tens, '을')} 나타내요.\n${a} × ${tens} = ${right[1]}\n${answer === 2 ? `${wrong(second)} ${josa(tens, '을')} ${josa(tens / 10, '으로')} 보고 곱했어요.` : '②번도 맞아요.'}`,
      ],
      answer === 3 && ['③번 확인하기', `${right[0]} + ${right[1]} = ${a * b}\n${wrong(sum)}`],
      [
        '답 고르기',
        `${answer < 3 ? `바르게 계산하면 ${right[0]} + ${right[1]} = ${is(a * b)}.\n` : ''}처음으로 잘못 계산한 곳은 ${answer}번이에요.`,
      ],
    ),
  };
}

const MISREAD = TENS_EVEN.filter(({ n, d }) => carries(n, d) <= 1 && n * d <= MAX_PRODUCT);

function correctOperation(): Draft {
  const subtopic = '바르게 계산한 값 구하기';
  if (Math.random() < 0.5) {
    const { n, d, q } = pickOne(MISREAD);
    return {
      subtopic,
      question: `어떤 수에 ${josa(d, '을')} 곱해야 할 것을 잘못하여 ${josa(d, '으로')} 나누었더니 몫이 ${q}이고 나누어떨어졌습니다. 바르게 계산한 값은 얼마인가요?`,
      hint: '잘못 계산한 나눗셈식을 곱셈식으로 바꾸어 어떤 수를 먼저 구해 보세요.',
      correctAnswer: n * d,
      explanations: steps(
        [
          '어떤 수 구하기',
          `어떤 수를 ${josa(d, '으로')} 나눈 몫이 ${is(q)}.\n어떤 수 안에 ${josa(d, '이')} ${q}번 들어 있다는 뜻이에요.\n${d} × ${q} = ${because(n)} 어떤 수는 ${is(n)}.`,
        ],
        [
          '바르게 계산하기',
          `이제 ${n}에 ${josa(d, '을')} 곱해요. 먼저 ${josa(d / 10, '을')} 곱하고 10배 해요.\n${byDigit(n, d / 10)}\n${(n * d) / 10}의 10배는 ${because(n * d)} 바르게 계산한 값은 ${is(n * d)}.`,
        ],
      ),
    };
  }
  const { n, d, q } = pickOne([...TENS_EVEN.filter((x) => x.n <= 200), ...LONG_EVEN]);
  // "60을 뺐더니 60이 되었습니다" reads oddly
  const added = n === d * 2 || Math.random() < 0.5;
  const wrong = added ? n + d : n - d;
  return {
    subtopic,
    question: `어떤 수를 ${josa(d, '으로')} 나누어야 할 것을 잘못하여 ${josa(d, '을')} ${added ? '더했더니' : '뺐더니'} ${josa(wrong, '이')} 되었습니다. 바르게 계산한 몫은 얼마인가요?`,
    hint: '잘못 계산한 식을 이용하여 어떤 수를 먼저 구해 보세요.',
    correctAnswer: q,
    explanations: steps(
      [
        '어떤 수 구하기',
        `${josa(d, '을')} ${added ? '더해서' : '빼서'} ${josa(wrong, '이')} 되었어요. 다시 ${josa(d, '을')} ${added ? '빼면' : '더하면'} 어떤 수가 나와요.\n${wrong} ${added ? '-' : '+'} ${d} = ${n}`,
      ],
      [
        '바르게 계산하기',
        `이제 ${josa(n, '을')} ${josa(d, '으로')} 나누어요.\n${d} × ${q} = ${because(n)} ${n} ÷ ${d} = ${is(q)}.\n그래서 바르게 계산한 몫은 ${is(q)}.`,
      ],
    ),
  };
}

function pickEstimate(): Draft {
  const tens = pickOne([20, 30, 40]);
  const hundreds = randomInt(1, Math.min(4, Math.floor(4000 / 100 / tens))) * 100;
  const near = nearTo(hundreds);
  const b = tens + pickOne([-1, 1]);
  const product = near * b;
  const about = hundreds * tens;
  const far = product > 3000 && Math.random() < 0.7 ? product - 2000 : product + 2000;
  const choices = shuffle([product, far, Math.round(product / 10)]);
  const answer = choices.indexOf(product) + 1;
  return {
    subtopic: '어림하여 알맞은 곱 고르기',
    question: `${near} × ${josa(b, '을')} 어림셈으로 생각할 때, 계산 결과로 알맞은 것은 몇 번인가요?${choiceLines(choices.map(String))}`,
    hint: '끝까지 계산하지 않아도 돼요. 두 수를 가까운 몇백과 몇십으로 바꾸어 곱한 값과 비교해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '가까운 수로 어림하기',
        `${josa(near, '은')} ${hundreds}에 가까워요.\n${josa(b, '은')} ${tens}에 가까워요.`,
      ],
      [
        '어림한 수로 계산하기',
        `${hundreds / 100} × ${tens / 10} = ${about / 1000}에 0을 3개 붙이면 돼요.\n${hundreds} × ${tens} = ${about}`,
      ],
      [
        '답 고르기',
        `세 수 중에서 ${about}에 가장 가까운 수는 ${is(product)}.\n그래서 알맞은 것은 ${answer}번이에요.`,
      ],
    ),
  };
}

function dividendFromQuotient(): Draft {
  const { n, d, q } = pickOne(
    [...TENS_EVEN, ...LONG_EVEN, ...SHORT_EVEN].filter((x) => x.n >= 60 && x.n + x.d <= 200),
  );
  const smallest = Math.random() < 0.25;
  const answer = smallest ? n : n + d - 1;
  return {
    subtopic: '몫을 알 때 나누어지는 수 구하기',
    question: `어떤 수를 ${josa(d, '으로')} 나누었더니 몫이 ${isWas(q)}. 어떤 수가 될 수 있는 수 중에서 가장 ${smallest ? '작은' : '큰'} 수는 얼마인가요?`,
    hint: `나머지가 가장 ${smallest ? '작을' : '클'} 때를 생각해 보세요. 나머지는 나누는 수보다 작아야 해요.`,
    correctAnswer: answer,
    explanations: steps(
      [
        '어떤 수 나타내기',
        `어떤 수는 ${d} × ${q}에 나머지를 더한 수예요.\n나머지가 ${smallest ? '작을수록 어떤 수도 작아져요' : '클수록 어떤 수도 커져요'}.`,
      ],
      [
        '나머지 정하기',
        smallest
          ? '나머지가 없을 때, 곧 나누어떨어질 때 어떤 수가 가장 작아요.'
          : `나머지는 나누는 수 ${d}보다 작아야 해요.\n가장 큰 나머지는 ${d} - 1 = ${is(d - 1)}.`,
      ],
      [
        '나누는 수와 몫 곱하기',
        `${timesQuotient(d, q)}${smallest ? `\n더할 나머지가 없으니까 가장 작은 수는 ${is(n)}.` : ''}`,
      ],
      !smallest && [
        '나머지 더하기',
        `${n} + ${d - 1} = ${answer}\n그래서 가장 큰 수는 ${is(answer)}.`,
      ],
    ),
  };
}

// What the remainder means in the story decides the answer
const REMAINDER_STORIES: {
  question: (x: Division) => string;
  given: (x: Division) => string;
  answer: (x: Division) => number;
  last: (x: Division, answer: number) => string;
}[] = [
  {
    question: ({ n, d }) =>
      `학생 ${n}명이 한 대에 ${d}명씩 탈 수 있는 버스에 모두 타려고 합니다. 버스는 적어도 몇 대 필요한가요?`,
    given: ({ n, d }) => `학생 ${n}명이 ${d}명씩 타요.`,
    answer: ({ q }) => q + 1,
    last: ({ d, q, r }, a) =>
      `${q}대에 ${d}명씩 타면 ${r}명이 남아요.\n남은 학생도 타야 하니까 버스가 1대 더 필요해요.\n${q} + 1 = ${because(a)} 적어도 ${a}대가 필요해요.`,
  },
  {
    question: ({ n, d }) =>
      `귤 ${n}개를 한 상자에 ${d}개까지 담을 수 있습니다. 귤을 모두 담으려면 상자는 적어도 몇 개 필요한가요?`,
    given: ({ n, d }) => `귤 ${n}개를 ${d}개씩 담아요.`,
    answer: ({ q }) => q + 1,
    last: ({ d, q, r }, a) =>
      `${q}상자에 ${d}개씩 담으면 ${r}개가 남아요.\n남은 귤도 담아야 하니까 상자가 1개 더 필요해요.\n${q} + 1 = ${because(a)} 적어도 ${a}개가 필요해요.`,
  },
  {
    question: ({ n, d }) =>
      `${KID_CALL}는 ${n}쪽인 책을 하루에 ${d}쪽씩 읽으려고 합니다. 책을 모두 읽으려면 적어도 며칠이 걸리나요?`,
    given: ({ n, d }) => `${n}쪽을 하루에 ${d}쪽씩 읽어요.`,
    answer: ({ q }) => q + 1,
    last: ({ d, q, r }, a) =>
      `${q}일 동안 ${d}쪽씩 읽으면 ${r}쪽이 남아요.\n남은 쪽도 읽어야 하니까 하루가 더 필요해요.\n${q} + 1 = ${because(a)} 적어도 ${a}일이 걸려요.`,
  },
  {
    question: ({ n, d }) =>
      `색종이 ${n}장을 한 묶음에 ${d}장씩 묶어 팔려고 합니다. 팔 수 있는 색종이는 몇 묶음까지인가요?`,
    given: ({ n, d }) => `색종이 ${n}장을 ${d}장씩 묶어요.`,
    answer: ({ q }) => q,
    last: ({ d, q, r }, a) =>
      `${d}장씩 ${q}묶음을 만들면 ${r}장이 남아요.\n남은 ${r}장으로는 한 묶음을 만들 수 없어요.\n그래서 ${a}묶음까지 팔 수 있어요.`,
  },
  {
    question: ({ n, d }) =>
      `길이가 ${n}cm인 끈을 ${d}cm씩 잘라 매듭을 만들려고 합니다. 매듭을 몇 개까지 만들 수 있나요?`,
    given: ({ n, d }) => `${n}cm를 ${d}cm씩 잘라요.`,
    answer: ({ q }) => q,
    last: ({ d, q, r }, a) =>
      `${d}cm씩 ${q}번 자르면 ${r}cm가 남아요.\n남은 ${r}cm는 ${d}cm보다 짧아서 매듭을 만들 수 없어요.\n그래서 매듭은 ${a}개까지 만들 수 있어요.`,
  },
  {
    question: ({ n, d }) =>
      `사탕 ${n}개를 ${d}명에게 똑같이 나누어 주려고 했더니 몇 개가 남았습니다. 남김없이 똑같이 나누어 주려면 사탕은 적어도 몇 개 더 필요한가요?`,
    given: ({ n, d }) => `사탕 ${n}개를 ${d}명에게 똑같이 나누어 줘요.`,
    answer: ({ d, r }) => d - r,
    last: ({ d, q, r }, a) =>
      `한 명에게 ${q}개씩 주면 ${r}개가 남아요.\n남은 사탕이 ${d}개가 되면 한 명에게 1개씩 더 줄 수 있어요.\n${d} - ${r} = ${because(a)} 적어도 ${a}개가 더 필요해요.`,
  },
];

const STORY_DIVISIONS = [...TENS_LEFT, ...LONG_LEFT].filter(({ d }) => d <= 45);

function remainderStory(): Draft {
  const { question, given, answer, last } = pickOne(REMAINDER_STORIES);
  let x = pickOne(STORY_DIVISIONS);
  while ([x.n, x.d].includes(answer(x))) x = pickOne(STORY_DIVISIONS);
  const { n, d } = x;
  return {
    subtopic: '나머지를 생각하는 문장제',
    question: question(x),
    hint: `먼저 ${n} ÷ ${d}의 몫과 나머지를 구하고, 나머지를 어떻게 해야 하는지 생각해 보세요.`,
    correctAnswer: answer(x),
    explanations: steps(
      ['식 세우기', `${given(x)}\n그래서 먼저 ${n} ÷ ${josa(d, '을')} 계산해요.`],
      ...divideSteps(x),
      ['나머지 생각하기', last(x, answer(x))],
    ),
  };
}

const MAKERS: Record<Difficulty, (() => Draft)[]> = {
  easy: [
    () => (Math.random() < 0.6 ? times(BY_TENS_NAME, BY_TENS)() : timesByZeros()),
    () => askDivision('세 자리 수 ÷ 몇십', pickOne(TENS_EVEN)),
    () => askDivision('두 자리 수 ÷ 몇십몇', pickOne(SHORT_EVEN)),
    partialProduct,
    estimateProduct,
    inverse,
    story(BY_TENS, TENS_EVEN),
  ],
  medium: [
    times('세 자리 수 × 몇십몇', NO_CARRY),
    () => askDivision('세 자리 수 ÷ 몇십', pickOne(TENS_LEFT)),
    () => askDivision('두 자리 수 ÷ 몇십몇', pickOne(SHORT_LEFT)),
    () => askDivision('세 자리 수 ÷ 몇십몇', pickOne(pickOne([LONG_EVEN, LONG_LEFT]))),
    partialFactor,
    estimateQuotient,
    checkDivision,
    largestRemainder,
    quotientLength,
    story(NO_CARRY, LONG_EVEN),
  ],
  hard: [
    times('세 자리 수 × 몇십몇', ONE_CARRY),
    () => askDivision('몫이 두 자리 수인 나눗셈', pickOne(pickOne([WIDE_EVEN, WIDE_LEFT]))),
    fixQuotient,
    findMistake,
    correctOperation,
    pickEstimate,
    dividendFromQuotient,
    remainderStory,
  ],
};

export function generateMulDivProblem(difficulty: Difficulty): Problem {
  return {
    id: `mulDiv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'mulDiv',
    difficulty,
    answerType: 'number',
    ...pickOne(MAKERS[difficulty])(),
  };
}
