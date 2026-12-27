import type {
  Difficulty,
  Problem,
  SymmetryFigureId,
  TriangleSideId,
  TriangleVertexId,
} from '../../types/math';
import { josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';

interface Figure {
  name: string;
  visual: SymmetryFigureId;
  lineSymmetryCount: number;
  // Which folds lay the figure onto itself and which do not
  axes: string;
  // How two kinds of such folds add up, as in "2 + 2 = 4"
  sum?: string;
  isPointSymmetric: boolean;
}

const NO_AXIS = '가로, 세로, 대각선 어느 쪽으로 접어도 양쪽이 꼭 맞게 포개지지 않아요.';
const ACROSS = '마주 보는 변의 가운데를 잇는 선으로 접으면 포개져요. 가로, 세로 2개예요.';

const FIGURES: Figure[] = [
  {
    name: '정사각형',
    visual: 'square',
    lineSymmetryCount: 4,
    axes: `${ACROSS}\n대각선으로 접어도 포개져요. 대각선도 2개예요.`,
    sum: '2 + 2 = 4',
    isPointSymmetric: true,
  },
  {
    name: '정사각형이 아닌 직사각형',
    visual: 'rectangle',
    lineSymmetryCount: 2,
    axes: `${ACROSS}\n대각선으로 접으면 포개지지 않아요.`,
    isPointSymmetric: true,
  },
  {
    name: '정삼각형',
    visual: 'equilateral-triangle',
    lineSymmetryCount: 3,
    axes: '꼭짓점에서 마주 보는 변의 가운데로 그은 선으로 접으면 포개져요.\n꼭짓점이 3개라서 이런 선도 3개예요.',
    isPointSymmetric: false,
  },
  {
    name: '이등변삼각형',
    visual: 'isosceles-triangle',
    lineSymmetryCount: 1,
    axes: '길이가 같은 두 변끼리 맞닿게 반으로 접으면 꼭 맞게 포개져요.\n다른 쪽으로 접으면 포개지지 않아요.',
    isPointSymmetric: false,
  },
  {
    name: '정사각형이 아닌 마름모',
    visual: 'rhombus',
    lineSymmetryCount: 2,
    axes: '대각선으로 접으면 꼭 맞게 포개져요. 대각선은 2개예요.\n마주 보는 변의 가운데를 잇는 선으로 접으면 포개지지 않아요.',
    isPointSymmetric: true,
  },
  {
    name: '평행사변형',
    visual: 'parallelogram',
    lineSymmetryCount: 0,
    axes: NO_AXIS,
    isPointSymmetric: true,
  },
  {
    name: '정육각형',
    visual: 'hexagon',
    lineSymmetryCount: 6,
    axes: '마주 보는 꼭짓점을 잇는 선으로 접으면 포개져요. 이런 선은 3개예요.\n마주 보는 변의 가운데를 잇는 선으로 접어도 포개져요. 이런 선도 3개예요.',
    sum: '3 + 3 = 6',
    isPointSymmetric: true,
  },
  {
    name: '일반적인 사다리꼴',
    visual: 'trapezoid',
    lineSymmetryCount: 0,
    axes: NO_AXIS,
    isPointSymmetric: false,
  },
];
// Positions the drawing knows its sides and corners by
const SIDES = ['AB', 'BC', 'CA'] as const;
const SIDE_PAIRS = { AB: 'DE', BC: 'EF', CA: 'FD' } as const;
// Names the child sees; every consonant name ends in a consonant (기역, 니은, ...), so it takes 은, 이, 을, 과
const NAMES: [string, string] = ['ㄱㄴㄷ', 'ㄹㅁㅂ'];
const sideName = (triangle: string, i: number) => `변 ${triangle[i]}${triangle[(i + 1) % 3]}`;
// The corner is the middle letter, as in 각 ㄴㄱㄷ for the corner ㄱ
const angleName = (triangle: string, i: number) => {
  const [from, to] = [...triangle].filter((_, j) => j !== i);
  return `각 ${from}${triangle[i]}${to}`;
};
// The second triangle is drawn as the mirror image of the first, so it has to be turned over
const MATCH_CORNERS: Step = [
  '대응하는 꼭짓점 찾기',
  '삼각형 ㄹㅁㅂ을 뒤집어 포개면 꼭짓점 ㄱ과 ㄹ, ㄴ과 ㅁ, ㄷ과 ㅂ이 서로 만나요.',
];

// Sides AB, BC, CA that are all different and not too flat, so the drawing to scale reads clearly.
// The top corner B stands at least a tenth of the base CA away from its middle: the second triangle is drawn
// as the mirror image, and a triangle that leans to one side shows which corner lands on which.
function randomTriangle(max: number): [number, number, number] {
  for (;;) {
    const sides: [number, number, number] = [
      randomInt(3, max),
      randomInt(3, max),
      randomInt(3, max),
    ];
    const [a, b, c] = [...sides].sort((x, y) => x - y);
    // largest angle under about 110°, smallest angle over about 25°
    if (
      a < b &&
      b < c &&
      c * c < a * a + b * b + 0.7 * a * b &&
      b * b + c * c - a * a < 1.8 * b * c &&
      Math.abs(sides[0] ** 2 - sides[1] ** 2) >= 0.2 * sides[2] ** 2
    )
      return sides;
  }
}

export function generateSymmetryProblem(difficulty: Difficulty): Problem {
  const id = `sym_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const problemType = pickOne(
    difficulty === 'easy'
      ? ['line_symmetry', 'matching_side', 'line_property', 'line_perimeter']
      : difficulty === 'medium'
        ? [
            'line_symmetry',
            'point_symmetry',
            'matching_side',
            'matching_angle',
            'line_property',
            'point_property',
            'line_perimeter',
          ]
        : [
            'point_symmetry',
            'triangle_perimeter',
            'line_symmetry',
            'matching_side',
            'matching_angle',
            'point_property',
          ],
  );

  if (problemType === 'matching_angle') {
    // Angles A, B, C in steps of 5° between 30° and 90°, all different so the drawing is clear. A and C, at
    // the two ends of the base, are at least 15° apart, so the triangle leans and its mirror image shows
    let angles: [number, number, number] = [0, 0, 0];
    while (
      angles[2] < 30 ||
      angles[2] > 90 ||
      new Set(angles).size < 3 ||
      Math.abs(angles[0] - angles[2]) < 15
    ) {
      angles = [randomInt(6, 18) * 5, randomInt(6, 18) * 5, 0];
      angles[2] = 180 - angles[0] - angles[1];
    }
    const index = randomInt(0, 2);
    const [other1, other2] = [0, 1, 2].filter((i) => i !== index);
    const angle = angleName(NAMES[0], index);
    const matchingAngle = angleName(NAMES[1], index);
    const [corner, matchingCorner] = [NAMES[0][index], NAMES[1][index]];
    const answer = angles[index];
    // From hard on, the matching angle is missing and has to come from the angle sum of 180°
    const useSum = difficulty === 'hard';
    const shownIndexes = useSum ? [other1, other2] : [0, 1, 2];
    const given = shownIndexes.map((i) => `${angleName(NAMES[0], i)}이 ${angles[i]}°`).join(', ');
    const firstAngles: Partial<Record<TriangleVertexId, string>> = Object.fromEntries(
      shownIndexes.map((i) => ['ABC'[i], `${angles[i]}°`]),
    );
    // Side lengths from the angles (law of sines) so the triangles are drawn with these angles
    const sin = (deg: number) => Math.sin((deg * Math.PI) / 180);
    const lengths: [number, number, number] = [
      Math.round(sin(angles[2]) * 1200) / 100,
      Math.round(sin(angles[0]) * 1200) / 100,
      Math.round(sin(angles[1]) * 1200) / 100,
    ];
    const sum = angles[other1] + angles[other2];

    return {
      id,
      topicId: 'symmetry',
      subtopic: '합동인 도형의 대응각',
      difficulty,
      question: `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동입니다. ${given}일 때, ${matchingAngle}의 크기는 몇 도인가요?`,
      visual: {
        kind: 'congruent-triangles',
        names: NAMES,
        lengths,
        firstSides: {},
        firstAngles,
        secondAngles: { ['DEF'[index]]: '?' },
      },
      hint: `합동인 도형에서 서로 대응하는 각의 크기는 같아요. ${matchingAngle}은 꼭짓점 ${matchingCorner}에 있는 각이에요. 이 각과 대응하는 각은 삼각형 ㄱㄴㄷ의 어느 각일까요?${useSum ? ' 삼각형의 세 각의 크기의 합은 180°예요.' : ''}`,
      answerType: 'number',
      correctAnswer: answer,
      explanations: steps(
        MATCH_CORNERS,
        [
          '대응각 찾기',
          `${matchingAngle}은 꼭짓점 ${matchingCorner}에 있는 각이에요. 꼭짓점 ${matchingCorner}과 만나는 꼭짓점은 ${corner}이에요.\n그래서 대응각은 꼭짓점 ${corner}에 있는 ${angle}이에요.`,
        ],
        useSum && [
          `${angle}의 크기 구하기`,
          `삼각형의 세 각의 크기의 합은 180°예요.\n알고 있는 두 각을 더하면 ${angles[other1]} + ${angles[other2]} = ${sum}°예요.\n180°에서 빼면 ${angle}의 크기는 180 - ${sum} = ${answer}°예요.`,
        ],
        [
          '대응각의 크기 알기',
          useSum
            ? `대응각의 크기는 서로 같아요. 그래서 ${matchingAngle}의 크기도 ${answer}°예요.`
            : `${angle}의 크기는 ${answer}°예요. 대응각의 크기는 서로 같으니까 ${matchingAngle}의 크기도 ${answer}°예요.`,
        ],
      ),
    };
  }

  if (problemType === 'line_property') {
    const half = randomInt(2, difficulty === 'easy' ? 12 : 20);
    // The right angle is always 90°, so easy asks it only now and then
    const kind = pickOne(difficulty === 'easy' ? ['angle', 'half', 'double'] : ['half', 'double']);
    const answer = kind === 'angle' ? 90 : kind === 'half' ? half : half * 2;

    return {
      id,
      topicId: 'symmetry',
      subtopic: '선대칭 도형의 성질',
      difficulty,
      question:
        kind === 'angle'
          ? '선대칭 도형에서 점 ㄱ의 대응점은 점 ㄴ입니다. 선분 ㄱㄴ과 대칭축이 만나서 이루는 각의 크기는 몇 도인가요?'
          : kind === 'half'
            ? `선대칭 도형에서 점 ㄱ의 대응점은 점 ㄴ이고, 선분 ㄱㄴ은 대칭축과 점 ㅁ에서 만납니다. 선분 ㄱㄴ의 길이가 ${half * 2}cm일 때, 선분 ㄱㅁ의 길이는 몇 cm인가요?`
            : `선대칭 도형에서 점 ㄱ의 대응점은 점 ㄴ이고, 선분 ㄱㄴ은 대칭축과 점 ㅁ에서 만납니다. 선분 ㄱㅁ의 길이가 ${half}cm일 때, 선분 ㄱㄴ의 길이는 몇 cm인가요?`,
      hint:
        kind === 'angle'
          ? '선대칭 도형을 대칭축을 따라 접으면 대응점끼리 꼭 맞게 포개져요. 대응점을 이은 선분과 대칭축은 어떤 각으로 만날까요?'
          : '대칭축은 대응점끼리 이은 선분을 둘로 똑같이 나눠요. 그래서 선분 ㄱㅁ과 선분 ㄴㅁ의 길이가 같아요.',
      answerType: 'number',
      correctAnswer: answer,
      explanations:
        kind === 'angle'
          ? steps(
              [
                '선대칭 도형의 성질',
                '선대칭 도형에서 대응점끼리 이은 선분은 대칭축과 수직으로 만나요.',
              ],
              [
                '각의 크기',
                '수직으로 만난다는 것은 직각으로 만난다는 뜻이에요. 그래서 선분 ㄱㄴ과 대칭축이 이루는 각의 크기는 90°예요.',
              ],
            )
          : steps(
              [
                '선대칭 도형의 성질',
                '선대칭 도형에서 대칭축은 대응점끼리 이은 선분을 둘로 똑같이 나눠요.\n그래서 선분 ㄱㅁ과 선분 ㄴㅁ의 길이가 같아요.',
              ],
              [
                '길이 구하기',
                kind === 'half'
                  ? `선분 ㄱㅁ은 선분 ㄱㄴ의 절반이니까 ${half * 2} ÷ 2 = ${half}cm예요.`
                  : `선분 ㄱㄴ은 선분 ㄱㅁ의 2배니까 ${half} × 2 = ${half * 2}cm예요.`,
              ],
            ),
    };
  }

  if (problemType === 'line_perimeter') {
    // Cutting folded paper from the fold back to the fold gives a figure whose axis is the fold
    const cut = randomInt(4, difficulty === 'easy' ? 15 : 20);
    const askCut = difficulty === 'medium' && Math.random() < 0.5;
    const intro =
      '종이를 반으로 접은 다음, 접은 선에서 시작해 접은 선까지 한 번에 오려 내고 펼쳤더니 선대칭 도형이 되었어요.';

    return {
      id,
      topicId: 'symmetry',
      subtopic: '선대칭 도형의 둘레',
      difficulty,
      question: askCut
        ? `${intro} 펼친 도형의 둘레가 ${cut * 2}cm일 때, 오려 낸 선의 길이는 몇 cm인가요?`
        : `${intro} 오려 낸 선의 길이가 ${cut}cm일 때, 펼친 도형의 둘레는 몇 cm인가요?`,
      hint: '접은 선이 대칭축이 돼요. 펼치면 오려 낸 선과 똑같은 선이 대칭축의 반대쪽에도 생겨요.',
      answerType: 'number',
      correctAnswer: askCut ? cut : cut * 2,
      explanations: steps(
        [
          '대칭축 양쪽 살펴보기',
          '접은 선이 대칭축이에요. 펼치면 대칭축 양쪽에 오려 낸 선이 하나씩 있어요.\n두 선은 접으면 꼭 맞게 포개지니까 길이가 같아요.',
        ],
        [
          '길이 구하기',
          askCut
            ? `도형의 둘레는 오려 낸 선 2개의 길이예요.\n오려 낸 선 하나는 둘레의 절반이니까 ${cut * 2} ÷ 2 = ${cut}cm예요.`
            : `도형의 둘레는 오려 낸 선 2개의 길이예요.\n그래서 둘레는 ${cut} × 2 = ${cut * 2}cm예요.`,
        ],
      ),
    };
  }

  if (problemType === 'point_property') {
    const half = randomInt(2, difficulty === 'medium' ? 12 : 20);
    const askHalf = Math.random() < 0.5;

    return {
      id,
      topicId: 'symmetry',
      subtopic: '점대칭 도형의 성질',
      difficulty,
      question: askHalf
        ? `점대칭 도형에서 점 ㄱ의 대응점은 점 ㄴ이고, 대칭의 중심은 점 ㅇ입니다. 선분 ㄱㄴ의 길이가 ${half * 2}cm일 때, 선분 ㄱㅇ의 길이는 몇 cm인가요?`
        : `점대칭 도형에서 점 ㄱ의 대응점은 점 ㄴ이고, 대칭의 중심은 점 ㅇ입니다. 선분 ㄱㅇ의 길이가 ${half}cm일 때, 선분 ㄱㄴ의 길이는 몇 cm인가요?`,
      hint: '대응점끼리 이은 선분은 대칭의 중심을 지나고, 대칭의 중심은 그 선분을 둘로 똑같이 나눠요.',
      answerType: 'number',
      correctAnswer: askHalf ? half : half * 2,
      explanations: steps(
        [
          '점대칭 도형의 성질',
          '점대칭 도형에서 대응점끼리 이은 선분은 대칭의 중심을 지나요.\n대칭의 중심은 이 선분을 둘로 똑같이 나눠요. 그래서 선분 ㄱㅇ과 선분 ㄴㅇ의 길이가 같아요.',
        ],
        [
          '길이 구하기',
          askHalf
            ? `선분 ㄱㅇ은 선분 ㄱㄴ의 절반이니까 ${half * 2} ÷ 2 = ${half}cm예요.`
            : `선분 ㄱㄴ은 선분 ㄱㅇ의 2배니까 ${half} × 2 = ${half * 2}cm예요.`,
        ],
      ),
    };
  }

  if (problemType === 'matching_side') {
    const lengths = randomTriangle(difficulty === 'easy' ? 12 : 30);
    const index = randomInt(0, 2);
    const sideId = SIDES[index];
    const side = sideName(NAMES[0], index);
    const matchingSide = sideName(NAMES[1], index);
    const [end1, end2] = side.slice(2);
    const [matchingEnd1, matchingEnd2] = matchingSide.slice(2);
    const length = lengths[index];
    // From medium on, every side of the first triangle is shown and the child has to pick the matching one
    const showAll = difficulty !== 'easy';
    const firstSides: Partial<Record<TriangleSideId, string>> = showAll
      ? Object.fromEntries(SIDES.map((s, i) => [s, `${lengths[i]}cm`]))
      : { [sideId]: `${length}cm` };

    return {
      id,
      topicId: 'symmetry',
      subtopic: '합동인 도형의 대응변',
      difficulty,
      question: showAll
        ? `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동입니다. ${lengths.map((l, i) => `${sideName(NAMES[0], i)}이 ${l}cm`).join(', ')}일 때, ${matchingSide}의 길이는 몇 cm인가요?`
        : `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동입니다. ${side}의 길이가 ${length}cm일 때, ${matchingSide}의 길이는 몇 cm인가요?`,
      visual: {
        kind: 'congruent-triangles',
        names: NAMES,
        lengths,
        firstSides,
        secondSides: { [SIDE_PAIRS[sideId]]: '?' },
      },
      hint: `합동인 도형에서 서로 대응하는 변의 길이는 같아요. ${matchingSide}의 두 끝과 포개지는 꼭짓점을 삼각형 ㄱㄴㄷ에서 찾아보세요.`,
      answerType: 'number',
      correctAnswer: length,
      explanations: steps(
        MATCH_CORNERS,
        [
          '대응변 찾기',
          `${matchingSide}의 두 끝은 꼭짓점 ${matchingEnd1}과 ${matchingEnd2}이에요. ${matchingEnd1}은 ${end1}과, ${matchingEnd2}은 ${end2}과 만나요.\n그래서 대응변은 ${side}이에요.`,
        ],
        [
          '대응변의 길이 알기',
          `대응변의 길이는 서로 같아요. ${side}이 ${length}cm니까 ${matchingSide}의 길이도 ${length}cm예요.`,
        ],
      ),
    };
  }

  if (problemType === 'triangle_perimeter') {
    const lengths = randomTriangle(12);
    const [ab, bc, ca] = lengths;
    const perimeter = ab + bc + ca;

    return {
      id,
      topicId: 'symmetry',
      subtopic: '합동인 도형의 둘레',
      difficulty,
      question: `삼각형 ㄱㄴㄷ과 삼각형 ㄹㅁㅂ은 서로 합동입니다. 삼각형 ㄱㄴㄷ의 세 변의 길이가 각각 ${ab}cm, ${bc}cm, ${ca}cm일 때, 삼각형 ㄹㅁㅂ의 둘레는 몇 cm인가요?`,
      visual: {
        kind: 'congruent-triangles',
        names: NAMES,
        lengths,
        firstSides: { AB: `${ab}cm`, BC: `${bc}cm`, CA: `${ca}cm` },
      },
      hint: '합동인 도형은 대응하는 변의 길이가 모두 같아요. 먼저 삼각형 ㄱㄴㄷ의 둘레를 구해 보세요.',
      answerType: 'number',
      correctAnswer: perimeter,
      explanations: steps(
        [
          '삼각형 ㄱㄴㄷ의 둘레 구하기',
          `둘레는 세 변의 길이를 모두 더한 값이에요.\n앞에서부터 차례로 더하면 ${ab} + ${bc} = ${ab + bc}, ${ab + bc} + ${ca} = ${perimeter}cm예요.`,
        ],
        [
          '합동인 도형의 둘레',
          `대응하는 변의 길이가 모두 같으니 둘레도 같아요. 삼각형 ㄹㅁㅂ의 둘레도 ${perimeter}cm예요.`,
        ],
      ),
    };
  }

  if (problemType === 'point_symmetry') {
    const selection = shuffle(FIGURES).slice(0, difficulty === 'hard' ? 5 : 4);
    const namesOf = (turns: boolean) =>
      selection
        .filter((figure) => figure.isPointSymmetric === turns)
        .map((figure) => figure.name)
        .join(', ');
    const count = selection.filter((figure) => figure.isPointSymmetric).length;
    const names = selection.map((figure) => figure.name).join(', ');

    return {
      id,
      topicId: 'symmetry',
      subtopic: '점대칭 도형',
      difficulty,
      question: `${names} 중에서 점대칭 도형은 모두 몇 개인가요?`,
      visual: {
        kind: 'shape-set',
        shapes: selection.map((figure, index) => ({
          figure: figure.visual,
          label: `${'가나다라마'[index]} · ${figure.name}`,
        })),
      },
      hint: '도형을 180° 돌리는 것은 그림을 거꾸로 돌려서 보는 것과 같아요. 처음 모양과 꼭 맞게 포개지는지 하나씩 살펴보세요.',
      answerType: 'number',
      correctAnswer: count,
      explanations: steps(
        [
          '점대칭의 뜻 떠올리기',
          '한 점을 중심으로 180° 돌렸을 때 처음 도형과 포개지면 점대칭 도형이에요.',
        ],
        [
          '포개지는 도형 찾기',
          `${josa(namesOf(true), '은')} 180° 돌려도 처음 모양과 꼭 맞게 포개져요.`,
        ],
        count < selection.length && [
          '포개지지 않는 도형 찾기',
          `${josa(namesOf(false), '은')} 180° 돌리면 위아래가 바뀐 모양이 돼요. 그래서 처음 모양과 포개지지 않아요.`,
        ],
        ['점대칭 도형의 수', `그래서 점대칭 도형은 모두 ${count}개예요.`],
      ),
    };
  }

  const figure = pickOne(
    difficulty === 'easy'
      ? FIGURES.slice(0, 4)
      : difficulty === 'medium'
        ? FIGURES.slice(0, 7)
        : FIGURES,
  );
  const axisCount = figure.lineSymmetryCount;

  return {
    id,
    topicId: 'symmetry',
    subtopic: '선대칭 도형',
    difficulty,
    question: pickOne([
      `${figure.name}에는 대칭축이 몇 개 있나요?`,
      `${figure.name}의 대칭축은 모두 몇 개인가요?`,
      `한 직선을 따라 접었을 때 완전히 겹치는 도형을 선대칭 도형이라고 해요. ${figure.name}에서 이런 직선은 모두 몇 개인가요?`,
    ]),
    visual: { kind: 'shape-set', shapes: [{ figure: figure.visual, label: figure.name }] },
    hint: '대칭축은 도형을 접었을 때 양쪽이 꼭 맞게 포개지는 선이에요. 가로, 세로, 비스듬한 쪽으로 접는다고 생각하며 하나씩 찾아보세요.',
    answerType: 'number',
    correctAnswer: axisCount,
    explanations: steps(
      ['대칭축의 뜻', '도형을 접었을 때 양쪽이 꼭 맞게 포개지는 선이 대칭축이에요.'],
      ['접어 보기', figure.axes],
      [
        '대칭축의 수',
        axisCount === 0
          ? `포개지게 접는 선이 없으니까 ${figure.name}의 대칭축은 0개예요.`
          : `그래서 ${figure.name}의 대칭축은 ${figure.sum ?? axisCount}개예요.`,
      ],
    ),
  };
}
