import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';

type Visual = Extract<ProblemVisual, { kind: 'round-solid' }>;

const SOLID_NAMES = ['원기둥', '원뿔', '구'] as const;
type SolidName = (typeof SOLID_NAMES)[number];

const FACTS: Record<SolidName, { bases: number; apex: boolean; front: string; made: string }> = {
  원기둥: { bases: 2, apex: false, front: '직사각형', made: '직사각형' },
  원뿔: { bases: 1, apex: true, front: '삼각형', made: '직각삼각형' },
  구: { bases: 0, apex: false, front: '원', made: '반원' },
};

type Fact = (typeof FACTS)[SolidName];
type About = 'base' | 'face' | 'apex' | 'top' | 'front' | 'side' | 'any' | 'turn';

// What an explanation says about one feature of the three solids
const NOTES: Record<About, Step> = {
  base: [
    '밑면의 수 비교하기',
    '원기둥은 밑면이 위와 아래에 2개 있어요.\n원뿔은 밑면이 아래에 1개 있어요.\n구는 밑면이 없어요.',
  ],
  face: [
    '면의 모양 비교하기',
    '원기둥과 원뿔에는 평평한 면(밑면)과 굽은 면(옆면)이 모두 있어요.\n구는 전체가 굽은 면 하나예요.',
  ],
  apex: ['뾰족한 곳 찾기', '뾰족한 꼭짓점은 원뿔에만 있어요.\n원기둥과 구에는 뾰족한 곳이 없어요.'],
  top: ['위에서 본 모양', '위에서 보면 원기둥, 원뿔, 구 모두 원으로 보여요.'],
  front: ['앞에서 본 모양', '앞에서 보면 원기둥은 직사각형, 원뿔은 삼각형, 구는 원으로 보여요.'],
  side: ['옆에서 본 모양', '옆에서 보면 원기둥은 직사각형, 원뿔은 삼각형, 구는 원으로 보여요.'],
  any: [
    '보는 방향과 모양',
    '구는 어느 방향에서 보아도 원이에요.\n앞에서 보면 원기둥은 직사각형, 원뿔은 삼각형으로 보여요.',
  ],
  turn: [
    '돌려서 만든 도형',
    '직사각형을 한 변을 기준으로 돌리면 원기둥이 돼요.\n직각삼각형을 직각을 낀 한 변을 기준으로 돌리면 원뿔이 돼요.\n반원을 지름을 기준으로 돌리면 구가 돼요.',
  ],
};
const PARTS_HINT =
  '원기둥, 원뿔, 구를 하나씩 떠올리며 평평한 면, 굽은 면, 뾰족한 곳이 어디에 있는지 살펴보세요.';
const VIEWS_HINT =
  '원기둥, 원뿔, 구를 하나씩 떠올리며 위, 앞, 옆에서 보면 어떤 모양일지 그려 보세요.';
const COMPARE_HINTS: Record<About, string> = {
  base: PARTS_HINT,
  face: PARTS_HINT,
  apex: PARTS_HINT,
  top: VIEWS_HINT,
  front: VIEWS_HINT,
  side: VIEWS_HINT,
  any: VIEWS_HINT,
  turn: '종이를 한 바퀴 돌리는 모습을 떠올려 보세요. 종이의 곧은 변, 뾰족한 곳, 둥근 곳이 그대로 입체도형의 모양이 돼요.',
};

// Each clue is true for the solids that pass `is`; `about` picks the note and the hint that go with it
const CLUES: { text: string; about: About; is: (f: Fact) => boolean }[] = [
  { text: '밑면이 2개인', about: 'base', is: (f) => f.bases === 2 },
  { text: '밑면이 1개인', about: 'base', is: (f) => f.bases === 1 },
  { text: '밑면이 없는', about: 'base', is: (f) => f.bases === 0 },
  { text: '밑면이 있는', about: 'base', is: (f) => f.bases > 0 },
  { text: '평평한 면이 있는', about: 'face', is: (f) => f.bases > 0 },
  { text: '굽은 면이 있는', about: 'face', is: () => true },
  { text: '뾰족한 꼭짓점이 있는', about: 'apex', is: (f) => f.apex },
  { text: '뾰족한 꼭짓점이 없는', about: 'apex', is: (f) => !f.apex },
  { text: '위에서 본 모양이 원인', about: 'top', is: () => true },
  { text: '앞에서 본 모양이 직사각형인', about: 'front', is: (f) => f.front === '직사각형' },
  { text: '앞에서 본 모양이 삼각형인', about: 'front', is: (f) => f.front === '삼각형' },
  { text: '옆에서 본 모양이 삼각형인', about: 'side', is: (f) => f.front === '삼각형' },
  { text: '옆에서 본 모양이 원인', about: 'side', is: (f) => f.front === '원' },
  { text: '어느 방향에서 보아도 모양이 원인', about: 'any', is: (f) => f.front === '원' },
  {
    text: '직사각형 모양의 종이를 한 변을 기준으로 한 바퀴 돌려 만든',
    about: 'turn',
    is: (f) => f.made === '직사각형',
  },
  {
    text: '직각삼각형 모양의 종이를 직각을 낀 한 변을 기준으로 한 바퀴 돌려 만든',
    about: 'turn',
    is: (f) => f.made === '직각삼각형',
  },
  {
    text: '반원 모양의 종이를 지름을 기준으로 한 바퀴 돌려 만든',
    about: 'turn',
    is: (f) => f.made === '반원',
  },
];

// 밑면의 반지름, 높이, 모선 of cones whose three lengths are all whole numbers
const CONES = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [8, 6, 10],
  [8, 15, 17],
];

// Everyday things and the solid each one looks like
const OBJECTS = [
  {
    item: 'can',
    name: '음료수 캔',
    solid: '원기둥',
    look: '위와 아래가 평평한 원이고 옆이 굽은',
  },
  { item: 'party-hat', name: '고깔모자', solid: '원뿔', look: '아래가 둥글고 위로 갈수록 뾰족한' },
  { item: 'ball', name: '축구공', solid: '구', look: '어느 방향에서 보아도 둥근' },
] as const;

const cm = (n: number | string) => `${n}cm`;
const piNote = (pi: number) => `(단, 원주율은 ${josa(pi, '으로')} 계산합니다)`;
const times = (a: number, b: number) => Math.round(a * b * 100) / 100;
// A product out of the times table is split at the tens: "24 × 8 = 20 × 8 + 4 × 8 = 160 + 32 = 192"
function timesText(a: number, b: number) {
  const ones = a % 10;
  const tens = a - ones;
  return tens && ones && b > 1 && b < 10 && a * b > 50
    ? `${a} × ${b} = ${tens} × ${b} + ${ones} × ${b} = ${tens * b} + ${ones * b} = ${a * b}`
    : `${a} × ${b} = ${a * b}`;
}
// Dividing by 3.1 or 3.14 turns both numbers into whole numbers first: "6.28 ÷ 3.14 = 628 ÷ 314 = 2"
function divideText(around: number, pi: number, diameter: number) {
  if (pi === 3) return `${around} ÷ ${pi} = ${diameter}`;
  const shift = pi === 3.1 ? 10 : 100;
  return `나누는 수가 소수라서 두 수에 똑같이 ${josa(shift, '을')} 곱해 자연수로 바꿔요.\n${around} ÷ ${pi} = ${Math.round(around * shift)} ÷ ${Math.round(pi * shift)} = ${diameter}`;
}

// A base circle whose circumference is easy to work out in your head
function pickCircle(difficulty: Difficulty) {
  const pi = pickOne([3, 3, 3, 3.1, 3.14]);
  const radius = pi === 3 ? randomInt(1, 5) : pickOne(difficulty === 'hard' ? [1, 5, 10] : [5, 10]);
  return { pi, radius, diameter: radius * 2, around: times(radius * 2, pi) };
}

const TYPES = {
  easy: [
    'objects',
    'cylinder_parts',
    'cone_parts',
    'base_diameter',
    'sphere',
    'cone_segments',
    'compare',
  ],
  medium: ['net_width', 'net_height', 'turn', 'sphere', 'cone_segments', 'compare'],
  hard: ['net_reverse', 'side_area', 'net_perimeter', 'surface', 'volume', 'turn_net'],
} as const;

export function generateRoundSolidsProblem(difficulty: Difficulty): Problem {
  const id = `rs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'roundSolids' as const, difficulty, answerType: 'number' as const };

  if (type === 'objects') {
    const things = shuffle([...OBJECTS]);
    const target = pickOne(things);
    const number = things.indexOf(target) + 1;
    return {
      ...base,
      subtopic: '물건에서 입체도형 찾기',
      question: `그림에서 ${target.solid} 모양의 물건은 몇 번인가요?`,
      visual: { kind: 'objects', items: things.map((t) => t.item) },
      hint: '원기둥은 둥근기둥 모양, 원뿔은 둥근 뿔 모양, 구는 공 모양이에요. 물건의 위, 아래, 옆이 평평한지, 굽었는지, 뾰족한지 살펴보세요.',
      correctAnswer: number,
      explanations: steps(
        [
          '물건의 모양 살펴보기',
          things
            .map((t, i) => `${'①②③'[i]} ${josa(t.name, '은')} ${t.look} ${t.solid} 모양이에요.`)
            .join('\n'),
        ],
        [
          '번호 찾기',
          `${target.solid} 모양의 물건은 ${target.name}${copula(target.name)}. 그래서 ${number}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'cylinder_parts') {
    const height = randomInt(3, 12);
    const size: [number, number] = [3, 5];
    const sketch: Visual = { kind: 'round-solid', solid: 'cylinder', size };
    const item = pickOne<{
      question: string;
      answer: number;
      visual: Visual;
      hint: string;
      note: Step;
      last: string;
    }>([
      {
        question: '원기둥의 밑면은 모두 몇 개인가요?',
        answer: 2,
        visual: sketch,
        hint: '원기둥의 밑면은 평평한 원 모양의 면이에요. 그림에서 평평한 면이 어디어디에 있는지 찾아보세요.',
        note: [
          '밑면 찾기',
          '원기둥에서 서로 평행하고 합동인(모양과 크기가 똑같은) 두 원을 밑면이라고 해요.',
        ],
        last: '밑면은 위에 1개, 아래에 1개 있어서 모두 2개예요.',
      },
      {
        question: '원기둥에서 두 밑면과 만나는 굽은 면을 옆면이라고 해요. 옆면은 몇 개인가요?',
        answer: 1,
        visual: sketch,
        hint: '옆면은 원기둥의 옆을 한 바퀴 둘러싼 굽은 면이에요. 이 면이 중간에 끊어지는지 살펴보세요.',
        note: ['옆면 찾기', '원기둥의 옆을 한 바퀴 둘러싼 굽은 면이 옆면이에요.'],
        last: '굽은 면은 끊어지지 않고 하나로 이어져 있어서 옆면은 1개예요.',
      },
      {
        question: '원기둥의 밑면의 수와 옆면의 수를 더하면 모두 몇 개인가요?',
        answer: 3,
        visual: sketch,
        hint: '밑면은 평평한 원 모양의 면이고, 옆면은 굽은 면이에요. 두 가지를 따로 세어 보세요.',
        note: [
          '밑면과 옆면 세기',
          '평평한 원 모양의 밑면은 위와 아래에 2개 있어요.\n옆을 둘러싼 굽은 옆면은 1개예요.',
        ],
        last: '밑면 2개 + 옆면 1개 = 3개예요.',
      },
      {
        question: `원기둥의 두 밑면 사이의 거리가 ${cm(height)}예요. 이 원기둥의 높이는 몇 cm인가요?`,
        answer: height,
        visual: { ...sketch, labels: { height: '?' } },
        hint: '그림에서 ?로 나타낸 길이가 높이예요. 원기둥의 높이는 어디에서 어디까지 잰 길이인지 살펴보세요.',
        note: ['높이의 뜻', '원기둥에서 두 밑면 사이의 거리를 높이라고 해요.'],
        last: `두 밑면 사이의 거리가 ${cm(height)}라서 높이도 ${cm(height)}예요.`,
      },
    ]);
    return {
      ...base,
      subtopic: '원기둥의 구성 요소',
      question: item.question,
      visual: item.visual,
      hint: item.hint,
      correctAnswer: item.answer,
      explanations: steps(item.note, ['답 구하기', item.last]),
    };
  }

  if (type === 'cone_parts') {
    const height = randomInt(3, 12);
    const sketch: Visual = { kind: 'round-solid', solid: 'cone', size: [3, 5] };
    const item = pickOne<{
      question: string;
      answer: number;
      visual: Visual;
      hint: string;
      note: Step;
      last: string;
    }>([
      {
        question: '원뿔의 밑면은 몇 개인가요?',
        answer: 1,
        visual: sketch,
        hint: '원뿔의 밑면은 평평한 원 모양의 면이에요. 그림에서 평평한 면이 어디에 있는지 찾아보세요.',
        note: ['밑면 찾기', '원뿔에서 평평한 원 모양의 면을 밑면이라고 해요.'],
        last: '평평한 면은 아래쪽에만 있고 위쪽은 뾰족해요. 그래서 밑면은 1개예요.',
      },
      {
        question:
          '원뿔에서 뾰족한 부분의 점을 원뿔의 꼭짓점이라고 해요. 원뿔의 꼭짓점은 몇 개인가요?',
        answer: 1,
        visual: sketch,
        hint: '원뿔의 꼭짓점은 뾰족한 부분의 점이에요. 그림에서 뾰족한 곳을 모두 찾아보세요.',
        note: ['원뿔의 꼭짓점 찾기', '원뿔에서 뾰족한 부분의 점이 원뿔의 꼭짓점이에요.'],
        last: '뾰족한 부분은 위쪽 한 곳뿐이라서 원뿔의 꼭짓점은 1개예요.',
      },
      {
        question: '원뿔의 밑면의 수와 옆면의 수를 더하면 모두 몇 개인가요?',
        answer: 2,
        visual: sketch,
        hint: '밑면은 평평한 원 모양의 면이고, 옆면은 굽은 면이에요. 두 가지를 따로 세어 보세요.',
        note: [
          '밑면과 옆면 세기',
          '평평한 원 모양의 밑면은 아래에 1개 있어요.\n옆을 둘러싼 굽은 옆면도 1개예요.',
        ],
        last: '밑면 1개 + 옆면 1개 = 2개예요.',
      },
      {
        question: '원기둥의 밑면은 원뿔의 밑면보다 몇 개 더 많은가요?',
        answer: 1,
        visual: sketch,
        hint: '원기둥과 원뿔을 하나씩 떠올려 보세요. 평평한 원 모양의 면이 위와 아래 중 어디에 있나요?',
        note: [
          '밑면의 수 비교하기',
          '원기둥은 위와 아래가 모두 평평해서 밑면이 2개예요.\n원뿔은 위가 뾰족해서 밑면이 아래에 1개뿐이에요.',
        ],
        last: '2개 - 1개 = 1개 더 많아요.',
      },
      {
        question: `원뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이가 ${cm(height)}예요. 이 원뿔의 높이는 몇 cm인가요?`,
        answer: height,
        visual: { ...sketch, labels: { height: '?' } },
        hint: '그림에서 ?로 나타낸 길이가 높이예요. 원뿔의 높이는 꼭짓점에서 어디까지 잰 길이인지 살펴보세요.',
        note: ['높이의 뜻', '원뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이를 높이라고 해요.'],
        last: `수직으로 내린 선분의 길이가 ${cm(height)}라서 높이도 ${cm(height)}예요.`,
      },
    ]);
    return {
      ...base,
      subtopic: '원뿔의 구성 요소',
      question: item.question,
      visual: item.visual,
      hint: item.hint,
      correctAnswer: item.answer,
      explanations: steps(item.note, ['답 구하기', item.last]),
    };
  }

  if (type === 'base_diameter') {
    const solid = pickOne(['cylinder', 'cone'] as const);
    const name = solid === 'cylinder' ? '원기둥' : '원뿔';
    const radius = randomInt(2, 10);
    const diameter = radius * 2;
    const askDiameter = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '밑면의 지름과 반지름',
      question: askDiameter
        ? `밑면의 반지름이 ${cm(radius)}인 ${name}이 있어요. 이 ${name}의 밑면의 지름은 몇 cm인가요?`
        : `밑면의 지름이 ${cm(diameter)}인 ${name}이 있어요. 이 ${name}의 밑면의 반지름은 몇 cm인가요?`,
      visual: {
        kind: 'round-solid',
        solid,
        size: [3, 5],
        labels: askDiameter ? { radius: cm(radius) } : { diameter: cm(diameter) },
      },
      hint: `${name}의 밑면은 원이에요. 원의 지름은 반지름의 2배예요.`,
      correctAnswer: askDiameter ? diameter : radius,
      explanations: askDiameter
        ? steps(
            ['밑면의 모양', `${name}의 밑면은 원이에요. 원의 지름은 반지름의 2배예요.`],
            ['지름 구하기', `${radius} × 2 = ${cm(diameter)}`],
          )
        : steps(
            ['밑면의 모양', `${name}의 밑면은 원이에요. 원의 반지름은 지름의 반이에요.`],
            ['반지름 구하기', `${diameter} ÷ 2 = ${cm(radius)}`],
          ),
    };
  }

  if (type === 'sphere') {
    const radius = randomInt(2, 10);
    const diameter = radius * 2;
    const askDiameter = Math.random() < 0.5;
    // Half of the questions name the radius by what it is, the distance from the center to the surface
    const byCenter = Math.random() < 0.5;
    const radiusIs = '구의 중심에서 구의 겉면의 한 점을 이은 선분이 구의 반지름이에요.';
    return {
      ...base,
      subtopic: '구의 지름과 반지름',
      question: askDiameter
        ? byCenter
          ? `구의 중심에서 구의 겉면의 한 점까지의 거리가 ${cm(radius)}예요. 이 구의 지름은 몇 cm인가요?`
          : `반지름이 ${cm(radius)}인 구의 지름은 몇 cm인가요?`
        : byCenter
          ? `지름이 ${cm(diameter)}인 구가 있어요. 구의 중심에서 구의 겉면의 한 점까지의 거리는 몇 cm인가요?`
          : `지름이 ${cm(diameter)}인 구의 반지름은 몇 cm인가요?`,
      visual: {
        kind: 'round-solid',
        solid: 'sphere',
        labels: askDiameter ? { radius: cm(radius) } : { diameter: cm(diameter) },
      },
      hint: `${radiusIs} 구의 지름은 반지름의 2배예요.`,
      correctAnswer: askDiameter ? diameter : radius,
      explanations: askDiameter
        ? steps(
            byCenter && ['구의 반지름', `${radiusIs}\n그래서 이 구의 반지름은 ${cm(radius)}예요.`],
            ['지름과 반지름', '구의 지름은 반지름의 2배예요.'],
            ['지름 구하기', `${radius} × 2 = ${cm(diameter)}`],
          )
        : steps(
            byCenter && ['구의 반지름', `${radiusIs}\n그래서 구의 반지름을 구하면 돼요.`],
            ['지름과 반지름', '구의 반지름은 지름의 반이에요.'],
            ['반지름 구하기', `${diameter} ÷ 2 = ${cm(radius)}`],
          ),
    };
  }

  if (type === 'cone_segments') {
    const [radius, height, slant] = pickOne(CONES);
    const ask = pickOne(
      difficulty === 'easy'
        ? (['slant', 'height'] as const)
        : (['slant', 'height', 'diameter'] as const),
    );
    const item = {
      slant: {
        text: '모선의 길이는',
        answer: slant,
        hint: '모선은 원뿔의 꼭짓점과 밑면의 둘레의 한 점을 이은 선분이에요. 그림에서 옆면을 따라 비스듬히 그은 선분을 찾아보세요.',
        last: `모선의 길이는 ${cm(slant)}예요. 높이 ${cm(height)}와 헷갈리지 않게 조심해요.`,
      },
      height: {
        text: '높이는',
        answer: height,
        hint: '높이는 원뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이예요. 비스듬한 모선과 헷갈리지 않게 살펴보세요.',
        last: `높이는 ${cm(height)}예요. 비스듬한 모선 ${cm(slant)}와 헷갈리지 않게 조심해요.`,
      },
      diameter: {
        text: '밑면의 지름은',
        answer: radius * 2,
        hint: '그림에서 밑면에 그은 선분은 밑면의 반지름이에요. 지름은 반지름의 몇 배인지 떠올려 보세요.',
        last: `밑면의 지름은 반지름의 2배예요.\n${radius} × 2 = ${cm(radius * 2)}`,
      },
    }[ask];
    return {
      ...base,
      subtopic: '원뿔의 모선과 높이',
      question: `그림과 같은 원뿔에서 ${item.text} 몇 cm인가요?`,
      visual: {
        kind: 'round-solid',
        solid: 'cone',
        size: [radius, height],
        labels: { radius: cm(radius), height: cm(height), slant: cm(slant) },
      },
      hint: item.hint,
      correctAnswer: item.answer,
      explanations: steps(
        [
          '그림의 선분 구별하기',
          `모선(옆면을 따라 비스듬히 그은 선분): ${cm(slant)}\n높이(꼭짓점에서 밑면에 수직으로 내린 선분의 길이): ${cm(height)}\n밑면의 반지름(밑면의 중심에서 둘레까지 그은 선분): ${cm(radius)}`,
        ],
        ['답 구하기', item.last],
      ),
    };
  }

  if (type === 'compare') {
    const clues = CLUES.filter((clue) => difficulty !== 'easy' || clue.about !== 'turn');
    const matches = (clue: (typeof CLUES)[number]) =>
      SOLID_NAMES.filter((name) => clue.is(FACTS[name]));
    if (Math.random() < 0.6) {
      const clue = pickOne(clues.filter((c) => matches(c).length === 1));
      const [name] = matches(clue);
      const order = shuffle([...SOLID_NAMES]);
      const number = order.indexOf(name) + 1;
      return {
        ...base,
        subtopic: '원기둥, 원뿔, 구 비교',
        question: `${clue.text} 도형은 ① ${order[0]}, ② ${order[1]}, ③ ${order[2]} 중 몇 번인가요?`,
        hint: COMPARE_HINTS[clue.about],
        correctAnswer: number,
        explanations: steps(NOTES[clue.about], [
          '번호 찾기',
          `${clue.text} 도형은 ${name}${copula(name)}. 그래서 ${number}번이에요.`,
        ]),
      };
    }
    const clue = pickOne(clues.filter((c) => c.about !== 'turn'));
    const names = matches(clue);
    return {
      ...base,
      subtopic: '원기둥, 원뿔, 구 비교',
      question: `원기둥, 원뿔, 구 중에서 ${clue.text} 도형은 모두 몇 개인가요?`,
      hint: COMPARE_HINTS[clue.about],
      correctAnswer: names.length,
      explanations: steps(NOTES[clue.about], [
        '개수 세기',
        `${clue.text} 도형: ${names.join(', ')} → 모두 ${names.length}개예요.`,
      ]),
    };
  }

  if (type === 'net_width' || type === 'net_reverse') {
    const { pi, radius, diameter, around } = pickCircle(difficulty);
    const height = randomInt(3, 10);
    const useRadius = Math.random() < 0.5;
    const part = useRadius ? '반지름' : '지름';
    const value = useRadius ? radius : diameter;
    if (type === 'net_width') {
      return {
        ...base,
        subtopic: '전개도에서 옆면의 가로',
        question: `밑면의 ${part}이 ${cm(value)}인 원기둥의 전개도에서 옆면의 가로는 몇 cm인가요? ${piNote(pi)}`,
        visual: {
          kind: 'round-solid',
          solid: 'cylinder-net',
          size: [radius, height],
          labels: { [useRadius ? 'radius' : 'diameter']: cm(value), width: '?' },
        },
        hint: `옆면은 밑면의 둘레를 한 바퀴 감싸고 있어요. 그래서 펼친 옆면의 가로는 밑면의 둘레와 같아요.${
          useRadius ? ' 문제에 나온 길이가 지름이 아니라 반지름인 것도 살펴보세요.' : ''
        }`,
        correctAnswer: around,
        explanations: steps(
          [
            '옆면의 가로와 밑면의 둘레',
            '옆면은 밑면의 둘레를 한 바퀴 감싸고 있어요.\n그래서 펼친 옆면의 가로는 밑면의 둘레와 같아요.',
          ],
          useRadius && [
            '밑면의 지름 구하기',
            `지름은 반지름의 2배예요.\n${radius} × 2 = ${cm(diameter)}`,
          ],
          [
            '옆면의 가로 구하기',
            `밑면의 둘레는 지름 × 원주율이에요.\n${diameter} × ${pi} = ${cm(around)}`,
          ],
        ),
      };
    }
    return {
      ...base,
      subtopic: '옆면의 가로로 밑면의 지름·반지름 구하기',
      question: `원기둥의 전개도에서 옆면의 가로가 ${cm(around)}예요. 이 원기둥의 밑면의 ${part}은 몇 cm인가요? ${piNote(pi)}`,
      visual: {
        kind: 'round-solid',
        solid: 'cylinder-net',
        size: [radius, height],
        labels: { [useRadius ? 'radius' : 'diameter']: '?', width: cm(around) },
      },
      hint: `펼친 옆면의 가로는 밑면의 둘레와 같아요. 지름에 원주율을 곱하면 둘레가 되니까, 둘레에서 지름으로 되돌아가는 방법을 생각해 보세요.${
        useRadius ? ' 지름을 구한 다음 반지름으로 바꿔요.' : ''
      }`,
      correctAnswer: value,
      explanations: steps(
        [
          '옆면의 가로와 밑면의 둘레',
          `펼친 옆면의 가로는 밑면의 둘레와 같아요.\n그래서 밑면의 둘레는 ${cm(around)}예요.`,
        ],
        [
          '밑면의 지름 구하기',
          `지름 × 원주율 = 둘레니까 지름은 둘레 ÷ 원주율이에요.\n${divideText(around, pi, diameter)}cm`,
        ],
        useRadius && [
          '밑면의 반지름 구하기',
          `반지름은 지름의 반이에요.\n${diameter} ÷ 2 = ${cm(radius)}`,
        ],
      ),
    };
  }

  if (type === 'net_height') {
    const radius = randomInt(1, 5);
    const height = randomInt(3, 12);
    const around = radius * 2 * 3;
    const fromNet = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '전개도에서 옆면의 세로',
      question: fromNet
        ? `원기둥의 전개도에서 옆면의 가로가 ${cm(around)}, 세로가 ${cm(height)}예요. 이 원기둥의 높이는 몇 cm인가요?`
        : `높이가 ${cm(height)}인 원기둥의 전개도에서 옆면의 세로는 몇 cm인가요?`,
      visual: fromNet
        ? {
            kind: 'round-solid',
            solid: 'cylinder-net',
            size: [radius, height],
            labels: { width: cm(around), height: cm(height) },
          }
        : {
            kind: 'round-solid',
            solid: 'cylinder',
            size: [radius, height],
            labels: { height: cm(height) },
          },
      hint: '원기둥을 세워 놓고 옆면을 펼친다고 생각해 보세요. 펼친 직사각형의 세로는 원기둥의 어느 길이와 같을까요?',
      correctAnswer: height,
      explanations: steps(
        [
          '옆면의 가로와 세로',
          '펼친 옆면은 직사각형이에요.\n가로는 밑면의 둘레와 같고, 세로는 원기둥의 높이와 같아요.',
        ],
        [
          '답 구하기',
          fromNet
            ? `옆면의 세로가 ${cm(height)}라서 원기둥의 높이도 ${cm(height)}예요.\n가로 ${cm(around)}는 밑면의 둘레라서 높이와는 상관없어요.`
            : `원기둥의 높이가 ${cm(height)}라서 옆면의 세로도 ${cm(height)}예요.`,
        ],
      ),
    };
  }

  if (type === 'turn') {
    const shape = pickOne(['rectangle', 'triangle', 'semicircle'] as const);
    if (shape === 'semicircle') {
      const radius = randomInt(2, 10);
      const diameter = radius * 2;
      const askDiameter = Math.random() < 0.5;
      return {
        ...base,
        subtopic: '돌려서 만든 입체도형',
        question: askDiameter
          ? `반지름이 ${cm(radius)}인 반원 모양의 종이를 지름을 기준으로 한 바퀴 돌려 구를 만들었어요. 이 구의 지름은 몇 cm인가요?`
          : `지름이 ${cm(diameter)}인 반원 모양의 종이를 지름을 기준으로 한 바퀴 돌려 구를 만들었어요. 이 구의 반지름은 몇 cm인가요?`,
        visual: {
          kind: 'round-solid',
          solid: 'sphere',
          labels: askDiameter ? { diameter: '?' } : { radius: '?' },
        },
        hint: '반원을 지름을 기준으로 한 바퀴 돌리면 구가 돼요. 반원의 반지름이 그대로 구의 반지름이 돼요.',
        correctAnswer: askDiameter ? diameter : radius,
        explanations: steps(
          [
            '만들어지는 도형',
            '반원을 지름을 기준으로 한 바퀴 돌리면 구가 돼요.\n반원의 반지름이 그대로 구의 반지름이 돼요.',
          ],
          askDiameter
            ? [
                '구의 지름 구하기',
                `구의 반지름이 ${cm(radius)}니까 지름은 그 2배예요.\n${radius} × 2 = ${cm(diameter)}`,
              ]
            : [
                '구의 반지름 구하기',
                `반원의 지름이 ${cm(diameter)}니까 반지름은 그 반이에요.\n${diameter} ÷ 2 = ${cm(radius)}`,
              ],
        ),
      };
    }

    const isCylinder = shape === 'rectangle';
    const across = randomInt(2, 8);
    let along = randomInt(3, 12);
    // Equal sides would make the rectangle a square
    while (along === across) along = randomInt(3, 12);
    const name = isCylinder ? '원기둥' : '원뿔';
    // The side the paper turns around becomes the height, the other one the radius of the base
    const axisIsFirst = isCylinder && Math.random() < 0.5;
    const [axis, other] = isCylinder
      ? axisIsFirst
        ? ['가로', '세로']
        : ['세로', '가로']
      : ['높이인 변', '밑변'];
    const paper = isCylinder
      ? `가로 ${cm(axisIsFirst ? along : across)}, 세로 ${cm(axisIsFirst ? across : along)}인 직사각형 모양의 종이를 ${axis}를 기준으로`
      : `밑변 ${cm(across)}, 높이 ${cm(along)}인 직각삼각형 모양의 종이를 높이인 변을 기준으로`;
    const ask = pickOne(['radius', 'diameter', 'height'] as const);
    const item = {
      radius: { text: '밑면의 반지름은', answer: across },
      diameter: { text: '밑면의 지름은', answer: across * 2 },
      height: { text: '높이는', answer: along },
    }[ask];
    return {
      ...base,
      subtopic: '돌려서 만든 입체도형',
      question: `${paper} 한 바퀴 돌려 ${name}을 만들었어요. 이 ${name}의 ${item.text} 몇 cm인가요?`,
      visual: {
        kind: 'round-solid',
        solid: isCylinder ? 'cylinder' : 'cone',
        size: [across, along],
        labels: { [ask]: '?' },
      },
      hint: `기준이 되는 변은 제자리에 있고, 나머지 부분이 그 둘레를 한 바퀴 돌아요. 어느 변이 ${name}의 높이가 되고 어느 변이 밑면의 반지름이 될지 생각해 보세요.`,
      correctAnswer: item.answer,
      explanations: steps(
        [
          '만들어지는 도형',
          isCylinder
            ? '직사각형을 한 변을 기준으로 한 바퀴 돌리면 원기둥이 돼요.'
            : '직각삼각형을 직각을 낀 한 변을 기준으로 한 바퀴 돌리면 원뿔이 돼요.',
        ],
        [
          '높이와 반지름 찾기',
          `기준이 된 ${axis} ${cm(along)}는 ${name}의 높이가 돼요.\n${other} ${cm(across)}는 기준을 중심으로 원을 그리며 돌아서 밑면의 반지름이 돼요.`,
        ],
        ask === 'diameter'
          ? ['밑면의 지름 구하기', `지름은 반지름의 2배예요.\n${across} × 2 = ${cm(across * 2)}`]
          : ['답 구하기', `${name}의 ${item.text} ${cm(item.answer)}예요.`],
      ),
    };
  }

  if (type === 'turn_net') {
    const across = randomInt(1, 5);
    let along = randomInt(3, 10);
    while (along === across) along = randomInt(3, 10);
    const width = across * 2 * 3;
    return {
      ...base,
      subtopic: '돌려 만든 원기둥의 전개도',
      question: `가로 ${cm(across)}, 세로 ${cm(along)}인 직사각형 모양의 종이를 세로를 기준으로 한 바퀴 돌려 만든 원기둥의 전개도에서 옆면의 가로는 몇 cm인가요? ${piNote(3)}`,
      visual: {
        kind: 'round-solid',
        solid: 'cylinder-net',
        size: [across, along],
        labels: { width: '?', height: cm(along) },
      },
      hint: '먼저 돌려서 만든 원기둥의 밑면의 반지름이 직사각형의 어느 변인지 찾아보세요. 펼친 옆면의 가로는 밑면의 둘레와 같아요.',
      correctAnswer: width,
      explanations: steps(
        [
          '원기둥의 밑면의 반지름',
          `세로를 기준으로 돌리면 가로 ${cm(across)}가 밑면의 반지름이 돼요.`,
        ],
        ['밑면의 지름 구하기', `지름은 반지름의 2배예요.\n${across} × 2 = ${cm(across * 2)}`],
        [
          '옆면의 가로 구하기',
          `펼친 옆면의 가로는 밑면의 둘레(지름 × 원주율)와 같아요.\n${across * 2} × 3 = ${cm(width)}`,
        ],
      ),
    };
  }

  // The rest all work on a cylinder with 원주율 3, kept within numbers a child can hold in mind
  let radius = randomInt(1, 5);
  let height = randomInt(2, 10);
  const diameter = () => radius * 2;
  const around = () => diameter() * 3;
  const baseArea = () => radius * radius * 3;
  const sideArea = () => around() * height;
  const reroll = (tooBig: () => boolean) => {
    while (tooBig()) {
      radius = randomInt(1, 5);
      height = randomInt(2, 10);
    }
  };
  const sketch = (): Visual => ({
    kind: 'round-solid',
    solid: 'cylinder',
    size: [radius, height],
    labels: { radius: cm(radius), height: cm(height) },
  });
  const diameterStep = (): Step => [
    '밑면의 지름 구하기',
    `지름은 반지름의 2배예요.\n${radius} × 2 = ${cm(diameter())}`,
  ];
  const widthStep = (): Step => [
    '옆면의 가로 구하기',
    `펼친 옆면의 가로는 밑면의 둘레(지름 × 원주율)와 같아요.\n${diameter()} × 3 = ${cm(around())}`,
  ];
  const sideAreaStep = (): Step => [
    '옆면의 넓이 구하기',
    `옆면은 가로 ${cm(around())}, 세로 ${cm(height)}인 직사각형이에요.\n${timesText(around(), height)}cm²`,
  ];
  const baseAreaStep = (title: string): Step => [
    title,
    `원의 넓이는 반지름 × 반지름 × 원주율이에요.\n${radius} × ${radius} × 3 = ${baseArea()}cm²`,
  ];

  if (type === 'side_area') {
    reroll(() => sideArea() > 200);
    return {
      ...base,
      subtopic: '원기둥의 옆면의 넓이',
      question: `밑면의 반지름이 ${cm(radius)}, 높이가 ${cm(height)}인 원기둥의 옆면의 넓이는 몇 cm²인가요? ${piNote(3)}`,
      visual: {
        kind: 'round-solid',
        solid: 'cylinder-net',
        size: [radius, height],
        labels: { radius: cm(radius), height: cm(height) },
      },
      hint: '옆면을 펼치면 직사각형이에요. 이 직사각형의 가로와 세로가 원기둥의 어느 길이와 같은지 떠올려 보세요.',
      correctAnswer: sideArea(),
      explanations: steps(diameterStep(), widthStep(), sideAreaStep()),
    };
  }

  if (type === 'net_perimeter') {
    const whole = Math.random() < 0.5;
    const answer = whole ? around() * 4 + height * 2 : (around() + height) * 2;
    return {
      ...base,
      subtopic: '전개도의 둘레',
      question: whole
        ? `밑면의 지름이 ${cm(diameter())}, 높이가 ${cm(height)}인 원기둥의 전개도의 둘레는 몇 cm인가요? ${piNote(3)}`
        : `밑면의 지름이 ${cm(diameter())}, 높이가 ${cm(height)}인 원기둥의 전개도에서 옆면인 직사각형의 둘레는 몇 cm인가요? ${piNote(3)}`,
      visual: {
        kind: 'round-solid',
        solid: 'cylinder-net',
        size: [radius, height],
        labels: { diameter: cm(diameter()), height: cm(height) },
      },
      hint: whole
        ? '전개도의 가장자리를 손가락으로 한 바퀴 따라가 보세요. 원 2개의 둘레와 직사각형의 네 변을 모두 지나요. 길이가 같은 것끼리 묶어 보세요.'
        : '펼친 옆면은 직사각형이에요. 가로와 세로가 원기둥의 어느 길이와 같은지 찾은 다음 직사각형의 둘레를 구해요.',
      correctAnswer: answer,
      explanations: whole
        ? steps(
            [
              '밑면의 둘레 구하기',
              `밑면의 둘레는 지름 × 원주율이에요.\n${diameter()} × 3 = ${cm(around())}`,
            ],
            [
              '둘레를 이루는 선 찾기',
              `전개도의 둘레는 원 2개의 둘레, 옆면의 가로 2개, 옆면의 세로 2개로 되어 있어요.\n옆면의 가로는 밑면의 둘레와 같은 ${cm(around())}, 세로는 높이와 같은 ${cm(height)}예요.`,
            ],
            [
              '길이가 같은 것끼리 묶기',
              `${cm(around())}인 곳이 4군데: ${around()} × 4 = ${around() * 4}\n${cm(height)}인 곳이 2군데: ${height} × 2 = ${height * 2}`,
            ],
            ['전개도의 둘레 구하기', `${around() * 4} + ${height * 2} = ${cm(answer)}`],
          )
        : steps(
            widthStep(),
            ['옆면의 세로', `옆면의 세로는 원기둥의 높이와 같아서 ${cm(height)}예요.`],
            [
              '옆면의 둘레 구하기',
              `직사각형의 둘레는 가로와 세로를 더한 다음 2배 해요.\n(${around()} + ${height}) × 2 = ${around() + height} × 2 = ${cm(answer)}`,
            ],
          ),
    };
  }

  if (type === 'surface') {
    reroll(() => baseArea() * 2 + sideArea() > 200);
    const answer = baseArea() * 2 + sideArea();
    return {
      ...base,
      subtopic: '원기둥의 겉넓이',
      question: `밑면의 반지름이 ${cm(radius)}, 높이가 ${cm(height)}인 원기둥의 겉넓이는 몇 cm²인가요? ${piNote(3)}`,
      visual: sketch(),
      hint: '겉넓이는 전개도의 넓이와 같아요. 전개도는 원 모양의 밑면 2개와 직사각형 모양의 옆면 1개로 되어 있어요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '겉넓이 구하는 방법',
          '겉넓이는 전개도의 넓이와 같아요.\n밑면 2개의 넓이와 옆면의 넓이를 더해요.',
        ],
        baseAreaStep('한 밑면의 넓이 구하기'),
        diameterStep(),
        widthStep(),
        sideAreaStep(),
        [
          '겉넓이 구하기',
          `밑면은 2개라서 ${timesText(baseArea(), 2)}cm²\n밑면 2개의 넓이와 옆면의 넓이를 더해요.\n${baseArea() * 2} + ${sideArea()} = ${answer}cm²`,
        ],
      ),
    };
  }

  reroll(() => baseArea() * height > 200 || radius === 1);
  const volume = baseArea() * height;
  return {
    ...base,
    subtopic: '원기둥의 부피',
    question: `밑면의 반지름이 ${cm(radius)}, 높이가 ${cm(height)}인 원기둥의 부피는 몇 cm³인가요? ${piNote(3)}`,
    visual: sketch(),
    hint: '직육면체의 부피는 밑면의 넓이 × 높이였어요. 원기둥도 밑면의 넓이에 높이를 곱해요. 원기둥의 밑면은 원이에요.',
    correctAnswer: volume,
    explanations: steps(
      [
        '부피 구하는 방법',
        '원기둥은 밑면인 원을 높이만큼 쌓은 모양이에요.\n그래서 직육면체처럼 밑면의 넓이 × 높이로 부피를 구해요.',
      ],
      baseAreaStep('밑면의 넓이 구하기'),
      ['부피 구하기', `밑면의 넓이에 높이를 곱해요.\n${timesText(baseArea(), height)}cm³`],
    ),
  };
}
