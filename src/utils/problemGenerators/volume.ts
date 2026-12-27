import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Box = [width: number, depth: number, height: number];
type EdgeLabels = Extract<ProblemVisual, { kind: 'cuboid' }>['labels'];

const EDGE_NAMES = ['가로', '세로', '높이'];

const cm = (n: number) => `${n}cm`;
const cm2 = (n: number) => `${n}cm²`;
const cm3 = (n: number) => `${n}cm³`;
const volumeOf = ([a, b, c]: Box) => a * b * c;
const surfaceOf = ([a, b, c]: Box) => 2 * (a * b + b * c + a * c);
const sorted = (box: Box) => [...box].sort((x, y) => x - y).join();
const edgesText = ([a, b, c]: Box) => `가로 ${cm(a)}, 세로 ${cm(b)}, 높이 ${cm(c)}`;
const edgeLabels = ([a, b, c]: Box) => ({ width: cm(a), depth: cm(b), height: cm(c) });

const sketch = (size: Box, labels?: EdgeLabels, highlight?: 'top' | 'bottom'): ProblemVisual => ({
  kind: 'cuboid',
  size,
  ...(labels && { labels }),
  ...(highlight && { highlight }),
});
// A full box of unit cubes, `height` cubes on every cell
const cubes = ([a, b, c]: Box): ProblemVisual => ({
  kind: 'block-stack',
  heights: Array.from({ length: b }, () => Array.from({ length: a }, () => c)),
  views: ['iso'],
});

// Three equal edges would make a cube, not a cuboid problem
function pickBox(min: number, max: number, fits: (box: Box) => boolean = () => true): Box {
  for (;;) {
    const box: Box = [randomInt(min, max), randomInt(min, max), randomInt(min, max)];
    if (new Set(box).size > 1 && fits(box)) return box;
  }
}

// A line on how to do "24 × 6" in the head, tens and ones apart. Empty for a plain doubling, for
// 16 × 10, and when nothing is carried, as in 21 × 4, because then the digits can be multiplied one by one.
function inHead(m: number, n: number): string {
  const ones = m % 10;
  if (m < 11 || n < 3 || n > 9 || ones * n < 10) return '';
  const tens = m - ones;
  return `\n${josa(`${m} × ${n}`, '은')} ${tens} × ${n} = ${josa(tens * n, '과')} ${ones} × ${n} = ${josa(ones * n, '을')} 더하면 돼요.`;
}
// "5 × 4 × 5 = 20 × 5 = 100": the first two edges make one layer, the third stacks the layers
const product = ([a, b, c]: Box) =>
  `${a} × ${b} × ${c} = ${a * b} × ${c} = ${a * b * c}${inHead(a * b, c)}`;
// A division that is not in the times table is found by trying the multiplication
const divide = (total: number, by: number) =>
  `${by}에 얼마를 곱하면 ${josa(total, '이')} 되는지 찾아요.\n${by} × ${total / by} = ${total}${inHead(by, total / by)}\n그래서 ${total} ÷ ${by} = ${total / by}`;

const VOLUME_HINT =
  '부피는 1cm³ 쌓기나무가 몇 개 들어가는지를 나타내요. 한 층에 몇 개 놓이는지부터 구해 보세요.';
const volumeSteps = ([a, b, c]: Box, lead = ''): Step[] => [
  [
    '한 층에 놓이는 쌓기나무의 수',
    `${lead}1cm³ 쌓기나무를 가로로 ${a}개씩 ${b}줄 놓으면 한 층이 돼요.\n${a} × ${b} = ${a * b}개`,
  ],
  [
    '높이만큼 쌓기',
    `높이가 ${cm(c)}라서 ${c}층으로 쌓아요.\n${a * b} × ${c} = ${a * b * c}개${inHead(a * b, c)}`,
  ],
  ['부피 구하기', `쌓기나무 1개가 1cm³니까 부피는 ${cm3(a * b * c)}예요.`],
];

const TYPES = {
  easy: ['cubes', 'volume', 'base_area', 'surface', 'cubic_meter'],
  medium: ['volume', 'find_height', 'surface', 'net_areas', 'compare', 'meter_and_cm'],
  hard: [
    'same_volume',
    'net_lengths',
    'stretch',
    'face_from_surface',
    'pack',
    'largest_cube',
    'mixed_units',
  ],
} as const;

export function generateVolumeProblem(difficulty: Difficulty): Problem {
  const id = `vo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const type = pickOne<(typeof TYPES)[Difficulty][number]>([...TYPES[difficulty]]);
  const base = { id, topicId: 'volume' as const, difficulty, answerType: 'number' as const };
  const easy = difficulty === 'easy';

  if (type === 'cubes') {
    const box = pickBox(2, 4);
    const [a, b, c] = box;
    const volume = volumeOf(box);
    const told = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '쌓기나무로 부피 구하기',
      question: told
        ? `한 모서리가 1cm인 쌓기나무를 한 층에 ${a * b}개씩 ${c}층으로 쌓아 직육면체를 만들었어요. 이 직육면체의 부피는 몇 cm³인가요?`
        : '한 모서리가 1cm인 쌓기나무를 빈틈없이 쌓아 만든 직육면체예요. 이 직육면체의 부피는 몇 cm³인가요?',
      visual: cubes(box),
      hint: '한 모서리가 1cm인 쌓기나무 1개의 부피는 1cm³예요. 쌓기나무가 모두 몇 개인지 세어 보세요.',
      correctAnswer: volume,
      explanations: steps(
        [
          '한 층에 놓인 쌓기나무의 수',
          told
            ? `문제에서 한 층에 ${a * b}개씩 놓았다고 했어요.\n그림에서도 ${a}개씩 ${b}줄이라 ${a} × ${b} = ${a * b}개예요.`
            : `맨 위층을 보면 ${a}개씩 ${b}줄이에요.\n${a} × ${b} = ${a * b}개`,
        ],
        [
          '전체 쌓기나무의 수',
          `이런 층이 ${c}층 있어요.\n${a * b} × ${c} = ${volume}개${inHead(a * b, c)}`,
        ],
        ['부피 구하기', `쌓기나무 1개의 부피가 1cm³라서 ${volume}개의 부피는 ${cm3(volume)}예요.`],
      ),
    };
  }

  if (type === 'volume') {
    if (Math.random() < 0.3) {
      const edge = easy ? randomInt(2, 4) : randomInt(2, 5);
      const volume = edge ** 3;
      const askEdge = !easy && Math.random() < 0.6;
      const tried = Array.from({ length: edge - 1 }, (_, i) => i + 2);
      return {
        ...base,
        subtopic: '정육면체의 부피',
        question: askEdge
          ? `부피가 ${cm3(volume)}인 정육면체의 한 모서리는 몇 cm인가요?`
          : `한 모서리가 ${cm(edge)}인 정육면체의 부피는 몇 cm³인가요?`,
        visual: sketch([edge, edge, edge], { width: askEdge ? '?' : cm(edge) }),
        hint: askEdge
          ? '정육면체의 부피는 한 모서리를 세 번 곱한 값이에요. 작은 수부터 차례로 세 번씩 곱해 보세요.'
          : '정육면체는 가로, 세로, 높이가 모두 같은 직육면체예요. 한 층에 1cm³ 쌓기나무가 몇 개 놓이는지부터 구해 보세요.',
        correctAnswer: askEdge ? edge : volume,
        explanations: askEdge
          ? steps(
              [
                '같은 수를 세 번 곱해 보기',
                `정육면체의 부피는 한 모서리를 세 번 곱한 값이에요.\n작은 수부터 세 번씩 곱해 봐요.\n${tried.map((e) => `${e} × ${e} × ${e} = ${e ** 3}`).join('\n')}`,
              ],
              [
                '한 모서리 구하기',
                `${josa(edge, '을')} 세 번 곱하면 ${josa(volume, '이')} 돼요. 그래서 한 모서리는 ${cm(edge)}예요.`,
              ],
            )
          : steps(
              ...volumeSteps(
                [edge, edge, edge],
                `정육면체는 가로, 세로, 높이가 모두 ${cm(edge)}예요.\n`,
              ),
            ),
      };
    }
    const box = easy
      ? pickBox(2, 5, (x) => volumeOf(x) <= 60)
      : pickBox(3, 8, (x) => volumeOf(x) > 60 && volumeOf(x) <= 160);
    const thing = pickOne(['보물 상자는', '선물 상자는', '나무토막은', '보석함은']);
    return {
      ...base,
      subtopic: '직육면체의 부피',
      question: pickOne([
        `${edgesText(box)}인 직육면체의 부피는 몇 cm³인가요?`,
        `${KID_CALL}의 ${thing} ${edgesText(box)}인 직육면체 모양이에요. 부피는 몇 cm³인가요?`,
      ]),
      visual: sketch(box, edgeLabels(box)),
      hint: VOLUME_HINT,
      correctAnswer: volumeOf(box),
      explanations: steps(...volumeSteps(box)),
    };
  }

  if (type === 'base_area') {
    const box = pickBox(2, 6, (x) => volumeOf(x) <= 100);
    const [a, b, height] = box;
    const area = a * b;
    return {
      ...base,
      subtopic: '밑면의 넓이와 높이로 부피 구하기',
      question: `색칠한 밑면의 넓이가 ${cm2(area)}이고 높이가 ${cm(height)}인 직육면체의 부피는 몇 cm³인가요?`,
      visual: sketch(box, { height: cm(height) }, 'bottom'),
      hint: '밑면의 넓이는 한 층에 놓이는 1cm³ 쌓기나무의 수와 같아요. 이 층을 높이만큼 쌓는다고 생각해 보세요.',
      correctAnswer: area * height,
      explanations: steps(
        [
          '밑면의 넓이가 알려 주는 것',
          `밑면의 넓이가 ${cm2(area)}라서 한 층에 1cm³ 쌓기나무가 ${area}개 놓여요.`,
        ],
        [
          '높이만큼 쌓기',
          `높이가 ${cm(height)}라서 ${height}층으로 쌓아요.\n${area} × ${height} = ${area * height}개${inHead(area, height)}`,
        ],
        [
          '부피 구하기',
          `쌓기나무 1개가 1cm³니까 부피는 ${cm3(area * height)}예요.\n이렇게 부피는 밑면의 넓이 × 높이로 구할 수 있어요.`,
        ],
      ),
    };
  }

  if (type === 'cubic_meter') {
    const box = pickBox(2, 4);
    const [a, b, c] = box;
    const volume = volumeOf(box);
    const stacked = Math.random() < 0.5;
    return {
      ...base,
      subtopic: '부피의 단위 m³',
      question: stacked
        ? `한 모서리가 1m인 정육면체 모양 상자를 가로로 ${a}개, 세로로 ${b}줄, 높이 ${c}층으로 빈틈없이 쌓았어요. 쌓은 모양의 부피는 몇 m³인가요?`
        : `가로 ${a}m, 세로 ${b}m, 높이 ${c}m인 직육면체 모양 ${pickOne(['창고', '컨테이너', '트럭 짐칸'])}의 부피는 몇 m³인가요?`,
      visual: stacked
        ? cubes(box)
        : sketch(box, { width: `${a}m`, depth: `${b}m`, height: `${c}m` }),
      hint: '한 모서리가 1m인 정육면체의 부피가 1m³예요. 이 정육면체가 모두 몇 개인지 생각해 보세요.',
      correctAnswer: volume,
      explanations: stacked
        ? steps(
            [
              '한 층에 놓인 상자의 수',
              `가로로 ${a}개씩 ${b}줄이라 한 층에 ${a} × ${b} = ${a * b}개예요.`,
            ],
            [
              '전체 상자의 수',
              `${c}층으로 쌓았으니까 ${a * b} × ${c} = ${volume}개예요.${inHead(a * b, c)}`,
            ],
            ['부피 구하기', `상자 1개의 부피가 1m³라서 ${volume}개의 부피는 ${volume}m³예요.`],
          )
        : steps(
            [
              '1m³로 채운다고 생각하기',
              `한 모서리가 1m인 정육면체(1m³)로 채워 봐요.\n가로로 ${a}개씩 ${b}줄이라 한 층에 ${a} × ${b} = ${a * b}개예요.`,
            ],
            [
              '높이만큼 쌓기',
              `높이가 ${c}m라서 ${c}층으로 쌓아요.\n${a * b} × ${c} = ${volume}개${inHead(a * b, c)}`,
            ],
            ['부피 구하기', `1m³가 ${volume}개니까 부피는 ${volume}m³예요.`],
          ),
    };
  }

  if (type === 'surface') {
    if (Math.random() < 0.3) {
      const edge = easy ? randomInt(1, 3) : randomInt(3, 5);
      const area = edge * edge;
      return {
        ...base,
        subtopic: '정육면체의 겉넓이',
        question: `한 모서리가 ${cm(edge)}인 정육면체의 겉넓이는 몇 cm²인가요?`,
        visual: sketch([edge, edge, edge], { width: cm(edge) }),
        hint: '겉넓이는 겉면의 넓이를 모두 더한 값이에요. 정육면체에는 크기가 같은 정사각형 면이 몇 개 있는지 떠올려 보세요.',
        correctAnswer: area * 6,
        explanations: steps(
          [
            '한 면의 넓이',
            `정육면체의 면은 모두 한 변이 ${cm(edge)}인 정사각형이에요.\n${edge} × ${edge} = ${cm2(area)}`,
          ],
          [
            '여섯 면의 넓이 더하기',
            `똑같은 면이 6개라서 6을 곱해요.\n${area} × 6 = ${cm2(area * 6)}${inHead(area, 6)}`,
          ],
        ),
      };
    }
    const box = easy ? pickBox(1, 4) : pickBox(2, 6, (x) => surfaceOf(x) > 60);
    const [a, b, c] = box;
    // The three faces that meet at one corner: top, front and side
    const faces = [a * b, a * c, b * c];
    const sum = faces[0] + faces[1] + faces[2];
    return {
      ...base,
      subtopic: '직육면체의 겉넓이',
      question: pickOne([
        `${edgesText(box)}인 직육면체의 겉넓이는 몇 cm²인가요?`,
        `${edgesText(box)}인 직육면체 모양 상자의 모든 면에 빈틈없이 색종이를 붙이려고 해요. 필요한 색종이의 넓이는 몇 cm²인가요?`,
      ]),
      visual: sketch(box, edgeLabels(box)),
      hint: '직육면체는 마주 보는 면끼리 모양과 크기가 같아요. 서로 다른 세 면의 넓이부터 구해 보세요.',
      correctAnswer: sum * 2,
      explanations: steps(
        [
          '서로 다른 세 면의 넓이',
          `위(가로 × 세로): ${a} × ${b} = ${cm2(faces[0])}\n앞(가로 × 높이): ${a} × ${c} = ${cm2(faces[1])}\n옆(세로 × 높이): ${b} × ${c} = ${cm2(faces[2])}`,
        ],
        [
          '세 면의 넓이 더하기',
          `위, 앞, 옆 세 면의 넓이를 더해요.\n${faces.join(' + ')} = ${cm2(sum)}`,
        ],
        [
          '마주 보는 면까지 더하기',
          `마주 보는 면은 서로 합동(모양과 크기가 같음)이라 같은 면이 2개씩 있어요.\n${sum} × 2 = ${cm2(sum * 2)}${inHead(sum, 2)}`,
        ],
      ),
    };
  }

  if (type === 'find_height') {
    const box = pickBox(2, 8, ([a, b, c]) => a !== c && b !== c && a * b <= 30 && a * b * c <= 160);
    const [a, b, c] = box;
    const volume = volumeOf(box);
    return {
      ...base,
      subtopic: '부피로 높이 구하기',
      question: pickOne([
        `가로 ${cm(a)}, 세로 ${cm(b)}인 직육면체의 부피가 ${cm3(volume)}예요. 이 직육면체의 높이는 몇 cm인가요?`,
        `${KID_CALL}의 보물 상자는 가로 ${cm(a)}, 세로 ${cm(b)}인 직육면체 모양이고 부피는 ${cm3(volume)}예요. 이 상자의 높이는 몇 cm인가요?`,
      ]),
      visual: sketch(box, { width: cm(a), depth: cm(b), height: '?' }),
      hint: '부피는 밑면의 넓이에 높이를 곱한 값이에요. 먼저 가로와 세로로 밑면의 넓이를 구해 보세요.',
      correctAnswer: c,
      explanations: steps(
        ['밑면의 넓이', `밑면의 넓이는 가로 × 세로예요.\n${a} × ${b} = ${cm2(a * b)}`],
        [
          '높이 구하는 방법',
          '밑면의 넓이 × 높이 = 부피예요.\n그래서 부피를 밑면의 넓이로 나누면 높이가 나와요.',
        ],
        ['높이 구하기', `${divide(volume, a * b)}, 높이는 ${cm(c)}예요.`],
      ),
    };
  }

  if (type === 'net_areas') {
    const box = pickBox(2, 6);
    const [a, b, c] = box;
    const bottom = a * b;
    const side = 2 * (a + b) * c;
    const total = surfaceOf(box);
    return {
      ...base,
      subtopic: '전개도로 겉넓이 구하기',
      question: `직육면체의 전개도에서 한 밑면의 넓이는 ${cm2(bottom)}, 옆면 4개의 넓이의 합은 ${cm2(side)}예요. 이 직육면체의 겉넓이는 몇 cm²인가요?`,
      visual: { kind: 'cuboid-net', size: box },
      hint: '겉넓이는 여섯 면의 넓이를 모두 더한 값이에요. 전개도에서 밑면이 몇 개인지 세어 보세요.',
      correctAnswer: total,
      explanations: steps(
        [
          '두 밑면의 넓이',
          `밑면은 위와 아래에 2개 있고, 서로 합동(모양과 크기가 같음)이에요.\n${bottom} × 2 = ${cm2(bottom * 2)}${inHead(bottom, 2)}`,
        ],
        [
          '옆면의 넓이 더하기',
          `여기에 옆면 4개의 넓이 ${cm2(side)}를 더하면 겉넓이예요.\n${bottom * 2} + ${side} = ${cm2(total)}`,
        ],
      ),
    };
  }

  if (type === 'compare') {
    const small = (x: Box) => volumeOf(x) >= 20 && volumeOf(x) <= 120;
    const first = pickBox(2, 6, small);
    const second = pickBox(2, 6, (x) => small(x) && volumeOf(x) !== volumeOf(first));
    const [v, w] = [volumeOf(first), volumeOf(second)];
    const [large, less] = [Math.max(v, w), Math.min(v, w)];
    return {
      ...base,
      subtopic: '두 직육면체의 부피 비교',
      question: `가 상자는 ${edgesText(first)}이고, 나 상자는 ${edgesText(second)}인 직육면체 모양이에요. 두 상자의 부피의 차는 몇 cm³인가요?`,
      hint: '부피의 차는 큰 부피에서 작은 부피를 뺀 값이에요. 먼저 두 상자의 부피를 각각 구해 보세요.',
      correctAnswer: large - less,
      explanations: steps(
        [
          '가 상자의 부피',
          `가로, 세로, 높이를 차례로 곱해요.\n${product(first)}\n가 상자의 부피는 ${cm3(v)}예요.`,
        ],
        [
          '나 상자의 부피',
          `같은 방법으로 구해요.\n${product(second)}\n나 상자의 부피는 ${cm3(w)}예요.`,
        ],
        [
          '부피의 차 구하기',
          `${v > w ? '가' : '나'} 상자가 더 커요. 큰 부피에서 작은 부피를 빼요.\n${large} - ${less} = ${cm3(large - less)}`,
        ],
      ),
    };
  }

  if (type === 'meter_and_cm') {
    if (Math.random() < 0.5) {
      const count = randomInt(2, 9);
      return {
        ...base,
        subtopic: 'm³와 cm³의 관계',
        question: `한 모서리가 100cm인 정육면체의 부피는 1m³예요. ${count}000000cm³는 몇 m³인가요?`,
        visual: sketch([1, 1, 1], { width: '100cm' }),
        hint: '한 모서리가 100cm인 정육면체의 부피를 cm³로 먼저 구해 보세요. 그 값이 1m³와 같아요.',
        correctAnswer: count,
        explanations: steps(
          [
            '1m³를 cm³로 나타내기',
            '한 모서리가 100cm인 정육면체의 부피를 cm³로 구해요.\n100 × 100 × 100 = 1000000cm³\n그래서 1m³ = 1000000cm³예요.',
          ],
          [
            '1000000이 몇 개인지 알아보기',
            `${josa(`${count}000000`, '은')} 1000000이 ${count}개인 수예요.\n그래서 ${count}000000cm³ = ${count}m³예요.`,
          ],
        ),
      };
    }
    const edge = pickOne([1, 2, 4, 5, 10, 20, 25, 50]);
    const count = 100 / edge;
    return {
      ...base,
      subtopic: '1m³를 채우는 정육면체',
      question: `한 모서리가 ${cm(edge)}인 정육면체 블록이 있어요. 부피가 1m³인 정육면체 모양 상자의 한 모서리를 따라 이 블록을 한 줄로 놓으면 몇 개 놓을 수 있나요?`,
      visual: sketch([1, 1, 1], { width: '1m' }),
      hint: '부피가 1m³인 정육면체는 한 모서리가 1m예요. 블록의 길이가 cm니까 1m도 cm로 바꿔 보세요.',
      correctAnswer: count,
      explanations: steps(
        [
          '상자의 한 모서리를 cm로 나타내기',
          '부피가 1m³인 정육면체는 한 모서리가 1m예요.\n1m = 100cm',
        ],
        [
          '한 줄에 놓이는 수',
          `100cm 안에 ${cm(edge)}가 몇 번 들어가는지 나눗셈으로 구해요.\n100 ÷ ${edge} = ${count}개`,
        ],
      ),
    };
  }

  if (type === 'same_volume') {
    // Two different boxes of equal volume, the height of the second one is asked
    for (;;) {
      const first = pickBox(2, 8, (x) => volumeOf(x) <= 160);
      const volume = volumeOf(first);
      const [d, e] = [randomInt(2, 9), randomInt(2, 9)];
      const height = volume / (d * e);
      const second: Box = [d, e, height];
      if (!Number.isInteger(height) || height < 2 || height > 10) continue;
      if (d === height || e === height || sorted(first) === sorted(second)) continue;
      const clay = Math.random() < 0.5;
      const [old, fresh] = clay ? ['처음 찰흙', '새 직육면체'] : ['직육면체 가', '직육면체 나'];
      return {
        ...base,
        subtopic: '부피가 같은 직육면체의 높이',
        question: clay
          ? `${edgesText(first)}인 직육면체 모양 찰흙이 있어요. 이 찰흙을 모두 사용해 가로 ${cm(d)}, 세로 ${cm(e)}인 직육면체를 새로 만들면 높이는 몇 cm인가요?`
          : `${edgesText(first)}인 직육면체 가와 부피가 같은 직육면체 나가 있어요. 직육면체 나의 가로가 ${cm(d)}, 세로가 ${cm(e)}일 때 높이는 몇 cm인가요?`,
        visual: sketch(second, { width: cm(d), depth: cm(e), height: '?' }),
        hint: clay
          ? '찰흙은 모양을 바꾸어도 부피가 그대로예요. 먼저 처음 찰흙의 부피를 구해 보세요.'
          : '두 직육면체는 모양이 달라도 부피가 같아요. 먼저 직육면체 가의 부피를 구해 보세요.',
        correctAnswer: height,
        explanations: steps(
          [
            `${old}의 부피`,
            `가로, 세로, 높이를 차례로 곱해요.\n${product(first)}\n${old}의 부피는 ${cm3(volume)}예요.`,
          ],
          [`${fresh}의 밑면의 넓이`, `밑면의 넓이는 가로 × 세로예요.\n${d} × ${e} = ${cm2(d * e)}`],
          [
            '높이 구하는 방법',
            `부피가 같으니까 ${fresh}의 부피도 ${cm3(volume)}예요.\n부피를 밑면의 넓이로 나누면 높이가 나와요.`,
          ],
          ['높이 구하기', `${divide(volume, d * e)}, 높이는 ${cm(height)}예요.`],
        ),
      };
    }
  }

  if (type === 'net_lengths') {
    const box = pickBox(2, 7, (x) => surfaceOf(x) <= 160);
    const [a, b, c] = box;
    const around = (a + b) * 2;
    const side = around * c;
    const askSide = Math.random() < 0.4;
    const sideSteps: Step[] = [
      [
        '옆면을 이은 직사각형의 가로',
        `옆면 4개의 가로는 ${a === b ? `모두 ${cm(a)}` : `차례로 ${cm(b)}, ${cm(a)}, ${cm(b)}, ${cm(a)}`}예요.\n모두 이으면 밑면의 둘레와 같아요.\n${b} + ${a} + ${b} + ${a} = ${cm(around)}`,
      ],
      [
        '옆면의 넓이',
        `이 직사각형의 세로는 직육면체의 높이 ${cm(c)}예요.\n${around} × ${c} = ${cm2(side)}${inHead(around, c)}`,
      ],
    ];
    const bottom =
      a === b ? `한 변이 ${cm(a)}인 정사각형` : `가로 ${cm(a)}, 세로 ${cm(b)}인 직사각형`;
    return {
      ...base,
      subtopic: askSide ? '전개도에서 옆면의 넓이' : '전개도로 겉넓이 구하기',
      question: askSide
        ? `${edgesText(box)}인 직육면체의 전개도에서 옆면 4개를 이은 직사각형의 넓이는 몇 cm²인가요?`
        : `그림은 ${edgesText(box)}인 직육면체의 전개도예요. 이 직육면체의 겉넓이는 몇 cm²인가요?`,
      visual: { kind: 'cuboid-net', size: box, labels: edgeLabels(box) },
      hint: askSide
        ? '전개도에서 옆면 4개는 한 줄로 이어져 긴 직사각형이 돼요. 이 직사각형의 가로가 밑면의 무엇과 같은지 살펴보세요.'
        : '겉넓이는 옆면 4개와 밑면 2개의 넓이를 더한 값이에요. 전개도에서 한 줄로 이어진 옆면 4개를 긴 직사각형 하나로 보고 넓이부터 구해 보세요.',
      correctAnswer: askSide ? side : surfaceOf(box),
      explanations: askSide
        ? steps(...sideSteps)
        : steps(
            ...sideSteps,
            [
              '두 밑면의 넓이',
              `밑면은 ${bottom}이고 2개 있어요.\n${a} × ${b} × 2 = ${a * b} × 2 = ${cm2(a * b * 2)}${inHead(a * b, 2)}`,
            ],
            [
              '겉넓이 구하기',
              `옆면의 넓이와 두 밑면의 넓이를 더해요.\n${side} + ${a * b * 2} = ${cm2(surfaceOf(box))}`,
            ],
          ),
    };
  }

  if (type === 'stretch') {
    const box = pickBox(2, 6);
    const times = pickOne([2, 3]);
    const each = times * times;
    const visual = sketch(box, edgeLabels(box));
    if (Math.random() < 0.3) {
      return {
        ...base,
        subtopic: '모서리를 늘린 직육면체의 겉넓이',
        question: `${edgesText(box)}인 직육면체의 모든 모서리의 길이를 ${times}배로 늘리면 겉넓이는 처음의 몇 배가 되나요?`,
        visual,
        hint: '면마다 가로와 세로가 모두 늘어나요. 한 면의 넓이가 몇 배가 되는지 먼저 생각해 보세요.',
        correctAnswer: each,
        explanations: steps(
          [
            '한 면의 넓이 비교하기',
            `한 면의 가로와 세로가 둘 다 ${times}배로 늘어나요.\n그래서 한 면의 넓이는 ${times} × ${times} = ${each}배가 돼요.`,
          ],
          [
            '겉넓이 비교하기',
            `여섯 면이 모두 ${each}배씩 넓어지니까 겉넓이도 처음의 ${each}배예요.`,
          ],
        ),
      };
    }
    const [p, q] = shuffle(EDGE_NAMES);
    // Each stretched edge with how many times longer it gets
    const change = pickOne<{ text: string; grown: [name: string, factor: number][] }>([
      {
        text: `모든 모서리의 길이를 ${times}배로`,
        grown: EDGE_NAMES.map((name): [string, number] => [name, times]),
      },
      {
        text: `${p}와 ${q}를 각각 ${times}배로`,
        grown: [
          [p, times],
          [q, times],
        ],
      },
      {
        text: `${p}를 2배, ${q}를 3배로`,
        grown: [
          [p, 2],
          [q, 3],
        ],
      },
    ]);
    const [[name, factor], ...rest] = change.grown;
    const factors = change.grown.map(([, f]) => f);
    const answer = factors.reduce((x, y) => x * y, 1);
    return {
      ...base,
      subtopic: '모서리를 늘린 직육면체의 부피',
      question: `${edgesText(box)}인 직육면체의 ${change.text} 늘리면 부피는 처음의 몇 배가 되나요?`,
      visual,
      hint: '길이 하나를 몇 배로 늘리면 부피도 그만큼 늘어나요. 늘어난 길이마다 부피가 몇 배가 되는지 차례로 생각해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '길이 하나를 늘리면',
          `${name}를 ${factor}배로 늘리면 처음 상자 ${factor}개를 이어 붙인 것과 같아요.\n그래서 부피가 ${factor}배가 돼요.`,
        ],
        [
          '나머지 길이도 늘리기',
          rest
            .map(([n, f], i) => `${n}도 ${f}배로 늘리면 부피가 ${i ? '또' : '다시'} ${f}배가 돼요.`)
            .join('\n'),
        ],
        [
          '몇 배인지 곱하기',
          `몇 배씩 늘어났는지를 모두 곱해요.\n${factors.join(' × ')} = ${answer}\n부피는 처음의 ${answer}배예요.`,
        ],
      ),
    };
  }

  if (type === 'face_from_surface') {
    if (Math.random() < 0.35) {
      const edge = randomInt(2, 5);
      const area = edge * edge;
      const askEdge = Math.random() < 0.5;
      const faceStep: Step = [
        '한 면의 넓이',
        `겉넓이를 6으로 나누면 한 면의 넓이예요.\n${area * 6} ÷ 6 = ${cm2(area)}`,
      ];
      const sixFaces: Step = [
        '정육면체의 면 살펴보기',
        '정육면체는 똑같은 정사각형 면 6개로 둘러싸여 있어요.\n그래서 겉넓이는 한 면의 넓이의 6배예요.',
      ];
      return {
        ...base,
        subtopic: askEdge ? '겉넓이로 한 모서리 구하기' : '겉넓이로 한 면의 넓이 구하기',
        question: `겉넓이가 ${cm2(area * 6)}인 정육면체의 ${askEdge ? '한 모서리는 몇 cm' : '한 면의 넓이는 몇 cm²'}인가요?`,
        visual: sketch([edge, edge, edge], askEdge ? { width: '?' } : undefined),
        hint: askEdge
          ? '정육면체는 크기가 같은 정사각형 면으로 둘러싸여 있어요. 면이 몇 개인지 떠올리고, 한 면의 넓이부터 구해 보세요.'
          : '정육면체의 겉넓이는 크기가 같은 정사각형 면 여러 개의 넓이를 더한 값이에요. 면이 모두 몇 개인지 떠올려 보세요.',
        correctAnswer: askEdge ? edge : area,
        explanations: askEdge
          ? steps(sixFaces, faceStep, [
              '한 모서리의 길이',
              `정사각형의 넓이는 한 변을 두 번 곱한 값이에요.\n두 번 곱해서 ${josa(area, '이')} 되는 수를 찾아요.\n${edge} × ${edge} = ${area}\n그래서 한 모서리는 ${cm(edge)}예요.`,
            ])
          : steps(sixFaces, faceStep),
      };
    }
    const box = pickBox(2, 6);
    const [a, b, c] = box;
    const half = surfaceOf(box) / 2;
    const known = a * c + b * c;
    return {
      ...base,
      subtopic: '겉넓이로 한 면의 넓이 구하기',
      question: `겉넓이가 ${cm2(half * 2)}인 직육면체가 있어요. 한 꼭짓점에서 만나는 세 면 중 두 면의 넓이가 ${cm2(a * c)}, ${cm2(b * c)}일 때 나머지 한 면(색칠한 면)의 넓이는 몇 cm²인가요?`,
      visual: sketch(box, undefined, 'top'),
      hint: '직육면체는 마주 보는 면끼리 모양과 크기가 같아요. 한 꼭짓점에서 만나는 세 면의 넓이의 합이 겉넓이의 얼마만큼인지 생각해 보세요.',
      correctAnswer: a * b,
      explanations: steps(
        [
          '세 면의 넓이의 합',
          `세 면과 똑같은 면이 맞은편에 하나씩 더 있어요.\n그래서 세 면의 넓이의 합은 겉넓이의 절반이에요.\n${half * 2} ÷ 2 = ${cm2(half)}`,
        ],
        [
          '아는 두 면의 넓이 더하기',
          `문제에 나온 두 면의 넓이를 더해요.\n${a * c} + ${b * c} = ${cm2(known)}`,
        ],
        [
          '나머지 한 면의 넓이',
          `세 면의 합에서 아는 두 면의 넓이를 빼요.\n${half} - ${known} = ${cm2(a * b)}`,
        ],
      ),
    };
  }

  if (type === 'pack') {
    if (Math.random() < 0.5) {
      const edge = randomInt(2, 5);
      const counts = pickBox(1, 4, (x) => volumeOf(x) >= 6);
      const box = counts.map((n) => n * edge) as Box;
      const total = volumeOf(counts);
      return {
        ...base,
        subtopic: '상자에 넣을 수 있는 정육면체의 수',
        question: `${edgesText(box)}인 직육면체 모양 상자에 한 모서리가 ${cm(edge)}인 정육면체 모양 ${pickOne(['블록을', '초콜릿을', '주사위를'])} 빈틈없이 가득 넣으면 모두 몇 개 들어가나요?`,
        visual: sketch(box, edgeLabels(box)),
        hint: '상자의 가로 한 줄에 정육면체가 몇 개 놓이는지부터 구해 보세요. 세로와 높이도 같은 방법으로 알 수 있어요.',
        correctAnswer: total,
        explanations: steps(
          [
            '가로, 세로, 높이에 놓이는 수',
            `상자의 길이를 정육면체의 한 모서리 ${cm(edge)}로 나누어요.\n${EDGE_NAMES.map(
              (name, i) => `${name}: ${box[i]} ÷ ${edge} = ${counts[i]}개`,
            ).join('\n')}`,
          ],
          [
            '모두 곱하기',
            `한 층에 ${counts[0]} × ${counts[1]} = ${counts[0] * counts[1]}개씩 ${counts[2]}층으로 놓여요.\n${product(counts)}\n모두 ${total}개 들어가요.`,
          ],
        ),
      };
    }
    // Boxes measured in m and filled with cubes measured in cm; finer cubes only fit the 1m³ box
    const edge = pickOne([20, 25, 50, 50]);
    const box: Box =
      edge === 50 && Math.random() < 0.8 ? pickBox(1, 3, (x) => volumeOf(x) <= 12) : [1, 1, 1];
    const counts = box.map((n) => (n * 100) / edge) as Box;
    const total = volumeOf(counts);
    const cube = volumeOf(box) === 1;
    return {
      ...base,
      subtopic: 'm로 잰 상자에 넣을 수 있는 정육면체의 수',
      question: `${cube ? '한 모서리가 1m인 정육면체' : `가로 ${box[0]}m, 세로 ${box[1]}m, 높이 ${box[2]}m인 직육면체`} 모양 상자에 한 모서리가 ${cm(edge)}인 정육면체 모양 블록을 빈틈없이 가득 넣으면 모두 몇 개 들어가나요?`,
      visual: sketch(
        box,
        cube ? { width: '1m' } : { width: `${box[0]}m`, depth: `${box[1]}m`, height: `${box[2]}m` },
      ),
      hint: '상자는 m로, 블록은 cm로 재었어요. 먼저 단위를 cm로 맞추고, 가로 한 줄에 블록이 몇 개 놓이는지 구해 보세요.',
      correctAnswer: total,
      explanations: steps(
        [
          '단위를 cm로 맞추기',
          cube
            ? '1m = 100cm라서 상자의 한 모서리는 100cm예요.'
            : `1m = 100cm라서 상자는 ${EDGE_NAMES.map((name, i) => `${name} ${cm(box[i] * 100)}`).join(', ')}예요.`,
        ],
        [
          cube ? '한 모서리에 놓이는 수' : '가로, 세로, 높이에 놓이는 수',
          `상자의 길이를 블록의 한 모서리 ${cm(edge)}로 나누어요.\n${
            cube
              ? `100 ÷ ${edge} = ${counts[0]}개`
              : EDGE_NAMES.map(
                  (name, i) => `${name}: ${box[i] * 100} ÷ ${edge} = ${counts[i]}개`,
                ).join('\n')
          }`,
        ],
        [
          '모두 곱하기',
          `${cube ? `가로, 세로, 높이에 모두 ${counts[0]}개씩 놓여요.` : '가로, 세로, 높이에 놓이는 수를 곱해요.'}\n${product(counts)}\n모두 ${total}개 들어가요.`,
        ],
      ),
    };
  }

  if (type === 'largest_cube') {
    const box = pickBox(2, 9, (x) => Math.min(...x) <= 5);
    const edge = Math.min(...box);
    const volume = edge ** 3;
    return {
      ...base,
      subtopic: '잘라 만든 가장 큰 정육면체의 부피',
      question: `${edgesText(box)}인 직육면체 모양 ${pickOne(['떡을', '두부를', '치즈를', '나무토막을'])} 잘라 정육면체 1개를 만들려고 해요. 만들 수 있는 가장 큰 정육면체의 부피는 몇 cm³인가요?`,
      visual: sketch(box, edgeLabels(box)),
      hint: '정육면체는 모서리의 길이가 모두 같아요. 한 모서리를 가장 길게 하려면 가로, 세로, 높이 중 어느 길이에 맞추어야 할까요?',
      correctAnswer: volume,
      explanations: steps(
        [
          '정육면체의 한 모서리 정하기',
          `정육면체는 가로, 세로, 높이가 모두 같아야 해요.\n그래서 한 모서리는 가장 짧은 길이인 ${cm(edge)}보다 길 수 없어요.`,
        ],
        [
          '정육면체의 부피',
          `한 모서리가 ${cm(edge)}일 때 가장 커요.\n${product([edge, edge, edge])}\n부피는 ${cm3(volume)}예요.`,
        ],
      ),
    };
  }

  // mixed_units: one edge of 1m or 2m is given in cm. Two edges of 1m would leave the third as the answer
  const box = pickBox(
    1,
    6,
    (x) =>
      Math.min(...x) <= 2 &&
      x.filter((edge) => edge === 1).length < 2 &&
      volumeOf(x) >= 6 &&
      volumeOf(x) <= 72,
  );
  const inCm = pickOne([0, 1, 2].filter((i) => box[i] <= 2));
  const [width, depth, height] = box.map((n, i) => (i === inCm ? cm(n * 100) : `${n}m`));
  const volume = volumeOf(box);
  return {
    ...base,
    subtopic: '단위를 m로 바꾸어 부피 구하기',
    question: `가로 ${width}, 세로 ${depth}, 높이 ${height}인 직육면체의 부피는 몇 m³인가요?`,
    visual: sketch(box, { width, depth, height }),
    hint: '길이의 단위가 섞여 있어요. 부피를 m³로 구하려면 길이를 모두 어떤 단위로 맞추어야 할지 생각해 보세요.',
    correctAnswer: volume,
    explanations: steps(
      [
        '길이의 단위를 m로 맞추기',
        `부피를 m³로 구하니까 길이를 모두 m로 맞춰요.\n100cm = 1m라서 ${EDGE_NAMES[inCm]} ${box[inCm] * 100}cm는 ${box[inCm]}m예요.`,
      ],
      [
        '부피 구하기',
        `가로, 세로, 높이를 차례로 곱해요.\n${product(box)}\n부피는 ${volume}m³예요.`,
      ],
    ),
  };
}
