import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, gcd, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';
import { OVER_ONE } from './fractions';

type Visual = Extract<ProblemVisual, { kind: 'fraction-bars' }>;
type Op = '+' | '-';
type Ask = 'value' | 'whole' | 'numerator';
type Body = Omit<Problem, 'id' | 'topicId' | 'difficulty'>;

// Every amount is counted in cells of 1/den, so 2와 3/5 is 13 cells when den is 5

// "3/5", "2와 3/5" or "2"
export function mixedText(cells: number, den: number): string {
  const [whole, rest] = [Math.floor(cells / den), cells % den];
  if (rest === 0) return `${whole}`;
  return whole === 0 ? `${rest}/${den}` : `${josa(whole, '과')} ${rest}/${den}`;
}

// Bars filled from the left, with the added cells right after and the crossed ones at the end
export function fractionBars(
  den: number,
  filled: number,
  { more = 0, crossed = 0 }: { more?: number; crossed?: number } = {},
): Visual {
  const inBar = (i: number, from: number, to: number) =>
    Math.max(0, Math.min(to, (i + 1) * den) - Math.max(from, i * den));
  return {
    kind: 'fraction-bars',
    den,
    bars: Array.from({ length: Math.ceil((filled + more) / den) }, (_, i) => ({
      filled: inBar(i, 0, filled),
      ...(more > 0 && { more: inBar(i, filled, filled + more) }),
      ...(crossed > 0 && { crossed: inBar(i, filled - crossed, filled) }),
    })),
  };
}

// 약분 comes in grade 5, so a result is a whole number or a fraction that is already in lowest terms
const isFraction = (cells: number, den: number) => cells > 0 && gcd(cells, den) === 1;
// Dropping the fractions that need 약분 leaves too many whole numbers, so most of those are drawn again
const isPlain = (cells: number, den: number) =>
  isFraction(cells, den) || (cells > 0 && cells % den === 0 && Math.random() < 0.25);

// Draws the numbers again until they fit
function draw<T>(make: () => T, fits: (numbers: T) => boolean): T {
  let numbers = make();
  while (!fits(numbers)) numbers = make();
  return numbers;
}

const answerOf = (cells: number, den: number): Pick<Problem, 'answerType' | 'correctAnswer'> =>
  cells % den === 0
    ? { answerType: 'number', correctAnswer: cells / den }
    : { answerType: 'fraction', correctAnswer: { num: cells, den } };

// The answer box takes no mixed number. A whole number has a box of its own and needs no note.
const note = (cells: number, den: number) => (cells % den === 0 ? '' : ` ${OVER_ONE}`);

// A result over 1 is shown both ways, as fractions are calculated: "13/5 = 2와 3/5"
const fractionFirst = (cells: number, den: number) =>
  `${cells}/${den}${cells < den ? '' : ` = ${mixedText(cells, den)}`}`;

// The answer as it is typed: a whole number, or a fraction that stays improper over 1
const typed = (cells: number, den: number) =>
  cells % den === 0 ? `${cells / den}` : `${cells}/${den}`;

// Why 2와 7/8 is 23/8: each whole is 8/8, so the wholes are counted in cells first
const toImproper = (cells: number, den: number) => {
  const [whole, rest] = [Math.floor(cells / den), cells % den];
  const wholes = `${whole * den}/${den}`;
  return `${
    whole === 1
      ? `자연수 1은 ${josa(wholes, '과')} 같아요.`
      : `자연수 ${josa(whole, '은')} ${josa(`${den}/${den}`, '이')} ${whole}개라서 ${wholes}${copula(wholes)}.`
  }\n${mixedText(cells, den)} = ${wholes} + ${rest}/${den} = ${cells}/${den}`;
};

const compute = (a: number, op: Op, b: number) => (op === '+' ? a + b : a - b);
// josa reads one fraction at a time, so a particle after the expression goes by its last number
const expression = (
  a: number,
  op: Op,
  b: number,
  den: number,
  particle?: Parameters<typeof josa>[1],
) => {
  const last = mixedText(b, den);
  return `${mixedText(a, den)} ${op} ${particle ? josa(last, particle) : last}`;
};
// One calculation on one line, with its regrouping in the middle:
// "3과 1/5 - 2/5 = 2와 6/5 - 2/5 = 2와 4/5"
function worked(a: number, op: Op, b: number, den: number): string {
  const [w1, n1, w2, n2] = [Math.floor(a / den), a % den, Math.floor(b / den), b % den];
  const mixed = (whole: number, cells: number) =>
    whole > 0 ? `${josa(whole, '과')} ${cells}/${den}` : `${cells}/${den}`;
  const middle =
    op === '+' && n1 + n2 >= den
      ? ` = ${mixed(w1 + w2, n1 + n2)}`
      : op === '-' && n1 < n2
        ? ` = ${mixed(w1 - 1, n1 + den)} - ${mixedText(b, den)}`
        : '';
  return `${expression(a, op, b, den)}${middle} = ${mixedText(compute(a, op, b), den)}`;
}

// The steps of a + b or a - b. `last` is one more line for the final step, and `mixed` stops at the
// mixed number for a question that asks for a part of it.
function calculation(
  a: number,
  op: Op,
  b: number,
  den: number,
  { last, mixed = false }: { last?: string; mixed?: boolean } = {},
): Step[] {
  const result = compute(a, op, b);
  const [w1, n1, w2, n2] = [Math.floor(a / den), a % den, Math.floor(b / den), b % den];
  const verb = op === '+' ? '더하' : '빼';
  const list: Step[] = [];
  // One more line for the step before
  const add = (line: string) => {
    const [title, content] = list[list.length - 1];
    list[list.length - 1] = [title, `${content}\n${line}`];
  };

  if (a < den && b < den) {
    list.push(
      [
        `분자끼리 ${verb}기`,
        `분모가 같으니까 분자끼리 ${verb}면 ${a} ${op} ${b} = ${result}${copula(result)}.`,
      ],
      ['분모는 그대로 쓰기', `${a}/${den} ${op} ${b}/${den} = ${fractionFirst(result, den)}`],
    );
  } else {
    // Too few cells to take from, so one of the wholes is cut into den cells
    const cut = op === '-' && n1 < n2;
    const wholeLeft = cut ? w1 - 1 : w1;
    const cells = cut ? n1 + den : n1;
    const whole = compute(wholeLeft, op, w2);
    const part = compute(cells, op, n2);
    const one = `${den}/${den}`;
    const opened = `${wholeLeft > 0 ? `${josa(wholeLeft, '과')} ` : ''}${cells}/${den}`;
    const total = mixedText(result, den);
    if (cut) {
      list.push([
        '1을 분수로 바꾸기',
        a === den
          ? `1은 ${josa(one, '과')} 같아요.`
          : n1 > 0
            ? `${n1}/${den}에서 ${josa(`${n2}/${den}`, '을')} 뺄 수 없어요.\n자연수 ${w1}에서 1을 꺼내 ${josa(one, '으로')} 바꾸어요.\n${one} + ${n1}/${den} = ${cells}/${den}\n그래서 ${josa(mixedText(a, den), '은')} ${josa(opened, '과')} 같아요.`
            : `${w1}에서 1을 꺼내 ${josa(one, '으로')} 바꾸어요.\n${josa(w1, '은')} ${josa(opened, '과')} 같아요.`,
      ]);
    }
    const parts = `${cells}/${den} ${op} ${n2}/${den} = ${part === 0 ? '0' : `${part}/${den}`}`;
    list.push(
      w2 > 0
        ? [
            `자연수끼리, 분수끼리 ${verb}기`,
            `자연수끼리: ${wholeLeft} ${op} ${w2} = ${whole}\n분수끼리: ${parts}`,
          ]
        : [`분수끼리 ${verb}기`, parts],
    );
    if (whole === 0) {
      if (w2 > 0) add(`자연수 부분이 남지 않아서 ${part}/${den}${copula(`${part}/${den}`)}.`);
    } else if (w2 === 0 && part > 0 && part < den) {
      // The wholes were not touched
      add(`남은 자연수 ${josa(whole, '과')} 합치면 ${total}${copula(total)}.`);
    } else {
      const carried = mixedText(part, den);
      list.push([
        '자연수와 분수 합치기',
        part === 0
          ? `분수 부분이 남지 않아서 ${whole}${copula(whole)}.`
          : part === den
            ? `${josa(one, '은')} 1이에요.\n${whole} + 1 = ${total}`
            : part > den
              ? `${josa(one, '이')} 1이니까 ${josa(`${part}/${den}`, '은')} ${carried}${copula(carried)}.\n${whole} + ${carried} = ${total}`
              : `${whole} + ${part}/${den} = ${total}`,
      ]);
    }
    if (!mixed && result > den && result % den > 0) {
      list.push(['가분수로 나타내기', toImproper(result, den)]);
    }
  }
  if (last) add(last);
  return list;
}

// "a + b는 얼마인가요?", or only the whole part or the numerator of the result as a mixed number
function calculationProblem(
  a: number,
  op: Op,
  b: number,
  den: number,
  asks: Ask[] = ['value'],
): Pick<Body, 'question' | 'answerType' | 'correctAnswer' | 'explanations'> {
  const result = compute(a, op, b);
  const ask = result > den && result % den > 0 ? pickOne(asks) : 'value';
  if (ask === 'value') {
    return {
      // Two proper fractions stay below 1 unless they add up past it
      question: `${expression(a, op, b, den, '은')} 얼마인가요?${a <= den && result < den ? '' : note(result, den)}`,
      ...answerOf(result, den),
      explanations: steps(...calculation(a, op, b, den)),
    };
  }
  const name = ask === 'whole' ? '자연수 부분' : '분자';
  const answer = ask === 'whole' ? Math.floor(result / den) : result % den;
  return {
    question: `${expression(a, op, b, den, '을')} 계산하여 대분수로 나타내면 ${josa(name, '은')} 얼마인가요?`,
    answerType: 'number',
    correctAnswer: answer,
    explanations: steps(
      ...calculation(a, op, b, den, {
        mixed: true,
        last: `대분수 ${mixedText(result, den)}의 ${josa(name, '은')} ${answer}${copula(answer)}.`,
      }),
    ),
  };
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const numerator = (den: number) => randomInt(1, den - 1);

const KEEP_DENOMINATOR = '분모는 한 칸의 크기를 나타내요. 분모는 그대로 두고 분자끼리 계산해요.';
const CUT_ONE = '분수끼리 뺄 수 없으면 자연수에서 1만큼을 분모와 분자가 같은 분수로 바꾸어요.';

// Pairs used by more than one type, each with a result that needs no 약분
const properSum = (dens: number[], overOne: boolean) =>
  draw(
    () => {
      const den = pickOne(dens);
      return { den, a: numerator(den), b: numerator(den) };
    },
    ({ den, a, b }) => isPlain(a + b, den) && (overOne ? a + b > den : a + b <= den),
  );
const properDifference = (dens: number[]) =>
  draw(
    () => {
      const den = pickOne(dens);
      return { den, a: numerator(den), b: numerator(den) };
    },
    // 4/5 - 2/5 has its answer in the question already
    ({ den, a, b }) => isFraction(a - b, den) && a - b !== b,
  );
const naturalMinusProper = (dens: number[], from: number, to: number) =>
  draw(
    () => {
      const den = pickOne(dens);
      return { den, a: randomInt(from, to) * den, b: numerator(den) };
    },
    ({ den, a, b }) => isPlain(a - b, den),
  );
// Two mixed numbers; `crossing` picks sums that pass a whole, or differences that need one cut
const mixedPair = (dens: number[], op: Op, crossing: boolean, maxWhole = 5) =>
  draw(
    () => {
      const den = pickOne(dens);
      const mixed = () => randomInt(1, maxWhole) * den + numerator(den);
      return { den, a: mixed(), b: mixed() };
    },
    ({ den, a, b }) => {
      const result = compute(a, op, b);
      const part = compute(a % den, op, b % den);
      return (
        isPlain(result, den) &&
        result < 6 * den &&
        result !== b &&
        (op === '+' ? part >= den : part < 0) === crossing &&
        // Without a cut a whole stays, so the wholes are worth subtracting
        (crossing || result > den)
      );
    },
  );

// The colored cells are one part of 1 and the empty ones the other
function splitOne(): Body {
  const { den, a } = draw(
    () => {
      const den = randomInt(4, 12);
      return { den, a: numerator(den) };
    },
    ({ den, a }) => a * 2 !== den,
  );
  return {
    subtopic: '1을 두 분수로 가르기',
    question: `1을 두 분수로 가르면 ${josa(`${a}/${den}`, '과')} □/${den}입니다. □에 알맞은 수는 얼마인가요?`,
    visual: fractionBars(den, a),
    hint: '1은 분모와 분자가 같은 분수예요. 그림에서 띠 하나가 모두 몇 칸인지 먼저 세어 보세요.',
    answerType: 'number',
    correctAnswer: den - a,
    explanations: steps(
      [
        '1을 분수로 나타내기',
        `띠 하나를 똑같이 ${den}칸으로 나누었어요.\n1은 ${josa(`${den}/${den}`, '과')} 같아요.`,
      ],
      [
        '나머지 칸 수 구하기',
        `전체 ${den}칸에서 색칠한 ${a}칸을 빼면 나머지 칸 수예요.\n${den} - ${a} = ${den - a}, □에 알맞은 수는 ${den - a}${copula(den - a)}.`,
      ],
    ),
  };
}

function joinToOne(difficulty: Difficulty): Body {
  const count = difficulty === 'easy' ? 1 : 2;
  const { den, parts, rest } = draw(
    () => {
      const den = count === 1 ? randomInt(3, 10) : randomInt(5, 12);
      const parts = Array.from({ length: count }, () => numerator(den));
      return { den, parts, rest: den - parts.reduce((s, n) => s + n, 0) };
    },
    ({ den, parts, rest }) => isFraction(rest, den) && !parts.includes(rest),
  );
  const sum = den - rest;
  const given = parts.map((n) => `${n}/${den}`);
  return {
    subtopic: '모아서 1 만들기',
    question:
      count === 1
        ? `${josa(given[0], '과')} 어떤 분수를 모았더니 1이 되었습니다. 어떤 분수는 얼마인가요?`
        : `${given[0]}, ${josa(given[1], '과')} 어떤 분수를 모두 모았더니 1이 되었습니다. 어떤 분수는 얼마인가요?`,
    visual: count === 1 ? fractionBars(den, sum) : undefined,
    hint: `1을 분모가 ${den}인 분수로 바꾸어 생각해 보세요.`,
    ...answerOf(rest, den),
    explanations: steps(
      count === 2 && [
        '아는 두 분수 모으기',
        `분모가 같으니까 분자끼리 더해요.\n${given[0]} + ${given[1]} = ${sum}/${den}`,
      ],
      [
        '1을 분수로 나타내기',
        `분모가 ${den}인 분수로 바꾸면 1은 ${josa(`${den}/${den}`, '과')} 같아요.`,
      ],
      [
        '남은 분수 구하기',
        `1에서 ${count === 2 ? '모은 분수' : '아는 분수'}를 빼요.\n${den}/${den} - ${sum}/${den} = ${rest}/${den}\n어떤 분수는 ${rest}/${den}${copula(`${rest}/${den}`)}.`,
      ],
    ),
  };
}

const FRIENDS = ['지우', '민서', '하준이', '서윤이'];

function mistake(difficulty: Difficulty): Body {
  const easy = difficulty === 'easy';
  const kind = pickOne(easy ? (['add', 'subtract'] as const) : (['add', 'natural'] as const));
  const { den, a, b } =
    kind === 'add'
      ? draw(
          () => properSum(easy ? range(3, 8) : range(4, 10), !easy),
          (n) => isFraction(n.a + n.b, n.den),
        )
      : kind === 'subtract'
        ? properDifference(range(4, 9))
        : // 4 - 1/5 is mistaken for 3/5, so the numerator is below the natural number
          draw(
            () => naturalMinusProper(range(3, 9), 2, 5),
            (n) => n.a / n.den > n.b,
          );
  const op = kind === 'add' ? '+' : '-';
  const natural = a / den;
  const wrong =
    kind === 'add'
      ? `${a + b}/${den * 2}`
      : kind === 'subtract'
        ? `${a - b}`
        : `${natural - b}/${den}`;
  const why = {
    add: `분모끼리도 더해서 ${josa(wrong, '이')} 되었어요.\n분모는 한 칸의 크기라서 더하지 않아요.`,
    subtract: `분모를 없애서 ${josa(wrong, '이')} 되었어요.\n분모는 한 칸의 크기라서 그대로 두어요.`,
    natural: `자연수 ${natural}에서 분자 ${josa(b, '을')} 바로 빼서 ${josa(wrong, '이')} 되었어요.\n1을 먼저 ${josa(`${den}/${den}`, '으로')} 바꾸어야 해요.`,
  }[kind];
  const result = compute(a, op, b);
  return {
    subtopic: '분수 계산 실수 바로잡기',
    question: `${josa(pickOne(FRIENDS), '은')} ${expression(a, op, b, den, '을')} ${josa(wrong, '으로')} 잘못 계산했습니다. 바르게 계산하면 얼마인가요?${easy ? '' : note(result, den)}`,
    visual: easy ? fractionBars(den, a, kind === 'add' ? { more: b } : { crossed: b }) : undefined,
    hint: kind === 'natural' ? CUT_ONE : KEEP_DENOMINATOR,
    ...answerOf(result, den),
    explanations: steps(['실수 찾기', why], ...calculation(a, op, b, den)),
  };
}

// Everything is read from the bars. Medium runs on into a second bar.
function picture(difficulty: Difficulty): Body {
  const easy = difficulty === 'easy';
  const isAdd = Math.random() < 0.5;
  const { den, a, b } = draw(
    () => {
      const den = easy ? randomInt(3, 10) : randomInt(3, 8);
      return { den, a: randomInt(1, easy ? den : den * 2 - 1), b: numerator(den) };
    },
    ({ den, a, b }) =>
      isFraction(isAdd ? a + b : a - b, den) &&
      (easy ? a + (isAdd ? b : 0) <= den : isAdd ? a < den && a + b > den : a > den),
  );
  const result = isAdd ? a + b : a - b;
  return {
    subtopic: '띠 그림을 보고 계산하기',
    question: `띠 하나의 크기는 1입니다. ${
      isAdd
        ? '파란색 부분과 노란색 부분을 더하면 얼마인가요?'
        : '×표를 한 부분을 빼고 남은 파란색 부분은 얼마인가요?'
    }${easy ? '' : note(result, den)}`,
    visual: fractionBars(den, a, isAdd ? { more: b } : { crossed: b }),
    hint: '띠 하나를 몇 칸으로 나누었는지 먼저 세어 보세요. 그 수가 분모예요.',
    ...answerOf(result, den),
    explanations: steps(
      [
        '한 칸의 크기 알아보기',
        `띠 하나를 똑같이 ${den}칸으로 나누었으니까 한 칸은 1/${den}이에요.`,
      ],
      [
        '칸 수 세기',
        isAdd
          ? `파란색 ${a}칸과 노란색 ${b}칸을 더하면 ${a} + ${b} = ${result}칸이에요.`
          : `색칠한 ${a}칸에서 ×표를 한 ${b}칸을 빼면 ${a} - ${b} = ${result}칸이에요.`,
      ],
      [
        '분수로 나타내기',
        `1/${den}이 ${result}개라서 ${fractionFirst(result, den)}${copula(mixedText(result, den))}.`,
      ],
    ),
  };
}

// One calculation behind a short story
function story(difficulty: Difficulty): Body {
  const m = (cells: number, den: number) => mixedText(cells, den);
  const build = (
    numbers: { den: number; a: number; b: number },
    op: Op,
    context: string,
    tell: (a: string, b: string) => string,
    hint: string,
    // Why this operation, and the answer said with its unit
    why: string,
    said: (answer: string) => string,
  ): Body => {
    const { den, a, b } = numbers;
    const result = compute(a, op, b);
    return {
      subtopic: '분수의 덧셈과 뺄셈 활용',
      context,
      question: `${tell(m(a, den), m(b, den))}${difficulty === 'easy' ? '' : note(result, den)}`,
      hint,
      ...answerOf(result, den),
      explanations: steps(
        ['식 세우기', `${why}\n식: ${expression(a, op, b, den)}`],
        ...calculation(a, op, b, den, { last: said(typed(result, den)) }),
      ),
    };
  };
  const TOGETHER = '모두 합한 양은 두 분수를 더해서 구해요. 분모는 그대로 두고 분자끼리 더해요.';
  const LEFT_OVER = '남은 양은 처음 양에서 쓴 양을 빼서 구해요.';

  if (difficulty === 'easy') {
    return pickOne([
      () =>
        build(
          properSum(range(3, 9), false),
          '+',
          '리본 잇기',
          (a, b) =>
            `빨간색 리본 ${a}m와 파란색 리본 ${b}m를 겹치지 않게 이었습니다. 이은 리본의 길이는 몇 m인가요?`,
          TOGETHER,
          '겹치지 않게 이었으니까 두 리본의 길이를 더해요.',
          (answer) => `이은 리본의 길이는 ${answer}m예요.`,
        ),
      () =>
        build(
          properDifference(range(4, 9)),
          '-',
          '우유 마시기',
          (a, b) => `우유 ${a}L 중에서 ${b}L를 마셨습니다. 남은 우유는 몇 L인가요?`,
          LEFT_OVER,
          '남은 우유는 처음 양에서 마신 양을 빼서 구해요.',
          (answer) => `남은 우유는 ${answer}L예요.`,
        ),
      () =>
        build(
          naturalMinusProper(range(4, 10), 1, 1),
          '-',
          '피자 나누어 먹기',
          (_, b) => `피자 한 판의 ${josa(b, '을')} 먹었습니다. 남은 피자는 한 판의 얼마인가요?`,
          '피자 한 판은 1이에요. 1을 분모와 분자가 같은 분수로 바꾸어 빼 보세요.',
          '피자 한 판은 1이에요. 1에서 먹은 양을 빼요.',
          (answer) => `남은 피자는 한 판의 ${answer}${copula(answer)}.`,
        ),
    ])();
  }
  return pickOne([
    () =>
      build(
        properSum(range(4, 10), true),
        '+',
        '빵 만들기',
        (a, b) => `밀가루 ${a}kg과 쌀가루 ${b}kg을 섞었습니다. 섞은 가루는 모두 몇 kg인가요?`,
        TOGETHER,
        '섞은 가루의 양은 두 가루의 양을 더해서 구해요.',
        (answer) => `섞은 가루는 모두 ${answer}kg이에요.`,
      ),
    () =>
      build(
        naturalMinusProper(range(3, 10), 2, 5),
        '-',
        '끈 자르기',
        (a, b) => `길이가 ${a}m인 끈에서 ${b}m를 잘라 썼습니다. 남은 끈은 몇 m인가요?`,
        LEFT_OVER,
        '남은 끈의 길이는 처음 길이에서 잘라 쓴 길이를 빼서 구해요.',
        (answer) => `남은 끈은 ${answer}m예요.`,
      ),
    () =>
      build(
        mixedPair(range(4, 9), '-', false),
        '-',
        '무게 비교',
        (a, b) => `수박은 ${a}kg이고 멜론은 ${b}kg입니다. 수박은 멜론보다 몇 kg 더 무거운가요?`,
        '무거운 쪽에서 가벼운 쪽을 빼요. 자연수는 자연수끼리, 분수는 분수끼리 빼 보세요.',
        '수박의 무게에서 멜론의 무게를 빼면 차이를 알 수 있어요.',
        (answer) => `수박은 멜론보다 ${answer}kg 더 무거워요.`,
      ),
  ])();
}

// Two calculations one after the other
function longStory(): Body {
  const kind = pickOne(['left', 'tape', 'walk'] as const);
  const { den, x, y, z, result } = draw(
    () => {
      const den = randomInt(4, 9);
      const mixed = (from: number, to: number) => randomInt(from, to) * den + numerator(den);
      if (kind === 'left') {
        const [x, y, z] = [mixed(1, 2), mixed(0, 1), randomInt(3, 5) * den];
        return { den, x, y, z, result: z - x - y };
      }
      const z = numerator(den);
      if (kind === 'tape') {
        const [x, y] = [mixed(1, 2), mixed(1, 2)];
        return { den, x, y, z, result: x + y - z };
      }
      const x = mixed(1, 2);
      return { den, x, y: x + z, z, result: x * 2 + z };
    },
    ({ den, x, y, z, result }) =>
      isFraction(result, den) && result < 6 * den && ![x, y, z].includes(result),
  );
  const [xt, yt, zt] = [x, y, z].map((cells) => mixedText(cells, den));
  const stories: Record<
    typeof kind,
    { context: string; question: string; hint: string; first: Step; second: Step; said: string }
  > = {
    left: {
      context: '물 쓰기',
      question: `물이 ${zt}L 있습니다. 어제 ${xt}L를 쓰고 오늘 ${yt}L를 썼습니다. 남은 물은 몇 L인가요?`,
      hint: '이틀 동안 쓴 물이 모두 몇 L인지 먼저 구해 보세요.',
      first: [
        '이틀 동안 쓴 물 구하기',
        `어제 쓴 물과 오늘 쓴 물을 더해요.\n${worked(x, '+', y, den)}`,
      ],
      second: [
        '남은 물 구하기',
        `처음 물에서 이틀 동안 쓴 물을 빼요.\n${worked(z, '-', x + y, den)}`,
      ],
      said: `남은 물은 ${typed(result, den)}L예요.`,
    },
    tape: {
      context: '색 테이프 잇기',
      question: `길이가 ${xt}m, ${yt}m인 색 테이프 두 장을 ${zt}m만큼 겹쳐서 이어 붙였습니다. 이어 붙인 색 테이프의 전체 길이는 몇 m인가요?`,
      hint: '겹친 부분은 두 번 더해졌으니까 두 길이의 합에서 한 번 빼요.',
      first: [
        '두 길이의 합 구하기',
        `먼저 두 색 테이프의 길이를 더해요.\n${worked(x, '+', y, den)}`,
      ],
      second: [
        '겹친 길이 빼기',
        `겹친 부분은 두 번 더했으니까 한 번 빼요.\n${worked(x + y, '-', z, den)}`,
      ],
      said: `이어 붙인 색 테이프의 전체 길이는 ${typed(result, den)}m예요.`,
    },
    walk: {
      context: '걸은 거리',
      question: `${KID_CALL}는 어제 ${xt}km를 걸었고, 오늘은 어제보다 ${zt}km를 더 걸었습니다. 이틀 동안 걸은 거리는 모두 몇 km인가요?`,
      hint: '오늘 걸은 거리를 먼저 구한 다음 어제 걸은 거리와 더해요.',
      first: [
        '오늘 걸은 거리 구하기',
        `오늘 걸은 거리는 어제보다 ${zt}km 더 길어요.\n${worked(x, '+', z, den)}`,
      ],
      second: [
        '이틀 동안 걸은 거리 구하기',
        `어제 걸은 거리와 오늘 걸은 거리를 더해요.\n${worked(x, '+', y, den)}`,
      ],
      said: `이틀 동안 걸은 거리는 모두 ${typed(result, den)}km예요.`,
    },
  };
  const { context, question, hint, first, second, said } = stories[kind];
  return {
    subtopic: '분수의 덧셈과 뺄셈 활용',
    context,
    question: question + note(result, den),
    hint,
    ...answerOf(result, den),
    explanations: steps(
      first,
      result > den ? second : [second[0], `${second[1]}\n${said}`],
      result > den && ['가분수로 나타내기', `${toImproper(result, den)}\n${said}`],
    ),
  };
}

function mixedAndImproper(): Body {
  const op = pickOne<Op>(['+', '-']);
  const { den, a, b } = draw(
    () => {
      const den = randomInt(3, 9);
      return {
        den,
        a: randomInt(1, 4) * den + numerator(den),
        b: randomInt(1, 2) * den + numerator(den),
      };
    },
    ({ den, a, b }) => {
      const result = compute(a, op, b);
      return isPlain(result, den) && result < 6 * den && result !== b;
    },
  );
  const result = compute(a, op, b);
  const verb = op === '+' ? '더하' : '빼';
  return {
    subtopic: '대분수와 가분수의 계산',
    question: `${mixedText(a, den)} ${op} ${josa(`${b}/${den}`, '은')} 얼마인가요?${note(result, den)}`,
    hint: '대분수를 가분수로 바꾸면 분자끼리 계산할 수 있어요.',
    ...answerOf(result, den),
    explanations: steps(
      ['대분수를 가분수로 바꾸기', toImproper(a, den)],
      [
        `분자끼리 ${verb}기`,
        `분모가 같으니까 분자끼리 ${verb === '빼' ? '빼요' : '더해요'}.\n${a}/${den} ${op} ${b}/${den} = ${fractionFirst(result, den)}`,
      ],
    ),
  };
}

function blank(): Body {
  const kind = pickOne(['add', 'take', 'taken from'] as const);
  // □ - b = r is solved by adding, the other two by subtracting
  const op: Op = kind === 'taken from' ? '+' : '-';
  const { den, a, b } = draw(
    () => mixedPair(range(4, 9), op, true, op === '+' ? 3 : 5),
    (n) => compute(n.a, op, n.b) !== n.a,
  );
  const result = compute(a, op, b);
  const [at, bt] = [mixedText(a, den), mixedText(b, den)];
  const shown = {
    add: `□ + ${bt} = ${at}`,
    take: `${at} - □ = ${bt}`,
    'taken from': `□ - ${bt} = ${at}`,
  }[kind];
  // The same question with small whole numbers, and why the other operation finds □
  const [alike, why] = {
    add: ['□ + 2 = 5이면 □ = 5 - 2예요.', '합에서 더한 수를 빼면 □가 나와요.'],
    take: ['5 - □ = 2이면 □ = 5 - 2예요.', '처음 수에서 남은 수를 빼면 뺀 수 □가 나와요.'],
    'taken from': [
      '□ - 2 = 3이면 □ = 3 + 2예요.',
      '남은 수에 뺀 수를 다시 더하면 처음 수 □가 나와요.',
    ],
  }[kind];
  return {
    subtopic: '□ 안에 알맞은 분수 구하기',
    question: `${shown}입니다. □에 알맞은 수는 얼마인가요?${note(result, den)}`,
    hint: `${alike} 같은 방법으로 □를 구하는 식을 먼저 세워 보세요.`,
    ...answerOf(result, den),
    explanations: steps(
      ['□를 구하는 식 세우기', `${why}\n□ = ${expression(a, op, b, den)}`],
      ...calculation(a, op, b, den, {
        last: `□에 알맞은 수는 ${typed(result, den)}${copula(typed(result, den))}.`,
      }),
    ),
  };
}

function wrongOperation(): Body {
  // The operation that was meant. It also undoes the mistake, which was the opposite one.
  const op = pickOne<Op>(['+', '-']);
  const { den, b, seen, secret, result } = draw(
    () => {
      const den = randomInt(5, 10);
      const [b, seen] = [numerator(den), randomInt(1, op === '+' ? 2 : 3) * den + numerator(den)];
      const secret = compute(seen, op, b);
      return { den, b, seen, secret, result: compute(secret, op, b) };
    },
    ({ den, b, secret, result }) => isFraction(result, den) && secret % den > 0 && result !== b,
  );
  const bt = `${b}/${den}`;
  const said = `바르게 계산하면 ${typed(result, den)}${copula(typed(result, den))}.`;
  const right = `어떤 수${op === '-' ? '에서' : '에'} ${josa(bt, '을')} ${op === '-' ? '빼요' : '더해요'}.\n${worked(secret, op, b, den)}`;
  return {
    subtopic: '어떤 수를 찾아 바르게 계산하기',
    question: `${
      op === '-'
        ? `어떤 수에서 ${josa(bt, '을')} 빼야 할 것을 잘못하여 더했더니`
        : `어떤 수에 ${josa(bt, '을')} 더해야 할 것을 잘못하여 뺐더니`
    } ${josa(mixedText(seen, den), '이')} 되었습니다. 바르게 계산하면 얼마인가요?${note(result, den)}`,
    hint: '어떤 수를 □로 놓고 잘못 계산한 식을 먼저 써 보세요. □를 구한 다음 바르게 계산해요.',
    ...answerOf(result, den),
    explanations: steps(
      [
        '잘못 계산한 식 쓰기',
        `어떤 수를 □라고 해요.\n잘못 계산한 식: □ ${op === '-' ? '+' : '-'} ${bt} = ${mixedText(seen, den)}`,
      ],
      [
        '어떤 수 구하기',
        `${op === '-' ? '더한' : '뺀'} ${josa(bt, '을')} 다시 ${op === '-' ? '빼면' : '더하면'} 어떤 수가 나와요.\n${worked(seen, op, b, den)}`,
      ],
      ['바르게 계산하기', result > den ? right : `${right}\n${said}`],
      result > den && ['가분수로 나타내기', `${toImproper(result, den)}\n${said}`],
    ),
  };
}

// Three equations of different kinds, two of them with a mistake children often make
function choice(difficulty: Difficulty): Body {
  const kinds =
    difficulty === 'medium'
      ? [
          () => {
            const { den, a, b } = draw(
              () => properSum(range(4, 10), false),
              (n) => n.a + n.b < n.den,
            );
            return {
              left: expression(a, '+', b, den),
              right: mixedText(a + b, den),
              wrong: `${a + b}/${den * 2}`,
              why: '분모끼리도 더했어요',
            };
          },
          () => {
            const { den, a, b } = properDifference(range(4, 10));
            return {
              left: expression(a, '-', b, den),
              right: mixedText(a - b, den),
              wrong: `${a - b}`,
              why: '분모를 없앴어요',
            };
          },
          () => {
            const { den, a, b } = draw(
              () => naturalMinusProper(range(4, 9), 2, 5),
              (n) => n.a / n.den > n.b,
            );
            return {
              left: expression(a, '-', b, den),
              right: mixedText(a - b, den),
              wrong: `${a / den - b}/${den}`,
              why: '자연수에서 분자를 바로 뺐어요',
            };
          },
        ]
      : [
          () => {
            const { den, a, b } = draw(
              () => mixedPair(range(4, 9), '+', true, 3),
              (n) => (n.a + n.b) % n.den > 0,
            );
            return {
              left: expression(a, '+', b, den),
              right: mixedText(a + b, den),
              wrong: mixedText(a + b - den, den),
              why: '분수끼리 더해서 생긴 1을 자연수에 더하지 않았어요',
            };
          },
          () => {
            const { den, a, b } = mixedPair(range(4, 9), '-', true);
            return {
              left: expression(a, '-', b, den),
              right: mixedText(a - b, den),
              wrong: mixedText(
                (Math.floor(a / den) - Math.floor(b / den)) * den + (b % den) - (a % den),
                den,
              ),
              why: '두 분자의 순서를 바꾸어 큰 수에서 작은 수를 뺐어요',
            };
          },
          () => {
            const { den, a, b } = naturalMinusMixed();
            return {
              left: expression(a, '-', b, den),
              right: mixedText(a - b, den),
              wrong: mixedText(a - b + den, den),
              why: '1을 분수로 바꾸고 나서 자연수를 1만큼 줄이지 않았어요',
            };
          },
        ];
  const options = shuffle(kinds).map((make) => make());
  const answer = randomInt(1, 3);
  const names = ['①은', '②는', '③은'];
  const correct = options[answer - 1];
  return {
    subtopic: '바르게 계산한 분수식 고르기',
    question: `바르게 계산한 것은 몇 번인가요?\n${options
      .map((o, i) => `${'①②③'[i]} ${o.left} = ${i === answer - 1 ? o.right : o.wrong}`)
      .join('\n')}`,
    hint:
      difficulty === 'medium'
        ? '분모를 그대로 두었는지, 자연수를 분수로 바꾸어 뺐는지 하나씩 살펴보세요.'
        : '분수끼리 더해 1이 넘으면 자연수가 1 커져요. 분수끼리 뺄 수 없으면 자연수에서 1을 꺼내요. 세 식의 자연수 부분을 살펴보세요.',
    answerType: 'number',
    correctAnswer: answer,
    explanations: steps(
      [
        '잘못 계산한 식 찾기',
        options
          .flatMap((o, i) =>
            i === answer - 1
              ? []
              : [
                  `${names[i]} ${o.why}.`,
                  `바르게 계산하면 ${o.left} = ${o.right}${copula(o.right)}.`,
                ],
          )
          .join('\n'),
      ],
      [
        '바르게 계산한 식 찾기',
        `${names[answer - 1]} ${correct.left} = ${josa(correct.right, '으로')} 바르게 계산했어요.\n정답은 ${answer}번이에요.`,
      ],
    ),
  };
}

const naturalMinusMixed = () =>
  draw(
    () => {
      const den = randomInt(4, 9);
      return { den, a: randomInt(3, 5) * den, b: randomInt(1, 4) * den + numerator(den) };
    },
    ({ den, a, b }) => isFraction(a - b, den) && a - b !== b,
  );

const TYPES: Record<Difficulty, ((difficulty: Difficulty) => Body)[]> = {
  easy: [
    splitOne,
    joinToOne,
    () => {
      const { den, a, b } = properSum(range(3, 9), false);
      return {
        subtopic: '분모가 같은 진분수의 덧셈',
        ...calculationProblem(a, '+', b, den),
        visual: fractionBars(den, a, { more: b }),
        hint: KEEP_DENOMINATOR,
      };
    },
    () => {
      const { den, a, b } = properDifference(range(4, 10));
      return {
        subtopic: '분모가 같은 진분수의 뺄셈',
        ...calculationProblem(a, '-', b, den),
        visual: fractionBars(den, a, { crossed: b }),
        hint: KEEP_DENOMINATOR,
      };
    },
    () => {
      const { den, a, b } = naturalMinusProper(range(3, 10), 1, 1);
      return {
        subtopic: '1에서 진분수 빼기',
        ...calculationProblem(a, '-', b, den),
        visual: fractionBars(den, a),
        hint: '1을 분모와 분자가 같은 분수로 바꾸면 분자끼리 뺄 수 있어요.',
      };
    },
    mistake,
    picture,
    story,
  ],
  medium: [
    joinToOne,
    () => {
      const { den, a, b } = properSum(range(4, 12), true);
      return {
        subtopic: '분모가 같은 진분수의 덧셈',
        ...calculationProblem(a, '+', b, den),
        hint: KEEP_DENOMINATOR,
      };
    },
    () => {
      const { den, a, b } = naturalMinusProper(range(3, 10), 2, 4);
      return {
        subtopic: '자연수에서 진분수 빼기',
        ...calculationProblem(a, '-', b, den, ['value', 'whole', 'numerator']),
        visual: fractionBars(den, a),
        hint: CUT_ONE,
      };
    },
    () => {
      const { den, a, b } = mixedPair(range(3, 9), '+', false, 3);
      return {
        subtopic: '분모가 같은 대분수의 덧셈',
        ...calculationProblem(a, '+', b, den),
        hint: '자연수는 자연수끼리, 분수는 분수끼리 더한 다음 합쳐요.',
      };
    },
    () => {
      const { den, a, b } = mixedPair(range(3, 9), '-', false, 4);
      return {
        subtopic: '분모가 같은 대분수의 뺄셈',
        ...calculationProblem(a, '-', b, den),
        visual: fractionBars(den, a),
        hint: '자연수는 자연수끼리, 분수는 분수끼리 뺀 다음 합쳐요.',
      };
    },
    mistake,
    picture,
    story,
    choice,
  ],
  hard: [
    () => {
      const { den, a, b } = mixedPair(range(4, 10), '+', true, 3);
      return {
        subtopic: '받아올림이 있는 대분수의 덧셈',
        ...calculationProblem(a, '+', b, den, ['value', 'whole', 'numerator']),
        hint: '분수끼리 더한 값이 1과 같거나 1보다 크면 1만큼을 자연수에 더해요.',
      };
    },
    () => {
      const { den, a, b } = mixedPair(range(4, 10), '-', true);
      return {
        subtopic: '받아내림이 있는 대분수의 뺄셈',
        ...calculationProblem(a, '-', b, den, ['value', 'whole', 'numerator']),
        hint: CUT_ONE,
      };
    },
    () => {
      const { den, a, b } = naturalMinusMixed();
      return {
        subtopic: '자연수에서 대분수 빼기',
        ...calculationProblem(a, '-', b, den, ['value', 'whole', 'numerator']),
        hint: CUT_ONE,
      };
    },
    mixedAndImproper,
    blank,
    wrongOperation,
    longStory,
    choice,
  ],
};

export function generateFractionAddProblem(difficulty: Difficulty): Problem {
  return {
    id: `fractionAdd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'fractionAdd',
    difficulty,
    ...pickOne(TYPES[difficulty])(difficulty),
  };
}
