import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { copula, josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Visual = Extract<ProblemVisual, { kind: 'prism' }>;
type Kind = 'prism' | 'pyramid';

const PARTS = ['면', '모서리', '꼭짓점'] as const;
type Part = (typeof PARTS)[number];

const PREFIX = ['', '', '', '삼각', '사각', '오각', '육각', '칠각', '팔각'];
const KIND_NAME = { prism: '각기둥', pyramid: '각뿔' };
const MARKS = '①②③';
const ORDER = ['', '첫', '두', '세', '네'];

const polygon = (n: number) => `${PREFIX[n]}형`;
const solidName = (n: number, kind: Kind) => `${PREFIX[n]}${kind === 'prism' ? '기둥' : '뿔'}`;
const countsOf = (n: number, kind: Kind): Record<Part, number> =>
  kind === 'prism'
    ? { 면: n + 2, 모서리: n * 3, 꼭짓점: n * 2 }
    : { 면: n + 1, 모서리: n * 2, 꼭짓점: n + 1 };

const cm = (n: number) => `${n}cm`;

// "7 × 12 = 7 × 10 + 7 × 2 = 70 + 14 = 84": a product past the times table, split at the tens to do in the head
const product = (a: number, b: number) => {
  const [big, small] = a > b ? [a, b] : [b, a];
  const [tens, ones] = [Math.floor(big / 10) * 10, big % 10];
  if (small >= 10 || tens === 0 || ones === 0) return `${a} × ${b} = ${a * b}`;
  const part = (n: number) => (a > b ? `${n} × ${small}` : `${small} × ${n}`);
  return `${a} × ${b} = ${part(tens)} + ${part(ones)} = ${tens * small} + ${ones * small} = ${a * b}`;
};

// Numbered choices on lines of their own, answered by number
function numbered(right: string, wrong: string[]) {
  const options = shuffle([right, ...wrong]);
  return {
    lines: options.map((option, i) => `\n${MARKS[i]} ${option}`).join(''),
    answer: options.indexOf(right) + 1,
  };
}

// Why a solid with n-sided bases has that many faces, edges or vertices
const reasonFor = (n: number, kind: Kind, part: Part) =>
  kind === 'prism'
    ? {
        면: `밑면 2개와 옆면 ${n}개를 더해요.\n2 + ${n} = ${n + 2}개예요.`,
        모서리: `위 밑면에 ${n}개, 아래 밑면에 ${n}개, 옆면 사이에 ${n}개 있어요.\n${n} × 3 = ${n * 3}개예요.`,
        꼭짓점: `위 밑면에 ${n}개, 아래 밑면에 ${n}개 있어요.\n${n} × 2 = ${n * 2}개예요.`,
      }[part]
    : {
        면: `밑면 1개와 옆면 ${n}개를 더해요.\n1 + ${n} = ${n + 1}개예요.`,
        모서리: `밑면에 ${n}개, 옆면 사이에 ${n}개 있어요.\n${n} + ${n} = ${n * 2}개예요.`,
        꼭짓점: `밑면에 ${n}개, 맨 위에 각뿔의 꼭짓점 1개가 있어요.\n${n} + 1 = ${n + 1}개예요.`,
      }[part];

// How the count of one part leads back to the number of sides of the base, in whole sentences
const backFrom = (n: number, kind: Kind, part: Part) => {
  const count = countsOf(n, kind)[part];
  return kind === 'prism'
    ? {
        면: `각기둥의 면은 밑면 2개와 옆면이에요. 옆면은 ${count} - 2 = ${n}개예요.\n옆면의 수는 한 밑면의 변의 수와 같아서 변도 ${n}개예요.`,
        모서리: `각기둥의 모서리는 위 밑면, 아래 밑면, 옆면 사이에 똑같이 있어요.\n그래서 한 밑면의 변은 ${count} ÷ 3 = ${n}개예요.`,
        꼭짓점: `각기둥의 꼭짓점은 위와 아래 밑면에 똑같은 수만큼 있어요.\n한 밑면의 꼭짓점은 ${count} ÷ 2 = ${n}개라서 변도 ${n}개예요.`,
      }[part]
    : {
        면: `각뿔의 면은 밑면 1개와 옆면이에요. 옆면은 ${count} - 1 = ${n}개예요.\n옆면의 수는 밑면의 변의 수와 같아서 변도 ${n}개예요.`,
        모서리: `각뿔의 모서리는 밑면과 옆면 사이에 똑같은 수만큼 있어요.\n그래서 밑면의 변은 ${count} ÷ 2 = ${n}개예요.`,
        꼭짓점: `각뿔의 꼭짓점은 밑면의 꼭짓점보다 1개 많아요.\n밑면의 꼭짓점은 ${count} - 1 = ${n}개라서 변도 ${n}개예요.`,
      }[part];
};

const PART_HINT = {
  prism:
    '각기둥에는 서로 평행한 밑면이 위와 아래에 있고, 옆면은 한 밑면의 변의 수만큼 있어요. 위, 아래, 옆으로 나누어 세어 보세요.',
  pyramid:
    '각뿔에는 밑면이 아래에만 있고, 옆면은 밑면의 변의 수만큼 있어요. 옆면은 각뿔의 꼭짓점에서 모두 만나요.',
};

// Distance from the center of a regular polygon to a corner
const cornerRadius = (n: number, side: number) => side / (2 * Math.sin(Math.PI / n));
const round = (n: number) => Math.round(n * 100) / 100;
// Height of a pyramid whose base is a regular polygon and whose side edges are all this long
const heightFrom = (n: number, side: number, edge: number) =>
  round(Math.sqrt(edge ** 2 - cornerRadius(n, side) ** 2));

// Side face of a net that both bases hang on, counted from the left
export const joinedFace = (sides: number) => Math.floor((sides - 1) / 2);

// 밑면의 한 변, 높이, 옆면끼리 만나는 모서리 of hexagonal pyramids where all three are whole numbers
const HEXAGON_PYRAMIDS = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [8, 15, 17],
];

const TYPES = {
  easy: ['name', 'face_shape', 'face_count', 'parts', 'parts', 'height', 'net_faces'],
  medium: [
    'name_from_counts',
    'parts',
    'base_sides',
    'compare',
    'net_width',
    'net_fold',
    'net_match',
    'equal_edges',
  ],
  hard: [
    'parts',
    'base_sides',
    'compare',
    'edge_sum',
    'edge_from_sum',
    'net_width_reverse',
    'net_perimeter',
  ],
} as const;

export function generatePrismsProblem(difficulty: Difficulty): Problem {
  const id = `prisms_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'prisms' as const, difficulty, answerType: 'number' as const };
  const kind: Kind = pickOne(['prism', 'pyramid']);
  const isPrism = kind === 'prism';

  if (type === 'name') {
    const n = randomInt(3, 8);
    const form = pickOne(isPrism ? ['sketch', 'words', 'net'] : ['sketch', 'words']);
    const name = solidName(n, kind);
    const near = pickOne([n - 1, n + 1].filter((m) => m >= 3 && m <= 8));
    const { lines, answer } = numbered(name, [
      solidName(n, isPrism ? 'pyramid' : 'prism'),
      solidName(near, kind),
    ]);
    const question = {
      sketch: '그림과 같은 입체도형의 이름은 무엇인가요?',
      net: '그림과 같은 전개도를 접어서 만든 입체도형의 이름은 무엇인가요?',
      words: isPrism
        ? `서로 평행하고 합동인 두 밑면이 ${polygon(n)}이고 옆면이 모두 직사각형인 입체도형의 이름은 무엇인가요?`
        : `밑면이 ${polygon(n)} 1개이고 옆면이 모두 삼각형인 입체도형의 이름은 무엇인가요?`,
    }[form as 'sketch' | 'words' | 'net'];
    return {
      ...base,
      subtopic: '각기둥과 각뿔의 이름',
      question: question + lines,
      visual:
        form === 'words'
          ? undefined
          : { kind: 'prism', solid: form === 'net' ? 'prism-net' : kind, sides: n },
      hint: '옆면이 직사각형이면 각기둥, 삼각형이면 각뿔이에요. 앞에 붙는 이름은 밑면의 모양에 따라 정해요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '각기둥인지 각뿔인지 알아보기',
          isPrism
            ? '밑면이 2개이고 옆면이 모두 직사각형이에요.\n그래서 각기둥이에요.'
            : '밑면이 1개이고 옆면이 모두 삼각형이에요.\n그래서 각뿔이에요.',
        ],
        [
          '밑면의 모양으로 이름 찾기',
          `밑면이 ${polygon(n)}이라서 이름은 ${name}이에요.\n답은 ${answer}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'name_from_counts') {
    const n = randomInt(4, 7);
    const counts = countsOf(n, kind);
    const name = solidName(n, kind);
    const naming = (answer: number): Step => [
      '이름 찾기',
      `변이 ${n}개인 밑면은 ${polygon(n)}이에요.\n그래서 이름은 ${name}이고, 답은 ${answer}번이에요.`,
    ];
    if (Math.random() < 0.5) {
      const part = pickOne([...PARTS]);
      const { lines, answer } = numbered(name, [solidName(n - 1, kind), solidName(n + 1, kind)]);
      return {
        ...base,
        subtopic: '각기둥과 각뿔의 이름',
        question: `${josa(part, '이')} ${counts[part]}개인 ${KIND_NAME[kind]}의 이름은 무엇인가요?${lines}`,
        hint: `${part}의 수로 밑면의 변이 몇 개인지 먼저 알아보세요. 이름은 밑면의 모양에 따라 정해요.`,
        correctAnswer: answer,
        explanations: steps(['밑면의 변의 수 구하기', backFrom(n, kind, part)], naming(answer)),
      };
    }
    // The solid of the other kind with as many faces is the tempting wrong answer
    const { lines, answer } = numbered(name, [
      isPrism ? solidName(n + 1, 'pyramid') : solidName(n - 1, 'prism'),
      solidName(isPrism ? n - 1 : n + 1, kind),
    ]);
    return {
      ...base,
      subtopic: '각기둥과 각뿔의 이름',
      question: `면이 ${counts.면}개, 꼭짓점이 ${counts.꼭짓점}개인 입체도형의 이름은 무엇인가요?${lines}`,
      hint: '각뿔은 면의 수와 꼭짓점의 수가 같아요. 먼저 각기둥인지 각뿔인지 정한 다음 밑면의 모양을 찾아보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '각기둥인지 각뿔인지 알아보기',
          isPrism
            ? `각뿔은 면의 수와 꼭짓점의 수가 같아요.\n여기서는 ${counts.면}개와 ${counts.꼭짓점}개로 달라서 각기둥이에요.`
            : `면의 수와 꼭짓점의 수가 ${counts.면}개로 같아요.\n그래서 각뿔이에요.`,
        ],
        ['밑면의 변의 수 구하기', backFrom(n, kind, '꼭짓점')],
        naming(answer),
      ),
    };
  }

  if (type === 'face_shape') {
    // From 오각 up, so that the shape of the base is neither a triangle nor a rectangle
    const n = randomInt(5, 8);
    const askSide = Math.random() < 0.6;
    const sideShape = isPrism ? '직사각형' : '삼각형';
    const right = askSide ? sideShape : polygon(n);
    const { lines, answer } = numbered(
      right,
      ['직사각형', '삼각형', polygon(n)].filter((shape) => shape !== right),
    );
    return {
      ...base,
      subtopic: '밑면과 옆면의 모양',
      question: `${solidName(n, kind)}의 ${askSide ? '옆면은' : '밑면은'} 어떤 모양인가요?${lines}`,
      visual: { kind: 'prism', solid: kind, sides: n },
      hint: isPrism
        ? '각기둥의 이름은 밑면의 모양에 따라 정해요. 옆면은 두 밑면과 만나는 면이에요.'
        : '각뿔의 이름은 밑면의 모양에 따라 정해요. 옆면은 모두 각뿔의 꼭짓점에서 만나요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '밑면과 옆면 구별하기',
          isPrism
            ? '각기둥에서 서로 평행하고 합동인(모양과 크기가 같은) 두 면이 밑면이에요.\n두 밑면과 만나는 면이 옆면이에요.'
            : '각뿔에서 밑에 놓인 면이 밑면이에요.\n밑면과 만나는 면이 옆면이에요.',
        ],
        [
          '모양 찾기',
          askSide
            ? `${KIND_NAME[kind]}의 옆면은 모두 ${right}이에요.\n답은 ${answer}번이에요.`
            : `${solidName(n, kind)}의 밑면은 이름처럼 ${right}이에요.\n답은 ${answer}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'face_count') {
    const n = randomInt(3, 8);
    const name = solidName(n, kind);
    const sideCount = `옆면은 ${isPrism ? '한 ' : ''}밑면의 변의 수만큼 있어요.\n${polygon(n)}은 변이 ${n}개라서`;
    const item = pickOne([
      {
        question: `${name}의 옆면은 모두 몇 개인가요?`,
        answer: n,
        last: `${sideCount} 옆면도 ${n}개예요.`,
      },
      isPrism
        ? {
            question: `${name}에서 한 밑면과 수직인 면은 모두 몇 개인가요?`,
            answer: n,
            last: `각기둥의 옆면은 모두 밑면과 수직이에요.\n${sideCount} 밑면과 수직인 면은 ${n}개예요.`,
          }
        : {
            question: `${name}에서 삼각형인 옆면은 모두 몇 개인가요?`,
            answer: n,
            last: `각뿔의 옆면은 모두 삼각형이에요.\n${sideCount} 삼각형인 옆면은 ${n}개예요.`,
          },
      {
        question: `${name}의 밑면은 모두 몇 개인가요?`,
        answer: isPrism ? 2 : 1,
        last: isPrism
          ? '각기둥의 밑면은 위와 아래에 하나씩 있어서 모두 2개예요.'
          : '각뿔의 밑면은 아래에만 있어서 1개예요.',
      },
    ]);
    return {
      ...base,
      subtopic: '밑면과 옆면의 수',
      question: item.question,
      visual: { kind: 'prism', solid: kind, sides: n },
      hint: isPrism
        ? '각기둥에서 서로 평행하고 합동인 두 면을 밑면, 두 밑면과 만나는 면을 옆면이라고 해요.'
        : '각뿔에서 밑에 놓인 면을 밑면, 밑면과 만나는 면을 옆면이라고 해요.',
      correctAnswer: item.answer,
      explanations: steps(
        [
          '밑면과 옆면 구별하기',
          isPrism
            ? '각기둥에서 서로 평행하고 합동인(모양과 크기가 같은) 두 면이 밑면이에요.\n두 밑면과 만나는 직사각형 모양의 면이 옆면이에요.'
            : '각뿔에서 밑에 놓인 다각형 모양의 면이 밑면이에요.\n밑면과 만나는 삼각형 모양의 면이 옆면이에요.',
        ],
        ['개수 세기', item.last],
      ),
    };
  }

  if (type === 'parts') {
    const n =
      difficulty === 'easy' ? randomInt(3, 6) : randomInt(difficulty === 'medium' ? 5 : 3, 8);
    const part = pickOne([...PARTS]);
    const counts = countsOf(n, kind);
    const name = solidName(n, kind);
    // Hard gives the count of one part and asks for another; a pyramid has as many faces as vertices, so that pair is skipped
    const given =
      difficulty === 'hard'
        ? pickOne(
            PARTS.filter((p) => p !== part && (isPrism || p === '모서리' || part === '모서리')),
          )
        : null;
    const asks = [
      `${name}의 ${josa(part, '은')} 모두 몇 개인가요?`,
      `밑면이 ${polygon(n)}인 ${KIND_NAME[kind]}의 ${josa(part, '은')} 모두 몇 개인가요?`,
    ];
    if (difficulty === 'medium' && part !== '면') {
      asks.push(
        `${KID_CALL}가 막대와 고무찰흙으로 ${name} 모양을 만들어요. ${
          part === '모서리'
            ? '모서리마다 막대를 한 개씩 쓰면 막대는'
            : '꼭짓점마다 고무찰흙을 한 개씩 쓰면 고무찰흙은'
        } 모두 몇 개 필요한가요?`,
      );
    }
    return {
      ...base,
      subtopic: `${KIND_NAME[kind]}의 구성 요소`,
      question: given
        ? `${josa(given, '이')} ${counts[given]}개인 ${KIND_NAME[kind]}의 ${josa(part, '은')} 모두 몇 개인가요?`
        : pickOne(asks),
      // Easy can count on the picture, hidden edges included
      visual: difficulty === 'easy' ? { kind: 'prism', solid: kind, sides: n } : undefined,
      hint: given
        ? `먼저 ${given}의 수로 밑면이 몇각형인지 알아낸 다음, ${part}의 수를 세어 보세요.`
        : PART_HINT[kind],
      correctAnswer: counts[part],
      explanations: steps(
        given
          ? ['밑면의 변의 수 구하기', backFrom(n, kind, given)]
          : [
              '밑면의 모양 살펴보기',
              `${name}의 밑면은 ${polygon(n)}이에요.\n${isPrism ? '밑면 하나에' : '밑면에'} 변이 ${n}개, 꼭짓점이 ${n}개 있어요.`,
            ],
        given !== null && [
          '입체도형 알아내기',
          `변이 ${n}개인 밑면은 ${polygon(n)}이니까 이 입체도형은 ${name}이에요.`,
        ],
        [`${part}의 수 세기`, reasonFor(n, kind, part)],
      ),
    };
  }

  if (type === 'base_sides') {
    const n = randomInt(3, 8);
    const counts = countsOf(n, kind);
    const oneBase = isPrism ? '한 밑면' : '밑면';
    if (difficulty === 'medium') {
      const part = pickOne([...PARTS]);
      const [rule, why] = (
        isPrism
          ? {
              면: ['□ + 2', '옆면 □개에 밑면 2개를 더해서'],
              모서리: ['□ × 3', '위 밑면, 아래 밑면, 옆면 사이에 □개씩 있어서'],
              꼭짓점: ['□ × 2', '위 밑면과 아래 밑면에 □개씩 있어서'],
            }
          : {
              면: ['□ + 1', '옆면 □개에 밑면 1개를 더해서'],
              모서리: ['□ × 2', '밑면과 옆면 사이에 □개씩 있어서'],
              꼭짓점: ['□ + 1', '밑면에 □개, 맨 위에 1개가 있어서'],
            }
      )[part];
      return {
        ...base,
        subtopic: '밑면의 변의 수 구하기',
        question: `${josa(part, '이')} ${counts[part]}개인 ${KIND_NAME[kind]}의 ${oneBase}의 변은 몇 개인가요?`,
        hint: `${KIND_NAME[kind]}에서 ${oneBase}의 변의 수와 ${part}의 수가 어떤 관계인지 떠올려 보세요.`,
        correctAnswer: n,
        explanations: steps(
          [
            `${part}의 수의 규칙`,
            `${oneBase}의 변의 수를 □라고 해요.\n${why} ${josa(part, '은')} ${rule}(개)예요.`,
          ],
          [
            '밑면의 변의 수 구하기',
            `${josa(rule, '이')} ${counts[part]}개니까 □ = ${counts[part]} ${
              part === '모서리' || (isPrism && part === '꼭짓점')
                ? `÷ ${counts[part] / n}`
                : `- ${counts[part] - n}`
            } = ${n}${copula(n)}.\n${oneBase}의 변은 ${n}개예요.`,
          ],
        ),
      };
    }
    // Hard gives the counts of two or three parts added together: □ × times + extra
    const parts = pickOne([
      ['면', '모서리'],
      ['모서리', '꼭짓점'],
      ['면', '꼭짓점'],
      ['면', '모서리', '꼭짓점'],
    ] as Part[][]);
    const rule = {
      prism: { 면: ['□ + 2', 1, 2], 모서리: ['□ × 3', 3, 0], 꼭짓점: ['□ × 2', 2, 0] },
      pyramid: { 면: ['□ + 1', 1, 1], 모서리: ['□ × 2', 2, 0], 꼭짓점: ['□ + 1', 1, 1] },
    }[kind] as Record<Part, [string, number, number]>;
    const times = parts.reduce((sum, part) => sum + rule[part][1], 0);
    const extras = parts.map((part) => rule[part][2]).filter((n) => n > 0);
    const extra = extras.reduce((sum, n) => sum + n, 0);
    const total = n * times + extra;
    return {
      ...base,
      subtopic: '밑면의 변의 수 구하기',
      question: `${parts.length === 3 ? '면, 모서리, 꼭짓점의 수를 모두' : `${parts[0]}의 수와 ${parts[1]}의 수를`} 더하면 ${total}개인 ${KIND_NAME[kind]}이 있어요. 이 ${KIND_NAME[kind]}의 ${oneBase}의 변은 몇 개인가요?`,
      hint: `${oneBase}의 변의 수를 □라고 하고, ${parts.join(', ')}의 수를 □를 사용한 식으로 나타내 더해 보세요.`,
      correctAnswer: n,
      explanations: steps(
        [
          '□를 사용하여 나타내기',
          `${oneBase}의 변의 수를 □라고 해요.\n${parts.map((part) => `${josa(part, '은')} ${rule[part][0]}`).join(', ')}(개)예요.`,
        ],
        [
          '모두 더하기',
          `□는 ${parts.map((part) => `${part}에 ${rule[part][1]}번`).join(', ')} 들어 있어요.\n모두 ${parts.map((part) => rule[part][1]).join(' + ')} = ${times}번이에요.${
            extra
              ? `\n따로 더하는 수는 ${extras.length > 1 ? `${extras.join(' + ')} = ` : ''}${extra}${copula(extra)}.`
              : ''
          }\n그래서 합은 □ × ${times}${extra ? ` + ${extra}` : ''}(개)예요.`,
        ],
        [
          '밑면의 변의 수 구하기',
          extra
            ? `□ × ${times} + ${josa(extra, '이')} ${total}개니까 □ × ${times} = ${total} - ${extra} = ${total - extra}${copula(total - extra)}.\n□ = ${total - extra} ÷ ${times} = ${n}${copula(n)}. ${oneBase}의 변은 ${n}개예요.`
            : `□ × ${josa(times, '이')} ${total}개니까 □ = ${total} ÷ ${times} = ${n}${copula(n)}.\n${oneBase}의 변은 ${n}개예요.`,
        ],
      ),
    };
  }

  if (type === 'compare') {
    if (difficulty === 'medium') {
      const part = pickOne([...PARTS]);
      const n = randomInt(3, 8);
      const first = countsOf(n, 'prism')[part];
      const form = pickOne(['sum', 'difference', 'more'] as const);
      // Only pyramids with fewer of that part than the prism, so "몇 개 더 많은가요?" holds
      const m =
        form === 'more'
          ? pickOne([3, 4, 5, 6, 7, 8].filter((k) => countsOf(k, 'pyramid')[part] < first))
          : n;
      const second = countsOf(m, 'pyramid')[part];
      const names = [solidName(n, 'prism'), solidName(m, 'pyramid')];
      const answer = form === 'sum' ? first + second : first - second;
      return {
        ...base,
        subtopic: '각기둥과 각뿔 비교',
        question:
          form === 'more'
            ? `${names[0]}의 ${josa(part, '은')} ${names[1]}의 ${part}보다 몇 개 더 많은가요?`
            : `${names[0]}의 ${part}의 수와 ${names[1]}의 ${part}의 수의 ${form === 'sum' ? '합은' : '차는'} 몇 개인가요?`,
        hint: `${names[0]}과 ${names[1]}의 ${part}의 수를 각각 구한 다음 ${form === 'sum' ? '더해' : '빼'} 보세요.`,
        correctAnswer: answer,
        explanations: steps(
          [`${names[0]}의 ${part}의 수`, reasonFor(n, 'prism', part)],
          [`${names[1]}의 ${part}의 수`, reasonFor(m, 'pyramid', part)],
          [
            form === 'sum' ? '합 구하기' : '차 구하기',
            form === 'sum'
              ? `두 수를 더하면 ${first} + ${second} = ${answer}개예요.`
              : `큰 수에서 작은 수를 빼면 ${first} - ${second} = ${answer}개예요.`,
          ],
        ),
      };
    }
    if (Math.random() < 0.4) {
      // A prism has as many faces as the pyramid whose base has one side more
      const n = randomInt(3, 7);
      const from = isPrism ? n : n + 1;
      const to = isPrism ? n + 1 : n;
      const other: Kind = isPrism ? 'pyramid' : 'prism';
      const faces = n + 2;
      const part = pickOne<Part>(['모서리', '꼭짓점']);
      const answer = countsOf(to, other)[part];
      return {
        ...base,
        subtopic: '각기둥과 각뿔 비교',
        question: `${solidName(from, kind)}과 면의 수가 같은 ${KIND_NAME[other]}이 있어요. 이 ${KIND_NAME[other]}의 ${josa(part, '은')} 모두 몇 개인가요?`,
        hint: `${solidName(from, kind)}의 면의 수를 먼저 구하고, 면의 수가 그만큼인 ${KIND_NAME[other]}의 밑면을 찾아보세요.`,
        correctAnswer: answer,
        explanations: steps(
          [`${solidName(from, kind)}의 면의 수`, reasonFor(from, kind, '면')],
          [`면이 ${faces}개인 ${KIND_NAME[other]}의 밑면`, backFrom(to, other, '면')],
          [
            `${KIND_NAME[other]}의 이름 알아내기`,
            `변이 ${to}개인 밑면은 ${polygon(to)}이니까 ${solidName(to, other)}이에요.`,
          ],
          [`${part}의 수 세기`, reasonFor(to, other, part)],
        ),
      };
    }
    const n = randomInt(3, 8);
    const given = pickOne([...PARTS]);
    const other: Kind = isPrism ? 'pyramid' : 'prism';
    // Skipped when both counts are equal, as with 꼭짓점 of a prism and 모서리 of a pyramid
    const part = pickOne(PARTS.filter((p) => countsOf(n, other)[p] !== countsOf(n, kind)[given]));
    const answer = countsOf(n, other)[part];
    return {
      ...base,
      subtopic: '각기둥과 각뿔 비교',
      question: `밑면의 모양이 같은 각기둥과 각뿔이 있어요. ${KIND_NAME[kind]}의 ${josa(given, '이')} ${countsOf(n, kind)[given]}개일 때, ${KIND_NAME[other]}의 ${josa(part, '은')} 모두 몇 개인가요?`,
      hint: `${KIND_NAME[kind]}의 ${given}의 수로 밑면의 변이 몇 개인지 먼저 알아보세요.`,
      correctAnswer: answer,
      explanations: steps(
        ['밑면의 변의 수 구하기', backFrom(n, kind, given)],
        [
          `${KIND_NAME[other]}의 이름 알아내기`,
          `밑면의 모양이 같으니까 ${KIND_NAME[other]}의 밑면도 ${polygon(n)}이에요.\n그래서 ${solidName(n, other)}이에요.`,
        ],
        [`${solidName(n, other)}의 ${part}의 수 세기`, reasonFor(n, other, part)],
      ),
    };
  }

  if (type === 'height') {
    if (isPrism) {
      const n = randomInt(3, 6);
      const side = randomInt(3, 9);
      let height = randomInt(4, 12);
      while (height === side) height = randomInt(4, 12);
      return {
        ...base,
        subtopic: '각기둥과 각뿔의 높이',
        question: `그림과 같은 ${solidName(n, kind)}의 높이는 몇 cm인가요?`,
        visual: {
          kind: 'prism',
          solid: kind,
          sides: n,
          size: [side, height],
          labels: { base: cm(side), height: cm(height) },
        },
        hint: '각기둥의 높이는 두 밑면 사이의 거리예요. 두 밑면을 잇는 모서리를 찾아보세요.',
        correctAnswer: height,
        explanations: steps(
          [
            '각기둥의 높이 알아보기',
            '각기둥에서 두 밑면 사이의 거리를 높이라고 해요.\n옆면끼리 만나는 모서리의 길이가 높이와 같아요.',
          ],
          [
            '높이 찾기',
            `${cm(side)}는 밑면의 한 변의 길이예요.\n두 밑면을 잇는 모서리가 ${cm(height)}라서 높이는 ${cm(height)}예요.`,
          ],
        ),
      };
    }
    const n = randomInt(3, 6);
    const whole = pickOne(HEXAGON_PYRAMIDS);
    const height = n === 6 ? whole[1] : randomInt(5, 12);
    const edge = n === 6 ? whole[2] : height + randomInt(1, 3);
    const side =
      n === 6 ? whole[0] : round(2 * Math.sqrt(edge ** 2 - height ** 2) * Math.sin(Math.PI / n));
    return {
      ...base,
      subtopic: '각기둥과 각뿔의 높이',
      question: `그림과 같은 ${solidName(n, kind)}의 높이는 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: kind,
        sides: n,
        size: [side, height],
        labels: { height: cm(height), edge: cm(edge), ...(n === 6 ? { base: cm(side) } : {}) },
      },
      hint: '각뿔의 높이는 각뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이예요. 비스듬한 모서리와 구별해 보세요.',
      correctAnswer: height,
      explanations: steps(
        [
          '각뿔의 높이 알아보기',
          '각뿔의 꼭짓점에서 밑면에 수직으로 내린 선분의 길이를 높이라고 해요.',
        ],
        [
          '높이 찾기',
          `${cm(edge)}는 비스듬한 모서리의 길이라서 높이가 아니에요.\n밑면에 수직인 주황색 점선이 ${cm(height)}라서 높이는 ${cm(height)}예요.`,
        ],
      ),
    };
  }

  if (type === 'net_faces') {
    const n = randomInt(3, 8);
    const name = solidName(n, 'prism');
    const item = pickOne([
      {
        question: `${name}의 전개도에서 옆면은 모두 몇 개인가요?`,
        answer: n,
        last: `옆면은 한 밑면의 변의 수만큼 있어요.\n${polygon(n)}은 변이 ${n}개라서 옆면도 ${n}개예요.`,
      },
      {
        question: `${name}의 전개도에는 면이 모두 몇 개 있나요?`,
        answer: n + 2,
        last: `밑면 2개와 옆면 ${n}개를 더해요.\n2 + ${n} = ${n + 2}개예요.`,
      },
    ]);
    return {
      ...base,
      subtopic: '각기둥 전개도의 면의 수',
      question: item.question,
      visual: { kind: 'prism', solid: 'prism-net', sides: n },
      hint: '전개도는 각기둥의 모서리를 잘라 펼친 그림이에요. 밑면과 옆면을 나누어 세어 보세요.',
      correctAnswer: item.answer,
      explanations: steps(
        [
          '전개도 살펴보기',
          `${name}의 전개도에는 ${polygon(n)} 모양의 밑면 2개와 직사각형 모양의 옆면이 있어요.`,
        ],
        ['개수 세기', item.last],
      ),
    };
  }

  if (type === 'net_width' || type === 'net_width_reverse') {
    const n = randomInt(3, 8);
    const reverse = type === 'net_width_reverse';
    const side = randomInt(2, reverse ? 12 : 9);
    const height = randomInt(4, 12);
    const width = side * n;
    const rule: Step = [
      '옆면 전체의 가로',
      '전개도를 접으면 옆면이 밑면의 둘레를 한 바퀴 감싸요.\n그래서 옆면 전체의 가로는 한 밑면의 둘레와 길이가 같아요.',
    ];
    return {
      ...base,
      subtopic: reverse ? '옆면의 가로로 밑면의 한 변 구하기' : '각기둥 전개도의 옆면의 가로',
      question: reverse
        ? `밑면이 정${polygon(n)}인 각기둥의 전개도에서 옆면 전체의 가로가 ${cm(width)}예요. 밑면의 한 변은 몇 cm인가요?`
        : `한 변이 ${cm(side)}인 정${polygon(n)}을 밑면으로 하는 각기둥의 전개도예요. 옆면 전체의 가로는 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: 'prism-net',
        sides: n,
        size: [side, height],
        labels: reverse ? { base: '?', width: cm(width) } : { base: cm(side), width: '?' },
      },
      hint: reverse
        ? `옆면 전체의 가로는 한 밑면의 둘레와 같아요. 정${polygon(n)}은 변의 길이가 모두 같아요.`
        : '전개도를 접으면 옆면 전체의 가로가 밑면의 둘레를 한 바퀴 감싸요.',
      correctAnswer: reverse ? side : width,
      explanations: steps(
        rule,
        reverse && [
          '밑면의 둘레',
          `옆면 전체의 가로가 ${cm(width)}니까 한 밑면의 둘레도 ${cm(width)}예요.`,
        ],
        reverse
          ? [
              '밑면의 한 변 구하기',
              `정${polygon(n)}은 변 ${n}개의 길이가 모두 같아요.\n한 변은 ${width} ÷ ${n} = ${cm(side)}예요.`,
            ]
          : [
              '밑면의 둘레 구하기',
              `정${polygon(n)}은 ${cm(side)}인 변이 ${n}개예요.\n${side} × ${n} = ${cm(width)}라서 옆면 전체의 가로도 ${cm(width)}예요.`,
            ],
      ),
    };
  }

  if (type === 'net_fold') {
    const n = randomInt(3, 8);
    const side = randomInt(2, 9);
    const width = side * n;
    let height = randomInt(3, 15);
    while (height === width) height = randomInt(3, 15);
    const askHeight = Math.random() < 0.5;
    const answer = askHeight ? height : width;
    return {
      ...base,
      subtopic: '전개도를 접어 만든 각기둥',
      question: `그림과 같은 전개도를 접어 ${solidName(n, 'prism')}을 만들었어요. 이 ${solidName(n, 'prism')}의 ${askHeight ? '높이는' : '한 밑면의 둘레는'} 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: 'prism-net',
        sides: n,
        size: [side, height],
        labels: { height: cm(height), width: cm(width) },
      },
      hint: '전개도를 접으면 옆면 전체의 가로는 밑면을 한 바퀴 감싸고, 세로는 두 밑면 사이를 이어요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '옆면의 가로와 세로',
          '전개도를 접으면 옆면 전체의 가로는 밑면을 한 바퀴 감싸요.\n옆면의 세로는 두 밑면 사이를 이어요.',
        ],
        [
          askHeight ? '높이 찾기' : '밑면의 둘레 찾기',
          askHeight
            ? `옆면의 세로가 각기둥의 높이가 돼요.\n세로가 ${cm(height)}라서 높이는 ${cm(height)}예요.`
            : `옆면 전체의 가로가 한 밑면의 둘레가 돼요.\n가로가 ${cm(width)}라서 한 밑면의 둘레는 ${cm(width)}예요.`,
        ],
      ),
    };
  }

  if (type === 'net_match') {
    const n = randomInt(4, 8);
    const joined = joinedFace(n);
    // Going right from the shared edge, the k-th edge of the base meets the k-th side face, around the end if needed
    const sideOf = (k: number) => (joined + k) % n;
    const [k, ...others] = shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1)).slice(0, 3);
    const askSide = Math.random() < 0.5;
    const place = (step: number) => (askSide ? sideOf(step) : step);
    const choices = [k, ...others].sort((a, b) => place(a) - place(b));
    const answer = choices.indexOf(k) + 1;
    const toRight = k <= n / 2;
    const way = `${toRight ? '오른쪽' : '왼쪽'}으로 ${ORDER[toRight ? k : n - k]} 번째`;
    const visual: Visual = {
      kind: 'prism',
      solid: 'prism-net',
      sides: n,
      marks: [
        askSide
          ? { on: 'base', index: k, text: '㉠' }
          : { on: 'side', index: sideOf(k), text: '㉠' },
        ...choices.map((step, i) => ({
          on: askSide ? ('side' as const) : ('base' as const),
          index: place(step),
          text: MARKS[i],
        })),
      ],
    };
    const [from, to] = askSide ? ['밑면', '옆면'] : ['옆면', '밑면'];
    return {
      ...base,
      subtopic: '전개도에서 맞닿는 변',
      question: `${solidName(n, 'prism')}의 전개도를 접었을 때 변 ㉠과 맞닿아 한 모서리가 되는 변은 ①, ②, ③ 중 몇 번인가요?`,
      visual,
      hint: '밑면과 옆면이 붙어 있는 변에서 시작해요. 같은 쪽으로 한 변씩 차례로 짝을 지어 보세요. 옆면의 끝에 닿으면 반대쪽 끝으로 이어져요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '맞닿는 차례 알아보기',
          '접으면 옆면이 밑면의 둘레를 따라 한 바퀴 감겨요.\n밑면과 옆면이 붙어 있는 변(점선)부터 같은 쪽으로 한 변씩 맞닿아요.',
        ],
        ['㉠의 차례 세기', `변 ㉠은 붙어 있는 변에서 ${way}인 ${from}의 변이에요.`],
        [
          '맞닿는 변 찾기',
          `${to}에서도 붙어 있는 변에서 ${way}인 변을 찾아요.\n답은 ${answer}번이에요.`,
        ],
      ),
    };
  }

  if (type === 'equal_edges') {
    // Equal edges only close up into a pyramid when the base has at most five sides
    const n = randomInt(3, isPrism ? 8 : 5);
    const count = countsOf(n, kind).모서리;
    // A sum within 100, so 팔각기둥 with its 24 edges gets short ones
    const edge = randomInt(2, Math.min(8, Math.floor(100 / count)));
    return {
      ...base,
      subtopic: '모든 모서리의 길이의 합',
      question: `모서리의 길이가 모두 ${cm(edge)}인 ${solidName(n, kind)}이 있어요. 모든 모서리의 길이의 합은 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: kind,
        sides: n,
        size: [edge, isPrism ? edge : heightFrom(n, edge, edge)],
        labels: { base: cm(edge), [isPrism ? 'height' : 'edge']: cm(edge) },
      },
      hint: `${solidName(n, kind)}의 모서리가 모두 몇 개인지 먼저 세어 보세요. 모서리의 길이가 모두 같으니 곱셈으로 구할 수 있어요.`,
      correctAnswer: edge * count,
      explanations: steps(
        ['모서리의 수 세기', reasonFor(n, kind, '모서리')],
        [
          '길이의 합 구하기',
          `${cm(edge)}인 모서리가 ${count}개니까 곱해요.\n${product(edge, count)}cm예요.`,
        ],
      ),
    };
  }

  if (type === 'net_perimeter') {
    const n = randomInt(3, 8);
    const side = randomInt(2, n > 6 ? 5 : 6);
    const height = randomInt(4, 12);
    const count = (n - 1) * 4;
    const answer = side * count + height * 2;
    return {
      ...base,
      subtopic: '각기둥 전개도의 둘레',
      question: `한 변이 ${cm(side)}인 정${polygon(n)}을 밑면으로 하고 높이가 ${cm(height)}인 각기둥의 전개도를 그림과 같이 그렸어요. 이 전개도의 둘레는 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: 'prism-net',
        sides: n,
        size: [side, height],
        labels: { base: cm(side), height: cm(height) },
      },
      hint: '전개도의 둘레는 실선의 길이를 모두 더한 것이에요. 밑면의 한 변과 길이가 같은 선분과 높이와 길이가 같은 선분을 나누어 세어 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '밑면의 한 변과 길이가 같은 선분 세기',
          `두 밑면에 ${n - 1}개씩, 옆면의 위와 아래에 ${n - 1}개씩 있어요.\n${n - 1} × 4 = ${count}개예요.`,
        ],
        [
          '그 선분의 길이의 합',
          `${cm(side)}인 선분이 ${count}개니까 곱해요.\n${product(side, count)}cm예요.`,
        ],
        [
          '높이와 길이가 같은 선분',
          `옆면의 양쪽 끝에 ${cm(height)}인 선분이 2개 있어요.\n${height} × 2 = ${cm(height * 2)}예요.`,
        ],
        ['둘레 구하기', `두 길이를 더하면 ${side * count} + ${height * 2} = ${cm(answer)}예요.`],
      ),
    };
  }

  // The rest add up the edges of a solid whose base is a regular polygon and whose side edges are all equal
  const n = randomInt(3, 8);
  const side = randomInt(2, 8);
  // Side edges must be longer than the way from the center of the base to a corner, or they never meet
  const shortest = isPrism ? 3 : Math.floor(Math.max(side, cornerRadius(n, side))) + 1;
  const longest = Math.min(shortest + 7, Math.floor(200 / n) - side * (isPrism ? 2 : 1));
  let edge = randomInt(shortest, longest);
  while (edge === side) edge = randomInt(shortest, longest);
  const baseEdges = isPrism ? n * 2 : n;
  const total = side * baseEdges + edge * n;
  const size: [number, number] = [side, isPrism ? edge : heightFrom(n, side, edge)];
  const edgeLabel = isPrism ? 'height' : 'edge';
  const around = `한 변이 ${cm(side)}인 정${polygon(n)}을 밑면으로 하`;
  const baseStep: Step = [
    isPrism ? '두 밑면의 모서리의 길이의 합' : '밑면의 모서리의 길이의 합',
    isPrism
      ? `두 밑면에는 ${cm(side)}인 모서리가 ${n} × 2 = ${baseEdges}개 있어요.\n${product(side, baseEdges)}cm예요.`
      : `밑면에는 ${cm(side)}인 모서리가 ${n}개 있어요.\n${side} × ${n} = ${cm(side * n)}예요.`,
  ];

  if (type === 'edge_sum') {
    return {
      ...base,
      subtopic: '모든 모서리의 길이의 합',
      question: isPrism
        ? `${around}고 높이가 ${cm(edge)}인 각기둥의 모든 모서리의 길이의 합은 몇 cm인가요?`
        : `${around}고 옆면끼리 만나는 모서리가 모두 ${cm(edge)}인 각뿔의 모든 모서리의 길이의 합은 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: kind,
        sides: n,
        size,
        labels: { base: cm(side), [edgeLabel]: cm(edge) },
      },
      hint: `${isPrism ? '두 밑면' : '밑면'}에 있는 모서리와 옆면끼리 만나는 모서리로 나누어 세어 보세요.`,
      correctAnswer: total,
      explanations: steps(
        baseStep,
        [
          '옆면끼리 만나는 모서리의 길이의 합',
          `${isPrism ? '옆면끼리 만나는 모서리는 길이가 높이와 같아요.\n' : ''}${cm(edge)}인 모서리가 ${n}개 있어요.\n${product(edge, n)}cm예요.`,
        ],
        ['모두 더하기', `두 길이를 더하면 ${side * baseEdges} + ${edge * n} = ${cm(total)}예요.`],
      ),
    };
  }

  if (Math.random() < 0.25) {
    const sides = randomInt(3, isPrism ? 8 : 5);
    const count = countsOf(sides, kind).모서리;
    // A sum within 100, so dividing by as many as 24 edges stays a small division
    const length = randomInt(3, Math.min(8, Math.floor(100 / count)));
    return {
      ...base,
      subtopic: '모서리의 길이의 합으로 길이 구하기',
      question: `모서리의 길이가 모두 같은 ${solidName(sides, kind)}이 있어요. 모든 모서리의 길이의 합이 ${cm(length * count)}일 때, 한 모서리는 몇 cm인가요?`,
      visual: {
        kind: 'prism',
        solid: kind,
        sides,
        size: [length, isPrism ? length : heightFrom(sides, length, length)],
        labels: { base: '?' },
      },
      hint: '모서리가 모두 몇 개인지 먼저 세어 보세요. 똑같은 길이를 그 수만큼 더한 값이 길이의 합이에요.',
      correctAnswer: length,
      explanations: steps(
        ['모서리의 수 세기', reasonFor(sides, kind, '모서리')],
        [
          '한 모서리의 길이 구하기',
          `모서리 ${count}개의 길이가 모두 같으니까 합을 ${josa(count, '으로')} 나눠요.\n${count} × ${length} = ${cm(length * count)}니까 ${length * count} ÷ ${count} = ${cm(length)}예요.`,
        ],
      ),
    };
  }
  return {
    ...base,
    subtopic: '모서리의 길이의 합으로 길이 구하기',
    question: isPrism
      ? `${around}는 각기둥의 모든 모서리의 길이의 합이 ${cm(total)}예요. 이 각기둥의 높이는 몇 cm인가요?`
      : `${around}고 옆면끼리 만나는 모서리의 길이가 모두 같은 각뿔이 있어요. 모든 모서리의 길이의 합이 ${cm(total)}일 때, 옆면끼리 만나는 모서리 한 개는 몇 cm인가요?`,
    visual: {
      kind: 'prism',
      solid: kind,
      sides: n,
      size,
      labels: { base: cm(side), [edgeLabel]: '?' },
    },
    hint: isPrism
      ? '모든 모서리의 길이의 합에서 두 밑면의 모서리의 길이를 빼면, 높이와 길이가 같은 모서리들만 남아요.'
      : '모든 모서리의 길이의 합에서 밑면의 모서리의 길이를 빼면, 옆면끼리 만나는 모서리들만 남아요.',
    correctAnswer: edge,
    explanations: steps(
      baseStep,
      [
        '남은 모서리의 길이의 합',
        `전체에서 ${isPrism ? '두 밑면' : '밑면'}의 모서리를 빼면 옆면끼리 만나는 모서리가 남아요.\n${total} - ${side * baseEdges} = ${cm(edge * n)}예요.`,
      ],
      isPrism
        ? [
            '높이 구하기',
            `남은 모서리 ${n}개는 길이가 모두 높이와 같아요.\n높이는 ${edge * n} ÷ ${n} = ${cm(edge)}예요.`,
          ]
        : [
            '모서리 한 개의 길이 구하기',
            `남은 모서리 ${n}개는 길이가 모두 같아요.\n한 개는 ${edge * n} ÷ ${n} = ${cm(edge)}예요.`,
          ],
    ),
  };
}
