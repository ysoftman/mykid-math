import type { Difficulty, Problem } from '../../types/math';
import {
  copula,
  gcd,
  getFactors,
  josa,
  lcm,
  steps as numbered,
  pickOne,
  randomInt,
  type Step,
} from '../mathHelpers';
import { KID_CALL } from '../profile';

// Two different numbers in [2, max] where neither divides the other, so the LCM is a new number
// (at most maxLcm, which keeps answers small)
function pickLcmPair(max: number, maxLcm = Number.POSITIVE_INFINITY): [number, number] {
  let a = randomInt(2, max);
  let b = randomInt(2, max);
  while (a === b || lcm(a, b) === Math.max(a, b) || lcm(a, b) > maxLcm) {
    a = randomInt(2, max);
    b = randomInt(2, max);
  }
  return [a, b];
}

// Divide both numbers by a common prime until no common factor but 1 is left
export function commonDivisions(a: number, b: number) {
  const steps: string[] = [];
  const divisors: number[] = [];
  for (let p = 2; p <= Math.min(a, b); ) {
    if (a % p === 0 && b % p === 0) {
      a /= p;
      b /= p;
      divisors.push(p);
      steps.push(`${josa(p, '으로')} 나누면 ${a}, ${b}`);
    } else {
      p++;
    }
  }
  return { steps, divisors };
}

// The greatest common factor in two steps: the divisions a line each, then the product of the divisors.
// `then` adds a line that says what the factor means in the problem.
function gcdSteps(a: number, b: number, then = ''): Step[] {
  const { steps, divisors } = commonDivisions(a, b);
  const g = gcd(a, b);
  const product =
    divisors.length > 1
      ? `나눈 수를 모두 곱하면 최대공약수예요.\n${divisors.join(' × ')} = ${g}`
      : `나눈 수가 ${g} 하나뿐이라서 최대공약수는 ${g}${copula(g)}.`;
  return [
    [
      '공약수로 계속 나누기',
      `${josa(a, '과')} ${josa(b, '을')} 1이 아닌 공약수로 계속 나눠요.\n${steps.join('\n')}\n${josa(a / g, '과')} ${josa(b / g, '을')} 함께 나눌 수 있는 수는 1뿐이라 여기서 멈춰요.`,
    ],
    ['나눈 수로 최대공약수 구하기', product + (then && `\n${then}`)],
  ];
}

// The least common multiple as the first multiple of the larger number that the smaller one divides,
// which is the shortest list to write
function lcmByListing(a: number, b: number): string {
  const [small, big] = [Math.min(a, b), Math.max(a, b)];
  const l = lcm(a, b);
  const list = Array.from({ length: l / big }, (_, i) => big * (i + 1));
  return `${big}의 배수를 차례로 쓰며 ${small}의 배수인지 살펴봐요.\n${list.join(', ')}\n처음 나오는 ${small}의 배수 ${josa(l, '이')} 최소공배수예요.`;
}

// "34 ÷ 3 = 11 ... 1"
const division = (n: number, d: number) =>
  `${n} ÷ ${d} = ${Math.floor(n / d)}${n % d ? ` ... ${n % d}` : ''}`;

export function generateFactorProblem(difficulty: Difficulty): Problem {
  const type = pickOne([
    'factors_count',
    'gcd',
    'lcm',
    'common_factors_count',
    'word_problem',
    'multiples_count',
    'lcm_word',
    'smallest_3digit_common_multiple',
    'square_tiles',
    'square_from_cards',
    'common_multiples_count',
    'nth_multiple',
    'multiples_between',
    'gcd_lcm_other',
    'factor_multiple_relation',
    'divisor_with_remainders',
    'dividend_with_remainder',
  ]);
  const id = `fac_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  if (type === 'multiples_count') {
    const k =
      difficulty === 'easy'
        ? randomInt(2, 5)
        : difficulty === 'medium'
          ? randomInt(4, 9)
          : randomInt(6, 12);
    const limit =
      difficulty === 'easy'
        ? randomInt(20, 50)
        : difficulty === 'medium'
          ? randomInt(50, 100)
          : randomInt(80, 150);
    const count = Math.floor(limit / k);

    return {
      id,
      topicId: 'factors',
      subtopic: '배수의 개수',
      difficulty,
      question: `1부터 ${limit}까지의 자연수 중에서 ${k}의 배수는 모두 몇 개인가요?`,
      hint: `${k}의 배수는 ${k} × 1, ${k} × 2, ${k} × 3, ... 이에요. ${limit} 안에 ${josa(k, '이')} 몇 번 들어가는지 생각해 보세요.`,
      answerType: 'number',
      correctAnswer: count,
      explanations: numbered(
        [
          '배수의 규칙 찾기',
          `${k}의 배수는 ${josa(k, '을')} 1배, 2배, 3배, ... 한 수예요.\n${k} × 1, ${k} × 2, ${k} × 3, ...`,
        ],
        [
          '가장 큰 배수 찾기',
          `${limit} 안에 ${josa(k, '이')} 몇 번 들어가는지 나눗셈으로 알아봐요.\n${division(limit, k)}\n${count}번 들어가니까 가장 큰 배수는 ${k} × ${count} = ${k * count}${copula(k * count)}.`,
        ],
        ['개수 세기', `${k} × 1부터 ${k} × ${count}까지 있으니까 배수는 모두 ${count}개예요.`],
      ),
    };
  }

  if (type === 'common_multiples_count') {
    const maxLimit = difficulty === 'easy' ? 60 : difficulty === 'medium' ? 100 : 150;
    const [a, b] = pickLcmPair(
      difficulty === 'easy' ? 6 : difficulty === 'medium' ? 8 : 10,
      maxLimit / 2,
    );
    const l = lcm(a, b);
    const limit = randomInt(l * 2, maxLimit);
    const count = Math.floor(limit / l);

    return {
      id,
      topicId: 'factors',
      subtopic: '공배수의 개수',
      difficulty,
      question: `1부터 ${limit}까지의 자연수 중에서 ${josa(a, '과')} ${b}의 공배수는 모두 몇 개인가요?`,
      hint: `두 수의 공배수는 최소공배수의 배수와 같아요. 최소공배수를 먼저 구해 보세요!`,
      answerType: 'number',
      correctAnswer: count,
      explanations: numbered(
        ['최소공배수 구하기', lcmByListing(a, b)],
        [
          '공배수 알아보기',
          `공배수는 최소공배수 ${l}의 배수와 같아요.\n${l}, ${l * 2}, ${l * 3}, ...`,
        ],
        [
          '개수 세기',
          `${limit} 안에 ${josa(l, '이')} 몇 번 들어가는지 나눗셈으로 알아봐요.\n${division(limit, l)}\n${l} × 1부터 ${l} × ${count}까지 있으니까 공배수는 모두 ${count}개예요.`,
        ],
      ),
    };
  }

  if (type === 'lcm_word') {
    const max = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15;
    let [a, b] = pickLcmPair(max, 120);
    // Hard skips tiny intervals, and the listing of departures stays at most 10 long
    while ((difficulty === 'hard' && Math.min(a, b) < 4) || lcm(a, b) / Math.min(a, b) > 10) {
      [a, b] = pickLcmPair(max, 120);
    }
    const both = lcm(a, b);
    const upTo = (k: number) => Array.from({ length: both / k }, (_, i) => k * (i + 1)).join(', ');

    return {
      id,
      topicId: 'factors',
      subtopic: '최소공배수 문장제',
      difficulty,
      context: '버스 동시 출발',
      question: `A 버스는 ${a}분마다, B 버스는 ${b}분마다 출발합니다. 두 버스가 지금 동시에 출발했다면, 다음번에 동시에 출발하는 것은 몇 분 후인가요?`,
      hint: `A 버스는 ${a}의 배수만큼, B 버스는 ${b}의 배수만큼 시간이 지났을 때 출발해요. 두 버스가 처음으로 함께 출발하는 때를 찾아보세요.`,
      answerType: 'number',
      correctAnswer: both,
      explanations: numbered(
        [
          '버스가 출발하는 때를 차례로 쓰기',
          `몇 분 후에 출발하는지 차례로 써요.\nA 버스: ${upTo(a)}, ...\nB 버스: ${upTo(b)}, ...`,
        ],
        [
          '처음으로 같아지는 때 찾기',
          `두 줄에 처음으로 함께 나오는 수는 ${both}${copula(both)}.\n${josa(both, '은')} ${josa(a, '과')} ${b}의 최소공배수예요.\n그래서 ${both}분 후에 다시 동시에 출발해요.`,
        ],
      ),
    };
  }

  if (type === 'square_tiles') {
    const g =
      difficulty === 'easy'
        ? randomInt(2, 6)
        : difficulty === 'medium'
          ? randomInt(3, 9)
          : randomInt(4, 12);
    const m1 = randomInt(2, 4);
    let m2 = randomInt(m1 + 1, 6);
    while (gcd(m1, m2) !== 1) m2 = randomInt(m1 + 1, 6);
    const width = g * m2;
    const height = g * m1;
    const askCount = difficulty !== 'easy';

    return {
      id,
      topicId: 'factors',
      subtopic: '최대공약수 활용',
      difficulty,
      context: '종이 자르기',
      question: `가로 ${width}cm, 세로 ${height}cm인 직사각형 모양의 종이를 남는 부분 없이 크기가 같은 정사각형 여러 장으로 자르려고 합니다. 가장 큰 정사각형으로 자르면 ${askCount ? '정사각형은 모두 몇 장이 되나요?' : '정사각형의 한 변은 몇 cm인가요?'}`,
      hint: `정사각형의 한 변으로 가로와 세로가 모두 나누어떨어져야 해요. 그런 수는 두 수의 공약수예요. 가장 큰 정사각형이 되려면 어떤 공약수여야 할까요?`,
      answerType: 'number',
      correctAnswer: askCount ? m1 * m2 : g,
      explanations: numbered(
        [
          '한 변이 될 수 있는 수 알아보기',
          `남는 부분이 없으려면 한 변으로 가로와 세로가 모두 나누어떨어져야 해요.\n그래서 한 변은 ${josa(width, '과')} ${height}의 공약수예요.\n가장 큰 정사각형의 한 변은 최대공약수예요.`,
        ],
        ...gcdSteps(width, height, `가장 큰 정사각형의 한 변은 ${g}cm예요.`),
        askCount && [
          '정사각형의 수 세기',
          `한 변이 ${g}cm인 정사각형이 가로와 세로에 몇 장씩 놓이는지 구해요.\n가로: ${width} ÷ ${g} = ${m2}장\n세로: ${height} ÷ ${g} = ${m1}장\n모두 ${m2} × ${m1} = ${m1 * m2}장이에요.`,
        ],
      ),
    };
  }

  if (type === 'square_from_cards') {
    const [a, b] = pickLcmPair(difficulty === 'easy' ? 6 : difficulty === 'medium' ? 8 : 10, 60);
    const side = lcm(a, b);
    const count = (side / a) * (side / b);
    const askCount = difficulty === 'hard';

    return {
      id,
      topicId: 'factors',
      subtopic: '최소공배수 활용',
      difficulty,
      context: '카드로 정사각형 만들기',
      question: `가로 ${a}cm, 세로 ${b}cm인 직사각형 모양의 카드를 같은 방향으로 겹치지 않게 빈틈없이 늘어놓아 가장 작은 정사각형을 만들려고 합니다. ${askCount ? '카드는 모두 몇 장 필요한가요?' : '정사각형의 한 변은 몇 cm인가요?'}`,
      hint: `정사각형의 한 변은 ${a}의 배수이면서 ${b}의 배수여야 해요. 그런 수는 두 수의 공배수예요. 가장 작은 정사각형이 되려면 어떤 공배수여야 할까요?`,
      answerType: 'number',
      correctAnswer: askCount ? count : side,
      explanations: numbered(
        [
          '한 변이 될 수 있는 수 알아보기',
          `카드를 이어 놓으면 가로는 ${a}cm씩, 세로는 ${b}cm씩 길어져요.\n정사각형은 가로와 세로가 같으니까 한 변은 ${josa(a, '과')} ${b}의 공배수예요.\n가장 작은 정사각형의 한 변은 최소공배수예요.`,
        ],
        ['최소공배수 구하기', `${lcmByListing(a, b)}\n가장 작은 정사각형의 한 변은 ${side}cm예요.`],
        askCount && [
          '필요한 카드 수 세기',
          `한 변이 ${side}cm인 정사각형의 가로와 세로에 카드가 몇 장씩 놓이는지 구해요.\n가로: ${side} ÷ ${a} = ${side / a}장\n세로: ${side} ÷ ${b} = ${side / b}장\n모두 ${side / a} × ${side / b} = ${count}장이에요.`,
        ],
      ),
    };
  }

  if (type === 'smallest_3digit_common_multiple') {
    const [a, b] = pickLcmPair(difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15, 99);
    const l = lcm(a, b);
    const answer = Math.ceil(100 / l) * l;

    return {
      id,
      topicId: 'factors',
      subtopic: '공배수 활용',
      difficulty,
      question: `${josa(a, '과')} ${b}의 공배수 중에서 가장 작은 세 자리 수를 구하세요.`,
      hint: `두 수의 공배수는 최소공배수의 배수와 같아요. 최소공배수를 먼저 구한 다음, 그 배수 중에서 처음으로 세 자리 수가 되는 수를 찾아보세요.`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: numbered(
        ['최소공배수 구하기', lcmByListing(a, b)],
        [
          '공배수 알아보기',
          `공배수는 최소공배수 ${l}의 배수와 같아요.\n${l}, ${l * 2}, ${l * 3}, ...`,
        ],
        [
          '처음으로 세 자리 수가 되는 배수 찾기',
          100 % l
            ? `100 안에 ${josa(l, '이')} 몇 번 들어가는지 나눗셈으로 알아봐요.\n${division(100, l)}\n${l} × ${answer / l - 1} = ${josa(answer - l, '은')} 두 자리 수예요.\n다음 배수인 ${answer - l} + ${l} = ${josa(answer, '이')} 가장 작은 세 자리 수예요.`
            : `가장 작은 세 자리 수인 100부터 살펴봐요.\n${division(100, l)}\n100이 ${l}의 배수라서 가장 작은 세 자리 수는 100이에요.`,
        ],
      ),
    };
  }

  if (type === 'factors_count') {
    // A prime has only the pair 1 × itself, which leaves nothing to find
    let num = 1;
    while (getFactors(num).length < 3) {
      num =
        difficulty === 'easy'
          ? randomInt(12, 30)
          : difficulty === 'medium'
            ? randomInt(24, 60)
            : randomInt(40, 84);
    }
    const factors = getFactors(num);
    const pairs = factors.filter((f) => f * f <= num).map((f) => `${f} × ${num / f}`);
    const root = Math.sqrt(num);

    return {
      id,
      topicId: 'factors',
      subtopic: '약수 찾기',
      difficulty,
      question: `자연수 ${num}의 약수는 모두 몇 개인가요?`,
      hint: `약수는 ${josa(num, '을')} 나누어떨어지게 하는 수예요. 곱해서 ${josa(num, '이')} 되는 두 수를 1부터 차례로 찾아보세요.`,
      answerType: 'number',
      correctAnswer: factors.length,
      explanations: numbered(
        [
          `곱해서 ${josa(num, '이')} 되는 두 수 찾기`,
          `${josa(num, '을')} 1부터 차례로 나누어 보며 짝을 찾아요.\n${pairs.join(', ')}`,
        ],
        [
          '약수 모두 쓰기',
          `짝을 이루는 수가 모두 ${num}의 약수예요.\n${factors.join(', ')}${Number.isInteger(root) ? `\n${root} × ${root}처럼 같은 수끼리 곱한 짝은 한 번만 써요.` : ''}`,
        ],
        ['개수 세기', `${num}의 약수는 모두 ${factors.length}개예요.`],
      ),
    };
  }

  if (type === 'gcd') {
    // A common factor of 13 (as in 91 and 78) is too hard to spot by dividing in your head
    const g =
      difficulty === 'easy'
        ? randomInt(2, 6)
        : difficulty === 'medium'
          ? randomInt(4, 12)
          : pickOne([6, 7, 8, 9, 10, 11, 12, 14, 15]);
    const maxMultiplier = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 7;
    const m1 = randomInt(2, maxMultiplier);
    let m2 = randomInt(2, maxMultiplier);
    while (gcd(m1, m2) !== 1) {
      m2 = randomInt(2, maxMultiplier);
    }
    const a = g * m1;
    const b = g * m2;

    return {
      id,
      topicId: 'factors',
      subtopic: '최대공약수',
      difficulty,
      question: `두 수 ${josa(a, '과')} ${b}의 최대공약수를 구하세요.`,
      hint: `최대공약수는 두 수를 모두 나누어떨어지게 하는 수 중에서 가장 큰 수예요. 두 수를 1이 아닌 공약수로 계속 나누어 보세요.`,
      answerType: 'number',
      correctAnswer: g,
      explanations: numbered(...gcdSteps(a, b)),
    };
  }

  if (type === 'lcm') {
    const g =
      difficulty === 'easy'
        ? randomInt(2, 5)
        : difficulty === 'medium'
          ? randomInt(3, 6)
          : randomInt(4, 8);
    const m1 = pickOne([2, 3, 4]);
    const m2 = m1 === 2 ? pickOne([3, 5]) : m1 === 3 ? pickOne([2, 4, 5]) : pickOne([3, 5]);
    const a = g * m1;
    const b = g * m2;
    const ans = lcm(a, b);

    return {
      id,
      topicId: 'factors',
      subtopic: '최소공배수',
      difficulty,
      question: `두 수 ${josa(a, '과')} ${b}의 최소공배수를 구하세요.`,
      hint: `최소공배수는 두 수의 공통인 배수 중에서 가장 작은 수예요. 두 수의 배수를 차례로 써 보거나, 두 수를 공약수로 계속 나누어 보세요.`,
      answerType: 'number',
      correctAnswer: ans,
      explanations: numbered(...gcdSteps(a, b), [
        '최소공배수 구하기',
        `최대공약수에 마지막에 남은 ${josa(m1, '과')} ${josa(m2, '을')} 모두 곱하면 최소공배수예요.\n${g} × ${m1} × ${m2} = ${a} × ${m2} = ${ans}`,
      ]),
    };
  }

  if (type === 'common_factors_count') {
    // A common factor of 13 or 17 (as in 68 and 85) is too hard to spot by dividing in your head
    const common =
      difficulty === 'easy'
        ? randomInt(2, 8)
        : difficulty === 'medium'
          ? randomInt(4, 12)
          : pickOne([10, 11, 12, 14, 15, 16, 18]);
    const [m1, m2] = pickOne([
      [2, 3],
      [3, 4],
      [2, 5],
      [3, 5],
      [4, 5],
    ]);
    const a = common * m1;
    const b = common * m2;
    const commonFactors = getFactors(common);

    return {
      id,
      topicId: 'factors',
      subtopic: '공약수 찾기',
      difficulty,
      question: `두 수 ${josa(a, '과')} ${b}의 공약수는 모두 몇 개인가요?`,
      hint: `두 수의 공약수는 최대공약수의 약수와 같아요. 최대공약수를 먼저 구해 보세요!`,
      answerType: 'number',
      correctAnswer: commonFactors.length,
      explanations: numbered(...gcdSteps(a, b), [
        '공약수 세기',
        `두 수의 공약수는 최대공약수 ${common}의 약수와 같아요.\n${common}의 약수: ${commonFactors.join(', ')}\n공약수는 모두 ${commonFactors.length}개예요.`,
      ]),
    };
  }

  if (type === 'nth_multiple') {
    const k =
      difficulty === 'easy'
        ? randomInt(2, 5)
        : difficulty === 'medium'
          ? randomInt(3, 9)
          : randomInt(6, 12);
    const n = difficulty === 'easy' ? randomInt(3, 6) : randomInt(4, 9);

    return {
      id,
      topicId: 'factors',
      subtopic: '배수 찾기',
      difficulty,
      question: `${k}의 배수를 작은 수부터 차례로 쓸 때, ${n}번째 수는 무엇인가요?`,
      hint: `${k}의 배수는 ${k} × 1, ${k} × 2, ${k} × 3, ... 이에요.`,
      answerType: 'number',
      correctAnswer: k * n,
      explanations: numbered(
        [
          '배수를 차례로 쓰기',
          `${k}의 배수는 ${josa(k, '을')} 1배, 2배, 3배, ... 한 수예요.\n${k}, ${k * 2}, ${k * 3}, ...`,
        ],
        [
          '몇 번째인지 곱하기',
          `${n}번째 수는 ${josa(k, '을')} ${n}배 한 수예요.\n${k} × ${n} = ${k * n}`,
        ],
      ),
    };
  }

  if (type === 'multiples_between') {
    const k =
      difficulty === 'easy'
        ? randomInt(3, 5)
        : difficulty === 'medium'
          ? randomInt(4, 9)
          : randomInt(6, 12);
    const from = randomInt(10, 30);
    const to = Math.min(100, from + k * randomInt(3, 7));
    const first = Math.ceil(from / k) * k;
    const multiples: number[] = [];
    for (let m = first; m <= to; m += k) multiples.push(m);

    return {
      id,
      topicId: 'factors',
      subtopic: '범위 안의 배수',
      difficulty,
      question: `${from}부터 ${to}까지의 자연수 중에서 ${k}의 배수는 모두 몇 개인가요?`,
      hint: `${from}부터 차례로 살펴보며 처음 나오는 ${k}의 배수를 찾아보세요. 그다음에는 ${k}씩 더해 가며 ${to}까지 세면 돼요.`,
      answerType: 'number',
      correctAnswer: multiples.length,
      explanations: numbered(
        [
          '첫 번째 배수 찾기',
          `${from}부터 차례로 살펴보며 ${k}의 배수를 찾아요.\n처음 나오는 배수는 ${k} × ${first / k} = ${first}${copula(first)}.`,
        ],
        [
          `${k}씩 더하며 세기`,
          `${first}에서 ${k}씩 더해 가며 ${to}까지 써요.\n${multiples.join(', ')}\n모두 ${multiples.length}개예요.`,
        ],
      ),
    };
  }

  if (type === 'gcd_lcm_other') {
    const g = difficulty === 'easy' ? randomInt(2, 3) : randomInt(2, 5);
    const pairs =
      difficulty === 'hard'
        ? [
            [3, 7],
            [4, 7],
            [5, 6],
            [3, 8],
            [5, 7],
          ]
        : [
            [2, 3],
            [2, 5],
            [3, 4],
            [3, 5],
            [4, 5],
          ];
    const [m1, m2] = Math.random() < 0.5 ? pickOne(pairs) : [...pickOne(pairs)].reverse();
    const a = g * m1;
    const b = g * m2;
    const l = g * m1 * m2;

    return {
      id,
      topicId: 'factors',
      subtopic: '최대공약수와 최소공배수의 관계',
      difficulty,
      question: `두 수의 최대공약수는 ${g}, 최소공배수는 ${l}입니다. 한 수가 ${a}일 때, 다른 한 수는 얼마인가요?`,
      hint: `두 수를 최대공약수로 나눈 몫을 생각해 보세요. 최소공배수는 최대공약수에 두 몫을 모두 곱한 수예요. 먼저 ${josa(a, '을')} ${josa(g, '으로')} 나누어 보세요.`,
      answerType: 'number',
      correctAnswer: b,
      explanations: numbered(
        [
          '아는 수를 최대공약수로 나누기',
          `아는 수 ${josa(a, '을')} 최대공약수 ${josa(g, '으로')} 나눠요.\n${a} ÷ ${g} = ${m1}\n아는 수의 몫은 ${m1}${copula(m1)}.`,
        ],
        [
          '최소공배수를 곱셈식으로 쓰기',
          `최소공배수는 최대공약수, 아는 수의 몫, 다른 수의 몫을 모두 곱한 수예요.\n다른 수의 몫을 □라고 하면 ${l} = ${g} × ${m1} × □`,
        ],
        [
          '□ 구하기',
          `${josa(l, '을')} ${josa(g, '으로')} 나누고, 다시 ${josa(m1, '으로')} 나눠요.\n${l} ÷ ${g} = ${l / g}\n${l / g} ÷ ${m1} = ${m2}\n그래서 □는 ${m2}${copula(m2)}.`,
        ],
        [
          '다른 한 수 구하기',
          `다른 한 수는 최대공약수 ${g}에 몫 ${josa(m2, '을')} 곱한 수예요.\n${g} × ${m2} = ${b}`,
        ],
      ),
    };
  }

  if (type === 'factor_multiple_relation') {
    // The answer is the number of factors of k, so each list mixes k with different counts
    const a =
      difficulty === 'easy'
        ? randomInt(2, 4)
        : difficulty === 'medium'
          ? randomInt(2, 5)
          : randomInt(3, 5);
    const k = pickOne(
      difficulty === 'easy'
        ? [3, 4, 5, 6, 9]
        : difficulty === 'medium'
          ? [6, 8, 9, 12, 16]
          : [8, 12, 16, 18, 20],
    );
    const b = a * k;
    const factors = getFactors(b);
    const pairs = factors.filter((f) => f * f <= b).map((f) => `${f} × ${b / f}`);
    const candidates = factors.filter((f) => f % a === 0);

    return {
      id,
      topicId: 'factors',
      subtopic: '약수와 배수의 관계',
      difficulty,
      question: `어떤 수는 ${a}의 배수이면서 ${b}의 약수입니다. 어떤 수가 될 수 있는 수는 모두 몇 개인가요?`,
      hint: `${b}의 약수를 모두 쓴 다음, 그중에서 ${a}의 배수만 골라 보세요.`,
      answerType: 'number',
      correctAnswer: candidates.length,
      explanations: numbered(
        [
          `${b}의 약수 모두 쓰기`,
          `곱해서 ${josa(b, '이')} 되는 두 수를 찾으면 약수를 모두 알 수 있어요.\n${pairs.join(', ')}\n${b}의 약수: ${factors.join(', ')}`,
        ],
        [
          `${a}의 배수 고르기`,
          `약수 중에서 ${josa(a, '으로')} 나누어떨어지는 수만 골라요.\n${candidates.join(', ')}\n어떤 수가 될 수 있는 수는 모두 ${candidates.length}개예요.`,
        ],
      ),
    };
  }

  if (type === 'divisor_with_remainders') {
    const g =
      difficulty === 'easy'
        ? randomInt(3, 6)
        : difficulty === 'medium'
          ? randomInt(4, 9)
          : randomInt(6, 12);
    const maxMultiplier = difficulty === 'easy' ? 4 : 5;
    const m1 = randomInt(2, maxMultiplier);
    let m2 = randomInt(2, maxMultiplier);
    while (gcd(m1, m2) !== 1) m2 = randomInt(2, maxMultiplier);
    // Remainders stay below the divisor; only hard uses two different ones
    const r1 = randomInt(1, g - 1);
    const r2 = difficulty === 'hard' ? randomInt(1, g - 1) : r1;
    const a = g * m1 + r1;
    const b = g * m2 + r2;

    return {
      id,
      topicId: 'factors',
      subtopic: '나누는 수 구하기',
      difficulty,
      question: `어떤 수로 ${josa(a, '을')} 나누면 ${josa(r1, '이')} 남고, ${josa(b, '을')} 나누면 ${josa(r2, '이')} 남습니다. 어떤 수가 될 수 있는 수 중에서 가장 큰 수는 얼마인가요?`,
      hint: `${a}에서 나머지 ${josa(r1, '을')} 빼면 어떤 수로 나누어떨어져요. ${b}에서도 나머지를 뺀 다음, 두 수를 모두 나누어떨어지게 하는 수를 생각해 보세요.`,
      answerType: 'number',
      correctAnswer: g,
      explanations: numbered(
        [
          '나머지를 빼서 나누어떨어지는 수 만들기',
          `나머지만큼 빼면 어떤 수로 나누어떨어져요.\n${a} - ${r1} = ${a - r1}\n${b} - ${r2} = ${b - r2}\n그래서 어떤 수는 ${josa(a - r1, '과')} ${b - r2}의 공약수예요.`,
        ],
        ...gcdSteps(a - r1, b - r2),
        [
          '나머지보다 큰지 확인하기',
          `나누는 수는 나머지보다 커야 해요.\n${josa(g, '은')} 나머지 ${r1 === r2 ? r1 : `${r1}, ${r2}`}보다 크니까 가장 큰 어떤 수는 ${g}${copula(g)}.`,
        ],
      ),
    };
  }

  if (type === 'dividend_with_remainder') {
    // Two-digit answers only, so the remainder itself (a one-digit number) is never the smallest answer
    const max = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 9 : 12;
    let [a, b] = pickLcmPair(max, 90);
    let r = randomInt(1, Math.min(a, b, 10) - 1);
    while (lcm(a, b) + r < 10 || lcm(a, b) + r > 99) {
      [a, b] = pickLcmPair(max, 90);
      r = randomInt(1, Math.min(a, b, 10) - 1);
    }
    const l = lcm(a, b);

    return {
      id,
      topicId: 'factors',
      subtopic: '나누어지는 수 구하기',
      difficulty,
      question: `어떤 수를 ${josa(a, '으로')} 나누어도 ${josa(b, '으로')} 나누어도 나머지가 ${r}입니다. 어떤 수가 될 수 있는 두 자리 수 중에서 가장 작은 수는 얼마인가요?`,
      hint: `어떤 수에서 나머지 ${josa(r, '을')} 빼면 ${josa(a, '으로')}도 ${josa(b, '으로')}도 나누어떨어져요. 그런 수는 ${josa(a, '과')} ${b}의 공배수예요.`,
      answerType: 'number',
      correctAnswer: l + r,
      explanations: numbered(
        [
          '나머지를 뺀 수 생각하기',
          `어떤 수에서 나머지 ${josa(r, '을')} 빼면 ${josa(a, '으로')}도 ${josa(b, '으로')}도 나누어떨어져요.\n그래서 어떤 수는 ${josa(a, '과')} ${b}의 공배수에 ${josa(r, '을')} 더한 수예요.`,
        ],
        ['최소공배수 구하기', lcmByListing(a, b)],
        [
          '어떤 수가 될 수 있는 수 쓰기',
          `공배수 ${l}, ${l * 2}, ...에 ${josa(r, '을')} 더해요.\n${l} + ${r} = ${l + r}, ${l * 2} + ${r} = ${l * 2 + r}, ...`,
        ],
        [
          '가장 작은 두 자리 수 고르기',
          `이 중에서 가장 작은 두 자리 수는 ${l + r}${copula(l + r)}.`,
        ],
      ),
    };
  }

  // Word Problem
  const g =
    difficulty === 'easy'
      ? randomInt(2, 6)
      : difficulty === 'medium'
        ? randomInt(4, 10)
        : randomInt(6, 12);
  const m1 = randomInt(2, difficulty === 'hard' ? 7 : 4);
  let m2 = randomInt(3, difficulty === 'hard' ? 8 : 5);
  while (gcd(m1, m2) !== 1) {
    m2 = randomInt(3, difficulty === 'hard' ? 8 : 5);
  }
  const candies = g * m1;
  const chocolates = g * m2;
  return {
    id,
    topicId: 'factors',
    subtopic: '실생활 활용 (문장제)',
    difficulty,
    context: '사이좋은 간식 나누기',
    question: `${KID_CALL}가 사탕 ${candies}개와 초콜릿 ${chocolates}개를 남김없이 가능한 한 많은 친구들에게 똑같이 나누어 주려고 합니다. 최대 몇 명의 친구들에게 나누어 줄 수 있을까요?`,
    hint: `사탕도 초콜릿도 남김없이 똑같이 나누려면 친구 수로 두 수가 모두 나누어떨어져야 해요. 그런 수 중에서 가장 큰 수를 찾아보세요.`,
    answerType: 'number',
    correctAnswer: g,
    explanations: numbered(
      [
        '무엇을 구하는지 알아보기',
        `남김없이 똑같이 나누려면 친구 수로 ${candies}도 ${chocolates}도 나누어떨어져야 해요.\n그래서 친구 수는 ${josa(candies, '과')} ${chocolates}의 공약수예요.\n가장 많은 친구 수는 최대공약수예요.`,
      ],
      ...gcdSteps(candies, chocolates),
      [
        '답 확인하기',
        `최대 ${g}명에게 한 명당 사탕 ${m1}개, 초콜릿 ${m2}개씩 나누어 줄 수 있어요.`,
      ],
    ),
  };
}
