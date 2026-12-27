import type { Difficulty, Problem } from '../../types/math';
import {
  gcd,
  josa,
  pickOne,
  randomInt,
  randomNumerator,
  type Step,
  shuffle,
  simplifyFraction,
  steps,
} from '../mathHelpers';
import { KID_CALL } from '../profile';
import { byPlace } from './decimalAdd';

// Random integer in [min, max] whose last digit is not 0, so n / 10^k shows every decimal place (no 2.0 or 1.10)
function randomScaled(min: number, max: number): number {
  let n = randomInt(min, max);
  while (n % 10 === 0) n = randomInt(min, max);
  return n;
}

// scaled / 10^places written with every place first, then without its trailing 0s:
// "0.150이고, 소수 끝자리 0을 생략하면 0.15입니다." or just "0.15입니다."
export function decimalResultText(scaled: number, places: number): string {
  const value = scaled / 10 ** places;
  const full = value.toFixed(places);
  return String(value) === full
    ? `${full}입니다.`
    : `${full}이고, 소수 끝자리 0을 생략하면 ${value}입니다.`;
}

// kg and g are read 킬로그램 and 그램, the only units here that end in a consonant
const closed = (text: number | string) =>
  /g$/.test(String(text)) || josa(text, '이').endsWith('이');
// "0.75예요", "13이에요", "250g이에요"
const is = (text: number | string) => `${text}${closed(text) ? '이에요' : '예요'}`;
// "0.4라서", "13이라서"
const since = (text: number | string) => `${text}${closed(text) ? '이라서' : '라서'}`;
// "m를", "kg을", "cm로", "g으로"
const unitJosa = (unit: string, particle: Parameters<typeof josa>[1]) =>
  unit.endsWith('g') ? `${unit}${particle}` : josa(unit, particle);

// The same result in the 해요 style of the explanations:
// "0.150이에요. 끝자리 0을 생략하면 0.15예요." or just "0.15예요."
function written(scaled: number, places: number): string {
  const value = scaled / 10 ** places;
  const full = value.toFixed(places);
  return String(value) === full ? `${is(full)}.` : `${is(full)}. 끝자리 0을 생략하면 ${is(value)}.`;
}

const PLACE_COUNT = ['', '한', '두', '세'];
// The unit a number with that many decimal places is counted in
const UNIT_OF = ['1', '0.1', '0.01', '0.001'];
const decimalsOf = (n: number) => String(n).split('.')[1]?.length ?? 0;

// Half or more of the questions at every level are about how fractions and decimals relate
const RELATION_EASY = [
  'to_fraction',
  'fraction_to_decimal',
  'same_denominator',
  'fraction_compare',
] as const;
const BASIC = [
  'place_shift',
  'compare',
  'addition_subtraction',
  'unit_conversion',
  'decimal_units_count',
  'make_whole',
  'story',
] as const;
const RELATION = [
  'to_fraction',
  'fraction_to_decimal',
  'equal_fraction',
  'fraction_compare',
  'compare_three',
  'mixed_to_decimal',
  'between',
] as const;
const TYPES = {
  easy: [...BASIC, ...RELATION_EASY, ...RELATION_EASY],
  medium: [...BASIC, ...RELATION, 'same_denominator'],
  hard: [...BASIC, ...RELATION],
} as const;

// num/den written over 10, 100 or 1000: 3/4 -> { over: 75, base: 100, factor: 25, value: 0.75 }
function overTen(num: number, den: number) {
  const base = [10, 100, 1000].find((b) => b % den === 0) ?? 1000;
  const factor = base / den;
  const over = num * factor;
  return { text: `${num}/${den}`, over, base, factor, value: over / base };
}
type Fraction = ReturnType<typeof overTen>;

// "분모와 분자에 25를 곱하면 3/4 = 75/100 = 0.75예요."
const asDecimal = (f: Fraction) =>
  `분모와 분자에 ${josa(f.factor, '을')} 곱하면 ${f.text} = ${f.over}/${f.base} = ${is(f.value)}.`;

const FRACTION_DENS: Record<Difficulty, number[]> = {
  easy: [2, 5],
  medium: [2, 4, 5, 20, 25],
  hard: [4, 8, 20, 25, 50],
};

function randomFraction(difficulty: Difficulty) {
  const den = pickOne(FRACTION_DENS[difficulty]);
  return overTen(randomNumerator(den), den);
}

// A decimal near the given one but not equal to it, in tenths on easy and hundredths above; closer is harder
function decimalNear(value: number, difficulty: Difficulty): number {
  const center = Math.round(value * 1000);
  const spread = { easy: 300, medium: 200, hard: 90 }[difficulty];
  const pick = () => (difficulty === 'easy' ? randomInt(1, 9) * 100 : randomScaled(1, 99) * 10);
  let other = pick();
  while (other === center || Math.abs(other - center) > spread) other = pick();
  return other / 1000;
}

// Two different numbers as whole counts of 1 / 10^places
function pickTwoDecimals(difficulty: Difficulty) {
  const places = difficulty === 'hard' ? 2 : 1;
  const scale = 10 ** places;
  const maxValue = difficulty === 'easy' ? 5 : difficulty === 'medium' ? 20 : 10;
  const a = randomScaled(scale, maxValue * scale);
  // hard mixes in a one-place number half the time, as in 3.47 + 1.6
  const bScale = difficulty === 'hard' && Math.random() < 0.5 ? 10 : scale;
  const pick = () => randomScaled(bScale, maxValue * bScale) * (scale / bScale);
  let b = pick();
  while (a === b) b = pick();
  return { a, b, places, scale };
}

// Decimals are compared as counts of 0.1, 0.01 or 0.001, after a 0 is written at the end of the shorter ones:
// 0.6 and 0.65 are 60 and 65 of 0.01
function comparing(values: number[], bigger: boolean): (Step | false)[] {
  const places = Math.max(...values.map(decimalsOf));
  const unit = UNIT_OF[places];
  const count = (v: number) => Math.round(v * 10 ** places);
  const padded = (v: number) => v.toFixed(places);
  const shorter = values.filter((v) => decimalsOf(v) < places);
  const ordered = [...values].sort((x, y) => (bigger ? y - x : x - y));
  const sign = bigger ? ' > ' : ' < ';
  return [
    shorter.length > 0 && [
      '소수점 아래 자리 수 같게 하기',
      `${shorter
        .map(
          (v, i) =>
            `${josa(v, '은')} ${i === shorter.length - 1 ? josa(padded(v), '으로') : padded(v)}`,
        )
        .join(', ')} 생각해요. 끝에 0을 붙여도 크기는 같아요.`,
    ],
    [
      `${unit}의 개수로 비교하기`,
      // Three numbers take a line each
      `${values.map((v) => `${josa(padded(v), '은')} ${unit}이 ${count(v)}개`).join(values.length > 2 ? '예요.\n' : ', ')}예요.\n${since(ordered.map(count).join(sign))} ${is(ordered.join(sign))}.`,
    ],
  ];
}

// Two-digit counts of 0.1 are quicker in the head than place by place
const counted = (a: number, b: number, places: number) => places === 1 && a < 100 && b < 100;
const howToCalculate = (a: number, b: number, places: number) =>
  counted(a, b, places)
    ? '두 수가 각각 0.1이 몇 개인지 생각해 보세요. 그러면 자연수처럼 계산할 수 있어요.'
    : '소수점끼리 맞추어 세로로 쓰고, 같은 자리끼리 계산해 보세요.';

// a + b or a - b, where a and b are whole counts of 1 / 10^places; `said` follows the result
function calculating(a: number, b: number, op: '+' | '-', places: number, said = ''): Step[] {
  const scale = 10 ** places;
  const [x, y] = [a / scale, b / scale];
  const result = op === '+' ? a + b : a - b;
  if (counted(a, b, places)) {
    return [
      [
        '0.1의 개수로 생각하기',
        `${josa(x, '은')} 0.1이 ${a}개, ${josa(y, '은')} 0.1이 ${b}개예요.`,
      ],
      ['개수 계산하기', `${a} ${op} ${b} = ${since(result)} 0.1이 ${result}개예요.`],
      [
        '소수로 나타내기',
        `0.1이 ${result}개이면 ${is(result / 10)}. 그래서 ${x} ${op} ${y} = ${is(result / 10)}.${said}`,
      ],
    ];
  }
  const shorter = [a, b].find((v) => v % 10 === 0);
  return [
    [
      '소수점 맞추기',
      shorter === undefined
        ? '소수점끼리 맞추어 세로로 써요. 그러면 같은 자리 숫자끼리 계산할 수 있어요.'
        : `${josa(shorter / scale, '은')} 끝에 0을 붙여 ${josa((shorter / scale).toFixed(places), '으로')} 생각해요. 그리고 소수점끼리 맞추어 써요.`,
    ],
    [
      `같은 자리끼리 ${op === '+' ? '더하기' : '빼기'}`,
      `오른쪽 끝자리부터 차례로 계산해요.\n${byPlace(a, b, op, places)}`,
    ],
    ['답 구하기', `${x} ${op} ${y} = ${written(result, places)}${said}`],
  ];
}

const SUM_STORIES = [
  {
    context: '음료 섞기',
    unit: 'L',
    why: '주스와 탄산수를 모두 섞었으니 두 양을 더해요.',
    question: (a: number, b: number) =>
      `주스 ${a}L와 탄산수 ${b}L를 모두 섞었습니다. 섞은 음료는 모두 몇 L인가요?`,
  },
  {
    context: '끈 이어 붙이기',
    unit: 'm',
    why: '두 끈을 이어 붙였으니 두 길이를 더해요.',
    question: (a: number, b: number) =>
      `길이가 ${a}m인 끈과 ${b}m인 끈을 겹치지 않게 이어 붙였습니다. 이어 붙인 끈의 길이는 몇 m인가요?`,
  },
];
const DIFFERENCE_STORIES = [
  {
    context: '남은 끈의 길이',
    unit: 'm',
    why: '처음 길이에서 사용한 길이를 빼요.',
    question: (a: number, b: number) =>
      `끈 ${a}m 중에서 ${b}m를 사용했습니다. 남은 끈은 몇 m인가요?`,
  },
  {
    context: '걸은 거리 비교하기',
    unit: 'km',
    why: `${KID_CALL}가 걸은 거리에서 동생이 걸은 거리를 빼요.`,
    question: (a: number, b: number) =>
      `${KID_CALL}는 ${a}km를 걸었고, 동생은 ${b}km를 걸었습니다. ${KID_CALL}는 동생보다 몇 km 더 걸었나요?`,
  },
];
// answer: the last line of the explanation, with the unit
const COMPARE_STORIES = [
  {
    context: '우유 마시기',
    question: (a: string, b: string, word: string) =>
      `${KID_CALL}는 우유를 ${a}L 마셨고, 동생은 ${b}L 마셨습니다. 더 ${word === '큰' ? '많이' : '적게'} 마신 사람은 몇 L를 마셨는지 소수로 쓰세요.`,
    answer: (value: number, word: string) =>
      `더 ${word === '큰' ? '많이' : '적게'} 마신 사람은 ${value}L를 마셨어요.`,
  },
  {
    context: '리본의 길이 비교하기',
    question: (a: string, b: string, word: string) =>
      `빨간 리본의 길이는 ${a}m이고, 파란 리본의 길이는 ${b}m입니다. 더 ${word === '큰' ? '긴' : '짧은'} 리본은 몇 m인지 소수로 쓰세요.`,
    answer: (value: number, word: string) =>
      `더 ${word === '큰' ? '긴' : '짧은'} 리본은 ${value}m예요.`,
  },
];

export function generateDecimalProblem(difficulty: Difficulty): Problem {
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const id = `dec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  if (type === 'place_shift') {
    // 10, 100, 1000 times a number, or its 1/10, 1/100, 1/1000 (written that way: ÷ is grade 6 work)
    const [times, factor] = pickOne<[boolean, number]>(
      difficulty === 'easy'
        ? [
            [true, 10],
            [true, 100],
            [false, 10],
          ]
        : difficulty === 'medium'
          ? [
              [true, 10],
              [true, 100],
              [true, 1000],
              [false, 10],
              [false, 100],
            ]
          : [
              [true, 100],
              [true, 1000],
              [false, 100],
              [false, 1000],
            ],
    );
    // ×: results stay below 1000; 1/10: one decimal place, 1/100 and 1/1000: whole number, so answers have at most 3 decimals
    const value = times
      ? randomScaled(11, 999) / (factor === 1000 ? 1000 : 100)
      : factor === 10
        ? randomInt(11, 999) / 10
        : randomInt(12, 999);
    const answer = Number((times ? value * factor : value / factor).toFixed(4));
    const shift = String(factor).length - 1;
    const part = `1/${factor}`;
    const howFar = `${josa(factor, '은')} 0이 ${shift}개라서 ${PLACE_COUNT[shift]} 칸 옮겨요.`;
    // 120의 1/100 is 1.20 before its last 0 is dropped
    const moved = answer.toFixed(decimalsOf(value) + shift);

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수점의 이동',
      difficulty,
      question: times
        ? `다음을 계산하세요:  ${value} × ${factor}`
        : `${value}의 ${josa(part, '은')} 얼마인가요?`,
      hint: times
        ? '10, 100, 1000을 곱하면 소수점이 0의 개수만큼 오른쪽으로 옮겨져요.'
        : '1/10, 1/100, 1/1000을 구하면 소수점이 분모의 0의 개수만큼 왼쪽으로 옮겨져요.',
      answerType: 'number',
      correctAnswer: answer,
      explanations: times
        ? steps(
            [
              '소수점이 옮겨지는 방향 알아보기',
              `${josa(factor, '을')} 곱하면 수가 커져요. 그래서 소수점이 오른쪽으로 옮겨져요.\n${howFar}`,
            ],
            [
              '소수점 옮기기',
              `${value}의 소수점을 오른쪽으로 ${PLACE_COUNT[shift]} 칸 옮기면 ${is(answer)}.${value < 1 ? ' 맨 앞의 0은 쓰지 않아요.' : ''}`,
            ],
            ['답 구하기', `${value} × ${factor} = ${is(answer)}.`],
          )
        : steps(
            [
              '소수점이 옮겨지는 방향 알아보기',
              `${josa(part, '을')} 구하면 수가 작아져요. 그래서 소수점이 왼쪽으로 옮겨져요.\n${howFar}`,
            ],
            [
              '소수점 옮기기',
              `${Number.isInteger(value) ? `자연수 ${josa(value, '은')} 맨 끝에 소수점이 있다고 생각해요.\n` : ''}${value}의 소수점을 왼쪽으로 ${PLACE_COUNT[shift]} 칸 옮기면 ${is(moved)}.${answer < 1 ? ' 숫자가 없는 자리에는 0을 써요.' : ''}${moved === String(answer) ? '' : `\n끝자리 0을 생략하면 ${is(answer)}.`}`,
            ],
            ['답 구하기', `${value}의 ${josa(part, '은')} ${is(answer)}.`],
          ),
    };
  }

  if (type === 'to_fraction') {
    // easy: tenths, or a few hundredths; medium: hundredths; hard: hundredths that reduce, or eighths such as 0.375
    const eighths = difficulty === 'hard' && Math.random() < 0.2;
    const known = difficulty === 'easy' && Math.random() < 0.4;
    const den = eighths ? 1000 : difficulty === 'easy' && !known ? 10 : 100;
    let num = eighths
      ? pickOne([125, 375, 625, 875])
      : known
        ? pickOne([5, 15, 25, 35, 45, 75])
        : randomInt(1, den - 1);
    while (den === 100 && (num % 10 === 0 || (difficulty === 'hard' && gcd(num, den) === 1))) {
      num = randomInt(1, den - 1);
    }
    const simplified = simplifyFraction(num, den);
    const common = gcd(num, den);
    const places = String(den).length - 1;
    const decimalText = (num / den).toFixed(places);
    const unit = UNIT_OF[places];
    // 75/100 is reduced by 5 and by 5 again, which is easier to see than by 25
    const reducing: string[] = [];
    for (let [rest, n, d] = [common, num, den]; rest > 1; ) {
      const by = rest % 5 === 0 ? 5 : 2;
      const before = `${n}/${d}`;
      [rest, n, d] = [rest / by, n / by, d / by];
      const again = ['분모와 분자를 똑같이', '한 번 더', '또'][reducing.length];
      reducing.push(`${again} ${josa(by, '으로')} 나누면 ${before} = ${is(`${n}/${d}`)}.`);
    }
    const lowest = `${simplified.num}/${simplified.den}`;

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수를 분수로',
      difficulty,
      question: `${josa(decimalText, '을')} 기약분수로 나타내세요.`,
      hint: `소수 ${PLACE_COUNT[places]} 자리 수는 분모가 ${den}인 분수로 나타낼 수 있어요. 그다음 약분할 수 있으면 약분해요.`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: steps(
        [
          `분모가 ${den}인 분수로 바꾸기`,
          `${josa(decimalText, '은')} ${unit}이 ${num}개예요. ${josa(unit, '은')} 1/${den}이라서 ${decimalText} = ${is(`${num}/${den}`)}.`,
        ],
        common > 1 && ['약분하기', reducing.join('\n')],
        [
          '기약분수인지 확인하기',
          `${josa(simplified.num, '과')} ${simplified.den}의 공약수는 1뿐이라서 더 약분할 수 없어요. 답은 ${is(lowest)}.`,
        ],
      ),
    };
  }

  if (type === 'fraction_to_decimal') {
    // Fractions below hard also use 20, 25 and 50, which reach 100 by multiplying by 5, 4 or 2
    const dens =
      difficulty === 'easy'
        ? [2, 4, 5, 20, 25, 50]
        : difficulty === 'medium'
          ? [4, 5, 20, 25, 50]
          : [8, 25, 40, 50];
    // A fraction to convert stays below 1, as in 3/4 or 7/20
    const maxNum = (den: number) => Math.min(difficulty === 'easy' || den === 8 ? 9 : 19, den - 1);
    // Every pair is equally likely, so 1/2 does not come up as often as 7/20
    const [num, den] = pickOne(
      dens.flatMap((d) =>
        Array.from({ length: maxNum(d) }, (_, i): [number, number] => [i + 1, d]).filter(
          ([n]) => gcd(n, d) === 1,
        ),
      ),
    );
    const { text, over, base, factor, value } = overTen(num, den);
    const overBase = `${over}/${base}`;

    return {
      id,
      topicId: 'decimals',
      subtopic: '분수를 소수로',
      difficulty,
      question: `${josa(text, '을')} 소수로 나타내세요.`,
      hint: '분모가 10, 100, 1000 중 하나가 되도록 분모와 분자에 같은 수를 곱해 보세요.',
      answerType: 'number',
      correctAnswer: value,
      explanations: steps(
        [
          `분모를 ${josa(base, '으로')} 만드는 수 찾기`,
          `${den} × ${factor} = ${is(base)}. 그래서 분모와 분자에 똑같이 ${josa(factor, '을')} 곱해요.`,
        ],
        [
          '분모와 분자에 같은 수 곱하기',
          `분자는 ${num} × ${factor} = ${over}, 분모는 ${den} × ${factor} = ${is(base)}.\n${text} = ${is(overBase)}.`,
        ],
        [
          '소수로 나타내기',
          `${josa(overBase, '은')} ${UNIT_OF[String(base).length - 1]}이 ${over}개인 수예요. 소수로 쓰면 ${is(value)}.`,
        ],
      ),
    };
  }

  if (type === 'same_denominator') {
    // 3/4 = □/100, the step that turns a fraction into a decimal
    const dens = difficulty === 'easy' ? [2, 4, 5, 20, 25, 50] : [4, 20, 25, 50];
    const den = pickOne(dens);
    let num = randomNumerator(den);
    while (num > (difficulty === 'easy' ? 9 : 49)) num = randomNumerator(den);
    const base = 10 % den === 0 && Math.random() < 0.5 ? 10 : 100;
    const factor = base / den;
    const over = num * factor;

    return {
      id,
      topicId: 'decimals',
      subtopic: '분모가 10, 100인 분수로 고치기',
      difficulty,
      question: `□에 알맞은 수를 구하세요:  ${num}/${den} = □/${base}`,
      hint: `분모 ${den}에 몇을 곱하면 ${josa(base, '이')} 되는지 찾고, 분자에도 똑같은 수를 곱해 보세요.`,
      answerType: 'number',
      correctAnswer: over,
      explanations: steps(
        [
          '분모에 곱한 수 찾기',
          `${den} × ${factor} = ${is(base)}. 분모 ${den}에 ${josa(factor, '을')} 곱했어요.`,
        ],
        [
          '분자에도 똑같이 곱하기',
          `분수의 크기가 같으려면 분자에도 ${josa(factor, '을')} 곱해요. ${num} × ${factor} = ${is(over)}.`,
        ],
        ['답 구하기', `${num}/${den} = ${is(`${over}/${base}`)}. □에 알맞은 수는 ${is(over)}.`],
      ),
    };
  }

  if (type === 'equal_fraction') {
    // 0.35 = □/20: over 10, 100 or 1000 first, then divided back
    const den = pickOne(difficulty === 'medium' ? [4, 5, 20, 25] : [8, 20, 25, 50]);
    const num = randomNumerator(den);
    const { over, base, factor, value } = overTen(num, den);

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수와 크기가 같은 분수',
      difficulty,
      question: `□에 알맞은 수를 구하세요:  ${value} = □/${den}`,
      hint: `소수를 분모가 ${base}인 분수로 나타낸 다음, 분모가 ${josa(den, '이')} 되도록 분모와 분자를 같은 수로 나누어 보세요.`,
      answerType: 'number',
      correctAnswer: num,
      explanations: steps(
        [
          `분모가 ${base}인 분수로 나타내기`,
          `${josa(value, '은')} ${UNIT_OF[String(base).length - 1]}이 ${over}개라서 ${value} = ${is(`${over}/${base}`)}.`,
        ],
        [
          `분모를 ${josa(den, '으로')} 만드는 수 찾기`,
          `${den} × ${factor} = ${is(base)}. 그래서 ${josa(factor, '으로')} 약분하면 분모가 ${josa(den, '이')} 돼요.`,
        ],
        [
          '약분하기',
          `분모와 분자를 똑같이 ${josa(factor, '으로')} 나누면 ${over}/${base} = ${is(`${num}/${den}`)}.`,
        ],
        ['답 구하기', `□에 알맞은 수는 ${is(num)}.`],
      ),
    };
  }

  if (type === 'mixed_to_decimal') {
    const whole = randomInt(1, difficulty === 'medium' ? 5 : 9);
    const den = pickOne(difficulty === 'medium' ? [2, 4, 5] : [4, 20, 25, 50]);
    const { text, over, base, factor, value } = overTen(randomNumerator(den), den);
    const answer = (whole * base + over) / base;

    return {
      id,
      topicId: 'decimals',
      subtopic: '대분수를 소수로',
      difficulty,
      question: `${josa(whole, '과')} ${josa(text, '을')} 소수로 나타내세요.`,
      hint: '자연수 부분은 그대로 두고, 분수 부분만 분모가 10이나 100인 분수로 고쳐 소수로 나타내 보세요.',
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(
        [
          '자연수 부분과 분수 부분 살펴보기',
          `${josa(whole, '과')} ${josa(text, '은')} ${whole}보다 ${text}만큼 더 큰 수예요. 분수 부분만 소수로 바꿔요.`,
        ],
        [
          '분수 부분을 소수로 나타내기',
          `분모와 분자에 똑같이 ${josa(factor, '을')} 곱하면 ${text} = ${is(`${over}/${base}`)}. 소수로 쓰면 ${is(value)}.`,
        ],
        ['자연수 부분과 더하기', `${whole} + ${value} = ${is(answer)}.`],
      ),
    };
  }

  if (type === 'fraction_compare' || (type === 'story' && Math.random() < 0.34)) {
    const fraction = randomFraction(difficulty);
    const { text, over, base, factor, value } = fraction;
    const other = decimalNear(value, difficulty);
    const bigger = Math.random() < 0.5;
    const word = bigger ? '큰' : '작은';
    const fractionWins = bigger === value > other;
    const fractionFirst = Math.random() < 0.5;
    const [first, second] = fractionFirst ? [text, String(other)] : [String(other), text];
    const [left, right] = fractionFirst ? [value, other] : [other, value];
    const story = type === 'story' ? pickOne(COMPARE_STORIES) : undefined;
    const answer = fractionWins ? value : other;

    return {
      id,
      topicId: 'decimals',
      subtopic: story ? '소수 실생활 문제' : '분수와 소수의 크기 비교',
      difficulty,
      ...(story && { context: story.context }),
      question: story
        ? story.question(first, second, word)
        : `두 수 ${josa(first, '과')} ${second} 중에서 더 ${word} 수를 소수로 쓰세요.`,
      hint: '분수를 분모가 10, 100, 1000인 분수로 고치면 소수로 나타낼 수 있어요. 그다음 소수끼리 비교해 보세요.',
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(
        [
          '분수를 소수로 나타내기',
          `분모와 분자에 똑같이 ${josa(factor, '을')} 곱하면 ${text} = ${is(`${over}/${base}`)}. 소수로 쓰면 ${is(value)}.`,
        ],
        ...comparing([left, right], bigger),
        [
          '답 구하기',
          story
            ? story.answer(answer, word)
            : `더 ${word} 수는 ${fractionWins ? `${is(text)}. 소수로 쓰면 ${is(value)}` : is(other)}.`,
        ],
      ),
    };
  }

  if (type === 'compare_three') {
    // Two fractions and a decimal, all different: 1/2, 0.45, 3/5
    const first = randomFraction(difficulty);
    let second = randomFraction(difficulty);
    while (
      second.value === first.value ||
      Math.abs(second.value - first.value) > (difficulty === 'medium' ? 0.4 : 0.2)
    ) {
      second = randomFraction(difficulty);
    }
    let decimal = decimalNear(first.value, difficulty);
    while (decimal === second.value) decimal = decimalNear(first.value, difficulty);
    const numbers = shuffle<{ text: string; value: number; fraction?: Fraction }>([
      { text: first.text, value: first.value, fraction: first },
      { text: second.text, value: second.value, fraction: second },
      { text: String(decimal), value: decimal },
    ]);
    const bigger = Math.random() < 0.5;
    const word = bigger ? '큰' : '작은';
    const ordered = [...numbers].sort((x, y) => (bigger ? y.value - x.value : x.value - y.value));
    const [winner] = ordered;

    return {
      id,
      topicId: 'decimals',
      subtopic: '분수와 소수 세 수의 크기 비교',
      difficulty,
      question: `${numbers.map((n) => n.text).join(', ')} 중에서 가장 ${word} 수를 소수로 쓰세요.`,
      hint: '분수를 모두 소수로 나타내 보세요. 그다음 소수점 아래 자리 수를 같게 하여 비교해요.',
      answerType: 'number',
      correctAnswer: winner.value,
      explanations: steps(
        [
          '분수를 소수로 나타내기',
          numbers.flatMap((n) => (n.fraction ? [asDecimal(n.fraction)] : [])).join('\n'),
        ],
        ...comparing(
          numbers.map((n) => n.value),
          bigger,
        ),
        [
          '답 구하기',
          `가장 ${word} 수는 ${winner.text.includes('/') ? `${is(winner.text)}. 소수로 쓰면 ${is(winner.value)}` : is(winner.value)}.`,
        ],
      ),
    };
  }

  if (type === 'between') {
    // Tenths strictly between two numbers. medium: a fraction and a decimal; hard: two fractions
    const pick = () => {
      const fraction = randomFraction(difficulty === 'medium' ? 'easy' : 'hard');
      const other = difficulty === 'medium' ? undefined : randomFraction('hard');
      const tenth = randomInt(1, 9) / 10;
      const pair: (Fraction | { text: string; value: number })[] = [
        fraction,
        other ?? { text: String(tenth), value: tenth },
      ];
      pair.sort((x, y) => x.value - y.value);
      const inside = Array.from({ length: 9 }, (_, i) => (i + 1) / 10).filter(
        (n) => n > pair[0].value && n < pair[1].value,
      );
      return { low: pair[0], high: pair[1], inside };
    };
    let { low, high, inside } = pick();
    while (inside.length < 2) ({ low, high, inside } = pick());
    const converted = [low, high].filter((n): n is Fraction => 'over' in n).map(asDecimal);
    // 0.5 is not above 0.5, so an end that is itself a one-place decimal is not counted
    const [lowEnd, highEnd] = [low.value, high.value].map((v) => decimalsOf(v) === 1);
    const leftOut =
      lowEnd && highEnd
        ? `${josa(low.value, '과')} ${josa(high.value, '은')} 세지 않아요. ${low.value}보다 크고 ${high.value}보다 작아야 하니까요.`
        : lowEnd
          ? `${josa(low.value, '은')} 세지 않아요. ${low.value}보다 커야 하니까요.`
          : highEnd
            ? `${josa(high.value, '은')} 세지 않아요. ${high.value}보다 작아야 하니까요.`
            : '';

    return {
      id,
      topicId: 'decimals',
      subtopic: '분수와 소수 사이의 수',
      difficulty,
      question: `${low.text}보다 크고 ${high.text}보다 작은 소수 한 자리 수는 모두 몇 개인가요?`,
      hint: '분수를 소수로 나타낸 다음, 두 수 사이에 있는 소수 한 자리 수를 차례로 써 보세요.',
      answerType: 'number',
      correctAnswer: inside.length,
      explanations: steps(
        ['분수를 소수로 나타내기', converted.join('\n')],
        [
          '사이에 있는 수 찾기',
          `${low.value}보다 크고 ${high.value}보다 작은 소수 한 자리 수를 차례로 써요.\n${is(inside.join(', '))}.${leftOut && `\n${leftOut}`}`,
        ],
        ['개수 세기', `모두 ${inside.length}개예요.`],
      ),
    };
  }

  if (type === 'compare') {
    // A tenths number against hundredths numbers close to it, such as 0.8 and 0.75; hard compares three
    const whole = difficulty === 'easy' ? 0 : randomInt(1, 9);
    const tenth = randomInt(1, 9);
    const scaled = new Set<number>([whole * 100 + tenth * 10]);
    while (scaled.size < (difficulty === 'hard' ? 3 : 2)) {
      scaled.add(whole * 100 + randomScaled(Math.max(1, tenth * 10 - 9), tenth * 10 + 9));
    }
    const values = shuffle([...scaled].map((v) => v / 100));
    const bigger = Math.random() < 0.5;
    const answer = bigger ? Math.max(...values) : Math.min(...values);
    const most = values.length === 3 ? '가장' : '더';
    const askWord = bigger ? '큰' : '작은';

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수의 크기 비교',
      difficulty,
      question:
        values.length === 3
          ? `${values.join(', ')} 중에서 가장 ${askWord} 수는 얼마인가요?`
          : `${josa(values[0], '과')} ${values[1]} 중에서 더 ${askWord} 수는 얼마인가요?`,
      hint: '소수점 아래 자리 수가 다르면 끝에 0을 붙여 자리 수를 같게 해요. 그러면 0.01이 몇 개인지로 비교할 수 있어요.',
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(...comparing(values, bigger), [
        '답 구하기',
        `${most} ${askWord} 수는 ${is(answer)}.`,
      ]),
    };
  }

  if (type === 'addition_subtraction') {
    const picked = pickTwoDecimals(difficulty);
    const { places, scale } = picked;
    let { a, b } = picked;
    const operation = pickOne<'+' | '-'>(['+', '-']);

    if (operation === '-' && a < b) [a, b] = [b, a];

    const answerScaled = operation === '+' ? a + b : a - b;
    const answer = answerScaled / scale;
    const first = String(a / scale);
    const second = String(b / scale);

    return {
      id,
      topicId: 'decimals',
      subtopic: operation === '+' ? '소수의 덧셈' : '소수의 뺄셈',
      difficulty,
      question: `다음 소수의 ${operation === '+' ? '덧셈' : '뺄셈'}을 계산하세요: ${first} ${operation} ${second}`,
      hint: howToCalculate(a, b, places),
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(...calculating(a, b, operation, places)),
    };
  }

  if (type === 'unit_conversion') {
    // small: value in the smaller unit; values stay in the hundreds so both answers are easy to read
    const conversions = [
      { big: 'm', small: 'cm', factor: 100, min: 10, max: 390 },
      { big: 'cm', small: 'mm', factor: 10, min: 12, max: 99 },
      { big: 'kg', small: 'g', factor: 1000, min: 100, max: 900 },
      { big: 'L', small: 'mL', factor: 1000, min: 100, max: 900 },
    ];
    // easy stays with length (× 10, × 100); medium adds kg and L (× 1000)
    const c = pickOne(
      difficulty === 'easy' ? conversions.filter((x) => x.factor <= 100) : conversions,
    );
    // Keep the big-unit value a decimal: one decimal place, or two on hard (2.35m, 0.25kg)
    const step = c.factor === 10 ? 1 : difficulty === 'hard' ? c.factor / 100 : c.factor / 10;
    let smallValue = randomInt(c.min / step, c.max / step) * step;
    while (smallValue % c.factor === 0) {
      smallValue = randomInt(c.min / step, c.max / step) * step;
    }
    const bigValue = smallValue / c.factor;
    const toSmall = Math.random() < 0.5;
    // 1cm = 0.01m, so centimeters are counted in 0.01m
    const oneSmall = `${1 / c.factor}${c.big}`;
    const relation = toSmall
      ? `1${c.big} = ${is(`${c.factor}${c.small}`)}.`
      : `1${c.small} = ${is(oneSmall)}.`;
    const shift = String(c.factor).length - 1;
    const part = `1/${c.factor}`;
    // 0.7kg is 700g: two 0s fill the places the point passes, and the 0 in front goes away
    const filled = decimalsOf(bigValue) < shift;
    const zeros =
      filled && bigValue < 1
        ? ' 숫자가 없는 자리에는 0을 쓰고, 맨 앞의 0은 쓰지 않아요.'
        : filled
          ? ' 숫자가 없는 자리에는 0을 써요.'
          : bigValue < 1
            ? ' 맨 앞의 0은 쓰지 않아요.'
            : '';
    // 140cm is 1.40m before its last 0 is dropped
    const moved = bigValue.toFixed(shift);

    return {
      id,
      topicId: 'decimals',
      subtopic: '길이·무게·들이 단위 바꾸기',
      difficulty,
      question: toSmall
        ? `${bigValue}${unitJosa(c.big, '은')} 몇 ${c.small}인가요?`
        : `${smallValue}${unitJosa(c.small, '은')} 몇 ${c.big}인가요?`,
      hint: `${relation} ${toSmall ? '큰 단위를 작은 단위로 바꾸면 수가 커져요.' : `${unitJosa(oneSmall, '이')} 몇 개인지 생각해 보세요.`}`,
      answerType: 'number',
      correctAnswer: toSmall ? smallValue : bigValue,
      explanations: toSmall
        ? steps(
            ['단위 사이의 관계 알아보기', relation],
            [
              '수가 어떻게 바뀌는지 알아보기',
              `1${unitJosa(c.big, '이')} ${since(`${c.factor}${c.small}`)} ${unitJosa(c.big, '을')} ${unitJosa(c.small, '으로')} 바꾸면 수가 ${c.factor}배가 돼요.\n${c.factor}배가 되면 소수점이 오른쪽으로 ${PLACE_COUNT[shift]} 칸 옮겨져요.`,
            ],
            [
              '소수점 옮기기',
              `${bigValue}의 소수점을 오른쪽으로 ${PLACE_COUNT[shift]} 칸 옮기면 ${is(smallValue)}.${zeros}`,
            ],
            ['답 구하기', `${bigValue}${unitJosa(c.big, '은')} ${is(`${smallValue}${c.small}`)}.`],
          )
        : steps(
            ['단위 사이의 관계 알아보기', relation],
            [
              '수가 어떻게 바뀌는지 알아보기',
              `1${unitJosa(c.small, '이')} ${since(oneSmall)} ${unitJosa(c.small, '을')} ${unitJosa(c.big, '으로')} 바꾸면 수가 ${josa(part, '이')} 돼요.\n${josa(part, '이')} 되면 소수점이 왼쪽으로 ${PLACE_COUNT[shift]} 칸 옮겨져요.`,
            ],
            [
              '소수점 옮기기',
              `자연수 ${josa(smallValue, '은')} 맨 끝에 소수점이 있다고 생각해요.\n${smallValue}의 소수점을 왼쪽으로 ${PLACE_COUNT[shift]} 칸 옮기면 ${is(moved)}.${bigValue < 1 ? ' 숫자가 없는 자리에는 0을 써요.' : ''}${moved === String(bigValue) ? '' : `\n끝자리 0을 생략하면 ${is(bigValue)}.`}`,
            ],
            ['답 구하기', `${smallValue}${unitJosa(c.small, '은')} ${is(`${bigValue}${c.big}`)}.`],
          ),
    };
  }

  if (type === 'decimal_units_count') {
    const hundredths = difficulty === 'hard';
    const unitText = hundredths ? '0.01' : '0.1';
    const scale = hundredths ? 100 : 10;
    const count = hundredths
      ? randomScaled(101, 399)
      : randomScaled(11, difficulty === 'easy' ? 49 : 99);
    const value = count / scale;
    const askValue = Math.random() < 0.5;
    // 45 of 0.1 are 40 of them (4) and 5 of them (0.5)
    const rest = count % scale;
    const [whole, part] = [(count - rest) / scale, rest / scale];
    const enough = `${unitText}이 ${scale}개이면 1이에요.`;

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수의 크기 (0.1, 0.01의 개수)',
      difficulty,
      question: askValue
        ? `${unitText}이 ${count}개인 수는 얼마인가요?`
        : `${josa(value, '은')} ${unitText}이 몇 개인 수인가요?`,
      hint: enough,
      answerType: 'number',
      correctAnswer: askValue ? value : count,
      explanations: askValue
        ? steps(
            ['1을 만드는 개수 알아보기', enough],
            [
              '개수를 둘로 갈라 생각하기',
              `${count}개는 ${count - rest}개와 ${rest}개예요.\n${unitText}이 ${count - rest}개이면 ${whole}, ${rest}개이면 ${is(part)}.`,
            ],
            ['두 수 더하기', `${whole} + ${part} = ${is(value)}.`],
          )
        : steps(
            ['1을 만드는 개수 알아보기', enough],
            [
              '자연수 부분과 소수 부분으로 갈라 생각하기',
              `${josa(value, '은')} ${josa(whole, '과')} ${josa(part, '을')} 더한 수예요.\n${josa(whole, '은')} ${unitText}이 ${count - rest}개, ${josa(part, '은')} ${unitText}이 ${rest}개예요.`,
            ],
            [
              '개수 더하기',
              `${count - rest} + ${rest} = ${since(count)} ${unitText}이 ${count}개예요.`,
            ],
          ),
    };
  }

  if (type === 'make_whole') {
    const places = difficulty === 'hard' ? 2 : 1;
    const scale = 10 ** places;
    const unitText = places === 2 ? '0.01' : '0.1';
    const target = difficulty === 'easy' ? 1 : randomInt(1, difficulty === 'medium' ? 3 : 5);
    let aInt = randomScaled(1, target * scale - 1);
    // Not a half, where the answer just repeats the decimal part of the given number (1.5 + □ = 2)
    while ((aInt % scale) * 2 === scale) aInt = randomScaled(1, target * scale - 1);
    const a = aInt / scale;
    const answer = (target * scale - aInt) / scale;
    // 1.74 + □ = 3: 0.26 fills 1.74 up to 2, and 1 more makes 3
    const next = Math.floor(aInt / scale) + 1;
    const part = aInt % scale;
    const fill = scale - part;
    const more = target - next;

    return {
      id,
      topicId: 'decimals',
      subtopic: '더해서 자연수 만들기',
      difficulty,
      question: `□에 알맞은 소수를 구하세요:  ${a} + □ = ${target}`,
      hint:
        next === 1 && more === 0
          ? `${unitText}이 ${scale}개이면 1이에요. ${unitText}이 몇 개 더 있어야 1이 되는지 생각해 보세요.`
          : more === 0
            ? `${a}의 소수 부분 ${part / scale}에 얼마를 더하면 1이 되는지 생각해 보세요. ${unitText}이 ${scale}개이면 1이에요.`
            : `먼저 ${josa(a, '을')} 바로 다음 자연수 ${josa(next, '으로')} 만들어 보세요. 그다음 ${next}에서 ${target}까지 얼마가 더 필요한지 생각해요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(
        [
          `${next > 1 ? '소수 부분을 ' : ''}${unitText}의 개수로 생각하기`,
          `${next > 1 ? `${a}의 소수 부분 ${josa(part / scale, '은')}` : josa(a, '은')} ${unitText}이 ${part}개예요. ${unitText}이 ${scale}개이면 1이에요.`,
        ],
        [
          '1을 채우는 수 구하기',
          `${scale} - ${part} = ${since(fill)} ${unitText}이 ${fill}개 더 있으면 1이 채워져요.\n${a} + ${fill / scale} = ${is(next)}.`,
        ],
        more > 0 && [
          `${next}에서 ${target}까지 채우기`,
          `${next}에 ${josa(more, '을')} 더하면 ${josa(target, '이')} 돼요.\n${fill / scale} + ${more} = ${is(answer)}.`,
        ],
        ['답 구하기', `□에 알맞은 수는 ${is(answer)}.`],
      ),
    };
  }

  // Word problem: adding or subtracting two decimals
  const { a, b, places, scale } = pickTwoDecimals(difficulty);
  const sum = Math.random() < 0.5;
  const story = pickOne(sum ? SUM_STORIES : DIFFERENCE_STORIES);
  const [first, second] = sum || a > b ? [a, b] : [b, a];
  const result = sum ? first + second : first - second;
  const operation = sum ? '+' : '-';

  return {
    id,
    topicId: 'decimals',
    subtopic: '소수 실생활 문제',
    difficulty,
    context: story.context,
    question: story.question(first / scale, second / scale),
    hint: `${sum ? '모두 얼마인지 구할 때는 두 양을 더해요.' : '남은 양이나 두 양의 차이는 큰 수에서 작은 수를 빼서 구해요.'} 먼저 식을 세워 보세요.`,
    answerType: 'number',
    correctAnswer: result / scale,
    explanations: steps(
      [
        '식 세우기',
        `${story.why} 식으로 쓰면 ${first / scale} ${operation} ${is(second / scale)}.`,
      ],
      ...calculating(
        first,
        second,
        operation,
        places,
        ` 답은 ${is(`${result / scale}${story.unit}`)}.`,
      ),
    ),
  };
}
