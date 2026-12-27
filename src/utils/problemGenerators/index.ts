import type { Difficulty, Problem, TopicId, TopicInfo } from '../../types/math';
import { GAME_ASSETS } from '../gameAssets';
import { generateAnglesProblem } from './angles';
import { generateAveragesProblem } from './averages';
import { generateBarGraphsProblem } from './barGraphs';
import { generateBigNumbersProblem } from './bigNumbers';
import { generateBlocksProblem } from './blocks';
import { generateCircleProblem } from './circle';
import { generateDecimalAddProblem } from './decimalAdd';
import { generateDecimalDivProblem } from './decimalDiv';
import { generateDecimalMulProblem } from './decimalMul';
import { generateDecimalProblem } from './decimals';
import { generateFactorProblem } from './factors';
import { generateFractionAddProblem } from './fractionAdd';
import { generateFractionDivProblem } from './fractionDiv';
import { generateFractionProblem } from './fractions';
import { generateGeometryProblem } from './geometry';
import { generateGraphsProblem } from './graphs';
import { generateLineGraphsProblem } from './lineGraphs';
import { generateMixedOpsProblem } from './mixedOps';
import { generateMovesProblem } from './moves';
import { generateMulDivProblem } from './mulDiv';
import { generatePatternsProblem } from './patterns';
import { generatePolygonsProblem } from './polygons';
import { generatePrismsProblem } from './prisms';
import { generateQuadsProblem } from './quads';
import { generateRatioProblem } from './ratios';
import { generateRelationsProblem } from './relations';
import { generateRoundingProblem } from './rounding';
import { generateRoundSolidsProblem } from './roundSolids';
import { generateSolidsProblem } from './solids';
import { generateSymmetryProblem } from './symmetry';
import { generateTrianglesProblem } from './triangles';
import { generateVolumeProblem } from './volume';

export const TOPICS: TopicInfo[] = [
  {
    id: 'bigNumbers',
    title: '큰 수',
    grade: '4학년 1학기',
    image: GAME_ASSETS.topicBigNumbers,
    badge: '큰 수 은행장',
    description:
      '만, 억, 조 단위의 큰 수를 읽고 쓰며 자릿값을 알아보고 뛰어 세기와 크기 비교를 해요.',
    color: 'from-yellow-700 to-amber-800',
    accentColor: '#a16207',
  },
  {
    id: 'angles',
    title: '각도',
    grade: '4학년 1학기',
    image: GAME_ASSETS.topicAngles,
    badge: '각도 측량사',
    description:
      '각의 크기를 도(°)로 재고 예각과 둔각을 구별하며 각도의 합과 차, 삼각형의 세 각과 사각형의 네 각의 크기의 합을 알아봐요.',
    color: 'from-cyan-700 to-sky-800',
    accentColor: '#0e7490',
  },
  {
    id: 'mulDiv',
    title: '곱셈과 나눗셈',
    grade: '4학년 1학기',
    image: GAME_ASSETS.topicMulDiv,
    badge: '곱셈 나눗셈 명수',
    description:
      '세 자리 수에 두 자리 수를 곱하고 두 자리 수로 나누어 몫과 나머지를 구하며 계산 결과를 어림하고 확인해요.',
    color: 'from-red-700 to-rose-800',
    accentColor: '#b91c1c',
  },
  {
    id: 'triangles',
    title: '삼각형',
    grade: '4학년 1학기',
    image: GAME_ASSETS.topicTriangles,
    badge: '삼각형 감별사',
    description:
      '각의 크기와 변의 길이에 따라 삼각형을 분류하고 이등변삼각형과 정삼각형의 성질을 알아봐요.',
    color: 'from-emerald-700 to-green-800',
    accentColor: '#047857',
  },
  {
    id: 'barGraphs',
    title: '막대그래프',
    grade: '4학년 1학기',
    image: GAME_ASSETS.topicBarGraphs,
    badge: '막대그래프 기자',
    description:
      '조사한 자료를 막대그래프로 나타내고 눈금 한 칸의 크기를 살펴 항목의 수와 차이를 읽어요.',
    color: 'from-blue-600 to-blue-800',
    accentColor: '#2563eb',
  },
  {
    id: 'relations',
    title: '관계와 규칙',
    grade: '4학년 1학기',
    image: GAME_ASSETS.topicRelations,
    badge: '등호 지킴이',
    description:
      '크기가 같은 두 양을 등호(=)를 사용한 식으로 나타내고 수와 모양의 배열, 계산식에서 규칙을 찾아요.',
    color: 'from-purple-700 to-violet-800',
    accentColor: '#7e22ce',
  },
  {
    id: 'fractionAdd',
    title: '분수의 덧셈과 뺄셈',
    grade: '4학년 2학기',
    image: GAME_ASSETS.topicFractionAdd,
    badge: '분수 조각 수집가',
    description:
      '1을 가르고 모으며 분모가 같은 진분수와 대분수의 덧셈과 뺄셈을 그림과 함께 익혀요.',
    color: 'from-pink-700 to-rose-800',
    accentColor: '#be185d',
  },
  {
    id: 'quads',
    title: '사각형',
    grade: '4학년 2학기',
    image: GAME_ASSETS.topicQuads,
    badge: '사각형 분류왕',
    description:
      '수직과 평행, 평행선 사이의 거리를 알아보고 사다리꼴·평행사변형·마름모·직사각형·정사각형의 성질을 비교해요.',
    color: 'from-indigo-600 to-violet-700',
    accentColor: '#4f46e5',
  },
  {
    id: 'decimalAdd',
    title: '소수의 덧셈과 뺄셈',
    grade: '4학년 2학기',
    image: GAME_ASSETS.topicDecimalAdd,
    badge: '소수점 지킴이',
    description:
      '소수 두 자리 수와 세 자리 수를 읽고 크기를 비교하며 소수점의 자리를 맞추어 소수의 덧셈과 뺄셈을 해요.',
    color: 'from-sky-700 to-blue-800',
    accentColor: '#0369a1',
  },
  {
    id: 'polygons',
    title: '다각형',
    grade: '4학년 2학기',
    image: GAME_ASSETS.topicPolygons,
    badge: '모양 조각 장인',
    description:
      '다각형과 정다각형의 이름과 대각선을 알아보고 모양 조각으로 여러 가지 모양을 만들고 채워요.',
    color: 'from-orange-700 to-red-800',
    accentColor: '#c2410c',
  },
  {
    id: 'lineGraphs',
    title: '꺾은선그래프',
    grade: '4학년 2학기',
    image: GAME_ASSETS.topicLineGraphs,
    badge: '변화 관찰자',
    description:
      '시간에 따라 변하는 자료를 꺾은선그래프로 나타내고 변화가 큰 때와 작은 때를 찾으며 조사하지 않은 값을 짐작해요.',
    color: 'from-lime-700 to-green-800',
    accentColor: '#4d7c0f',
  },
  {
    id: 'moves',
    title: '평면도형의 이동',
    grade: '4학년 2학기',
    image: GAME_ASSETS.topicMoves,
    badge: '도형 이동 조종사',
    description:
      '점을 위·아래·왼쪽·오른쪽으로 이동하고 평면도형을 밀고 뒤집고 돌리며 어떻게 바뀌는지 알아봐요.',
    color: 'from-fuchsia-700 to-purple-800',
    accentColor: '#a21caf',
  },
  {
    id: 'mixedOps',
    title: '자연수의 혼합 계산',
    grade: '5학년 1학기',
    image: GAME_ASSETS.topicMixedOps,
    badge: '계산 순서 지휘자',
    description:
      '덧셈·뺄셈·곱셈·나눗셈이 섞여 있고 괄호가 있는 식에서 무엇을 먼저 계산하는지 순서를 익혀요.',
    color: 'from-orange-500 to-red-500',
    accentColor: '#f97316',
  },
  {
    id: 'factors',
    title: '약수와 배수',
    grade: '5학년 1학기',
    image: GAME_ASSETS.topicFactors,
    badge: '약수 탐정',
    description:
      '약수와 배수, 공약수와 최대공약수, 공배수와 최소공배수를 찾고 생활 속 문제에 활용해요.',
    color: 'from-amber-500 to-orange-500',
    accentColor: '#f59e0b',
  },
  {
    id: 'patterns',
    title: '규칙과 대응',
    grade: '5학년 1학기',
    image: GAME_ASSETS.topicPatterns,
    badge: '규칙 발견가',
    description:
      '한 양이 변할 때 다른 양이 어떻게 변하는지 대응 관계를 찾아 표로 정리하고 □, △를 사용한 식으로 나타내요.',
    color: 'from-teal-500 to-cyan-600',
    accentColor: '#14b8a6',
  },
  {
    id: 'fractions',
    title: '분수의 덧셈·뺄셈·곱셈',
    grade: '5학년 1~2학기',
    image: GAME_ASSETS.topicFractions,
    badge: '분수 연금술사',
    description:
      '크기가 같은 분수, 약분과 통분, 크기 비교부터 분수의 덧셈·뺄셈·곱셈까지 그림으로 보며 정복해요.',
    color: 'from-blue-500 to-indigo-600',
    accentColor: '#3b82f6',
  },
  {
    id: 'decimals',
    title: '소수의 기초 · 분수와 소수',
    grade: '5학년 1학기',
    image: GAME_ASSETS.topicDecimals,
    badge: '소수 마법사',
    description:
      '소수의 크기를 비교하고 분수와 소수의 관계를 알아보며 소수의 덧셈·뺄셈과 소수점의 이동을 익혀요.',
    color: 'from-emerald-500 to-teal-600',
    accentColor: '#10b981',
  },
  {
    id: 'geometry',
    title: '다각형의 둘레와 넓이',
    grade: '5학년 1학기',
    image: GAME_ASSETS.topicGeometry,
    badge: '도형 건축가',
    description:
      '직사각형·평행사변형·삼각형·마름모·사다리꼴의 넓이 공식이 왜 나오는지 알아보고 넓이의 단위를 익히며 다각형의 둘레와 넓이를 구해요.',
    color: 'from-purple-500 to-pink-600',
    accentColor: '#a855f7',
  },
  {
    id: 'rounding',
    title: '수의 범위와 어림하기',
    grade: '5학년 2학기',
    image: GAME_ASSETS.topicRounding,
    badge: '어림 명사수',
    description:
      '이상·이하·초과·미만으로 수의 범위를 나타내고 올림·버림·반올림으로 어림한 수를 생활 속 문제에 활용해요.',
    color: 'from-lime-500 to-green-600',
    accentColor: '#84cc16',
  },
  {
    id: 'symmetry',
    title: '합동과 대칭',
    grade: '5학년 2학기',
    image: GAME_ASSETS.topicSymmetry,
    badge: '대칭 탐험가',
    description: '도형을 뒤집고 돌려 포개며 합동, 선대칭, 점대칭을 배워요.',
    color: 'from-cyan-500 to-sky-600',
    accentColor: '#06b6d4',
  },
  {
    id: 'decimalMul',
    title: '소수의 곱셈',
    grade: '5학년 2학기',
    image: GAME_ASSETS.topicDecimalMul,
    badge: '소수 곱셈 챔피언',
    description:
      '자연수와 소수, 소수끼리 곱할 때 곱의 소수점 위치와 소수점 아래 자리 수가 어떻게 정해지는지 익혀요.',
    color: 'from-sky-500 to-blue-600',
    accentColor: '#0ea5e9',
  },
  {
    id: 'solids',
    title: '직육면체와 정육면체',
    grade: '5학년 2학기',
    image: GAME_ASSETS.topicSolids,
    badge: '상자 설계사',
    description:
      '면·모서리·꼭짓점을 세고 겨냥도와 전개도를 살펴보며 평행한 면, 수직인 면, 모서리 길이의 합을 알아봐요.',
    color: 'from-violet-500 to-purple-600',
    accentColor: '#8b5cf6',
  },
  {
    id: 'averages',
    title: '평균과 가능성',
    grade: '5학년 2학기',
    image: GAME_ASSETS.topicAverages,
    badge: '평균 예측가',
    description:
      '자료의 평균을 구하고 비교·활용하며 일이 일어날 가능성을 말과 수로 나타내고 비교해요.',
    color: 'from-green-500 to-lime-600',
    accentColor: '#22c55e',
  },
  {
    id: 'fractionDiv',
    title: '분수의 나눗셈',
    grade: '6학년 1~2학기',
    image: GAME_ASSETS.topicFractionDiv,
    badge: '분수 나눔 요리사',
    description:
      '자연수와 분수를 똑같이 나누고 덜어 내며 분수의 나눗셈을 분수의 곱셈으로 바꾸어 계산하는 까닭을 알아봐요.',
    color: 'from-red-500 to-rose-600',
    accentColor: '#ef4444',
  },
  {
    id: 'prisms',
    title: '각기둥과 각뿔',
    grade: '6학년 1학기',
    image: GAME_ASSETS.topicPrisms,
    badge: '각기둥 조각가',
    description:
      '각기둥과 각뿔의 밑면과 옆면을 살펴보고 면·모서리·꼭짓점의 수와 각기둥의 전개도를 알아봐요.',
    color: 'from-pink-500 to-rose-500',
    accentColor: '#ec4899',
  },
  {
    id: 'decimalDiv',
    title: '소수의 나눗셈',
    grade: '6학년 1~2학기',
    image: GAME_ASSETS.topicDecimalDiv,
    badge: '소수 나눗셈 선수',
    description:
      '나누는 수와 나누어지는 수의 소수점을 똑같이 옮겨 몫을 구하고 몫의 어림과 나누어 주고 남는 양을 알아봐요.',
    color: 'from-teal-700 to-emerald-800',
    accentColor: '#0f766e',
  },
  {
    id: 'ratios',
    title: '비와 비율 · 비례식과 비례배분',
    grade: '6학년 1~2학기',
    image: GAME_ASSETS.topicRatios,
    badge: '비율의 달인',
    description:
      '두 수 비교와 비·비율·백분율(%), 속력·인구 밀도 같은 비율 활용, 비의 성질과 비례식, 비례배분을 익혀요.',
    color: 'from-rose-500 to-red-600',
    accentColor: '#f43f5e',
  },
  {
    id: 'graphs',
    title: '여러 가지 그래프',
    grade: '6학년 1학기',
    image: GAME_ASSETS.topicGraphs,
    badge: '그래프 해설가',
    description:
      '띠그래프와 원그래프에서 항목별 백분율을 읽고, 전체에 대한 비율로 실제 수와 전체 수를 구하며 자료에 알맞은 그래프를 골라요.',
    color: 'from-indigo-500 to-blue-600',
    accentColor: '#6366f1',
  },
  {
    id: 'volume',
    title: '직육면체의 부피와 겉넓이',
    grade: '6학년 1학기',
    image: GAME_ASSETS.topicVolume,
    badge: '부피 측정가',
    description:
      '한 모서리가 1cm인 쌓기나무를 세며 부피 공식을 알아보고 cm³와 m³의 관계, 직육면체와 정육면체의 부피와 겉넓이를 익혀요.',
    color: 'from-amber-800 to-orange-900',
    accentColor: '#92400e',
  },
  {
    id: 'blocks',
    title: '공간과 입체',
    grade: '6학년 2학기',
    image: GAME_ASSETS.topicBlocks,
    badge: '쌓기나무 건축가',
    description:
      '쌓기나무로 쌓은 모양을 위·앞·옆에서 본 모양과 층별 모양으로 나타내고 쌓기나무의 개수를 구해요.',
    color: 'from-yellow-500 to-amber-600',
    accentColor: '#eab308',
  },
  {
    id: 'circle',
    title: '원주와 원의 넓이',
    grade: '6학년 2학기',
    image: GAME_ASSETS.topicCircle,
    badge: '원주율 연구원',
    description:
      '지름과 원주의 관계인 원주율을 알아보고 원을 잘라 이어 붙이며 원주와 원의 넓이를 구해요.',
    color: 'from-blue-800 to-indigo-900',
    accentColor: '#1e40af',
  },
  {
    id: 'roundSolids',
    title: '원기둥, 원뿔, 구',
    grade: '6학년 2학기',
    image: GAME_ASSETS.topicRoundSolids,
    badge: '회전체 박사',
    description:
      '원기둥·원뿔·구의 구성 요소와 원기둥의 전개도를 알아보고 밑면의 둘레와 옆면의 관계를 익혀요.',
    color: 'from-fuchsia-500 to-pink-600',
    accentColor: '#d946ef',
  },
];

// Every grade label starts with one of these, so each unit lands in exactly one group
export const TOPIC_GROUPS = ['4학년', '5학년', '6학년'].map((title) => ({
  title,
  topics: TOPICS.filter((t) => t.grade.startsWith(title)),
}));

// Where the app opens. Grade 4 comes first in the lists, but the learner is in grade 5.
export const DEFAULT_TOPIC_ID: TopicId = 'fractions';

export const topicGroupOf = (topicId: TopicId) =>
  TOPIC_GROUPS.find((g) => g.topics.some((t) => t.id === topicId)) ?? TOPIC_GROUPS[0];

const recentQuestions: string[] = [];

// Picture problems can share one sentence, so the drawing is part of what makes a repeat. A 다각형 is drawn
// a little differently every time, so there the answer and the number of corners stand for the coordinates.
const recentKey = ({ topicId, question, correctAnswer, visual }: Problem) =>
  JSON.stringify([question, correctAnswer, visual], (key, value) => {
    if (topicId !== 'polygons') return value;
    return key === 'points' ? value.length : key === 'lines' ? undefined : value;
  });

// A generator that throws on a rare branch usually gives a problem on the next draw, so the quiz goes on.
// Each failure is logged, and the last one is thrown when every draw fails.
export function drawAgainOnThrow<T>(draw: () => T, redraws = 5): T {
  for (let failures = 1; ; failures++) {
    try {
      return draw();
    } catch (error) {
      if (failures > redraws) throw error;
      console.error(`A problem generator threw, drawing again (${failures}/${redraws})`, error);
    }
  }
}

export function generateProblem(topicId: TopicId, difficulty: Difficulty = 'medium'): Problem {
  return drawAgainOnThrow(() => generateProblemStrict(topicId, difficulty));
}

// Throws as soon as a generator does. Tests draw with this one, so that drawing again cannot hide a
// generator that throws once in a while.
export function generateProblemStrict(
  topicId: TopicId,
  difficulty: Difficulty = 'medium',
): Problem {
  let problem = generateFreshProblem(topicId, difficulty);
  for (let i = 0; i < 20 && recentQuestions.includes(recentKey(problem)); i++) {
    problem = generateFreshProblem(topicId, difficulty);
  }
  recentQuestions.push(recentKey(problem));
  if (recentQuestions.length > 30) recentQuestions.shift();
  return problem;
}

function generateFreshProblem(topicId: TopicId, difficulty: Difficulty): Problem {
  switch (topicId) {
    case 'bigNumbers':
      return generateBigNumbersProblem(difficulty);
    case 'angles':
      return generateAnglesProblem(difficulty);
    case 'mulDiv':
      return generateMulDivProblem(difficulty);
    case 'triangles':
      return generateTrianglesProblem(difficulty);
    case 'barGraphs':
      return generateBarGraphsProblem(difficulty);
    case 'relations':
      return generateRelationsProblem(difficulty);
    case 'fractionAdd':
      return generateFractionAddProblem(difficulty);
    case 'quads':
      return generateQuadsProblem(difficulty);
    case 'decimalAdd':
      return generateDecimalAddProblem(difficulty);
    case 'polygons':
      return generatePolygonsProblem(difficulty);
    case 'lineGraphs':
      return generateLineGraphsProblem(difficulty);
    case 'moves':
      return generateMovesProblem(difficulty);
    case 'mixedOps':
      return generateMixedOpsProblem(difficulty);
    case 'factors':
      return generateFactorProblem(difficulty);
    case 'patterns':
      return generatePatternsProblem(difficulty);
    case 'fractions':
      return generateFractionProblem(difficulty);
    case 'decimals':
      return generateDecimalProblem(difficulty);
    case 'geometry':
      return generateGeometryProblem(difficulty);
    case 'rounding':
      return generateRoundingProblem(difficulty);
    case 'symmetry':
      return generateSymmetryProblem(difficulty);
    case 'decimalMul':
      return generateDecimalMulProblem(difficulty);
    case 'solids':
      return generateSolidsProblem(difficulty);
    case 'averages':
      return generateAveragesProblem(difficulty);
    case 'fractionDiv':
      return generateFractionDivProblem(difficulty);
    case 'prisms':
      return generatePrismsProblem(difficulty);
    case 'decimalDiv':
      return generateDecimalDivProblem(difficulty);
    case 'ratios':
      return generateRatioProblem(difficulty);
    case 'graphs':
      return generateGraphsProblem(difficulty);
    case 'volume':
      return generateVolumeProblem(difficulty);
    case 'blocks':
      return generateBlocksProblem(difficulty);
    case 'circle':
      return generateCircleProblem(difficulty);
    case 'roundSolids':
      return generateRoundSolidsProblem(difficulty);
  }
}
