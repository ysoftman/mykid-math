import type { Difficulty, Problem } from '../../types/math';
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

const MAN = 10_000;
const EOK = MAN * MAN;
const JO = EOK * MAN;

// Names of the places from the ones up
export const PLACES = [
  '일',
  '십',
  '백',
  '천',
  '만',
  '십만',
  '백만',
  '천만',
  '억',
  '십억',
  '백억',
  '천억',
  '조',
  '십조',
  '백조',
  '천조',
];
// What each group of four digits is counted in, from the ones up
export const GROUP_UNITS = ['', '만', '억', '조'];
const DIGIT_NAMES = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];

// "35274060" → ["3527", "4060"], cut every four digits from the ones
export const digitGroups = (n: number | string): string[] =>
  String(n).match(/.{1,4}(?=(?:.{4})*$)/g) ?? [];

// One entry per group that is not 0, highest first
const mapGroups = (n: number | string, name: (group: string, unit: string) => string) => {
  const groups = digitGroups(n);
  return groups.flatMap((group, i) =>
    Number(group) ? [name(group, GROUP_UNITS[groups.length - 1 - i])] : [],
  );
};

// 352000000 → "3억 5200만". The space does not break, so a number stays on one line.
export const writeNumber = (n: number | string) =>
  mapGroups(n, (group, unit) => `${Number(group)}${unit}`).join('\u00a0') || '0';

// A 1 is silent before 십, 백, 천: 1110 is "천백십"
const readGroup = (group: string) =>
  [...group.padStart(4, '0')]
    .map((digit, i) => {
      if (digit === '0') return '';
      return `${digit === '1' && i < 3 ? '' : DIGIT_NAMES[Number(digit)]}${['천', '백', '십', ''][i]}`;
    })
    .join('');

// 35204 → "삼만 오천이백사". 10000 is "만", while 1억 and 1조 are "일억" and "일조".
export const readNumber = (n: number | string) =>
  mapGroups(n, (group, unit) => `${readGroup(group)}${unit}`)
    .join(' ')
    .replace(/^일만/, '만') || '영';

// Digits of n that stand for the values in its places: 5 at place 6 is 5000000
const digitAt = (n: number, place: number) => Math.floor(n / 10 ** place) % 10;
const hideDigit = (n: number, place: number) => {
  const digits = String(n);
  const at = digits.length - 1 - place;
  return `${digits.slice(0, at)}?${digits.slice(at + 1)}`;
};
const endsInConsonant = (text: number | string) => josa(text, '이').endsWith('이');
// 오천이백이라고, 오천이백사라고
const quote = (text: string) => `${text}${endsInConsonant(text) ? '이라고' : '라고'}`;
const is = (text: number | string) => `${text}${copula(text)}`;
const CIRCLED = '①②③';
const choiceLines = (options: string[]) => options.map((o, i) => `\n${CIRCLED[i]} ${o}`).join('');
// "네 자리 수", "열세 자리 수"
const COUNT_NAMES = '영 한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두 열세 열네'.split(' ');
const lengthName = (n: number) => `${COUNT_NAMES[String(n).length]} 자리 수`;
const distinctDigits = (count: number) => shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, count);
const toNumber = (digits: number[]) => Number(digits.join(''));

// Two to four digits, at most two of them not 0, such as 3050
function plainGroup(): number {
  const [a, b] = distinctDigits(2);
  return pickOne([
    a * 10,
    a * 100,
    a * 1000,
    a * 10 + b,
    a * 100 + b,
    a * 100 + b * 10,
    a * 1000 + b * 10,
    a * 1000 + b * 100,
  ]);
}

// Numbers easily taken for n: two neighboring digits swapped, or one 0 too many or too few
function lookalikes(n: number, min: number, max: number): number[] {
  const d = String(n);
  const swapped = Array.from({ length: d.length - 1 }, (_, i) =>
    Number(d.slice(0, i) + d[i + 1] + d[i] + d.slice(i + 2)),
  );
  const others = new Set([...swapped, n * 10, n / 10]);
  return [...others].filter((m) => m !== n && Number.isInteger(m) && m >= min && m <= max);
}

// Two of the three share the first digit, and the third may look large but have one digit fewer
function numbersToCompare(length: number): number[] {
  const unit = 10 ** (length - 2);
  const lead = randomInt(1, 8) * 10;
  const [a, b] = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const [c, d, e] = distinctDigits(3);
  const next = unit / 10;
  return [
    (lead + a) * unit + c * next,
    (lead + b) * unit + d * next,
    pickOne([(90 + e) * next, (lead + a) * unit + e * next]),
  ];
}

// Why one of two different numbers is the larger, in the order a child compares them: the number of
// digits first, then digit by digit from the highest place
function compareLine(mine: number, other: number, show: (n: number) => string): string {
  const [a, b] = [String(mine), String(other)];
  const word = mine > other ? '커요' : '작아요';
  if (a.length !== b.length) {
    return `${josa(show(mine), '은')} ${lengthName(mine)}라서 ${lengthName(other)}인 ${show(other)}보다 ${word}.`;
  }
  const at = [...a].findIndex((digit, i) => digit !== b[i]);
  const place = PLACES[a.length - 1 - at];
  return `${josa(show(mine), '과')} ${josa(show(other), '은')} ${place}의 자리에서 처음 달라요.\n${a[at]} ${mine > other ? '>' : '<'} ${because(b[at])} ${josa(show(mine), '이')} 더 ${word}.`;
}

// How many times a smaller unit goes into 억 and 조
const UNIT_STEPS = [
  { big: '억', small: '1000만', count: 10, why: '1000만이 10개이면 1억이에요.' },
  {
    big: '억',
    small: '100만',
    count: 100,
    why: '100만이 10개이면 1000만이에요.\n1000만이 10개이면 1억이에요.\n그래서 1억은 100만이 100개인 수예요.',
  },
  { big: '조', small: '1000억', count: 10, why: '1000억이 10개이면 1조예요.' },
  {
    big: '조',
    small: '100억',
    count: 100,
    why: '100억이 10개이면 1000억이에요.\n1000억이 10개이면 1조예요.\n그래서 1조는 100억이 100개인 수예요.',
  },
];

const TYPES = {
  easy: ['ten_thousand', 'write', 'expanded', 'read', 'skip_easy', 'compare'],
  medium: [
    'unit_count',
    'zeros',
    'digit_value',
    'read',
    'skip',
    'compare',
    'cards',
    'money',
    'more_less',
  ],
  hard: [
    'relation',
    'zeros',
    'times',
    'read',
    'skip',
    'skip_back',
    'digit_box',
    'compare',
    'more_less',
  ],
} as const;

// Only for numbers up to 천만
const PLACE_HINT = '자리 이름은 일의 자리부터 왼쪽으로 일, 십, 백, 천, 만, 십만, 백만, 천만이에요.';

export function generateBigNumbersProblem(difficulty: Difficulty): Problem {
  const id = `big_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'bigNumbers' as const, difficulty, answerType: 'number' as const };

  if (type === 'ten_thousand') {
    const have = randomInt(1, 9);
    const gap = pickOne([1, 10, 100, 1000, 2000, 3000, 4000, 5000]);
    const near = MAN - gap;
    const [unit, count] = pickOne([
      [1000, 10],
      [100, 100],
    ]);
    const hundreds = randomInt(91, 99);
    const ten: Step = ['10000 알아보기', '1000이 10개인 수가 10000이에요.'];
    const hundred =
      '100이 10개이면 1000이에요.\n1000이 10개이면 10000이에요.\n그래서 10000은 100이 100개인 수예요.';
    // 6000 is counted in thousands; 9990 is a few steps short of 9999, the number just before 10000
    const byThousands = gap >= 1000;
    const item: { question: string; answer: number; hint: string; why: Step; last: Step } = pickOne(
      [
        {
          question: `1000이 ${have}개 있습니다. 1000이 몇 개 더 있으면 10000이 되나요?`,
          answer: 10 - have,
          hint: '10000은 1000이 10개인 수예요.',
          why: ten,
          last: [
            '더 필요한 수 구하기',
            `지금 ${have}개가 있으니까 10 - ${have} = ${10 - have}개 더 있어야 해요.`,
          ],
        },
        {
          question: `1000원짜리 지폐가 ${have}장 있습니다. 10000원이 되려면 1000원짜리 지폐가 몇 장 더 있어야 하나요?`,
          answer: 10 - have,
          hint: '1000원짜리 지폐 10장이 10000원이에요.',
          why: ['10000원 알아보기', '1000원짜리 지폐 10장이 10000원이에요.'],
          last: [
            '더 필요한 수 구하기',
            `지금 ${have}장이 있으니까 10 - ${have} = ${10 - have}장 더 있어야 해요.`,
          ],
        },
        {
          question: `${near}에 얼마를 더하면 10000이 되나요?`,
          answer: gap,
          hint: byThousands
            ? '두 수가 각각 천이 몇 개인 수인지 생각해 보세요.'
            : gap === 1
              ? '수를 차례로 셀 때 두 수가 얼마나 떨어져 있는지 떠올려 보세요.'
              : '10000은 9999 바로 다음 수예요. 9999까지 얼마나 남았는지 먼저 세어 보세요.',
          why: byThousands
            ? [
                '1000이 몇 개인지 알아보기',
                `${josa(near, '은')} 1000이 ${near / 1000}개인 수예요.\n10000은 1000이 10개인 수예요.`,
              ]
            : ['10000 알아보기', '10000은 9999보다 1만큼 더 큰 수예요.'],
          last: [
            '더할 수 구하기',
            byThousands
              ? `1000이 10 - ${near / 1000} = ${gap / 1000}개 더 있어야 해요.\n그래서 ${josa(gap, '을')} 더해야 해요.`
              : gap === 1
                ? `${near} + 1 = 10000이라서 1을 더해야 해요.`
                : `${near}에서 9999까지는 ${gap - 1}만큼이에요. 거기서 1만큼 더 가면 10000이에요.\n${gap - 1} + 1 = ${because(gap)} ${josa(gap, '을')} 더해야 해요.`,
          ],
        },
        {
          question: `100이 ${hundreds}개 있습니다. 100이 몇 개 더 있으면 10000이 되나요?`,
          answer: 100 - hundreds,
          hint: '10000은 100이 100개인 수예요.',
          why: ['10000 알아보기', hundred],
          last: [
            '더 필요한 수 구하기',
            `지금 ${hundreds}개가 있으니까 100 - ${hundreds} = ${100 - hundreds}개 더 있어야 해요.`,
          ],
        },
        {
          question: `10000은 ${josa(unit, '이')} 몇 개인 수인가요?`,
          answer: count,
          hint:
            unit === 1000
              ? '1000부터 1000씩 세어 10000까지 가 보세요.'
              : '100이 몇 개이면 1000인지, 1000이 몇 개이면 10000인지 차례로 생각해 보세요.',
          why: [
            '작은 수부터 모으기',
            unit === 1000
              ? '1000씩 세면 1000, 2000, 3000처럼 커져요.\n8000, 9000 다음이 10000이에요.'
              : '100이 10개이면 1000이에요.\n1000이 10개이면 10000이에요.',
          ],
          last: [
            '개수 구하기',
            unit === 1000
              ? '1000씩 10번 세었으니까 10000은 1000이 10개인 수예요.'
              : '100이 10개씩 10묶음이라서 10000은 100이 100개인 수예요.',
          ],
        },
      ],
    );
    return {
      ...base,
      subtopic: '10000 알아보기',
      question: item.question,
      hint: item.hint,
      correctAnswer: item.answer,
      explanations: steps(item.why, item.last),
    };
  }

  if (type === 'write') {
    const digits = distinctDigits(5);
    // Sometimes a place is left out of the question and gets a 0
    if (Math.random() < 0.5) digits[randomInt(1, 4)] = 0;
    const n = toNumber(digits);
    const filled = [0, 1, 2, 3, 4].filter((place) => digitAt(n, place) > 0);
    const place = pickOne(filled);
    const count = digitAt(n, place);
    const parts = shuffle(filled).map((p) => `${josa(10 ** p, '이')} ${digitAt(n, p)}개`);
    return {
      ...base,
      subtopic: '다섯 자리 수 쓰기',
      question: `${parts.join(', ')}인 수를 표에 썼습니다. ?에 알맞은 숫자는 무엇인가요?`,
      visual: { kind: 'place-value', digits: hideDigit(n, place) },
      hint: '표에서 ?가 어느 자리인지 먼저 찾아보세요.',
      correctAnswer: count,
      explanations: steps(
        ['자리 찾기', `?가 있는 곳은 ${PLACES[place]}의 자리예요.`],
        [
          '숫자 쓰기',
          `${PLACES[place]}의 자리 숫자는 ${josa(10 ** place, '이')} 몇 개인지 나타내요.\n${josa(10 ** place, '이')} ${count}개라서 ?에 알맞은 숫자는 ${is(count)}.`,
        ],
      ),
    };
  }

  if (type === 'expanded') {
    const n = toNumber(distinctDigits(5));
    const place = randomInt(0, 4);
    const digit = digitAt(n, place);
    const value = digit * 10 ** place;
    const sum = [4, 3, 2, 1, 0].map((p) => (p === place ? '□' : digitAt(n, p) * 10 ** p));
    return {
      ...base,
      subtopic: '각 자리 숫자가 나타내는 값의 합',
      question: `${n} = ${sum.join(' + ')}입니다. □에 알맞은 수는 얼마인가요?`,
      hint: '□는 어느 자리 숫자가 나타내는 값인지 찾아보세요. 같은 숫자라도 자리에 따라 나타내는 값이 달라요.',
      correctAnswer: value,
      explanations: steps(
        [
          '빠진 자리 찾기',
          `${n}에서 ${PLACES[place]}의 자리 숫자 ${josa(digit, '이')} 나타내는 값이 빠졌어요.`,
        ],
        [
          '나타내는 값 구하기',
          `${PLACES[place]}의 자리 숫자 ${josa(digit, '은')} ${josa(10 ** place, '이')} ${digit}개라는 뜻이에요.\n그래서 □에 알맞은 수는 ${is(value)}.`,
        ],
      ),
    };
  }

  if (type === 'read') {
    const make = {
      easy: () => {
        const digits = distinctDigits(5);
        for (const at of shuffle([1, 2, 3, 4]).slice(0, randomInt(1, 2))) digits[at] = 0;
        return toNumber(digits);
      },
      medium: () => plainGroup() * MAN + pickOne([0, 100, 1000]) * randomInt(2, 9),
      hard: () =>
        Math.random() < 0.5
          ? // At most 십조, so the digits can still be counted
            pickOne([randomInt(2, 9), randomInt(2, 9) * 10]) * JO + plainGroup() * EOK
          : plainGroup() * EOK + plainGroup() * MAN,
    }[difficulty];
    const [min, max] = {
      easy: [MAN, 99_999],
      medium: [MAN, EOK - 1],
      hard: [EOK, 100 * JO - 1],
    }[difficulty];
    let n = make();
    // 90000000 looks like 9000000 only
    while (lookalikes(n, min, max).length < 2) n = make();
    const order = shuffle([n, ...shuffle(lookalikes(n, min, max)).slice(0, 2)]);
    const number = order.indexOf(n) + 1;
    const cut = writeNumber(n);
    const reading = readNumber(n);
    const toRead = Math.random() < 0.5;
    const units = difficulty === 'hard' ? '조, 억, 만' : '만';
    return {
      ...base,
      subtopic: {
        easy: '다섯 자리 수 읽고 쓰기',
        medium: '천만까지의 수 읽고 쓰기',
        hard: '억과 조까지의 수 읽고 쓰기',
      }[difficulty],
      question: toRead
        ? `${josa(n, '을')} 바르게 읽은 것은 몇 번인가요?${choiceLines(order.map(readNumber))}`
        : `${josa(reading, '을')} 수로 바르게 쓴 것은 몇 번인가요?${choiceLines(order.map(String))}`,
      hint: '수는 일의 자리부터 네 자리씩 끊어 읽어요. 숫자가 0인 자리는 읽지 않지만, 수로 쓸 때는 0을 꼭 써야 해요.',
      correctAnswer: number,
      explanations: toRead
        ? steps(
            ['네 자리씩 끊기', `${josa(n, '을')} 일의 자리부터 네 자리씩 끊으면 ${is(cut)}.`],
            [
              '읽기',
              `숫자가 0인 자리는 읽지 않아요.\n${josa(cut, '은')} ${quote(reading)} 읽어요.`,
            ],
            ['답 고르기', `바르게 읽은 것은 ${number}번이에요.`],
          )
        : steps(
            ['숫자로 나타내기', `${josa(reading, '은')} ${is(cut)}.`],
            [
              '빈 자리에 0 쓰기',
              `${units} 뒤에는 숫자를 꼭 네 자리씩 써요.\n빈 자리는 0으로 채워요.\n${digitGroups(n).join('\u00a0')}`,
            ],
            ['답 고르기', `붙여 쓰면 ${because(n)} 답은 ${number}번이에요.`],
          ),
    };
  }

  if (type === 'skip_easy') {
    const place = pickOne([4, 3, 2]);
    const step = 10 ** place;
    const digits = [...distinctDigits(3), 0, 0];
    const from = randomInt(1, 5);
    digits[4 - place] = from;
    const start = toNumber(digits);
    const name = PLACES[place];
    const subtopic = '다섯 자리 수의 뛰어 세기';
    const hint = '뛰어 셀 때 어느 자리 숫자가 바뀌는지 살펴보세요.';
    if (Math.random() < 0.5) {
      const terms = [0, 1, 2, 3].map((i) => start + step * i);
      return {
        ...base,
        subtopic,
        question: `${josa(terms.join(', '), '으로')} 뛰어 세었습니다. 몇씩 뛰어 세었나요?`,
        hint,
        correctAnswer: step,
        explanations: steps(
          [
            '바뀌는 자리 찾기',
            `${josa(terms[0], '과')} ${josa(terms[1], '을')} 비교하면 ${name}의 자리 숫자만 1 커졌어요.`,
          ],
          ['뛰어 센 수 구하기', `${name}의 자리 숫자가 1씩 커지니까 ${step}씩 뛰어 세었어요.`],
        ),
      };
    }
    const times = randomInt(2, 4);
    const terms = Array.from({ length: times + 1 }, (_, i) => start + step * i);
    return {
      ...base,
      subtopic,
      question: `${start}에서 ${step}씩 ${times}번 뛰어 세면 ${name}의 자리 숫자는 무엇이 되나요?`,
      hint,
      correctAnswer: from + times,
      explanations: steps(
        ['바뀌는 자리 찾기', `${step}씩 뛰어 세면 ${name}의 자리 숫자가 1씩 커져요.`],
        [
          '뛰어 세기',
          `${terms.join(' → ')}\n${name}의 자리 숫자는 ${josa(from + times, '이')} 돼요.`,
        ],
      ),
    };
  }

  if (type === 'compare') {
    const values = shuffle(
      numbersToCompare({ easy: 5, medium: randomInt(7, 8), hard: randomInt(9, 13) }[difficulty]),
    );
    const largest = Math.random() < 0.5;
    const target = largest ? Math.max(...values) : Math.min(...values);
    const number = values.indexOf(target) + 1;
    const word = largest ? '큰' : '작은';
    // Hard writes each of the three in its own way
    const styles = difficulty === 'hard' ? shuffle([String, writeNumber, readNumber]) : [String];
    // Five digits are compared as they stand, longer numbers cut into 만, 억 and 조
    const show = difficulty === 'easy' ? String : writeNumber;
    const sorted = [...values].sort((a, b) => b - a);
    const others = values.filter((v) => v !== target);
    const short = sorted[2];
    const sameLength = String(short).length === String(sorted[0]).length;
    const reasons = sameLength
      ? [
          '자리 수가 모두 같아서 높은 자리 숫자부터 차례로 비교해요.',
          ...others.map((other) => compareLine(target, other, show)),
        ]
      : target === short
        ? [`자리 수가 가장 적은 ${josa(show(short), '이')} 가장 작아요.`]
        : [
            `${josa(show(short), '은')} 자리 수가 적어서 가장 작아요.`,
            '남은 두 수는 높은 자리 숫자부터 차례로 비교해요.',
            compareLine(target, sorted[1], show),
          ];
    return {
      ...base,
      subtopic: {
        easy: '다섯 자리 수의 크기 비교',
        medium: '천만까지의 수의 크기 비교',
        hard: '억과 조까지의 수의 크기 비교',
      }[difficulty],
      question: `가장 ${word} 수는 몇 번인가요?${choiceLines(values.map((v, i) => styles[i % styles.length](v)))}`,
      hint: '자리 수가 다르면 자리 수가 많은 수가 더 커요. 자리 수가 같으면 가장 높은 자리 숫자부터 차례로 비교해요.',
      correctAnswer: number,
      explanations: steps(
        [
          {
            easy: '자리 수 알아보기',
            medium: '네 자리씩 끊고 자리 수 알아보기',
            hard: '같은 모양으로 쓰고 자리 수 알아보기',
          }[difficulty],
          values.map((v, i) => `${CIRCLED[i]} ${show(v)} (${lengthName(v)})`).join('\n'),
        ],
        [`가장 ${word} 수 찾기`, reasons.join('\n')],
        ['답 고르기', `${sorted.map(show).join(' > ')}\n가장 ${word} 수는 ${number}번이에요.`],
      ),
    };
  }

  if (type === 'unit_count') {
    const place = pickOne([4, 5, 6]);
    const count = toNumber(distinctDigits(2));
    const n = count * 10 ** place;
    const name = PLACES[place];
    return {
      ...base,
      subtopic: '만, 십만, 백만이 몇 개인 수',
      question: `${josa(n, '은')} ${josa(name, '이')} 몇 개인 수인가요?`,
      hint: `먼저 ${name}의 자리를 찾아보세요. ${PLACE_HINT}`,
      correctAnswer: count,
      explanations: steps(
        [
          `${name} 알아보기`,
          `${josa(name, '은')} ${is(10 ** place)}. 1 뒤에 0이 ${place}개 있어요.`,
        ],
        [
          `0을 ${place}개 가리기`,
          `${n}에서 뒤의 0 ${place}개를 가리면 ${josa(count, '이')} 남아요.`,
        ],
        ['개수 구하기', `그래서 ${josa(n, '은')} ${josa(name, '이')} ${count}개인 수예요.`],
      ),
    };
  }

  if (type === 'zeros') {
    const n =
      difficulty === 'medium'
        ? plainGroup() * MAN + pickOne([0, 10, 100, 1000]) * randomInt(2, 9)
        : pickOne([
            () => plainGroup() * EOK,
            () => plainGroup() * EOK + plainGroup() * MAN,
            () => randomInt(2, 9) * JO + plainGroup() * EOK,
            () => randomInt(2, 9) * JO,
          ])();
    const reading = readNumber(n);
    const cut = writeNumber(n);
    const groups = digitGroups(n);
    // Zeros in each group of four that has any, from the front
    const counts = groups.map((group) => group.split('0').length - 1).filter(Boolean);
    const zeros = counts.reduce((sum, count) => sum + count, 0);
    // 억 and 조 come up only at the level that has them
    const units = difficulty === 'medium' ? '만' : '조, 억, 만';
    return {
      ...base,
      subtopic: '수로 썼을 때 0의 개수',
      question: `${josa(reading, '을')} 수로 쓰면 0은 모두 몇 개인가요?`,
      hint: `먼저 ${units} 단위로 끊어 수로 써 보세요. ${units} 뒤에는 숫자를 꼭 네 자리씩 쓰고, 빈 자리는 0으로 채워요.`,
      correctAnswer: zeros,
      explanations: steps(
        ['끊어서 수로 쓰기', `${josa(reading, '은')} ${is(cut)}.`],
        [
          '빈 자리에 0 쓰기',
          `${units} 뒤에는 숫자를 꼭 네 자리씩 써요.\n빈 자리는 0으로 채워요.\n${groups.join('\u00a0')}`,
        ],
        [
          '0 세기',
          counts.length > 1
            ? `묶음마다 0을 세면 ${counts.map((count) => `${count}개`).join(', ')}예요.\n${counts.join(' + ')} = ${because(zeros)} 0은 모두 ${zeros}개예요.`
            : `0을 세어 보면 모두 ${zeros}개예요.`,
        ],
      ),
    };
  }

  if (type === 'digit_value') {
    const digits = distinctDigits(4);
    const zeros = pickOne([2, 3, 4]);
    const n = toNumber(digits) * 10 ** zeros;
    const place = zeros + randomInt(1, 2);
    const digit = digitAt(n, place);
    const value = digit * 10 ** place;
    const order = shuffle([value * 10, value, value / 10]);
    const number = order.indexOf(value) + 1;
    return {
      ...base,
      subtopic: '숫자가 나타내는 값 고르기',
      question: `${n}에서 숫자 ${josa(digit, '이')} 나타내는 값은 몇 번인가요?${choiceLines(order.map(writeNumber))}`,
      hint: PLACE_HINT,
      correctAnswer: number,
      explanations: steps(
        [
          '네 자리씩 끊기',
          `${josa(n, '을')} 일의 자리부터 네 자리씩 끊으면 ${is(writeNumber(n))}.`,
        ],
        ['자리 찾기', `${josa(digit, '은')} ${PLACES[place]}의 자리 숫자예요.`],
        [
          '나타내는 값 구하기',
          `${PLACES[place]}의 자리 숫자 ${josa(digit, '은')} ${josa(writeNumber(value), '을')} 나타내요.\n그래서 답은 ${number}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'skip') {
    // Counted in 만 or in 억, so the answer stays a short number
    const [unit, size] = difficulty === 'medium' ? (['만', MAN] as const) : (['억', EOK] as const);
    const step = pickOne([10, 100, 1000]);
    const show = (count: number) => writeNumber(count * size);
    const box = '□에 알맞은 수는 무엇인가요?';
    const subtopic = difficulty === 'medium' ? '몇만씩 뛰어 세기' : '몇억씩 뛰어 세기';
    const hint = '뛰어 셀 때 어느 자리 숫자가 바뀌는지 살펴보세요.';
    if (difficulty === 'hard' && Math.random() < 0.4) {
      // Up to the next unit: 9700만 → 1억, 9700억 → 1조
      const [from, fromSize, goal] = pickOne([
        ['만', MAN, '1억'],
        ['억', EOK, '1조'],
      ] as const);
      const times = randomInt(2, 9);
      const left = times * step;
      const start = MAN - left;
      return {
        ...base,
        subtopic,
        question: `${writeNumber(start * fromSize)}에서 ${step}${from}씩 뛰어 세면 몇 번 만에 ${josa(goal, '이')} 되나요?`,
        hint: `${josa(goal, '은')} 10000${josa(from, '과')} 같아요. ${goal}까지 얼마가 남았는지 먼저 구해 보세요.`,
        correctAnswer: times,
        explanations: steps(
          [
            `${goal}까지 남은 수 구하기`,
            `${josa(goal, '은')} 10000${josa(from, '과')} 같아요.\n10000 - ${start} = ${because(left)} ${left}${josa(from, '이')} 남았어요.`,
          ],
          [
            '몇 번인지 구하기',
            `${left}${josa(from, '은')} ${step}${josa(from, '이')} ${times}개인 수예요.\n한 번에 ${step}${from}씩 가니까 ${times}번 만에 ${josa(goal, '이')} 돼요.`,
          ],
        ),
      };
    }
    // Low enough that five more steps stay below 10000만 or 10000억
    const start =
      step === 1000 ? 1000 * randomInt(1, 4) + 100 * randomInt(0, 9) : step * randomInt(12, 90);
    if (Math.random() < 0.5) {
      // Hard may pass a whole 조 on the way: 3조 9000억, 4조, 4조 1000억
      const from =
        difficulty === 'hard' && step === 1000
          ? MAN * randomInt(1, 8) + 1000 * randomInt(1, 9)
          : start;
      const terms = [0, 1, 2, 3].map((i) => show(from + step * i));
      return {
        ...base,
        subtopic,
        question: `${josa(terms.join(', '), '은')} □${unit}씩 뛰어 센 수입니다. ${box}`,
        hint,
        correctAnswer: step,
        explanations: steps(
          [
            '이웃한 두 수 비교하기',
            `${terms[0]}에 ${step}${josa(unit, '을')} 더하면 ${josa(terms[1], '이')} 돼요.\n${terms[1]}에 ${step}${josa(unit, '을')} 더해도 ${josa(terms[2], '이')} 돼요.`,
          ],
          ['뛰어 센 수 구하기', `${step}${unit}씩 커지니까 □에 알맞은 수는 ${is(step)}.`],
        ),
      };
    }
    const times = randomInt(2, 5);
    const jump = step * times;
    const total = start + jump;
    return {
      ...base,
      subtopic,
      question: `${show(start)}에서 ${step}${unit}씩 ${times}번 뛰어 세면 □${josa(unit, '이')} 됩니다. ${box}`,
      hint,
      correctAnswer: total,
      explanations: steps(
        [
          '얼마나 커지는지 구하기',
          `${step}${unit}씩 ${times}번이면 ${step} × ${times} = ${jump}${unit} 커져요.`,
        ],
        [
          '도착한 수 구하기',
          `${start}${unit} + ${jump}${unit} = ${total}${unit}\n그래서 □에 알맞은 수는 ${is(total)}.`,
        ],
      ),
    };
  }

  if (type === 'skip_back') {
    const [unit, size] = pickOne([
      ['만', MAN],
      ['억', EOK],
    ] as const);
    const step = pickOne([10, 100]);
    const times = randomInt(3, 6);
    const start =
      step * randomInt(12, 90) + (step === 100 ? 50 * randomInt(0, 1) : 5 * randomInt(0, 1));
    const jump = step * times;
    return {
      ...base,
      subtopic: '뛰어 세기 전의 수 구하기',
      question: `어떤 수에서 ${step}${unit}씩 ${times}번 뛰어 세었더니 ${josa(writeNumber((start + jump) * size), '이')} 되었습니다. 어떤 수는 □${unit}입니다. □에 알맞은 수는 무엇인가요?`,
      hint: '뛰어 센 만큼 거꾸로 작아지게 세면 처음 수가 나와요.',
      correctAnswer: start,
      explanations: steps(
        [
          '얼마나 커졌는지 구하기',
          `${step}${unit}씩 ${times}번이면 ${step} × ${times} = ${jump}${unit} 커져요.`,
        ],
        [
          '처음 수 구하기',
          `커진 만큼 다시 빼면 처음 수가 나와요.\n${start + jump}${unit} - ${jump}${unit} = ${start}${unit}\n그래서 □에 알맞은 수는 ${is(start)}.`,
        ],
      ),
    };
  }

  if (type === 'cards') {
    const cards = shuffle([0, ...distinctDigits(5)]);
    const largest = Math.random() < 0.5;
    const down = [...cards].sort((a, b) => b - a);
    // The smallest number starts with the smallest card that is not 0
    const up = [...down].reverse();
    const n = toNumber(largest ? down : [up[1], up[0], ...up.slice(2)]);
    // The 0 is never asked for
    const place = pickOne([5, 4, 3, 2, 1].filter((p) => digitAt(n, p) > 0));
    const digit = digitAt(n, place);
    const word = largest ? '큰' : '작은';
    return {
      ...base,
      subtopic: '수 카드로 큰 수 만들기',
      question: `수 카드 ${josa(cards.join(', '), '을')} 한 번씩 모두 사용하여 가장 ${word} 여섯 자리 수를 만들었습니다. 이 수의 ${PLACES[place]}의 자리 숫자는 무엇인가요?`,
      hint: largest
        ? '높은 자리에 큰 숫자를 놓을수록 수가 커져요.'
        : '높은 자리에 작은 숫자를 놓을수록 수가 작아져요. 맨 앞자리에는 0을 놓을 수 없어요.',
      correctAnswer: digit,
      explanations: steps(
        !largest && [
          '맨 앞자리 정하기',
          `높은 자리에 작은 숫자를 놓을수록 수가 작아져요.\n하지만 맨 앞에 0을 놓으면 여섯 자리 수가 안 돼요.\n그래서 0 다음으로 작은 ${josa(up[1], '을')} 맨 앞에 놓아요.`,
        ],
        [
          `가장 ${word} 수 만들기`,
          largest
            ? `높은 자리에 큰 숫자를 놓을수록 수가 커져요.\n큰 숫자부터 차례로 놓으면 ${is(n)}.`
            : `남은 숫자는 작은 것부터 차례로 놓아요.\n가장 작은 수는 ${is(n)}.`,
        ],
        ['자리 숫자 찾기', `${n}에서 ${PLACES[place]}의 자리 숫자는 ${is(digit)}.`],
      ),
    };
  }

  if (type === 'money') {
    const [a, b, c] = [randomInt(1, 5), randomInt(2, 15), randomInt(1, 9)];
    const total = a * 100 + b * 10 + c;
    return {
      ...base,
      subtopic: '수표와 지폐로 나타낸 금액',
      question: `${KID_CALL}네 가족은 은행에서 100만\u00a0원짜리 수표 ${a}장, 10만\u00a0원짜리 수표 ${b}장, 만\u00a0원짜리 지폐 ${c}장을 찾았습니다. 찾은 돈은 모두 □만\u00a0원입니다. □에 알맞은 수는 무엇인가요?`,
      hint: '수표와 지폐가 각각 몇만 원인지 구한 다음 더해 보세요. 10만 원짜리가 열 장이면 100만 원이에요.',
      correctAnswer: total,
      explanations: steps(
        [
          '종류별 금액 구하기',
          `100만 원짜리 ${a}장은 ${a * 100}만 원이에요.\n10만 원짜리 ${b}장은 ${b * 10}만 원이에요.\n만 원짜리 ${c}장은 ${c}만 원이에요.`,
        ],
        [
          '모두 더하기',
          `${a * 100}만 + ${b * 10}만 + ${c}만 = ${total}만\n찾은 돈은 모두 ${total}만 원이라서 □에 알맞은 수는 ${is(total)}.`,
        ],
      ),
    };
  }

  if (type === 'more_less') {
    const digits = distinctDigits(4);
    const zeros = difficulty === 'medium' ? pickOne([3, 4]) : pickOne([5, 6, 7, 8]);
    const n = toNumber(digits) * 10 ** zeros;
    const more = Math.random() < 0.5;
    // Only places from 만 up, and the digit stays between 1 and 9 so no other place changes
    const spots = [0, 1, 2, 3]
      .map((i) => zeros + i)
      .filter((place) => place >= (difficulty === 'medium' ? 4 : 7))
      .flatMap((place) =>
        (difficulty === 'medium' ? [1] : [2, 3, 4])
          .map((by) => ({ place, by, digit: digitAt(n, place) + (more ? by : -by) }))
          .filter(({ digit }) => digit >= 1 && digit <= 9),
      );
    if (spots.length === 0) return generateBigNumbersProblem(difficulty);
    const { place, by, digit } = pickOne(spots);
    const amount = by * 10 ** place;
    const result = n + (more ? amount : -amount);
    const old = digitAt(n, place);
    const word = more ? '큰' : '작은';
    return {
      ...base,
      subtopic: '더 큰 수와 더 작은 수',
      question: `${writeNumber(n)}보다 ${writeNumber(amount)} 더 ${word} 수를 표에 썼습니다. ?에 알맞은 숫자는 무엇인가요?`,
      visual: { kind: 'place-value', digits: hideDigit(result, place) },
      hint: '표에서 ?가 어느 자리인지 찾고, 처음 수의 그 자리 숫자가 어떻게 바뀌는지 생각해 보세요.',
      correctAnswer: digit,
      explanations: steps(
        [
          '바뀌는 자리 찾기',
          // "1만은 만이 1개인 수" would say nothing
          `${
            amount === MAN
              ? `1만 더 ${word} 수는 `
              : `${josa(writeNumber(amount), '은')} ${josa(PLACES[place], '이')} ${by}개인 수예요.\n그래서 `
          }${PLACES[place]}의 자리 숫자만 ${by} ${more ? '커져요' : '작아져요'}.\n다른 자리 숫자는 그대로예요.`,
        ],
        [
          '숫자 구하기',
          `${writeNumber(n)}에서 ${PLACES[place]}의 자리 숫자는 ${is(old)}.\n${old} ${more ? '+' : '-'} ${by} = ${because(digit)} ?에 알맞은 숫자는 ${is(digit)}.`,
        ],
      ),
    };
  }

  if (type === 'relation') {
    const { big, small, count, why } = pickOne(UNIT_STEPS);
    const forward = Math.random() < 0.5;
    const groups = randomInt(forward ? 1 : 2, 9);
    const total = count * groups;
    if (forward) {
      return {
        ...base,
        subtopic: '억과 조 알아보기',
        question: `${groups}${josa(big, '은')} ${josa(small, '이')} 몇 개인 수인가요?`,
        hint: `${josa(small, '이')} 몇 개 모이면 1${josa(big, '이')} 되는지 먼저 생각해 보세요.`,
        correctAnswer: total,
        explanations: steps(
          [`1${big} 알아보기`, why],
          [
            '개수 구하기',
            groups === 1
              ? `1${josa(big, '은')} ${josa(small, '이')} ${total}개인 수예요.`
              : `${groups}${josa(big, '은')} 1${josa(big, '이')} ${groups}개인 수예요.\n${josa(small, '이')} ${count}개씩 ${groups}묶음이니까 ${count} × ${groups} = ${total}개예요.`,
          ],
        ),
      };
    }
    return {
      ...base,
      subtopic: '억과 조 알아보기',
      question: `${josa(small, '이')} ${total}개인 수는 □${big}입니다. □에 알맞은 수는 무엇인가요?`,
      hint: `${josa(small, '이')} 몇 개 모이면 1${josa(big, '이')} 되는지 먼저 생각해 보세요.`,
      correctAnswer: groups,
      explanations: steps(
        [`1${big} 알아보기`, why],
        [
          `${count}개씩 묶기`,
          `${josa(small, '이')} ${count}개 모일 때마다 1${josa(big, '이')} 돼요.\n${total}개는 ${count}개씩 ${groups}묶음이에요.\n${total} ÷ ${count} = ${because(groups)} □에 알맞은 수는 ${is(groups)}.`,
        ],
      ),
    };
  }

  if (type === 'times') {
    const [same, ...others] = distinctDigits(4);
    const gap = randomInt(1, 3);
    const first = randomInt(0, 4 - gap);
    const digits = Array.from({ length: 5 }, (_, i) =>
      i === first || i === first + gap ? same : (others.pop() ?? same),
    );
    const n = toNumber(digits) * 10 ** randomInt(4, 5);
    const place = String(n).length - 1 - first;
    const [front, back] = [place, place - gap];
    const answer = 10 ** gap;
    const value = (p: number) => writeNumber(same * 10 ** p);
    const tens = Array(gap).fill(10).join(' × ');
    return {
      ...base,
      subtopic: '숫자가 나타내는 값이 몇 배인지 구하기',
      question: `${n}에서 앞의 ${josa(same, '이')} 나타내는 값은 뒤의 ${josa(same, '이')} 나타내는 값의 몇 배인가요?`,
      hint: '한 자리 왼쪽으로 갈 때마다 나타내는 값이 열 배가 돼요. 두 숫자가 몇 자리 떨어져 있는지 세어 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '네 자리씩 끊기',
          `${josa(n, '을')} 일의 자리부터 네 자리씩 끊으면 ${is(writeNumber(n))}.`,
        ],
        [
          '나타내는 값 알아보기',
          `앞의 ${josa(same, '은')} ${PLACES[front]}의 자리 숫자라서 ${josa(value(front), '을')} 나타내요.\n뒤의 ${josa(same, '은')} ${PLACES[back]}의 자리 숫자라서 ${josa(value(back), '을')} 나타내요.`,
        ],
        [
          '몇 배인지 구하기',
          gap === 1
            ? '두 숫자는 한 자리 떨어져 있어요.\n한 자리 왼쪽으로 가면 값이 10배가 되니까 답은 10배예요.'
            : `두 숫자는 ${gap === 2 ? '두' : '세'} 자리 떨어져 있어요.\n한 자리 왼쪽으로 갈 때마다 값이 10배가 돼요.\n${tens} = ${because(answer)} 답은 ${answer}배예요.`,
        ],
      ),
    };
  }

  // digit_box: 8억 □500만 > 8억 6200만
  const [high, low, lowSize] = pickOne([
    ['억', '만', MAN],
    ['조', '억', EOK],
  ] as const);
  const lead = randomInt(2, 9);
  const digit = randomInt(3, 7);
  const [mine, other] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).map((h) => h * 100);
  const greater = Math.random() < 0.5;
  const right = writeNumber((lead * MAN + digit * 1000 + other) * lowSize);
  const fits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) =>
    greater ? x * 1000 + mine > digit * 1000 + other : x * 1000 + mine < digit * 1000 + other,
  );
  const sign = greater ? '>' : '<';
  const place = PLACES[low === '만' ? 7 : 11];
  return {
    ...base,
    subtopic: '□ 안에 들어갈 수 있는 숫자의 개수',
    question: `${lead}${high}\u00a0□${mine}${low} ${sign} ${right}입니다. 1부터 9까지의 숫자 중에서 □ 안에 들어갈 수 있는 숫자는 모두 몇 개인가요?`,
    hint: `${high} 앞의 수가 같아요. 그다음으로 높은 ${place}의 자리 숫자를 비교해 보세요. 그 자리 숫자가 같을 때는 다음 자리도 봐야 해요.`,
    correctAnswer: fits.length,
    explanations: steps(
      [
        '높은 자리부터 비교하기',
        `두 수 모두 ${lead}${josa(high, '으로')} 시작해요.\n그래서 ${place}의 자리 숫자인 □와 ${josa(digit, '을')} 비교해요.\n□가 ${digit}보다 ${greater ? '크면' : '작으면'} 알맞아요.`,
      ],
      [
        `□가 ${digit}일 때 알아보기`,
        `□가 ${digit}${endsInConsonant(digit) ? '이면' : '면'} ${place}의 자리 숫자가 같아서 다음 자리를 비교해요.\n${digit * 1000 + mine}${josa(low, '은')} ${digit * 1000 + other}${low}보다 ${mine > other ? '커요' : '작아요'}.\n그래서 ${josa(digit, '은')} 들어갈 수 ${fits.includes(digit) ? '있어요' : '없어요'}.`,
      ],
      [
        '숫자 세기',
        `□ 안에 들어갈 수 있는 숫자는 ${is(fits.join(', '))}.\n모두 ${fits.length}개예요.`,
      ],
    ),
  };
}
