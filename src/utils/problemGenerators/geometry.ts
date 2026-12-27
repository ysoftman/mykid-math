import type { Difficulty, Problem } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

interface Content {
  subtopic: string;
  question: string;
  hint: string;
  answer: number;
  steps: Step[];
}

const REGULAR_POLYGONS: [sides: number, name: string][] = [
  [3, '정삼각형'],
  [4, '정사각형'],
  [5, '정오각형'],
  [6, '정육각형'],
  [8, '정팔각형'],
  [10, '정십각형'],
];

// Places whose size leaves only one sensible unit
const UNIT_CHOICES = [
  {
    unit: 'cm²',
    places: ['우표 한 장', '색종이 한 장', '수학 교과서 표지', '스마트폰 화면'],
    size: '손에 들 수 있는 작은 물건이에요.',
    reason: '작은 물건의 넓이는 한 변이 1cm인 정사각형(1cm²)으로 재요.',
  },
  {
    unit: 'm²',
    places: ['교실 바닥', '농구 경기장', '학교 운동장', '도서관 바닥'],
    size: '사람이 걸어 다닐 만큼 넓은 곳이에요.',
    reason: '이런 곳의 넓이는 한 변이 1m인 정사각형(1m²)으로 재요.',
  },
  {
    unit: 'km²',
    places: ['제주도', '서울특별시', '부산광역시', '우리나라 땅 전체'],
    size: '걸어서 다 돌아보기 힘들 만큼 아주 넓은 땅이에요.',
    reason: '아주 넓은 땅의 넓이는 한 변이 1km인 정사각형(1km²)으로 재요.',
  },
];

const UNIT_PAIRS = [
  { big: 'm²', small: 'cm²', edge: 'm', edgeSmall: 'cm', per: 100 },
  { big: 'km²', small: 'm²', edge: 'km', edgeSmall: 'm', per: 1000 },
];

const chance = () => Math.random() < 0.5;
const numbersIn = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
// "36이에요" or "35예요"
const is = (text: number | string) => `${text}${copula(text)}`;

// Two different lengths, so a rectangle is not a square and a parallelogram is not a rhombus
function pickTwo(min: number, max: number): [number, number] {
  const a = randomInt(min, max);
  let b = randomInt(min, max);
  while (b === a) b = randomInt(min, max);
  return [a, b];
}

// Two lengths whose product is even, so that half of it is a whole number
function pickEvenPair(min: number, max: number): [number, number] {
  let pair = pickTwo(min, max);
  while ((pair[0] * pair[1]) % 2) pair = pickTwo(min, max);
  return pair;
}

function pickTrapezoid(maxTop: number, maxBottom: number, maxHeight: number) {
  const top = randomInt(2, maxTop);
  const bottom = randomInt(top + 1, maxBottom);
  let height = randomInt(3, maxHeight);
  while (((top + bottom) * height) % 2) height = randomInt(3, maxHeight);
  return { top, bottom, height, sum: top + bottom, area: ((top + bottom) * height) / 2 };
}

function regularPerimeter(): Content {
  const [sides, name] = pickOne(REGULAR_POLYGONS.slice(0, 4));
  const side = randomInt(2, 9);
  return {
    subtopic: '정다각형의 둘레',
    question: `한 변의 길이가 ${side}cm인 ${name}의 둘레는 몇 cm인가요?`,
    hint: `정다각형은 변의 길이가 모두 같아요. ${name}의 변은 몇 개인지 세어 보세요.`,
    answer: side * sides,
    steps: [
      ['변의 수 세기', `${name}은 길이가 같은 변이 ${sides}개예요.`],
      [
        '둘레 구하기',
        `${side}cm인 변이 ${sides}개니까 ${side} × ${sides} = ${side * sides}cm예요.`,
      ],
    ],
  };
}

function rectanglePerimeter(): Content {
  const [w, h] = pickTwo(2, 9);
  const story = chance();
  const unit = story ? 'm' : 'cm';
  return {
    subtopic: '직사각형의 둘레',
    question: story
      ? `${KID_CALL}네 텃밭은 가로 ${w}m, 세로 ${h}m인 직사각형 모양입니다. 텃밭의 둘레를 따라 울타리를 한 바퀴 치려면 울타리는 몇 m 필요한가요?`
      : `가로가 ${w}cm, 세로가 ${h}cm인 직사각형의 둘레는 몇 cm인가요?`,
    hint: '직사각형은 마주 보는 변의 길이가 같아서 가로와 세로가 두 번씩 있어요.',
    answer: (w + h) * 2,
    steps: [
      ['둘레가 무엇인지 떠올리기', '둘레는 도형의 가장자리를 한 바퀴 돈 길이예요.'],
      ['가로와 세로 더하기', `가로와 세로를 더하면 ${w} + ${h} = ${w + h}${unit}예요.`],
      ['2배 하기', `가로와 세로가 2개씩 있으니까 ${w + h} × 2 = ${(w + h) * 2}${unit}예요.`],
    ],
  };
}

function parallelogramPerimeter(): Content {
  const [a, b] = pickTwo(2, 9);
  return {
    subtopic: '평행사변형의 둘레',
    question: `이웃한 두 변의 길이가 각각 ${a}cm, ${b}cm인 평행사변형의 둘레는 몇 cm인가요?`,
    hint: '평행사변형은 마주 보는 변의 길이가 같아요. 길이가 같은 변이 두 개씩 있어요.',
    answer: (a + b) * 2,
    steps: [
      ['이웃한 두 변 더하기', `이웃한 두 변의 길이를 더하면 ${a} + ${b} = ${a + b}cm예요.`],
      ['2배 하기', `길이가 같은 변이 2개씩 있으니까 ${a + b} × 2 = ${(a + b) * 2}cm예요.`],
    ],
  };
}

function rhombusPerimeter(): Content {
  const side = randomInt(2, 12);
  return {
    subtopic: '마름모의 둘레',
    question: chance()
      ? `한 변의 길이가 ${side}cm인 마름모의 둘레는 몇 cm인가요?`
      : `한 변의 길이가 ${side}cm인 마름모 모양 카드의 둘레에 끈을 겹치지 않게 한 바퀴 두르려면 끈은 몇 cm 필요한가요?`,
    hint: '마름모는 모든 변의 길이가 같아요. 변이 몇 개인지 생각해 보세요.',
    answer: side * 4,
    steps: [
      ['마름모의 변 살펴보기', '마름모는 네 변의 길이가 모두 같아요.'],
      ['둘레 구하기', `${side}cm인 변이 4개니까 ${side} × 4 = ${side * 4}cm예요.`],
    ],
  };
}

function unitSquares(): Content {
  const [perRow, rows] = pickTwo(2, 9);
  const count = perRow * rows;
  const base = {
    subtopic: '1cm²로 넓이 재기',
    hint: '1cm²인 정사각형 1개의 넓이가 1cm²예요. 정사각형이 모두 몇 개인지 세어 보세요.',
  };
  const kind = pickOne(['rows', 'extra', 'compare'] as const);
  if (kind === 'compare') {
    const [a, b] = pickTwo(6, 20);
    const [more, less] = [Math.max(a, b), Math.min(a, b)];
    return {
      ...base,
      question: `넓이가 1cm²인 정사각형을 빈틈없이 이어 붙여 도형 가는 ${more}개로, 도형 나는 ${less}개로 만들었습니다. 도형 가는 도형 나보다 몇 cm² 더 넓은가요?`,
      hint: '1cm²인 정사각형이 몇 개인지가 그 도형의 넓이예요. 두 도형의 넓이를 먼저 말해 보세요.',
      answer: more - less,
      steps: [
        ['정사각형의 수로 넓이 알기', '1cm²인 정사각형이 몇 개인지가 그 도형의 넓이예요.'],
        ['두 도형의 넓이 말하기', `도형 가는 ${more}cm², 도형 나는 ${less}cm²예요.`],
        ['넓이의 차 구하기', `도형 가가 ${more} - ${less} = ${more - less}cm² 더 넓어요.`],
      ],
    };
  }
  const extra = kind === 'extra' ? randomInt(1, perRow - 1) : 0;
  const made = `넓이가 1cm²인 정사각형을 한 줄에 ${perRow}개씩 ${rows}줄로 빈틈없이 이어 붙`;
  return {
    ...base,
    question: extra
      ? `${made}인 다음, 그 위쪽에 겹치지 않게 ${extra}개를 더 이어 붙였습니다. 만든 도형의 넓이는 몇 cm²인가요?`
      : `${made}여 직사각형을 만들었습니다. 이 직사각형의 넓이는 몇 cm²인가요?`,
    answer: count + extra,
    steps: [
      [
        extra ? '직사각형 부분의 정사각형 세기' : '정사각형의 수 세기',
        `한 줄에 ${perRow}개씩 ${rows}줄이니까 ${perRow} × ${rows} = ${count}개예요.`,
      ],
      ...(extra
        ? [
            [
              '더 붙인 수 더하기',
              `${extra}개를 더 붙였으니까 ${count} + ${extra} = ${count + extra}개예요.`,
            ] as Step,
          ]
        : []),
      ['넓이로 나타내기', `1cm²가 ${count + extra}개니까 넓이는 ${count + extra}cm²예요.`],
    ],
  };
}

function rectangleArea(): Content {
  const [w, h] = pickTwo(2, 9);
  const thing = pickOne(['직사각형', '직사각형 모양 엽서', '직사각형 모양 이름표']);
  return {
    subtopic: '직사각형의 넓이',
    question: `가로가 ${w}cm, 세로가 ${h}cm인 ${thing}의 넓이는 몇 cm²인가요?`,
    hint: '1cm²인 정사각형이 가로로 몇 개씩, 세로로 몇 줄 들어가는지 생각해 보세요.',
    answer: w * h,
    steps: [
      ['1cm²가 몇 개 들어가는지 보기', `1cm²가 한 줄에 ${w}개씩 ${h}줄 들어가요.`],
      ['넓이 구하기', `직사각형의 넓이는 가로 × 세로라서 ${w} × ${h} = ${w * h}cm²예요.`],
    ],
  };
}

function squareArea(): Content {
  const side = randomInt(2, 10);
  const thing = pickOne(['정사각형', '정사각형 모양 색종이']);
  return {
    subtopic: '정사각형의 넓이',
    question: `한 변의 길이가 ${side}cm인 ${thing}의 넓이는 몇 cm²인가요?`,
    hint: '정사각형은 가로와 세로가 같은 직사각형이에요.',
    answer: side * side,
    steps: [
      ['넓이 구하는 방법', '정사각형은 가로와 세로가 같아서 한 변의 길이를 두 번 곱해요.'],
      ['넓이 구하기', `넓이는 ${side} × ${side} = ${side * side}cm²예요.`],
    ],
  };
}

function unitChoice(): Content {
  const answer = randomInt(1, UNIT_CHOICES.length);
  const { unit, places, size, reason } = UNIT_CHOICES[answer - 1];
  const place = pickOne(places);
  return {
    subtopic: '알맞은 넓이의 단위',
    question: `${place}의 넓이를 나타내기에 가장 알맞은 단위는 몇 번인가요?\n① cm²\n② m²\n③ km²`,
    hint: '1cm²는 손톱만 한 넓이예요. 1m²는 한 변이 1m, 1km²는 한 변이 1km인 정사각형의 넓이예요. 얼마나 넓은 곳인지 떠올려 보세요.',
    answer,
    steps: [
      ['크기 떠올리기', `${josa(place, '은')} ${size}`],
      ['알맞은 단위 떠올리기', reason],
      ['번호 찾기', `알맞은 단위는 ${unit}라서 답은 ${answer}번이에요.`],
    ],
  };
}

function parallelogramArea(difficulty: Difficulty): Content {
  const [min, max] = difficulty === 'easy' ? [2, 9] : [4, 12];
  let base = randomInt(min, max);
  // Medium may also give the slanted side, which is longer than the height and not needed
  const slant = difficulty === 'easy' || chance() ? 0 : randomInt(5, 10);
  const height = slant ? randomInt(slant - 2, slant - 1) : randomInt(min, max);
  while (base === slant) base = randomInt(min, max);
  const area = base * height;
  return {
    subtopic: '평행사변형의 넓이',
    question: slant
      ? `밑변의 길이가 ${base}cm, 다른 한 변의 길이가 ${slant}cm이고, 높이가 ${height}cm인 평행사변형의 넓이는 몇 cm²인가요?`
      : `밑변의 길이가 ${base}cm이고, 높이가 ${height}cm인 평행사변형의 넓이는 몇 cm²인가요?`,
    hint: '평행사변형을 높이를 따라 잘라 옮겨 붙이면 직사각형이 돼요. 직사각형의 가로와 세로는 평행사변형의 무엇과 같을까요?',
    answer: area,
    steps: [
      ['넓이 구하는 방법', '평행사변형을 잘라 옮기면 직사각형이 돼서 넓이는 밑변 × 높이예요.'],
      ...(slant
        ? [
            [
              '필요한 길이 고르기',
              `높이는 두 밑변 사이의 거리예요. 다른 한 변 ${slant}cm는 높이가 아니라서 쓰지 않아요.`,
            ] as Step,
          ]
        : []),
      ['넓이 구하기', `밑변과 높이를 곱하면 ${base} × ${height} = ${area}cm²예요.`],
    ],
  };
}

function triangleArea(difficulty: Difficulty): Content {
  const [base, height] = difficulty === 'easy' ? pickEvenPair(3, 9) : pickEvenPair(5, 12);
  const area = (base * height) / 2;
  const right = difficulty !== 'easy' && chance();
  return {
    subtopic: '삼각형의 넓이',
    question: right
      ? `직각을 낀 두 변의 길이가 각각 ${base}cm, ${height}cm인 직각삼각형의 넓이는 몇 cm²인가요?`
      : `밑변의 길이가 ${base}cm이고, 높이가 ${height}cm인 삼각형의 넓이는 몇 cm²인가요?`,
    hint: right
      ? '직각을 낀 두 변 중 하나를 밑변으로 하면 다른 하나가 높이가 돼요.'
      : '똑같은 삼각형 두 개를 이어 붙이면 평행사변형이 돼요. 삼각형의 넓이는 그 절반이에요.',
    answer: area,
    steps: [
      right
        ? ['밑변과 높이 찾기', `직각을 낀 두 변 ${base}cm와 ${height}cm가 밑변과 높이예요.`]
        : ['넓이 구하는 방법', '삼각형의 넓이는 평행사변형의 절반이라서 (밑변 × 높이) ÷ 2예요.'],
      ['밑변과 높이 곱하기', `밑변과 높이를 곱하면 ${base} × ${height} = ${is(base * height)}.`],
      ['2로 나누기', `삼각형은 그 절반이라서 ${base * height} ÷ 2 = ${area}cm²예요.`],
    ],
  };
}

function sideFromPerimeter(): Content {
  const subtopic = '둘레로 변의 길이 구하기';
  const kind = pickOne(['regular', 'rhombus', 'rectangle', 'parallelogram'] as const);
  if (kind === 'regular' || kind === 'rhombus') {
    const [sides, name] = kind === 'rhombus' ? [4, '마름모'] : pickOne(REGULAR_POLYGONS);
    const side = randomInt(3, 12);
    return {
      subtopic,
      question: `둘레가 ${side * sides}cm인 ${name}의 한 변의 길이는 몇 cm인가요?`,
      hint: `${josa(name, '은')} 모든 변의 길이가 같아요. 변이 몇 개인지 세어 보고, 둘레가 한 변의 몇 배인지 생각해 보세요.`,
      answer: side,
      steps: [
        ['변의 수 세기', `${josa(name, '은')} 길이가 같은 변이 ${sides}개예요.`],
        [
          '한 변의 길이 구하기',
          `둘레를 변의 수로 나누면 ${side * sides} ÷ ${sides} = ${side}cm예요.`,
        ],
      ],
    };
  }
  const [a, b] = pickTwo(3, 12);
  const perimeter = (a + b) * 2;
  const isRect = kind === 'rectangle';
  const sum = isRect ? '가로와 세로의 합' : '이웃한 두 변의 길이의 합';
  return {
    subtopic,
    question: isRect
      ? `둘레가 ${perimeter}cm이고 가로가 ${a}cm인 직사각형의 세로는 몇 cm인가요?`
      : `둘레가 ${perimeter}cm인 평행사변형의 한 변의 길이가 ${a}cm입니다. 이 변과 이웃한 변의 길이는 몇 cm인가요?`,
    hint: `둘레를 반으로 나누면 ${josa(sum, '이')} 돼요.`,
    answer: b,
    steps: [
      [`${sum} 구하기`, `둘레의 절반이 ${sum}이라서 ${perimeter} ÷ 2 = ${a + b}cm예요.`],
      [
        '모르는 변의 길이 구하기',
        `${isRect ? '가로' : '아는 변'} ${a}cm를 빼면 ${a + b} - ${a} = ${b}cm예요.`,
      ],
    ],
  };
}

function unitConversion(): Content {
  const { big, small, edge, edgeSmall, per } = pickOne(UNIT_PAIRS);
  const n = randomInt(2, 9);
  const rate = per * per;
  const toSmall = chance();
  return {
    subtopic: '넓이의 단위 사이의 관계',
    question: toSmall
      ? `${n}${big}는 몇 ${small}인가요?`
      : `${n * rate}${small}는 몇 ${big}인가요?`,
    hint: `1${edge} = ${per}${edgeSmall}예요. 한 변이 1${edge}인 정사각형에 1${small}인 정사각형이 한 줄에 몇 개씩 몇 줄 들어가는지 생각해 보세요.`,
    answer: toSmall ? n * rate : n,
    steps: [
      ['길이의 단위 떠올리기', `1${edge}는 ${per}${edgeSmall}예요.`],
      [
        `1${big}가 몇 ${small}인지 알기`,
        `1${big}에는 1${small}가 ${per}개씩 ${per}줄 들어가서 1${big} = ${rate}${small}예요.`,
      ],
      [
        '단위 바꾸기',
        toSmall
          ? `${n}${big}는 1${big}가 ${n}개니까 ${n} × ${rate} = ${n * rate}${small}예요.`
          : `${n * rate}에는 ${josa(rate, '이')} ${n}번 들어가요. 그래서 ${n * rate}${small} = ${n}${big}예요.`,
      ],
    ],
  };
}

function trapezoidArea(): Content {
  // The sum of the two sides stays within 12, so (윗변 + 아랫변) × 높이 is one from the times tables
  let picked = pickTrapezoid(5, 10, 10);
  while (picked.sum > 12) picked = pickTrapezoid(5, 10, 10);
  const { top, bottom, height, sum, area } = picked;
  return {
    subtopic: '사다리꼴의 넓이',
    question: `윗변의 길이가 ${top}cm, 아랫변의 길이가 ${bottom}cm이고, 높이가 ${height}cm인 사다리꼴의 넓이는 몇 cm²인가요?`,
    hint: '똑같은 사다리꼴 두 개를 이어 붙이면 밑변이 (윗변 + 아랫변)인 평행사변형이 돼요. 사다리꼴의 넓이는 그 절반이에요.',
    answer: area,
    steps: [
      ['넓이 구하는 방법', '사다리꼴의 넓이는 (윗변 + 아랫변) × 높이 ÷ 2예요.'],
      ['윗변과 아랫변 더하기', `윗변과 아랫변을 더하면 ${top} + ${bottom} = ${sum}cm예요.`],
      ['높이 곱하기', `여기에 높이를 곱하면 ${sum} × ${height} = ${is(sum * height)}.`],
      [
        '2로 나누기',
        `사다리꼴 2개를 붙인 넓이라서 반으로 나누면 ${sum * height} ÷ 2 = ${area}cm²예요.`,
      ],
    ],
  };
}

function rhombusArea(): Content {
  const [a, b] = pickEvenPair(4, 12);
  const fromBox = chance();
  return {
    subtopic: '마름모의 넓이',
    question: fromBox
      ? `가로가 ${a}cm, 세로가 ${b}cm인 직사각형의 네 변의 한가운데 점을 차례로 이어 마름모를 그렸습니다. 마름모의 넓이는 몇 cm²인가요?`
      : `두 대각선의 길이가 각각 ${a}cm, ${b}cm인 마름모의 넓이는 몇 cm²인가요?`,
    hint: '두 대각선의 길이를 가로와 세로로 하는 직사각형으로 마름모를 둘러싸 보세요. 마름모의 넓이는 그 직사각형의 절반이에요.',
    answer: (a * b) / 2,
    steps: [
      fromBox
        ? ['직사각형과 마름모 견주기', '마름모의 넓이는 마름모를 둘러싼 직사각형의 절반이에요.']
        : [
            '마름모를 직사각형으로 둘러싸기',
            `가로 ${a}cm, 세로 ${b}cm인 직사각형이 마름모를 꼭 맞게 둘러싸요.`,
          ],
      ['직사각형의 넓이 구하기', `직사각형의 넓이는 ${a} × ${b} = ${a * b}cm²예요.`],
      ['절반 구하기', `마름모는 그 절반이라서 ${a * b} ÷ 2 = ${(a * b) / 2}cm²예요.`],
    ],
  };
}

function sideFromArea(): Content {
  const subtopic = '넓이로 모르는 길이 구하기';
  const kind = pickOne(['rectangle', 'square', 'parallelogram'] as const);
  if (kind === 'square') {
    const side = randomInt(3, 12);
    const area = side * side;
    return {
      subtopic,
      question: `넓이가 ${area}cm²인 정사각형의 한 변의 길이는 몇 cm인가요?`,
      hint: '정사각형의 넓이는 한 변의 길이를 두 번 곱한 값이에요. 어떤 수를 두 번 곱해야 할까요?',
      answer: side,
      steps: [
        ['넓이 구하는 방법 떠올리기', '정사각형의 넓이는 한 변의 길이를 두 번 곱한 값이에요.'],
        [
          '두 번 곱한 수 찾기',
          `${side} × ${side} = ${is(area)}. 두 번 곱해서 ${josa(area, '이')} 되는 수는 ${is(side)}.`,
        ],
        ['답 구하기', `한 변의 길이는 ${side}cm예요.`],
      ],
    };
  }
  const [known, asked] = pickTwo(3, 12);
  const area = known * asked;
  const [knownName, askedName] = pickOne(
    kind === 'rectangle'
      ? [
          ['가로', '세로'],
          ['세로', '가로'],
        ]
      : [
          ['밑변의 길이', '높이'],
          ['높이', '밑변의 길이'],
        ],
  );
  const shape = kind === 'rectangle' ? '직사각형' : '평행사변형';
  // The formulas read 가로 × 세로 and 밑변 × 높이, so □ takes the place of the asked length
  const knownFirst = knownName === '가로' || knownName === '밑변의 길이';
  return {
    subtopic,
    question: `넓이가 ${area}cm²이고 ${josa(knownName, '이')} ${known}cm인 ${shape}의 ${josa(askedName, '은')} 몇 cm인가요?`,
    hint: `${shape}의 넓이는 ${kind === 'rectangle' ? '가로 × 세로' : '밑변 × 높이'}예요. 모르는 길이를 □로 놓고 식을 세워 보세요.`,
    answer: asked,
    steps: [
      [
        '식 세우기',
        `${josa(askedName, '을')} □라 하면 ${knownFirst ? `${known} × □` : `□ × ${known}`} = ${is(area)}.`,
      ],
      [
        '모르는 길이 구하기',
        `넓이를 ${josa(knownName, '으로')} 나누면 ${area} ÷ ${known} = ${asked}cm예요.`,
      ],
    ],
  };
}

function perimeterAndArea(): Content {
  const subtopic = '둘레와 넓이의 관계';
  const givePerimeter = chance();
  if (chance()) {
    const side = randomInt(3, 12);
    const [perimeter, area] = [side * 4, side * side];
    return {
      subtopic,
      question: givePerimeter
        ? `둘레가 ${perimeter}cm인 정사각형의 넓이는 몇 cm²인가요?`
        : `넓이가 ${area}cm²인 정사각형의 둘레는 몇 cm인가요?`,
      hint: '먼저 정사각형의 한 변의 길이를 구해 보세요.',
      answer: givePerimeter ? area : perimeter,
      steps: givePerimeter
        ? [
            ['한 변의 길이 구하기', `네 변의 길이가 같으니까 ${perimeter} ÷ 4 = ${side}cm예요.`],
            ['넓이 구하기', `한 변의 길이를 두 번 곱하면 ${side} × ${side} = ${area}cm²예요.`],
          ]
        : [
            [
              '한 변의 길이 구하기',
              `${side} × ${side} = ${is(area)}. 그래서 한 변의 길이는 ${side}cm예요.`,
            ],
            ['둘레 구하기', `네 변의 길이가 같으니까 ${side} × 4 = ${perimeter}cm예요.`],
          ],
    };
  }
  const [w, h] = pickTwo(3, 12);
  const [perimeter, area] = [(w + h) * 2, w * h];
  return {
    subtopic,
    question: givePerimeter
      ? `둘레가 ${perimeter}cm이고 가로가 ${w}cm인 직사각형의 넓이는 몇 cm²인가요?`
      : `넓이가 ${area}cm²이고 가로가 ${w}cm인 직사각형의 둘레는 몇 cm인가요?`,
    hint: '먼저 직사각형의 세로를 구해 보세요.',
    answer: givePerimeter ? area : perimeter,
    steps: givePerimeter
      ? [
          [
            '가로와 세로의 합 구하기',
            `둘레의 절반이 가로와 세로의 합이라서 ${perimeter} ÷ 2 = ${w + h}cm예요.`,
          ],
          ['세로 구하기', `가로 ${w}cm를 빼면 ${w + h} - ${w} = ${h}cm예요.`],
          ['넓이 구하기', `가로와 세로를 곱하면 ${w} × ${h} = ${area}cm²예요.`],
        ]
      : [
          ['세로 구하기', `넓이를 가로로 나누면 ${area} ÷ ${w} = ${h}cm예요.`],
          ['가로와 세로 더하기', `가로와 세로를 더하면 ${w} + ${h} = ${w + h}cm예요.`],
          ['둘레 구하기', `가로와 세로가 2개씩 있으니까 ${w + h} × 2 = ${perimeter}cm예요.`],
        ],
  };
}

function samePerimeter(): Content {
  const subtopic = '둘레가 같은 두 도형';
  const hint =
    '먼저 길이를 모두 아는 도형의 둘레를 구해 보세요. 다른 도형의 둘레도 그 값과 같아요.';
  if (Math.random() < 0.3) {
    let [w, h] = pickTwo(3, 12);
    while ((w + h) % 2) [w, h] = pickTwo(3, 12);
    const perimeter = (w + h) * 2;
    return {
      subtopic,
      question: `가로가 ${w}cm, 세로가 ${h}cm인 직사각형과 둘레가 같은 정사각형이 있습니다. 이 정사각형의 한 변의 길이는 몇 cm인가요?`,
      hint,
      answer: perimeter / 4,
      steps: [
        [
          '직사각형의 둘레 구하기',
          `가로와 세로가 2개씩 있으니까 (${w} + ${h}) × 2 = ${perimeter}cm예요.`,
        ],
        ['정사각형의 둘레 알기', `둘레가 같으니까 정사각형의 둘레도 ${perimeter}cm예요.`],
        [
          '정사각형의 한 변의 길이 구하기',
          `네 변의 길이가 같으니까 ${perimeter} ÷ 4 = ${perimeter / 4}cm예요.`,
        ],
      ],
    };
  }
  let [n1, name1] = pickOne(REGULAR_POLYGONS);
  let [n2, name2] = pickOne(REGULAR_POLYGONS);
  let side = randomInt(2, 12);
  // Both sides stay within 12: 96 ÷ 6 = 16 was a division outside the times tables
  while (n1 === n2 || (n1 * side) % n2 || n1 * side < n2 * 2 || n1 * side > n2 * 12) {
    [n1, name1] = pickOne(REGULAR_POLYGONS);
    [n2, name2] = pickOne(REGULAR_POLYGONS);
    side = randomInt(2, 12);
  }
  const perimeter = n1 * side;
  return {
    subtopic,
    question: `한 변의 길이가 ${side}cm인 ${name1}과 둘레가 같은 ${name2}이 있습니다. 이 ${name2}의 한 변의 길이는 몇 cm인가요?`,
    hint,
    answer: perimeter / n2,
    steps: [
      [
        `${name1}의 둘레 구하기`,
        `${side}cm인 변이 ${n1}개니까 ${side} × ${n1} = ${perimeter}cm예요.`,
      ],
      [`${name2}의 둘레 알기`, `둘레가 같으니까 ${name2}의 둘레도 ${perimeter}cm예요.`],
      [
        `${name2}의 한 변의 길이 구하기`,
        `길이가 같은 변이 ${n2}개니까 ${perimeter} ÷ ${n2} = ${perimeter / n2}cm예요.`,
      ],
    ],
  };
}

function mixedUnitArea(): Content {
  const { big, edge, edgeSmall, per } = pickOne(UNIT_PAIRS);
  const [w, h] = pickTwo(2, 9);
  const [wSmall, hSmall] = pickOne([
    [true, false],
    [false, true],
    [true, true],
  ]);
  const show = (n: number, small: boolean) => (small ? `${n * per}${edgeSmall}` : `${n}${edge}`);
  const converted = [w, h]
    .filter((_, i) => [wSmall, hSmall][i])
    .map((n) => `${n * per}${edgeSmall} = ${n}${edge}`)
    .join(', ');
  return {
    subtopic: '단위를 바꾸어 넓이 구하기',
    question: `가로가 ${show(w, wSmall)}, 세로가 ${show(h, hSmall)}인 직사각형 모양 ${edge === 'm' ? '꽃밭' : '땅'}의 넓이는 몇 ${big}인가요?`,
    hint: `먼저 가로와 세로를 모두 ${edge} 단위로 나타내 보세요. 1${edge} = ${per}${edgeSmall}예요.`,
    answer: w * h,
    steps: [
      [`${edge} 단위로 나타내기`, `${per}${edgeSmall}가 1${edge}라서 ${converted}예요.`],
      ['넓이 구하기', `가로와 세로를 곱하면 ${w} × ${h} = ${w * h}${big}예요.`],
    ],
  };
}

function parallelogramHeights(): Content {
  let [a, b] = pickTwo(4, 12);
  let heightA = randomInt(3, 10);
  // The height on one side is always shorter than the other side
  while (heightA >= b || (a * heightA) % b || (a * heightA) / b < 2) {
    [a, b] = pickTwo(4, 12);
    heightA = randomInt(3, 10);
  }
  const area = a * heightA;
  return {
    subtopic: '평행사변형의 밑변과 높이',
    question: `이웃한 두 변의 길이가 ${a}cm, ${b}cm인 평행사변형이 있습니다. ${a}cm인 변을 밑변으로 하면 높이가 ${heightA}cm입니다. ${b}cm인 변을 밑변으로 하면 높이는 몇 cm인가요?`,
    hint: '어느 변을 밑변으로 하여도 평행사변형의 넓이는 같아요. 먼저 넓이를 구해 보세요.',
    answer: area / b,
    steps: [
      ['평행사변형의 넓이 구하기', `밑변이 ${a}cm일 때 넓이는 ${a} × ${heightA} = ${area}cm²예요.`],
      ['넓이는 그대로임을 알기', `밑변을 ${b}cm인 변으로 바꾸어도 넓이는 ${area}cm²예요.`],
      ['높이 구하기', `넓이를 밑변으로 나누면 ${area} ÷ ${b} = ${area / b}cm예요.`],
    ],
  };
}

function triangleSide(): Content {
  const [known, asked] = pickEvenPair(4, 12);
  const area = (known * asked) / 2;
  const [knownName, askedName] = pickOne([
    ['밑변의 길이', '높이'],
    ['높이', '밑변의 길이'],
  ]);
  return {
    subtopic: '삼각형의 넓이로 길이 구하기',
    question: `넓이가 ${area}cm²이고 ${josa(knownName, '이')} ${known}cm인 삼각형의 ${josa(askedName, '은')} 몇 cm인가요?`,
    hint: '삼각형의 넓이를 2배 하면 밑변 × 높이와 같아요.',
    answer: asked,
    steps: [
      ['넓이를 2배 하기', `밑변 × 높이는 넓이의 2배라서 ${area} × 2 = ${is(area * 2)}.`],
      [
        `${askedName} 구하기`,
        `${knownName} ${known}cm로 나누면 ${area * 2} ÷ ${known} = ${asked}cm예요.`,
      ],
    ],
  };
}

function trapezoidSide(): Content {
  // The sum of the two sides stays within 12, so every division is one from the times tables
  const { top, bottom, height, sum, area } = pickTrapezoid(5, 7, 10);
  const asked = pickOne(['높이', '윗변', '아랫변'] as const);
  const doubled: Step = [
    '넓이를 2배 하기',
    `(윗변 + 아랫변) × 높이는 넓이의 2배라서 ${area} × 2 = ${is(area * 2)}.`,
  ];
  const subtopic = '사다리꼴의 넓이로 길이 구하기';
  const hint = '사다리꼴의 넓이를 2배 하면 (윗변 + 아랫변) × 높이와 같아요.';
  if (asked === '높이') {
    return {
      subtopic,
      question: `윗변의 길이가 ${top}cm, 아랫변의 길이가 ${bottom}cm인 사다리꼴의 넓이가 ${area}cm²입니다. 높이는 몇 cm인가요?`,
      hint,
      answer: height,
      steps: [
        doubled,
        ['윗변과 아랫변 더하기', `윗변과 아랫변을 더하면 ${top} + ${bottom} = ${sum}cm예요.`],
        ['높이 구하기', `2배 한 값을 합 ${sum}cm로 나누면 ${area * 2} ÷ ${sum} = ${height}cm예요.`],
      ],
    };
  }
  const [known, knownName, answer] =
    asked === '윗변' ? ([bottom, '아랫변', top] as const) : ([top, '윗변', bottom] as const);
  return {
    subtopic,
    question: `${knownName}의 길이가 ${known}cm, 높이가 ${height}cm인 사다리꼴의 넓이가 ${area}cm²입니다. ${asked}의 길이는 몇 cm인가요?`,
    hint,
    answer,
    steps: [
      doubled,
      [
        '윗변과 아랫변의 합 구하기',
        `2배 한 값을 높이 ${height}cm로 나누면 ${area * 2} ÷ ${height} = ${sum}cm예요.`,
      ],
      [
        `${asked}의 길이 구하기`,
        `합에서 ${knownName} ${known}cm를 빼면 ${sum} - ${known} = ${answer}cm예요.`,
      ],
    ],
  };
}

function rhombusDiagonal(): Content {
  const [known, asked] = pickEvenPair(4, 12);
  const area = (known * asked) / 2;
  return {
    subtopic: '마름모의 넓이로 대각선 구하기',
    question: `한 대각선의 길이가 ${known}cm인 마름모의 넓이가 ${area}cm²입니다. 다른 대각선의 길이는 몇 cm인가요?`,
    hint: '마름모의 넓이를 2배 하면 두 대각선의 길이를 곱한 값과 같아요.',
    answer: asked,
    steps: [
      ['넓이를 2배 하기', `두 대각선의 길이의 곱은 넓이의 2배라서 ${area} × 2 = ${is(area * 2)}.`],
      [
        '다른 대각선의 길이 구하기',
        `한 대각선 ${known}cm로 나누면 ${area * 2} ÷ ${known} = ${asked}cm예요.`,
      ],
    ],
  };
}

// A figure with every length given, written so that "넓이가 같은" can follow
function pickKnownFigure(): { name: string; text: string; area: number; work: string } {
  const kind = pickOne(['rectangle', 'parallelogram', 'triangle', 'rhombus'] as const);
  if (kind === 'rectangle' || kind === 'parallelogram') {
    const [a, b] = pickTwo(3, 10);
    const [name, sizes, formula] =
      kind === 'rectangle'
        ? ['직사각형', `가로가 ${a}cm, 세로가 ${b}cm`, '가로와 세로']
        : ['평행사변형', `밑변의 길이가 ${a}cm, 높이가 ${b}cm`, '밑변과 높이'];
    return {
      name,
      text: `${sizes}인 ${name}과`,
      area: a * b,
      work: `${formula}를 곱하면 ${a} × ${b} = ${a * b}cm²예요.`,
    };
  }
  const [a, b] = pickEvenPair(4, 12);
  const [name, text, formula] =
    kind === 'triangle'
      ? ['삼각형', `밑변의 길이가 ${a}cm, 높이가 ${b}cm인 삼각형과`, '밑변과 높이']
      : ['마름모', `두 대각선의 길이가 각각 ${a}cm, ${b}cm인 마름모와`, '두 대각선의 길이'];
  const area = (a * b) / 2;
  return {
    name,
    text,
    area,
    work: `${formula}를 곱해 2로 나누면 (${a} × ${b}) ÷ 2 = ${a * b} ÷ 2 = ${area}cm²예요.`,
  };
}

function sameArea(): Content {
  const other = pickOne([
    { name: '직사각형', known: '가로', asked: '세로', halved: false },
    { name: '평행사변형', known: '밑변의 길이', asked: '높이', halved: false },
    { name: '삼각형', known: '밑변의 길이', asked: '높이', halved: true },
  ]);
  let first = pickKnownFigure();
  let known = randomInt(3, 12);
  const product = () => (other.halved ? first.area * 2 : first.area);
  while (
    first.name === other.name ||
    product() % known ||
    product() / known < 3 ||
    product() / known > 12
  ) {
    first = pickKnownFigure();
    known = randomInt(3, 12);
  }
  const answer = product() / known;
  return {
    subtopic: '넓이가 같은 두 도형',
    question: `${first.text} 넓이가 같은 ${other.name}이 있습니다. 이 ${other.name}의 ${josa(other.known, '이')} ${known}cm일 때 ${josa(other.asked, '은')} 몇 cm인가요?`,
    hint: `먼저 ${first.name}의 넓이를 구해 보세요. ${other.name}의 넓이도 그 값과 같아요.`,
    answer,
    steps: [
      [`${first.name}의 넓이 구하기`, first.work],
      [`${other.name}의 넓이 알기`, `넓이가 같으니까 ${other.name}의 넓이도 ${first.area}cm²예요.`],
      ...(other.halved
        ? [
            [
              '넓이를 2배 하기',
              `삼각형은 밑변 × 높이가 넓이의 2배라서 ${first.area} × 2 = ${is(product())}.`,
            ] as Step,
          ]
        : []),
      [
        `${other.name}의 ${other.asked} 구하기`,
        `${other.known} ${known}cm로 나누면 ${product()} ÷ ${known} = ${answer}cm예요.`,
      ],
    ],
  };
}

// Each sentence fixes where the second rectangle goes, so only one figure fits it
function joinedRectangles(): Content {
  const subtopic = '직사각형으로 나누어 넓이 구하기';
  const [a, b] = pickTwo(5, 10);
  let [c, d] = pickTwo(2, 8);
  while (c >= a || d >= b) [c, d] = pickTwo(2, 8);
  const [big, small] = [a * b, c * d];
  const bigText = `가로가 ${a}cm, 세로가 ${b}cm인 직사각형`;
  const smallText = `가로가 ${c}cm, 세로가 ${d}cm인 직사각형`;
  if (Math.random() < 0.4) {
    return {
      subtopic,
      question: `${bigText} 모양 종이의 오른쪽 위 귀퉁이에서 ${smallText}을 잘라 냈습니다. 남은 종이의 넓이는 몇 cm²인가요?`,
      hint: '처음 직사각형의 넓이에서 잘라 낸 직사각형의 넓이를 빼 보세요.',
      answer: big - small,
      steps: [
        ['처음 종이의 넓이 구하기', `처음 종이의 넓이는 ${a} × ${b} = ${big}cm²예요.`],
        ['잘라 낸 넓이 구하기', `잘라 낸 직사각형의 넓이는 ${c} × ${d} = ${small}cm²예요.`],
        [
          '남은 넓이 구하기',
          `처음 넓이에서 잘라 낸 넓이를 빼면 ${big} - ${small} = ${big - small}cm²예요.`,
        ],
      ],
    };
  }
  const place = pickOne([
    '오른쪽에 아래쪽 끝을 맞추어',
    '왼쪽에 위쪽 끝을 맞추어',
    '위쪽에 왼쪽 끝을 맞추어',
  ]);
  return {
    subtopic,
    question: `${bigText}의 ${place} ${smallText}을 겹치지 않게 이어 붙였습니다. 만든 도형의 넓이는 몇 cm²인가요?`,
    hint: '만든 도형을 두 직사각형으로 나누어 넓이를 따로 구한 다음 더해 보세요.',
    answer: big + small,
    steps: [
      ['첫 번째 직사각형의 넓이 구하기', `첫 번째 직사각형의 넓이는 ${a} × ${b} = ${big}cm²예요.`],
      [
        '두 번째 직사각형의 넓이 구하기',
        `두 번째 직사각형의 넓이는 ${c} × ${d} = ${small}cm²예요.`,
      ],
      [
        '넓이 더하기',
        `겹치지 않으니까 두 넓이를 더하면 ${big} + ${small} = ${big + small}cm²예요.`,
      ],
    ],
  };
}

const MAKERS: Record<Difficulty, ((difficulty: Difficulty) => Content)[]> = {
  easy: [
    regularPerimeter,
    rectanglePerimeter,
    parallelogramPerimeter,
    rhombusPerimeter,
    unitSquares,
    rectangleArea,
    squareArea,
    unitChoice,
    parallelogramArea,
    triangleArea,
  ],
  medium: [
    sideFromPerimeter,
    unitConversion,
    parallelogramArea,
    triangleArea,
    trapezoidArea,
    rhombusArea,
    sideFromArea,
  ],
  hard: [
    perimeterAndArea,
    samePerimeter,
    mixedUnitArea,
    parallelogramHeights,
    triangleSide,
    trapezoidSide,
    rhombusDiagonal,
    sameArea,
    joinedRectangles,
  ],
};

export function generateGeometryProblem(difficulty: Difficulty): Problem {
  const make = pickOne(MAKERS[difficulty]);
  let content = make(difficulty);
  // A square of side 4 has 16 as both its perimeter and its area, so the answer would already be in the question
  while (
    make !== unitChoice &&
    numbersIn(content.question + content.hint).includes(content.answer)
  ) {
    content = make(difficulty);
  }
  const { subtopic, question, hint, answer } = content;
  return {
    id: `geo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    topicId: 'geometry',
    subtopic,
    difficulty,
    question,
    hint,
    answerType: 'number',
    correctAnswer: answer,
    explanations: steps(...content.steps),
  };
}
