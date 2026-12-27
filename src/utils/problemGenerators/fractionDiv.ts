import type { Difficulty, Problem } from '../../types/math';
import {
  copula,
  gcd,
  josa,
  lcm,
  pickOne,
  randomInt,
  randomNumerator,
  type Step,
  shuffle,
  simplifyFraction,
  steps,
} from '../mathHelpers';
import { KID_CALL } from '../profile';
import {
  cancelFactors,
  lowestTermsStep,
  mixedNumberExample,
  OVER_ONE,
  randomProperFraction,
} from './fractions';

type Frac = [num: number, den: number];

// A denominator of 1 is never written, so 12/1 reads 12
const show = ([num, den]: Frac) => (den === 1 ? `${num}` : `${num}/${den}`);
const isMixed = ([num, den]: Frac) => den > 1 && num > den;
// 15/4 reads "3과 3/4"
const showMixed = ([num, den]: Frac) =>
  isMixed([num, den])
    ? `${josa(Math.floor(num / den), '과')} ${num % den}/${den}`
    : show([num, den]);
const reduced = (num: number, den: number): Frac => {
  const f = simplifyFraction(num, den);
  return [f.num, f.den];
};
// Two lengths of a shape are at most 1 : 6, so it does not get too thin to picture
const isBalanced = ([a, b]: Frac, [c, d]: Frac) => a * d <= 6 * b * c && b * c <= 6 * a * d;
const divide = ([a, b]: Frac, [c, d]: Frac) => reduced(a * d, b * c);
// A fraction answer keeps both numbers within 30, so 119/36 never comes up; a whole one may be bigger
const isSmall = ([num, den]: Frac) => den === 1 || Math.max(num, den) <= 30;
// A proper fraction to share out n ways
function shareable(dens: number[], n: number): Frac {
  let amount = randomProperFraction(dens);
  while (!isSmall(divide(amount, [n, 1]))) amount = randomProperFraction(dens);
  return amount;
}

// A whole quotient is typed as a number, any other as a fraction in lowest terms
const answerOf = ([num, den]: Frac) =>
  den === 1
    ? { answerType: 'number' as const, correctAnswer: num }
    : { answerType: 'fraction' as const, correctAnswer: { num, den } };
const calculate = (expr: string, quotient: Frac, note = OVER_ONE) =>
  quotient[1] === 1
    ? `다음 나눗셈을 계산하세요:  ${expr}`
    : `다음 나눗셈을 계산하여 기약분수로 나타내세요${note}:  ${expr}`;
// Ends a word problem: "... 몇 m" + "인가요?" or "인지 기약분수로 나타내세요."
const ending = (quotient: Frac, note = OVER_ONE) =>
  quotient[1] === 1 ? '인가요?' : `인지 기약분수로 나타내세요${note}.`;

// 킬로그램 and 도막 end in a consonant; a unit in letters is otherwise read as ending in a vowel (리터, 미터)
const unitEnd = (unit: string) => (unit === 'kg' ? '이에요' : copula(unit));
// Says the answer once more, with its unit, at the end of the last step
const withAnswer = (list: Step[], sentence: string): Step[] =>
  list.map(([title, content], i) =>
    i === list.length - 1 ? [title, `${content}\n${sentence}`] : [title, content],
  );

// "3과 3/4 = 12/4 + 3/4 = 15/4": the whole part written with the same denominator, then added
const toImproper = ([num, den]: Frac): Step | false =>
  isMixed([num, den]) && [
    '대분수를 가분수로 바꾸기',
    `자연수 부분을 분수로 바꾸어 분수 부분과 더해요.\n${showMixed([num, den])} = ${num - (num % den)}/${den} + ${num % den}/${den} = ${num}/${den}`,
  ];

// a/b ÷ c/d = a/b × d/c, reduced before it is multiplied so 23/6 × 3/2 never becomes 69/12.
// What is left after reducing is already in lowest terms.
function multiplySteps(dividend: Frac, divisor: Frac): Step[] {
  const [[a, b], [c, d]] = [dividend, divisor];
  const { tops, bottoms, notes } = cancelFactors(
    [a, d],
    [b, c],
    [b === 1 ? '자연수' : '분자', c === 1 ? '자연수' : '분자'],
  );
  const [top, bottom] = [tops[0] * tops[1], bottoms[0] * bottoms[1]];
  // A whole number has no denominator to show: 3 × 7/2 = (3 × 7)/2
  const product =
    bottom === 1
      ? `${tops.join(' × ')} = ${top}`
      : b === 1 || c === 1
        ? `(${tops.join(' × ')})/${bottom} = ${top}/${bottom}`
        : `(${tops.join(' × ')}) / (${bottoms.join(' × ')}) = ${top}/${bottom}`;
  const multiply: Step =
    notes.length > 0
      ? ['약분하여 곱하기', `곱하기 전에 약분하면 계산이 쉬워요.\n${notes.join('\n')}\n${product}`]
      : b === 1 && c === 1
        ? ['곱하기', `두 수를 곱해요.\n${product}`]
        : b === 1 || c === 1
          ? ['자연수를 분자에 곱하기', `자연수는 분자에 곱해요.\n${product}`]
          : ['분자끼리, 분모끼리 곱하기', `분자는 분자끼리, 분모는 분모끼리 곱해요.\n${product}`];
  return [
    [
      '곱셈으로 바꾸기',
      `나누는 수 ${show(divisor)}의 분모와 분자를 바꾸어 곱해요.\n${show(dividend)} ÷ ${show(divisor)} = ${show(dividend)} × ${show([d, c])}`,
    ],
    multiply,
  ];
}

// The same division on one line: 2/5 ÷ 2/3 = 2/5 × 3/2 = 6/10 = 3/5
function divideInLine(dividend: Frac, divisor: Frac): string {
  const [[a, b], [c, d]] = [dividend, divisor];
  const raw: Frac = [a * d, b * c];
  const quotient = reduced(...raw);
  return [
    `${show(dividend)} ÷ ${show(divisor)}`,
    `${show(dividend)} × ${show([d, c])}`,
    show(raw),
    ...(show(quotient) === show(raw) ? [] : [show(quotient)]),
  ].join(' = ');
}

// a ÷ b = a/b, counted as a copies of 1/b
function naturalSteps(a: number, b: number): Step[] {
  const unit = `1/${b}`;
  return [
    [
      '몫을 분수로 나타내기',
      `1 ÷ ${b} = ${unit}이에요.\n${a} ÷ ${josa(b, '은')} ${josa(unit, '이')} ${a}개니까 ${a}/${b}${copula(a)}.`,
    ],
    ['기약분수로 나타내기', lowestTermsStep(a, b)],
  ];
}

// a/b ÷ n divides the numerator when it can, and multiplies by 1/n otherwise
function byNaturalSteps([a, b]: Frac, n: number): Step[] {
  if (a % n === 0) {
    return [
      [
        '분자가 자연수의 배수인지 보기',
        `분자 ${josa(a, '은')} ${n}의 배수예요.\n그러면 분모는 그대로 두고 분자만 ${josa(n, '으로')} 나누면 돼요.`,
      ],
      [
        '분자를 자연수로 나누기',
        `${a} ÷ ${n} = ${a / n}\n그래서 ${a}/${b} ÷ ${n} = ${a / n}/${b}${copula(a / n)}.`,
      ],
    ];
  }
  // a and b share no factor, so a/(b × n) reduces by what a and n share
  const common = gcd(a, n);
  const product = `분자는 분자끼리, 분모는 분모끼리 곱해요.\n${a}/${b} × 1/${n} = ${a}/${b * n}`;
  return [
    [
      '곱셈으로 바꾸기',
      `${josa(n, '으로')} 나누는 것은 ${josa(`1/${n}`, '을')} 곱하는 것과 같아요.\n${a}/${b} ÷ ${n} = ${a}/${b} × 1/${n}`,
    ],
    [
      '분자끼리, 분모끼리 곱하기',
      common === 1
        ? product
        : `${product}\n분자와 분모를 똑같이 ${josa(common, '으로')} 나누면 ${a / common}/${(b * n) / common}${copula(a / common)}.`,
    ],
  ];
}

const FLIP_HINT = '나누는 분수의 분모와 분자를 바꾸어 곱해요.';
const flipHint = (dividend: Frac, quotient: Frac) =>
  isMixed(dividend)
    ? `대분수를 가분수로 바꾼 다음, ${FLIP_HINT} ${mixedNumberExample({ num: quotient[0], den: quotient[1] })}`
    : `나눗셈을 곱셈으로 바꾸고, ${FLIP_HINT}`;

const REGULAR = ['정삼각형', '정사각형', '정오각형', '정육각형'];

// 6학년 1학기 divides by natural numbers and 2학기 by fractions, so ÷ (분수) takes over from medium
const TYPES = {
  easy: [
    'natural_div_natural',
    'fraction_div_natural',
    'mixed_div_natural',
    'share_word',
    'length_area',
    'quotient_compare',
    'same_den_division',
  ],
  medium: [
    'natural_div_natural',
    'fraction_div_natural',
    'mixed_div_natural',
    'length_area',
    'quotient_compare',
    'same_den_division',
    'fraction_division',
    'natural_div_fraction',
    'mixed_div_fraction',
    'division_word',
    'unit_amount',
    'whole_from_part',
  ],
  hard: [
    'length_area',
    'quotient_compare',
    'fraction_division',
    'natural_div_fraction',
    'mixed_div_fraction',
    'division_word',
    'unit_amount',
    'whole_from_part',
  ],
} as const;

export function generateFractionDivProblem(difficulty: Difficulty): Problem {
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = {
    id: `fdiv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'fractionDiv' as const,
    difficulty,
  };

  if (type === 'natural_div_natural') {
    // Easy stays below 1; medium passes 1 or needs reducing. A quotient is never a whole number.
    let a: number;
    let b: number;
    if (difficulty === 'easy') {
      // "1 ÷ 3" is just the unit fraction, so the numerator starts at 2
      b = randomInt(3, 9);
      a = randomNumerator(b, 2);
    } else if (Math.random() < 0.5) {
      b = randomInt(3, 9);
      a = b + randomNumerator(b);
    } else {
      b = pickOne([4, 6, 8, 9, 10, 12]);
      a = randomInt(2, b * 2 - 1);
      while (gcd(a, b) === 1 || a % b === 0) a = randomInt(2, b * 2 - 1);
    }
    const unit = `1/${b}`;

    return {
      ...base,
      subtopic: '자연수 ÷ 자연수',
      question: `다음 나눗셈의 몫을 기약분수로 나타내세요${difficulty === 'easy' ? '' : OVER_ONE}:  ${a} ÷ ${b}`,
      hint: `1 ÷ ${b} = ${unit}이에요. ${a} ÷ ${josa(b, '은')} ${josa(unit, '이')} 몇 개일까요?`,
      ...answerOf(reduced(a, b)),
      explanations: steps(...naturalSteps(a, b)),
    };
  }

  if (type === 'fraction_div_natural') {
    // Half of the easy ones divide the numerator evenly, as in 4/5 ÷ 2; medium adds improper fractions
    const even = Math.random() < 0.5;
    const improper = difficulty === 'medium' && Math.random() < 0.4;
    let [num, den, n] = [0, 0, 0];
    do {
      den = pickOne(difficulty === 'easy' ? [3, 4, 5, 7, 9] : [3, 4, 5, 6, 7, 8, 9]);
      num = randomNumerator(den) + (improper ? den : 0);
      n = randomInt(2, difficulty === 'easy' ? 4 : 6);
    } while (
      num >= den * n ||
      (difficulty === 'easy' && (num % n === 0) !== even) ||
      !isSmall(divide([num, den], [n, 1]))
    );

    return {
      ...base,
      subtopic: '분수 ÷ 자연수',
      question: `다음 나눗셈을 계산하여 기약분수로 나타내세요:  ${num}/${den} ÷ ${n}`,
      hint: `분자가 ${n}의 배수이면 분자를 ${josa(n, '으로')} 나누고, 아니면 ÷ ${josa(n, '을')} × ${josa(`1/${n}`, '으로')} 바꾸어 곱해요.`,
      ...answerOf(reduced(num, den * n)),
      explanations: steps(...byNaturalSteps([num, den], n)),
    };
  }

  if (type === 'mixed_div_natural') {
    // Easy always divides the numerator evenly, as in 2와 2/5 ÷ 4 = 12/5 ÷ 4; medium never does
    let dividend: Frac = [0, 1];
    let n = 0;
    let quotient: Frac = [0, 1];
    do {
      const den = pickOne(difficulty === 'easy' ? [2, 3, 4, 5] : [2, 3, 4, 5, 6]);
      dividend = [randomInt(1, 3) * den + randomNumerator(den), den];
      n = randomInt(2, difficulty === 'easy' ? 5 : 6);
      quotient = divide(dividend, [n, 1]);
    } while ((dividend[0] % n === 0) !== (difficulty === 'easy') || !isSmall(quotient));

    return {
      ...base,
      subtopic: '대분수 ÷ 자연수',
      question: calculate(`${showMixed(dividend)} ÷ ${n}`, quotient),
      hint: `대분수를 가분수로 바꾼 다음 자연수로 나누어요. ${mixedNumberExample({ num: quotient[0], den: quotient[1] })}`,
      ...answerOf(quotient),
      explanations: steps(toImproper(dividend), ...byNaturalSteps(dividend, n)),
    };
  }

  if (type === 'share_word') {
    const n = randomInt(3, 8);
    let amount = shareable([3, 4, 5, 7], n);
    const natural = Math.random() < 0.6;
    if (natural) {
      let a = randomInt(2, 9);
      while (gcd(a, n) > 1) a = randomInt(2, 9);
      amount = [a, 1];
    }
    const x = show(amount);
    const story = pickOne([
      {
        context: '주스 나누기',
        text: `주스 ${x}L를 ${n}명이 똑같이 나누어 마시려고 합니다. 한 명이 마실 주스는 몇 L`,
        rule: '한 명이 마실 양 = 전체 양 ÷ 사람 수',
        answer: '한 명이 마실 주스는',
        unit: 'L',
      },
      {
        context: '리본 나누기',
        text: `리본 ${x}m를 ${n}명이 똑같이 나누어 가지려고 합니다. 한 명이 가질 리본은 몇 m`,
        rule: '한 명이 가질 길이 = 전체 길이 ÷ 사람 수',
        answer: '한 명이 가질 리본은',
        unit: 'm',
      },
      {
        context: '찰흙 나누기',
        text: `찰흙 ${x}kg을 ${n}모둠이 똑같이 나누어 쓰려고 합니다. 한 모둠이 쓸 찰흙은 몇 kg`,
        rule: '한 모둠이 쓸 무게 = 전체 무게 ÷ 모둠 수',
        answer: '한 모둠이 쓸 찰흙은',
        unit: 'kg',
      },
      {
        context: '매일 걷기',
        text: `${KID_CALL}는 매일 같은 거리를 걸어서 ${n}일 동안 모두 ${x}km를 걸었습니다. 하루에 걸은 거리는 몇 km`,
        rule: '하루에 걸은 거리 = 전체 거리 ÷ 날수',
        answer: '하루에 걸은 거리는',
        unit: 'km',
      },
    ]);
    const quotient = divide(amount, [n, 1]);

    return {
      ...base,
      subtopic: '똑같이 나누기 문장제',
      context: story.context,
      question: `${story.text}${ending(quotient, natural ? OVER_ONE : '')}`,
      hint: `전체를 똑같이 나누는 것이니 나눗셈식을 세워 보세요. ▲ ÷ ${josa(n, '은')} ▲를 똑같이 ${josa(n, '으로')} 나눈 것 중의 하나예요.`,
      ...answerOf(quotient),
      explanations: steps(
        ['식 세우기', `똑같이 나누니까 나눗셈으로 구해요.\n${story.rule}\n식: ${x} ÷ ${n}`],
        ...withAnswer(
          natural ? naturalSteps(amount[0], n) : byNaturalSteps(amount, n),
          `${story.answer} ${show(quotient)}${story.unit}${unitEnd(story.unit)}.`,
        ),
      ),
    };
  }

  if (type === 'length_area' && difficulty === 'easy') {
    const polygon = Math.random() < 0.5;
    const n = polygon ? randomInt(3, 6) : randomInt(2, 5);
    // Every width has whole areas that keep the rectangle from getting too thin
    const naturals = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      .filter((a) => gcd(a, n) === 1)
      .map((a): Frac => [a, 1]);
    const fractions = [3, 4, 5, 7, 8].map(() => shareable([3, 4, 5, 7, 8], n));
    const whole = pickOne(
      [...naturals, ...fractions].filter(
        (amount) => polygon || isBalanced(divide(amount, [n, 1]), [n, 1]),
      ),
    );
    const natural = whole[1] === 1;
    const quotient = divide(whole, [n, 1]);

    return {
      ...base,
      subtopic: '나눗셈으로 길이 구하기',
      question: polygon
        ? `둘레가 ${show(whole)}m인 ${REGULAR[n - 3]}의 한 변은 몇 m${ending(quotient, natural ? OVER_ONE : '')}`
        : `넓이가 ${show(whole)}m²이고 가로가 ${n}m인 직사각형의 세로는 몇 m${ending(quotient, natural ? OVER_ONE : '')}`,
      hint: polygon
        ? '정다각형은 변의 길이가 모두 같아요. 둘레를 변의 수로 나누어 보세요.'
        : '직사각형의 넓이는 (가로) × (세로)예요. 넓이를 가로로 나누면 세로를 구할 수 있어요.',
      ...answerOf(quotient),
      explanations: steps(
        [
          '식 세우기',
          polygon
            ? `${josa(REGULAR[n - 3], '은')} 변 ${n}개의 길이가 모두 같아요.\n한 변 = 둘레 ÷ 변의 수\n식: ${show(whole)} ÷ ${n}`
            : `직사각형의 넓이는 가로 × 세로예요.\n그래서 세로 = 넓이 ÷ 가로\n식: ${show(whole)} ÷ ${n}`,
        ],
        ...withAnswer(
          natural ? naturalSteps(whole[0], n) : byNaturalSteps(whole, n),
          `${polygon ? '한 변은' : '세로는'} ${show(quotient)}m예요.`,
        ),
      ),
    };
  }

  if (type === 'length_area') {
    const shape = pickOne(
      difficulty === 'medium'
        ? (['rectangle'] as const)
        : (['rectangle', 'parallelogram', 'triangle'] as const),
    );
    let area: Frac = [0, 1];
    let side: Frac = [0, 1];
    let quotient: Frac = [0, 1];
    do {
      side = randomProperFraction(difficulty === 'medium' ? [2, 3, 4, 5] : [3, 4, 5, 6, 7]);
      const den = pickOne(difficulty === 'medium' ? [1, 1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6]);
      area = den === 1 ? [randomInt(1, 6), 1] : [randomNumerator(den), den];
      if (difficulty === 'hard' && Math.random() < 0.5) area[0] += area[1] * randomInt(1, 2);
      quotient = divide(shape === 'triangle' ? [area[0] * 2, area[1]] : area, side);
      // A side of 1m or of the same length as the given one looks like a slip
    } while (
      quotient[0] === quotient[1] ||
      quotient.join() === side.join() ||
      !isBalanced(quotient, side) ||
      !isSmall(quotient)
    );
    const [areaText, sideText] = [`${showMixed(area)}m²`, `${show(side)}m`];
    const words = {
      rectangle: {
        text: `넓이가 ${areaText}이고 가로가 ${sideText}인 직사각형의 세로는 몇 m`,
        why: '직사각형의 넓이는 가로 × 세로예요.',
        rule: '세로 = 넓이 ÷ 가로',
        answer: '세로는',
        hint: '직사각형의 넓이는 (가로) × (세로)예요. 넓이를 가로로 나누면 세로를 구할 수 있어요.',
      },
      parallelogram: {
        text: `넓이가 ${areaText}이고 밑변의 길이가 ${sideText}인 평행사변형의 높이는 몇 m`,
        why: '평행사변형의 넓이는 밑변 × 높이예요.',
        rule: '높이 = 넓이 ÷ 밑변',
        answer: '높이는',
        hint: '평행사변형의 넓이는 (밑변) × (높이)예요. 넓이를 밑변으로 나누면 높이를 구할 수 있어요.',
      },
      triangle: {
        text: `넓이가 ${areaText}이고 밑변의 길이가 ${sideText}인 삼각형의 높이는 몇 m`,
        why: '삼각형의 넓이는 밑변 × 높이 ÷ 2예요.',
        rule: '높이 = 넓이 × 2 ÷ 밑변',
        answer: '높이는',
        hint: '삼각형의 넓이는 (밑변) × (높이) ÷ 2예요. 넓이에 2를 곱한 다음 밑변으로 나누어 보세요.',
      },
    }[shape];
    const doubled = reduced(area[0] * 2, area[1]);

    return {
      ...base,
      subtopic: '나눗셈으로 길이 구하기',
      question: `${words.text}${ending(quotient)}`,
      hint: words.hint,
      ...answerOf(quotient),
      explanations: steps(
        [
          '식 세우기',
          `${words.why}\n그래서 ${words.rule}\n식: ${showMixed(area)}${shape === 'triangle' ? ' × 2' : ''} ÷ ${show(side)}`,
        ],
        toImproper(area),
        shape === 'triangle' && [
          '넓이의 2배 구하기',
          `먼저 넓이에 2를 곱해요.\n${show(area)} × 2 = ${show(doubled)}`,
        ],
        ...withAnswer(
          multiplySteps(shape === 'triangle' ? doubled : area, side),
          `${words.answer} ${show(quotient)}m예요.`,
        ),
      ),
    };
  }

  if (type === 'quotient_compare') {
    const compare = compareQuotients(difficulty);
    const target = randomInt(1, 3);
    // compare.options[0] is the right one; the other two fill the remaining numbers
    const options = shuffle(compare.options.slice(1));
    options.splice(target - 1, 0, compare.options[0]);
    const list = options.map((o, i) => `${'①②③'[i]} ${o.expr}`).join('\n');

    return {
      ...base,
      subtopic: '몫의 크기 비교',
      question: `${compare.ask} 나눗셈은 몇 번인가요?\n${list}`,
      hint: compare.hint,
      answerType: 'number',
      correctAnswer: target,
      explanations: steps(
        ['몫의 크기를 정하는 규칙 떠올리기', compare.rule],
        [
          '몫의 크기 비교하기',
          // "①은 나누는 수가 4이고 1보다 커요. ②는 ... 그래서 ... 나눗셈은 2번이에요."
          `${options.map((o, i) => `${'①②③'[i]}${i === 1 ? '는' : '은'} ${o.note}`).join('\n')}\n${compare.pick ? `${compare.pick}\n` : ''}그래서 ${compare.ask} 나눗셈은 ${target}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'same_den_division') {
    // Easy always divides evenly to a whole number, medium only half of the time.
    // Both fractions stay in lowest terms, and every denominator here has such a pair.
    const wantWhole = difficulty === 'easy' || Math.random() < 0.5;
    const den = pickOne(difficulty === 'easy' ? [5, 7, 9, 11, 13] : [7, 9, 10, 11]);
    let num1 = randomNumerator(den, 2);
    let num2 = randomNumerator(den, 2);
    while (num2 >= num1 || (num1 % num2 === 0) !== wantWhole) {
      num1 = randomNumerator(den, 2);
      num2 = randomNumerator(den, 2);
    }
    const quotient = reduced(num1, num2);

    return {
      ...base,
      subtopic: '분모가 같은 분수의 나눗셈',
      question: calculate(`${num1}/${den} ÷ ${num2}/${den}`, quotient),
      hint: `분모가 같으면 분자끼리 나누면 돼요. ${josa(`${num1}/${den}`, '은')} 1/${den}이 ${num1}개, ${josa(`${num2}/${den}`, '은')} 1/${den}이 ${num2}개예요.`,
      ...answerOf(quotient),
      explanations: steps(
        [
          '분자끼리 나누기',
          `${josa(`${num1}/${den}`, '은')} 1/${den}이 ${num1}개, ${josa(`${num2}/${den}`, '은')} 1/${den}이 ${num2}개예요.\n${num1}개 안에 ${num2}개가 몇 번 들어가는지 구하면 되니까 분자끼리 나눠요.\n${num1}/${den} ÷ ${num2}/${den} = ${num1} ÷ ${num2}`,
        ],
        [
          '몫 구하기',
          wantWhole
            ? `${num1} ÷ ${num2} = ${show(quotient)}\n그래서 몫은 ${show(quotient)}${copula(quotient[0])}.`
            : `나누어떨어지지 않으니까 몫을 분수로 나타내요.\n${num1} ÷ ${num2} = ${num1}/${num2}\n${lowestTermsStep(num1, num2)}`,
        ],
      ),
    };
  }

  if (type === 'fraction_division') {
    const dens = difficulty === 'medium' ? [3, 4, 5, 6, 8] : [5, 6, 8, 9, 10];
    let dividend: Frac = [0, 1];
    let divisor: Frac = [0, 1];
    let quotient: Frac = [0, 1];
    do {
      const den = pickOne(dens);
      dividend = [randomNumerator(den, 2), den];
      // Equal denominators belong to '분모가 같은 분수의 나눗셈', where the numerators are simply divided
      divisor = randomProperFraction(dens.filter((d) => d !== den));
      quotient = divide(dividend, divisor);
    } while (!isSmall(quotient));
    const [den1, den2] = [dividend[1], divisor[1]];
    const commonDen = lcm(den1, den2);
    const [up1, up2] = [dividend[0] * (commonDen / den1), divisor[0] * (commonDen / den2)];
    const byNumerators = reduced(up1, up2);
    // 7/9 ÷ 7/10 would become 70/90 ÷ 63/90, which is no easier, so the second way is left out
    const easyCommon = commonDen <= 40;

    return {
      ...base,
      subtopic: '분수의 나눗셈',
      question: calculate(`${show(dividend)} ÷ ${show(divisor)}`, quotient),
      hint: `${flipHint(dividend, quotient)}${easyCommon ? ' 통분해서 분자끼리 나누어도 돼요.' : ''}`,
      ...answerOf(quotient),
      explanations: [
        ...steps(...multiplySteps(dividend, divisor)),
        ...(easyCommon
          ? [
              {
                title: '다른 방법: 통분하여 분자끼리 나누기',
                content: `분모를 ${josa(commonDen, '으로')} 통분하면 분자끼리 나눌 수 있어요.\n${up1}/${commonDen} ÷ ${up2}/${commonDen} = ${up1} ÷ ${up2} = ${
                  up1 % up2 === 0 || byNumerators[1] === up2
                    ? show(byNumerators)
                    : `${up1}/${up2} = ${show(byNumerators)}`
                }`,
              },
            ]
          : []),
      ],
    };
  }

  if (type === 'natural_div_fraction') {
    const [num, den] = randomProperFraction(
      difficulty === 'medium' ? [2, 3, 4, 5, 6] : [3, 4, 5, 6, 7, 8],
    );
    // Medium comes out whole, as in 6 ÷ 3/4 = 6 ÷ 3 × 4; hard does not
    let n = num === 1 ? randomInt(2, 9) : num * randomInt(1, 4);
    let divisor: Frac = [num, den];
    if (difficulty === 'hard') {
      while (divisor[0] === 1) divisor = randomProperFraction([3, 4, 5, 6, 7, 8]);
      n = randomInt(2, 9);
      while ((n * divisor[1]) % divisor[0] === 0 || !isSmall(divide([n, 1], divisor))) {
        n = randomInt(2, 9);
      }
    }
    const [c, d] = divisor;
    const quotient = divide([n, 1], divisor);
    const unit = `1/${d}`;

    return {
      ...base,
      subtopic: '자연수 ÷ 분수',
      question: calculate(`${n} ÷ ${show(divisor)}`, quotient),
      hint:
        c === 1
          ? `1에는 ${josa(unit, '이')} ${d}번 들어가요. ${n}에는 몇 번 들어갈까요?`
          : difficulty === 'medium'
            ? `${show(divisor)}만큼이 ${n}일 때 전체가 얼마인지 찾는 계산이에요. 먼저 ${unit}만큼이 얼마인지 구해 보세요.`
            : flipHint([n, 1], quotient),
      ...answerOf(quotient),
      explanations:
        difficulty === 'hard'
          ? steps(...multiplySteps([n, 1], divisor))
          : c === 1
            ? steps(
                [
                  '1에 몇 번 들어가는지 세기',
                  `${josa(unit, '이')} ${d}개 모이면 1이 돼요.\n그래서 1에는 ${josa(unit, '이')} ${d}번 들어가요.`,
                ],
                [
                  '자연수만큼 곱하기',
                  `${n}에는 그 ${n}배만큼 들어가요.\n${n} × ${d} = ${n * d}\n그래서 ${n} ÷ ${unit} = ${n * d}${copula(n * d)}.`,
                ],
              )
            : steps(
                [
                  '분자로 나누기',
                  `${show(divisor)}만큼이 ${n}일 때 전체가 얼마인지 찾는 계산이에요.\n${josa(show(divisor), '은')} ${josa(unit, '이')} ${c}개니까 ${unit}만큼은 ${n} ÷ ${c} = ${n / c}${copula(n / c)}.`,
                ],
                [
                  '분모를 곱하기',
                  `전체는 ${unit}만큼의 ${d}배예요.\n${n / c} × ${d} = ${(n / c) * d}\n그래서 ${n} ÷ ${show(divisor)} = ${n} ÷ ${c} × ${d} = ${(n / c) * d}${copula((n / c) * d)}.`,
                ],
              ),
    };
  }

  if (type === 'mixed_div_fraction') {
    // A mixed number divided by a fraction below 1 is always more than 1.
    // The product of the numerators stays small enough to work out in your head.
    const dens = difficulty === 'medium' ? [2, 3, 4, 5] : [3, 4, 5, 6, 8];
    const maxNum = difficulty === 'medium' ? 40 : 100;
    let dividend: Frac = [0, 1];
    let divisor: Frac = [0, 1];
    let quotient: Frac = [0, 1];
    do {
      const [num, den] = randomProperFraction(dens);
      dividend = [randomInt(1, difficulty === 'medium' ? 2 : 3) * den + num, den];
      divisor = randomProperFraction(dens);
      quotient = divide(dividend, divisor);
    } while (dividend[0] * divisor[1] > maxNum || !isSmall(quotient));

    return {
      ...base,
      subtopic: '대분수 ÷ 분수',
      question: calculate(`${showMixed(dividend)} ÷ ${show(divisor)}`, quotient),
      hint: flipHint(dividend, quotient),
      ...answerOf(quotient),
      explanations: steps(toImproper(dividend), ...multiplySteps(dividend, divisor)),
    };
  }

  if (type === 'division_word') {
    let piece: Frac = [0, 1];
    let count = 0;
    let total: Frac = [0, 1];
    // The whole amount stays small as an improper fraction: 8/9 × 11 would be 88/9
    do {
      piece = randomProperFraction(difficulty === 'medium' ? [2, 3, 4, 5, 6] : [5, 6, 7, 8, 9]);
      count = difficulty === 'medium' ? randomInt(3, 8) : randomInt(4, 12);
      total = reduced(piece[0] * count, piece[1]);
    } while (total[0] > 60);
    const [totalText, pieceText] = [showMixed(total), show(piece)];
    const story = pickOne([
      {
        context: '끈 자르기',
        text: `${KID_CALL}는 길이가 ${totalText}m인 끈을 ${pieceText}m씩 잘랐습니다. 모두 몇 도막이 되나요?`,
        why: '전체 길이 안에 한 도막의 길이가 몇 번 들어가는지 구해요.',
        rule: '도막 수 = 전체 길이 ÷ 한 도막의 길이',
        answer: `끈은 모두 ${count}도막이 돼요.`,
      },
      {
        context: '주스 담기',
        text: `주스 ${totalText}L를 한 병에 ${pieceText}L씩 남김없이 나누어 담으려고 합니다. 병은 몇 개 필요한가요?`,
        why: '전체 양 안에 한 병에 담는 양이 몇 번 들어가는지 구해요.',
        rule: '병의 수 = 전체 양 ÷ 한 병에 담는 양',
        answer: `병은 ${count}개 필요해요.`,
      },
      {
        context: '빵 만들기',
        text: `빵 한 개를 만드는 데 밀가루가 ${pieceText}kg 필요합니다. 밀가루 ${totalText}kg으로 빵을 몇 개 만들 수 있나요?`,
        why: '전체 밀가루 안에 빵 한 개에 필요한 양이 몇 번 들어가는지 구해요.',
        rule: '빵의 수 = 전체 무게 ÷ 빵 한 개에 필요한 무게',
        answer: `빵을 ${count}개 만들 수 있어요.`,
      },
    ]);

    return {
      ...base,
      subtopic: '분수의 나눗셈 문장제',
      context: story.context,
      question: story.text,
      hint: `전체 양에 한 번에 쓰는 양이 몇 번 들어가는지 구하는 나눗셈이에요. ${isMixed(total) ? '대분수를 가분수로 바꾼 다음, ' : ''}${FLIP_HINT}`,
      answerType: 'number',
      correctAnswer: count,
      explanations: steps(
        ['식 세우기', `${story.why}\n${story.rule}\n식: ${totalText} ÷ ${pieceText}`],
        toImproper(total),
        ...withAnswer(multiplySteps(total, piece), story.answer),
      ),
    };
  }

  if (type === 'unit_amount' && difficulty === 'medium') {
    // 3/4시간에 9km: 1/4시간에 3km, 1시간에 12km
    const den = pickOne([3, 4, 5, 6]);
    const part: Frac = [randomNumerator(den, 2), den];
    const one = randomInt(Math.ceil(6 / den), Math.floor(24 / den));
    const [amount, answer] = [part[0] * one, den * one];
    const story = unitStory(show(part), `${amount}`, '자전거를 타고');
    const unitPart = `1/${den}${story.partUnit}`;

    return {
      ...base,
      subtopic: '1만큼의 양 구하기',
      context: story.context,
      question: `${story.text}인가요?`,
      hint: `먼저 ${unitPart}만큼은 얼마인지 구해 보세요. 1${story.partUnit}만큼은 ${unitPart}만큼의 ${den}배예요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        ...steps(
          [
            `단위분수만큼의 양 구하기`,
            `${josa(`${show(part)}${story.partUnit}`, '은')} ${josa(unitPart, '이')} ${part[0]}개예요.\n${unitPart}만큼은 ${amount} ÷ ${part[0]} = ${one}${story.unit}${unitEnd(story.unit)}.`,
          ],
          [
            `1${story.partUnit}만큼의 양 구하기`,
            `${josa(`1${story.partUnit}`, '은')} ${unitPart}의 ${den}배예요.\n${one} × ${den} = ${answer}${story.unit}\n${story.answer} ${answer}${story.unit}${unitEnd(story.unit)}.`,
          ],
        ),
        {
          title: '다른 방법: 분수의 나눗셈',
          content: `분수의 나눗셈으로 한 번에 구할 수도 있어요.\n${amount} ÷ ${show(part)} = ${amount} ÷ ${part[0]} × ${den} = ${answer}`,
        },
      ],
    };
  }

  if (type === 'unit_amount') {
    let part: Frac = [0, 1];
    let amount: Frac = [0, 1];
    let quotient: Frac = [0, 1];
    do {
      part = randomProperFraction([3, 4, 5, 6]);
      const den = pickOne([2, 3, 4, 5]);
      amount = [randomInt(0, 2) * den + randomNumerator(den), den];
      quotient = divide(amount, part);
    } while (
      part[0] === 1 ||
      quotient[1] === 1 ||
      quotient[0] > quotient[1] * 5 ||
      !isSmall(quotient)
    );
    const story = unitStory(show(part), showMixed(amount), '걸어서');

    return {
      ...base,
      subtopic: '1만큼의 양 구하기',
      context: story.context,
      question: `${story.text}${ending(quotient)}`,
      hint: `쉬운 수로 바꾸어 생각해 보세요. 2${story.partUnit}에 6${story.unit}일 때 1${story.partUnit}에 몇 ${story.unit}인지는 6 ÷ 2로 구해요. 같은 방법으로 식을 세워 보세요.`,
      ...answerOf(quotient),
      explanations: steps(
        [
          '식 세우기',
          `1${story.partUnit}만큼의 양은 전체 양을 ${josa(story.partName, '으로')} 나누어 구해요.\n식: ${showMixed(amount)} ÷ ${show(part)}`,
        ],
        toImproper(amount),
        ...withAnswer(
          multiplySteps(amount, part),
          `${story.answer} ${show(quotient)}${story.unit}${unitEnd(story.unit)}.`,
        ),
      ),
    };
  }

  // whole_from_part
  if (difficulty === 'hard' && Math.random() < 0.5) {
    // Undo the wrong multiplication to find the number, then divide as asked
    let secret: Frac = [0, 1];
    let divisor: Frac = [0, 1];
    let quotient: Frac = [1, 1];
    // The quotient is neither 1 nor the divisor itself, which stands in the question
    while (quotient[0] === quotient[1] || quotient.join() === divisor.join()) {
      secret = randomProperFraction([2, 3, 4, 5, 6]);
      divisor = randomProperFraction([2, 3, 4, 5]);
      quotient = divide(secret, divisor);
    }
    const wrong = reduced(secret[0] * divisor[0], secret[1] * divisor[1]);

    return {
      ...base,
      subtopic: '어떤 수 구하기',
      question: `어떤 수를 ${josa(show(divisor), '으로')} 나누어야 하는데 잘못하여 곱했더니 ${josa(show(wrong), '이')} 되었습니다. 바르게 계산한 몫은 얼마${ending(quotient)}`,
      hint: '잘못 계산한 곱셈식을 나눗셈식으로 바꾸어 어떤 수를 먼저 구하고, 그 수로 바르게 계산해 보세요.',
      ...answerOf(quotient),
      explanations: steps(
        [
          '잘못 계산한 식 세우기',
          `어떤 수를 □라고 해요.\n잘못 계산한 식: □ × ${show(divisor)} = ${show(wrong)}\n곱한 수로 다시 나누면 □를 구할 수 있어요.\n□ = ${show(wrong)} ÷ ${show(divisor)}`,
        ],
        [
          '어떤 수 구하기',
          `${divideInLine(wrong, divisor)}\n어떤 수는 ${show(secret)}${copula(secret[0])}.`,
        ],
        [
          '바르게 계산하기',
          `이제 어떤 수 ${josa(show(secret), '을')} ${josa(show(divisor), '으로')} 나눠요.\n${divideInLine(secret, divisor)}`,
        ],
      ),
    };
  }

  const den = pickOne(difficulty === 'medium' ? [3, 4, 5, 6, 8] : [3, 4, 5, 6]);
  const num = randomNumerator(den, 2);
  const unit = randomInt(2, difficulty === 'medium' ? 10 : 6);
  const [part, whole] = [num * unit, den * unit];
  const frac = `${num}/${den}`;
  const findWhole: Step[] = [
    [
      '단위분수만큼의 크기 구하기',
      `${josa(frac, '은')} 1/${den}이 ${num}개예요.\n어떤 수의 1/${den}은 ${part} ÷ ${num} = ${unit}${copula(unit)}.`,
    ],
    [
      '어떤 수 구하기',
      `어떤 수는 그 ${den}배예요.\n${unit} × ${den} = ${whole}\n그래서 어떤 수는 ${whole}${copula(whole)}.`,
    ],
  ];

  if (difficulty === 'hard') {
    // 1/2, 1/3, ... always go in evenly, so there is something to pick
    const divisor = pickOne(
      [2, 3, 4, 5]
        .flatMap((d) =>
          [1, 2, 3, 4].filter((c) => c < d && gcd(c, d) === 1).map((c): Frac => [c, d]),
        )
        .filter(([c]) => whole % c === 0),
    );

    return {
      ...base,
      subtopic: '어떤 수 구하기',
      question: `어떤 수의 ${josa(frac, '은')} ${part}입니다. 어떤 수를 ${josa(show(divisor), '으로')} 나눈 몫은 얼마인가요?`,
      hint: `${josa(frac, '이')} ${part}이면 1/${den}은 얼마일지 생각해서 어떤 수를 먼저 구해 보세요.`,
      ...answerOf(divide([whole, 1], divisor)),
      explanations: steps(...findWhole, [
        '어떤 수를 분수로 나누기',
        divisor[0] === 1
          ? `${show(divisor)}로 나누는 것은 ${josa(divisor[1], '을')} 곱하는 것과 같아요.\n${whole} ÷ ${show(divisor)} = ${whole} × ${divisor[1]} = ${whole * divisor[1]}`
          : `분자 ${josa(divisor[0], '으로')} 나눈 다음 분모 ${josa(divisor[1], '을')} 곱해요.\n${whole} ÷ ${divisor[0]} = ${whole / divisor[0]}, ${whole / divisor[0]} × ${divisor[1]} = ${(whole / divisor[0]) * divisor[1]}\n그래서 ${whole} ÷ ${show(divisor)} = ${(whole / divisor[0]) * divisor[1]}${copula((whole / divisor[0]) * divisor[1])}.`,
      ]),
    };
  }

  return {
    ...base,
    subtopic: '어떤 수 구하기',
    question: `어떤 수의 ${josa(frac, '은')} ${part}입니다. 어떤 수는 얼마인가요?`,
    hint: `${josa(frac, '이')} ${part}이면 1/${den}은 얼마일지 먼저 생각해 보세요!`,
    answerType: 'number',
    correctAnswer: whole,
    explanations: [
      ...steps(...findWhole),
      {
        title: '다른 방법: 분수의 나눗셈',
        content: `분수의 나눗셈으로 한 번에 구할 수도 있어요.\n어떤 수 = ${part} ÷ ${frac} = ${part} ÷ ${num} × ${den} = ${whole}`,
      },
    ],
  };
}

// "3/4시간 동안 9km" stories that ask for the amount per 1시간, 1L, 1m or 1분
function unitStory(part: string, amount: string, travel: string) {
  return pickOne([
    {
      context: '이동 거리',
      partUnit: '시간',
      partName: '걸린 시간',
      unit: 'km',
      answer: '1시간 동안 가는 거리는',
      text: `${KID_CALL}는 ${travel} ${part}시간 동안 ${amount}km를 갔습니다. 같은 빠르기로 가면 1시간 동안 가는 거리는 몇 km`,
    },
    {
      context: '벽 칠하기',
      partUnit: 'L',
      partName: '페인트의 양',
      unit: 'm²',
      answer: '페인트 1L로 칠할 수 있는 벽의 넓이는',
      text: `페인트 ${part}L로 벽 ${amount}m²를 칠했습니다. 페인트 1L로 칠할 수 있는 벽의 넓이는 몇 m²`,
    },
    {
      context: '막대의 무게',
      partUnit: 'm',
      partName: '막대의 길이',
      unit: 'kg',
      answer: '막대 1m의 무게는',
      text: `굵기가 일정한 막대 ${part}m의 무게가 ${amount}kg입니다. 이 막대 1m의 무게는 몇 kg`,
    },
    {
      context: '물 받기',
      partUnit: '분',
      partName: '물을 받은 시간',
      unit: 'L',
      answer: '1분 동안 받을 수 있는 물은',
      text: `일정하게 나오는 수도에서 ${part}분 동안 물 ${amount}L를 받았습니다. 1분 동안 받을 수 있는 물은 몇 L`,
    },
  ]);
}

interface Comparison {
  ask: string;
  hint: string;
  rule: string;
  // Said after the three notes when they alone do not single one out
  pick?: string;
  // The first option is the only right one; note is the rest of a sentence about it
  options: { expr: string; note: string }[];
}

function compareQuotients(difficulty: Difficulty): Comparison {
  const bigger = Math.random() < 0.5;
  const word = bigger ? '큰' : '작은';
  const DIVISOR_RULE =
    '나누는 수가 1보다 작으면 몫은 나누어지는 수보다 커져요.\n나누는 수가 1보다 크면 몫은 나누어지는 수보다 작아져요.\n예: 6 ÷ 1/2 = 12, 6 ÷ 2 = 3';
  const DIVISOR_HINT = '나누는 수가 1보다 작은지 큰지 살펴보세요. 계산하지 않아도 알 수 있어요.';

  if (difficulty === 'easy' && Math.random() < 0.6) {
    // Exactly one of the three has a dividend on the asked side of its divisor
    const pairs: [number, number][] = [];
    while (pairs.length < 3) {
      const [a, b] = [randomInt(2, 9), randomInt(2, 9)];
      const over = pairs.length === 0 ? bigger : !bigger;
      if (a === b || a > b !== over || pairs.some(([x, y]) => x * b === y * a)) continue;
      pairs.push([a, b]);
    }
    return {
      ask: `몫이 1보다 ${word}`,
      hint: '나누어지는 수와 나누는 수 중에서 어느 쪽이 더 큰지 살펴보세요.',
      rule: '나누어지는 수가 나누는 수보다 크면 몫이 1보다 커요.\n나누어지는 수가 더 작으면 몫이 1보다 작아요.',
      options: pairs.map(([a, b]) => ({
        expr: `${a} ÷ ${b}`,
        note: `나누어지는 수 ${josa(a, '이')} 나누는 수 ${b}보다 ${a > b ? '커요' : '작아요'}.`,
      })),
    };
  }

  // One dividend for all three: the smallest divisor gives the biggest quotient
  if (difficulty === 'easy' || (difficulty === 'hard' && Math.random() < 0.5)) {
    let dividend = `${randomInt(2, 9)}`;
    let divisors: Frac[] = shuffle([2, 3, 4, 5, 6, 7, 8, 9])
      .slice(0, 3)
      .map((n) => [n, 1]);
    let common = 1;
    if (difficulty === 'hard') {
      dividend = show(randomProperFraction([3, 4, 5, 6, 7, 8]));
      common = pickOne([12, 18, 20, 24]);
      const dens = [2, 3, 4, 5, 6, 8, 9, 10, 12].filter((d) => common % d === 0);
      do {
        divisors = [0, 0, 0].map(() => randomProperFraction(dens));
      } while (new Set(divisors.map(([, d]) => d)).size < 3);
      common = divisors.reduce((l, [, d]) => lcm(l, d), 1);
    }
    divisors.sort(([a, b], [c, d]) => (bigger ? a / b - c / d : c / d - a / b));
    return {
      ask: `몫이 가장 ${word}`,
      hint: '나누어지는 수가 모두 같아요. 나누는 수가 작을수록 몫이 어떻게 될지 생각해 보세요.',
      rule: `나누어지는 수가 ${josa(dividend, '으로')} 모두 같아요.\n이럴 때는 나누는 수가 작을수록 몫이 커지고, 클수록 몫이 작아져요.`,
      // divisors[0] is the right one after the sort
      pick: `나누는 수가 가장 ${bigger ? '작은' : '큰'} 것은 ${show(divisors[0])}${copula(divisors[0][0])}.`,
      options: divisors.map((f) => ({
        expr: `${dividend} ÷ ${show(f)}`,
        note:
          f[1] === common
            ? `나누는 수가 ${show(f)}${copula(f[0])}.`
            : `나누는 수 ${josa(show(f), '을')} 통분하면 ${(f[0] * common) / f[1]}/${common}${copula((f[0] * common) / f[1])}.`,
      })),
    };
  }

  // The right one divides by less than 1 when the quotient should be bigger, the other two by more
  const natural = difficulty === 'medium';
  const dividend = `${randomInt(3, 12)}`;
  const exprs = new Map<string, string>();
  while (exprs.size < 3) {
    const under = exprs.size === 0 ? bigger : !bigger;
    let [num, den]: Frac = randomProperFraction([2, 3, 4, 5, 6, 7, 8]);
    if (!under) [num, den] = natural && Math.random() < 0.4 ? [randomInt(2, 5), 1] : [den, num];
    if (den === 1 && num > 5) continue;
    const from = natural ? dividend : show(randomProperFraction([3, 4, 5, 6, 7, 8, 9]));
    const divisor = show([num, den]);
    if ([...exprs.keys()].some((e) => e.endsWith(`÷ ${divisor}`))) continue;
    exprs.set(
      `${from} ÷ ${divisor}`,
      `나누는 수가 ${divisor}이고 1보다 ${under ? '작아요' : '커요'}.`,
    );
  }
  return {
    ask: natural ? `몫이 ${dividend}보다 ${word}` : `몫이 나누어지는 수보다 ${word}`,
    hint: DIVISOR_HINT,
    rule: DIVISOR_RULE,
    options: [...exprs].map(([expr, note]) => ({ expr, note })),
  };
}
