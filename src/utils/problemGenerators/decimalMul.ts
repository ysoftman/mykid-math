import type { Difficulty, Problem, StepExplanation } from '../../types/math';
import { because, copula, josa, pickOne, randomInt } from '../mathHelpers';

// A factor kept as its digits and decimal places so products use integer arithmetic: 0.3 -> { digits: 3, places: 1 }
interface Factor {
  text: string;
  digits: number;
  places: number;
}

const PLACE_WORD = ['', '한', '두', '세'];
const PLACE_ORDINAL = ['', '첫째', '둘째', '셋째'];
const HUNDREDTHS = [12, 15, 24, 25, 35, 45];

const factor = (digits: number, places: number): Factor => ({
  text: String(digits / 10 ** places),
  digits,
  places,
});
const tenths = (min = 2, max = 9) => {
  let digits = randomInt(min, max);
  while (digits % 10 === 0) digits = randomInt(min, max);
  return factor(digits, 1);
};
const hundredths = () => factor(pickOne(HUNDREDTHS), 2);
const natural = () => factor(randomInt(2, 9), 0);
// "이에요" after 5.6kg (킬로그램), "예요" after L, km and m²
const unitEnd = (unit: string) => (unit === 'kg' ? '이에요' : copula(unit));
const placesText = (f: Factor) => (f.places ? `소수 ${PLACE_WORD[f.places]} 자리 수` : '자연수');

// A product beyond the times table is split at the tens: 13 × 15 = 13 × 10 + 13 × 5 = 130 + 65 = 195.
// When both numbers have two digits the second one is split.
function productLine(x: number, y: number): string {
  if (x < 10 && y < 10) return `${x} × ${y} = ${x * y}`;
  const [tens, ones] = y >= 10 ? [y - (y % 10), y % 10] : [x - (x % 10), x % 10];
  const [first, second, parts] =
    y >= 10
      ? [`${x} × ${tens}`, `${x} × ${ones}`, [x * tens, x * ones]]
      : [`${tens} × ${y}`, `${ones} × ${y}`, [tens * y, ones * y]];
  return `${x} × ${y} = ${first} + ${second} = ${parts[0]} + ${parts[1]} = ${x * y}`;
}

// digits / 10^places as moving the point: every place is written first (0.30), then the 0s at the end go.
// Moving past the digits leaves places to fill: 9 -> 0.09
function shiftLeftText(digits: number, places: number): string {
  const value = digits / 10 ** places;
  const full = value.toFixed(places);
  const moved = `${digits}에서 소수점을 왼쪽으로 ${places}칸 옮기면 ${full}`;
  return [
    String(digits).length < places && '옮길 자리가 모자라면 빈자리에 0을 채워요.',
    `${moved}${copula(full)}.`,
    String(value) !== full && `소수 끝자리 0을 생략하면 ${value}${copula(value)}.`,
  ]
    .filter(Boolean)
    .join('\n');
}

// Numbers the steps in order, so trimmed or combined explanations still read 1단계, 2단계, ...
const numbered = (steps: StepExplanation[]) =>
  steps.map((s, i) => ({ ...s, title: `${i + 1}단계: ${s.title}` }));

const calcHint = (a: Factor, b: Factor) =>
  a.places && b.places
    ? '자연수처럼 곱한 다음, 두 소수의 소수점 아래 자리 수를 더한 만큼 소수점을 왼쪽으로 옮겨요.'
    : '자연수처럼 곱한 다음, 소수의 소수점 아래 자리 수만큼 소수점을 왼쪽으로 옮겨요.';

function multiply(a: Factor, b: Factor) {
  const product = a.digits * b.digits;
  const places = a.places + b.places;
  const answer = product / 10 ** places;
  const productPlaces = `소수 ${PLACE_WORD[places]} 자리 수`;
  // "0.6과 0.4는 둘 다 ..." instead of naming the same kind twice
  const kinds =
    a.places && a.places === b.places
      ? `${josa(a.text, '과')} ${josa(b.text, '은')} 둘 다 ${placesText(a)}예요.`
      : `${josa(a.text, '은')} ${placesText(a)}, ${josa(b.text, '은')} ${placesText(b)}예요.`;
  const counted =
    a.places && b.places
      ? `${kinds}\n자리 수를 더하면 ${a.places} + ${b.places} = ${because(places)} 곱은 ${productPlaces}예요.`
      : `${kinds}\n그래서 곱도 ${productPlaces}예요.`;
  const steps: StepExplanation[] = [
    {
      title: '자연수처럼 곱하기',
      content: `소수점이 없다고 생각하고 곱해요.\n${productLine(a.digits, b.digits)}`,
    },
    { title: '소수점 아래 자리 수 세기', content: counted },
    { title: '소수점 찍기', content: shiftLeftText(product, places) },
  ];
  return { product, places, answer, steps };
}

// [question, unit, how to set up the expression with its particle]
const WORD_PROBLEMS: ((a: string, b: string) => [string, string, string])[] = [
  (a, b) => [
    `1m의 무게가 ${a}kg인 철근이 있습니다. 이 철근 ${b}m의 무게는 몇 kg인가요?`,
    'kg',
    '(1m의 무게) × (철근의 길이)로',
  ],
  (a, b) => [
    `1분에 물이 ${a}L씩 나오는 수도꼭지가 있습니다. 이 수도꼭지로 ${b}분 동안 받은 물은 모두 몇 L인가요?`,
    'L',
    '(1분 동안 나오는 물의 양) × (물을 받은 시간)으로',
  ],
  (a, b) => [
    `한 시간에 ${a}km를 걷는 거북이가 있습니다. ${b}시간 동안 걷는 거리는 몇 km인가요?`,
    'km',
    '(한 시간 동안 걷는 거리) × (걷는 시간)으로',
  ],
];

export function generateDecimalMulProblem(difficulty: Difficulty): Problem {
  const id = `dmul_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne(
    difficulty === 'easy'
      ? ['nat_times_dec', 'use_nat_product', 'places_count', 'word_problem', 'point_shift']
      : difficulty === 'medium'
        ? [
            'dec_times_dec',
            'mixed_times_dec',
            'use_nat_product',
            'places_count',
            'word_problem',
            'point_shift',
          ]
        : [
            'hundredths',
            'mixed_times_dec',
            'places_count',
            'word_problem',
            'square',
            'point_shift',
          ],
  );
  const base = { id, topicId: 'decimalMul' as const, difficulty, answerType: 'number' as const };

  if (type === 'point_shift' && Math.random() < 0.5) {
    // 곱의 소수점 위치: × 10 or × 100 moves the point right by the number of 0s.
    // easy: 3.7 × 10; medium: 0.37 × 100 or 0.7 × 100; hard: 0.137 × 100. Products stay below 200.
    const places = difficulty === 'easy' ? 1 : difficulty === 'medium' ? pickOne([1, 2]) : 3;
    const zeros = difficulty === 'easy' ? 1 : pickOne([1, 2]);
    const maxDigits = difficulty === 'easy' ? 99 : places === 1 && zeros === 2 ? 19 : 199;
    let digits = randomInt(2, maxDigits);
    while (digits % 10 === 0) digits = randomInt(2, maxDigits);
    const d = factor(digits, places);
    const answer =
      zeros >= places ? digits * 10 ** (zeros - places) : digits / 10 ** (places - zeros);
    return {
      ...base,
      subtopic: '곱의 소수점 위치',
      question: `다음을 계산하세요:  ${d.text} × ${10 ** zeros}`,
      hint: '10, 100을 곱하면 곱하는 수의 0의 개수만큼 곱의 소수점이 오른쪽으로 옮겨져요.',
      correctAnswer: answer,
      explanations: numbered([
        {
          title: '소수점이 옮겨지는 칸 수',
          content: `${10 ** zeros}에는 0이 ${zeros}개 있어요.\n그래서 곱의 소수점이 오른쪽으로 ${zeros}칸 옮겨져요.`,
        },
        {
          title: '소수점 찍기',
          content:
            zeros > places
              ? `${d.text}의 소수점을 오른쪽으로 ${zeros}칸 옮기고 빈자리에 0을 채우면 ${answer}${copula(answer)}.`
              : `${d.text}의 소수점을 오른쪽으로 ${zeros}칸 옮기면 ${answer}${copula(answer)}.`,
        },
      ]),
    };
  }

  if (type === 'point_shift') {
    // 곱의 소수점 위치: a natural number times 0.1, 0.01 or 0.001 moves the point left that many places
    const places = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : pickOne([2, 3]);
    let n = randomInt(2, difficulty === 'hard' ? 199 : 99);
    while (n % 10 === 0) n = randomInt(2, difficulty === 'hard' ? 199 : 99);
    const small = factor(1, places);
    const [left, right] = Math.random() < 0.5 ? [n, small.text] : [small.text, n];
    return {
      ...base,
      subtopic: '곱의 소수점 위치',
      question: `다음을 계산하세요:  ${left} × ${right}`,
      hint: '0.1, 0.01, 0.001을 곱하면 곱하는 소수의 소수점 아래 자리 수만큼 곱의 소수점이 왼쪽으로 옮겨져요.',
      correctAnswer: n / 10 ** places,
      explanations: numbered([
        {
          title: '소수점이 옮겨지는 칸 수',
          content: `${josa(small.text, '은')} ${placesText(small)}예요.\n그래서 곱의 소수점이 왼쪽으로 ${places}칸 옮겨져요.`,
        },
        {
          title: '소수점 찍기',
          content: shiftLeftText(n, places),
        },
      ]),
    };
  }

  if (type === 'places_count') {
    // One pair per answer (1, 2, 3 places); hard uses decimals above 1 and hundredths
    const hard = difficulty === 'hard';
    const pair = pickOne<() => [Factor, Factor]>([
      () => [hard ? tenths(11, 49) : tenths(), natural()],
      () => (hard ? [hundredths(), natural()] : [tenths(), tenths()]),
      () => [hard ? tenths(11, 19) : tenths(), hundredths()],
    ]);
    let [a, b] = pair();
    // A product ending in 0 would drop a place (0.5 × 0.4 = 0.2), so keep the count unambiguous
    while ((a.digits * b.digits) % 10 === 0) [a, b] = pair();
    if (Math.random() < 0.5) [a, b] = [b, a];
    const { answer, places, steps } = multiply(a, b);
    return {
      ...base,
      subtopic: '곱의 소수점 아래 자리 수',
      question: `${a.text} × ${b.text}의 곱은 소수점 아래 몇째 자리까지 있는 수인가요? (숫자만 쓰세요)`,
      hint:
        a.places && b.places
          ? '두 소수의 소수점 아래 자리 수를 더하면 곱의 소수점 아래 자리 수가 돼요.'
          : '자연수는 소수점 아래 자리가 없으니, 소수의 소수점 아래 자리 수가 곧 곱의 소수점 아래 자리 수예요.',
      correctAnswer: places,
      explanations: numbered([
        steps[1],
        {
          title: '계산해서 확인하기',
          content: `${a.text} × ${b.text} = ${answer}${copula(answer)}.\n소수점 아래 ${PLACE_ORDINAL[places]} 자리까지 있으니까 답은 ${places}${copula(places)}.`,
        },
      ]),
    };
  }

  if (type === 'use_nat_product') {
    // easy: 7 × 9 = 63 for 0.7 × 0.9; medium: a two-digit product such as 23 × 7 = 161 for 2.3 × 0.07
    const easy = difficulty === 'easy';
    let x = randomInt(2, 9);
    let y = randomInt(2, 9);
    while (!easy && (x < 11 || x % 10 === 0 || x * y > 200)) {
      x = randomInt(11, 29);
      y = randomInt(2, 9);
    }
    const a = factor(x, easy ? 1 : pickOne([1, 2]));
    const b = factor(y, easy || a.places === 2 ? 1 : pickOne([1, 2]));
    const { answer, steps } = multiply(a, b);
    return {
      ...base,
      subtopic: '자연수의 곱을 이용하기',
      question: `${x} × ${y} = ${x * y}임을 이용하여 ${a.text} × ${josa(b.text, '을')} 구하세요.`,
      hint: '곱의 숫자는 자연수의 곱과 같아요. 두 소수의 소수점 아래 자리 수를 더한 만큼 소수점을 왼쪽으로 옮겨요.',
      correctAnswer: answer,
      explanations: numbered([
        {
          title: '자연수의 곱과 비교하기',
          content: `${a.text} × ${josa(b.text, '은')} ${x} × ${josa(y, '과')} 숫자가 같고 소수점 위치만 달라요.\n그래서 ${x * y}에서 소수점만 옮기면 돼요.`,
        },
        ...steps.slice(1),
      ]),
    };
  }

  if (type === 'word_problem' || type === 'square') {
    // easy: (소수) × (자연수); medium: 0.6 × 2.5, one digit times two so it can be done in the head;
    // hard: hundredths as in 0.25 × 1.5, or a square with a side up to 1.9
    const a = type === 'square' ? tenths(2, 19) : difficulty === 'hard' ? hundredths() : tenths();
    const b =
      type === 'square'
        ? a
        : difficulty === 'easy'
          ? natural()
          : factor(pickOne(difficulty === 'hard' ? [15, 25] : [15, 25, 35, 45]), 1);
    const { answer, steps } = multiply(a, b);
    const [question, unit, setup] =
      type === 'square'
        ? [
            `한 변의 길이가 ${a.text}m인 정사각형 모양 천의 넓이는 몇 m²인가요?`,
            'm²',
            '정사각형의 넓이는 (한 변의 길이) × (한 변의 길이)로',
          ]
        : pickOne(WORD_PROBLEMS)(a.text, b.text);
    return {
      ...base,
      subtopic: '소수의 곱 문장제',
      question,
      hint: `${setup} 식을 세워 보세요. ${calcHint(a, b)}`,
      correctAnswer: answer,
      explanations: numbered([
        { title: '식 세우기', content: `${setup} 구해요.\n${a.text} × ${b.text}` },
        ...steps,
        {
          title: '답 구하기',
          content: `${a.text} × ${b.text} = ${because(answer)} 답은 ${answer}${unit}${unitEnd(unit)}.`,
        },
      ]),
    };
  }

  const [a, b, subtopic] =
    type === 'nat_times_dec'
      ? [natural(), tenths(), '자연수와 소수의 곱']
      : type === 'dec_times_dec'
        ? [tenths(), tenths(), '소수 한 자리끼리의 곱']
        : type === 'mixed_times_dec'
          ? // medium: 1.3 × 0.5; hard: both above 1, 1.3 × 1.5
            [
              tenths(11, 19),
              difficulty === 'hard' ? tenths(11, 15) : tenths(),
              '1보다 큰 소수의 곱',
            ]
          : [hundredths(), tenths(2, 8), '소수 두 자리와 소수 한 자리의 곱'];
  const [left, right] = Math.random() < 0.5 ? [a, b] : [b, a];
  const { answer, steps } = multiply(left, right);
  return {
    ...base,
    subtopic,
    question: `다음을 계산하세요:  ${left.text} × ${right.text}`,
    hint: calcHint(left, right),
    correctAnswer: answer,
    explanations: numbered(steps),
  };
}
