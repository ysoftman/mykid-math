import type { Difficulty, Problem } from '../../types/math';
import {
  copula,
  gcd,
  getFactors,
  josa,
  lcm,
  pickOne,
  randomInt,
  randomNumerator,
  type Step,
  simplifyFraction,
  steps,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

// Last explanation step: reduce num/den by the number it names, show it as a whole number, or say it
// is already in lowest terms
export function lowestTermsStep(num: number, den: number): string {
  const common = gcd(num, den);
  const frac = `${num}/${den}`;
  if (common === 1) return `${josa(frac, '은')} 더 이상 약분되지 않는 기약분수예요.`;
  if (common === den) {
    return `분자 ${josa(num, '을')} 분모 ${josa(den, '으로')} 나누면 나누어떨어져요.\n${frac} = ${num} ÷ ${den} = ${num / den}`;
  }
  return `분자 ${josa(num, '과')} 분모 ${josa(den, '을')} 똑같이 ${josa(common, '으로')} 나눠요.\n${frac} = ${num / common}/${den / common}`;
}

// Added to a question whose answer may pass 1, since the answer box takes no mixed number
export const OVER_ONE = '(1보다 크면 가분수로)';

// Shows how a mixed number becomes an improper fraction, with another example when 7/3 is the answer itself
export function mixedNumberExample(answer: { num: number; den: number }): string {
  return answer.num === 7 && answer.den === 3 ? '예: 1과 1/2 = 3/2' : '예: 2와 1/3 = 7/3';
}

// A proper fraction [num, den] in lowest terms with one of the given denominators
export function randomProperFraction(dens: number[]): [number, number] {
  const den = pickOne(dens);
  return [randomNumerator(den), den];
}

// Reduces numerators against denominators before they are multiplied, the way it is done by hand.
// Each note names one pair and what it turns into; what is left multiplies to a fraction in lowest terms.
// topNames says what to call each number on top when it is not a numerator, e.g. '자연수'.
export function cancelFactors(nums: number[], dens: number[], topNames: string[] = []) {
  const [tops, bottoms] = [[...nums], [...dens]];
  const notes: string[] = [];
  for (;;) {
    // The biggest common factor first, so a number is rarely reduced twice
    let best = { common: 1, i: 0, j: 0 };
    for (const [i, top] of tops.entries()) {
      for (const [j, bottom] of bottoms.entries()) {
        const common = gcd(top, bottom);
        if (common > best.common) best = { common, i, j };
      }
    }
    const { common, i, j } = best;
    if (common === 1) return { tops, bottoms, notes };
    notes.push(
      `${topNames[i] ?? '분자'} ${josa(tops[i], '과')} 분모 ${josa(bottoms[j], '을')} ${josa(common, '으로')} 나누면 ${josa(tops[i] / common, '과')} ${josa(bottoms[j] / common, '이')} 돼요.`,
    );
    tops[i] /= common;
    bottoms[j] /= common;
  }
}

// A product worked out the way it is done by hand. When a number on top shares a factor with one
// below, they are reduced first and what is left is multiplied; otherwise the product is already in
// lowest terms. natural is the place on top of a natural number, which has no denominator below it.
function productSteps(expr: string, tops: number[], bottoms: number[], natural = -1): Step[] {
  const names = tops.map((_, i) => (i === natural ? '자연수' : '분자'));
  const left = cancelFactors(tops, bottoms, names);
  const cancelled = left.notes.length > 0;
  const [ts, bs] = cancelled ? [left.tops, left.bottoms] : [tops, bottoms];
  const top = ts.reduce((a, b) => a * b, 1);
  const bottom = bs.reduce((a, b) => a * b, 1);
  // Three numbers do not fit over one fraction bar, so each row is multiplied on its own line
  const work =
    tops.length > 2
      ? `분자: ${ts.join(' × ')} = ${top}\n분모: ${bs.join(' × ')} = ${bottom}\n그래서 답은 ${top}/${bottom}${copula(top)}.`
      : bottom === 1
        ? `${ts.join(' × ')} = ${top}`
        : natural >= 0
          ? `(${ts.join(' × ')})/${bottom} = ${top}/${bottom}`
          : `(${ts.join(' × ')}) / (${bs.join(' × ')}) = ${top}/${bottom}`;
  const how =
    natural < 0
      ? '분자는 분자끼리, 분모는 분모끼리 곱해요.'
      : cancelled
        ? `남은 자연수 ${josa(ts[natural], '을')} 분자에 곱해요.`
        : `분모는 그대로 두고 분자에만 자연수 ${josa(ts[natural], '을')} 곱해요.`;
  if (!cancelled) {
    return [
      [
        natural >= 0 ? '자연수를 분자에 곱하기' : '분자끼리, 분모끼리 곱하기',
        `${how}\n${expr} = ${work}`,
      ],
      ['기약분수로 나타내기', lowestTermsStep(top, bottom)],
    ];
  }
  return [
    [
      '곱하기 전에 약분하기',
      `${natural >= 0 ? '자연수와 분모를' : '분자와 분모를'} 같은 수로 나눌 수 있으면 먼저 약분해요.\n${left.notes.join('\n')}`,
    ],
    [
      '남은 수끼리 곱하기',
      `${bottom === 1 ? '분모가 1이 되어서 남은 수만 곱하면 돼요.' : how}\n${work}`,
    ],
  ];
}

// "3/5 = (3 × 4) / (5 × 4) = 12/20", or a note that the fraction already has the common denominator
function toCommon(num: number, den: number, common: number): string {
  const times = common / den;
  const frac = `${num}/${den}`;
  return times === 1
    ? `${josa(frac, '은')} 분모가 이미 ${common}${copula(common)}.`
    : `${frac} = (${num} × ${times}) / (${den} × ${times}) = ${num * times}/${common}`;
}

// "2와 1/4 = 8/4 + 1/4 = 9/4": the whole part written with the same denominator, then added
const mixedToImproper = (whole: number, num: number, den: number) =>
  `${josa(whole, '과')} ${num}/${den} = ${whole * den}/${den} + ${num}/${den} = ${whole * den + num}/${den}`;

// In textbook order: 크기가 같은 분수·약분·통분, 크기 비교, 덧셈·뺄셈, 곱셈
const TYPES = {
  easy: [
    'equivalent_fraction',
    'simplify',
    'common_factor',
    'common_denominator',
    'compare',
    'same_den_add_sub',
    'mixed_improper',
    'addition',
    'subtraction',
    'mixed_addition',
    'mixed_subtraction',
    'fraction_times_natural',
    'multiplication',
    'fraction_of_number',
    'fraction_of_unit',
  ],
  medium: [
    'equivalent_fraction',
    'simplify',
    'common_factor',
    'common_denominator',
    'compare',
    'addition',
    'subtraction',
    'mixed_addition',
    'mixed_subtraction',
    'three_add_sub',
    'add_sub_word',
    'fraction_times_natural',
    'multiplication',
    'fraction_of_number',
    'fraction_of_unit',
    'mixed_multiplication',
    'three_fraction_product',
  ],
  hard: [
    'equivalent_fraction',
    'simplify',
    'common_denominator',
    'compare',
    'addition',
    'subtraction',
    'mixed_addition',
    'mixed_subtraction',
    'three_add_sub',
    'add_sub_word',
    'fraction_times_natural',
    'multiplication',
    'fraction_of_number',
    'fraction_of_unit',
    'mixed_multiplication',
    'three_fraction_product',
  ],
} as const;

export function generateFractionProblem(difficulty: Difficulty): Problem {
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const id = `frac_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const unlikeDenominators =
    difficulty === 'easy'
      ? [2, 3, 4, 5]
      : difficulty === 'medium'
        ? [2, 3, 4, 5, 6, 8]
        : [5, 6, 7, 8, 9, 10, 12];
  // 7/9 + 2/7 would need 63, too large to work out in your head; easy and medium stay within 40 anyway
  const maxSumCommon = 40;

  if (type === 'simplify') {
    const dens =
      difficulty === 'easy'
        ? [3, 4, 5]
        : difficulty === 'medium'
          ? [4, 5, 6, 7, 8]
          : [7, 8, 9, 11, 12];
    const sd = pickOne(dens);
    let sn = randomInt(1, sd - 1);
    while (gcd(sn, sd) !== 1) sn = randomInt(1, sd - 1);
    const m =
      difficulty === 'easy'
        ? randomInt(2, 4)
        : difficulty === 'medium'
          ? randomInt(3, 6)
          : randomInt(4, 8);
    const [a, b] = [sn * m, sd * m];

    return {
      id,
      topicId: 'fractions',
      subtopic: '약분',
      difficulty,
      question: `${josa(`${a}/${b}`, '을')} 기약분수로 나타내세요.`,
      hint: `기약분수는 더 이상 약분할 수 없는 분수예요. 분자와 분모를 두 수의 최대공약수로 똑같이 나누어 보세요.`,
      answerType: 'fraction',
      correctAnswer: { num: sn, den: sd },
      explanations: [
        {
          title: '1단계: 최대공약수 찾기',
          content: `분자와 분모를 모두 나눌 수 있는 가장 큰 수를 찾아요.\n${josa(a, '과')} ${b}의 최대공약수는 ${m}${copula(m)}.`,
        },
        {
          title: '2단계: 분자와 분모를 나누기',
          content: `분자와 분모를 똑같이 ${josa(m, '으로')} 나눠요.\n${a} ÷ ${m} = ${sn}, ${b} ÷ ${m} = ${sd}\n그래서 ${a}/${b} = ${sn}/${sd}${copula(sn)}.`,
        },
      ],
    };
  }

  if (type === 'common_factor') {
    // 12/18 can be reduced by 2, 3 and 6, the common factors other than 1
    const m = pickOne(difficulty === 'easy' ? [4, 6] : [6, 8, 10, 12]);
    const den = pickOne(difficulty === 'easy' ? [2, 3, 4, 5] : [2, 3, 4, 5, 7]);
    const num = randomNumerator(den);
    const [a, b] = [num * m, den * m];
    const usable = getFactors(m).filter((f) => f > 1);
    const askCount = Math.random() < 0.5;
    const frac = `${a}/${b}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '약분할 수 있는 수 찾기',
      difficulty,
      question: askCount
        ? `${josa(frac, '을')} 약분하려고 합니다. 분모와 분자를 나눌 수 있는 수는 1을 빼고 모두 몇 개인가요?`
        : `${josa(frac, '을')} 약분하려고 합니다. 분모와 분자를 나눌 수 있는 수 중에서 가장 큰 수는 얼마인가요?`,
      hint: '약분할 때는 분모와 분자를 두 수의 공약수로 나누어요. 공약수에는 어떤 수가 있는지 찾아보세요.',
      answerType: 'number',
      correctAnswer: askCount ? usable.length : m,
      explanations: [
        {
          title: '1단계: 분모와 분자의 공약수 찾기',
          content: `약분은 분모와 분자를 두 수의 공약수로 나누는 거예요.\n${josa(b, '과')} ${a}의 공약수는 ${getFactors(m).join(', ')}${copula(m)}.`,
        },
        {
          title: askCount ? '2단계: 1을 빼고 세기' : '2단계: 가장 큰 수 찾기',
          content: askCount
            ? `1로 나누면 분수가 그대로라서 1은 빼요.\n남은 수는 ${usable.join(', ')}, 모두 ${usable.length}개예요.`
            : `공약수 중에서 가장 큰 수는 ${m}${copula(m)}.\n${josa(m, '으로')} 나누면 한 번에 기약분수 ${josa(`${num}/${den}`, '이')} 돼요.`,
        },
      ],
    };
  }

  if (type === 'mixed_addition' || type === 'mixed_subtraction') {
    const isAdd = type === 'mixed_addition';
    // A small common denominator keeps the improper fractions (and the answer) small
    const maxCommon = difficulty === 'easy' ? 12 : difficulty === 'medium' ? 20 : 24;
    // No numerator passes two digits: 3과 11/12 + 3과 7/8 would be 94/24 + 93/24 = 187/24
    const maxTop = difficulty === 'easy' ? 60 : difficulty === 'medium' ? 80 : 99;
    const maxWhole = 3;
    let [den1, den2, w1, w2, num1, num2] = [0, 0, 0, 0, 0, 0];
    let [commonDen, improper1, improper2, resultNum] = [0, 0, 0, 0];
    do {
      den1 = pickOne(unlikeDenominators);
      den2 = pickOne(unlikeDenominators);
      commonDen = lcm(den1, den2);
      // For subtraction w1 > w2 keeps the result positive (fractional parts are below 1)
      w1 = isAdd ? randomInt(1, maxWhole) : randomInt(2, maxWhole + 1);
      w2 = randomInt(1, isAdd ? maxWhole : w1 - 1);
      num1 = randomNumerator(den1);
      num2 = randomNumerator(den2);
      improper1 = (w1 * den1 + num1) * (commonDen / den1);
      improper2 = (w2 * den2 + num2) * (commonDen / den2);
      resultNum = isAdd ? improper1 + improper2 : improper1 - improper2;
    } while (
      den1 === den2 ||
      commonDen > maxCommon ||
      Math.max(improper1, improper2, resultNum) > maxTop
    );
    const simplified = simplifyFraction(resultNum, commonDen);
    const [top1, top2] = [w1 * den1 + num1, w2 * den2 + num2];
    const mixed1 = `${josa(w1, '과')} ${num1}/${den1}`;
    const mixed2 = `${josa(w2, '과')} ${num2}/${den2}`;
    const op = isAdd ? '+' : '-';

    return {
      id,
      topicId: 'fractions',
      subtopic: isAdd ? '대분수의 덧셈' : '대분수의 뺄셈',
      difficulty,
      question: isAdd
        ? `다음 대분수의 덧셈을 계산하여 기약분수인 가분수로 나타내세요:  ${mixed1} + ${mixed2}`
        : `다음 대분수의 뺄셈을 계산하여 기약분수로 나타내세요${OVER_ONE}:  ${mixed1} - ${mixed2}`,
      hint: `대분수를 가분수로 바꾼 다음 통분해서 ${isAdd ? '더해요' : '빼요'}. ${mixedNumberExample(simplified)}`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: '1단계: 대분수를 가분수로 바꾸기',
          content: `자연수 부분을 분수로 바꾸어 분수 부분과 더해요.\n${mixedToImproper(w1, num1, den1)}\n${mixedToImproper(w2, num2, den2)}`,
        },
        {
          title: '2단계: 통분하기',
          content: `분모 ${josa(den1, '과')} ${den2}의 최소공배수 ${josa(commonDen, '으로')} 통분해요.\n${toCommon(top1, den1, commonDen)}\n${toCommon(top2, den2, commonDen)}`,
        },
        {
          title: `3단계: 분자끼리 ${isAdd ? '더하기' : '빼기'}`,
          content: `분모는 그대로 두고 분자끼리 ${isAdd ? '더해요' : '빼요'}.\n${improper1}/${commonDen} ${op} ${improper2}/${commonDen} = ${resultNum}/${commonDen}`,
        },
        {
          title: '4단계: 기약분수로 나타내기',
          content: lowestTermsStep(resultNum, commonDen),
        },
      ],
    };
  }

  if (type === 'fraction_times_natural') {
    const den = pickOne(unlikeDenominators);
    const num = randomNumerator(den);
    const maxNatural = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15;
    let n = randomInt(2, maxNatural);
    // 11/12 × 13 would be 143/12; the product of the numerator stays within two digits
    while (num * n > 99) n = randomInt(2, maxNatural);
    const naturalFirst = Math.random() < 0.5;
    const expr = naturalFirst ? `${n} × ${num}/${den}` : `${num}/${den} × ${n}`;
    const product = simplifyFraction(num * n, den);

    return {
      id,
      topicId: 'fractions',
      subtopic: naturalFirst ? '자연수 × 분수' : '분수 × 자연수',
      difficulty,
      question: `다음 곱셈을 계산하여 기약분수로 나타내세요${OVER_ONE}:  ${expr}`,
      hint: `자연수는 분자에만 곱해요. 곱하기 전에 자연수와 분모를 먼저 약분하면 계산이 쉬워요!`,
      answerType: 'fraction',
      correctAnswer: product,
      explanations: steps(
        ...productSteps(expr, naturalFirst ? [n, num] : [num, n], [den], naturalFirst ? 0 : 1),
      ),
    };
  }

  if (type === 'addition') {
    // Unlike denominator addition
    let den1 = pickOne(unlikeDenominators);
    let den2 = pickOne(unlikeDenominators);
    while (den1 === den2 || lcm(den1, den2) > maxSumCommon) {
      den1 = pickOne(unlikeDenominators);
      den2 = pickOne(unlikeDenominators);
    }

    const num1 = randomNumerator(den1);
    const num2 = randomNumerator(den2);

    const commonDen = lcm(den1, den2);
    const newNum1 = num1 * (commonDen / den1);
    const newNum2 = num2 * (commonDen / den2);
    const totalNum = newNum1 + newNum2;

    const simplified = simplifyFraction(totalNum, commonDen);

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 덧셈 (통분)',
      difficulty,
      question: `다음 분수의 덧셈을 계산하여 기약분수로 나타내세요${OVER_ONE}:  ${num1}/${den1} + ${num2}/${den2}`,
      hint: `분모가 다르면 먼저 통분(분모를 같게 만들기)해요. 그다음 분자끼리 더하고, 약분할 수 있으면 약분해요.`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: '1단계: 공통분모 정하기',
          content: `분모가 다르면 바로 더할 수 없어요.\n분모 ${josa(den1, '과')} ${den2}의 최소공배수 ${josa(commonDen, '을')} 공통분모로 해요.`,
        },
        {
          title: '2단계: 통분하기',
          content: `분모와 분자에 같은 수를 곱해서 분모를 ${josa(commonDen, '으로')} 만들어요.\n${toCommon(num1, den1, commonDen)}\n${toCommon(num2, den2, commonDen)}`,
        },
        {
          title: '3단계: 분자끼리 더하기',
          content: `분모는 그대로 두고 분자끼리 더해요.\n${newNum1}/${commonDen} + ${newNum2}/${commonDen} = ${totalNum}/${commonDen}`,
        },
        {
          title: '4단계: 기약분수로 나타내기',
          content: lowestTermsStep(totalNum, commonDen),
        },
      ],
    };
  }

  if (type === 'subtraction') {
    const subtractionDenominators = unlikeDenominators.filter((den) => den > 2);
    let den1 = pickOne(unlikeDenominators);
    let den2 = pickOne(subtractionDenominators);
    while (den1 === den2 || lcm(den1, den2) > maxSumCommon) {
      den1 = pickOne(unlikeDenominators);
      den2 = pickOne(subtractionDenominators);
    }

    let num1 = randomNumerator(den1);
    let num2 = randomNumerator(den2);

    // Put the larger fraction first; two reduced fractions with different denominators are never equal
    if (num1 / den1 < num2 / den2) {
      [num1, den1, num2, den2] = [num2, den2, num1, den1];
    }

    const commonDen = lcm(den1, den2);
    const newNum1 = num1 * (commonDen / den1);
    const newNum2 = num2 * (commonDen / den2);
    const diffNum = newNum1 - newNum2;
    const simplified = simplifyFraction(diffNum, commonDen);

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 뺄셈 (통분)',
      difficulty,
      question: `다음 분수의 뺄셈을 계산하여 기약분수로 나타내세요:  ${num1}/${den1} - ${num2}/${den2}`,
      hint: `분모가 다르면 먼저 통분(분모를 같게 만들기)해요. 그다음 앞의 분자에서 뒤의 분자를 빼요.`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: '1단계: 공통분모 정하기',
          content: `분모가 다르면 바로 뺄 수 없어요.\n분모 ${josa(den1, '과')} ${den2}의 최소공배수 ${josa(commonDen, '을')} 공통분모로 해요.`,
        },
        {
          title: '2단계: 통분하기',
          content: `분모와 분자에 같은 수를 곱해서 분모를 ${josa(commonDen, '으로')} 만들어요.\n${toCommon(num1, den1, commonDen)}\n${toCommon(num2, den2, commonDen)}`,
        },
        {
          title: '3단계: 분자끼리 빼기',
          content: `분모는 그대로 두고 분자끼리 빼요.\n${newNum1}/${commonDen} - ${newNum2}/${commonDen} = ${diffNum}/${commonDen}`,
        },
        {
          title: '4단계: 기약분수로 나타내기',
          content: lowestTermsStep(diffNum, commonDen),
        },
      ],
    };
  }

  if (type === 'multiplication') {
    const multiplicationDenominators =
      difficulty === 'easy'
        ? [2, 3, 4, 5]
        : difficulty === 'medium'
          ? [3, 4, 5, 6, 7]
          : [5, 6, 7, 8, 9];
    const den1 = pickOne(multiplicationDenominators);
    const num1 = randomNumerator(den1);
    const den2 = pickOne(multiplicationDenominators);
    const num2 = randomNumerator(den2);

    const multNum = num1 * num2;
    const multDen = den1 * den2;
    const simplified = simplifyFraction(multNum, multDen);
    const expr = `${num1}/${den1} × ${num2}/${den2}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 곱셈',
      difficulty,
      question: `다음 분수의 곱셈을 계산하여 기약분수로 나타내세요:  ${expr}`,
      hint: `분수의 곱셈은 분자는 분자끼리, 분모는 분모끼리 곱해요. 곱하기 전에 분자와 분모를 약분하면 계산이 쉬워요!`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: steps(...productSteps(expr, [num1, num2], [den1, den2])),
    };
  }

  if (type === 'fraction_of_number') {
    const den =
      difficulty === 'easy'
        ? randomInt(2, 4)
        : difficulty === 'medium'
          ? randomInt(3, 7)
          : randomInt(5, 10);
    const num = randomNumerator(den);
    const unit =
      difficulty === 'easy'
        ? randomInt(2, 8)
        : difficulty === 'medium'
          ? randomInt(4, 12)
          : randomInt(6, 12);
    const whole = den * unit;
    const answer = num * unit;
    const frac = `${num}/${den}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '어떤 수의 분수만큼 구하기',
      difficulty,
      question: `${KID_CALL}가 구운 쿠키 ${whole}개 중에서 ${frac}만큼을 친구들에게 나누어 주었습니다. 나누어 준 쿠키는 몇 개인가요?`,
      hint: `${josa(frac, '은')} 전체를 똑같이 ${den}묶음으로 나눈 것 중의 ${num}묶음이에요. 먼저 한 묶음이 몇 개인지 구해 보세요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 전체를 똑같이 나누기',
          content: `${josa(frac, '은')} 전체를 똑같이 ${den}묶음으로 나눈 것 중의 ${num}묶음이에요.\n한 묶음: ${whole} ÷ ${den} = ${unit}개`,
        },
        {
          title: '2단계: 묶음 수만큼 구하기',
          content:
            num === 1
              ? `한 묶음만 구하면 되니까 나누어 준 쿠키는 ${unit}개예요.`
              : `${num}묶음이니까 ${unit} × ${num} = ${answer}개예요.\n나누어 준 쿠키는 ${answer}개예요.`,
        },
      ],
    };
  }

  if (type === 'equivalent_fraction') {
    const den = pickOne(
      difficulty === 'easy'
        ? [2, 3, 4, 5]
        : difficulty === 'medium'
          ? [3, 4, 5, 6, 8]
          : [4, 5, 6, 7, 8, 9],
    );
    const num = randomNumerator(den);
    const k = randomInt(2, difficulty === 'hard' ? 6 : 4);
    const askNum = Math.random() < 0.5;
    // Easy only multiplies up; the others also divide a bigger fraction down
    const divide = difficulty !== 'easy' && Math.random() < 0.5;

    if (divide) {
      return {
        id,
        topicId: 'fractions',
        subtopic: '크기가 같은 분수',
        difficulty,
        question: `□에 알맞은 수를 구하세요:  ${num * k}/${den * k} = ${askNum ? `□/${den}` : `${num}/□`}`,
        hint: `분모와 분자를 0이 아닌 같은 수로 나누어도 크기가 같은 분수가 돼요.`,
        answerType: 'number',
        correctAnswer: askNum ? num : den,
        explanations: [
          {
            title: '1단계: 몇으로 나누었는지 찾기',
            content: askNum
              ? `분모 ${josa(den * k, '을')} ${josa(k, '으로')} 나누어서 ${josa(den, '이')} 되었어요.`
              : `분자 ${josa(num * k, '을')} ${josa(k, '으로')} 나누어서 ${josa(num, '이')} 되었어요.`,
          },
          {
            title: '2단계: 똑같이 나누기',
            content: askNum
              ? `분자도 똑같이 ${josa(k, '으로')} 나눠요.\n${num * k} ÷ ${k} = ${num}, 그래서 □ = ${num}`
              : `분모도 똑같이 ${josa(k, '으로')} 나눠요.\n${den * k} ÷ ${k} = ${den}, 그래서 □ = ${den}`,
          },
        ],
      };
    }

    return {
      id,
      topicId: 'fractions',
      subtopic: '크기가 같은 분수',
      difficulty,
      question: `□에 알맞은 수를 구하세요:  ${num}/${den} = ${askNum ? `□/${den * k}` : `${num * k}/□`}`,
      hint: `분모와 분자에 0이 아닌 같은 수를 곱하면 크기가 같은 분수가 돼요.`,
      answerType: 'number',
      correctAnswer: askNum ? num * k : den * k,
      explanations: [
        {
          title: '1단계: 몇 배 했는지 찾기',
          content: askNum
            ? `분모 ${den}에 ${josa(k, '을')} 곱해서 ${josa(den * k, '이')} 되었어요.`
            : `분자 ${num}에 ${josa(k, '을')} 곱해서 ${josa(num * k, '이')} 되었어요.`,
        },
        {
          title: '2단계: 똑같이 곱하기',
          content: askNum
            ? `분자에도 똑같이 ${josa(k, '을')} 곱해요.\n${num} × ${k} = ${num * k}, 그래서 □ = ${num * k}`
            : `분모에도 똑같이 ${josa(k, '을')} 곱해요.\n${den} × ${k} = ${den * k}, 그래서 □ = ${den * k}`,
        },
      ],
    };
  }

  if (type === 'same_den_add_sub') {
    const den = randomInt(3, 6);
    const mode = pickOne(['add', 'sub', 'one'] as const);
    // Both given fractions are in lowest terms, as in the textbook; a sum may pass 1
    const n1 = mode === 'sub' ? randomNumerator(den, 2) : randomNumerator(den);
    let n2 = mode === 'add' ? randomNumerator(den) : mode === 'sub' ? randomInt(1, n1 - 1) : 0;
    while (n2 > 1 && gcd(n2, den) !== 1) n2 = randomInt(1, n2 - 1);
    const resultNum = mode === 'add' ? n1 + n2 : mode === 'sub' ? n1 - n2 : den - n1;
    const result = simplifyFraction(resultNum, den);
    const sign = mode === 'add' ? '+' : '-';
    const expr = mode === 'one' ? `1 - ${n1}/${den}` : `${n1}/${den} ${sign} ${n2}/${den}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '분모가 같은 분수의 계산',
      difficulty,
      // Only a sum can pass 1
      question: `다음을 계산하여 기약분수로 나타내세요${mode === 'add' ? OVER_ONE : ''}:  ${expr}`,
      hint:
        mode === 'one'
          ? `1을 분모가 ${den}인 분수로 바꾸어 보세요. 1은 분자와 분모가 같은 분수예요.`
          : `분모가 같으면 분모는 그대로 두고 분자끼리 계산해요.`,
      answerType: 'fraction',
      correctAnswer: result,
      explanations: [
        {
          title: '1단계: 분자끼리 계산하기',
          content:
            mode === 'one'
              ? `1을 분모가 ${den}인 분수로 바꾸면 ${den}/${den}${copula(den)}.\n${expr} = ${den}/${den} - ${n1}/${den} = ${resultNum}/${den}`
              : `분모가 같으니까 분모는 그대로 두고 분자끼리 ${mode === 'add' ? '더해요' : '빼요'}.\n${expr} = (${n1} ${sign} ${n2})/${den} = ${resultNum}/${den}`,
        },
        {
          title: '2단계: 기약분수로 나타내기',
          content: lowestTermsStep(resultNum, den),
        },
      ],
    };
  }

  if (type === 'fraction_of_unit') {
    const units = [
      { whole: '1시간', value: 60, unit: '분', dens: [2, 3, 4, 5, 6, 10, 12] },
      { whole: '1m', value: 100, unit: 'cm', dens: [2, 4, 5, 10, 20, 25] },
      { whole: '하루', value: 24, unit: '시간', dens: [2, 3, 4, 6, 8, 12] },
      { whole: '1년', value: 12, unit: '개월', dens: [2, 3, 4, 6] },
    ];
    const u = pickOne(units);
    const maxDen = difficulty === 'easy' ? 5 : difficulty === 'medium' ? 10 : 25;
    // Hard needs a numerator above 1, so a halving is not enough
    const den = pickOne(u.dens.filter((d) => d <= maxDen && (difficulty !== 'hard' || d > 2)));
    const num = randomNumerator(den, difficulty === 'hard' ? 2 : 1);
    const part = u.value / den;
    const frac = `${num}/${den}`;
    // "60분", "100cm": josa and copula read a unit in letters as ending in a vowel (센티미터)
    const amount = (n: number) => `${n}${u.unit}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '단위의 분수만큼 구하기',
      difficulty,
      question: `${u.whole}의 ${josa(frac, '은')} 몇 ${u.unit}인가요?`,
      hint: `먼저 ${josa(u.whole, '이')} 몇 ${u.unit}인지 떠올린 다음, 똑같이 ${josa(den, '으로')} 나눈 것 중의 ${num}만큼을 구해 보세요.`,
      answerType: 'number',
      correctAnswer: part * num,
      explanations: [
        {
          title: '1단계: 작은 단위로 바꾸기',
          content: `${josa(u.whole, '은')} ${amount(u.value)}${copula(u.unit)}.`,
        },
        {
          // "60분의 1/10" would read like the fraction 1/60, so the division is put in words
          title: '2단계: 똑같이 나눈 한 부분 구하기',
          content: `${josa(amount(u.value), '을')} 똑같이 ${josa(den, '으로')} 나누면 한 부분은\n${u.value} ÷ ${den} = ${amount(part)}${copula(u.unit)}.`,
        },
        ...(num > 1
          ? [
              {
                title: '3단계: 분자만큼 모으기',
                content: `${josa(frac, '은')} 그 한 부분이 ${num}개예요.\n${part} × ${num} = ${amount(part * num)}${copula(u.unit)}.`,
              },
            ]
          : []),
      ],
    };
  }

  if (type === 'mixed_improper') {
    const den = randomInt(2, 5);
    const num = randomNumerator(den);
    const whole = randomInt(1, 3);
    const improper = whole * den + num;
    const toImproper = Math.random() < 0.5;
    const mixed = `${josa(whole, '과')} ${num}/${den}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: toImproper ? '대분수를 가분수로' : '가분수를 대분수로',
      difficulty,
      question: toImproper
        ? `${josa(whole, '과')} ${josa(`${num}/${den}`, '을')} 가분수로 나타내세요.`
        : `${josa(`${improper}/${den}`, '을')} 대분수로 나타내면 □와 ${num}/${den}입니다. □에 알맞은 수를 구하세요.`,
      hint: toImproper
        ? `자연수 ${josa(whole, '을')} 분모가 ${den}인 분수로 바꾼 다음 분수 부분과 더해 보세요. 1은 ${josa(`${den}/${den}`, '과')} 같아요.`
        : `${improper} 안에 ${josa(den, '이')} 몇 번 들어가는지 생각해 보세요.`,
      answerType: toImproper ? 'fraction' : 'number',
      correctAnswer: toImproper ? { num: improper, den } : whole,
      explanations: toImproper
        ? [
            {
              title: '1단계: 자연수를 분수로 바꾸기',
              content: `자연수 ${josa(whole, '을')} 분모가 ${den}인 분수로 바꿔요.\n${whole} = ${whole * den}/${den}`,
            },
            {
              title: '2단계: 분수 부분과 더하기',
              content: `분모가 같으니까 분자끼리 더해요.\n${whole * den}/${den} + ${num}/${den} = ${improper}/${den}`,
            },
          ]
        : [
            {
              title: '1단계: 분자를 분모로 나누기',
              content: `분자 ${josa(improper, '을')} 분모 ${josa(den, '으로')} 나누어요.\n${improper} ÷ ${den} = ${whole} ... ${num}`,
            },
            {
              title: '2단계: 몫은 자연수, 나머지는 분자',
              content: `몫 ${josa(whole, '은')} 자연수 부분, 나머지 ${josa(num, '은')} 분자가 돼요.\n${improper}/${den} = ${mixed}, 그래서 □ = ${whole}`,
            },
          ],
    };
  }

  // A small common denominator keeps the comparison and the common denominator in mental-math range
  const maxCommon = difficulty === 'easy' ? 12 : difficulty === 'medium' ? 24 : 40;

  if (type === 'compare') {
    // Equal numerators compare by denominator alone, which only easy practises; a denominator
    // above 2 leaves another numerator to pick
    const dens =
      difficulty === 'easy' ? unlikeDenominators : unlikeDenominators.filter((d) => d > 2);
    const den1 = pickOne(dens);
    let den2 = pickOne(dens);
    while (den2 === den1 || lcm(den1, den2) > maxCommon) den2 = pickOne(dens);
    const num1 = randomNumerator(den1);
    let num2 = randomNumerator(den2);
    while (difficulty !== 'easy' && num2 === num1) num2 = randomNumerator(den2);
    const commonDen = lcm(den1, den2);
    const newNum1 = num1 * (commonDen / den1);
    const newNum2 = num2 * (commonDen / den2);
    const askBigger = Math.random() < 0.5;
    const firstWins = askBigger ? newNum1 > newNum2 : newNum1 < newNum2;
    const answer = firstWins ? { num: num1, den: den1 } : { num: num2, den: den2 };
    const frac1 = `${num1}/${den1}`;
    const frac2 = `${num2}/${den2}`;
    const sign = newNum1 > newNum2 ? '>' : '<';

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 크기 비교',
      difficulty,
      question: `두 분수 ${josa(frac1, '과')} ${frac2} 중에서 더 ${askBigger ? '큰' : '작은'} 분수를 쓰세요.`,
      hint: `분모가 다르면 먼저 통분(분모를 같게 만들기)해요. 분모가 같아지면 분자가 큰 분수가 더 커요.`,
      answerType: 'fraction',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 통분하기',
          content: `분모가 같아야 크기를 비교하기 쉬워요.\n분모 ${josa(den1, '과')} ${den2}의 최소공배수 ${josa(commonDen, '으로')} 통분해요.\n${toCommon(num1, den1, commonDen)}\n${toCommon(num2, den2, commonDen)}`,
        },
        {
          title: '2단계: 분자 비교하기',
          content: `분모가 같으면 분자가 큰 분수가 더 커요.\n${newNum1}/${commonDen} ${sign} ${newNum2}/${commonDen}${copula(newNum2)}.\n그래서 ${frac1} ${sign} ${frac2}${copula(num2)}.\n더 ${askBigger ? '큰' : '작은'} 분수는 ${answer.num}/${answer.den}${copula(answer.num)}.`,
        },
      ],
    };
  }

  if (type === 'common_denominator') {
    const den1 = pickOne(unlikeDenominators);
    let den2 = pickOne(unlikeDenominators);
    // A denominator that divides the other makes the bigger one the answer at a glance
    while (den2 === den1 || den1 % den2 === 0 || den2 % den1 === 0 || lcm(den1, den2) > maxCommon) {
      den2 = pickOne(unlikeDenominators);
    }
    const num1 = randomNumerator(den1);
    const num2 = randomNumerator(den2);
    const commonDen = lcm(den1, den2);
    const frac1 = `${num1}/${den1}`;
    const frac2 = `${num2}/${den2}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '통분',
      difficulty,
      question: `두 분수 ${josa(frac1, '과')} ${josa(frac2, '을')} 통분하려고 합니다. 공통분모가 될 수 있는 수 중에서 가장 작은 수는 얼마인가요?`,
      hint: `공통분모는 두 분모의 공배수예요. 그중 가장 작은 수는 두 분모의 최소공배수!`,
      answerType: 'number',
      correctAnswer: commonDen,
      explanations: [
        {
          title: '1단계: 두 분모의 공배수 찾기',
          content: `공통분모는 두 분모의 공배수 가운데 하나예요.\n분모 ${josa(den1, '과')} ${den2}의 공배수: ${commonDen}, ${commonDen * 2}, ${commonDen * 3}, ...`,
        },
        {
          title: '2단계: 가장 작은 공배수 고르기',
          content: `공배수 가운데 가장 작은 수는 최소공배수 ${commonDen}${copula(commonDen)}.\n${josa(commonDen, '으로')} 통분하면 ${frac1} = ${num1 * (commonDen / den1)}/${commonDen}, ${frac2} = ${num2 * (commonDen / den2)}/${commonDen}${copula(num2 * (commonDen / den2))}.`,
        },
      ],
    };
  }

  if (type === 'add_sub_word') {
    const maxCommonDen = difficulty === 'medium' ? 24 : 40;
    let first = randomProperFraction(unlikeDenominators);
    let second = randomProperFraction(unlikeDenominators);
    while (first[1] === second[1] || lcm(first[1], second[1]) > maxCommonDen) {
      first = randomProperFraction(unlikeDenominators);
      second = randomProperFraction(unlikeDenominators);
    }
    const isAdd = Math.random() < 0.5;
    if (!isAdd && first[0] / first[1] < second[0] / second[1]) {
      [first, second] = [second, first];
    }
    const [[n1, d1], [n2, d2]] = [first, second];
    const [a, b] = [`${n1}/${d1}`, `${n2}/${d2}`];
    const commonDen = lcm(d1, d2);
    const [up1, up2] = [n1 * (commonDen / d1), n2 * (commonDen / d2)];
    const resultNum = isAdd ? up1 + up2 : up1 - up2;
    const result = simplifyFraction(resultNum, commonDen);
    const op = isAdd ? '+' : '-';
    // why says which calculation the story needs; it opens both the hint and the first step
    const story = pickOne(
      isAdd
        ? [
            {
              context: '주스 만들기',
              text: `포도 주스 ${a}L와 사과 주스 ${b}L를 섞었습니다. 섞은 주스는 모두 몇 L인지`,
              why: '섞은 주스의 양은 두 주스의 양을 더해서 구해요.',
              unit: 'L',
            },
            {
              context: '걸은 거리',
              text: `${KID_CALL}는 오전에 ${a}km, 오후에 ${b}km를 걸었습니다. 하루 동안 걸은 거리는 모두 몇 km인지`,
              why: '하루 동안 걸은 거리는 오전과 오후에 걸은 거리를 더해서 구해요.',
              unit: 'km',
            },
            {
              context: '텃밭 가꾸기',
              text: `감자를 어제는 ${a}kg, 오늘은 ${b}kg 캤습니다. 이틀 동안 캔 감자는 모두 몇 kg인지`,
              why: '이틀 동안 캔 감자의 양은 어제와 오늘 캔 양을 더해서 구해요.',
              unit: 'kg',
            },
          ]
        : [
            {
              context: '우유 마시기',
              text: `우유 ${a}L 중에서 ${b}L를 마셨습니다. 남은 우유는 몇 L인지`,
              why: '남은 우유의 양은 처음 양에서 마신 양을 빼서 구해요.',
              unit: 'L',
            },
            {
              context: '리본 자르기',
              text: `리본 ${a}m 중에서 ${b}m를 잘라 썼습니다. 남은 리본은 몇 m인지`,
              why: '남은 리본의 길이는 처음 길이에서 잘라 쓴 길이를 빼서 구해요.',
              unit: 'm',
            },
            {
              context: '거리 비교',
              text: `집에서 학교까지는 ${a}km, 집에서 도서관까지는 ${b}km입니다. 학교는 도서관보다 몇 km 더 먼지`,
              why: '얼마나 더 먼지는 먼 거리에서 가까운 거리를 빼서 구해요.',
              unit: 'km',
            },
          ],
    );

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 덧셈과 뺄셈 문장제',
      difficulty,
      context: story.context,
      question: `${story.text} 기약분수로 나타내세요${isAdd ? OVER_ONE : ''}.`,
      hint: `${story.why} 분모가 다르니 먼저 통분해 보세요!`,
      answerType: 'fraction',
      correctAnswer: result,
      explanations: [
        { title: '1단계: 식 세우기', content: `${story.why}\n식: ${a} ${op} ${b}` },
        {
          title: '2단계: 통분하기',
          content: `분모 ${josa(d1, '과')} ${d2}의 최소공배수 ${josa(commonDen, '으로')} 통분해요.\n${toCommon(n1, d1, commonDen)}\n${toCommon(n2, d2, commonDen)}`,
        },
        {
          title: `3단계: 분자끼리 ${isAdd ? '더하기' : '빼기'}`,
          content: `분모는 그대로 두고 분자끼리 ${isAdd ? '더해요' : '빼요'}.\n${up1}/${commonDen} ${op} ${up2}/${commonDen} = ${resultNum}/${commonDen}`,
        },
        {
          title: '4단계: 기약분수로 나타내기',
          // 킬로그램 ends in a consonant, 리터 and 미터 in a vowel
          content: `${lowestTermsStep(resultNum, commonDen)}\n답은 ${result.num}/${result.den}${story.unit}${story.unit === 'kg' ? '이에요' : '예요'}.`,
        },
      ],
    };
  }

  if (type === 'three_add_sub') {
    // All three denominators share a small common one, e.g. 1/2 + 2/3 - 1/6
    const commonDen = pickOne(difficulty === 'medium' ? [6, 8, 10, 12] : [12, 18, 20, 24]);
    const dens = getFactors(commonDen).filter((d) => d > 1);
    const signed = (op: string, n: number) => (op === '+' ? n : -n);
    // Halves, thirds and sixths never leave anything after "- -", e.g. 5/6 - 1/2 - 1/3 = 0
    const [op1, op2] = pickOne([
      ['+', '+'],
      ['+', '-'],
      ['-', '+'],
      ...(commonDen === 6 ? [] : [['-', '-']]),
    ]);
    let fs: [number, number][] = [];
    let ups: number[] = [];
    let partial = 0;
    let resultNum = 0;
    // Neither the running total nor the result may drop to 0 or below
    while (partial <= 0 || resultNum <= 0 || new Set(fs.map(([, d]) => d)).size < 3) {
      fs = [randomProperFraction(dens), randomProperFraction(dens), randomProperFraction(dens)];
      ups = fs.map(([n, d]) => n * (commonDen / d));
      partial = ups[0] + signed(op1, ups[1]);
      resultNum = partial + signed(op2, ups[2]);
    }
    const least = fs.reduce((l, [, d]) => lcm(l, d), 1);
    const scale = commonDen / least;
    const [u1, u2, u3] = ups.map((u) => u / scale);
    const middle = partial / scale;
    const total = resultNum / scale;
    const [f1, f2, f3] = fs.map(([n, d]) => `${n}/${d}`);

    return {
      id,
      topicId: 'fractions',
      subtopic: '세 분수의 덧셈과 뺄셈',
      difficulty,
      question: `다음을 계산하여 기약분수로 나타내세요${OVER_ONE}:  ${f1} ${op1} ${f2} ${op2} ${f3}`,
      hint: '세 분모의 최소공배수로 한꺼번에 통분한 다음, 앞에서부터 차례로 계산해 보세요.',
      answerType: 'fraction',
      correctAnswer: simplifyFraction(total, least),
      explanations: [
        {
          title: '1단계: 세 분수를 한꺼번에 통분하기',
          content: `분모 ${fs.map(([, d]) => d).join(', ')}의 최소공배수는 ${least}${copula(least)}.\n세 분수의 분모를 모두 ${josa(least, '으로')} 맞추어요.\n${u1}/${least} ${op1} ${u2}/${least} ${op2} ${u3}/${least}`,
        },
        {
          title: '2단계: 앞에서부터 분자끼리 계산하기',
          content: `분모는 그대로 두고 분자를 앞에서부터 차례로 계산해요.\n${u1} ${op1} ${u2} = ${middle}, ${middle} ${op2} ${u3} = ${total}\n그래서 ${total}/${least}${copula(total)}.`,
        },
        { title: '3단계: 기약분수로 나타내기', content: lowestTermsStep(total, least) },
      ],
    };
  }

  if (type === 'mixed_multiplication') {
    const dens = difficulty === 'medium' ? [2, 3, 4, 5] : [2, 3, 4, 5, 6, 8];
    // The product of the two numerators stays within two digits
    const maxNum = difficulty === 'medium' ? 60 : 99;
    // Medium multiplies by a proper fraction or a natural number, hard by another mixed number
    const second = difficulty === 'hard' ? 'mixed' : pickOne(['proper', 'natural'] as const);
    let whole1 = 1;
    let whole2 = 0;
    let [n1, d1] = randomProperFraction(dens);
    let [n2, d2] = [0, 1];
    let [top1, top2] = [0, 0];
    do {
      whole1 = randomInt(1, 3);
      [n1, d1] = randomProperFraction(dens);
      whole2 = second === 'proper' ? 0 : second === 'natural' ? randomInt(2, 6) : randomInt(1, 3);
      [n2, d2] = second === 'natural' ? [0, 1] : randomProperFraction(dens);
      [top1, top2] = [whole1 * d1 + n1, whole2 * d2 + n2];
    } while (top1 * top2 > maxNum);
    const mixed1 = `${josa(whole1, '과')} ${n1}/${d1}`;
    const text2 =
      second === 'mixed'
        ? `${josa(whole2, '과')} ${n2}/${d2}`
        : second === 'natural'
          ? `${whole2}`
          : `${n2}/${d2}`;
    const product = simplifyFraction(top1 * top2, d1 * d2);

    return {
      id,
      topicId: 'fractions',
      subtopic: '대분수의 곱셈',
      difficulty,
      question: `다음 곱셈을 계산하여 기약분수로 나타내세요${OVER_ONE}:  ${mixed1} × ${text2}`,
      hint: `대분수는 반드시 가분수로 바꾼 다음 곱해요. ${mixedNumberExample(product)}`,
      answerType: 'fraction',
      correctAnswer: product,
      explanations: steps(
        [
          '대분수를 가분수로 바꾸기',
          `자연수 부분을 분수로 바꾸어 분수 부분과 더해요.\n${mixedToImproper(whole1, n1, d1)}${second === 'mixed' ? `\n${mixedToImproper(whole2, n2, d2)}` : ''}`,
        ],
        ...(second === 'natural'
          ? productSteps(`${top1}/${d1} × ${top2}`, [top1, top2], [d1], 1)
          : productSteps(`${top1}/${d1} × ${top2}/${d2}`, [top1, top2], [d1, d2])),
      ),
    };
  }

  // three_fraction_product
  // As in 1/2 × 2/3 × 3/4, some numerator and denominator always cancel
  const dens = difficulty === 'medium' ? [2, 3, 4, 5, 6] : [3, 4, 5, 6, 7, 8];
  const maxDen = difficulty === 'medium' ? 90 : 160;
  let fs: [number, number][] = [];
  let productNum = 1;
  let productDen = 1;
  while (gcd(productNum, productDen) === 1 || productDen > maxDen) {
    fs = [randomProperFraction(dens), randomProperFraction(dens), randomProperFraction(dens)];
    productNum = fs.reduce((p, [n]) => p * n, 1);
    productDen = fs.reduce((p, [, d]) => p * d, 1);
  }
  const expr = fs.map(([n, d]) => `${n}/${d}`).join(' × ');

  return {
    id,
    topicId: 'fractions',
    subtopic: '세 분수의 곱셈',
    difficulty,
    question: `다음 곱셈을 계산하여 기약분수로 나타내세요:  ${expr}`,
    hint: `세 분수의 곱셈도 분자는 분자끼리, 분모는 분모끼리 곱해요. 약분할 수 있는 수끼리 먼저 약분하면 계산이 쉬워요!`,
    answerType: 'fraction',
    correctAnswer: simplifyFraction(productNum, productDen),
    // Multiplying first would give up to 12/160, so the worked answer reduces before it multiplies
    explanations: steps(
      ...productSteps(
        expr,
        fs.map(([n]) => n),
        fs.map(([, d]) => d),
      ),
    ),
  };
}
