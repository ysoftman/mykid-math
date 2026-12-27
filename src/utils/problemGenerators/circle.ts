import type { Difficulty, Problem, ProblemVisual, StepExplanation } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Visual = Extract<ProblemVisual, { kind: 'circle' }>;
interface Draft {
  subtopic: string;
  question: string;
  visual?: Visual;
  hint: string;
  correctAnswer: number;
  explanations: StepExplanation[];
}

const cm = (n: number | string) => `${n}cm`;
const cm2 = (n: number | string) => `${n}cm²`;
const piNote = (pi: number) => `(단, 원주율은 ${josa(pi, '으로')} 계산합니다)`;
// 원주율 has two decimals at most, so rounding here only drops floating point noise
const round = (n: number) => Math.round(n * 100) / 100;
const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

// "20 × 3 = 60과 4 × 3 = 12를 더하면 돼요.": a product split in two that are added up
const addUp = ([[a, b], [c, d]]: [number, number][]) =>
  `${a} × ${b} = ${josa(round(a * b), '과')} ${c} × ${d} = ${josa(round(c * d), '을')} 더하면 돼요.`;

// One more line on how to do "left × right" in the head. Empty when the times table is enough.
function inHead(left: number, right: number): string {
  const lead = `\n${josa(`${left} × ${right}`, '은')} `;
  if (Number.isInteger(left) && Number.isInteger(right)) {
    if ((left < 10 && right < 10) || left % 10 === 0 || right % 10 === 0) return '';
    const ones = right % 10;
    if (right >= 10)
      return `${lead}${addUp([
        [left, right - ones],
        [left, ones],
      ])}`;
    // Nothing is carried in 12 × 4, so the digits can be multiplied one by one
    if ((left % 10) * right < 10) return '';
    return `${lead}${addUp([
      [left - (left % 10), right],
      [left % 10, right],
    ])}`;
  }
  const wholeFirst = Number.isInteger(left);
  const [whole, decimal] = wholeFirst ? [left, right] : [right, left];
  if (whole === 1 || (whole === 2 && decimal < 10)) return '';
  if (whole === 10) return '\n10을 곱하면 소수점이 오른쪽으로 한 칸 옮겨져요.';
  if (whole % 10 === 0) {
    const tenth = whole / 10;
    const first = wholeFirst ? `${tenth} × ${decimal}` : `${decimal} × ${tenth}`;
    return `${lead}${first} = ${josa(round(tenth * decimal), '을')} 먼저 구하고 10배 하면 돼요.`;
  }
  // 9 × 3.14 is 9 × 3 and 9 × 0.14
  const floor = Math.floor(decimal);
  const rest = round(decimal - floor);
  return `${lead}${addUp(
    wholeFirst
      ? [
          [whole, floor],
          [whole, rest],
        ]
      : [
          [floor, whole],
          [rest, whole],
        ],
  )}`;
}

// How to halve in the head: the largest even number first, then what is left over
function halve(n: number): string {
  const even = Math.floor(n / 2) * 2;
  const rest = round(n - even);
  if (rest === 0 || even === 0) return '';
  return `\n${josa(`${n} ÷ 2`, '은')} ${even} ÷ 2 = ${josa(even / 2, '과')} ${rest} ÷ 2 = ${josa(round(rest / 2), '을')} 더하면 돼요.`;
}

// How to take away a decimal in the head: the whole part first, then the rest
function takeAway(from: number, less: number): string {
  const whole = Math.floor(less);
  const rest = round(less - whole);
  if (rest === 0) return '';
  return `\n${from} - ${whole} = ${round(from - whole)}에서 ${josa(rest, '을')} 더 빼면 돼요.`;
}

// A division is found by trying the multiplication, so no step leaves the numbers of the question
const divide = (total: number, by: number) =>
  `${by}에 얼마를 곱하면 ${josa(total, '이')} 되는지 찾아요.\n${by} × ${round(total / by)} = ${total}\n그래서 ${total} ÷ ${by} = ${round(total / by)}`;

// Lengths that multiply easily with 3.14, the value the curriculum uses
const EASY_LENGTHS = [2, 5, 10, 20, 30, 40, 50];

// For questions that take several steps: half use 3.14, the rest 3 or 3.1 to keep the numbers simple
function pickLength(with314: number[], with3: number[], with31: number[]) {
  const pi = pickOne([3.14, 3.14, 3.14, 3, 3, 3.1]);
  return { pi, length: pickOne(pi === 3.14 ? with314 : pi === 3 ? with3 : with31) };
}

// Two different values from the list, the smaller one first
const pickTwo = (values: number[]) =>
  shuffle(values)
    .slice(0, 2)
    .sort((a, b) => a - b);

// Something round that could really have this diameter
const circleName = (diameter: number) =>
  pickOne(
    diameter <= 5
      ? ['원', '원 모양 단추', '원 모양 스티커']
      : ['원', '원 모양 접시', '원 모양 시계', '원 모양 거울'],
  );
// Things to roll with the object particle, and diameters that suit them
const ROLLERS = [
  { object: '장난감 자동차 바퀴를', name: '바퀴', diameters: [2, 3, 4, 5] },
  { object: '둥근 깡통을', name: '깡통', diameters: [5, 6, 8, 10] },
  { object: '원 모양 접시를', name: '접시', diameters: [10, 12, 15, 20] },
];

const TRUE_FACTS = [
  '원의 둘레를 원주라고 해요.',
  '원주율은 원주를 지름으로 나눈 값이에요.',
  '원의 크기가 달라도 원주율은 같아요.',
  '지름이 길어지면 원주도 길어져요.',
  '원주는 지름의 3배보다 길고 4배보다 짧아요.',
  '지름이 2배가 되면 원주도 2배가 돼요.',
];
const FALSE_FACTS = [
  { text: '큰 원일수록 원주율이 커요.', fix: '원의 크기가 달라도 원주율은 같아요.' },
  {
    text: '원주율은 지름을 원주로 나눈 값이에요.',
    fix: '나누는 순서가 바뀌었어요. 원주율은 원주를 지름으로 나눈 값이에요.',
  },
  {
    text: '원주는 반지름의 약 3배예요.',
    fix: '원주는 지름의 약 3배예요. 반지름으로 따지면 약 6배예요.',
  },
  {
    text: '원주는 지름의 4배보다 길어요.',
    fix: '원주는 지름의 3배보다 길고 4배보다 짧아요.',
  },
  { text: '지름이 달라져도 원주는 같아요.', fix: '지름이 길어지면 원주도 길어져요.' },
  {
    text: '지름이 2배가 되면 원주율도 2배가 돼요.',
    fix: '지름이 2배가 되면 원주는 2배가 되지만 원주율은 그대로예요.',
  },
];

const HALF_OF_DIAMETER = '반지름은 지름의 절반이에요.';
const TWICE_THE_RADIUS = '지름은 반지름의 2배예요.';
const AREA_RULE = '반지름 × 반지름 × 원주율로 구해요.';

function piMeaning(): Draft {
  const pi = 3.14;
  const [first, second] = shuffle(EASY_LENGTHS);
  const [firstAround, secondAround] = [round(first * pi), round(second * pi)];
  const base = {
    subtopic: '원주율의 뜻',
    hint: '원주 ÷ 지름의 값은 원이 크든 작든 똑같아요. 원주와 지름을 모두 아는 원에서 이 값을 먼저 구해 보세요.',
  };
  const divideFirst: Step = [
    '원주 ÷ 지름 구하기',
    `지름이 ${cm(first)}인 원에서 원주를 지름으로 나누어요.\n${firstAround} ÷ ${first} = ${pi}\n곱셈으로 확인하면 ${first} × ${pi} = ${firstAround}${copula(firstAround)}.`,
  ];
  const form = pickOne(['both', 'other', 'next', 'next']);
  if (form === 'both') {
    return {
      ...base,
      question: `지름이 ${cm(first)}인 원의 원주는 ${cm(firstAround)}이고, 지름이 ${cm(second)}인 원의 원주는 ${cm(secondAround)}예요. 원의 크기는 달라도 원주는 똑같이 지름의 몇 배인가요?`,
      correctAnswer: pi,
      explanations: steps(
        [
          `지름이 ${cm(first)}인 원`,
          `원주가 지름의 몇 배인지 나눗셈으로 알아봐요.\n${firstAround} ÷ ${first} = ${pi}`,
        ],
        [
          `지름이 ${cm(second)}인 원`,
          `이 원도 같은 방법으로 나누어요.\n${secondAround} ÷ ${second} = ${pi}`,
        ],
        [
          '원주율의 뜻',
          `원의 크기가 달라도 원주는 지름의 ${pi}배예요.\n이 값을 원주율이라고 해요.`,
        ],
      ),
    };
  }
  if (form === 'other') {
    return {
      ...base,
      question: `지름이 ${cm(first)}인 원의 원주는 ${cm(firstAround)}예요. 지름이 ${cm(second)}인 원의 (원주) ÷ (지름)은 얼마인가요?`,
      correctAnswer: pi,
      explanations: steps(
        divideFirst,
        ['원주율의 뜻', '원주 ÷ 지름의 값을 원주율이라고 해요.\n원주율은 원이 크든 작든 똑같아요.'],
        [
          `지름이 ${cm(second)}인 원`,
          `그래서 지름이 ${cm(second)}인 원도 원주 ÷ 지름의 값은 ${pi}${copula(pi)}.`,
        ],
      ),
    };
  }
  return {
    ...base,
    question: `원주 ÷ 지름은 원의 크기와 상관없이 일정해요. 지름이 ${cm(first)}인 원의 원주가 ${cm(firstAround)}이면 지름이 ${cm(second)}인 원의 원주는 몇 cm인가요?`,
    correctAnswer: secondAround,
    explanations: steps(divideFirst, [
      '원주 구하기',
      `지름이 ${cm(second)}인 원도 원주는 지름의 ${pi}배예요.\n${second} × ${pi} = ${cm(secondAround)}${inHead(second, pi)}`,
    ]),
  };
}

function piFacts(): Draft {
  const askTrue = Math.random() < 0.5;
  const truths = shuffle(TRUE_FACTS).map((text) => ({ text, fix: '' }));
  const choices = shuffle([
    ...truths.slice(0, askTrue ? 1 : 2),
    ...shuffle(FALSE_FACTS).slice(0, askTrue ? 2 : 1),
  ]);
  const number = choices.findIndex((c) => (c.fix === '') === askTrue) + 1;
  const asked = askTrue ? '옳은' : '옳지 않은';
  return {
    subtopic: '원주율에 대한 설명',
    question: [
      `원주와 원주율에 대한 설명으로 ${asked} 것은 몇 번인가요?`,
      ...choices.map((c, i) => `${'①②③'[i]} ${c.text}`),
    ].join('\n'),
    hint: '원주율은 원주가 지름의 몇 배인지 나타내는 수예요. 동전처럼 작은 원과 훌라후프처럼 큰 원에서 이 값이 달라지는지 생각해 보세요.',
    correctAnswer: number,
    explanations: steps(
      [
        '설명을 하나씩 살펴보기',
        choices
          .map((c, i) => `${'①②③'[i]} ${c.fix ? `옳지 않아요. ${c.fix}` : '옳아요.'}`)
          .join('\n'),
      ],
      ['번호 찾기', `${asked} 설명은 ${number}번이에요.`],
    ),
  };
}

function circumference(difficulty: Difficulty): Draft {
  const useRadius = difficulty !== 'easy';
  const pi = 3.14;
  const length = pickOne(useRadius ? [1, 2, 5, 10, 15, 20, 25] : EASY_LENGTHS);
  const diameter = useRadius ? length * 2 : length;
  const answer = round(diameter * pi);
  return {
    subtopic: '원주',
    question: `${useRadius ? '반지름' : '지름'}이 ${cm(length)}인 ${circleName(diameter)}의 원주는 몇 cm인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { [useRadius ? 'radius' : 'diameter']: cm(length) } },
    hint: useRadius
      ? '원주율은 원주가 지름의 몇 배인지 알려 주는 수예요. 먼저 반지름으로 지름을 구해 보세요.'
      : '원의 둘레를 원주라고 해요. 원주가 지름의 몇 배인지 알려 주는 수가 원주율이에요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '원주 구하는 방법',
        '원주율은 원주가 지름의 몇 배인지 나타내요.\n그래서 지름에 원주율을 곱하면 원주예요.',
      ],
      useRadius && ['지름 구하기', `${TWICE_THE_RADIUS}\n${length} × 2 = ${cm(diameter)}`],
      [
        '원주 구하기',
        `지름 × 원주율을 계산해요.\n${diameter} × ${pi} = ${cm(answer)}${inHead(diameter, pi)}`,
      ],
    ),
  };
}

function lengthFromCircumference(askRadius: boolean): Draft {
  const pi = 3.14;
  const diameter = pickOne(askRadius ? [2, 4, 10, 20, 30, 40, 50] : EASY_LENGTHS);
  const around = round(diameter * pi);
  const part = askRadius ? '반지름' : '지름';
  return {
    subtopic: `원주로 ${part} 구하기`,
    question: `원주가 ${cm(around)}인 ${circleName(diameter)}의 ${part}은 몇 cm인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { [askRadius ? 'radius' : 'diameter']: '?' } },
    hint: askRadius
      ? '원주는 지름에 원주율을 곱한 값이에요. 먼저 지름을 구하고, 그 절반인 반지름을 찾아보세요.'
      : '원주는 지름에 원주율을 곱한 값이에요. 원주율에 얼마를 곱하면 이 원주가 되는지 생각해 보세요.',
    correctAnswer: askRadius ? diameter / 2 : diameter,
    explanations: steps(
      [
        '원주와 지름의 관계',
        '지름에 원주율을 곱하면 원주예요.\n그래서 원주를 원주율로 나누면 지름이 나와요.',
      ],
      ['지름 구하기', `${divide(around, pi)}, 지름은 ${cm(diameter)}예요.`],
      askRadius && ['반지름 구하기', `${HALF_OF_DIAMETER}\n${diameter} ÷ 2 = ${cm(diameter / 2)}`],
    ),
  };
}

const areaStep = (
  radius: number,
  pi: number,
  title = '원의 넓이 구하기',
  lead = AREA_RULE,
): Step => [
  title,
  `${lead}\n${radius} × ${radius} × ${pi} = ${radius * radius} × ${pi} = ${cm2(round(radius * radius * pi))}${inHead(radius * radius, pi)}`,
];

function circleArea(difficulty: Difficulty): Draft {
  const useDiameter = difficulty !== 'easy';
  const { pi, length: radius } = pickLength([2, 3, 5], range(4, 8), [2, 3]);
  const value = useDiameter ? radius * 2 : radius;
  return {
    subtopic: '원의 넓이',
    question: `${useDiameter ? '지름' : '반지름'}이 ${cm(value)}인 ${circleName(radius * 2)}의 넓이는 몇 cm²인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { [useDiameter ? 'diameter' : 'radius']: cm(value) } },
    hint: useDiameter
      ? '원의 넓이는 반지름으로 구해요. 먼저 지름을 반으로 나누어 반지름을 구해 보세요.'
      : '원을 잘게 잘라 엇갈려 이어 붙이면 직사각형에 가까워져요. 이 직사각형의 가로와 세로가 원의 무엇과 같은지 떠올려 보세요.',
    correctAnswer: round(radius * radius * pi),
    explanations: steps(
      [
        '원의 넓이 구하는 방법',
        '원을 잘게 잘라 이어 붙이면 직사각형에 가까워져요.\n가로는 원주의 반(반지름 × 원주율), 세로는 반지름이에요.\n그래서 원의 넓이는 반지름 × 반지름 × 원주율이에요.',
      ],
      useDiameter && ['반지름 구하기', `${HALF_OF_DIAMETER}\n${value} ÷ 2 = ${cm(radius)}`],
      areaStep(radius, pi),
    ),
  };
}

function semicircleArea(): Draft {
  const { pi, length: radius } = pickLength([1, 2, 3, 5], range(3, 8), [2, 4]);
  const useDiameter = Math.random() < 0.5;
  const value = useDiameter ? radius * 2 : radius;
  const whole = round(radius * radius * pi);
  const answer = round(whole / 2);
  return {
    subtopic: '반원의 넓이',
    question: `${useDiameter ? '지름' : '반지름'}이 ${cm(value)}인 반원의 넓이는 몇 cm²인가요? ${piNote(pi)}`,
    visual: {
      kind: 'circle',
      half: true,
      labels: { [useDiameter ? 'diameter' : 'radius']: cm(value) },
    },
    hint: useDiameter
      ? '반원은 원을 지름으로 똑같이 둘로 나눈 것 중 하나예요. 먼저 반지름을 구해서 원 전체의 넓이를 알아보세요.'
      : '반원은 원을 지름으로 똑같이 둘로 나눈 것 중 하나예요. 원의 넓이를 먼저 구해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      useDiameter && ['반지름 구하기', `${HALF_OF_DIAMETER}\n${value} ÷ 2 = ${cm(radius)}`],
      areaStep(radius, pi, '원 전체의 넓이'),
      [
        '반으로 나누기',
        `반원의 넓이는 원의 넓이의 절반이에요.\n${whole} ÷ 2 = ${cm2(answer)}${halve(whole)}`,
      ],
    ),
  };
}

function semicirclePerimeter(): Draft {
  const { pi, length: diameter } = pickLength(
    [2, 4, 10, 20, 40, 60],
    range(6, 40, 2),
    [10, 20, 40],
  );
  const useRadius = Math.random() < 0.5;
  const value = useRadius ? diameter / 2 : diameter;
  const around = round(diameter * pi);
  const arc = round(around / 2);
  const answer = round(arc + diameter);
  return {
    subtopic: '반원의 둘레',
    question: `${useRadius ? '반지름' : '지름'}이 ${cm(value)}인 반원의 둘레는 몇 cm인가요? ${piNote(pi)}`,
    visual: {
      kind: 'circle',
      half: true,
      labels: { [useRadius ? 'radius' : 'diameter']: cm(value) },
    },
    hint: '반원의 둘레는 굽은 선과 곧은 선으로 이루어져 있어요. 굽은 선이 원주의 얼마만큼인지 생각해 보세요.',
    correctAnswer: answer,
    explanations: steps(
      useRadius && ['지름 구하기', `${TWICE_THE_RADIUS}\n${value} × 2 = ${cm(diameter)}`],
      [
        '원 전체의 원주',
        `먼저 원 전체의 원주를 지름 × 원주율로 구해요.\n${diameter} × ${pi} = ${cm(around)}${inHead(diameter, pi)}`,
      ],
      ['굽은 선의 길이', `굽은 선은 원주의 반이에요.\n${around} ÷ 2 = ${cm(arc)}${halve(around)}`],
      [
        '곧은 선 더하기',
        `곧은 선은 지름과 같은 ${cm(diameter)}예요.\n굽은 선과 곧은 선을 더해요.\n${arc} + ${diameter} = ${cm(answer)}`,
      ],
    ),
  };
}

function rolling(difficulty: Difficulty): Draft {
  const pick = () => {
    const roller = pickOne(ROLLERS);
    return {
      roller,
      diameter: pickOne(roller.diameters),
      turns: randomInt(2, 6),
      pi: pickOne([3.14, 3.14, 3.14, 3.14, 3, 3.1]),
    };
  };
  let picked = pick();
  while (
    picked.diameter * picked.pi * picked.turns > 200 ||
    (picked.pi !== 3 && ![2, 5, 10, 20].includes(picked.diameter))
  ) {
    picked = pick();
  }
  const { roller, diameter, turns, pi } = picked;
  const around = round(diameter * pi);
  const distance = round(around * turns);
  const subtopic = '굴러간 거리';
  const once = '한 바퀴 굴러간 거리는 원주와 같아요.';
  const oneTurn: Step = [
    '한 바퀴 굴러간 거리',
    `${once}\n원주는 지름 × 원주율로 구해요.\n${diameter} × ${pi} = ${cm(around)}${inHead(diameter, pi)}`,
  ];

  if (difficulty !== 'hard') {
    return {
      subtopic,
      question: `${KID_CALL}가 지름이 ${cm(diameter)}인 ${roller.object} 한 방향으로 ${turns}바퀴 굴렸어요. 굴러간 거리는 몇 cm인가요? ${piNote(pi)}`,
      visual: { kind: 'circle', labels: { diameter: cm(diameter) } },
      hint: '한 바퀴 굴리면 원의 둘레만큼 굴러가요. 먼저 한 바퀴에 몇 cm 굴러가는지 구해 보세요.',
      correctAnswer: distance,
      explanations: steps(oneTurn, [
        `${turns}바퀴 굴러간 거리`,
        `한 바퀴에 ${cm(around)}씩 ${turns}바퀴 굴러갔어요.\n${around} × ${turns} = ${cm(distance)}${inHead(around, turns)}`,
      ]),
    };
  }
  if (Math.random() < 0.5) {
    return {
      subtopic,
      question: `${KID_CALL}가 지름이 ${cm(diameter)}인 ${roller.object} 한 방향으로 굴렸더니 ${cm(distance)}만큼 굴러갔어요. 모두 몇 바퀴 굴렸나요? ${piNote(pi)}`,
      visual: { kind: 'circle', labels: { diameter: cm(diameter) } },
      hint: `${once} 굴러간 거리에 원주가 몇 번 들어가는지 생각해 보세요.`,
      correctAnswer: turns,
      explanations: steps(
        oneTurn,
        [
          '바퀴 수 구하는 방법',
          `굴러간 거리 ${cm(distance)} 안에 한 바퀴 거리 ${cm(around)}가 몇 번 들어가는지 알아봐요.`,
        ],
        ['바퀴 수 구하기', `${divide(distance, around)}, ${turns}바퀴 굴렸어요.`],
      ),
    };
  }
  return {
    subtopic,
    question: `${KID_CALL}가 ${roller.object} 한 방향으로 ${turns}바퀴 굴렸더니 ${cm(distance)}만큼 굴러갔어요. 이 ${roller.name}의 지름은 몇 cm인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { diameter: '?' } },
    hint: `${once} 먼저 전체 거리를 바퀴 수로 나누어 한 바퀴 굴러간 거리를 구해 보세요.`,
    correctAnswer: diameter,
    explanations: steps(
      [
        '한 바퀴 굴러간 거리',
        `${turns}바퀴에 ${cm(distance)} 굴러갔으니까 바퀴 수로 나누어요.\n${distance} ÷ ${turns} = ${cm(around)}\n곱셈으로 확인하면 ${around} × ${turns} = ${distance}${copula(distance)}.`,
      ],
      ['원주와 지름의 관계', `${once}\n원주를 원주율로 나누면 지름이 나와요.`],
      ['지름 구하기', `${divide(around, pi)}, 지름은 ${cm(diameter)}예요.`],
    ),
  };
}

function compareCircumferences(): Draft {
  const pi = pickOne([3.14, 3.14, 3.14, 3, 3, 3.1]);
  const [small, big] = pickTwo(
    pi === 3.14 ? [5, 10, 20, 30, 40, 50] : pi === 3 ? range(3, 20) : [10, 20, 30],
  );
  const [smallAround, bigAround] = [round(small * pi), round(big * pi)];
  const answer = round(bigAround - smallAround);
  // One circle may be described by its circumference, which needs no further work
  const given = pickOne(['none', 'small', 'big']);
  const circles = shuffle([
    { diameter: small, around: smallAround, known: given === 'small' },
    { diameter: big, around: bigAround, known: given === 'big' },
  ]).map((c) => ({
    ...c,
    name: c.known ? `원주가 ${cm(c.around)}인 원` : `지름이 ${cm(c.diameter)}인 원`,
  }));
  const [first, second] = circles;
  // The steps follow the question, so the circles are called what the question calls them
  const worked = circles.filter((c) => !c.known);
  return {
    subtopic: '두 원의 원주 비교',
    question: `${first.name}과 ${second.name}이 있어요. 두 원의 원주의 차는 몇 cm인가요? ${piNote(pi)}`,
    hint: `원주의 차는 긴 원주에서 짧은 원주를 뺀 값이에요. 먼저 ${given === 'none' ? '두 원의 원주를 각각' : '지름만 아는 원의 원주를'} 구해 보세요.`,
    correctAnswer: answer,
    explanations: steps(
      ...worked.map(
        (c, i): Step => [
          `${c.name}의 원주`,
          `${i ? '같은 방법으로 구해요.' : '원주는 지름 × 원주율로 구해요.'}\n${c.diameter} × ${pi} = ${cm(c.around)}${inHead(c.diameter, pi)}`,
        ],
      ),
      [
        '원주의 차 구하기',
        `${given === 'none' ? '' : `다른 원의 원주는 문제에 나온 ${cm(given === 'big' ? bigAround : smallAround)}예요.\n`}긴 원주에서 짧은 원주를 빼요.\n${bigAround} - ${smallAround} = ${cm(answer)}${takeAway(bigAround, smallAround)}`,
      ],
    ),
  };
}

// Two radii and the areas they give; they are subtracted next, so 3.14 comes with small radii only
function pickTwoAreas() {
  const pi = pickOne([3.14, 3]);
  const [small, big] = pickTwo(pi === 3 ? range(2, 8) : [1, 2, 3, 5]);
  const [smallArea, bigArea] = [round(small * small * pi), round(big * big * pi)];
  return { pi, small, big, smallArea, bigArea, gap: round(bigArea - smallArea) };
}

function compareAreas(): Draft {
  const { pi, small, big, smallArea, bigArea, gap } = pickTwoAreas();
  const circles = shuffle([
    { radius: small, byDiameter: Math.random() < 0.5 },
    { radius: big, byDiameter: Math.random() < 0.5 },
  ]).map((c) => ({
    ...c,
    name: c.byDiameter ? `지름이 ${cm(c.radius * 2)}인 원` : `반지름이 ${cm(c.radius)}인 원`,
  }));
  const [first, second] = circles;
  return {
    subtopic: '두 원의 넓이 비교',
    question: `${first.name}과 ${second.name}이 있어요. 두 원의 넓이의 차는 몇 cm²인가요? ${piNote(pi)}`,
    hint: circles.some((c) => c.byDiameter)
      ? '넓이의 차는 넓은 쪽에서 좁은 쪽을 뺀 값이에요. 원의 넓이는 반지름으로 구하니까, 지름만 아는 원은 반지름부터 구해 보세요.'
      : '넓이의 차는 넓은 쪽에서 좁은 쪽을 뺀 값이에요. 먼저 두 원의 넓이를 각각 구해 보세요.',
    correctAnswer: gap,
    explanations: steps(
      ...circles.map(({ radius, byDiameter, name }, i) =>
        areaStep(
          radius,
          pi,
          `${name}의 넓이`,
          `${byDiameter ? `반지름은 지름의 절반이라 ${radius * 2} ÷ 2 = ${cm(radius)}예요.\n넓이는 ` : ''}${i ? '같은 방법으로 구해요.' : AREA_RULE}`,
        ),
      ),
      [
        '넓이의 차 구하기',
        `넓은 원의 넓이에서 좁은 원의 넓이를 빼요.\n${bigArea} - ${smallArea} = ${cm2(gap)}${takeAway(bigArea, smallArea)}`,
      ],
    ),
  };
}

function lengthFromArea(): Draft {
  const { pi, length: radius } = pickLength([2, 3, 5], range(4, 8), [2, 3]);
  const area = round(radius * radius * pi);
  const squared = radius * radius;
  const askRadius = Math.random() < 0.5;
  const part = askRadius ? '반지름' : '지름';
  return {
    subtopic: '넓이로 반지름·지름 구하기',
    question: `넓이가 ${cm2(area)}인 ${circleName(radius * 2)}의 ${part}은 몇 cm인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { [askRadius ? 'radius' : 'diameter']: '?' } },
    hint: '원의 넓이는 반지름을 두 번 곱하고 원주율을 곱한 값이에요. 넓이를 원주율로 나누면 무엇이 남는지 생각해 보세요.',
    correctAnswer: askRadius ? radius : radius * 2,
    explanations: steps(
      [
        '넓이 구하는 방법 떠올리기',
        '원의 넓이는 반지름 × 반지름 × 원주율이에요.\n그래서 넓이를 원주율로 나누면 반지름 × 반지름이 나와요.',
      ],
      [
        '반지름 × 반지름의 값',
        `${divide(area, pi)}, 반지름 × 반지름의 값은 ${squared}${copula(squared)}.`,
      ],
      [
        '반지름 구하기',
        `같은 수를 두 번 곱해서 ${josa(squared, '이')} 되는 수를 찾아요.\n${radius} × ${radius} = ${squared}\n그래서 반지름은 ${cm(radius)}예요.`,
      ],
      !askRadius && ['지름 구하기', `${TWICE_THE_RADIUS}\n${radius} × 2 = ${cm(radius * 2)}`],
    ),
  };
}

function circleInSquare(difficulty: Difficulty): Draft {
  const askArea = difficulty === 'hard';
  const { pi, length: side } = askArea
    ? pickLength([4, 6, 10], range(8, 16, 2), [4, 6])
    : { pi: 3.14, length: pickOne(EASY_LENGTHS) };
  const place = pickOne(['정사각형 안에', '정사각형 모양 종이에']);
  const radius = side / 2;
  const answer = round(askArea ? radius * radius * pi : side * pi);
  return {
    subtopic: '정사각형 안의 가장 큰 원',
    question: `한 변의 길이가 ${cm(side)}인 ${place} 그릴 수 있는 가장 큰 원의 ${askArea ? '넓이는 몇 cm²' : '원주는 몇 cm'}인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', outer: { shape: 'square', label: cm(side) } },
    hint: '정사각형 안에 가장 큰 원을 그리면 원이 네 변에 모두 닿아요. 원의 지름이 정사각형의 무엇과 같은지 살펴보세요.',
    correctAnswer: answer,
    explanations: steps(
      [
        '원의 지름 찾기',
        `가장 큰 원은 정사각형의 네 변에 꼭 맞게 닿아요.\n그래서 원의 지름은 정사각형의 한 변과 같은 ${cm(side)}예요.`,
      ],
      askArea && ['반지름 구하기', `${HALF_OF_DIAMETER}\n${side} ÷ 2 = ${cm(radius)}`],
      askArea
        ? areaStep(radius, pi)
        : [
            '원주 구하기',
            `원주는 지름 × 원주율로 구해요.\n${side} × ${pi} = ${cm(answer)}${inHead(side, pi)}`,
          ],
    ),
  };
}

function shadedArea(): Draft {
  const subtopic = '색칠한 부분의 넓이';
  if (Math.random() < 0.5) {
    const { pi, length: radius } = pickLength([1, 2, 3, 5], range(3, 7), [2, 3, 5]);
    const side = radius * 2;
    const square = side * side;
    const circle = round(radius * radius * pi);
    const answer = round(square - circle);
    return {
      subtopic,
      question: `한 변의 길이가 ${cm(side)}인 정사각형 안에 가장 큰 원을 그리고, 원의 바깥 부분을 색칠했어요. 색칠한 부분의 넓이는 몇 cm²인가요? ${piNote(pi)}`,
      visual: { kind: 'circle', outer: { shape: 'square', label: cm(side), shaded: true } },
      hint: '색칠한 부분은 정사각형에서 원을 빼고 남은 부분이에요. 먼저 정사각형과 원의 넓이를 각각 구해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '구하는 방법 생각하기',
          '색칠한 부분은 정사각형에서 원을 뺀 부분이에요.\n정사각형의 넓이에서 원의 넓이를 빼면 돼요.',
        ],
        [
          '정사각형의 넓이',
          `한 변을 두 번 곱해요.\n${side} × ${side} = ${cm2(square)}${inHead(side, side)}`,
        ],
        [
          '원의 반지름',
          `원의 지름은 정사각형의 한 변과 같은 ${cm(side)}예요.\n반지름은 그 절반이에요.\n${side} ÷ 2 = ${cm(radius)}`,
        ],
        areaStep(radius, pi),
        [
          '색칠한 부분의 넓이',
          `정사각형의 넓이에서 원의 넓이를 빼요.\n${square} - ${circle} = ${cm2(answer)}${takeAway(square, circle)}`,
        ],
      ),
    };
  }
  const { pi, small, big, smallArea, bigArea, gap } = pickTwoAreas();
  return {
    subtopic,
    question: `반지름이 ${cm(big)}인 원 안에 중심이 같고 반지름이 ${cm(small)}인 원을 그린 다음, 두 원 사이를 색칠했어요. 색칠한 부분의 넓이는 몇 cm²인가요? ${piNote(pi)}`,
    visual: {
      kind: 'circle',
      labels: { radius: cm(small) },
      outer: { shape: 'circle', label: cm(big), ratio: small / big, shaded: true },
    },
    hint: '색칠한 부분은 큰 원에서 작은 원을 빼고 남은 고리 모양이에요. 먼저 두 원의 넓이를 각각 구해 보세요.',
    correctAnswer: gap,
    explanations: steps(
      [
        '구하는 방법 생각하기',
        '색칠한 부분은 큰 원에서 작은 원을 뺀 부분이에요.\n큰 원의 넓이에서 작은 원의 넓이를 빼면 돼요.',
      ],
      areaStep(big, pi, '큰 원의 넓이'),
      areaStep(small, pi, '작은 원의 넓이', '같은 방법으로 구해요.'),
      [
        '색칠한 부분의 넓이',
        `큰 원의 넓이에서 작은 원의 넓이를 빼요.\n${bigArea} - ${smallArea} = ${cm2(gap)}${takeAway(bigArea, smallArea)}`,
      ],
    ),
  };
}

// The multiple does not depend on 원주율, so these questions leave it out
function scaling(): Draft {
  const subtopic = '반지름이 달라질 때 원주와 넓이';
  const hint = '원주를 구할 때는 지름을 한 번 곱하고, 원의 넓이를 구할 때는 반지름을 두 번 곱해요.';
  const areaRule: Step = [
    '원의 넓이 구하는 방법',
    '원의 넓이는 반지름 × 반지름 × 원주율이에요.\n반지름을 두 번 곱해요.',
  ];
  const form = pickOne(['grow', 'pair', 'pair', 'back']);
  if (form === 'pair') {
    const small = randomInt(2, 6);
    const k = randomInt(2, 5);
    const askArea = Math.random() < 0.5;
    const answer = askArea ? k * k : k;
    return {
      subtopic,
      question: `반지름이 ${cm(small)}인 원과 ${cm(small * k)}인 원이 있어요. 큰 원의 ${askArea ? '넓이는 작은 원의 넓이' : '원주는 작은 원의 원주'}의 몇 배인가요?`,
      hint,
      correctAnswer: answer,
      explanations: steps(
        [
          '반지름이 몇 배인지 알아보기',
          `큰 원의 반지름을 작은 원의 반지름으로 나누어요.\n${small * k} ÷ ${small} = ${k}\n큰 원의 반지름은 작은 원의 ${k}배예요.`,
        ],
        askArea
          ? [
              '넓이가 몇 배인지 알아보기',
              `원의 넓이를 구할 때는 반지름을 두 번 곱해요.\n두 번 모두 ${k}배가 되니까 ${josa(k, '을')} 두 번 곱해요.\n${k} × ${k} = ${answer}\n넓이는 ${answer}배예요.`,
            ]
          : [
              '원주가 몇 배인지 알아보기',
              `원주는 지름 × 원주율로 구해요.\n반지름이 ${k}배면 지름도 ${k}배예요.\n그래서 원주도 ${k}배예요.`,
            ],
      ),
    };
  }
  const k = randomInt(2, form === 'grow' ? 10 : 9);
  const square = k * k;
  return form === 'grow'
    ? {
        subtopic,
        question: `원의 반지름을 ${k}배로 늘이면 원의 넓이는 처음 넓이의 몇 배가 되나요?`,
        hint,
        correctAnswer: square,
        explanations: steps(
          areaRule,
          [
            '쉬운 수로 생각해 보기',
            `반지름이 1cm인 원을 ${k}배로 늘이면 반지름이 ${cm(k)}예요.\n반지름 × 반지름이 1 × 1 = 1에서 ${k} × ${k} = ${josa(square, '으로')} 커져요.`,
          ],
          [
            '넓이가 몇 배인지 알아보기',
            `반지름 × 반지름이 ${square}배가 됐어요.\n원주율은 그대로니까 넓이도 처음의 ${square}배가 돼요.`,
          ],
        ),
      }
    : {
        subtopic,
        question: `넓이가 처음 원의 ${square}배인 원을 그리려면 반지름은 처음 원의 몇 배로 해야 하나요?`,
        hint,
        correctAnswer: k,
        explanations: steps(
          areaRule,
          [
            '넓이가 커지는 규칙',
            '반지름을 2배로 늘이면 넓이는 2 × 2 = 4배가 돼요.\n3배로 늘이면 3 × 3 = 9배가 돼요.',
          ],
          [
            '반지름이 몇 배인지 알아보기',
            `두 번 곱해서 ${josa(square, '이')} 되는 수를 찾아요.\n${k} × ${k} = ${square}\n그래서 반지름은 처음의 ${k}배로 해야 해요.`,
          ],
        ),
      };
}

const TYPES: Record<Difficulty, (() => Draft)[]> = {
  easy: [
    piMeaning,
    piFacts,
    () => circumference('easy'),
    () => lengthFromCircumference(false),
    () => circleArea('easy'),
  ],
  medium: [
    () => circumference('medium'),
    () => lengthFromCircumference(true),
    () => circleArea('medium'),
    semicircleArea,
    () => rolling('medium'),
    compareCircumferences,
    () => circleInSquare('medium'),
  ],
  hard: [
    () => rolling('hard'),
    compareAreas,
    lengthFromArea,
    () => circleInSquare('hard'),
    shadedArea,
    semicirclePerimeter,
    scaling,
  ],
};

// The answer already stands in the question, such as an area of 3.14 beside 원주율 3.14
const givesAwayAnswer = ({ question, correctAnswer }: Draft) =>
  !question.includes('①') &&
  (question.match(/\d+(\.\d+)?/g) ?? []).map(Number).includes(correctAnswer);

export function generateCircleProblem(difficulty: Difficulty): Problem {
  let draft = pickOne(TYPES[difficulty])();
  while (givesAwayAnswer(draft)) draft = pickOne(TYPES[difficulty])();
  return {
    id: `circle_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'circle',
    difficulty,
    answerType: 'number',
    ...draft,
  };
}
