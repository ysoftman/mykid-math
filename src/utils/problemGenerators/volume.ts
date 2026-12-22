import type { Difficulty, Problem, ProblemVisual } from '../../types/math';
import { josa, pickOne, randomInt, type Step, shuffle, steps } from '../mathHelpers';
import { KID_CALL } from '../profile';

type Box = [width: number, depth: number, height: number];
type EdgeLabels = Extract<ProblemVisual, { kind: 'cuboid' }>['labels'];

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

const VOLUME_HINT =
  '부피는 한 모서리가 1cm인 쌓기나무가 몇 개 들어가는지와 같아요. 직육면체의 부피 = 가로 × 세로 × 높이';
const volumeSteps = (box: Box): Step[] => [
  ['한 층에 놓이는 쌓기나무의 수', `가로 × 세로 = ${box[0]} × ${box[1]} = ${box[0] * box[1]}개`],
  [
    '높이만큼 쌓기',
    `${box[0] * box[1]} × ${box[2]} = ${volumeOf(box)}이므로 ${cm3(volumeOf(box))}`,
  ],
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
    return {
      ...base,
      subtopic: '쌓기나무로 부피 구하기',
      question: pickOne([
        '한 모서리가 1cm인 쌓기나무를 빈틈없이 쌓아 만든 직육면체예요. 이 직육면체의 부피는 몇 cm³인가요?',
        `한 모서리가 1cm인 쌓기나무를 한 층에 ${a * b}개씩 ${c}층으로 쌓아 직육면체를 만들었어요. 이 직육면체의 부피는 몇 cm³인가요?`,
      ]),
      visual: cubes(box),
      hint: '한 모서리가 1cm인 정육면체의 부피는 1cm³예요. 한 층에 놓인 쌓기나무의 수에 층수를 곱해 보세요.',
      correctAnswer: volume,
      explanations: steps(
        ['한 층에 놓인 쌓기나무의 수', `가로 ${a}개, 세로 ${b}줄이므로 ${a} × ${b} = ${a * b}개`],
        ['전체 쌓기나무의 수', `${c}층으로 쌓았으므로 ${a * b} × ${c} = ${volume}개`],
        [
          '부피 구하기',
          `쌓기나무 1개의 부피가 1cm³이므로 쌓기나무 ${volume}개의 부피는 ${cm3(volume)}예요.`,
        ],
      ),
    };
  }

  if (type === 'volume') {
    if (Math.random() < 0.3) {
      const edge = easy ? randomInt(2, 4) : randomInt(2, 5);
      const volume = edge ** 3;
      const askEdge = !easy && Math.random() < 0.6;
      return {
        ...base,
        subtopic: '정육면체의 부피',
        question: askEdge
          ? `부피가 ${cm3(volume)}인 정육면체의 한 모서리는 몇 cm인가요?`
          : `한 모서리가 ${cm(edge)}인 정육면체의 부피는 몇 cm³인가요?`,
        visual: sketch([edge, edge, edge], { width: askEdge ? '?' : cm(edge) }),
        hint: `정육면체의 부피 = 한 모서리 × 한 모서리 × 한 모서리${askEdge ? '. 같은 수를 세 번 곱해서 부피가 되는 수를 찾아보세요.' : ''}`,
        correctAnswer: askEdge ? edge : volume,
        explanations: askEdge
          ? steps(
              [
                '같은 수를 세 번 곱해 보기',
                `같은 수를 세 번 곱해 ${josa(volume, '이')} 되는 수를 찾으면 ${edge} × ${edge} × ${edge} = ${volume}`,
              ],
              ['한 모서리 구하기', `한 모서리는 ${cm(edge)}예요.`],
            )
          : steps(
              ['한 밑면의 넓이', `${edge} × ${edge} = ${cm2(edge * edge)}`],
              ['높이만큼 곱하기', `${edge * edge} × ${edge} = ${cm3(volume)}`],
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
      hint: '가로 × 세로가 밑면의 넓이예요. 직육면체의 부피 = 밑면의 넓이 × 높이',
      correctAnswer: area * height,
      explanations: steps(
        [
          '밑면의 넓이 알아보기',
          `밑면의 넓이는 가로 × 세로이고, 문제에 ${cm2(area)}로 나와 있어요.`,
        ],
        ['밑면의 넓이 × 높이', `${area} × ${height} = ${cm3(area * height)}`],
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
      explanations: steps(
        ['한 층에 놓이는 정육면체의 수', `${a} × ${b} = ${a * b}개`],
        ['부피 구하기', `${a * b} × ${c} = ${volume}이므로 ${volume}m³`],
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
        hint: '정육면체는 합동인 정사각형 면 6개로 둘러싸여 있어요. 정육면체의 겉넓이 = 한 면의 넓이 × 6',
        correctAnswer: area * 6,
        explanations: steps(
          ['한 면의 넓이', `${edge} × ${edge} = ${cm2(area)}`],
          ['합동인 면 6개의 넓이', `${area} × 6 = ${cm2(area * 6)}`],
        ),
      };
    }
    const box = easy ? pickBox(1, 4) : pickBox(2, 6, (x) => surfaceOf(x) > 60);
    const [a, b, c] = box;
    const faces = [a * b, b * c, a * c];
    const sum = faces[0] + faces[1] + faces[2];
    return {
      ...base,
      subtopic: '직육면체의 겉넓이',
      question: pickOne([
        `${edgesText(box)}인 직육면체의 겉넓이는 몇 cm²인가요?`,
        `${edgesText(box)}인 직육면체 모양 상자의 모든 면에 빈틈없이 색종이를 붙이려고 해요. 필요한 색종이의 넓이는 몇 cm²인가요?`,
      ]),
      visual: sketch(box, edgeLabels(box)),
      hint: '직육면체는 마주 보는 면끼리 합동이에요. 직육면체의 겉넓이 = (한 꼭짓점에서 만나는 세 면의 넓이의 합) × 2',
      correctAnswer: sum * 2,
      explanations: steps(
        [
          '한 꼭짓점에서 만나는 세 면의 넓이',
          `가로 × 세로 = ${a} × ${b} = ${cm2(faces[0])}, 세로 × 높이 = ${b} × ${c} = ${cm2(faces[1])}, 가로 × 높이 = ${a} × ${c} = ${cm2(faces[2])}`,
        ],
        ['세 면의 넓이의 합 × 2', `(${faces.join(' + ')}) × 2 = ${sum} × 2 = ${cm2(sum * 2)}`],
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
      hint: '부피 = 밑면의 넓이 × 높이예요. 밑면의 넓이를 먼저 구하고, 부피를 밑면의 넓이로 나눠 보세요.',
      correctAnswer: c,
      explanations: steps(
        ['밑면의 넓이', `${a} × ${b} = ${cm2(a * b)}`],
        ['부피를 밑면의 넓이로 나누기', `${volume} ÷ ${a * b} = ${c}이므로 높이는 ${cm(c)}예요.`],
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
      hint: '직육면체의 밑면은 2개이고 서로 합동이에요. 직육면체의 겉넓이 = 한 밑면의 넓이 × 2 + 옆면의 넓이',
      correctAnswer: total,
      explanations: steps(
        ['두 밑면의 넓이', `${bottom} × 2 = ${cm2(bottom * 2)}`],
        ['옆면의 넓이 더하기', `${bottom * 2} + ${side} = ${cm2(total)}`],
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
      hint: '두 상자의 부피를 가로 × 세로 × 높이로 각각 구한 다음, 큰 부피에서 작은 부피를 빼 보세요.',
      correctAnswer: large - less,
      explanations: steps(
        ['가 상자의 부피', `${first.join(' × ')} = ${cm3(v)}`],
        ['나 상자의 부피', `${second.join(' × ')} = ${cm3(w)}`],
        [
          '부피의 차 구하기',
          `${v > w ? '가' : '나'} 상자의 부피가 더 크고, 차는 ${large} - ${less} = ${cm3(large - less)}예요.`,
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
        hint: '1m = 100cm이므로 1m³ = 100 × 100 × 100 = 1000000cm³예요. 1000000이 몇 개인지 세어 보세요.',
        correctAnswer: count,
        explanations: steps(
          [
            '1m³를 cm³로 나타내기',
            '한 모서리가 1m인 정육면체의 한 모서리는 100cm이므로 1m³ = 100 × 100 × 100 = 1000000cm³예요.',
          ],
          [
            '1000000이 몇 개인지 알아보기',
            `${josa(`${count}000000`, '은')} 1000000이 ${count}개이므로 ${count}m³예요.`,
          ],
        ),
      };
    }
    const edge = pickOne([1, 2, 4, 5, 10, 20, 25, 50]);
    const count = 100 / edge;
    return {
      ...base,
      subtopic: '1m³를 채우는 정육면체',
      question: `한 모서리가 ${cm(edge)}인 정육면체를 부피가 1m³인 정육면체 모양 상자의 한 모서리를 따라 한 줄로 놓으면 몇 개를 놓을 수 있나요?`,
      visual: sketch([1, 1, 1], { width: '1m' }),
      hint: '부피가 1m³인 정육면체의 한 모서리는 1m예요. 1m를 cm로 바꾸어 나눠 보세요.',
      correctAnswer: count,
      explanations: steps(
        ['한 모서리의 길이를 cm로 나타내기', '부피가 1m³인 정육면체의 한 모서리는 1m = 100cm예요.'],
        ['한 줄에 놓이는 수', `100 ÷ ${edge} = ${count}개`],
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
      return {
        ...base,
        subtopic: '부피가 같은 직육면체의 높이',
        question: pickOne([
          `${edgesText(first)}인 직육면체 모양 찰흙이 있어요. 이 찰흙을 모두 사용해 가로 ${cm(d)}, 세로 ${cm(e)}인 직육면체를 새로 만들면 높이는 몇 cm인가요?`,
          `${edgesText(first)}인 직육면체와 부피가 같은 직육면체가 있어요. 이 직육면체의 가로가 ${cm(d)}, 세로가 ${cm(e)}일 때 높이는 몇 cm인가요?`,
        ]),
        visual: sketch(second, { width: cm(d), depth: cm(e), height: '?' }),
        hint: '모양이 달라도 부피는 같아요. 처음 직육면체의 부피를 구한 다음, 새 직육면체의 밑면의 넓이로 나눠 보세요.',
        correctAnswer: height,
        explanations: steps(
          ['처음 직육면체의 부피', `${first.join(' × ')} = ${cm3(volume)}`],
          ['새 직육면체의 밑면의 넓이', `${d} × ${e} = ${cm2(d * e)}`],
          ['높이 구하기', `${volume} ÷ ${d * e} = ${height}이므로 높이는 ${cm(height)}예요.`],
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
        `옆면 4개를 이은 직사각형의 가로는 밑면의 둘레와 같아요. (${a} + ${b}) × 2 = ${cm(around)}`,
      ],
      ['옆면의 넓이', `세로는 직육면체의 높이와 같으므로 ${around} × ${c} = ${cm2(side)}`],
    ];
    return {
      ...base,
      subtopic: askSide ? '전개도에서 옆면의 넓이' : '전개도로 겉넓이 구하기',
      question: askSide
        ? `${edgesText(box)}인 직육면체의 전개도에서 옆면 4개를 이은 직사각형의 넓이는 몇 cm²인가요?`
        : `그림은 ${edgesText(box)}인 직육면체의 전개도예요. 이 직육면체의 겉넓이는 몇 cm²인가요?`,
      visual: { kind: 'cuboid-net', size: box, labels: edgeLabels(box) },
      hint: `옆면 4개를 이으면 가로가 밑면의 둘레, 세로가 직육면체의 높이인 직사각형이 돼요.${askSide ? '' : ' 여기에 밑면 2개의 넓이를 더하면 겉넓이예요.'}`,
      correctAnswer: askSide ? side : surfaceOf(box),
      explanations: askSide
        ? steps(...sideSteps)
        : steps(
            ...sideSteps,
            ['두 밑면의 넓이', `${a} × ${b} = ${a * b}이므로 ${a * b} × 2 = ${cm2(a * b * 2)}`],
            ['겉넓이 구하기', `${side} + ${a * b * 2} = ${cm2(surfaceOf(box))}`],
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
            `면마다 가로와 세로가 각각 ${times}배가 되므로 한 면의 넓이는 ${times} × ${times} = ${each}배가 돼요.`,
          ],
          [
            '겉넓이 비교하기',
            `여섯 면의 넓이가 모두 ${each}배가 되므로 겉넓이도 처음의 ${each}배예요.`,
          ],
        ),
      };
    }
    const [p, q] = shuffle(['가로', '세로', '높이']);
    const change = pickOne([
      { text: `모든 모서리의 길이를 ${times}배로`, factors: [times, times, times] },
      { text: `${p}와 ${q}를 각각 ${times}배로`, factors: [times, times] },
      { text: `${p}를 2배, ${q}를 3배로`, factors: [2, 3] },
    ]);
    const answer = change.factors.reduce((x, y) => x * y, 1);
    return {
      ...base,
      subtopic: '모서리를 늘린 직육면체의 부피',
      question: `${edgesText(box)}인 직육면체의 ${change.text} 늘리면 부피는 처음의 몇 배가 되나요?`,
      visual,
      hint: '부피 = 가로 × 세로 × 높이예요. 가로, 세로, 높이가 각각 몇 배가 되는지 보고 차례로 곱해 보세요.',
      correctAnswer: answer,
      explanations: steps(
        [
          '부피가 늘어나는 까닭',
          '부피는 가로 × 세로 × 높이이므로 가로, 세로, 높이 중 하나가 몇 배가 되면 부피도 그만큼 배가 돼요.',
        ],
        [
          '늘어난 만큼 차례로 곱하기',
          `${change.factors.join(' × ')} = ${answer}이므로 부피는 처음의 ${answer}배예요.`,
        ],
      ),
    };
  }

  if (type === 'face_from_surface') {
    if (Math.random() < 0.35) {
      const edge = randomInt(2, 5);
      const area = edge * edge;
      const askEdge = Math.random() < 0.5;
      const faceStep: Step = ['한 면의 넓이', `${area * 6} ÷ 6 = ${cm2(area)}`];
      const sixFaces: Step = [
        '정육면체의 면 살펴보기',
        '정육면체의 겉넓이는 합동인 정사각형 면 6개의 넓이의 합이에요.',
      ];
      return {
        ...base,
        subtopic: askEdge ? '겉넓이로 한 모서리 구하기' : '겉넓이로 한 면의 넓이 구하기',
        question: `겉넓이가 ${cm2(area * 6)}인 정육면체의 ${askEdge ? '한 모서리는 몇 cm' : '한 면의 넓이는 몇 cm²'}인가요?`,
        visual: sketch([edge, edge, edge], askEdge ? { width: '?' } : undefined),
        hint: `정육면체는 합동인 정사각형 면 6개로 둘러싸여 있어요. 겉넓이를 6으로 나누면 한 면의 넓이가 돼요.${askEdge ? ' 같은 수를 두 번 곱해 한 면의 넓이가 되는 수를 찾아보세요.' : ''}`,
        correctAnswer: askEdge ? edge : area,
        explanations: askEdge
          ? steps(faceStep, [
              '한 모서리의 길이',
              `같은 수를 두 번 곱해 ${josa(area, '이')} 되는 수를 찾으면 ${edge} × ${edge} = ${area}이므로 한 모서리는 ${cm(edge)}예요.`,
            ])
          : steps(sixFaces, faceStep),
      };
    }
    const box = pickBox(2, 6);
    const [a, b, c] = box;
    const half = surfaceOf(box) / 2;
    return {
      ...base,
      subtopic: '겉넓이로 한 면의 넓이 구하기',
      question: `겉넓이가 ${cm2(half * 2)}인 직육면체가 있어요. 한 꼭짓점에서 만나는 세 면 중 두 면의 넓이가 ${cm2(a * c)}, ${cm2(b * c)}일 때 나머지 한 면(색칠한 면)의 넓이는 몇 cm²인가요?`,
      visual: sketch(box, undefined, 'top'),
      hint: '직육면체는 마주 보는 면끼리 합동이에요. 겉넓이의 절반이 한 꼭짓점에서 만나는 세 면의 넓이의 합이에요.',
      correctAnswer: a * b,
      explanations: steps(
        ['세 면의 넓이의 합', `${half * 2} ÷ 2 = ${cm2(half)}`],
        ['나머지 한 면의 넓이', `${half} - ${a * c} - ${b * c} = ${cm2(a * b)}`],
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
        hint: '가로, 세로, 높이에 정육면체가 각각 몇 개씩 놓이는지 구한 다음 세 수를 곱해 보세요.',
        correctAnswer: total,
        explanations: steps(
          [
            '가로, 세로, 높이에 놓이는 수',
            ['가로', '세로', '높이']
              .map((name, i) => `${name} ${box[i]} ÷ ${edge} = ${counts[i]}개`)
              .join(', '),
          ],
          ['모두 곱하기', `${counts.join(' × ')} = ${total}개`],
        ),
      };
    }
    // Boxes measured in m and filled with cubes measured in cm; finer cubes only fit the 1m³ box
    const edge = pickOne([20, 25, 50, 50]);
    const box: Box =
      edge === 50 && Math.random() < 0.8 ? pickBox(1, 3, (x) => volumeOf(x) <= 12) : [1, 1, 1];
    const counts = box.map((n) => (n * 100) / edge);
    const total = counts.reduce((x, y) => x * y, 1);
    const cube = volumeOf(box) === 1;
    return {
      ...base,
      subtopic: 'm로 잰 상자에 넣을 수 있는 정육면체의 수',
      question: `${cube ? '한 모서리가 1m인 정육면체' : `가로 ${box[0]}m, 세로 ${box[1]}m, 높이 ${box[2]}m인 직육면체`} 모양 상자에 한 모서리가 ${cm(edge)}인 정육면체 모양 블록을 빈틈없이 가득 넣으면 모두 몇 개 들어가나요?`,
      visual: sketch(
        box,
        cube ? { width: '1m' } : { width: `${box[0]}m`, depth: `${box[1]}m`, height: `${box[2]}m` },
      ),
      hint: '1m = 100cm예요. 상자의 길이를 cm로 바꾸고, 가로, 세로, 높이에 블록이 각각 몇 개씩 놓이는지 구해 보세요.',
      correctAnswer: total,
      explanations: steps(
        [
          '가로, 세로, 높이에 놓이는 수',
          cube
            ? `1m = 100cm이므로 한 모서리에 100 ÷ ${edge} = ${counts[0]}개씩 놓여요.`
            : `1m = 100cm이므로 ${['가로', '세로', '높이']
                .map((name, i) => `${name} ${box[i] * 100} ÷ ${edge} = ${counts[i]}개`)
                .join(', ')}`,
        ],
        ['모두 곱하기', `${counts.join(' × ')} = ${total}개`],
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
          `정육면체의 한 모서리는 직육면체의 가장 짧은 모서리보다 길 수 없어요. 가장 짧은 길이가 ${cm(edge)}이므로 한 모서리를 ${cm(edge)}로 해요.`,
        ],
        ['정육면체의 부피', `${edge} × ${edge} × ${edge} = ${cm3(volume)}`],
      ),
    };
  }

  // mixed_units: one edge of 1m or 2m is given in cm
  const box = pickBox(1, 6, (x) => Math.min(...x) <= 2 && volumeOf(x) >= 6 && volumeOf(x) <= 72);
  const inCm = pickOne([0, 1, 2].filter((i) => box[i] <= 2));
  const [width, depth, height] = box.map((n, i) => (i === inCm ? cm(n * 100) : `${n}m`));
  const volume = volumeOf(box);
  return {
    ...base,
    subtopic: '단위를 m로 바꾸어 부피 구하기',
    question: `가로 ${width}, 세로 ${depth}, 높이 ${height}인 직육면체의 부피는 몇 m³인가요?`,
    visual: sketch(box, { width, depth, height }),
    hint: '100cm = 1m예요. 가로, 세로, 높이를 모두 m로 나타낸 다음 곱해 보세요.',
    correctAnswer: volume,
    explanations: steps(
      [
        '길이의 단위를 m로 맞추기',
        `100cm = 1m이므로 ${['가로', '세로', '높이'][inCm]} ${box[inCm] * 100}cm는 ${box[inCm]}m예요.`,
      ],
      ['부피 구하기', `${box.join(' × ')} = ${volume}이므로 ${volume}m³예요.`],
    ),
  };
}
