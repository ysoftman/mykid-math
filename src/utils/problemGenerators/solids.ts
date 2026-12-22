import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { josa, pickOne, randomInt, shuffle } from '../mathHelpers';

export type NetFace = 'top' | 'left' | 'front' | 'right' | 'back' | 'bottom';
export type NetSide = 'top' | 'right' | 'bottom' | 'left';
type NetEdge = [NetFace, NetSide];
type NetVisual = Extract<ProblemVisual, { kind: 'cuboid-net' }>;
type Size = NetVisual['size'];

// The net is a cross: left, front, right and back in a row, with top above and bottom below the front.
// The drawing, the problems and the lab all read these tables.
// Letters are given as a string in the order of NET_FACES.
export const NET_FACES: NetFace[] = ['top', 'left', 'front', 'right', 'back', 'bottom'];
export const NET_LETTERS = '가나다라마바';
export const NET_OPPOSITE: Record<NetFace, NetFace> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
  front: 'back',
  back: 'front',
};
export const NET_FOLDS: NetEdge[] = [
  ['front', 'top'],
  ['front', 'right'],
  ['front', 'bottom'],
  ['front', 'left'],
  ['back', 'left'],
];
// Pairs of cut sides that touch again when the net is folded
const NET_JOINS: [NetEdge, NetEdge][] = [
  [
    ['top', 'left'],
    ['left', 'top'],
  ],
  [
    ['top', 'right'],
    ['right', 'top'],
  ],
  [
    ['top', 'top'],
    ['back', 'top'],
  ],
  [
    ['bottom', 'left'],
    ['left', 'bottom'],
  ],
  [
    ['bottom', 'right'],
    ['right', 'bottom'],
  ],
  [
    ['bottom', 'bottom'],
    ['back', 'bottom'],
  ],
  [
    ['left', 'left'],
    ['back', 'right'],
  ],
];
// An edge shorter than this share of the longest is drawn at this share, so its face can still hold a letter
export const NET_MIN_RATIO = 0.4;

// Where each face lies in the net of a 가로 w, 세로 d, 높이 h box
export function netLayout([w, d, h]: Size): Record<
  NetFace,
  { x: number; y: number; width: number; height: number }
> {
  return {
    top: { x: d, y: 0, width: w, height: d },
    left: { x: 0, y: d, width: d, height: h },
    front: { x: d, y: d, width: w, height: h },
    right: { x: d + w, y: d, width: d, height: h },
    back: { x: d * 2 + w, y: d, width: w, height: h },
    bottom: { x: d, y: d + h, width: w, height: d },
  };
}

const PARTS = { 면: 6, 모서리: 12, 꼭짓점: 8 } as const;
type Part = keyof typeof PARTS;
const PART_MEANING: Record<Part, string> = {
  면: '선분으로 둘러싸인 부분',
  모서리: '면과 면이 만나는 선분',
  꼭짓점: '모서리와 모서리가 만나는 점',
};

const PARTS_EXPLANATION = {
  title: '1단계: 직육면체와 정육면체의 구성 요소',
  content: '면은 6개(위·아래·앞·뒤·왼쪽·오른쪽), 모서리는 12개, 꼭짓점은 8개예요.',
};

const NET_TYPES = [
  'net_parallel',
  'net_folds',
  'net_face',
  'net_perpendicular',
  'net_cuts',
  'net_side',
  'net_strip',
  'net_perimeter',
  'net_join',
  'net_cube_find',
] as const;
type NetType = (typeof NET_TYPES)[number];
const isNetType = (type: string): type is NetType => NET_TYPES.includes(type as NetType);

// Six squares joined side to side, one word per row. These 11 are all the nets of a cube, up to turning and flipping
const CUBE_NETS = [
  '#... #### #...',
  '#... #### .#..',
  '#... #### ..#.',
  '#... #### ...#',
  '.#.. #### .#..',
  '.#.. #### ..#.',
  '##.. .### .#..',
  '##.. .### ..#.',
  '##.. .### ...#',
  '##.. .##. ..##',
  '###.. ..###',
];
// Two of the squares land on the same face when these are folded
const NOT_CUBE_NETS = [
  '#..# ####',
  '#.#. ####',
  '#.# ### .#.',
  '.## ..# ###',
  '..#. ..#. ####',
  '...## ####.',
  '...#. #####',
  '..## ####',
  '.#. ### .##',
  '### ###',
];

// The [row, col] cells of a pattern, turned and flipped at random
function randomCells(pattern: string): [number, number][] {
  const rows = pattern.split(' ');
  const [turn, flipRows, flipCols] = [Math.random(), Math.random(), Math.random()].map(
    (n) => n < 0.5,
  );
  return rows.flatMap((row, r) =>
    [...row].flatMap((cell, c): [number, number][] => {
      if (cell !== '#') return [];
      const y = flipRows ? rows.length - 1 - r : r;
      const x = flipCols ? row.length - 1 - c : c;
      return [turn ? [x, y] : [y, x]];
    }),
  );
}

const EDGE_NAMES = ['가로', '세로', '높이'] as const;
// Which of 가로, 세로, 높이 (0, 1, 2) a face has along its top and bottom, then along its left and right
const FACE_EDGES: Record<NetFace, [number, number]> = {
  top: [0, 1],
  bottom: [0, 1],
  left: [1, 2],
  right: [1, 2],
  front: [0, 2],
  back: [0, 2],
};
const SIDE_NAMES: Record<NetSide, string> = {
  top: '위쪽 변',
  right: '오른쪽 변',
  bottom: '아래쪽 변',
  left: '왼쪽 변',
};
const edgeOf = ([face, side]: NetEdge) =>
  FACE_EDGES[face][side === 'top' || side === 'bottom' ? 0 : 1];
// The side that a cut side touches when the net is folded
function joined([face, side]: NetEdge): NetEdge {
  for (const [a, b] of NET_JOINS) {
    if (a[0] === face && a[1] === side) return b;
    if (b[0] === face && b[1] === side) return a;
  }
  throw new Error(`${face} ${side} is a fold, not a cut`);
}

// Three different edges, close enough in length for the net to be drawn to scale
function netSize(max: number): Size {
  const size: Size = [randomInt(2, max), randomInt(2, max), randomInt(2, max)];
  const fits = Math.min(...size) >= Math.max(...size) * NET_MIN_RATIO;
  return fits && new Set(size).size === 3 ? size : netSize(max);
}

function netProblem(
  type: NetType,
  solid: string,
  base: Pick<Problem, 'id' | 'topicId' | 'difficulty' | 'answerType'>,
): Problem {
  const { difficulty } = base;
  const isCube = solid === '정육면체';

  if (type === 'net_cube_find') {
    const hard = difficulty === 'hard';
    const [one, rest] = hard ? [NOT_CUBE_NETS, CUBE_NETS] : [CUBE_NETS, NOT_CUBE_NETS];
    const picked = pickOne(one);
    const patterns = shuffle([picked, ...shuffle(rest).slice(0, hard ? 3 : 2)]);
    const answer = patterns.indexOf(picked) + 1;
    return {
      ...base,
      subtopic: '정육면체의 전개도 찾기',
      question: hard
        ? '그림의 ①~④ 중에서 정육면체의 전개도가 아닌 것은 몇 번인가요?'
        : '그림의 ①~③ 중에서 정육면체의 전개도는 몇 번인가요?',
      visual: { kind: 'cube-nets', nets: patterns.map(randomCells) },
      hint: '정사각형 하나를 바닥에 놓고 나머지를 하나씩 세워 접는다고 생각해 보세요. 겹치는 면이 있으면 정육면체가 되지 않아요.',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 전개도인지 알아보는 방법',
          content:
            '접었을 때 정사각형 6개가 서로 겹치지 않고 면 6개가 되어야 정육면체의 전개도예요.',
        },
        {
          title: '2단계: 번호 고르기',
          content: hard
            ? `${answer}번은 접으면 겹치는 면이 있어서 정육면체가 되지 않아요. 나머지는 모두 정육면체의 전개도예요.`
            : `${answer}번은 접으면 겹치는 면 없이 정육면체가 돼요. 나머지는 접으면 겹치는 면이 있어요.`,
        },
      ],
    };
  }

  // Shuffled for every problem, so the parallel pairs cannot be learned by letter
  const letters = shuffle([...NET_LETTERS]).join('');
  const letterOf = (f: NetFace) => letters[NET_FACES.indexOf(f)];
  const byLetter = (faces: NetFace[]) =>
    [...faces].sort((f, g) => NET_LETTERS.indexOf(letterOf(f)) - NET_LETTERS.indexOf(letterOf(g)));
  const faceName = (f: NetFace) => `면 ${letterOf(f)}`;
  const faceList = (faces: NetFace[]) => `면 ${byLetter(faces).map(letterOf).join(', ')}`;
  const sideName = ([f, side]: NetEdge) => `${faceName(f)}의 ${SIDE_NAMES[side]}`;

  // Problems about faces and lines give no lengths, so either solid works
  const shape: NetVisual = { kind: 'cuboid-net', size: isCube ? [1, 1, 1] : netSize(8) };
  const face = pickOne(NET_FACES);
  const opposite = NET_OPPOSITE[face];

  if (type === 'net_parallel') {
    const others = shuffle(NET_FACES.filter((f) => f !== face && f !== opposite)).slice(0, 3);
    const choices = shuffle([opposite, ...others]);
    const asked = difficulty === 'easy' ? '평행한 면' : '만나지 않는 면';
    return {
      ...base,
      subtopic: '전개도에서 평행한 면',
      question: `${solid}의 전개도예요. 접었을 때 ${faceName(face)}와 ${asked}은 몇 번인가요?\n${choices
        .map((f, i) => `${'①②③④'[i]} ${faceName(f)}`)
        .join('\n')}`,
      visual: { ...shape, letters },
      hint: '옆으로 이어진 네 면은 한 칸 건너뛴 면끼리 마주 보고, 위와 아래에 붙은 두 면도 서로 마주 봐요.',
      correctAnswer: choices.indexOf(opposite) + 1,
      explanations: [
        {
          title: '1단계: 마주 보는 면 찾기',
          content: `전개도를 접으면 ${faceName(face)}와 ${faceName(opposite)}가 마주 봐요. 마주 보는 두 면은 서로 평행하고 만나지 않아요.`,
        },
        {
          title: '2단계: 번호 고르기',
          content: `${faceName(opposite)}를 고르면 되므로 답은 ${choices.indexOf(opposite) + 1}번이에요.`,
        },
      ],
    };
  }

  if (type === 'net_perpendicular') {
    if (difficulty !== 'hard') {
      const rest = NET_FACES.filter((f) => f !== face && f !== opposite);
      return {
        ...base,
        subtopic: '전개도에서 수직인 면',
        question: `${solid}의 전개도예요. 접었을 때 ${faceName(face)}와 수직인 면은 모두 몇 개인가요?`,
        visual: { ...shape, letters },
        hint: '먼저 그 면과 평행한 면을 찾아요. 평행하지 않은 나머지 면은 모두 그 면과 수직으로 만나요.',
        correctAnswer: rest.length,
        explanations: [
          {
            title: '1단계: 평행한 면 찾기',
            content: `전개도를 접으면 ${faceName(face)}와 ${faceName(opposite)}가 마주 보므로 서로 평행해요.`,
          },
          {
            title: '2단계: 수직인 면 세기',
            content: `나머지 ${faceList(rest)}가 ${faceName(face)}와 수직이므로 모두 ${rest.length}개예요.`,
          },
        ],
      };
    }
    const second =
      Math.random() < 0.4
        ? opposite
        : pickOne(NET_FACES.filter((f) => f !== face && f !== opposite));
    const pair = byLetter([face, second]);
    const both = NET_FACES.filter((f) => !pair.includes(f) && !pair.includes(NET_OPPOSITE[f]));
    return {
      ...base,
      subtopic: '전개도에서 두 면에 모두 수직인 면',
      question: `${solid}의 전개도예요. 접었을 때 ${faceName(pair[0])}와도 수직이고 ${faceName(pair[1])}와도 수직인 면은 모두 몇 개인가요?`,
      visual: { ...shape, letters },
      hint: '두 면과 각각 평행한 면을 먼저 찾아요. 두 면과, 그 면에 평행한 면을 빼고 남은 면을 세어 보세요.',
      correctAnswer: both.length,
      explanations: [
        {
          title: '1단계: 평행한 면 찾기',
          content:
            second === opposite
              ? `전개도를 접으면 ${faceName(pair[0])}와 ${faceName(pair[1])}는 마주 보므로 서로 평행해요. 그래서 한 면과 수직인 면은 다른 면과도 수직이에요.`
              : `전개도를 접으면 ${pair.map((f) => `${faceName(f)}와 ${faceName(NET_OPPOSITE[f])}`).join(', ')}가 마주 보므로 서로 평행해요.`,
        },
        {
          title: '2단계: 남은 면 세기',
          content: `남은 ${faceList(both)}가 두 면에 모두 수직이므로 ${both.length}개예요.`,
        },
      ],
    };
  }

  if (type === 'net_folds') {
    return {
      ...base,
      subtopic: '전개도의 접는 선',
      question: pickOne([
        `${solid}의 전개도예요. 점선으로 그린 접는 선은 모두 몇 개인가요?`,
        `그림의 전개도로 ${solid}를 만들려고 해요. 접어야 하는 선은 모두 몇 개인가요?`,
      ]),
      visual: shape,
      hint: '전개도에서 접는 선은 점선, 자르는 선은 실선이에요. 면과 면이 이어진 곳을 빠짐없이 세어 보세요.',
      correctAnswer: NET_FOLDS.length,
      explanations: [
        {
          title: '1단계: 접는 선 찾기',
          content: '전개도에서 면과 면이 이어진 곳의 점선이 접는 선이에요.',
        },
        {
          title: '2단계: 세기',
          content: `옆으로 이어진 네 면 사이에 3개, 위와 아래에 붙은 면에 1개씩 있으므로 모두 ${NET_FOLDS.length}개예요.`,
        },
      ],
    };
  }

  if (type === 'net_cuts') {
    return {
      ...base,
      subtopic: '전개도를 만들 때 자른 모서리',
      question: `${solid} 모양 상자의 모서리를 잘라 펼쳤더니 그림과 같은 전개도가 되었어요. 자른 모서리는 모두 몇 개인가요?`,
      visual: shape,
      hint: `${solid}의 모서리는 12개예요. 접는 선(점선)은 자르지 않고 남은 모서리예요.`,
      correctAnswer: NET_JOINS.length,
      explanations: [
        {
          title: '1단계: 자르지 않은 모서리 세기',
          content: `접는 선(점선) ${NET_FOLDS.length}개는 자르지 않고 남은 모서리예요.`,
        },
        {
          title: '2단계: 자른 모서리 구하기',
          content: `모서리 12개 중에서 남은 모서리를 빼면 12 - ${NET_FOLDS.length} = ${NET_JOINS.length}개예요.`,
        },
      ],
    };
  }

  if (type === 'net_join') {
    const edge = pickOne(NET_JOINS.flat());
    const partner = joined(edge);
    const others = shuffle(NET_FACES.filter((f) => f !== edge[0] && f !== partner[0])).slice(0, 3);
    const choices = shuffle([partner[0], ...others]);
    const answer = choices.indexOf(partner[0]) + 1;
    return {
      ...base,
      subtopic: '전개도를 접었을 때 맞닿는 변',
      question: `${solid}의 전개도예요. 접었을 때 ${faceName(edge[0])}의 색칠한 변과 맞닿는 변이 있는 면은 몇 번인가요?\n${choices
        .map((f, i) => `${'①②③④'[i]} ${faceName(f)}`)
        .join('\n')}`,
      visual: { ...shape, letters, mark: { face: edge[0], side: edge[1] } },
      hint: '접는 선이 가장 많은 가운데 면을 바닥에 놓고 나머지 면을 하나씩 세워 접는다고 생각해 보세요. 색칠한 변이 어느 면의 변과 맞닿을까요?',
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 맞닿는 변 찾기',
          content: `전개도를 접으면 ${sideName(edge)}과 ${sideName(partner)}이 맞닿아 한 모서리가 돼요.`,
        },
        {
          title: '2단계: 번호 고르기',
          content: `맞닿는 변이 ${faceName(partner[0])}에 있으므로 답은 ${answer}번이에요.`,
        },
      ],
    };
  }

  if (type === 'net_perimeter' && difficulty !== 'hard') {
    const edge = randomInt(2, 10);
    return {
      ...base,
      subtopic: '정육면체 전개도의 둘레',
      question: `한 모서리가 ${edge}cm인 정육면체의 전개도예요. 이 전개도의 둘레는 몇 cm인가요?`,
      visual: { kind: 'cuboid-net', size: [1, 1, 1], labels: { width: `${edge}cm` } },
      hint: '전개도의 둘레를 따라가며 정사각형의 변이 몇 개인지 세어 보세요. 접는 선(점선)은 둘레가 아니에요.',
      correctAnswer: edge * 14,
      explanations: [
        {
          title: '1단계: 둘레에 있는 변의 수',
          content: `전개도의 둘레에는 길이가 ${edge}cm인 변이 14개 있어요.`,
        },
        { title: '2단계: 둘레 구하기', content: `${edge} × 14 = ${edge * 14}cm` },
      ],
    };
  }

  const size = netSize(type === 'net_strip' ? 9 : type === 'net_side' ? 8 : 6);
  const [a, b, c] = size;
  const given = `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의 전개도예요.`;
  const visual: NetVisual = {
    kind: 'cuboid-net',
    size,
    labels: { width: `${a}cm`, depth: `${b}cm`, height: `${c}cm` },
  };

  if (type === 'net_face') {
    const [p, q] = FACE_EDGES[face];
    const around = Math.random() < 0.5;
    const answer = around ? (size[p] + size[q]) * 2 : size[p] * size[q];
    return {
      ...base,
      subtopic: '전개도에서 한 면의 둘레와 넓이',
      question: `${given} ${faceName(face)}의 ${around ? '둘레는 몇 cm' : '넓이는 몇 cm²'}인가요?`,
      visual: { ...visual, letters },
      hint: `먼저 그 면의 두 변이 가로, 세로, 높이 중 어느 것인지 찾아보세요. 그다음 직사각형의 ${around ? '둘레를' : '넓이를'} 구해요.`,
      correctAnswer: answer,
      explanations: [
        {
          title: '1단계: 면의 변의 길이 찾기',
          content: `${faceName(face)}는 ${EDGE_NAMES[p]} ${size[p]}cm와 ${EDGE_NAMES[q]} ${size[q]}cm를 두 변으로 하는 직사각형이에요.`,
        },
        {
          title: '2단계: 계산하기',
          content: around
            ? `(${size[p]} + ${size[q]}) × 2 = ${size[p] + size[q]} × 2 = ${answer}cm`
            : `${size[p]} × ${size[q]} = ${answer}cm²`,
        },
      ],
    };
  }

  if (type === 'net_side') {
    // Sides in the row that meet a side elsewhere, away from the length labels
    const edge = pickOne<NetEdge>([
      ['left', 'bottom'],
      ['right', 'top'],
      ['right', 'bottom'],
      ['back', 'top'],
      ['back', 'bottom'],
      ['back', 'right'],
    ]);
    const partner = joined(edge);
    const asked = edgeOf(edge);
    return {
      ...base,
      subtopic: '전개도에서 변의 길이',
      question: `${given} ?로 표시한 변의 길이는 몇 cm인가요?`,
      visual: { ...visual, letters, mark: { face: edge[0], side: edge[1], text: '?' } },
      hint: '전개도를 접었을 때 ?로 표시한 변과 맞닿는 변을 찾아보세요. 맞닿는 두 변은 길이가 같아요.',
      correctAnswer: size[asked],
      explanations: [
        {
          title: '1단계: 맞닿는 변 찾기',
          content: `전개도를 접으면 ${sideName(edge)}과 ${sideName(partner)}이 맞닿아 한 모서리가 돼요.`,
        },
        {
          title: '2단계: 길이 구하기',
          content: `이 모서리는 직육면체의 ${EDGE_NAMES[asked]}이므로 ${size[asked]}cm예요.`,
        },
      ],
    };
  }

  if (type === 'net_strip') {
    const long = (a + b) * 2;
    const row = '옆으로 이어진 네 면을 합친 큰 직사각형';
    if (difficulty !== 'hard') {
      return {
        ...base,
        subtopic: '전개도에서 이어진 네 면의 길이',
        question: `${given} ${row}의 긴 변은 몇 cm인가요?`,
        visual,
        hint: '긴 변에는 네 면의 변이 나란히 놓여 있어요. 각각 가로, 세로, 높이 중 어느 것인지 찾아 더해요.',
        correctAnswer: long,
        explanations: [
          {
            title: '1단계: 긴 변에 놓인 변 찾기',
            content: '긴 변에는 왼쪽부터 차례로 세로, 가로, 세로, 가로가 놓여요.',
          },
          {
            title: '2단계: 길이 구하기',
            content: `(${a} + ${b}) × 2 = ${a + b} × 2 = ${long}cm`,
          },
        ],
      };
    }
    const [known, unknown] = pickOne([
      [0, 1],
      [1, 0],
    ]);
    const text = (i: number) => (i === known ? `${size[i]}cm` : '?');
    return {
      ...base,
      subtopic: '전개도로 가로·세로 구하기',
      question: `직육면체의 전개도에서 ${row}의 긴 변이 ${long}cm예요. 직육면체의 ${EDGE_NAMES[known]}가 ${size[known]}cm일 때 ${EDGE_NAMES[unknown]}는 몇 cm인가요?`,
      visual: { ...visual, labels: { width: text(0), depth: text(1) } },
      hint: '큰 직사각형의 긴 변에는 가로와 세로가 각각 2개씩 놓여 있어요.',
      correctAnswer: size[unknown],
      explanations: [
        {
          title: '1단계: 가로 + 세로 구하기',
          content: `긴 변에는 가로와 세로가 2개씩 있으므로 가로 + 세로는 ${long} ÷ 2 = ${a + b}cm예요.`,
        },
        {
          title: `2단계: ${EDGE_NAMES[unknown]} 구하기`,
          content: `${a + b} - ${size[known]} = ${size[unknown]}cm`,
        },
      ],
    };
  }

  const perimeter = a * 4 + b * 8 + c * 2;
  return {
    ...base,
    subtopic: '직육면체 전개도의 둘레',
    question: `${given} 이 전개도의 둘레는 몇 cm인가요?`,
    visual,
    hint: '전개도의 둘레를 따라가며 가로, 세로, 높이가 각각 몇 개인지 세어 보세요. 접는 선(점선)은 둘레가 아니에요.',
    correctAnswer: perimeter,
    explanations: [
      {
        title: '1단계: 둘레에 있는 변의 수',
        content: '전개도의 둘레에는 가로가 4개, 세로가 8개, 높이가 2개 있어요.',
      },
      {
        title: '2단계: 둘레 구하기',
        content: `${a} × 4 + ${b} × 8 + ${c} × 2 = ${a * 4} + ${b * 8} + ${c * 2} = ${perimeter}cm`,
      },
    ],
  };
}

export function generateSolidsProblem(difficulty: Difficulty): Problem {
  const id = `sol_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne(
    difficulty === 'easy'
      ? [
          'parts_count',
          'cube_edge_sum',
          'cuboid_edge_sum',
          'net_squares',
          'equal_edges',
          'parallel',
          'sketch',
          'net_parallel',
          'net_folds',
          'net_face',
        ]
      : difficulty === 'medium'
        ? [
            'parts_count',
            'cube_edge_sum',
            'cuboid_edge_sum',
            'perpendicular',
            'vertex_meet',
            'parallel',
            'sketch',
            'net_parallel',
            'net_perpendicular',
            'net_cube_find',
            'net_cuts',
            'net_side',
            'net_strip',
            'net_perimeter',
          ]
        : [
            'cuboid_edge_sum',
            'cube_edge_from_sum',
            'cuboid_height_from_sum',
            'parts_total',
            'vertex_meet',
            'perpendicular',
            'net_perpendicular',
            'net_cube_find',
            'net_join',
            'net_strip',
            'net_perimeter',
          ],
  );
  const solid = pickOne(['정육면체', '직육면체']);
  const base = { id, topicId: 'solids' as const, difficulty, answerType: 'number' as const };
  const sketch: Extract<ProblemVisual, { kind: 'cuboid' }> = {
    kind: 'cuboid',
    size: solid === '정육면체' ? [1, 1, 1] : [5, 3, 4],
  };

  if (type === 'parts_count') {
    const part = pickOne(Object.keys(PARTS) as Part[]);
    const count = PARTS[part];
    return {
      ...base,
      subtopic: '면·모서리·꼭짓점의 수',
      question: pickOne([
        `${solid}의 ${josa(part, '은')} 모두 몇 개인가요?`,
        `${solid}에서 ${part}의 수를 세어 보세요. 모두 몇 개인가요?`,
        `${solid} 모양 상자가 있어요. 이 상자의 ${josa(part, '은')} 몇 개인가요?`,
      ]),
      visual: sketch,
      hint: `${josa(part, '은')} ${PART_MEANING[part]}이에요. 보이지 않는 뒤쪽까지 빠짐없이 세어 보세요.`,
      correctAnswer: count,
      explanations: [
        PARTS_EXPLANATION,
        {
          title: `2단계: ${part} 세기`,
          content: `${solid}의 ${josa(part, '은')} ${count}개예요. 직육면체와 정육면체는 모양만 다를 뿐 ${part}의 수는 같아요.`,
        },
      ],
    };
  }

  if (type === 'cube_edge_sum') {
    const edge = randomInt(2, difficulty === 'easy' ? 6 : 10);
    const sum = edge * 12;
    return {
      ...base,
      subtopic: '정육면체의 모서리 길이의 합',
      question: pickOne([
        `한 모서리의 길이가 ${edge}cm인 정육면체의 모든 모서리 길이의 합은 몇 cm인가요?`,
        `철사로 한 모서리가 ${edge}cm인 정육면체 모양의 뼈대를 만들려고 해요. 철사는 모두 몇 cm 필요한가요?`,
      ]),
      visual: { kind: 'cuboid', size: [1, 1, 1], labels: { width: `${edge}cm` } },
      hint: '정육면체는 길이가 같은 모서리가 12개예요. 한 모서리의 길이에 12를 곱해요.',
      correctAnswer: sum,
      explanations: [
        {
          title: '1단계: 모서리의 수',
          content: '정육면체의 모서리는 12개이고 길이가 모두 같아요.',
        },
        { title: '2단계: 합 구하기', content: `${edge} × 12 = ${sum}cm` },
      ],
    };
  }

  if (type === 'cube_edge_from_sum') {
    const edge = randomInt(2, 10);
    const sum = edge * 12;
    return {
      ...base,
      subtopic: '정육면체의 한 모서리 길이',
      question: `모든 모서리 길이의 합이 ${sum}cm인 정육면체가 있어요. 한 모서리의 길이는 몇 cm인가요?`,
      visual: { kind: 'cuboid', size: [1, 1, 1], labels: { width: '?' } },
      hint: '정육면체의 모서리는 12개이고 길이가 모두 같으니, 합을 12로 나눠요.',
      correctAnswer: edge,
      explanations: [
        {
          title: '1단계: 모서리의 수',
          content: '정육면체는 길이가 같은 모서리 12개로 이루어져 있어요.',
        },
        { title: '2단계: 나누기', content: `${sum} ÷ 12 = ${edge}cm` },
      ],
    };
  }

  if (type === 'cuboid_edge_sum' || type === 'cuboid_height_from_sum') {
    const max = difficulty === 'easy' ? 5 : 10;
    const pick = () => [randomInt(2, max), randomInt(2, max), randomInt(2, max)];
    let [a, b, c] = pick();
    // Three equal edges would make a cube
    while (a === b && b === c) [a, b, c] = pick();
    const sum = (a + b + c) * 4;
    if (type === 'cuboid_edge_sum') {
      return {
        ...base,
        subtopic: '직육면체의 모서리 길이의 합',
        question: `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 직육면체의 모든 모서리 길이의 합은 몇 cm인가요?`,
        visual: {
          kind: 'cuboid',
          size: [a, b, c],
          labels: { width: `${a}cm`, depth: `${b}cm`, height: `${c}cm` },
        },
        hint: '직육면체는 가로, 세로, 높이 모서리가 각각 4개씩 있어요. (가로 + 세로 + 높이) × 4',
        correctAnswer: sum,
        explanations: [
          {
            title: '1단계: 길이가 같은 모서리 묶기',
            content: `가로 ${a}cm 모서리 4개, 세로 ${b}cm 모서리 4개, 높이 ${c}cm 모서리 4개가 있어요.`,
          },
          {
            title: '2단계: 합 구하기',
            content: `(${a} + ${b} + ${c}) × 4 = ${a + b + c} × 4 = ${sum}cm`,
          },
        ],
      };
    }
    return {
      ...base,
      subtopic: '직육면체의 높이 구하기',
      question: `가로 ${a}cm, 세로 ${b}cm인 직육면체의 모든 모서리 길이의 합이 ${sum}cm예요. 높이는 몇 cm인가요?`,
      visual: {
        kind: 'cuboid',
        size: [a, b, c],
        labels: { width: `${a}cm`, depth: `${b}cm`, height: '?' },
      },
      hint: '모든 모서리 길이의 합을 4로 나누면 가로 + 세로 + 높이가 돼요.',
      correctAnswer: c,
      explanations: [
        {
          title: '1단계: 가로 + 세로 + 높이 구하기',
          content: `${sum} ÷ 4 = ${a + b + c}cm`,
        },
        {
          title: '2단계: 높이 구하기',
          content: `${a + b + c} - ${a} - ${b} = ${c}cm`,
        },
      ],
    };
  }

  if (isNetType(type)) return netProblem(type, solid, base);

  if (type === 'net_squares') {
    return {
      ...base,
      subtopic: '정육면체의 전개도',
      question: pickOne([
        '정육면체의 전개도를 그리려면 정사각형이 모두 몇 개 필요한가요?',
        '정육면체 전개도는 크기가 같은 정사각형 몇 개로 이루어져 있나요?',
      ]),
      visual: { kind: 'cuboid', size: [1, 1, 1] },
      hint: '전개도는 입체도형을 펼쳐 놓은 그림이에요. 면의 수만큼 정사각형이 필요해요.',
      correctAnswer: 6,
      explanations: [
        {
          title: '1단계: 면의 수',
          content: '정육면체는 면이 6개이고, 모두 크기가 같은 정사각형이에요.',
        },
        {
          title: '2단계: 전개도',
          content: '전개도를 접으면 면 6개가 되므로 정사각형 6개가 필요해요.',
        },
      ],
    };
  }

  if (type === 'equal_edges') {
    return {
      ...base,
      subtopic: '길이가 같은 모서리',
      question: pickOne([
        '가로, 세로, 높이가 모두 다른 직육면체에서 길이가 같은 모서리는 몇 개씩 있나요?',
        '가로, 세로, 높이가 모두 다른 직육면체의 모서리 12개를 길이가 같은 것끼리 묶으면 한 묶음에 몇 개씩인가요?',
      ]),
      visual: {
        kind: 'cuboid',
        size: [5, 3, 4],
        labels: { width: '가로', depth: '세로', height: '높이' },
      },
      hint: '가로, 세로, 높이가 모두 다르면 모서리의 길이는 세 가지예요. 12개를 세 가지로 나눠 보세요.',
      correctAnswer: 4,
      explanations: [
        {
          title: '1단계: 모서리의 종류',
          content: '가로, 세로, 높이가 모두 다르므로 모서리는 가로, 세로, 높이 3종류로 나뉘어요.',
        },
        {
          title: '2단계: 나누기',
          content: '모서리 12개를 3종류로 나누면 12 ÷ 3 = 4이므로 4개씩 길이가 같아요.',
        },
      ],
    };
  }

  if (type === 'parallel') {
    const askPairs = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '평행한 면',
      question: askPairs
        ? `${solid}에서 서로 평행한 면은 모두 몇 쌍인가요?`
        : `${solid}에서 색칠한 면과 평행한 면은 몇 개인가요?`,
      visual: askPairs ? sketch : { ...sketch, highlight: 'top' },
      hint: '마주 보는 면끼리 평행해요. 위와 아래, 앞과 뒤, 왼쪽과 오른쪽을 생각해 보세요.',
      correctAnswer: askPairs ? 3 : 1,
      explanations: [
        {
          title: '1단계: 마주 보는 면 찾기',
          content: '위·아래, 앞·뒤, 왼쪽·오른쪽처럼 마주 보는 면은 서로 평행해요.',
        },
        {
          title: '2단계: 세기',
          content: askPairs
            ? '평행한 면은 모두 3쌍이에요.'
            : '한 면과 마주 보는 면은 1개뿐이므로 평행한 면은 1개예요.',
        },
      ],
    };
  }

  if (type === 'perpendicular') {
    return {
      ...base,
      subtopic: '수직인 면',
      ...pickOne([
        {
          question: `${solid}에서 색칠한 면과 수직인 면은 모두 몇 개인가요?`,
          visual: { ...sketch, highlight: 'top' as const },
        },
        {
          question: `${solid}의 밑면(색칠한 면)과 수직으로 만나는 면은 몇 개인가요?`,
          visual: { ...sketch, highlight: 'bottom' as const },
        },
      ]),
      hint: '그 면과 마주 보는 면은 평행해요. 평행하지 않은 나머지 면은 그 면과 어떻게 만나는지 생각해 보세요.',
      correctAnswer: 4,
      explanations: [
        {
          title: '1단계: 평행한 면 빼기',
          content: '면 6개 중에서 그 면 1개와 마주 보는 평행한 면 1개를 빼면 6 - 2 = 4개가 남아요.',
        },
        { title: '2단계: 수직인 면', content: '남은 4개의 면은 모두 그 면과 수직으로 만나요.' },
      ],
    };
  }

  if (type === 'sketch') {
    const part = pickOne(Object.keys(PARTS) as Part[]);
    const visible = Math.random() < 0.5;
    // Seen from the front, a sketch shows 3 faces, 9 edges (solid lines) and 7 vertices
    const shown = { 면: 3, 모서리: 9, 꼭짓점: 7 }[part];
    const count = visible ? shown : PARTS[part] - shown;
    return {
      ...base,
      subtopic: '직육면체의 겨냥도',
      question: `${solid}의 겨냥도에서 ${visible ? '보이는' : '보이지 않는'} ${josa(part, '은')} 몇 개인가요?`,
      visual: sketch,
      hint: '겨냥도는 보이는 모서리를 실선으로, 보이지 않는 모서리를 점선으로 그려요. 상자를 앞에서 비스듬히 본 모습을 떠올려 보세요.',
      correctAnswer: count,
      explanations: [
        {
          title: '1단계: 겨냥도에서 보이는 부분',
          content:
            '겨냥도에서는 면 3개, 모서리 9개, 꼭짓점 7개가 보이고, 나머지는 뒤쪽에 가려져 보이지 않아요.',
        },
        {
          title: `2단계: ${part} 세기`,
          content: visible
            ? `보이는 ${josa(part, '은')} ${count}개예요.`
            : `${part} ${PARTS[part]}개 중에서 보이는 ${shown}개를 빼면 ${PARTS[part]} - ${shown} = ${count}개가 보이지 않아요.`,
        },
      ],
    };
  }

  if (type === 'vertex_meet') {
    const part = pickOne<Part>(['모서리', '면']);
    return {
      ...base,
      subtopic: '한 꼭짓점에서 만나는 모서리와 면',
      question: `${solid}의 한 꼭짓점(점 찍은 곳)에서 만나는 ${josa(part, '은')} 몇 개인가요?`,
      visual: { ...sketch, highlight: 'vertex' },
      hint:
        part === '면'
          ? '상자의 한 귀퉁이를 떠올려 보세요. 그 귀퉁이에 모인 면이 몇 개인지 세어요.'
          : '상자의 한 귀퉁이를 떠올려 보세요. 그 귀퉁이에서 뻗어 나가는 모서리가 몇 개인지 세어요.',
      correctAnswer: 3,
      explanations: [
        {
          title: '1단계: 꼭짓점 살펴보기',
          content:
            part === '면'
              ? '한 꼭짓점에서는 위(또는 아래) 면, 앞(또는 뒤) 면, 왼쪽(또는 오른쪽) 면이 하나씩 만나요.'
              : '한 꼭짓점에서는 가로, 세로, 높이 방향의 모서리가 하나씩 만나요.',
        },
        {
          title: '2단계: 세기',
          content: `한 꼭짓점에서 만나는 ${josa(part, '은')} 3개예요.`,
        },
      ],
    };
  }

  const kind = pickOne(['all', 'faces_vertices', 'edges_minus_faces']);
  const answer = kind === 'all' ? 26 : kind === 'faces_vertices' ? 14 : 6;
  return {
    ...base,
    subtopic: '구성 요소의 수 계산',
    question:
      kind === 'all'
        ? `${solid}의 면, 모서리, 꼭짓점의 수를 모두 더하면 얼마인가요?`
        : kind === 'faces_vertices'
          ? `${solid}의 면의 수와 꼭짓점의 수를 더하면 얼마인가요?`
          : `${solid}의 모서리의 수는 면의 수보다 몇 개 더 많나요?`,
    visual: sketch,
    hint: '면 6개, 모서리 12개, 꼭짓점 8개를 떠올려 계산해요.',
    correctAnswer: answer,
    explanations: [
      PARTS_EXPLANATION,
      {
        title: '2단계: 계산하기',
        content:
          kind === 'all'
            ? `6 + 12 + 8 = ${josa(26, '이')} 돼요.`
            : kind === 'faces_vertices'
              ? `6 + 8 = ${josa(14, '이')} 돼요.`
              : `12 - 6 = ${josa(6, '이')} 돼요.`,
      },
    ],
  };
}
