import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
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

type Grids = Extract<ProblemVisual, { kind: 'decimal-grid' }>['grids'];
type Op = '+' | '-';
type Body = Pick<Problem, 'subtopic' | 'question' | 'hint' | 'explanations'> &
  Partial<Pick<Problem, 'context' | 'visual'>> & { correctAnswer: number };

// Every number is a whole count of 0.01 (or 0.001) until it is written, so no float error can show
const dec = (count: number, places = 2) => String(count / 10 ** places);

// "0.98이에요", "1.2예요"; kg is read 킬로그램, the only unit here that ends in a consonant
const is = (text: number | string) =>
  `${text}${String(text).endsWith('kg') ? '이에요' : copula(text)}`;

// "0.63이에요." or, with a 0 left at the end, "0.60이에요. 끝자리 0을 생략하면 0.6이에요."
function written(count: number, places: number): string {
  const full = (count / 10 ** places).toFixed(places);
  const short = dec(count, places);
  return full === short ? `${is(full)}.` : `${is(full)}. 끝자리 0을 생략하면 ${is(short)}.`;
}

// A count whose last digit is not 0, so all of its decimal places are written
function countIn(min: number, max: number): number {
  let n = randomInt(min, max);
  while (n % 10 === 0) n = randomInt(min, max);
  return n;
}

const PLACES = ['일의 자리', '소수 첫째 자리', '소수 둘째 자리', '소수 셋째 자리'];
const UNITS = ['1', '0.1', '0.01', '0.001'];
const HOW_MANY = ['', '한', '두'];

const WHOLE_PLACES = ['일의 자리', '십의 자리', '백의 자리'];

// The first digit of a written number that is not 0, and the place it sits in:
// 4 in 소수 둘째 자리 for "0.045", 6 in 십의 자리 for "62.5"
function leading(text: string) {
  const [whole, part = ''] = text.split('.');
  return {
    digit: (whole + part).match(/[1-9]/)?.[0] ?? '0',
    place: Number(whole) > 0 ? WHOLE_PLACES[whole.length - 1] : PLACES[part.search(/[1-9]/) + 1],
  };
}

// A word in quotes with its particle: ‘이십오’는, ‘영’은
const quoted = (word: string, particle: Parameters<typeof josa>[1]) =>
  `‘${word}’${josa(word, particle).slice(word.length)}`;

// "이라고" after 0.3 or "이오"-like readings that end in a consonant, "라고" after the others
const called = (said: string) => (josa(said, '이').endsWith('이') ? '이라고' : '라고');

const DIGITS = '영일이삼사오육칠팔구';
// 25 -> "이십오", 0 -> "영"; below 1000
function readWhole(n: number): string {
  if (n === 0) return '영';
  return [100, 10, 1]
    .map((unit, i) => {
      const digit = Math.floor(n / unit) % 10;
      if (digit === 0) return '';
      return `${digit === 1 && unit > 1 ? '' : DIGITS[digit]}${['백', '십', ''][i]}`;
    })
    .join('');
}
// Digits after the point are read one by one: "305" -> "삼영오"
const readDigits = (part: string) => [...part].map((d) => DIGITS[Number(d)]).join('');

function choices(options: string[], right: string) {
  const list = shuffle(options);
  return {
    lines: list.map((option, i) => `\n${'①②③'[i]} ${option}`).join(''),
    answer: list.indexOf(right) + 1,
  };
}

const onSheet = (count: number, sheet: number) => Math.min(100, Math.max(0, count - sheet * 100));
const sheetsFor = (count: number) => Array.from({ length: Math.ceil(count / 100) }, (_, i) => i);

// a squares, then b more, over as many sheets of 100 as it takes
export const addGrids = (a: number, b: number): Grids =>
  sheetsFor(a + b).map((i) => ({
    filled: onSheet(a, i),
    more: onSheet(a + b, i) - onSheet(a, i),
  }));

// a squares with the last b of them crossed out
export const subtractGrids = (a: number, b: number): Grids =>
  sheetsFor(a).map((i) => ({
    filled: onSheet(a, i),
    crossed: onSheet(a, i) - onSheet(a - b, i),
  }));

// How often 10 is carried or borrowed when two counts of 0.01 are lined up by the point
function regroups(a: number, b: number, op: Op): number {
  let moved = 0;
  let times = 0;
  for (const unit of [1, 10]) {
    const [x, y] = [Math.floor(a / unit) % 10, Math.floor(b / unit) % 10];
    moved = Number(op === '+' ? x + y + moved > 9 : x - moved < y);
    times += moved;
  }
  return times;
}

// Not 1.4 - 0.7, where the answer just repeats a given number
const subtracts = (a: number, b: number) => a > b && a !== b * 2;

function pickPair(
  op: Op,
  pick: () => [number, number],
  fits: (times: number) => boolean = (times) => times <= 1,
): [number, number] {
  let [a, b] = pick();
  while ((op === '-' && !subtracts(a, b)) || !fits(regroups(a, b, op))) [a, b] = pick();
  return [a, b];
}

// A line for each place, from the right to the left; a and b are whole counts of 1 / 10^places:
// "소수 둘째 자리는 7 + 6 = 13이에요. 3을 쓰고 1을 윗자리로 받아올림해요."
export function byPlace(a: number, b: number, op: Op, places = 2): string {
  let moved = 0;
  const lines: string[] = [];
  // Down to the ones place at least, and on to the tens when a number has them
  const top = Math.max(places, String(Math.max(a, b)).length - 1);
  for (let i = 0; i <= top; i++) {
    const [x, y] = [a, b].map((n) => Math.floor(n / 10 ** i) % 10);
    const whole = i >= places;
    // No line for a ones place neither number reaches: 0.3 + 0.4
    if (whole && Math.max(a, b) < 10 ** i && moved === 0) continue;
    const name = josa(whole ? WHOLE_PLACES[i - places] : PLACES[places - i], '은');
    if (op === '+') {
      const sum = x + y + moved;
      const line = `${name} ${moved ? `받아올림한 1도 더해 ${x} + ${y} + 1` : `${x} + ${y}`} = ${is(sum)}.`;
      // The highest place keeps both digits of its sum
      moved = Number(i < top && sum > 9);
      lines.push(moved ? `${line} ${josa(sum - 10, '을')} 쓰고 1을 윗자리로 받아올림해요.` : line);
    } else {
      const borrow = i < top && x - moved < y;
      const from = borrow ? x + 10 : x;
      const lent = moved ? '아랫자리로 1을 받아내림했으니 ' : '';
      const line = `${from}${moved ? ' - 1' : ''} - ${y} = ${is(from - moved - y)}.`;
      lines.push(
        borrow
          ? `${name} ${lent}${moved ? '더는' : `${x}에서`} ${josa(y, '을')} 뺄 수 없어요. 윗자리에서 10을 받아내림해 ${line}`
          : `${name} ${lent}${line}`,
      );
      moved = Number(borrow);
    }
  }
  return lines.join('\n');
}

// said: what follows the result, such as " 답은 0.2초예요."
function working(
  a: number,
  b: number,
  op: Op,
  said: (result: string) => string = () => '',
): Step[] {
  const [x, y] = [dec(a), dec(b)];
  const result = op === '+' ? a + b : a - b;
  const answer = dec(result);
  if (a % 10 === 0 && b % 10 === 0) {
    const count = result / 10;
    return [
      [
        '0.1의 개수로 생각하기',
        `${josa(x, '은')} 0.1이 ${a / 10}개, ${josa(y, '은')} 0.1이 ${b / 10}개예요.`,
      ],
      ['개수 계산하기', `${a / 10} ${op} ${b / 10} = ${because(count)} 0.1이 ${count}개예요.`],
      [
        '소수로 나타내기',
        `0.1이 ${count}개이면 ${is(answer)}. 그래서 ${x} ${op} ${y} = ${is(answer)}.${said(answer)}`,
      ],
    ];
  }
  const short = [a, b].find((n) => n % 10 === 0);
  return [
    [
      '소수점 맞추기',
      short === undefined
        ? '소수점끼리 맞추어 세로로 써요. 그러면 같은 자리 숫자끼리 계산할 수 있어요.'
        : `${josa(dec(short), '은')} 끝에 0을 붙여 ${josa((short / 100).toFixed(2), '으로')} 생각해요. 그리고 소수점끼리 맞추어 써요.`,
    ],
    [
      `같은 자리끼리 ${op === '+' ? '더하기' : '빼기'}`,
      `오른쪽 끝자리부터 차례로 계산해요.\n${byPlace(a, b, op)}`,
    ],
    ['답 구하기', `${x} ${op} ${y} = ${written(result, 2)}${said(answer)}`],
  ];
}

function calculation(
  subtopic: string,
  [a, b]: [number, number],
  op: Op,
  picture: boolean,
  hint = `소수점을 맞추어 쓰고 같은 자리끼리 ${op === '+' ? '더해' : '빼'} 보세요.`,
): Body {
  return {
    subtopic,
    question: `${dec(a)} ${op} ${josa(dec(b), '은')} 얼마인가요?`,
    ...(picture && {
      visual: {
        kind: 'decimal-grid',
        grids: op === '+' ? addGrids(a, b) : subtractGrids(a, b),
      },
    }),
    // The squares taken away were colored too, so they must not be counted
    hint: picture
      ? `모눈 한 칸은 0.01, 한 줄은 0.1이에요. ${op === '+' ? '색칠한 칸을' : '색칠한 칸에서 ×표가 있는 칸을 빼고 남은 칸을'} 세어 보세요.`
      : hint,
    correctAnswer: (op === '+' ? a + b : a - b) / 100,
    explanations: steps(...working(a, b, op)),
  };
}

// "한 줄에 10칸씩 3줄과 5칸이 있어요. " for 35 squares; nothing to say below a full row
const rows = (count: number) =>
  count < 10 ? '' : `한 줄에 10칸씩 ${Math.floor(count / 10)}줄과 ${count % 10}칸이 있어요. `;

function gridReading(difficulty: Difficulty): Body {
  const n = countIn(difficulty === 'easy' ? 3 : 11, 99);
  const empty = difficulty === 'medium' && Math.random() < 0.5;
  const full = difficulty === 'medium' && !empty;
  const count = empty ? 100 - n : n;
  const total = full ? 100 + n : count;
  return {
    subtopic: '모눈에 나타낸 소수',
    question: `모눈 한 장의 크기가 1일 때, ${empty ? '색칠하지 않은' : '색칠한'} 부분을 소수로 나타내면 얼마인가요?`,
    visual: { kind: 'decimal-grid', grids: [...(full ? [{ filled: 100 }] : []), { filled: n }] },
    hint: '한 줄은 10칸이에요. 줄을 먼저 세고 남은 칸을 세어 보세요.',
    correctAnswer: total / 100,
    explanations: steps(
      [
        '한 칸의 크기 알아보기',
        '모눈 한 장을 똑같이 100칸으로 나누었어요. 한 칸은 1/100이고, 소수로 0.01이에요.',
      ],
      [
        '칸 수 세기',
        full
          ? `모두 색칠한 모눈 한 장은 1이에요. 다른 한 장은 ${count}칸을 색칠했으니 ${is(dec(count))}.`
          : empty
            ? `색칠한 칸은 ${n}칸이에요. 색칠하지 않은 칸은 100 - ${n} = ${count}칸이에요.`
            : `${rows(n)}색칠한 칸은 모두 ${count}칸이에요.`,
      ],
      [
        '소수로 나타내기',
        full
          ? `${josa(1, '과')} ${josa(dec(count), '을')} 더하면 ${is(dec(total))}.`
          : `0.01이 ${count}개라서 ${is(dec(count))}.`,
      ],
    ),
  };
}

function writing(difficulty: Difficulty): Body {
  const easy = difficulty === 'easy';
  const whole = randomInt(0, easy ? 9 : 29);
  const [x, y] = [randomInt(1, 9), randomInt(1, 9)];
  // Above easy a 0 sits after the point, where it is easy to leave out
  const part = easy ? `${x}${y}` : pickOne([`0${x}${y}`, `${x}0${y}`, `00${y}`]);
  const said = `${readWhole(whole)} 점 ${readDigits(part)}`;
  return {
    subtopic: '소수 쓰기',
    question: `‘${said}’${called(said)} 읽는 소수를 숫자로 쓰세요.`,
    hint: '소수점 아래는 숫자를 하나씩 차례로 읽어요. ‘영’도 빠뜨리지 말고 0으로 써요.',
    correctAnswer: Number(`${whole}.${part}`),
    explanations: steps(
      [
        '소수점 왼쪽의 수 쓰기',
        `‘점’ 앞의 ${quoted(readWhole(whole), '은')} ${is(whole)}. ${josa(whole, '을')} 쓰고 소수점을 찍어요.`,
      ],
      [
        '소수점 아래 숫자 쓰기',
        `‘점’ 뒤의 ${quoted(readDigits(part), '은')} 숫자를 하나씩 읽은 거예요. 차례대로 ${josa([...part].join(', '), '을')} 써요.`,
      ],
      ['답 구하기', `숫자로 쓰면 ${is(`${whole}.${part}`)}.`],
    ),
  };
}

function reading(difficulty: Difficulty): Body {
  const whole = randomInt(0, 9);
  const x = randomInt(1, 9);
  let y = randomInt(1, 9);
  while (y === x) y = randomInt(1, 9);
  const easy = difficulty === 'easy';
  const part = easy ? `${x}${y}` : pickOne([`0${x}${y}`, `${x}0${y}`]);
  const say = (after: string) => `${readWhole(whole)} 점 ${after}`;
  const right = say(readDigits(part));
  const { lines, answer } = choices(
    [
      right,
      say(readWhole(Number(part))),
      // The digits swapped, or the 0 left out
      say(readDigits(easy ? `${y}${x}` : `${x}${y}`)),
    ],
    right,
  );
  const number = `${whole}.${part}`;
  return {
    subtopic: '소수 읽기',
    question: `${josa(number, '을')} 바르게 읽은 것은 어느 것인가요?${lines}`,
    hint: '소수점 아래는 자릿값을 붙이지 않고 숫자만 하나씩 읽어요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '소수점 왼쪽의 수 읽기',
        `소수점 왼쪽의 ${josa(whole, '은')} ‘${readWhole(whole)}’${called(readWhole(whole))} 읽어요. 소수점은 ‘점’이라고 읽어요.`,
      ],
      [
        '소수점 아래 숫자 읽기',
        `소수점 아래는 십, 백을 붙이지 않아요. 숫자만 하나씩 ‘${readDigits(part)}’${called(readDigits(part))} 읽어요.`,
      ],
      [
        '답 고르기',
        `${josa(number, '을')} 바르게 읽으면 ‘${right}’${copula(right)}. 답은 ${answer}번이에요.`,
      ],
    ),
  };
}

function composing(difficulty: Difficulty): Body {
  // [place, how many]: medium leaves one place out, hard has more than 10 of one unit
  let parts: [number, number][];
  if (difficulty === 'easy') {
    parts = [0, 1, 2].map((place) => [place, randomInt(1, 9)]);
  } else if (difficulty === 'medium') {
    parts = pickOne([
      [0, 2],
      [0, 2, 3],
      [0, 1, 3],
      [1, 3],
    ]).map((place) => [place, randomInt(1, 9)]);
  } else {
    const many = randomInt(1, 2);
    parts = [0, 1, 2].map((place) => [
      place,
      place === many ? countIn(11, 29) : randomInt(1, place === 0 ? 6 : 7),
    ]);
  }
  const total = parts.reduce((sum, [place, n]) => sum + n * 10 ** (3 - place), 0);
  const values = parts.map(([place, n]) => dec(n, place));
  const many = parts.find(([, n]) => n > 9);
  // 24 of 0.1 are 20 of them (2) and 4 of them (0.4)
  const worth = ([place, n]: [number, number]) => {
    const said = `${UNITS[place]}이 ${n}개이면`;
    if (n < 10) return `${said} ${is(dec(n, place))}.`;
    const tens = n - (n % 10);
    return `${said} ${tens}개는 ${dec(tens, place)}, ${n % 10}개는 ${because(dec(n % 10, place))} ${is(dec(n, place))}.`;
  };
  const used = parts.map(([place]) => place);
  const empty = PLACES.slice(0, Math.max(...used)).filter((_, place) => !used.includes(place));
  return {
    subtopic: '자릿값을 모아 소수 만들기',
    question: `${parts.map(([place, n]) => `${UNITS[place]}이 ${n}개`).join(', ')}인 수는 얼마인가요?`,
    hint: many
      ? `${UNITS[many[0]]}이 10개이면 ${josa(UNITS[many[0] - 1], '이')} 돼요.`
      : `각각 어느 자리의 숫자인지 생각해 보세요.${difficulty === 'medium' ? ' 빈자리에는 0을 써요.' : ''}`,
    correctAnswer: total / 1000,
    explanations: steps(
      ['각각 나타내는 수 알아보기', parts.map(worth).join('\n')],
      empty.length > 0 && [
        '빈자리 살펴보기',
        `${empty.join(', ')}는 비어 있어요. 그 자리에는 0을 써요.`,
      ],
      ['모두 더하기', `${values.join(' + ')} = ${is(dec(total, 3))}.`],
    ),
  };
}

function placeValue(difficulty: Difficulty): Body {
  const places = difficulty === 'easy' ? 2 : 3;
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, places + 1);
  const number = `${digits[0]}.${digits.slice(1).join('')}`;
  const at = randomInt(1, places);
  const digit = digits[at];
  if (difficulty === 'easy' && Math.random() < 0.4) {
    return {
      subtopic: '소수의 자릿값',
      question: `${number}에서 ${PLACES[at]} 숫자는 무엇인가요?`,
      hint: '소수점 바로 오른쪽부터 차례로 소수 첫째 자리, 소수 둘째 자리예요.',
      correctAnswer: digit,
      explanations: steps(
        [
          '자리 이름 알아보기',
          '소수점 바로 오른쪽이 소수 첫째 자리예요. 그다음이 소수 둘째 자리예요.',
        ],
        ['숫자 찾기', `${number}에서 ${PLACES[at]} 숫자는 ${is(digit)}.`],
      ),
    };
  }
  return {
    subtopic: '소수의 자릿값',
    question: `${number}에서 숫자 ${josa(digit, '이')} 나타내는 수는 얼마인가요?`,
    hint: `숫자 ${josa(digit, '이')} 소수점 아래 몇째 자리에 있는지 살펴보세요.`,
    correctAnswer: digit / 10 ** at,
    explanations: steps(
      ['자리 알아보기', `${number}에서 숫자 ${josa(digit, '은')} ${PLACES[at]} 숫자예요.`],
      [
        '나타내는 수 알아보기',
        `${PLACES[at]} 숫자는 ${josa(UNITS[at], '이')} 몇 개인지 알려 줘요. ${UNITS[at]}이 ${digit}개라서 ${is(dec(digit, at))}.`,
      ],
    ),
  };
}

// The same digit in two places: 6.365, where 6 is worth 6 and 0.06
function sameDigit(): Body {
  const gap = randomInt(1, 2);
  const high = randomInt(0, 3 - gap);
  const low = high + gap;
  const [digit, ...others] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const digits = [0, 1, 2, 3].map((i) => (i === high || i === low ? digit : others[i]));
  const number = `${digits[0]}.${digits.slice(1).join('')}`;
  const [big, small] = [dec(digit, high), dec(digit, low)];
  return {
    subtopic: '같은 숫자가 나타내는 수 비교하기',
    question: `${number}에서 ${PLACES[high]} 숫자 ${josa(digit, '이')} 나타내는 수는 ${PLACES[low]} 숫자 ${josa(digit, '이')} 나타내는 수의 몇 배인가요?`,
    hint: '두 숫자가 나타내는 수를 각각 쓰고, 몇 자리 차이가 나는지 살펴보세요.',
    correctAnswer: 10 ** gap,
    explanations: steps(
      [
        '나타내는 수 알아보기',
        `${PLACES[high]} 숫자 ${josa(digit, '은')} ${josa(big, '을')}, ${PLACES[low]} 숫자 ${josa(digit, '은')} ${josa(small, '을')} 나타내요.`,
      ],
      [
        '10배씩 커지는지 살펴보기',
        `숫자가 왼쪽으로 한 자리 옮겨지면 나타내는 수가 10배가 돼요.${gap === 2 ? ` ${small}의 10배는 ${dec(digit, high + 1)}, ${dec(digit, high + 1)}의 10배는 ${is(big)}.` : ''}`,
      ],
      [
        '몇 배인지 알아보기',
        `${gap === 2 ? '10배를 두 번 했으니' : '한 자리 차이라서'} ${josa(big, '은')} ${small}의 ${10 ** gap}배예요.`,
      ],
    ),
  };
}

const HEAVY_ITEMS = [
  (kg: string, n: number) => `무게가 ${kg}kg인 구슬이 ${n}개 있습니다. 구슬은 모두 몇 kg인가요?`,
  (kg: string, n: number) => `지우개 한 개의 무게는 ${kg}kg입니다. 지우개 ${n}개는 몇 kg인가요?`,
];

function relation(difficulty: Difficulty): Body {
  const hard = difficulty === 'hard';
  const zeros = difficulty === 'easy' ? 1 : randomInt(1, 2);
  const times = 10 ** zeros;
  const up = Math.random() < 0.5;
  const most = difficulty === 'easy' ? 2 : 3;
  // `from` has `places` decimal places; `to` is 10 or 100 times it, or 1/10 or 1/100 of it
  const places = up ? randomInt(zeros, most) : randomInt(0, most - zeros);
  const n = countIn(up && places > zeros ? 11 : 2, up && places > zeros ? 999 : 99);
  const from = dec(n, places);
  const to = dec(n, up ? places - zeros : places + zeros);
  const part = `1/${times}`;
  const direction = (bigger: boolean) =>
    `${bigger ? `${times}배가` : josa(part, '이')} 되면 숫자가 모두 ${bigger ? '왼쪽' : '오른쪽'}으로 ${HOW_MANY[zeros]} 자리씩 옮겨져요.`;
  // Where the first digit of `source` sits once the number has become `target`
  const moving = (source: string, target: string) => {
    const [before, after] = [leading(source), leading(target)];
    return `${source}의 ${before.place} 숫자 ${josa(before.digit, '은')} ${after.place}로 옮겨져요.${Number(target) < Number(source) && Number(target) < 1 ? ' 빈자리에는 0을 써요.' : ''}`;
  };
  const subtopic = '소수 사이의 관계';
  const hint = '10배가 되면 숫자가 왼쪽으로 한 자리, 1/10이 되면 오른쪽으로 한 자리씩 옮겨져요.';

  if (hard && Math.random() < 0.5) {
    const [big, small] = up ? [to, from] : [from, to];
    const [low, high] = [leading(small), leading(big)];
    return {
      subtopic,
      question: `${josa(big, '은')} ${small}의 몇 배인가요?`,
      hint,
      correctAnswer: times,
      explanations: steps(
        [
          '숫자의 자리 비교하기',
          `${small}의 ${low.place} 숫자 ${josa(low.digit, '은')} ${big}에서 ${high.place}에 있어요.`,
        ],
        [
          '몇 자리 옮겨졌는지 알아보기',
          `숫자가 왼쪽으로 ${HOW_MANY[zeros]} 자리 옮겨졌어요. 한 자리 옮겨질 때마다 10배가 돼요.`,
        ],
        [
          '몇 배인지 알아보기',
          `${zeros === 2 ? '두 자리라서 10배를 두 번 한 100배예요. ' : ''}${josa(big, '은')} ${small}의 ${times}배예요.`,
        ],
      ),
    };
  }
  if (hard) {
    const said = up ? `${times}배` : part;
    return {
      subtopic,
      question: `어떤 수의 ${josa(said, '은')} ${to}입니다. 어떤 수는 얼마인가요?`,
      hint: '어떤 수를 구하려면 거꾸로 생각해요. 10배의 반대는 1/10이에요.',
      correctAnswer: Number(from),
      explanations: steps(
        [
          '거꾸로 생각하기',
          `어떤 수의 ${josa(said, '이')} ${is(to)}. 거꾸로 ${to}의 ${josa(up ? part : `${times}배`, '을')} 구하면 어떤 수가 나와요.`,
        ],
        ['숫자가 옮겨지는 방향 알아보기', direction(!up)],
        ['숫자 옮기기', moving(to, from)],
        [
          '답 구하기',
          `${to}의 ${josa(up ? part : `${times}배`, '은')} ${is(from)}. 어떤 수는 ${is(from)}.`,
        ],
      ),
    };
  }
  // Weights below 0.1kg
  const story = difficulty === 'medium' && up && places === 3 && n < 100;
  return {
    subtopic,
    ...(story && { context: '여러 개의 무게' }),
    question: story
      ? pickOne(HEAVY_ITEMS)(from, times)
      : up
        ? `${from}의 ${times}배는 얼마인가요?`
        : `${from}의 ${part}인 수는 얼마인가요?`,
    hint,
    correctAnswer: Number(to),
    explanations: steps(
      story && [
        '몇 배인지 알아보기',
        `한 개가 ${from}kg이고, 똑같은 것이 ${times}개 있어요. 그래서 ${from}의 ${times}배를 구해요.`,
      ],
      ['숫자가 옮겨지는 방향 알아보기', direction(up)],
      ['숫자 옮기기', moving(from, to)],
      [
        '수로 나타내기',
        `${from}의 ${josa(up ? `${times}배` : part, '은')} ${is(to)}.${story ? ` 답은 ${to}kg이에요.` : ''}`,
      ],
    ),
  };
}

// fine: also makes sense with three decimal places. whole: the numbers before the point
const COMPARE_STORIES = [
  {
    context: '제자리멀리뛰기',
    unit: 'm',
    bigger: true,
    why: '멀리 뛸수록 수가 커요.',
    fine: false,
    whole: [1, 1],
    ask: (a: string, b: string) =>
      `제자리멀리뛰기에서 ${KID_CALL}는 ${a}m, 친구는 ${b}m를 뛰었습니다. 더 멀리 뛴 기록은 몇 m인가요?`,
  },
  {
    context: '달리기 기록',
    unit: '초',
    bigger: false,
    why: '걸린 시간이 짧을수록 빨라요.',
    fine: false,
    whole: [8, 9],
    ask: (a: string, b: string) =>
      `달리기에서 ${KID_CALL}는 ${a}초, 친구는 ${b}초가 걸렸습니다. 더 빠른 기록은 몇 초인가요?`,
  },
  {
    context: '가까운 곳 찾기',
    unit: 'km',
    bigger: false,
    why: '거리가 짧을수록 가까워요.',
    fine: true,
    whole: [0, 3],
    ask: (a: string, b: string) =>
      `학교에서 도서관까지는 ${a}km, 서점까지는 ${b}km입니다. 학교에서 더 가까운 곳까지의 거리는 몇 km인가요?`,
  },
  {
    context: '무게 비교하기',
    unit: 'kg',
    bigger: true,
    why: '무거울수록 수가 커요.',
    fine: true,
    whole: [0, 4],
    ask: (a: string, b: string) =>
      `고구마의 무게는 ${a}kg, 감자의 무게는 ${b}kg입니다. 더 무거운 것은 몇 kg인가요?`,
  },
  {
    context: '물의 양 비교하기',
    unit: 'L',
    bigger: false,
    why: '물이 적을수록 수가 작아요.',
    fine: true,
    whole: [0, 2],
    ask: (a: string, b: string) =>
      `물병에는 물이 ${a}L, 주전자에는 물이 ${b}L 들어 있습니다. 더 적게 들어 있는 물은 몇 L인가요?`,
  },
];

function comparing(difficulty: Difficulty): Body {
  const places = difficulty === 'easy' ? 2 : 3;
  const story = pickOne(COMPARE_STORIES.filter((s) => places === 2 || s.fine));
  // A number one place shorter against a longer one near it: 0.4 and 0.38, or 1.25 and 1.205
  const middle =
    (randomInt(story.whole[0], story.whole[1]) * 10 ** (places - 1) +
      countIn(1, 10 ** (places - 1) - 1)) *
    10;
  const near = () => middle + pickOne([-1, 1]) * randomInt(1, 9);
  const a = Math.random() < 0.7 ? middle : near();
  let b = near();
  while (b === a) b = near();
  const [first, second] = shuffle([a, b]);
  const [big, small] = [Math.max(a, b), Math.min(a, b)];
  const answer = story.bigger ? big : small;

  const [x, y] = [big, small].map((n) => (n / 10 ** places).toFixed(places).replace('.', ''));
  const at = [...x].findIndex((digit, i) => digit !== y[i]);
  // Only a number that ends before the place that decides needs a 0 written after it
  const short = at === places ? [a, b].find((n) => n % 10 === 0) : undefined;
  const [bigger, smaller] = [dec(big, places), dec(small, places)];
  const word = story.bigger ? '큰' : '작은';
  return {
    subtopic: '소수로 나타낸 양 비교하기',
    context: story.context,
    question: story.ask(dec(first, places), dec(second, places)),
    hint: '숫자의 개수가 많다고 큰 수가 아니에요. 높은 자리부터 같은 자리 숫자끼리 비교해 보세요.',
    correctAnswer: answer / 10 ** places,
    explanations: steps(
      ['찾는 수 알아보기', `${story.why} 그래서 두 수 중 더 ${word} 수를 찾아요.`],
      short !== undefined && [
        '자리 수 맞추기',
        `${josa(dec(short, places), '은')} 끝에 0을 붙여 ${josa((short / 10 ** places).toFixed(places), '으로')} 생각해요. 크기는 그대로예요.`,
      ],
      [
        '높은 자리부터 비교하기',
        `${at > 0 ? `${PLACES.slice(0, at).join(', ')} 숫자는 서로 같아요.\n` : ''}${PLACES[at]} 숫자는 ${josa(bigger, '이')} ${x[at]}, ${josa(smaller, '이')} ${is(y[at])}.\n${x[at]} > ${because(y[at])} ${josa(bigger, '이')} 더 커요.`,
      ],
      [
        '답 구하기',
        `${bigger} > ${because(smaller)} 더 ${word} 수는 ${is(dec(answer, places))}. 답은 ${is(`${dec(answer, places)}${story.unit}`)}.`,
      ],
    ),
  };
}

function blankDigit(difficulty: Difficulty): Body {
  const whole = randomInt(0, 9);
  const sign = pickOne(['>', '<']);
  const [b, c] = [randomInt(2, 7), randomInt(1, 8)];
  let a = randomInt(1, 9);
  while (a === c) a = randomInt(1, 9);
  // medium: 0.4□ > 0.46, only the last digit decides. hard: 3.□8 > 3.64, the digit after □ matters too
  const medium = difficulty === 'medium';
  const right = `${whole}.${b}${c}`;
  const left = (digit: number | string) =>
    medium ? `${whole}.${b}${digit}` : `${whole}.${digit}${a}`;
  const limit = medium ? c : b;
  const beyond = Array.from({ length: 10 }, (_, d) => d).filter((d) =>
    sign === '>' ? d > limit : d < limit,
  );
  const edge = !medium && (sign === '>' ? a > c : a < c);
  const fits = edge ? [...beyond, limit].sort((x, y) => x - y) : beyond;
  const word = sign === '>' ? '큰' : '작은';
  return {
    subtopic: '□에 들어갈 수 있는 숫자',
    question: `0부터 9까지의 숫자 중에서 □에 들어갈 수 있는 숫자는 모두 몇 개인가요?  ${left('□')} ${sign} ${right}`,
    hint: medium
      ? '높은 자리 숫자가 같으니 소수 둘째 자리 숫자를 비교해 보세요.'
      : `소수 첫째 자리 숫자를 비교한 다음, □가 ${limit}일 때도 확인해 보세요.`,
    correctAnswer: fits.length,
    explanations: steps(
      [
        '같은 자리 숫자 살펴보기',
        medium
          ? `일의 자리 숫자도, 소수 첫째 자리 숫자도 서로 같아요. 그래서 소수 둘째 자리 숫자 □와 ${josa(c, '을')} 비교해요.`
          : `일의 자리 숫자가 ${josa(whole, '으로')} 같아요. 그래서 소수 첫째 자리 숫자 □와 ${josa(b, '을')} 먼저 비교해요.`,
      ],
      [
        '□에 들어갈 숫자 찾기',
        `${left('□')} ${sign} ${josa(right, '이')} 되려면 □가 ${limit}보다 ${sign === '>' ? '커야' : '작아야'} 해요. ${limit}보다 ${word} 숫자는 ${is(beyond.join(', '))}.`,
      ],
      !medium && [
        `□가 ${limit}일 때 확인하기`,
        `□가 ${limit}이면 ${josa(left(limit), '과')} ${josa(right, '을')} 비교해요. 소수 둘째 자리 숫자가 ${a} ${a > c ? '>' : '<'} ${because(c)} ${left(limit)} ${a > c ? '>' : '<'} ${is(right)}. ${josa(limit, '은')} 들어갈 수 ${edge ? '있어요' : '없어요'}.`,
      ],
      ['개수 세기', `들어갈 수 있는 숫자는 ${because(fits.join(', '))} 모두 ${fits.length}개예요.`],
    ),
  };
}

function lastZero(): Body {
  const subtopic = '소수의 오른쪽 끝자리 0';
  const whole = randomInt(0, 9);
  const digit = randomInt(1, 9);
  if (Math.random() < 0.5) {
    const [plain, same, other] = [`${whole}.${digit}`, `${whole}.${digit}0`, `${whole}.0${digit}`];
    const { lines, answer } = choices([plain, same, other], other);
    return {
      subtopic,
      question: `나머지 두 수와 크기가 다른 수는 어느 것인가요?${lines}`,
      hint: '소수의 오른쪽 끝자리에 0을 붙여도 크기는 같아요. 0이 어느 자리에 있는지 살펴보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '크기가 같은 수 찾기',
          `소수의 오른쪽 끝자리 0은 지워도 크기가 같아요. 그래서 ${josa(same, '과')} ${josa(plain, '은')} 크기가 같아요.`,
        ],
        [
          '0이 가운데에 있는 수 살펴보기',
          `${other}의 0은 끝자리가 아니라서 지울 수 없어요. ${other}의 ${josa(digit, '은')} 소수 둘째 자리 숫자라서 ${josa(`0.0${digit}`, '을')} 나타내요.`,
        ],
        ['답 고르기', `${other}만 크기가 달라요. 답은 ${answer}번이에요.`],
      ),
    };
  }
  // Not 0.70, which has a 0 at both ends
  const front = `${Math.max(1, whole)}.${digit}`;
  const right = `${front}0`;
  const middle = `${randomInt(1, 9)}.0${randomInt(1, 9)}`;
  const tens = `${randomInt(1, 9)}0.${randomInt(1, 9)}`;
  const { lines, answer } = choices([right, middle, tens], right);
  return {
    subtopic,
    question: `0을 생략해도 크기가 같은 소수는 어느 것인가요?${lines}`,
    hint: '생략할 수 있는 0은 소수의 오른쪽 끝자리에 있는 0이에요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '0을 지워 보기',
        `${middle}에서 0을 지우면 ${josa(middle.replace('0', ''), '이')} 돼요.\n${tens}에서 0을 지우면 ${josa(tens.replace('0', ''), '이')} 돼요.\n둘 다 다른 숫자의 자리가 바뀌어 크기가 달라져요.`,
      ],
      [
        '생략할 수 있는 0 찾기',
        `${right}의 0은 오른쪽 끝자리에 있어요. 지워서 ${josa(front, '으로')} 써도 크기가 같아요. 답은 ${answer}번이에요.`,
      ],
    ),
  };
}

const TENTHS = { '+': '소수 한 자리 수의 덧셈', '-': '소수 한 자리 수의 뺄셈' };
const HUNDREDTHS = { '+': '소수 두 자리 수의 덧셈', '-': '소수 두 자리 수의 뺄셈' };

function tenths(op: Op): Body {
  const picture = Math.random() < 0.5;
  // A picture takes at most two sheets
  const pair = pickPair(op, () => {
    const top = op === '+' ? (picture ? 9 : 29) : picture ? 19 : 39;
    return [countIn(1, top) * 10, randomInt(1, 9) * 10];
  });
  return calculation(TENTHS[op], pair, op, picture);
}

function hundredths(difficulty: Difficulty, op: Op): Body {
  if (difficulty === 'hard') {
    const pair = pickPair(
      op,
      () => [countIn(101, 599), countIn(101, 399)],
      (times) => times === 1,
    );
    return calculation(HUNDREDTHS[op], pair, op, false);
  }
  const picture = Math.random() < 0.4;
  const pair = pickPair(op, () => [
    countIn(11, picture ? 99 : 199),
    countIn(op === '+' ? 2 : 11, 99),
  ]);
  return calculation(HUNDREDTHS[op], pair, op, picture);
}

// One number with one decimal place and one with two, such as 0.5 + 0.25
function unevenPair(difficulty: Difficulty, op: Op): [number, number] {
  const hard = difficulty === 'hard';
  return pickPair(
    op,
    () => {
      const short = countIn(1, hard ? 59 : 19) * 10;
      const long = countIn(11, hard ? 399 : 99);
      // Taking two places from one place needs a borrow, so hard always asks that way
      return op === '-' && (hard || Math.random() < 0.5)
        ? [short, long]
        : (shuffle([short, long]) as [number, number]);
    },
    (times) => times === 1 || (!hard && times === 0),
  );
}

const uneven = (difficulty: Difficulty, op: Op) =>
  calculation(
    '자리 수가 다른 소수의 계산',
    unevenPair(difficulty, op),
    op,
    false,
    '오른쪽 끝이 아니라 소수점을 맞추어 써요. 빈자리는 0이 있다고 생각해 보세요.',
  );

function fixing(difficulty: Difficulty): Body {
  const op = pickOne<Op>(['+', '-']);
  // The number with fewer places comes first
  let [a, b] = unevenPair(difficulty, op);
  // + lines up the right ends (0.6 + 0.25 = 0.31); - just brings the last digit down (0.8 - 0.35 = 0.55)
  const mistaken = () => (op === '+' ? a / 10 + b : a - b + 2 * (b % 10));
  // Not 0.5 + 0.25 = 0.30, which is written 0.3 and no longer shows what the friend did
  while (a % 10 !== 0 || mistaken() % 10 === 0) [a, b] = unevenPair(difficulty, op);
  const [x, y] = [dec(a), dec(b)];
  const wrong = dec(mistaken());
  return {
    subtopic: '잘못된 계산 바르게 고치기',
    question: `친구가 ${x} ${op} ${josa(y, '을')} ${wrong}${called(wrong)} 잘못 계산했습니다. 바르게 계산하면 얼마인가요?`,
    hint: `${josa(x, '과')} ${y}의 소수점을 맞추어 다시 써 보세요.`,
    correctAnswer: (op === '+' ? a + b : a - b) / 100,
    explanations: steps(
      [
        '잘못된 까닭 찾기',
        op === '+'
          ? `친구는 소수점이 아니라 오른쪽 끝을 맞추어 썼어요. 그래서 ${x}의 ${josa((a / 10) % 10, '을')} ${y}의 ${josa(b % 10, '과')} 더했어요. 자리가 다른 숫자끼리는 더하면 안 돼요.`
          : `${josa(x, '은')} 소수 둘째 자리가 비어 있어요. 친구는 ${y}의 ${josa(b % 10, '을')} 그대로 내려 썼어요. 빈자리를 0으로 생각하고 빼야 해요.`,
      ],
      ...working(a, b, op),
    ),
  };
}

function cards(): Body {
  const big = Math.random() < 0.5;
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
  // 0 goes first in the smallest number; in the biggest it would end the number, where it is dropped
  if (!big && Math.random() < 0.4) digits[0] = 0;
  const shown = shuffle(digits);
  const [x, y, z] = [...digits].sort((p, q) => (big ? q - p : p - q));
  const word = big ? '큰' : '작은';
  return {
    subtopic: '숫자 카드로 소수 만들기',
    question: `숫자 카드 ${josa(shown.join(', '), '을')} 한 번씩 모두 사용하여 만들 수 있는 소수 두 자리 수 중에서 가장 ${word} 수는 얼마인가요?`,
    hint: `소수 두 자리 수는 일의 자리, 소수 첫째 자리, 소수 둘째 자리로 되어 있어요. 어느 자리에 가장 ${word} 숫자를 놓아야 할까요?`,
    correctAnswer: Number(`${x}.${y}${z}`),
    explanations: steps(
      [
        '높은 자리부터 생각하기',
        `높은 자리 숫자가 ${big ? '클수록 큰' : '작을수록 작은'} 수예요. 그래서 가장 높은 일의 자리에 가장 ${word} 숫자를 놓아요.`,
      ],
      [
        '숫자 차례로 놓기',
        `${word} 숫자부터 차례로 쓰면 ${x}, ${y}, ${is(z)}. 일의 자리에 ${x}, 소수 첫째 자리에 ${y}, 소수 둘째 자리에 ${josa(z, '을')} 놓아요.`,
      ],
      ['답 구하기', `가장 ${word} 수는 ${is(`${x}.${y}${z}`)}.`],
    ),
  };
}

function unknown(): Body {
  const added = Math.random() < 0.5;
  // Working backwards turns + into - and - into +
  const op: Op = added ? '-' : '+';
  const [a, b] =
    Math.random() < 0.5
      ? unevenPair('hard', op)
      : pickPair(
          op,
          () => [countIn(101, 499), countIn(11, 299)],
          (times) => times === 1,
        );
  const [given, moved] = [dec(a), dec(b)];
  const told = `${added ? '에' : '에서'} ${josa(moved, '을')} ${added ? '더했더니' : '뺐더니'}`;
  return {
    subtopic: '어떤 소수 구하기',
    question: `어떤 수${told} ${josa(given, '이')} 되었습니다. 어떤 수는 얼마인가요?`,
    hint: `거꾸로 생각해요. ${added ? '더하기 전의 수는 빼서' : '빼기 전의 수는 더해서'} 구할 수 있어요.`,
    correctAnswer: (op === '+' ? a + b : a - b) / 100,
    explanations: steps(
      [
        '거꾸로 생각하기',
        `어떤 수${told} ${josa(given, '이')} 되었어요. 거꾸로 ${given}${added ? '에서' : '에'} ${josa(moved, '을')} ${added ? '빼면' : '더하면'} 어떤 수가 나와요.`,
      ],
      ...working(a, b, op, (result) => ` 어떤 수는 ${is(result)}.`),
    ),
  };
}

// a and b are ranges in counts of 0.01; for - the first number is the bigger one
const STORIES: {
  op: Op;
  context: string;
  unit: string;
  a: [number, number];
  b: [number, number];
  ask: (a: string, b: string) => string;
  // Why the two numbers are added or subtracted
  why: string;
}[] = [
  {
    op: '+',
    context: '강아지의 무게',
    unit: 'kg',
    a: [210, 590],
    b: [11, 90],
    ask: (a, b) =>
      `지난달에 강아지의 무게는 ${a}kg이었습니다. 한 달 동안 ${b}kg이 늘었다면 지금 강아지의 무게는 몇 kg인가요?`,
    why: '지난달 무게에 늘어난 무게를 더해요.',
  },
  {
    op: '+',
    context: '물의 양',
    unit: 'L',
    a: [110, 390],
    b: [20, 190],
    ask: (a, b) =>
      `물이 ${a}L 들어 있는 수조에 물을 ${b}L 더 부었습니다. 수조에 들어 있는 물은 모두 몇 L인가요?`,
    why: '처음 있던 물에 더 부은 물을 더해요.',
  },
  {
    op: '+',
    context: '과일의 무게',
    unit: 'kg',
    a: [110, 290],
    b: [110, 290],
    ask: (a, b) =>
      `바구니에 사과 ${a}kg과 배 ${b}kg을 담았습니다. 바구니에 담은 과일은 모두 몇 kg인가요?`,
    why: '사과의 무게에 배의 무게를 더해요.',
  },
  {
    op: '-',
    context: '기록 차이',
    unit: '초',
    a: [880, 990],
    b: [810, 930],
    ask: (a, b) =>
      `달리기 연습에서 ${KID_CALL}는 ${b}초, 친구는 ${a}초가 걸렸습니다. ${KID_CALL}는 친구보다 몇 초 더 빨랐나요?`,
    why: `친구가 걸린 시간에서 ${KID_CALL}가 걸린 시간을 빼요.`,
  },
  {
    op: '-',
    context: '책가방의 무게',
    unit: 'kg',
    a: [210, 390],
    b: [110, 290],
    ask: (a, b) =>
      `책가방의 무게는 ${a}kg입니다. 책 한 권을 꺼냈더니 ${b}kg이 되었습니다. 꺼낸 책의 무게는 몇 kg인가요?`,
    why: '처음 무게에서 책을 꺼낸 뒤의 무게를 빼요.',
  },
  {
    op: '-',
    context: '높이 비교하기',
    unit: 'm',
    a: [130, 290],
    b: [110, 190],
    ask: (a, b) =>
      `해바라기의 키는 ${a}m이고, 옥수수의 키는 ${b}m입니다. 해바라기는 옥수수보다 몇 m 더 큰가요?`,
    why: '해바라기의 키에서 옥수수의 키를 빼요.',
  },
];

function story(difficulty: Difficulty): Body {
  const { op, context, unit, why, ...s } = pickOne(STORIES);
  const pick = ([min, max]: [number, number]) =>
    difficulty === 'easy'
      ? countIn(Math.ceil(min / 10), Math.floor(max / 10)) * 10
      : countIn(min, max);
  // The book taken out and the gap between two heights or records stay small
  const [a, b] = pickPair(op, () => {
    let [x, y] = [pick(s.a), pick(s.b)];
    while (op === '-' && x - y > 90) [x, y] = [pick(s.a), pick(s.b)];
    return [x, y];
  });
  return {
    subtopic: '생활 속 소수의 덧셈과 뺄셈',
    context,
    question: s.ask(dec(a), dec(b)),
    hint: `${op === '+' ? '늘어난 뒤의 양이나 모두 모은 양은 더해서 구해요.' : '두 양의 차이는 큰 수에서 작은 수를 빼서 구해요.'} 식을 세우고 소수점을 맞추어 계산해 보세요.`,
    correctAnswer: (op === '+' ? a + b : a - b) / 100,
    explanations: steps(
      ['식 세우기', `${why} 식으로 쓰면 ${dec(a)} ${op} ${is(dec(b))}.`],
      ...working(a, b, op, (result) => ` 답은 ${is(`${result}${unit}`)}.`),
    ),
  };
}

// first and second say what each calculation is for; last says the answer as the question asked it
const LONG_STORIES: {
  ops: [Op, Op];
  context: string;
  titles: [string, string];
  ask: (a: string, b: string, c: string) => string;
  first: (a: string, b: string) => string;
  second: (c: string) => string;
  last: (result: string) => string;
}[] = [
  {
    ops: ['+', '-'],
    context: '수조의 물',
    titles: ['물을 부은 뒤의 양 구하기', '물을 퍼낸 뒤의 양 구하기'],
    ask: (a, b, c) =>
      `수조에 물이 ${a}L 있었습니다. 물을 ${b}L 더 붓고 ${c}L를 퍼냈습니다. 수조에 남은 물은 몇 L인가요?`,
    first: (a, b) => `처음 있던 물 ${a}L에 더 부은 물 ${b}L를 더해요.`,
    second: (c) => `물을 부은 뒤의 양에서 퍼낸 물 ${c}L를 빼요.`,
    last: (result) => `수조에 남은 물은 ${result}L예요.`,
  },
  {
    ops: ['-', '-'],
    context: '남은 리본',
    titles: ['상자를 묶고 남은 길이 구하기', '꽃을 묶고 남은 길이 구하기'],
    ask: (a, b, c) =>
      `리본 ${a}m 중에서 상자를 묶는 데 ${b}m, 꽃을 묶는 데 ${c}m를 사용했습니다. 남은 리본은 몇 m인가요?`,
    first: (a, b) => `리본 ${a}m에서 상자를 묶는 데 쓴 ${b}m를 빼요.`,
    second: (c) => `상자를 묶고 남은 길이에서 꽃을 묶는 데 쓴 ${c}m를 빼요.`,
    last: (result) => `남은 리본은 ${result}m예요.`,
  },
  {
    ops: ['+', '+'],
    context: '상자의 무게',
    titles: ['과일의 무게 구하기', '상자의 무게까지 더하기'],
    ask: (a, b, c) =>
      `귤 ${a}kg과 감 ${b}kg을 무게가 ${c}kg인 빈 상자에 담았습니다. 과일을 담은 상자의 무게는 모두 몇 kg인가요?`,
    first: (a, b) => `귤의 무게 ${a}kg에 감의 무게 ${b}kg을 더해요.`,
    second: (c) => `과일의 무게에 빈 상자의 무게 ${c}kg을 더해요.`,
    last: (result) => `과일을 담은 상자의 무게는 모두 ${result}kg이에요.`,
  },
];

function longStory(): Body {
  const { ops, context, titles, ask, first, second, last } = pickOne(LONG_STORIES);
  const run = (x: number, y: number, op: Op) => (op === '+' ? x + y : x - y);
  const pick = (): [number, number, number] => [
    countIn(11, 29) * 10,
    countIn(12, 79),
    randomInt(2, 8) * 10,
  ];
  let [a, b, c] = pick();
  let between = run(a, b, ops[0]);
  while (
    regroups(a, b, ops[0]) > 1 ||
    regroups(between, c, ops[1]) > 1 ||
    run(between, c, ops[1]) <= 0 ||
    [a, b, c].includes(run(between, c, ops[1]))
  ) {
    [a, b, c] = pick();
    between = run(a, b, ops[0]);
  }
  const result = run(between, c, ops[1]);
  return {
    subtopic: '두 번 계산하는 소수 문제',
    context,
    question: ask(dec(a), dec(b), dec(c)),
    hint: '앞에서부터 차례로 한 번씩 계산해요. 소수점을 맞추는 것도 잊지 마세요.',
    correctAnswer: result / 100,
    explanations: steps(
      [
        titles[0],
        // a has one decimal place and b has two
        `${first(dec(a), dec(b))}\n${josa(dec(a), '을')} ${josa((a / 100).toFixed(2), '으로')} 생각하고 소수점을 맞추어 계산해요.\n${dec(a)} ${ops[0]} ${dec(b)} = ${is(dec(between))}.`,
      ],
      [titles[1], `${second(dec(c))}\n${dec(between)} ${ops[1]} ${dec(c)} = ${is(dec(result))}.`],
      ['답 구하기', last(dec(result))],
    ),
  };
}

const TYPES: Record<Difficulty, (() => Body)[]> = {
  easy: [
    () => gridReading('easy'),
    () => writing('easy'),
    () => reading('easy'),
    () => composing('easy'),
    () => placeValue('easy'),
    () => relation('easy'),
    () => comparing('easy'),
    () => tenths('+'),
    () => tenths('-'),
    () => story('easy'),
  ],
  medium: [
    () => gridReading('medium'),
    () => writing('medium'),
    () => reading('medium'),
    () => composing('medium'),
    () => placeValue('medium'),
    () => relation('medium'),
    () => comparing('medium'),
    () => blankDigit('medium'),
    lastZero,
    () => hundredths('medium', '+'),
    () => hundredths('medium', '-'),
    () => uneven('medium', '+'),
    () => uneven('medium', '-'),
    () => fixing('medium'),
    () => story('medium'),
  ],
  hard: [
    () => composing('hard'),
    sameDigit,
    () => relation('hard'),
    () => blankDigit('hard'),
    cards,
    () => hundredths('hard', '+'),
    () => hundredths('hard', '-'),
    () => uneven('hard', '+'),
    () => uneven('hard', '-'),
    () => fixing('hard'),
    unknown,
    longStory,
  ],
};

export function generateDecimalAddProblem(difficulty: Difficulty): Problem {
  return {
    id: `decimalAdd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'decimalAdd',
    difficulty,
    answerType: 'number',
    ...pickOne(TYPES[difficulty])(),
  };
}
