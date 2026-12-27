import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { josa, pickOne, randomInt, shuffle, steps } from '../mathHelpers';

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

// A way to count each part without missing one, and the sum it leads to
const PART_COUNTING: Record<Part, [how: string, sum: string]> = {
  면: ['위와 아래에 2개, 옆으로 빙 둘러 4개가 있어요.', '2 + 4 = 6'],
  모서리: [
    '윗면 둘레에 4개, 아랫면 둘레에 4개가 있어요.\n위와 아래를 잇는 모서리도 4개 있어요.',
    '4 + 4 + 4 = 12',
  ],
  꼭짓점: ['윗면의 귀퉁이에 4개, 아랫면의 귀퉁이에 4개가 있어요.', '4 + 4 = 8'],
};

// What the solid and dashed lines of a sketch tell about each part
const SKETCH_HINT: Record<Part, string> = {
  면: '겨냥도에서 보이지 않는 모서리는 점선으로 그려요. 변이 모두 실선인 면이 보이는 면이에요.',
  모서리:
    '겨냥도에서 보이는 모서리는 실선으로, 보이지 않는 모서리는 점선으로 그려요. 실선과 점선을 따로 세어 보세요.',
  꼭짓점:
    '겨냥도에서 보이지 않는 모서리는 점선으로 그려요. 점선끼리 만나는 곳이 보이지 않는 꼭짓점이에요.',
};
// How to count the parts in sight and out of sight on the sketch: [보이는, 보이지 않는]
const SKETCH_COUNTING: Record<Part, [string, string]> = {
  면: [
    '변이 모두 실선인 면은 앞, 위, 오른쪽 면이에요.\n그래서 보이는 면은 3개예요.',
    '점선이 있는 면은 뒤, 아래, 왼쪽 면이에요.\n그래서 보이지 않는 면은 3개예요.',
  ],
  모서리: [
    '실선을 세면 9개예요.\n그래서 보이는 모서리는 9개예요.',
    '점선을 세면 3개예요.\n그래서 보이지 않는 모서리는 3개예요.',
  ],
  꼭짓점: [
    '점선 3개가 만나는 뒤쪽 꼭짓점 1개만 보이지 않아요.\n8 - 1 = 7이니까 보이는 꼭짓점은 7개예요.',
    '점선 3개가 만나는 뒤쪽 꼭짓점은 보이지 않아요.\n나머지는 모두 보이니까 보이지 않는 꼭짓점은 1개예요.',
  ],
};

// "7 × 12 = 7 × 10 + 7 × 2 = 70 + 14 = 84": a product past the times table, split at the tens to do in the head
const times = (a: number, b: number) => {
  const [big, small] = a > b ? [a, b] : [b, a];
  const [tens, ones] = [Math.floor(big / 10) * 10, big % 10];
  if (small >= 10 || tens === 0 || ones === 0) return `${a} × ${b} = ${a * b}`;
  const part = (n: number) => (a > b ? `${n} × ${small}` : `${small} × ${n}`);
  return `${a} × ${b} = ${part(tens)} + ${part(ones)} = ${tens * small} + ${ones * small} = ${a * b}`;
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
      explanations: steps(
        [
          '전개도인지 알아보는 방법',
          '접었을 때 정사각형 6개가 겹치지 않고 면 6개가 되어야 해요.\n두 개가 같은 자리에 겹치면 한 면이 비어서 정육면체가 안 돼요.',
        ],
        [
          '번호 고르기',
          hard
            ? `${answer}번은 접으면 겹치는 면이 있어서 정육면체가 안 돼요.\n나머지는 모두 정육면체의 전개도예요.`
            : `${answer}번은 접으면 겹치는 면 없이 정육면체가 돼요.\n나머지는 접으면 겹치는 면이 있어요.`,
        ],
      ),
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
  // How two cut sides find each other, by where they lie in the cross: at a corner of the middle face,
  // at both ends of the row, or between the row and the face that closes it like a lid
  const howTheyMeet = (edge: NetEdge, partner: NetEdge) => {
    const pair = `${sideName(edge)}과 ${sideName(partner)}`;
    const faces = [edge[0], partner[0]];
    if (!faces.includes('back'))
      return `${pair}은 한 점에서 만나 벌어져 있어요.\n접으면 벌어진 틈이 닫히면서 두 변이 맞닿아 한 모서리가 돼요.`;
    if (faces.includes('left'))
      return `옆으로 이어진 네 면을 빙 둘러 세우면 양쪽 끝이 만나요.\n그래서 ${pair}이 맞닿아 한 모서리가 돼요.`;
    return `옆으로 이어진 네 면을 빙 둘러 세우고, 위와 아래의 면을 뚜껑처럼 덮어요.\n그러면 ${pair}이 맞닿아 한 모서리가 돼요.`;
  };

  // Problems about faces and lines give no lengths, so either solid works
  const shape: NetVisual = { kind: 'cuboid-net', size: isCube ? [1, 1, 1] : netSize(8) };
  const face = pickOne(NET_FACES);
  const opposite = NET_OPPOSITE[face];

  if (type === 'net_parallel') {
    const others = shuffle(NET_FACES.filter((f) => f !== face && f !== opposite)).slice(0, 3);
    const choices = shuffle([opposite, ...others]);
    const asked = difficulty === 'easy' ? '평행한 면' : '만나지 않는 면';
    const inRow = face !== 'top' && face !== 'bottom';
    const answer = choices.indexOf(opposite) + 1;
    return {
      ...base,
      subtopic: '전개도에서 평행한 면',
      question: `${solid}의 전개도예요. 접었을 때 ${faceName(face)}와 ${asked}은 몇 번인가요?\n${choices
        .map((f, i) => `${'①②③④'[i]} ${faceName(f)}`)
        .join('\n')}`,
      visual: { ...shape, letters },
      hint: `접었을 때 마주 보는 두 면은 ${difficulty === 'easy' ? '서로 평행해요' : '서로 만나지 않아요'}. 옆으로 이어진 네 면은 한 칸 건너뛴 면끼리 마주 보고, 위와 아래에 붙은 두 면도 서로 마주 봐요.`,
      correctAnswer: answer,
      explanations: steps(
        [
          '마주 보는 면 찾기',
          `${faceName(face)}와 ${faceName(opposite)}는 ${inRow ? '옆으로 이어진 네 면에서 한 칸 건너뛴 면' : '위와 아래에 따로 붙은 면'}이에요.\n접으면 서로 마주 봐요.`,
        ],
        [
          '번호 고르기',
          `마주 보는 두 면은 서로 평행하고 만나지 않아요.\n${faceName(opposite)}를 고르면 되니까 답은 ${answer}번이에요.`,
        ],
      ),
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
        explanations: steps(
          [
            '평행한 면 찾기',
            `전개도를 접으면 ${faceName(face)}와 ${faceName(opposite)}가 마주 봐요.\n마주 보는 두 면은 서로 평행해요.`,
          ],
          [
            '수직인 면 세기',
            `나머지 ${faceList(rest)}가 ${faceName(face)}와 수직으로 만나요.\n모두 ${rest.length}개예요.`,
          ],
        ),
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
      explanations: steps(
        [
          '평행한 면 찾기',
          second === opposite
            ? `전개도를 접으면 ${faceName(pair[0])}와 ${faceName(pair[1])}는 서로 마주 봐요.\n마주 보는 두 면은 평행해서, 한 면과 수직인 면은 다른 면과도 수직이에요.`
            : `전개도를 접으면 ${pair.map((f) => `${faceName(f)}와 ${faceName(NET_OPPOSITE[f])}`).join(', ')}가 서로 마주 봐요.\n마주 보는 두 면은 평행해서 수직이 될 수 없어요.`,
        ],
        [
          '수직이 아닌 면 빼기',
          second === opposite
            ? '물어본 두 면은 서로 평행해서 답이 아니에요.\n면 6개에서 2개를 빼면 6 - 2 = 4개가 남아요.'
            : '물어본 두 면과, 그 면에 평행한 두 면은 답이 아니에요.\n면 6개에서 4개를 빼면 6 - 4 = 2개가 남아요.',
        ],
        [
          '남은 면 세기',
          `남은 ${faceList(both)}가 두 면에 모두 수직이에요.\n그래서 ${both.length}개예요.`,
        ],
      ),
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
      explanations: steps(
        ['접는 선 찾기', '전개도에서 면과 면이 이어진 곳의 점선이 접는 선이에요.'],
        [
          '세기',
          `옆으로 이어진 네 면 사이에 3개, 위와 아래에 붙은 면에 1개씩 있어요.\n3 + 1 + 1 = ${NET_FOLDS.length}개예요.`,
        ],
      ),
    };
  }

  if (type === 'net_cuts') {
    return {
      ...base,
      subtopic: '전개도를 만들 때 자른 모서리',
      question: `${solid} 모양 상자의 모서리를 잘라 펼쳤더니 그림과 같은 전개도가 되었어요. 자른 모서리는 모두 몇 개인가요?`,
      visual: shape,
      hint: `${solid}의 모서리가 모두 몇 개인지 떠올려 보세요. 접는 선(점선)은 자르지 않고 남긴 모서리예요.`,
      correctAnswer: NET_JOINS.length,
      explanations: steps(
        [
          '자르지 않은 모서리 세기',
          `접는 선(점선) ${NET_FOLDS.length}개는 자르지 않고 남긴 모서리예요.`,
        ],
        [
          '자른 모서리 구하기',
          `${solid}의 모서리는 12개예요. 여기서 남긴 모서리를 빼요.\n12 - ${NET_FOLDS.length} = ${NET_JOINS.length}개를 잘랐어요.`,
        ],
      ),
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
      question: `${solid}의 전개도예요. 접었을 때 ${faceName(edge[0])}의 색칠한 변과 맞닿아 한 모서리가 되는 변이 있는 면은 몇 번인가요?\n${choices
        .map((f, i) => `${'①②③④'[i]} ${faceName(f)}`)
        .join('\n')}`,
      visual: { ...shape, letters, mark: { face: edge[0], side: edge[1] } },
      hint: '옆으로 이어진 네 면을 빙 둘러 세우고, 위와 아래의 면을 뚜껑처럼 덮는다고 생각해 보세요. 색칠한 변이 어느 면의 변과 맞닿을까요?',
      correctAnswer: answer,
      explanations: steps(
        ['맞닿는 변 찾기', howTheyMeet(edge, partner)],
        ['번호 고르기', `맞닿는 변이 ${faceName(partner[0])}에 있으니까 답은 ${answer}번이에요.`],
      ),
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
      explanations: steps(
        [
          '둘레에 있는 변의 수',
          '전개도의 바깥쪽 실선을 따라 한 바퀴 돌며 세어요.\n정사각형의 변이 14개 있어요.',
        ],
        ['둘레 구하기', `${edge}cm인 변이 14개니까 곱해요.\n${times(edge, 14)}cm예요.`],
      ),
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
    const place = ['left', 'front', 'right', 'back'].indexOf(face);
    return {
      ...base,
      subtopic: '전개도에서 한 면의 둘레와 넓이',
      question: `${given} ${faceName(face)}의 ${around ? '둘레는 몇 cm' : '넓이는 몇 cm²'}인가요?`,
      visual: { ...visual, letters },
      hint: `먼저 그 면의 두 변이 가로, 세로, 높이 중 어느 것인지 찾아보세요. 그다음 직사각형의 ${around ? '둘레를' : '넓이를'} 구해요.`,
      correctAnswer: answer,
      explanations: steps(
        [
          '면의 변의 길이 찾기',
          `${faceName(face)}는 ${place < 0 ? '위나 아래에 따로 붙은 면' : `옆으로 이어진 네 면 가운데 왼쪽에서 ${'첫둘셋넷'[place]}째 면`}이에요.\n이 면의 두 변은 ${EDGE_NAMES[p]} ${size[p]}cm와 ${EDGE_NAMES[q]} ${size[q]}cm예요.`,
        ],
        around
          ? [
              '둘레 구하기',
              `직사각형의 둘레는 이웃한 두 변을 더한 길이의 2배예요.\n(${size[p]} + ${size[q]}) × 2 = ${size[p] + size[q]} × 2 = ${answer}cm예요.`,
            ]
          : [
              '넓이 구하기',
              `직사각형의 넓이는 이웃한 두 변을 곱해서 구해요.\n${size[p]} × ${size[q]} = ${answer}cm²예요.`,
            ],
      ),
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
      explanations: steps(
        ['맞닿는 변 찾기', howTheyMeet(edge, partner)],
        [
          '길이 구하기',
          `${sideName(partner)}은 직육면체의 ${EDGE_NAMES[asked]}라서 ${size[asked]}cm예요.\n맞닿는 두 변은 길이가 같으니까 ?도 ${size[asked]}cm예요.`,
        ],
      ),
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
        explanations: steps(
          ['긴 변에 놓인 변 찾기', '긴 변에는 왼쪽부터 세로, 가로, 세로, 가로가 차례로 놓여요.'],
          ['길이 구하기', `네 길이를 모두 더해요.\n${b} + ${a} + ${b} + ${a} = ${long}cm예요.`],
        ),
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
      hint: '큰 직사각형의 긴 변에는 가로와 세로가 번갈아 놓여 있어요. 각각 몇 번씩 나오는지 세어 보세요.',
      correctAnswer: size[unknown],
      explanations: steps(
        [
          '긴 변 살펴보기',
          '긴 변에는 세로, 가로, 세로, 가로가 차례로 놓여요.\n가로와 세로가 2번씩 있어요.',
        ],
        [
          '가로 + 세로 구하기',
          `긴 변을 반으로 나누면 가로 + 세로예요.\n${long} ÷ 2 = ${a + b}cm예요.`,
        ],
        [
          `${EDGE_NAMES[unknown]} 구하기`,
          `여기서 ${EDGE_NAMES[known]} ${size[known]}cm를 빼요.\n${a + b} - ${size[known]} = ${size[unknown]}cm예요.`,
        ],
      ),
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
    explanations: steps(
      [
        '둘레에 있는 변 세기',
        '바깥쪽 실선을 따라 한 바퀴 돌며 세어요.\n가로가 4개, 세로가 8개, 높이가 2개 있어요.',
      ],
      [
        '길이별로 구하기',
        `가로: ${a} × 4 = ${a * 4}cm\n세로: ${b} × 8 = ${b * 8}cm\n높이: ${c} × 2 = ${c * 2}cm`,
      ],
      ['둘레 구하기', `세 길이를 더하면 ${a * 4} + ${b * 8} + ${c * 2} = ${perimeter}cm예요.`],
    ),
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
      explanations: steps(
        ['나누어 세기', PART_COUNTING[part][0]],
        [
          `${part}의 수 구하기`,
          `모두 더하면 ${PART_COUNTING[part][1]}개예요.\n직육면체도 정육면체도 ${josa(part, '은')} ${count}개로 같아요.`,
        ],
      ),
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
      hint: '정육면체의 모서리는 길이가 모두 같아요. 모서리가 모두 몇 개인지 떠올려 보세요.',
      correctAnswer: sum,
      explanations: steps(
        ['모서리의 수', '정육면체의 모서리는 12개이고 길이가 모두 같아요.'],
        ['합 구하기', `${edge}cm인 모서리가 12개니까 곱해요.\n${times(edge, 12)}cm예요.`],
      ),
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
      hint: '정육면체의 모서리는 길이가 모두 같아요. 똑같은 길이를 모서리의 수만큼 더한 값이 합이에요.',
      correctAnswer: edge,
      explanations: steps(
        ['모서리의 수', '정육면체의 모서리는 12개이고 길이가 모두 같아요.'],
        [
          '한 모서리의 길이 구하기',
          `합을 모서리의 수 12로 나눠요.\n12 × ${edge} = ${sum}cm니까 ${sum} ÷ 12 = ${edge}cm예요.`,
        ],
      ),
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
        hint: '길이가 같은 모서리끼리 묶어 보세요. 가로, 세로, 높이와 길이가 같은 모서리가 각각 몇 개씩인지 그림에서 세어 봐요.',
        correctAnswer: sum,
        explanations: steps(
          [
            '길이가 같은 모서리 묶기',
            `가로 ${a}cm, 세로 ${b}cm, 높이 ${c}cm인 모서리가 4개씩 있어요.`,
          ],
          [
            '한 묶음의 길이',
            `가로, 세로, 높이를 하나씩 더하면 ${a} + ${b} + ${c} = ${a + b + c}cm예요.`,
          ],
          ['합 구하기', `이런 묶음이 4개니까 4를 곱해요.\n${times(a + b + c, 4)}cm예요.`],
        ),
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
      hint: '길이가 같은 모서리끼리 묶으면 가로, 세로, 높이가 한 묶음이에요. 이런 묶음이 몇 개인지 생각해 보세요.',
      correctAnswer: c,
      explanations: steps(
        [
          '모서리 묶기',
          '직육면체의 모서리는 가로, 세로, 높이가 4개씩이에요.\n그래서 (가로 + 세로 + 높이)의 4배가 모든 모서리 길이의 합이에요.',
        ],
        ['가로 + 세로 + 높이 구하기', `합을 4로 나눠요.\n${sum} ÷ 4 = ${a + b + c}cm예요.`],
        [
          '높이 구하기',
          `여기서 가로와 세로를 빼면 높이가 남아요.\n${a + b + c} - ${a} - ${b} = ${c}cm예요.`,
        ],
      ),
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
      explanations: steps(
        ['면의 수', '정육면체는 면이 6개이고, 모두 크기가 같은 정사각형이에요.'],
        [
          '전개도',
          '전개도는 면을 모두 펼쳐 놓은 그림이에요.\n면이 6개니까 정사각형도 6개가 필요해요.',
        ],
      ),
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
      hint: '그림에서 가로와 길이가 같은 모서리를 모두 찾아 세어 보세요. 세로와 높이도 같은 방법으로 세어요.',
      correctAnswer: 4,
      explanations: steps(
        [
          '가로와 길이가 같은 모서리 세기',
          '가로와 길이가 같은 모서리는 윗면에 2개, 아랫면에 2개 있어요.\n모두 4개예요.',
        ],
        [
          '세로와 높이도 세기',
          '세로도 윗면에 2개, 아랫면에 2개라서 4개예요.\n높이는 위와 아래를 잇는 모서리 4개예요.',
        ],
        [
          '확인하기',
          '4 + 4 + 4 = 12개로 모서리의 수와 딱 맞아요.\n길이가 같은 모서리는 4개씩 있어요.',
        ],
      ),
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
      hint: '마주 보는 두 면은 서로 평행해요. 상자에서 어느 면과 어느 면이 마주 보는지 짝을 지어 보세요.',
      correctAnswer: askPairs ? 3 : 1,
      explanations: steps(
        [
          '마주 보는 면 찾기',
          '위와 아래, 앞과 뒤, 왼쪽과 오른쪽 면이 서로 마주 봐요.\n마주 보는 두 면은 서로 평행해요.',
        ],
        [
          '세기',
          askPairs
            ? '마주 보는 면이 3쌍이니까 평행한 면도 모두 3쌍이에요.'
            : '색칠한 윗면과 마주 보는 면은 아랫면 하나뿐이에요.\n그래서 평행한 면은 1개예요.',
        ],
      ),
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
      explanations: steps(
        ['평행한 면 찾기', '색칠한 면과 마주 보는 면 1개는 평행해서 만나지 않아요.'],
        [
          '수직인 면 세기',
          '면 6개에서 색칠한 면과 평행한 면을 빼면 6 - 2 = 4개가 남아요.\n남은 4개의 면이 색칠한 면과 수직으로 만나요.',
        ],
      ),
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
      hint: SKETCH_HINT[part],
      correctAnswer: count,
      explanations: steps(
        ['겨냥도 읽기', '겨냥도에서 실선은 보이는 모서리, 점선은 보이지 않는 모서리예요.'],
        [`${part} 세기`, SKETCH_COUNTING[part][visible ? 0 : 1]],
      ),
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
      explanations: steps(
        [
          '꼭짓점 살펴보기',
          part === '면'
            ? '점 찍은 꼭짓점에는 윗면, 앞면, 오른쪽 면이 모여 있어요.'
            : '점 찍은 꼭짓점에서 가로, 세로, 높이 방향으로 모서리가 하나씩 뻗어 나가요.',
        ],
        ['세기', `한 꼭짓점에서 만나는 ${josa(part, '은')} 3개예요.\n다른 꼭짓점에서도 똑같아요.`],
      ),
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
    hint: '면, 모서리, 꼭짓점이 각각 몇 개인지 먼저 떠올려 보세요. 그림에서 하나씩 세어 봐도 좋아요.',
    correctAnswer: answer,
    explanations: steps(
      ['면, 모서리, 꼭짓점의 수', `${solid}는 면이 6개, 모서리가 12개, 꼭짓점이 8개예요.`],
      [
        '계산하기',
        kind === 'all'
          ? '세 수를 모두 더하면 6 + 12 + 8 = 26이에요.'
          : kind === 'faces_vertices'
            ? '면의 수와 꼭짓점의 수를 더하면 6 + 8 = 14예요.'
            : '모서리의 수에서 면의 수를 빼면 12 - 6 = 6이에요.\n모서리가 6개 더 많아요.',
      ],
    ),
  };
}
