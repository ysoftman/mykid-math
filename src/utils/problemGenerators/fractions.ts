import type { Difficulty, Problem } from '../../types/math';
import {
  gcd,
  getFactors,
  josa,
  lcm,
  pickOne,
  randomInt,
  randomNumerator,
  simplifyFraction,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

// Last explanation step: reduce num/den, show it as a whole number, or say it is already in lowest terms
export function lowestTermsStep(num: number, den: number): string {
  const simplified = simplifyFraction(num, den);
  const frac = `${num}/${den}`;
  if (simplified.den === den) return `${josa(frac, '은')} 더 이상 약분되지 않는 기약분수예요.`;
  if (simplified.den === 1) return `${frac} = ${num} ÷ ${den} = ${simplified.num} (자연수)`;
  return `${josa(frac, '을')} 약분하면 ${simplified.num}/${simplified.den}입니다.`;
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

    return {
      id,
      topicId: 'fractions',
      subtopic: '약분',
      difficulty,
      question: `${josa(`${sn * m}/${sd * m}`, '을')} 기약분수로 나타내세요.`,
      hint: `분자와 분모의 최대공약수로 분자와 분모를 똑같이 나누어 보세요.`,
      answerType: 'fraction',
      correctAnswer: { num: sn, den: sd },
      explanations: [
        {
          title: '1단계: 최대공약수 구하기',
          content: `${josa(sn * m, '과')} ${sd * m}의 최대공약수는 ${m}입니다.`,
        },
        {
          title: '2단계: 분자와 분모를 나누기',
          content: `${sn * m} ÷ ${m} = ${sn}, ${sd * m} ÷ ${m} = ${sd}이므로 ${sn}/${sd}입니다.`,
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
          content: `${josa(b, '과')} ${a}의 공약수는 ${getFactors(m).join(', ')}입니다.`,
        },
        {
          title: askCount ? '2단계: 1을 빼고 세기' : '2단계: 가장 큰 수 찾기',
          content: askCount
            ? `1로 나누면 분수가 그대로이므로 1을 빼면 ${usable.join(', ')}의 ${usable.length}개입니다.`
            : `두 수의 최대공약수는 ${m}입니다. ${josa(m, '으로')} 약분하면 한 번에 기약분수 ${josa(`${num}/${den}`, '이')} 됩니다.`,
        },
      ],
    };
  }

  if (type === 'mixed_addition' || type === 'mixed_subtraction') {
    const isAdd = type === 'mixed_addition';
    // A small common denominator keeps the improper fractions (and the answer) small
    const maxCommon = difficulty === 'easy' ? 12 : difficulty === 'medium' ? 20 : 24;
    let den1 = pickOne(unlikeDenominators);
    let den2 = pickOne(unlikeDenominators);
    while (den1 === den2 || lcm(den1, den2) > maxCommon) {
      den1 = pickOne(unlikeDenominators);
      den2 = pickOne(unlikeDenominators);
    }
    const maxWhole = 3;
    // For subtraction w1 > w2 keeps the result positive (fractional parts are below 1)
    const w1 = isAdd ? randomInt(1, maxWhole) : randomInt(2, maxWhole + 1);
    const w2 = randomInt(1, isAdd ? maxWhole : w1 - 1);
    const num1 = randomNumerator(den1);
    const num2 = randomNumerator(den2);
    const commonDen = lcm(den1, den2);
    const improper1 = (w1 * den1 + num1) * (commonDen / den1);
    const improper2 = (w2 * den2 + num2) * (commonDen / den2);
    const resultNum = isAdd ? improper1 + improper2 : improper1 - improper2;
    const simplified = simplifyFraction(resultNum, commonDen);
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
          title: '1단계: 가분수로 바꾸기',
          content: `${mixed1} = ${w1 * den1 + num1}/${den1},  ${mixed2} = ${w2 * den2 + num2}/${den2}`,
        },
        {
          title: `2단계: 통분하여 ${isAdd ? '더하기' : '빼기'}`,
          content: `${improper1}/${commonDen} ${op} ${improper2}/${commonDen} = ${resultNum}/${commonDen}`,
        },
        {
          title: '3단계: 기약분수로 나타내기',
          content: lowestTermsStep(resultNum, commonDen),
        },
      ],
    };
  }

  if (type === 'fraction_times_natural') {
    const den = pickOne(unlikeDenominators);
    const num = randomNumerator(den);
    const n = randomInt(2, difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15);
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
      explanations: [
        {
          title: '1단계: 자연수를 분자에 곱하기',
          content: `${expr} = (${naturalFirst ? `${n} × ${num}` : `${num} × ${n}`})/${den} = ${num * n}/${den}`,
        },
        {
          title: '2단계: 기약분수로 나타내기',
          content: lowestTermsStep(num * n, den),
        },
      ],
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
    const m1 = commonDen / den1;
    const m2 = commonDen / den2;
    const newNum1 = num1 * m1;
    const newNum2 = num2 * m2;
    const totalNum = newNum1 + newNum2;

    const simplified = simplifyFraction(totalNum, commonDen);

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 덧셈 (통분)',
      difficulty,
      question: `다음 분수의 덧셈을 계산하여 기약분수로 나타내세요${OVER_ONE}:  ${num1}/${den1} + ${num2}/${den2}`,
      hint: `분모가 다를 때는 최소공배수로 '통분'하여 분모를 똑같이 만들어준 뒤 분자끼리 더해요. 마지막에 약분도 잊지 마세요!`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: '1단계: 공통분모(통분) 구하기',
          content: `분모 ${josa(den1, '과')} ${den2}의 최소공배수는 ${commonDen}입니다.`,
        },
        {
          title: '2단계: 크기가 같은 분수로 통분하기',
          // A fraction whose denominator is already the common one stays as it is
          content: [
            m1 > 1 && `${num1}/${den1} = ${newNum1}/${commonDen}`,
            m2 > 1 && `${num2}/${den2} = ${newNum2}/${commonDen}`,
          ]
            .filter(Boolean)
            .join(',  '),
        },
        {
          title: '3단계: 분자끼리 더하고 약분하기',
          content: `${newNum1}/${commonDen} + ${newNum2}/${commonDen} = ${totalNum}/${commonDen}${simplified.den === commonDen ? '' : ` = ${simplified.num}/${simplified.den}`}`,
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
    const m1 = commonDen / den1;
    const m2 = commonDen / den2;
    const newNum1 = num1 * m1;
    const newNum2 = num2 * m2;
    const diffNum = newNum1 - newNum2;
    const simplified = simplifyFraction(diffNum, commonDen);

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 뺄셈 (통분)',
      difficulty,
      question: `다음 분수의 뺄셈을 계산하여 기약분수로 나타내세요:  ${num1}/${den1} - ${num2}/${den2}`,
      hint: `통분하여 분모를 같게 한 후, 앞의 분자에서 뒤의 분자를 빼주세요!`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: '1단계: 통분하기',
          content: `분모 ${josa(den1, '과')} ${josa(den2, '을')} 공통분모 ${josa(commonDen, '으로')} 통분합니다: ${newNum1}/${commonDen} - ${newNum2}/${commonDen}`,
        },
        {
          title: '2단계: 분자끼리 빼기',
          content: `(${newNum1} - ${newNum2}) / ${commonDen} = ${diffNum}/${commonDen}`,
        },
        {
          title: '3단계: 기약분수로 나타내기',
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

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 곱셈',
      difficulty,
      question: `다음 분수의 곱셈을 계산하여 기약분수로 나타내세요:  ${num1}/${den1} × ${num2}/${den2}`,
      hint: `분수의 곱셈은 분자는 분자끼리, 분모는 분모끼리 곱해요! 곱하기 전에 미리 대각선으로 약분하면 훨씬 편해요.`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: '1단계: 분모끼리, 분자끼리 곱하기',
          content: `(${num1} × ${num2}) / (${den1} × ${den2}) = ${multNum}/${multDen}`,
        },
        {
          title: '2단계: 기약분수로 나타내기',
          content: lowestTermsStep(multNum, multDen),
        },
      ],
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

    return {
      id,
      topicId: 'fractions',
      subtopic: '어떤 수의 분수만큼 구하기',
      difficulty,
      question: `${KID_CALL}가 구운 쿠키 ${whole}개 중에서 ${num}/${den}만큼을 친구들에게 나누어 주었습니다. 나누어 준 쿠키는 몇 개인가요?`,
      hint: `쿠키 ${whole}개를 똑같이 ${den}묶음으로 나누고, 그중 ${num}묶음만큼을 구해요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 전체를 똑같이 나누기',
          content: `${whole} ÷ ${den} = ${unit}, 한 묶음에 ${unit}개입니다.`,
        },
        {
          title: '2단계: 필요한 묶음만큼 구하기',
          content: `${unit} × ${num} = ${answer}, 따라서 ${num}/${den}만큼은 ${answer}개입니다.`,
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
              ? `분자도 ${josa(k, '으로')} 나누면 ${num * k} ÷ ${k} = ${num}입니다.`
              : `분모도 ${josa(k, '으로')} 나누면 ${den * k} ÷ ${k} = ${den}입니다.`,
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
            ? `분자에도 ${josa(k, '을')} 곱하면 ${num} × ${k} = ${num * k}입니다.`
            : `분모에도 ${josa(k, '을')} 곱하면 ${den} × ${k} = ${den * k}입니다.`,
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
    const resultText = result.den === 1 ? `${result.num}` : `${result.num}/${result.den}`;
    const expr =
      mode === 'one'
        ? `1 - ${n1}/${den}`
        : `${n1}/${den} ${mode === 'add' ? '+' : '-'} ${n2}/${den}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '분모가 같은 분수의 계산',
      difficulty,
      // Only a sum can pass 1
      question: `다음을 계산하여 기약분수로 나타내세요${mode === 'add' ? OVER_ONE : ''}:  ${expr}`,
      hint:
        mode === 'one'
          ? `1을 분모가 ${den}인 분수로 바꾸면 ${den}/${den}입니다.`
          : `분모가 같으면 분모는 그대로 두고 분자끼리 계산해요.`,
      answerType: 'fraction',
      correctAnswer: result,
      explanations: [
        {
          title: '1단계: 분자끼리 계산하기',
          content:
            mode === 'one'
              ? `1 = ${den}/${den}이므로 ${den}/${den} - ${n1}/${den} = ${resultNum}/${den}`
              : `(${n1} ${mode === 'add' ? '+' : '-'} ${n2})/${den} = ${resultNum}/${den}`,
        },
        {
          title: '2단계: 기약분수로 나타내기',
          content:
            result.den === den
              ? `${josa(`${resultNum}/${den}`, '은')} 더 이상 약분되지 않아요.`
              : `${resultNum}/${den} = ${resultText}`,
        },
      ],
    };
  }

  if (type === 'fraction_of_unit') {
    const units = [
      { whole: '1시간', subject: '1시간이', value: 60, unit: '분', dens: [2, 3, 4, 5, 6, 10, 12] },
      { whole: '1m', subject: '1m가', value: 100, unit: 'cm', dens: [2, 4, 5, 10, 20, 25] },
      { whole: '하루', subject: '하루가', value: 24, unit: '시간', dens: [2, 3, 4, 6, 8, 12] },
      { whole: '1년', subject: '1년이', value: 12, unit: '개월', dens: [2, 3, 4, 6] },
    ];
    const u = pickOne(units);
    const maxDen = difficulty === 'easy' ? 5 : difficulty === 'medium' ? 10 : 25;
    // Hard needs a numerator above 1, so a halving is not enough
    const den = pickOne(u.dens.filter((d) => d <= maxDen && (difficulty !== 'hard' || d > 2)));
    const num = randomNumerator(den, difficulty === 'hard' ? 2 : 1);
    const part = u.value / den;
    const frac = `${num}/${den}`;

    return {
      id,
      topicId: 'fractions',
      subtopic: '단위의 분수만큼 구하기',
      difficulty,
      question: `${u.whole}의 ${josa(frac, '은')} 몇 ${u.unit}인가요?`,
      hint: `먼저 ${u.subject} 몇 ${u.unit}인지 떠올린 다음, 똑같이 ${josa(den, '으로')} 나눈 것 중의 ${num}만큼을 구해 보세요.`,
      answerType: 'number',
      correctAnswer: part * num,
      explanations: [
        {
          title: '1단계: 작은 단위로 바꾸기',
          content: `${u.whole} = ${u.value}${u.unit}입니다.`,
        },
        {
          title: '2단계: 단위분수만큼 구하기',
          content: `${u.value}${u.unit}의 1/${den}은 ${u.value} ÷ ${den} = ${part}${u.unit}입니다.`,
        },
        ...(num > 1
          ? [
              {
                title: '3단계: 분자만큼 모으기',
                content: `${josa(frac, '은')} 그 ${num}배이므로 ${part} × ${num} = ${part * num}${u.unit}입니다.`,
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
        ? `자연수 ${josa(whole, '을')} 분모가 ${den}인 분수로 바꾸면 ${whole * den}/${den}입니다.`
        : `${improper} 안에 ${josa(den, '이')} 몇 번 들어가는지 생각해 보세요.`,
      answerType: toImproper ? 'fraction' : 'number',
      correctAnswer: toImproper ? { num: improper, den } : whole,
      explanations: toImproper
        ? [
            {
              title: '1단계: 자연수를 분수로 바꾸기',
              content: `${whole} = ${whole * den}/${den}`,
            },
            {
              title: '2단계: 분수 부분과 더하기',
              content: `${whole * den}/${den} + ${num}/${den} = ${improper}/${den}`,
            },
          ]
        : [
            {
              title: '1단계: 분자를 분모로 나누기',
              content: `${improper} ÷ ${den} = ${whole} ... ${num}`,
            },
            {
              title: '2단계: 몫은 자연수, 나머지는 분자',
              content: `몫 ${josa(whole, '은')} 자연수 부분, 나머지 ${josa(num, '은')} 분자가 되어 ${mixed}입니다.`,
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

    return {
      id,
      topicId: 'fractions',
      subtopic: '분수의 크기 비교',
      difficulty,
      question: `두 분수 ${josa(frac1, '과')} ${frac2} 중에서 더 ${askBigger ? '큰' : '작은'} 분수를 쓰세요.`,
      hint: `분모가 다르면 바로 비교할 수 없어요. 통분하여 분모를 같게 만든 다음 분자의 크기를 비교해 보세요.`,
      answerType: 'fraction',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 통분하기',
          content: `분모 ${josa(den1, '과')} ${den2}의 최소공배수 ${josa(commonDen, '으로')} 통분하면 ${[
            commonDen > den1 && `${frac1} = ${newNum1}/${commonDen}`,
            commonDen > den2 && `${frac2} = ${newNum2}/${commonDen}`,
          ]
            .filter(Boolean)
            .join(', ')}입니다.`,
        },
        {
          title: '2단계: 분자 비교하기',
          content: `${newNum1} ${newNum1 > newNum2 ? '>' : '<'} ${newNum2}이므로 더 ${askBigger ? '큰' : '작은'} 분수는 ${firstWins ? frac1 : frac2}입니다.`,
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
          content: `공통분모는 분모 ${josa(den1, '과')} ${den2}의 공배수인 ${commonDen}, ${commonDen * 2}, ${commonDen * 3}, ... 중 하나예요.`,
        },
        {
          title: '2단계: 최소공배수로 통분하기',
          content: `가장 작은 공통분모는 최소공배수 ${commonDen}이고, ${josa(commonDen, '으로')} 통분하면 ${frac1} = ${num1 * (commonDen / den1)}/${commonDen}, ${frac2} = ${num2 * (commonDen / den2)}/${commonDen}입니다.`,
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
    const op = isAdd ? '+' : '-';
    const story = pickOne(
      isAdd
        ? [
            {
              context: '주스 만들기',
              text: `포도 주스 ${a}L와 사과 주스 ${b}L를 섞었습니다. 섞은 주스는 모두 몇 L인지`,
            },
            {
              context: '걸은 거리',
              text: `${KID_CALL}는 오전에 ${a}km, 오후에 ${b}km를 걸었습니다. 하루 동안 걸은 거리는 모두 몇 km인지`,
            },
            {
              context: '텃밭 가꾸기',
              text: `감자를 어제는 ${a}kg, 오늘은 ${b}kg 캤습니다. 이틀 동안 캔 감자는 모두 몇 kg인지`,
            },
          ]
        : [
            {
              context: '우유 마시기',
              text: `우유 ${a}L 중에서 ${b}L를 마셨습니다. 남은 우유는 몇 L인지`,
            },
            {
              context: '리본 자르기',
              text: `리본 ${a}m 중에서 ${b}m를 잘라 썼습니다. 남은 리본은 몇 m인지`,
            },
            {
              context: '거리 비교',
              text: `집에서 학교까지는 ${a}km, 집에서 도서관까지는 ${b}km입니다. 학교는 도서관보다 몇 km 더 먼지`,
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
      hint: `${isAdd ? '모두 합한 양이므로 두 분수를 더해요' : '두 양의 차이므로 큰 분수에서 작은 분수를 빼요'}. 분모가 다르니 먼저 통분해 보세요!`,
      answerType: 'fraction',
      correctAnswer: simplifyFraction(resultNum, commonDen),
      explanations: [
        { title: '1단계: 식 세우기', content: `${a} ${op} ${b}` },
        {
          title: `2단계: 통분하여 ${isAdd ? '더하기' : '빼기'}`,
          content: `${up1}/${commonDen} ${op} ${up2}/${commonDen} = ${resultNum}/${commonDen}`,
        },
        { title: '3단계: 기약분수로 나타내기', content: lowestTermsStep(resultNum, commonDen) },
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
          content: `분모 ${fs.map(([, d]) => d).join(', ')}의 최소공배수는 ${least}이므로 ${u1}/${least} ${op1} ${u2}/${least} ${op2} ${u3}/${least}입니다.`,
        },
        {
          title: '2단계: 앞에서부터 분자끼리 계산하기',
          content: `${u1} ${op1} ${u2} ${op2} ${u3} = ${total}이므로 ${total}/${least}입니다.`,
        },
        { title: '3단계: 기약분수로 나타내기', content: lowestTermsStep(total, least) },
      ],
    };
  }

  if (type === 'mixed_multiplication') {
    const dens = difficulty === 'medium' ? [2, 3, 4, 5] : [2, 3, 4, 5, 6, 8];
    const maxNum = difficulty === 'medium' ? 60 : 120;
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
      explanations: [
        {
          title: '1단계: 대분수를 가분수로 바꾸기',
          content: `${mixed1} = ${top1}/${d1}${second === 'mixed' ? `,  ${text2} = ${top2}/${d2}` : ''}`,
        },
        {
          title: '2단계: 분자끼리, 분모끼리 곱하기',
          content:
            second === 'natural'
              ? `${top1}/${d1} × ${top2} = (${top1} × ${top2})/${d1} = ${top1 * top2}/${d1}`
              : `${top1}/${d1} × ${top2}/${d2} = (${top1} × ${top2}) / (${d1} × ${d2}) = ${top1 * top2}/${d1 * d2}`,
        },
        { title: '3단계: 기약분수로 나타내기', content: lowestTermsStep(top1 * top2, d1 * d2) },
      ],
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
    explanations: [
      {
        title: '1단계: 분자끼리, 분모끼리 곱하기',
        content: `분자끼리 곱하면 ${fs.map(([n]) => n).join(' × ')} = ${productNum}, 분모끼리 곱하면 ${fs.map(([, d]) => d).join(' × ')} = ${productDen}이므로 ${productNum}/${productDen}입니다.`,
      },
      {
        title: '2단계: 기약분수로 나타내기',
        content: lowestTermsStep(productNum, productDen),
      },
    ],
  };
}
