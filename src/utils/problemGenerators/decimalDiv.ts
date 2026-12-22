import type { Difficulty, Problem } from '../../types/math';
import { gcd, josa, pickOne, randomInt, type Step, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Pair = [number, number];

// Numbers are kept as whole counts of 0.1 or 0.01 and only divided by 10 or 100 to be written,
// so no float error reaches the question or the answer: dec(156, 2) -> 1.56
const dec = (int: number, places: number) => int / 10 ** places;

const range = (min: number, max: number) =>
  Array.from({ length: max - min + 1 }, (_, i) => min + i);

// Every pair that passes the check, so each question of a type is equally likely
const pairs = (as: number[], bs: number[], ok: (a: number, b: number) => boolean): Pair[] =>
  as.flatMap((a) => bs.filter((b) => ok(a, b)).map((b): Pair => [a, b]));

const DIGITS = range(2, 9);
const NOT_TENS = range(2, 99).filter((n) => n % 10 !== 0);
const upTo = (max: number) => NOT_TENS.filter((n) => n <= max);

// [divisor, quotient] as whole counts unless noted. The dividend is their product.
const POOLS = {
  // easy: 8.4 ÷ 4 = 2.1 (quotient in tenths)
  naturalTenths: pairs(
    range(2, 6),
    NOT_TENS.filter((q) => q > 10 && q < 50),
    (n, q) => (n * q) % 10 !== 0 && n * q <= 130,
  ),
  // medium: 1.44 ÷ 6 = 0.24 (quotient in hundredths, below 1)
  naturalHundredths: pairs(
    DIGITS,
    NOT_TENS.filter((q) => q > 10),
    (n, q) => (n * q) % 10 !== 0 && n * q <= 200,
  ),
  // 3.5 ÷ 2 = 1.75: the dividend has one place, the quotient two
  bringZero: pairs(
    [2, 4, 5, 6, 8],
    range(11, 199).filter((q) => q % 10 !== 0),
    (n, q) => (n * q) % 10 === 0 && (n * q) % 100 !== 0 && n * q <= 400,
  ),
  // 48 ÷ 4 = 12, reused as 4.8 ÷ 4 = 1.2, 0.48 ÷ 4 = 0.12 and 48 ÷ 0.4 = 120
  naturalProduct: pairs(DIGITS, range(11, 19), (n, q) => (n * q) % 10 !== 0),
  // 3.6 ÷ 0.4 within the times table
  timesTable: pairs(DIGITS, DIGITS, (d, q) => d !== q && (d * q) % 10 !== 0 && d * q > 10),
  // 7.2 ÷ 0.6 = 12 or 0.96 ÷ 0.12 = 8
  samePlaces: pairs(upTo(25), range(3, 15), (d, q) => (d * q) % 10 !== 0 && d * q <= 150),
  // 4.5 ÷ 1.8 = 2.5: both in tenths with a quotient in tenths
  samePlacesDecimal: pairs(
    upTo(36),
    upTo(45),
    (d, q) => q > 10 && (d * q) % 10 === 0 && (d * q) % 100 !== 0 && d * q <= 600,
  ),
  // 0.84 ÷ 0.6 = 1.4
  hundredthsByDigit: pairs(DIGITS, range(11, 19), (d, q) => (d * q) % 10 !== 0),
  // 1.56 ÷ 1.2 = 1.3 or 0.72 ÷ 1.2 = 0.6
  hundredthsByTenths: pairs(
    range(11, 19),
    range(3, 19).filter((q) => q !== 10),
    (d, q) => d !== q && (d * q) % 10 !== 0 && d * q <= 260,
  ),
  // 3.6 ÷ 0.15 = 24: the dividend needs one more 0
  tenthsByHundredths: pairs(
    upTo(45),
    range(4, 30),
    (d, q) => (d * q) % 10 === 0 && (d * q) % 100 !== 0 && d * q <= 400,
  ),
  // [divisor, dividend] of 1.8 ÷ 0.06 = 180 ÷ 6
  tenthsToHundreds: pairs(upTo(15), upTo(19), (d, a) => a > d && (a * 10) % d === 0),
  // 6 ÷ 1.5 = 4
  wholeByTenths: pairs(
    upTo(45),
    range(2, 25),
    (d, q) => (d * q) % 10 === 0 && d * q >= 20 && d * q <= 200,
  ),
  // 3 ÷ 0.12 = 25
  wholeByHundredths: pairs(
    [4, 5, 8, 12, 15, 16, 24, 25, 35, 45, 75, 125],
    range(4, 25),
    (d, q) => (d * q) % 100 === 0 && d * q <= 900,
  ),
};

interface Story {
  unit: string;
  setup: string;
  question: (total: number, part: number) => string;
}

// (소수) ÷ (자연수): sharing equally
const SHARE_STORIES: Story[] = [
  {
    unit: 'm',
    setup: '(전체 길이) ÷ (사람 수)로',
    question: (total, n) =>
      `끈 ${total}m를 ${n}명이 똑같이 나누어 가지려고 합니다. 한 명이 가지는 끈은 몇 m인가요?`,
  },
  {
    unit: 'kg',
    setup: '(전체 무게) ÷ (상자 수)로',
    question: (total, n) =>
      `무게가 똑같은 상자 ${n}개의 무게를 재었더니 ${total}kg입니다. 상자 한 개의 무게는 몇 kg인가요?`,
  },
  {
    unit: 'L',
    setup: '(전체 주스의 양) ÷ (병의 수)로',
    question: (total, n) =>
      `주스 ${total}L를 병 ${n}개에 똑같이 나누어 담으려고 합니다. 한 병에 담는 주스는 몇 L인가요?`,
  },
  {
    unit: 'km',
    setup: '(전체 거리) ÷ (날수)로',
    question: (total, n) =>
      `${KID_CALL}가 매일 같은 거리를 걸어 ${n}일 동안 모두 ${total}km를 걸었습니다. 하루에 걸은 거리는 몇 km인가요?`,
  },
];

// (소수) ÷ (소수) with a whole quotient: how many pieces, how many times
const COUNT_STORIES: Story[] = [
  {
    unit: '도막',
    setup: '(전체 길이) ÷ (한 도막의 길이)로',
    question: (total, part) =>
      `길이가 ${total}m인 철사를 ${part}m씩 자르려고 합니다. 철사는 모두 몇 도막이 되나요?`,
  },
  {
    unit: '개',
    setup: '(전체 쌀의 양) ÷ (한 봉지에 담는 양)으로',
    question: (total, part) =>
      `쌀 ${total}kg을 한 봉지에 ${part}kg씩 모두 담으려고 합니다. 봉지는 몇 개 필요한가요?`,
  },
  {
    unit: '컵',
    setup: '(전체 우유의 양) ÷ (한 컵에 따르는 양)으로',
    question: (total, part) =>
      `우유 ${total}L를 한 컵에 ${part}L씩 모두 따르려고 합니다. 우유는 몇 컵이 되나요?`,
  },
  {
    unit: '배',
    setup: '(도서관까지의 거리) ÷ (학교까지의 거리)로',
    question: (total, part) =>
      `집에서 도서관까지의 거리는 ${total}km이고, 집에서 학교까지의 거리는 ${part}km입니다. 집에서 도서관까지의 거리는 집에서 학교까지의 거리의 몇 배인가요?`,
  },
];

// (소수) ÷ (소수) with a decimal quotient: the amount for 1, a missing side, how many times
const RATE_STORIES: Story[] = [
  {
    unit: 'kg',
    setup: '(철근의 무게) ÷ (철근의 길이)로',
    question: (total, part) =>
      `철근 ${part}m의 무게가 ${total}kg입니다. 이 철근 1m의 무게는 몇 kg인가요?`,
  },
  {
    unit: 'm²',
    setup: '(칠한 벽의 넓이) ÷ (페인트의 양)으로',
    question: (total, part) =>
      `페인트 ${part}L로 벽 ${total}m²를 칠했습니다. 페인트 1L로 칠한 벽의 넓이는 몇 m²인가요?`,
  },
  {
    unit: 'm',
    setup: '(직사각형의 넓이) ÷ (세로)로',
    question: (total, part) =>
      `넓이가 ${total}m²인 직사각형 모양의 꽃밭이 있습니다. 세로가 ${part}m이면 가로는 몇 m인가요?`,
  },
  {
    unit: '배',
    setup: '(파란 끈의 길이) ÷ (빨간 끈의 길이)로',
    question: (total, part) =>
      `파란 끈의 길이는 ${total}m, 빨간 끈의 길이는 ${part}m입니다. 파란 끈의 길이는 빨간 끈의 길이의 몇 배인가요?`,
  },
];

const REMAINDER_STORIES = [
  {
    context: '끈 자르기',
    unit: 'm',
    question: (total: number, each: number) =>
      `끈 ${total}m를 ${each}m씩 자르려고 합니다. 최대한 많이 자르면 남는 끈은 몇 m인가요?`,
    shared: (each: number, count: number) => `${each}m씩 ${count}도막을 자를 수 있어요.`,
  },
  {
    context: '쌀 나누어 담기',
    unit: 'kg',
    question: (total: number, each: number) =>
      `쌀 ${total}kg을 한 봉지에 ${each}kg씩 나누어 담으려고 합니다. 최대한 많은 봉지에 담으면 남는 쌀은 몇 kg인가요?`,
    shared: (_each: number, count: number) => `${count}봉지에 담을 수 있어요.`,
  },
  {
    context: '물 나누어 담기',
    unit: 'L',
    question: (total: number, each: number) =>
      `물 ${total}L를 한 통에 ${each}L씩 나누어 담으려고 합니다. 최대한 많은 통에 담으면 남는 물은 몇 L인가요?`,
    shared: (_each: number, count: number) => `${count}통에 담을 수 있어요.`,
  },
];

// How to work out a ÷ b once b is a natural number. a = aInt / 10^places, and q is the quotient of aInt ÷ b.
function byNatural(aInt: number, places: number, b: number, q: number): Step[] {
  if (places === 0) return [['자연수의 나눗셈 계산하기', `${aInt} ÷ ${b} = ${q}입니다.`]];
  const padded = dec(aInt, places).toFixed(places);
  const value = String(dec(aInt, places));
  const scale = 10 ** places;
  return [
    [
      '자연수의 나눗셈으로 계산하기',
      value === padded
        ? `${aInt} ÷ ${b} = ${q}입니다.`
        : `나누어떨어지도록 ${josa(value, '을')} ${josa(padded, '으로')} 생각하고 계산합니다: ${aInt} ÷ ${b} = ${q}`,
    ],
    [
      '몫에 소수점 찍기',
      `${josa(padded, '은')} ${aInt}의 1/${scale}이므로, 몫도 ${q}의 1/${scale}인 ${dec(q, places)}입니다.`,
    ],
  ];
}

interface Division {
  a: number;
  b: number;
  answer: number;
  factor: number; // 10 or 100, what both numbers are multiplied by
  solution: Step[];
}

// (소수) ÷ (소수) from the divisor and quotient counts. The quotient has qPlaces decimal places.
function divideByDecimal(d: number, dPlaces: number, q: number, qPlaces: number): Division {
  const factor = 10 ** dPlaces;
  const product = d * q;
  const a = dec(product, dPlaces + qPlaces);
  const b = dec(d, dPlaces);
  const moved = dec(product, qPlaces);
  return {
    a,
    b,
    answer: dec(q, qPlaces),
    factor,
    solution: [
      [
        `소수점 옮기기 (${factor}배)`,
        `나누는 수 ${josa(b, '이')} 자연수가 되도록 두 수에 똑같이 ${josa(factor, '을')} 곱합니다: ${moved} ÷ ${d}`,
      ],
      ...byNatural(product, qPlaces, d, q),
    ],
  };
}

const TYPES = {
  easy: ['div_natural', 'point_position', 'nat_div_nat', 'unit_count', 'share_story'],
  medium: [
    'div_natural',
    'bring_zero',
    'zero_in_quotient',
    'point_position',
    'nat_div_nat',
    'same_places',
    'different_places',
    'nat_div_dec',
    'same_quotient',
    'count_story',
    'missing_factor',
    'quotient_rounding',
    'remainder',
  ],
  hard: [
    'nat_div_nat',
    'same_places',
    'different_places',
    'nat_div_dec',
    'same_quotient',
    'rate_story',
    'missing_factor',
    'quotient_rounding',
    'remainder',
  ],
} as const;

export function generateDecimalDivProblem(difficulty: Difficulty): Problem {
  const id = `ddiv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'decimalDiv' as const, difficulty, answerType: 'number' as const };
  const hard = difficulty === 'hard';

  if (type === 'div_natural' || type === 'bring_zero') {
    const places = type === 'div_natural' && difficulty === 'easy' ? 1 : 2;
    const [n, q] = pickOne(
      type === 'bring_zero'
        ? POOLS.bringZero
        : places === 1
          ? POOLS.naturalTenths
          : POOLS.naturalHundredths,
    );
    return {
      ...base,
      subtopic: type === 'bring_zero' ? '0을 내려 계산하는 나눗셈' : '소수 ÷ 자연수',
      question: `다음 나눗셈을 계산하세요:  ${dec(n * q, places)} ÷ ${n}`,
      hint:
        type === 'bring_zero'
          ? '소수의 오른쪽 끝자리에 0이 계속 있는 것으로 생각하고, 나누어떨어질 때까지 0을 내려 계산해요.'
          : '자연수의 나눗셈처럼 계산한 다음, 나누어지는 수의 소수점 위치에 맞추어 몫에 소수점을 찍어요.',
      correctAnswer: dec(q, places),
      explanations: steps(...byNatural(n * q, places, n, q)),
    };
  }

  if (type === 'zero_in_quotient') {
    // 6.15 ÷ 3 = 2.05: the tenths digit cannot be divided, so the quotient gets a 0 there
    const n = pickOne(DIGITS);
    const whole = randomInt(1, 4);
    const rest = randomInt(1, 9);
    const dividend = dec((whole * 100 + rest) * n, 2);
    const answer = dec(whole * 100 + rest, 2);
    return {
      ...base,
      subtopic: '몫의 소수 첫째 자리가 0인 나눗셈',
      question: `다음 나눗셈을 계산하세요:  ${dividend} ÷ ${n}`,
      hint: '받아내린 수가 나누는 수보다 작으면 몫의 그 자리에 0을 쓰고, 다음 자리 수를 하나 더 내려 계산해요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '두 부분으로 나누어 계산하기',
          `${josa(dividend, '을')} ${josa(whole * n, '과')} ${josa(dec(rest * n, 2), '으로')} 나누어 생각하면 ${whole * n} ÷ ${n} = ${whole}, ${dec(rest * n, 2)} ÷ ${n} = ${dec(rest, 2)}입니다.`,
        ],
        [
          '몫 구하기',
          `${whole} + ${dec(rest, 2)} = ${answer}입니다. 소수 첫째 자리에 0을 빠뜨리지 않도록 조심해요.`,
        ],
      ),
    };
  }

  if (type === 'point_position') {
    const [n, q] = pickOne(POOLS.naturalProduct);
    const product = n * q;
    const smallerDivisor = difficulty === 'medium' && Math.random() < 0.5;
    const places = difficulty === 'medium' ? 2 : pickOne([1, 2]);
    const scale = 10 ** places;
    const a = smallerDivisor ? product : dec(product, places);
    const b = smallerDivisor ? dec(n, 1) : n;
    const answer = smallerDivisor ? q * 10 : dec(q, places);
    return {
      ...base,
      subtopic: '몫의 소수점 위치',
      question: `${product} ÷ ${n} = ${q}임을 이용하여 ${a} ÷ ${b}의 몫을 구하세요.`,
      hint: smallerDivisor
        ? '나누어지는 수가 같을 때, 나누는 수가 작아지면 몫은 커져요.'
        : '나누는 수가 같을 때, 나누어지는 수가 작아진 만큼 몫도 작아져요.',
      correctAnswer: answer,
      explanations: smallerDivisor
        ? steps(
            [
              '두 식 비교하기',
              `나누어지는 수는 ${josa(product, '으로')} 같고, 나누는 수 ${josa(b, '은')} ${n}의 1/10배입니다.`,
            ],
            [
              '몫의 소수점 옮기기',
              `나누는 수가 1/10배가 되면 몫은 10배가 되므로 ${q}의 10배인 ${answer}입니다.`,
            ],
          )
        : steps(
            [
              '두 식 비교하기',
              `나누는 수는 ${josa(n, '으로')} 같고, 나누어지는 수 ${josa(a, '은')} ${product}의 1/${scale}배입니다.`,
            ],
            [
              '몫의 소수점 옮기기',
              `나누어지는 수가 1/${scale}배가 되면 몫도 1/${scale}배가 되므로 ${q}의 1/${scale}배인 ${answer}입니다.`,
            ],
          ),
    };
  }

  if (type === 'nat_div_nat') {
    // The divisor divides 10, 100 or 1000, so the quotient ends: 7 ÷ 4 = 7/4 = 175/100 = 1.75
    const divisors =
      difficulty === 'easy' ? [2, 4, 5] : difficulty === 'medium' ? [4, 5, 20, 25] : [8, 25, 40];
    const [b, a] = pickOne(
      pairs(
        divisors,
        range(1, difficulty === 'easy' ? 15 : 19),
        (den, n) => gcd(n, den) === 1 && (den < 8 || n < 10 || n < den),
      ),
    );
    const den = [10, 100, 1000].find((d) => d % b === 0) ?? 1000;
    const factor = den / b;
    const answer = (a * factor) / den;
    return {
      ...base,
      subtopic: '몫을 소수로 나타내기',
      question: `${a} ÷ ${b}의 몫을 소수로 나타내세요.`,
      hint: `${a} ÷ ${josa(b, '을')} 분수 ${josa(`${a}/${b}`, '으로')} 나타낸 다음, 분모가 10, 100, 1000인 분수로 바꾸어 보세요.`,
      correctAnswer: answer,
      explanations: steps(
        ['분수로 나타내기', `${a} ÷ ${b} = ${a}/${b}`],
        [
          `분모를 ${josa(den, '으로')} 만들기`,
          `분모와 분자에 똑같이 ${josa(factor, '을')} 곱하면 ${a}/${b} = ${a * factor}/${den}입니다.`,
        ],
        ['소수로 나타내기', `${a * factor}/${den} = ${answer}`],
      ),
    };
  }

  if (type === 'unit_count') {
    const [d, q] = pickOne(POOLS.timesTable);
    const places = pickOne([1, 2]);
    const unit = places === 1 ? '0.1' : '0.01';
    const a = dec(d * q, places);
    const b = dec(d, places);
    return {
      ...base,
      subtopic: '0.1, 0.01의 개수로 나누기',
      question: `${josa(a, '은')} ${unit}이 ${d * q}개, ${josa(b, '은')} ${unit}이 ${d}개입니다. ${a} ÷ ${b}의 몫은 얼마인가요?`,
      hint: `${unit}의 개수끼리 나누면 자연수의 나눗셈으로 몫을 구할 수 있어요.`,
      correctAnswer: q,
      explanations: steps(
        [
          `${unit}의 개수로 바꾸기`,
          `${josa(unit, '을')} ${d * q}개 모은 것을 ${d}개씩 묶는 것과 같으므로 ${d * q} ÷ ${josa(d, '으로')} 계산합니다.`,
        ],
        ['몫 구하기', `${d * q} ÷ ${d} = ${q}이므로 ${a} ÷ ${b} = ${q}입니다.`],
      ),
    };
  }

  if (type === 'share_story') {
    const [n, q] = pickOne(POOLS.naturalTenths);
    const story = pickOne(SHARE_STORIES);
    const total = dec(n * q, 1);
    return {
      ...base,
      subtopic: '소수의 나눗셈 문장제',
      question: story.question(total, n),
      hint: `${story.setup} 식을 세워 보세요.`,
      correctAnswer: dec(q, 1),
      explanations: steps(['식 세우기', `${total} ÷ ${n}`], ...byNatural(n * q, 1, n, q), [
        '답 구하기',
        `${total} ÷ ${n} = ${dec(q, 1)}이므로 답은 ${dec(q, 1)}${story.unit}입니다.`,
      ]),
    };
  }

  if (type === 'quotient_rounding') {
    const places = hard ? 2 : 1;
    const digitsOf = (a: number, b: number) => Math.floor((a * 10 ** (places + 1)) / b);
    // The quotient never ends (4 ÷ 3), and the rounded one does not end in 0 (4.96 → 5.0)
    const [b, a] = pickOne(
      pairs(hard ? [3, 6, 7, 9, 11] : [3, 6, 7, 9], range(4, hard ? 50 : 30), (den, n) => {
        const rounded = Math.round(digitsOf(n, den) / 10);
        return n > den && (n * 10 ** places) % den !== 0 && rounded % 10 !== 0;
      }),
    );
    // The quotient cut after places + 1 decimals, as an integer; digits / 10 is exact at .5
    const digits = digitsOf(a, b);
    const lastDigit = digits % 10;
    const answer = dec(Math.round(digits / 10), places);
    const placeName = places === 1 ? '첫째' : '둘째';
    const nextName = places === 1 ? '둘째' : '셋째';
    return {
      ...base,
      subtopic: '몫을 반올림하여 나타내기',
      question: `${a} ÷ ${b}의 몫을 반올림하여 소수 ${placeName} 자리까지 나타내세요.`,
      hint: `몫을 소수 ${nextName} 자리까지 구한 다음, 소수 ${nextName} 자리에서 반올림해요.`,
      correctAnswer: answer,
      explanations: steps(
        [
          `몫을 소수 ${nextName} 자리까지 구하기`,
          `${a} ÷ ${b} = ${dec(digits, places + 1).toFixed(places + 1)}...`,
        ],
        [
          '반올림하기',
          `소수 ${nextName} 자리 숫자가 ${lastDigit}이므로 ${lastDigit >= 5 ? '올려서' : '버려서'} ${answer}입니다.`,
        ],
      ),
    };
  }

  if (type === 'remainder') {
    const each = randomInt(2, hard ? 9 : 6);
    const groups = randomInt(hard ? 6 : 3, hard ? 12 : 9);
    let restInt = randomInt(1, each * 10 - 1); // in tenths, less than one share
    while (restInt % 10 === 0) restInt = randomInt(1, each * 10 - 1);
    const total = dec(each * 10 * groups + restInt, 1);
    const rest = dec(restInt, 1);
    const story = pickOne(REMAINDER_STORIES);
    return {
      ...base,
      subtopic: '나누어 주고 남는 양',
      context: story.context,
      question: story.question(total, each),
      hint: `${total} ÷ ${each}의 몫을 자연수까지만 구한 다음, ${josa(each, '과')} 몫의 곱을 전체에서 빼 보세요.`,
      correctAnswer: rest,
      explanations: steps(
        [
          '몫을 자연수까지 구하기',
          `${total} ÷ ${each}의 몫을 자연수까지 구하면 ${groups}이므로 ${story.shared(each, groups)}`,
        ],
        [
          '남는 양 구하기',
          `${total} - ${each} × ${groups} = ${total} - ${each * groups} = ${rest}${story.unit}`,
        ],
      ),
    };
  }

  if (type === 'same_quotient') {
    // medium: 4.8 ÷ 0.6 = 48 ÷ 6; hard: places differ, so 1.56 ÷ 1.2 = 15.6 ÷ 12 and 1.8 ÷ 0.06 = 180 ÷ 6
    const [d, q] = pickOne(hard ? POOLS.hundredthsByTenths : POOLS.samePlaces);
    const longer = hard && Math.random() < 0.5;
    const small = longer ? pickOne(POOLS.tenthsToHundreds) : undefined;
    const divisor = small ? small[0] : d;
    const divisorPlaces = small ? 2 : 1;
    const dividend = small ? small[1] : d * q;
    const dividendPlaces = hard && !small ? 2 : 1;
    const factor = 10 ** divisorPlaces;
    const a = dec(dividend, dividendPlaces);
    const b = dec(divisor, divisorPlaces);
    const movedA = (dividend * factor) / 10 ** dividendPlaces;
    const askDividend = hard || Math.random() < 0.5;
    const answer = askDividend ? movedA : divisor;
    return {
      ...base,
      subtopic: '몫이 같은 나눗셈',
      question: `몫이 같은 나눗셈이 되도록 □에 알맞은 수를 구하세요:  ${a} ÷ ${b} = ${askDividend ? `□ ÷ ${divisor}` : `${movedA} ÷ □`}`,
      hint: '나누는 수와 나누어지는 수에 똑같은 수를 곱하면 몫은 변하지 않아요. 한쪽에 몇을 곱했는지 먼저 찾아보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '곱한 수 찾기',
          askDividend
            ? `나누는 수가 ${b}에서 ${josa(divisor, '으로')} 바뀌었으므로 ${josa(factor, '을')} 곱한 것입니다.`
            : `나누어지는 수가 ${a}에서 ${josa(movedA, '으로')} 바뀌었으므로 ${josa(factor, '을')} 곱한 것입니다.`,
        ],
        [
          '똑같이 곱하기',
          askDividend
            ? `나누어지는 수에도 ${josa(factor, '을')} 곱하면 ${a} × ${factor} = ${movedA}입니다.`
            : `나누는 수에도 ${josa(factor, '을')} 곱하면 ${b} × ${factor} = ${divisor}입니다.`,
        ],
      ),
    };
  }

  if (type === 'missing_factor') {
    const [d, q] = pickOne(hard ? POOLS.hundredthsByTenths : POOLS.samePlaces);
    const { a, b, answer, solution } = divideByDecimal(d, 1, q, hard ? 1 : 0);
    return {
      ...base,
      subtopic: '곱셈식에서 모르는 수 구하기',
      question:
        Math.random() < 0.5
          ? `□에 알맞은 수를 구하세요:  □ × ${b} = ${a}`
          : `어떤 수에 ${josa(b, '을')} 곱했더니 ${josa(a, '이')} 되었습니다. 어떤 수는 얼마인가요?`,
      hint: '곱셈과 나눗셈의 관계를 이용해요. 곱한 결과를 곱한 수로 나누면 처음 수를 구할 수 있어요.',
      correctAnswer: answer,
      explanations: steps(
        ['나눗셈식으로 바꾸기', `모르는 수는 ${a} ÷ ${josa(b, '으로')} 구할 수 있습니다.`],
        ...solution,
      ),
    };
  }

  if (type === 'count_story' || type === 'rate_story') {
    const rate = type === 'rate_story';
    const [d, q] = pickOne(
      rate ? POOLS.hundredthsByTenths : POOLS.samePlaces.filter(([part]) => part < 10),
    );
    const story = pickOne(rate ? RATE_STORIES : COUNT_STORIES);
    const { a, b, answer, solution } = divideByDecimal(d, 1, q, rate ? 1 : 0);
    return {
      ...base,
      subtopic: '소수의 나눗셈 문장제',
      question: story.question(a, b),
      hint: `${story.setup} 식을 세워 보세요. 나누는 수가 자연수가 되도록 두 수에 똑같이 10을 곱해요.`,
      correctAnswer: answer,
      explanations: steps(['식 세우기', `${a} ÷ ${b}`], ...solution, [
        '답 구하기',
        `${a} ÷ ${b} = ${answer}이므로 답은 ${answer}${story.unit}입니다.`,
      ]),
    };
  }

  // Plain (소수) ÷ (소수) and (자연수) ÷ (소수)
  const pick = <K extends keyof typeof POOLS>(pool: K, dPlaces: number, qPlaces: number) => {
    const [d, q] = pickOne(POOLS[pool]);
    return divideByDecimal(d, dPlaces, q, qPlaces);
  };
  const { a, b, answer, factor, solution } =
    type === 'nat_div_dec'
      ? hard
        ? pick('wholeByHundredths', 2, 0)
        : pick('wholeByTenths', 1, 0)
      : type === 'same_places'
        ? hard
          ? pick('samePlacesDecimal', 1, 1)
          : pick('samePlaces', pickOne([1, 2]), 0)
        : !hard
          ? pick('hundredthsByDigit', 1, 1)
          : Math.random() < 0.5
            ? pick('hundredthsByTenths', 1, 1)
            : pick('tenthsByHundredths', 2, 0);
  return {
    ...base,
    subtopic:
      type === 'nat_div_dec'
        ? '자연수 ÷ 소수'
        : type === 'same_places'
          ? '소수의 나눗셈'
          : '자릿수가 다른 소수의 나눗셈',
    question: `다음 나눗셈을 계산하세요:  ${a} ÷ ${b}`,
    hint:
      type === 'nat_div_dec'
        ? `나누는 수가 자연수가 되도록 두 수에 똑같이 ${josa(factor, '을')} 곱해요. 자연수 ${a}에도 똑같이 곱하는 것을 잊지 마세요!`
        : `나누는 수가 자연수가 되도록 나누는 수와 나누어지는 수에 똑같이 ${josa(factor, '을')} 곱해 보세요.`,
    correctAnswer: answer,
    explanations: steps(...solution),
  };
}
