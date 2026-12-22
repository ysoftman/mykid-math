import type { Difficulty, Problem, ProblemVisual, StepExplanation } from '../../types/math';
import { josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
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
    fix: '원주율은 원주를 지름으로 나눈 값이에요.',
  },
  {
    text: '원주는 반지름의 약 3배예요.',
    fix: '원주는 지름의 약 3배이므로 반지름의 약 6배예요.',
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

function piMeaning(): Draft {
  const pi = 3.14;
  const [first, second] = shuffle(EASY_LENGTHS);
  const [firstAround, secondAround] = [round(first * pi), round(second * pi)];
  const base = {
    subtopic: '원주율의 뜻',
    hint: '원주 ÷ 지름의 값은 원의 크기와 상관없이 일정해요. 원주와 지름을 모두 아는 원에서 이 값을 먼저 구해 보세요.',
  };
  const divide: Step = ['원주 ÷ 지름 구하기', `${firstAround} ÷ ${first} = ${pi}`];
  const form = pickOne(['both', 'other', 'next', 'next']);
  if (form === 'both') {
    return {
      ...base,
      question: `지름이 ${cm(first)}인 원의 원주는 ${cm(firstAround)}이고, 지름이 ${cm(second)}인 원의 원주는 ${cm(secondAround)}예요. 원의 크기는 달라도 원주는 똑같이 지름의 몇 배인가요?`,
      correctAnswer: pi,
      explanations: steps(
        [
          '두 원의 원주 ÷ 지름',
          `${firstAround} ÷ ${first} = ${pi}, ${secondAround} ÷ ${second} = ${pi}`,
        ],
        [
          '원주율의 뜻',
          `원의 크기가 달라도 원주는 지름의 ${pi}배로 일정해요. 이 값을 원주율이라고 해요.`,
        ],
      ),
    };
  }
  if (form === 'other') {
    return {
      ...base,
      question: `지름이 ${cm(first)}인 원의 원주는 ${cm(firstAround)}예요. 지름이 ${cm(second)}인 원의 (원주) ÷ (지름)은 얼마인가요?`,
      correctAnswer: pi,
      explanations: steps(divide, [
        '원주율의 뜻',
        `원주 ÷ 지름을 원주율이라고 하고, 원의 크기와 상관없이 일정해요. 그래서 지름이 ${cm(second)}인 원도 (원주) ÷ (지름) = ${pi}`,
      ]),
    };
  }
  return {
    ...base,
    question: `원주 ÷ 지름은 원의 크기와 상관없이 일정해요. 지름이 ${cm(first)}인 원의 원주가 ${cm(firstAround)}이면 지름이 ${cm(second)}인 원의 원주는 몇 cm인가요?`,
    correctAnswer: secondAround,
    explanations: steps(divide, [
      '원주 구하기',
      `지름이 ${cm(second)}인 원도 원주는 지름의 ${pi}배이므로 ${second} × ${pi} = ${cm(secondAround)}`,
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
    hint: '동전처럼 작은 원과 훌라후프처럼 큰 원을 떠올리고, 각각 원주가 지름의 몇 배인지 견주어 보세요.',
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
    hint: `원의 둘레를 원주라고 해요. 원주 = 지름 × 원주율${useRadius ? '. 지름은 반지름의 2배예요.' : ''}`,
    correctAnswer: answer,
    explanations: steps(
      ['원주 구하는 방법', '원주율 = 원주 ÷ 지름이므로 원주 = 지름 × 원주율이에요.'],
      useRadius && ['지름 구하기', `${length} × 2 = ${cm(diameter)}`],
      ['원주 구하기', `${diameter} × ${pi} = ${cm(answer)}`],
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
    hint: `원주 = 지름 × 원주율이므로 지름 = 원주 ÷ 원주율이에요.${askRadius ? ' 반지름은 지름의 절반이에요.' : ''}`,
    correctAnswer: askRadius ? diameter / 2 : diameter,
    explanations: steps(
      ['원주와 지름의 관계', '원주 = 지름 × 원주율이므로 지름 = 원주 ÷ 원주율이에요.'],
      ['지름 구하기', `${around} ÷ ${pi} = ${cm(diameter)}`],
      askRadius && ['반지름 구하기', `${diameter} ÷ 2 = ${cm(diameter / 2)}`],
    ),
  };
}

const areaStep = (radius: number, pi: number): Step => [
  '원의 넓이 구하기',
  `반지름 × 반지름 × 원주율 = ${radius} × ${radius} × ${pi} = ${radius * radius} × ${pi} = ${cm2(round(radius * radius * pi))}`,
];

function circleArea(difficulty: Difficulty): Draft {
  const useDiameter = difficulty !== 'easy';
  const { pi, length: radius } = pickLength([2, 3, 5], range(4, 8), [2, 3]);
  const value = useDiameter ? radius * 2 : radius;
  return {
    subtopic: '원의 넓이',
    question: `${useDiameter ? '지름' : '반지름'}이 ${cm(value)}인 ${circleName(radius * 2)}의 넓이는 몇 cm²인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { [useDiameter ? 'diameter' : 'radius']: cm(value) } },
    hint: `원을 아주 잘게 잘라 엇갈려 이어 붙이면 직사각형에 가까워져요. 원의 넓이 = 반지름 × 반지름 × 원주율${useDiameter ? '. 반지름은 지름의 절반이에요.' : ''}`,
    correctAnswer: round(radius * radius * pi),
    explanations: steps(
      [
        '원의 넓이 구하는 방법',
        '원을 잘게 잘라 이어 붙인 직사각형의 가로는 원주의 반, 세로는 반지름과 같아요. 그래서 원의 넓이 = 반지름 × 반지름 × 원주율이에요.',
      ],
      useDiameter && ['반지름 구하기', `${value} ÷ 2 = ${cm(radius)}`],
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
    hint: `반원은 원을 지름으로 똑같이 둘로 나눈 것 중 하나예요. 원의 넓이를 먼저 구해 보세요.${useDiameter ? ' 반지름은 지름의 절반이에요.' : ''}`,
    correctAnswer: answer,
    explanations: steps(
      useDiameter && ['반지름 구하기', `${value} ÷ 2 = ${cm(radius)}`],
      areaStep(radius, pi),
      ['반으로 나누기', `반원의 넓이는 원의 넓이의 절반이므로 ${whole} ÷ 2 = ${cm2(answer)}`],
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
    hint: '반원의 둘레는 굽은 선과 곧은 선으로 이루어져 있어요. 굽은 선은 원주의 반이고, 곧은 선은 지름이에요.',
    correctAnswer: answer,
    explanations: steps(
      useRadius && ['지름 구하기', `${value} × 2 = ${cm(diameter)}`],
      [
        '굽은 선의 길이',
        `원주는 ${diameter} × ${pi} = ${cm(around)}이고, 굽은 선은 원주의 반이므로 ${around} ÷ 2 = ${cm(arc)}예요.`,
      ],
      ['곧은 선 더하기', `곧은 선은 지름이므로 ${arc} + ${diameter} = ${cm(answer)}`],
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

  if (difficulty !== 'hard') {
    return {
      subtopic,
      question: `${KID_CALL}가 지름이 ${cm(diameter)}인 ${roller.object} 한 방향으로 ${turns}바퀴 굴렸어요. 굴러간 거리는 몇 cm인가요? ${piNote(pi)}`,
      visual: { kind: 'circle', labels: { diameter: cm(diameter) } },
      hint: `${once} 원주 = 지름 × 원주율`,
      correctAnswer: distance,
      explanations: steps(
        ['한 바퀴 굴러간 거리', `${once} ${diameter} × ${pi} = ${cm(around)}`],
        [`${turns}바퀴 굴러간 거리`, `${around} × ${turns} = ${cm(distance)}`],
      ),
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
        ['한 바퀴 굴러간 거리', `${once} ${diameter} × ${pi} = ${cm(around)}`],
        ['바퀴 수 구하기', `${distance} ÷ ${around} = ${turns}이므로 ${turns}바퀴 굴렸어요.`],
      ),
    };
  }
  return {
    subtopic,
    question: `${KID_CALL}가 ${roller.object} 한 방향으로 ${turns}바퀴 굴렸더니 ${cm(distance)}만큼 굴러갔어요. 이 ${roller.name}의 지름은 몇 cm인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { diameter: '?' } },
    hint: `${once} 먼저 한 바퀴 굴러간 거리를 구한 다음 원주율로 나누어 보세요.`,
    correctAnswer: diameter,
    explanations: steps(
      ['한 바퀴 굴러간 거리', `${distance} ÷ ${turns} = ${cm(around)}`],
      ['지름 구하기', `${once} 지름 = 원주 ÷ 원주율 = ${around} ÷ ${pi} = ${cm(diameter)}`],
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
  const describe = (diameter: number, around: number, known: boolean) =>
    known ? `원주가 ${cm(around)}인 원` : `지름이 ${cm(diameter)}인 원`;
  const [first, second] = shuffle([
    describe(small, smallAround, given === 'small'),
    describe(big, bigAround, given === 'big'),
  ]);
  return {
    subtopic: '두 원의 원주 비교',
    question: `${first}과 ${second}이 있어요. 두 원의 원주의 차는 몇 cm인가요? ${piNote(pi)}`,
    hint: '원주 = 지름 × 원주율이에요. 두 원의 원주를 각각 구한 다음 긴 쪽에서 짧은 쪽을 빼 보세요.',
    correctAnswer: answer,
    explanations: steps(
      given !== 'big' && ['큰 원의 원주', `${big} × ${pi} = ${cm(bigAround)}`],
      given !== 'small' && ['작은 원의 원주', `${small} × ${pi} = ${cm(smallAround)}`],
      ['원주의 차 구하기', `${bigAround} - ${smallAround} = ${cm(answer)}`],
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
  const smallByDiameter = Math.random() < 0.5;
  const bigByDiameter = Math.random() < 0.5;
  const describe = (radius: number, byDiameter: boolean) =>
    byDiameter ? `지름이 ${cm(radius * 2)}인 원` : `반지름이 ${cm(radius)}인 원`;
  const [first, second] = shuffle([describe(small, smallByDiameter), describe(big, bigByDiameter)]);
  const areaOf = (radius: number, area: number, byDiameter: boolean) =>
    `${byDiameter ? `반지름은 ${radius * 2} ÷ 2 = ${cm(radius)}이므로 ` : ''}${radius} × ${radius} × ${pi} = ${cm2(area)}`;
  return {
    subtopic: '두 원의 넓이 비교',
    question: `${first}과 ${second}이 있어요. 두 원의 넓이의 차는 몇 cm²인가요? ${piNote(pi)}`,
    hint: '원의 넓이 = 반지름 × 반지름 × 원주율이에요. 지름이 주어진 원은 반지름부터 구해 보세요.',
    correctAnswer: gap,
    explanations: steps(
      ['큰 원의 넓이', areaOf(big, bigArea, bigByDiameter)],
      ['작은 원의 넓이', areaOf(small, smallArea, smallByDiameter)],
      ['넓이의 차 구하기', `${bigArea} - ${smallArea} = ${cm2(gap)}`],
    ),
  };
}

function lengthFromArea(): Draft {
  const { pi, length: radius } = pickLength([2, 3, 5], range(4, 8), [2, 3]);
  const area = round(radius * radius * pi);
  const askRadius = Math.random() < 0.5;
  const part = askRadius ? '반지름' : '지름';
  return {
    subtopic: '넓이로 반지름·지름 구하기',
    question: `넓이가 ${cm2(area)}인 ${circleName(radius * 2)}의 ${part}은 몇 cm인가요? ${piNote(pi)}`,
    visual: { kind: 'circle', labels: { [askRadius ? 'radius' : 'diameter']: '?' } },
    hint: `원의 넓이 = 반지름 × 반지름 × 원주율이에요. 넓이를 원주율로 나누면 반지름 × 반지름의 값이 나와요.${askRadius ? '' : ' 지름은 반지름의 2배예요.'}`,
    correctAnswer: askRadius ? radius : radius * 2,
    explanations: steps(
      ['반지름 × 반지름의 값', `${area} ÷ ${pi} = ${radius * radius}`],
      [
        '반지름 구하기',
        `같은 수를 두 번 곱해 ${josa(radius * radius, '이')} 되는 수는 ${radius}이므로 반지름은 ${cm(radius)}예요.`,
      ],
      !askRadius && ['지름 구하기', `${radius} × 2 = ${cm(radius * 2)}`],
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
      ['원의 지름 찾기', `가장 큰 원의 지름은 정사각형의 한 변의 길이와 같으므로 ${cm(side)}예요.`],
      askArea && ['반지름 구하기', `${side} ÷ 2 = ${cm(radius)}`],
      askArea
        ? areaStep(radius, pi)
        : ['원주 구하기', `지름 × 원주율 = ${side} × ${pi} = ${cm(answer)}`],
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
      hint: '색칠한 부분의 넓이는 정사각형의 넓이에서 원의 넓이를 뺀 것과 같아요. 원의 지름은 정사각형의 한 변의 길이와 같아요.',
      correctAnswer: answer,
      explanations: steps(
        ['정사각형의 넓이', `${side} × ${side} = ${cm2(square)}`],
        ['원의 반지름', `${side} ÷ 2 = ${cm(radius)}`],
        areaStep(radius, pi),
        ['색칠한 부분의 넓이', `${square} - ${circle} = ${cm2(answer)}`],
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
    hint: '색칠한 부분의 넓이는 큰 원의 넓이에서 작은 원의 넓이를 뺀 것과 같아요. 원의 넓이 = 반지름 × 반지름 × 원주율',
    correctAnswer: gap,
    explanations: steps(
      ['큰 원의 넓이', `${big} × ${big} × ${pi} = ${cm2(bigArea)}`],
      ['작은 원의 넓이', `${small} × ${small} × ${pi} = ${cm2(smallArea)}`],
      ['색칠한 부분의 넓이', `${bigArea} - ${smallArea} = ${cm2(gap)}`],
    ),
  };
}

// The multiple does not depend on 원주율, so these questions leave it out
function scaling(): Draft {
  const subtopic = '반지름이 달라질 때 원주와 넓이';
  const hint = '원주를 구할 때는 지름을 한 번 곱하고, 원의 넓이를 구할 때는 반지름을 두 번 곱해요.';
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
          `${small * k} ÷ ${small} = ${k}이므로 큰 원의 반지름은 작은 원의 반지름의 ${k}배예요.`,
        ],
        askArea
          ? [
              '넓이가 몇 배인지 알아보기',
              `원의 넓이를 구할 때는 반지름을 두 번 곱하므로 ${k} × ${k} = ${answer}, 즉 ${answer}배예요.`,
            ]
          : [
              '원주가 몇 배인지 알아보기',
              `지름도 ${k}배이고 원주 = 지름 × 원주율이므로 원주도 ${k}배예요.`,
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
          [
            '원의 넓이 구하는 방법',
            '원의 넓이 = 반지름 × 반지름 × 원주율이므로 반지름이 두 번 곱해져요.',
          ],
          [
            '넓이가 몇 배인지 알아보기',
            `곱하는 반지름이 둘 다 ${k}배가 되므로 ${k} × ${k} = ${square}, 즉 ${square}배가 돼요.`,
          ],
        ),
      }
    : {
        subtopic,
        question: `넓이가 처음 원의 ${square}배인 원을 그리려면 반지름은 처음 원의 몇 배로 해야 하나요?`,
        hint,
        correctAnswer: k,
        explanations: steps(
          [
            '원의 넓이 구하는 방법',
            '원의 넓이 = 반지름 × 반지름 × 원주율이므로 반지름이 두 번 곱해져요.',
          ],
          [
            '반지름이 몇 배인지 알아보기',
            `같은 수를 두 번 곱해 ${josa(square, '이')} 되는 수는 ${k}이므로 반지름은 ${k}배로 해야 해요.`,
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
