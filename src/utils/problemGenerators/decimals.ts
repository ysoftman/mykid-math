import type { Difficulty, Problem, StepExplanation } from '../../types/math';
import {
  gcd,
  josa,
  pickOne,
  randomInt,
  randomNumerator,
  shuffle,
  simplifyFraction,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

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

const PLACE_COUNT = ['', '한', '두', '세'];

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

const numbered = (steps: StepExplanation[]) =>
  steps.map((s, i) => ({ ...s, title: `${i + 1}단계: ${s.title}` }));

// num/den written over 10, 100 or 1000: 3/4 -> { over: 75, base: 100, factor: 25, value: 0.75 }
function overTen(num: number, den: number) {
  const base = [10, 100, 1000].find((b) => b % den === 0) ?? 1000;
  const factor = base / den;
  const over = num * factor;
  return { text: `${num}/${den}`, over, base, factor, value: over / base };
}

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

const SUM_STORIES = [
  {
    context: '음료 섞기',
    unit: 'L',
    question: (a: number, b: number) =>
      `주스 ${a}L와 탄산수 ${b}L를 모두 섞었습니다. 섞은 음료는 모두 몇 L인가요?`,
  },
  {
    context: '끈 이어 붙이기',
    unit: 'm',
    question: (a: number, b: number) =>
      `길이가 ${a}m인 끈과 ${b}m인 끈을 겹치지 않게 이어 붙였습니다. 이어 붙인 끈의 길이는 몇 m인가요?`,
  },
];
const DIFFERENCE_STORIES = [
  {
    context: '남은 끈의 길이',
    unit: 'm',
    question: (a: number, b: number) =>
      `끈 ${a}m 중에서 ${b}m를 사용했습니다. 남은 끈은 몇 m인가요?`,
  },
  {
    context: '걸은 거리 비교하기',
    unit: 'km',
    question: (a: number, b: number) =>
      `${KID_CALL}는 ${a}km를 걸었고, 동생은 ${b}km를 걸었습니다. ${KID_CALL}는 동생보다 몇 km 더 걸었나요?`,
  },
];
const COMPARE_STORIES = [
  {
    context: '우유 마시기',
    unit: 'L',
    question: (a: string, b: string, word: string) =>
      `${KID_CALL}는 우유를 ${a}L 마셨고, 동생은 ${b}L 마셨습니다. 더 ${word === '큰' ? '많이' : '적게'} 마신 우유는 몇 L인지 소수로 쓰세요.`,
  },
  {
    context: '리본의 길이 비교하기',
    unit: 'm',
    question: (a: string, b: string, word: string) =>
      `빨간 리본의 길이는 ${a}m이고, 파란 리본의 길이는 ${b}m입니다. 더 ${word === '큰' ? '긴' : '짧은'} 리본은 몇 m인지 소수로 쓰세요.`,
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

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수점의 이동',
      difficulty,
      question: times
        ? `다음을 계산하세요:  ${value} × ${factor}`
        : `${value}의 ${josa(part, '은')} 얼마인가요?`,
      hint: times
        ? '10, 100, 1000을 곱하면 소수점이 오른쪽으로 0의 개수만큼 옮겨져요!'
        : '어떤 수의 1/10, 1/100, 1/1000을 구하면 소수점이 왼쪽으로 분모의 0의 개수만큼 옮겨져요!',
      answerType: 'number',
      correctAnswer: answer,
      explanations: numbered([
        {
          title: '소수점이 움직이는 방향',
          content: times
            ? `${josa(factor, '을')} 곱하면 수가 커지므로 소수점이 오른쪽으로 ${shift}칸 옮겨집니다.`
            : `${josa(part, '을')} 구하면 수가 작아지므로 소수점이 왼쪽으로 ${shift}칸 옮겨집니다.`,
        },
        {
          title: '결과',
          content: times
            ? `${value} × ${factor} = ${answer}`
            : `소수점을 왼쪽으로 ${shift}칸 옮기면 ${value}의 ${josa(part, '은')} ${answer}입니다.`,
        },
      ]),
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

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수를 분수로',
      difficulty,
      question: `${josa(decimalText, '을')} 기약분수로 나타내세요.`,
      hint: `소수 ${PLACE_COUNT[places]} 자리 수는 분모가 ${den}인 분수로 나타낼 수 있어요. 그다음 약분할 수 있으면 약분해요!`,
      answerType: 'fraction',
      correctAnswer: { num: simplified.num, den: simplified.den },
      explanations: [
        {
          title: `1단계: 분모가 ${den}인 분수로 바꾸기`,
          content: `${decimalText} = ${num}/${den}`,
        },
        common === 1
          ? {
              title: '2단계: 기약분수인지 확인하기',
              content: `${josa(num, '과')} ${den}의 공약수는 1뿐이므로 ${josa(`${num}/${den}`, '은')} 이미 기약분수입니다.`,
            }
          : {
              title: '2단계: 약분하기',
              content: `분모와 분자를 최대공약수 ${josa(common, '으로')} 나누면 ${num}/${den} = ${simplified.num}/${simplified.den}입니다.`,
            },
      ],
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

    return {
      id,
      topicId: 'decimals',
      subtopic: '분수를 소수로',
      difficulty,
      question: `${josa(text, '을')} 소수로 나타내세요.`,
      hint: '분모가 10, 100, 1000 중 하나가 되도록 분모와 분자에 같은 수를 곱해 보세요.',
      answerType: 'number',
      correctAnswer: value,
      explanations: numbered([
        {
          title: `분모를 ${josa(base, '으로')} 만들기`,
          content: `분모와 분자에 똑같이 ${josa(factor, '을')} 곱하면 ${text} = ${over}/${base}입니다.`,
        },
        { title: '소수로 나타내기', content: `${over}/${base} = ${value}` },
      ]),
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
      explanations: numbered([
        {
          title: '분모에 곱한 수 찾기',
          content: `${den} × ${factor} = ${base}이므로 분모에 ${josa(factor, '을')} 곱한 것입니다.`,
        },
        {
          title: '분자에도 똑같이 곱하기',
          content: `${num} × ${factor} = ${over}이므로 ${num}/${den} = ${over}/${base}이고, 소수로 나타내면 ${over / base}입니다.`,
        },
      ]),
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
      explanations: numbered([
        { title: `분모가 ${base}인 분수로 나타내기`, content: `${value} = ${over}/${base}` },
        {
          title: `분모를 ${josa(den, '으로')} 만들기`,
          content: `분모와 분자를 똑같이 ${josa(factor, '으로')} 나누면 ${over}/${base} = ${num}/${den}이므로 □에 알맞은 수는 ${num}입니다.`,
        },
      ]),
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
      explanations: numbered([
        {
          title: '분수 부분을 소수로 나타내기',
          content: `분모와 분자에 똑같이 ${josa(factor, '을')} 곱하면 ${text} = ${over}/${base} = ${value}입니다.`,
        },
        { title: '자연수 부분과 더하기', content: `${whole} + ${value} = ${answer}입니다.` },
      ]),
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
      explanations: numbered([
        {
          title: '분수를 소수로 나타내기',
          content: `분모와 분자에 똑같이 ${josa(factor, '을')} 곱하면 ${text} = ${over}/${base} = ${value}입니다.`,
        },
        {
          title: '소수끼리 비교하기',
          content: `${left} ${left > right ? '>' : '<'} ${right}이므로 더 ${word} 수는 ${fractionWins ? `${text}, 소수로 쓰면 ${value}` : other}입니다.`,
        },
      ]),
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
    const numbers = shuffle([
      { text: first.text, value: first.value },
      { text: second.text, value: second.value },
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
      hint: '분수를 모두 소수로 나타낸 다음, 높은 자리부터 차례로 비교해 보세요.',
      answerType: 'number',
      correctAnswer: winner.value,
      explanations: numbered([
        {
          title: '분수를 소수로 나타내기',
          content: `${first.text} = ${first.over}/${first.base} = ${first.value}, ${second.text} = ${second.over}/${second.base} = ${second.value}입니다.`,
        },
        {
          title: '소수끼리 비교하기',
          content: `${ordered.map((n) => n.value).join(bigger ? ' > ' : ' < ')}이므로 가장 ${word} 수는 ${winner.text.includes('/') ? `${winner.text}, 소수로 쓰면 ${winner.value}` : winner.value}입니다.`,
        },
      ]),
    };
  }

  if (type === 'between') {
    // Tenths strictly between two numbers. medium: a fraction and a decimal; hard: two fractions
    const pick = () => {
      const fraction = randomFraction(difficulty === 'medium' ? 'easy' : 'hard');
      const other = difficulty === 'medium' ? undefined : randomFraction('hard');
      const tenth = randomInt(1, 9) / 10;
      const pair = [
        { text: fraction.text, value: fraction.value },
        other ? { text: other.text, value: other.value } : { text: String(tenth), value: tenth },
      ].sort((x, y) => x.value - y.value);
      const inside = Array.from({ length: 9 }, (_, i) => (i + 1) / 10).filter(
        (n) => n > pair[0].value && n < pair[1].value,
      );
      return { low: pair[0], high: pair[1], inside };
    };
    let { low, high, inside } = pick();
    while (inside.length < 2) ({ low, high, inside } = pick());
    const converted = [low, high]
      .filter((n) => n.text.includes('/'))
      .map((n) => `${n.text} = ${n.value}`);

    return {
      id,
      topicId: 'decimals',
      subtopic: '분수와 소수 사이의 수',
      difficulty,
      question: `${low.text}보다 크고 ${high.text}보다 작은 소수 한 자리 수는 모두 몇 개인가요?`,
      hint: '분수를 소수로 나타낸 다음, 두 수 사이에 있는 소수 한 자리 수를 차례로 써 보세요.',
      answerType: 'number',
      correctAnswer: inside.length,
      explanations: numbered([
        { title: '분수를 소수로 나타내기', content: `${converted.join(', ')}입니다.` },
        {
          title: '사이에 있는 수 세기',
          content: `${low.value}보다 크고 ${high.value}보다 작은 소수 한 자리 수는 ${inside.join(', ')}이므로 모두 ${inside.length}개입니다.`,
        },
      ]),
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
    const ordered = [...values].sort((a, b) => (bigger ? b - a : a - b));
    const tenthText = String((whole * 100 + tenth * 10) / 100);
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
      hint: `소수점 아래 자리 수가 다르면 끝자리에 0을 붙여 자리 수를 같게 한 다음, 높은 자리부터 차례로 비교해요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 소수점 아래 자리 수 같게 하기',
          content: `${josa(tenthText, '은')} ${josa(Number(tenthText).toFixed(2), '으로')} 생각하면 모두 소수 두 자리가 돼요.`,
        },
        {
          title: '2단계: 높은 자리부터 비교하기',
          content: `${ordered.map((v) => v.toFixed(2)).join(bigger ? ' > ' : ' < ')}이므로 ${most} ${askWord} 수는 ${answer}입니다.`,
        },
      ],
    };
  }

  if (type === 'addition_subtraction') {
    const picked = pickTwoDecimals(difficulty);
    const { places, scale } = picked;
    let { a, b } = picked;
    const operation = pickOne(['+', '-']);

    if (operation === '-' && a < b) [a, b] = [b, a];

    const answerScaled = operation === '+' ? a + b : a - b;
    const answer = answerScaled / scale;
    const first = String(a / scale);
    const second = String(b / scale);
    const shorter = [a, b].find((v) => v % 10 === 0);
    const alignNote =
      shorter === undefined
        ? ''
        : ` ${josa(shorter / scale, '은')} ${josa((shorter / scale).toFixed(places), '으로')} 생각하고 계산해요.`;

    return {
      id,
      topicId: 'decimals',
      subtopic: operation === '+' ? '소수의 덧셈' : '소수의 뺄셈',
      difficulty,
      question: `다음 소수의 ${operation === '+' ? '덧셈' : '뺄셈'}을 계산하세요: ${first} ${operation} ${second}`,
      hint: `소수점을 세로로 맞추어 쓰고, 같은 자리끼리 계산해 보세요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 소수점 자리 맞추기',
          content: `${josa(first, '과')} ${second}의 소수점을 같은 위치에 맞춥니다.${alignNote}`,
        },
        {
          title: '2단계: 같은 자리끼리 계산하기',
          content: `${first} ${operation} ${second} = ${decimalResultText(answerScaled, places)}`,
        },
      ],
    };
  }

  if (type === 'unit_conversion') {
    // small: value in the smaller unit; values stay in the hundreds so both answers are easy to read
    const conversions = [
      {
        big: 'm',
        bigSubject: '는',
        small: 'cm',
        smallSubject: '는',
        factor: 100,
        min: 10,
        max: 390,
      },
      {
        big: 'cm',
        bigSubject: '는',
        small: 'mm',
        smallSubject: '는',
        factor: 10,
        min: 12,
        max: 99,
      },
      {
        big: 'kg',
        bigSubject: '은',
        small: 'g',
        smallSubject: '은',
        factor: 1000,
        min: 100,
        max: 900,
      },
      {
        big: 'L',
        bigSubject: '는',
        small: 'mL',
        smallSubject: '는',
        factor: 1000,
        min: 100,
        max: 900,
      },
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
      ? `1${c.big} = ${c.factor}${c.small}입니다.`
      : `1${c.small} = ${oneSmall}입니다.`;

    return {
      id,
      topicId: 'decimals',
      subtopic: '길이·무게·들이 단위 바꾸기',
      difficulty,
      question: toSmall
        ? `${bigValue}${c.big}${c.bigSubject} 몇 ${c.small}인가요?`
        : `${smallValue}${c.small}${c.smallSubject} 몇 ${c.big}인가요?`,
      hint: `${relation} ${toSmall ? `${josa(c.factor, '을')} 곱해요.` : `${oneSmall}${c.big === 'kg' ? '이' : '가'} 몇 개인지 생각해 보세요.`}`,
      answerType: 'number',
      correctAnswer: toSmall ? smallValue : bigValue,
      explanations: [
        {
          title: '1단계: 단위 사이의 관계',
          content: relation,
        },
        {
          title: toSmall ? '2단계: 소수점 옮기기' : `2단계: ${oneSmall}의 개수로 나타내기`,
          content: toSmall
            ? `${bigValue} × ${c.factor} = ${smallValue}이므로 ${smallValue}${c.small}입니다.`
            : `${smallValue}${c.small}${c.smallSubject} ${oneSmall}${c.big === 'kg' ? '이' : '가'} ${smallValue}개이므로 ${bigValue}${c.big}입니다.`,
        },
      ],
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

    return {
      id,
      topicId: 'decimals',
      subtopic: '소수의 크기 (0.1, 0.01의 개수)',
      difficulty,
      question: askValue
        ? `${unitText}이 ${count}개인 수는 얼마인가요?`
        : `${josa(value, '은')} ${unitText}이 몇 개인 수인가요?`,
      hint: `${unitText}이 ${scale}개이면 1이에요.`,
      answerType: 'number',
      correctAnswer: askValue ? value : count,
      explanations: [
        {
          title: '1단계: 1을 만드는 개수',
          content: `${unitText}이 ${scale}개이면 1입니다.`,
        },
        {
          title: '2단계: 개수와 소수 연결하기',
          content: `${unitText}이 ${count}개이면 ${value}이고, 거꾸로 ${value}에는 ${unitText}이 ${count}개 들어 있어요.`,
        },
      ],
    };
  }

  if (type === 'make_whole') {
    const places = difficulty === 'hard' ? 2 : 1;
    const scale = 10 ** places;
    const unitText = places === 2 ? '0.01' : '0.1';
    const target = difficulty === 'easy' ? 1 : randomInt(1, difficulty === 'medium' ? 3 : 5);
    let aInt = randomScaled(1, target * scale - 1);
    // Not the half, where the answer just repeats the given number (0.5 + □ = 1)
    while (aInt * 2 === target * scale) aInt = randomScaled(1, target * scale - 1);
    const a = aInt / scale;
    const answer = (target * scale - aInt) / scale;

    return {
      id,
      topicId: 'decimals',
      subtopic: '더해서 자연수 만들기',
      difficulty,
      question: `□에 알맞은 소수를 구하세요:  ${a} + □ = ${target}`,
      hint: `${target}에서 ${josa(a, '을')} 빼면 돼요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: [
        {
          title: `1단계: ${unitText}의 개수로 생각하기`,
          content: `${josa(target, '은')} ${unitText}이 ${target * scale}개, ${josa(a, '은')} ${unitText}이 ${aInt}개입니다.`,
        },
        {
          title: '2단계: 모자란 만큼 구하기',
          content: `${target * scale} - ${aInt} = ${target * scale - aInt}이므로 □는 ${unitText}이 ${target * scale - aInt}개인 ${answer}입니다.`,
        },
      ],
    };
  }

  // Word problem: adding or subtracting two decimals
  const { a, b, places, scale } = pickTwoDecimals(difficulty);
  const sum = Math.random() < 0.5;
  const story = pickOne(sum ? SUM_STORIES : DIFFERENCE_STORIES);
  const [first, second] = sum || a > b ? [a, b] : [b, a];
  const result = sum ? first + second : first - second;
  const expression = `${first / scale} ${sum ? '+' : '-'} ${second / scale}`;

  return {
    id,
    topicId: 'decimals',
    subtopic: '소수 실생활 문제',
    difficulty,
    context: story.context,
    question: story.question(first / scale, second / scale),
    hint: sum
      ? '두 양을 더하는 식을 세우고, 소수점을 맞추어 같은 자리끼리 계산해 보세요.'
      : '큰 양에서 작은 양을 빼는 식을 세우고, 소수점을 맞추어 같은 자리끼리 계산해 보세요.',
    answerType: 'number',
    correctAnswer: result / scale,
    explanations: numbered([
      { title: '식 세우기', content: expression },
      {
        title: '소수점을 맞추어 계산하기',
        content: `${expression} = ${decimalResultText(result, places)}`,
      },
      { title: '답 구하기', content: `답은 ${result / scale}${story.unit}입니다.` },
    ]),
  };
}
