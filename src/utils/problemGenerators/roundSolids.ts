import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';

type Visual = Extract<ProblemVisual, { kind: 'round-solid' }>;

const SOLID_NAMES = ['원기둥', '원뿔', '구'] as const;
type SolidName = (typeof SOLID_NAMES)[number];

const FACTS: Record<SolidName, { bases: number; apex: boolean; front: string; made: string }> = {
  원기둥: { bases: 2, apex: false, front: '직사각형', made: '직사각형' },
  원뿔: { bases: 1, apex: true, front: '삼각형', made: '직각삼각형' },
  구: { bases: 0, apex: false, front: '원', made: '반원' },
};

type Fact = (typeof FACTS)[SolidName];
const SHAPE_NOTE =
  '원기둥은 밑면이 2개이고 앞과 옆에서 보면 직사각형이에요. 원뿔은 밑면이 1개이고 뾰족한 원뿔의 꼭짓점이 있으며 앞과 옆에서 보면 삼각형이에요. 구는 밑면도 꼭짓점도 없고 어느 방향에서 보아도 원이에요. 원기둥과 원뿔을 위에서 본 모양은 원이에요.';
const TURN_NOTE =
  '직사각형을 한 변을 기준으로 돌리면 원기둥, 직각삼각형을 직각을 낀 한 변을 기준으로 돌리면 원뿔, 반원을 지름을 기준으로 돌리면 구가 돼요.';

// Each clue is true for the solids that pass `is`; `turn` clues are about rotating a flat shape
const CLUES: { text: string; is: (f: Fact) => boolean; turn?: boolean }[] = [
  { text: '밑면이 2개인', is: (f) => f.bases === 2 },
  { text: '밑면이 1개인', is: (f) => f.bases === 1 },
  { text: '밑면이 없는', is: (f) => f.bases === 0 },
  { text: '밑면이 있는', is: (f) => f.bases > 0 },
  { text: '평평한 면이 있는', is: (f) => f.bases > 0 },
  { text: '굽은 면이 있는', is: () => true },
  { text: '뾰족한 꼭짓점이 있는', is: (f) => f.apex },
  { text: '뾰족한 꼭짓점이 없는', is: (f) => !f.apex },
  { text: '위에서 본 모양이 원인', is: () => true },
  { text: '앞에서 본 모양이 직사각형인', is: (f) => f.front === '직사각형' },
  { text: '앞에서 본 모양이 삼각형인', is: (f) => f.front === '삼각형' },
  { text: '옆에서 본 모양이 삼각형인', is: (f) => f.front === '삼각형' },
  { text: '옆에서 본 모양이 원인', is: (f) => f.front === '원' },
  { text: '어느 방향에서 보아도 모양이 원인', is: (f) => f.front === '원' },
  {
    text: '직사각형 모양의 종이를 한 변을 기준으로 한 바퀴 돌려 만든',
    is: (f) => f.made === '직사각형',
    turn: true,
  },
  {
    text: '직각삼각형 모양의 종이를 직각을 낀 한 변을 기준으로 한 바퀴 돌려 만든',
    is: (f) => f.made === '직각삼각형',
    turn: true,
  },
  {
    text: '반원 모양의 종이를 지름을 기준으로 한 바퀴 돌려 만든',
    is: (f) => f.made === '반원',
    turn: true,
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
    look: '위와 아래가 둥글고 평평하며 옆이 굽은',
  },
  { item: 'party-hat', name: '고깔모자', solid: '원뿔', look: '아래가 둥글고 위로 갈수록 뾰족한' },
  { item: 'ball', name: '축구공', solid: '구', look: '어느 방향에서 보아도 둥근' },
] as const;

const cm = (n: number | string) => `${n}cm`;
const piNote = (pi: number) => `(단, 원주율은 ${josa(pi, '으로')} 계산합니다)`;
const times = (a: number, b: number) => Math.round(a * b * 100) / 100;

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
          things.map((t) => `${josa(t.name, '은')} ${t.look} ${t.solid} 모양이에요.`).join(' '),
        ],
        ['번호 찾기', `${target.solid} 모양의 물건은 ${target.name}이므로 ${number}번이에요.`],
      ),
    };
  }

  if (type === 'cylinder_parts') {
    const height = randomInt(3, 12);
    const size: [number, number] = [3, 5];
    const sketch: Visual = { kind: 'round-solid', solid: 'cylinder', size };
    const item = pickOne([
      {
        question: '원기둥의 밑면은 모두 몇 개인가요?',
        answer: 2,
        visual: sketch,
        last: '원기둥의 밑면은 위와 아래에 하나씩 있어서 모두 2개예요.',
      },
      {
        question: '원기둥에서 두 밑면과 만나는 굽은 면을 옆면이라고 해요. 옆면은 몇 개인가요?',
        answer: 1,
        visual: sketch,
        last: '두 밑면을 둘러싼 굽은 면은 하나로 이어져 있어서 옆면은 1개예요.',
      },
      {
        question: '원기둥의 밑면의 수와 옆면의 수를 더하면 모두 몇 개인가요?',
        answer: 3,
        visual: sketch,
        last: '밑면 2개 + 옆면 1개 = 3개예요.',
      },
      {
        question: `원기둥의 두 밑면 사이의 거리가 ${cm(height)}예요. 이 원기둥의 높이는 몇 cm인가요?`,
        answer: height,
        visual: { ...sketch, labels: { height: '?' } },
        last: `두 밑면 사이의 거리가 ${cm(height)}이므로 높이는 ${cm(height)}예요.`,
      },
    ]);
    return {
      ...base,
      subtopic: '원기둥의 구성 요소',
      question: item.question,
      visual: item.visual,
      hint: '원기둥에서 서로 평행하고 합동인 두 원을 밑면, 두 밑면과 만나는 굽은 면을 옆면, 두 밑면 사이의 거리를 높이라고 해요.',
      correctAnswer: item.answer,
      explanations: steps(
        [
          '원기둥 살펴보기',
          '원기둥은 서로 평행하고 합동인 원 모양의 밑면 2개와 굽은 옆면 1개로 이루어져 있고, 두 밑면 사이의 거리가 높이예요.',
        ],
        ['답 구하기', item.last],
      ),
    };
  }

  if (type === 'cone_parts') {
    const height = randomInt(3, 12);
    const sketch: Visual = { kind: 'round-solid', solid: 'cone', size: [3, 5] };
    const item = pickOne([
      {
        question: '원뿔의 밑면은 몇 개인가요?',
        answer: 1,
        visual: sketch,
        last: '원뿔에서 평평한 원 모양의 면은 아래쪽에만 있어서 밑면은 1개예요.',
      },
      {
        question:
          '원뿔에서 뾰족한 부분의 점을 원뿔의 꼭짓점이라고 해요. 원뿔의 꼭짓점은 몇 개인가요?',
        answer: 1,
        visual: sketch,
        last: '원뿔에서 뾰족한 부분은 한 곳뿐이므로 원뿔의 꼭짓점은 1개예요.',
      },
      {
        question: '원뿔의 밑면의 수와 옆면의 수를 더하면 모두 몇 개인가요?',
        answer: 2,
        visual: sketch,
        last: '밑면 1개 + 옆면 1개 = 2개예요.',
      },
      {
        question: '원기둥의 밑면은 원뿔의 밑면보다 몇 개 더 많은가요?',
        answer: 1,
        visual: sketch,
        last: '원기둥의 밑면은 2개, 원뿔의 밑면은 1개이므로 2개 - 1개 = 1개 더 많아요.',
      },
      {
        question: `원뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이가 ${cm(height)}예요. 이 원뿔의 높이는 몇 cm인가요?`,
        answer: height,
        visual: { ...sketch, labels: { height: '?' } },
        last: `꼭짓점에서 밑면에 수직으로 내린 선분의 길이가 높이이므로 ${cm(height)}예요.`,
      },
    ]);
    return {
      ...base,
      subtopic: '원뿔의 구성 요소',
      question: item.question,
      visual: item.visual,
      hint: '원뿔에서 평평한 면을 밑면, 옆을 둘러싼 굽은 면을 옆면, 뾰족한 부분의 점을 원뿔의 꼭짓점이라고 해요.',
      correctAnswer: item.answer,
      explanations: steps(
        [
          '원뿔 살펴보기',
          '원뿔은 원 모양의 밑면 1개, 굽은 옆면 1개, 원뿔의 꼭짓점 1개로 이루어져 있고, 꼭짓점에서 밑면에 수직으로 내린 선분의 길이가 높이예요.',
        ],
        ['답 구하기', item.last],
      ),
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
      explanations: steps(
        ['밑면의 모양', `${name}의 밑면은 원이고, 원의 지름은 반지름의 2배예요.`],
        askDiameter
          ? ['지름 구하기', `${radius} × 2 = ${cm(diameter)}`]
          : ['반지름 구하기', `${diameter} ÷ 2 = ${cm(radius)}`],
      ),
    };
  }

  if (type === 'sphere') {
    const radius = randomInt(2, 10);
    const diameter = radius * 2;
    const askDiameter = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '구의 지름과 반지름',
      question: askDiameter
        ? pickOne([
            `반지름이 ${cm(radius)}인 구의 지름은 몇 cm인가요?`,
            `구의 중심에서 구의 겉면의 한 점까지의 거리가 ${cm(radius)}예요. 이 구의 지름은 몇 cm인가요?`,
          ])
        : pickOne([
            `지름이 ${cm(diameter)}인 구의 반지름은 몇 cm인가요?`,
            `지름이 ${cm(diameter)}인 구가 있어요. 구의 중심에서 구의 겉면의 한 점까지의 거리는 몇 cm인가요?`,
          ]),
      visual: {
        kind: 'round-solid',
        solid: 'sphere',
        labels: askDiameter ? { radius: cm(radius) } : { diameter: cm(diameter) },
      },
      hint: '구의 중심에서 구의 겉면의 한 점을 이은 선분이 구의 반지름이에요. 구의 지름은 반지름의 2배예요.',
      correctAnswer: askDiameter ? diameter : radius,
      explanations: steps(
        [
          '구의 중심과 반지름',
          '구에서 가장 안쪽에 있는 점이 구의 중심이고, 구의 중심에서 구의 겉면의 한 점을 이은 선분이 구의 반지름이에요. 구의 지름은 반지름의 2배예요.',
        ],
        askDiameter
          ? ['지름 구하기', `${radius} × 2 = ${cm(diameter)}`]
          : ['반지름 구하기', `${diameter} ÷ 2 = ${cm(radius)}`],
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
        last: `원뿔의 꼭짓점과 밑면의 둘레의 한 점을 이은 비스듬한 선분이 모선이므로 모선의 길이는 ${cm(slant)}예요.`,
      },
      height: {
        text: '높이는',
        answer: height,
        last: `원뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이가 높이이므로 높이는 ${cm(height)}예요.`,
      },
      diameter: {
        text: '밑면의 지름은',
        answer: radius * 2,
        last: `밑면의 반지름이 ${cm(radius)}이므로 밑면의 지름은 ${radius} × 2 = ${cm(radius * 2)}예요.`,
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
      hint: '모선은 원뿔의 꼭짓점과 밑면의 둘레의 한 점을 이은 선분이고, 높이는 꼭짓점에서 밑면에 수직으로 내린 선분의 길이예요.',
      correctAnswer: item.answer,
      explanations: steps(
        [
          '그림의 선분 구별하기',
          `옆면을 따라 비스듬히 그은 ${cm(slant)}인 선분은 모선, 꼭짓점에서 밑면에 수직으로 내린 ${cm(height)}인 선분은 높이, 밑면에 그은 ${cm(radius)}인 선분은 밑면의 반지름이에요.`,
        ],
        ['답 구하기', item.last],
      ),
    };
  }

  if (type === 'compare') {
    const clues = CLUES.filter((clue) => difficulty !== 'easy' || !clue.turn);
    const matches = (clue: (typeof CLUES)[number]) =>
      SOLID_NAMES.filter((name) => clue.is(FACTS[name]));
    const note = (clue: (typeof CLUES)[number]): Step => [
      '세 도형의 특징',
      clue.turn ? TURN_NOTE : SHAPE_NOTE,
    ];
    const hint =
      '원기둥, 원뿔, 구를 하나씩 떠올리며 밑면의 수, 꼭짓점, 위·앞·옆에서 본 모양을 비교해 보세요.';
    if (Math.random() < 0.6) {
      const clue = pickOne(clues.filter((c) => matches(c).length === 1));
      const [name] = matches(clue);
      const order = shuffle([...SOLID_NAMES]);
      const number = order.indexOf(name) + 1;
      return {
        ...base,
        subtopic: '원기둥, 원뿔, 구 비교',
        question: `${clue.text} 도형은 ① ${order[0]}, ② ${order[1]}, ③ ${order[2]} 중 몇 번인가요?`,
        hint,
        correctAnswer: number,
        explanations: steps(note(clue), [
          '번호 찾기',
          `${clue.text} 도형은 ${name}이므로 ${number}번이에요.`,
        ]),
      };
    }
    const clue = pickOne(clues.filter((c) => !c.turn));
    const names = matches(clue);
    return {
      ...base,
      subtopic: '원기둥, 원뿔, 구 비교',
      question: `원기둥, 원뿔, 구 중에서 ${clue.text} 도형은 모두 몇 개인가요?`,
      hint,
      correctAnswer: names.length,
      explanations: steps(note(clue), [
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
    const widthIsAround: Step = [
      '옆면의 가로',
      '원기둥의 전개도에서 옆면은 직사각형이고, 옆면의 가로는 밑면의 둘레와 길이가 같아요. 밑면의 둘레 = 밑면의 지름 × 원주율',
    ];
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
        hint: `원기둥을 펼치면 옆면의 가로는 밑면의 둘레와 같아요. 밑면의 둘레 = 지름 × 원주율${useRadius ? '. 지름은 반지름의 2배예요.' : ''}`,
        correctAnswer: around,
        explanations: steps(
          widthIsAround,
          useRadius && ['밑면의 지름', `${radius} × 2 = ${cm(diameter)}`],
          ['옆면의 가로 구하기', `${diameter} × ${pi} = ${cm(around)}`],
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
      hint: `옆면의 가로는 밑면의 둘레와 같아요. 밑면의 지름 = 밑면의 둘레 ÷ 원주율${useRadius ? '. 반지름은 지름의 절반이에요.' : ''}`,
      correctAnswer: value,
      explanations: steps(
        widthIsAround,
        ['밑면의 지름 구하기', `${around} ÷ ${pi} = ${cm(diameter)}`],
        useRadius && ['밑면의 반지름 구하기', `${diameter} ÷ 2 = ${cm(radius)}`],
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
      hint: '원기둥을 펼친 전개도에서 옆면인 직사각형의 가로는 밑면의 둘레, 세로는 원기둥의 높이와 같아요.',
      correctAnswer: height,
      explanations: steps(
        [
          '옆면의 가로와 세로',
          '원기둥의 전개도에서 옆면은 직사각형이에요. 가로는 밑면의 둘레와 같고, 세로는 원기둥의 높이와 같아요.',
        ],
        [
          '답 구하기',
          fromNet
            ? `옆면의 세로가 ${cm(height)}이므로 원기둥의 높이는 ${cm(height)}예요.`
            : `원기둥의 높이가 ${cm(height)}이므로 옆면의 세로는 ${cm(height)}예요.`,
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
            '반원을 지름을 기준으로 한 바퀴 돌리면 구가 되고, 반원의 반지름은 구의 반지름이 돼요.',
          ],
          askDiameter
            ? ['구의 지름 구하기', `${radius} × 2 = ${cm(diameter)}`]
            : ['구의 반지름 구하기', `${diameter} ÷ 2 = ${cm(radius)}`],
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
    const paper = isCylinder
      ? `가로 ${cm(axisIsFirst ? along : across)}, 세로 ${cm(axisIsFirst ? across : along)}인 직사각형 모양의 종이를 ${axisIsFirst ? '가로' : '세로'}를 기준으로`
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
      hint: `기준이 되는 변은 ${name}의 높이가 되고, 그 변과 수직인 변은 밑면의 반지름이 돼요.`,
      correctAnswer: item.answer,
      explanations: steps(
        [
          '만들어지는 도형',
          isCylinder
            ? '직사각형을 한 변을 기준으로 한 바퀴 돌리면 원기둥이 돼요. 기준이 되는 변의 길이가 높이, 다른 변의 길이가 밑면의 반지름이에요.'
            : '직각삼각형을 높이인 변을 기준으로 한 바퀴 돌리면 원뿔이 돼요. 기준이 되는 변의 길이가 높이, 밑변의 길이가 밑면의 반지름이에요.',
        ],
        ['길이 찾기', `밑면의 반지름은 ${cm(across)}, 높이는 ${cm(along)}예요.`],
        ask === 'diameter'
          ? ['밑면의 지름 구하기', `${across} × 2 = ${cm(across * 2)}`]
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
      hint: '세로를 기준으로 돌리면 직사각형의 가로가 밑면의 반지름이 돼요. 옆면의 가로는 밑면의 둘레(지름 × 원주율)와 같아요.',
      correctAnswer: width,
      explanations: steps(
        [
          '원기둥의 밑면의 반지름',
          `세로를 기준으로 돌렸으므로 직사각형의 가로 ${cm(across)}가 밑면의 반지름이 돼요.`,
        ],
        ['밑면의 지름', `${across} × 2 = ${cm(across * 2)}`],
        [
          '옆면의 가로 구하기',
          `옆면의 가로는 밑면의 둘레와 같으므로 ${across * 2} × 3 = ${cm(width)}`,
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
      hint: '옆면을 펼치면 직사각형이에요. 가로는 밑면의 둘레(지름 × 원주율), 세로는 원기둥의 높이예요.',
      correctAnswer: sideArea(),
      explanations: steps(
        ['밑면의 지름', `${radius} × 2 = ${cm(diameter())}`],
        ['옆면의 가로 (밑면의 둘레)', `${diameter()} × 3 = ${cm(around())}`],
        ['옆면의 넓이 (가로 × 세로)', `${around()} × ${height} = ${sideArea()}cm²`],
      ),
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
        ? '전개도의 둘레에는 밑면의 둘레와 길이가 같은 곳이 4군데(두 원의 둘레, 옆면의 가로 2개), 높이와 길이가 같은 곳이 2군데 있어요.'
        : '옆면은 가로가 밑면의 둘레, 세로가 높이인 직사각형이에요. 직사각형의 둘레 = (가로 + 세로) × 2',
      correctAnswer: answer,
      explanations: whole
        ? steps(
            ['밑면의 둘레 (옆면의 가로)', `${diameter()} × 3 = ${cm(around())}`],
            [
              '둘레를 이루는 선',
              `두 밑면의 둘레와 옆면의 가로 2개는 모두 ${cm(around())}이고, 옆면의 세로 2개는 ${cm(height)}예요.`,
            ],
            [
              '전개도의 둘레 구하기',
              `${around()} × 4 = ${around() * 4}, ${height} × 2 = ${height * 2}이므로 ${around() * 4} + ${height * 2} = ${cm(answer)}`,
            ],
          )
        : steps(
            ['옆면의 가로 (밑면의 둘레)', `${diameter()} × 3 = ${cm(around())}`],
            ['옆면의 세로', `옆면의 세로는 원기둥의 높이와 같은 ${cm(height)}예요.`],
            [
              '옆면의 둘레 구하기',
              `(${around()} + ${height}) × 2 = ${around() + height} × 2 = ${cm(answer)}`,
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
      hint: '원기둥의 겉넓이 = 한 밑면의 넓이 × 2 + 옆면의 넓이. 옆면의 넓이 = 밑면의 둘레 × 높이',
      correctAnswer: answer,
      explanations: steps(
        [
          '한 밑면의 넓이 (반지름 × 반지름 × 원주율)',
          `${radius} × ${radius} × 3 = ${baseArea()}cm²`,
        ],
        [
          '옆면의 넓이 (밑면의 둘레 × 높이)',
          `${diameter()} × 3 × ${height} = ${around()} × ${height} = ${sideArea()}cm²`,
        ],
        [
          '겉넓이 구하기',
          `${baseArea()} × 2 = ${baseArea() * 2}이므로 ${baseArea() * 2} + ${sideArea()} = ${answer}cm²`,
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
    hint: '원기둥의 부피 = 밑면의 넓이 × 높이. 밑면의 넓이 = 반지름 × 반지름 × 원주율',
    correctAnswer: volume,
    explanations: steps(
      ['밑면의 넓이 (반지름 × 반지름 × 원주율)', `${radius} × ${radius} × 3 = ${baseArea()}cm²`],
      ['부피 구하기 (밑면의 넓이 × 높이)', `${baseArea()} × ${height} = ${volume}cm³`],
    ),
  };
}
