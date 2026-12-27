import type React from 'react';
import { useState } from 'react';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { GameIcon } from '../GameIcon';
import { LabConcept } from './LabConcept';

type LabMode = 'congruence' | 'line' | 'point';
type ShapePose = 'move' | 'flip' | 'turn';

// What each tab is about, in the words of the textbook
export const SYMMETRY_CONCEPTS: Record<LabMode, { points: string[]; example: string }> = {
  congruence: {
    points: [
      '모양과 크기가 같아서 포개었을 때 완전히 겹치는 두 도형을 합동이라고 해요.',
      '포개었을 때 겹치는 점, 변, 각이 대응점, 대응변, 대응각이에요.',
      '대응변의 길이는 서로 같고, 대응각의 크기도 서로 같아요.',
    ],
    example: '합동인 두 삼각형에서 변 ㄱㄴ이 5cm이면 대응변 ㄹㅁ도 5cm예요.',
  },
  line: {
    points: [
      '한 직선을 따라 접어서 완전히 겹치는 도형이 선대칭 도형이에요.',
      '그 직선을 대칭축이라고 해요. 대칭축은 여러 개일 수도 있어요.',
      '대칭축은 대응점끼리 이은 선분과 수직으로 만나고, 그 선분을 똑같이 둘로 나눠요.',
    ],
    example: '정사각형의 대칭축은 4개, 정삼각형의 대칭축은 3개예요.',
  },
  point: {
    points: [
      '한 점을 중심으로 180° 돌려서 처음 도형과 완전히 겹치는 도형이 점대칭 도형이에요.',
      '그 점을 대칭의 중심이라고 해요. 대칭의 중심은 1개뿐이에요.',
      '대칭의 중심은 대응점끼리 이은 선분을 똑같이 둘로 나눠요.',
    ],
    example: '평행사변형은 점대칭 도형이에요. 정삼각형은 점대칭 도형이 아니에요.',
  },
};

// What the two tabs with one figure say: above the picture, then under it before and after the button
export const SYMMETRY_NOTES = {
  line: {
    intro:
      '노란 선이 대칭축이에요. 도형을 대칭축을 따라 접으면 왼쪽 절반과 오른쪽 절반이 완전히 겹쳐요. 접기 전에 점선이 대칭축과 어떻게 만나는지 먼저 살펴보세요.',
    before:
      '점선은 대응점끼리 이은 선분이에요. 대칭축과 수직으로 만나고, 같은 표시를 한 두 부분은 길이가 같아요. 대칭축 위의 꼭짓점은 접어도 제자리예요.',
    after:
      '도형의 양쪽이 완전히 포개졌어요. 이 선이 대칭축이라는 뜻이에요. 점선은 오른쪽 절반이 있던 자리예요.',
  },
  point: {
    intro:
      '가운데 노란 점이 대칭의 중심이에요. 도형을 이 점을 중심으로 180° 돌리면 처음 도형과 완전히 겹쳐요. 돌리기 전에 점선이 어디를 지나는지 먼저 살펴보세요.',
    before:
      '점선은 대응점끼리 이은 선분이에요. 모두 대칭의 중심을 지나고, 같은 표시를 한 두 부분은 길이가 같아요. 돌릴 때 빨간 점이 어디로 가는지 지켜보세요.',
    after:
      '180° 돌렸더니 처음 도형과 완전히 겹쳤어요. 빨간 점은 맞은편 꼭짓점 자리로 갔어요. 점선은 도형이 처음 있던 자리예요.',
  },
};

const CONGRUENT_POINTS = '-65,-39 -4,-54 58,-24 38,35 -30,52 -63,8';

type Point = [number, number];

// The right half of the figure of the 선대칭 tab, from the top of the axis (x = 0) down to its bottom. The left
// half is drawn as its mirror image, so the two halves meet on the axis and make one figure.
export const LINE_HALF: Point[] = [
  [0, -72],
  [56, -40],
  [84, 12],
  [44, 62],
  [0, 78],
];
// The figure of the 점대칭 tab around its centre (0, 0): a parallelogram, which turns onto itself but has no
// line to fold it along, so the two ideas stay apart
export const POINT_FIGURE: Point[] = [
  [-95, -55],
  [45, -55],
  [95, 55],
  [-45, 55],
];

// Where the axis and the centre lie in their pictures. The views start at 0 0, so the point a shape is
// folded or turned around is the same in every browser.
const LINE_AXIS: Point = [170, 114];
const POINT_CENTER: Point = [170, 122];
const MOVING = 'transition-transform duration-700 motion-reduce:transition-none';

const pointsOf = (points: Point[]) => points.map(([x, y]) => `${x},${y}`).join(' ');

// Short strokes across the middle of the segment from a to b. Two segments with the same number of strokes
// are equally long.
function EqualMarks({ a, b, count }: { a: Point; b: Point; count: number }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return Array.from({ length: count }, (_, i) => {
    const along = (i - (count - 1) / 2) * 5;
    const [x, y] = [mx + ux * along, my + uy * along];
    return (
      <line
        key={along}
        x1={x - uy * 6}
        y1={y + ux * 6}
        x2={x + uy * 6}
        y2={y - ux * 6}
        strokeWidth="2"
      />
    );
  });
}

// One figure with the axis through its middle. Folded, the right half lies on the left half.
export function LineSymmetryPicture({ folded }: { folded: boolean }) {
  const [ax, ay] = LINE_AXIS;
  const right = LINE_HALF.map(([x, y]): Point => [ax + x, ay + y]);
  const left = LINE_HALF.map(([x, y]): Point => [ax - x, ay + y]);
  // A corner on the axis is its own match, so only the other corners get a dashed segment
  const pairs = LINE_HALF.filter(([x]) => x > 0);
  // The shortest segment gets one stroke on each part and the longest the most, so the marks have room
  const strokes = (x: number) => pairs.filter(([other]) => other <= x).length;
  const top = ay + LINE_HALF[0][1];
  const bottom = ay + (LINE_HALF.at(-1) as Point)[1];
  return (
    <svg
      viewBox="0 0 340 216"
      role="img"
      aria-label={
        folded
          ? '대칭축을 따라 접은 도형. 오른쪽 절반이 왼쪽 절반 위에 완전히 포개졌고, 오른쪽 절반이 있던 자리는 점선으로 남아 있어요.'
          : `대칭축이 가운데를 지나는 도형 하나. 왼쪽 절반과 오른쪽 절반이 대칭축에서 맞닿아 있고, 대응점끼리 이은 점선 ${pairs.length}개가 대칭축과 수직으로 만나요.`
      }
      className="mx-auto block w-full max-w-md tablet:max-w-xl"
    >
      <polygon
        points={pointsOf(left)}
        fill="#06b6d4"
        fillOpacity="0.84"
        stroke="#a5f3fc"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Where the right half lay, so that the folded figure still reads as one figure folded in half */}
      {folded && (
        <polygon
          points={pointsOf(right)}
          fill="none"
          stroke="#fecdd3"
          strokeWidth="2"
          strokeDasharray="6 5"
        />
      )}
      <polygon
        points={pointsOf(right)}
        fill="#fb7185"
        fillOpacity="0.75"
        stroke="#ffe4e6"
        strokeWidth="3"
        strokeLinejoin="round"
        style={{ transform: `scaleX(${folded ? -1 : 1})`, transformOrigin: `${ax}px ${ay}px` }}
        className={MOVING}
      />
      {!folded &&
        pairs.map(([x, y]) => (
          <g key={y} fill="#ffffff" stroke="#ffffff">
            <line
              x1={ax - x}
              y1={ay + y}
              x2={ax + x}
              y2={ay + y}
              strokeDasharray="4 4"
              strokeWidth="1.5"
            />
            {/* The right angle where the segment meets the axis */}
            <path d={`M ${ax + 9} ${ay + y} v -9 h -9`} fill="none" strokeWidth="1.5" />
            <EqualMarks a={[ax - x, ay + y]} b={[ax, ay + y]} count={strokes(x)} />
            <EqualMarks a={[ax, ay + y]} b={[ax + x, ay + y]} count={strokes(x)} />
            <circle cx={ax - x} cy={ay + y} r="3.5" />
            <circle cx={ax + x} cy={ay + y} r="3.5" />
          </g>
        ))}
      <line x1={ax} y1={top - 16} x2={ax} y2={bottom + 16} stroke="#fbbf24" strokeWidth="3" />
      <text x={ax} y={top - 24} fill="#fde68a" fontSize="14" textAnchor="middle">
        대칭축
      </text>
    </svg>
  );
}

// One figure with the centre inside it. Turned by 180°, it lies on the dashed outline of its first place.
export function PointSymmetryPicture({ turned }: { turned: boolean }) {
  const [cx, cy] = POINT_CENTER;
  const corners = POINT_FIGURE.map(([x, y]): Point => [cx + x, cy + y]);
  const [markX, markY] = corners[0];
  const half = corners.length / 2;
  // Each corner with the one across the centre
  const pairs = corners
    .slice(0, half)
    .map((corner, i): [Point, Point] => [corner, corners[i + half]]);
  const turn = {
    transform: `rotate(${turned ? 180 : 0}deg)`,
    transformOrigin: `${cx}px ${cy}px`,
  };
  const labelY = cy + Math.min(...POINT_FIGURE.map(([, y]) => y)) - 16;
  return (
    <svg
      viewBox="0 0 340 244"
      role="img"
      aria-label={
        turned
          ? '대칭의 중심으로 180도 돌린 평행사변형. 처음 자리를 나타내는 점선과 완전히 겹치고, 빨간 점은 맞은편 꼭짓점 자리로 갔어요.'
          : `대칭의 중심이 가운데에 있는 평행사변형 하나. 마주 보는 꼭짓점끼리 이은 점선 ${pairs.length}개가 모두 대칭의 중심을 지나요. 꼭짓점 하나에 빨간 점이 있어요.`
      }
      className="mx-auto block w-full max-w-md tablet:max-w-xl"
    >
      <polygon
        points={pointsOf(corners)}
        fill="#06b6d4"
        fillOpacity="0.84"
        stroke="#0e7490"
        strokeWidth="2"
        strokeLinejoin="round"
        style={turn}
        className={MOVING}
      />
      {/* The first place of the figure and of its red dot. The turned figure looks the same as before, so
          these and the dot show that it did turn. */}
      {turned && (
        <>
          <polygon
            points={pointsOf(corners)}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeDasharray="7 5"
          />
          <circle
            cx={markX}
            cy={markY}
            r="11"
            fill="none"
            stroke="#fca5a5"
            strokeWidth="2"
            strokeDasharray="3 3"
          />
        </>
      )}
      {!turned &&
        pairs.map(([a, b], i) => (
          <g key={a.join()} fill="#ffffff" stroke="#ffffff">
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeDasharray="4 4" strokeWidth="1.5" />
            <EqualMarks a={a} b={[cx, cy]} count={i + 1} />
            <EqualMarks a={[cx, cy]} b={b} count={i + 1} />
            <circle cx={a[0]} cy={a[1]} r="3.5" />
            <circle cx={b[0]} cy={b[1]} r="3.5" />
          </g>
        ))}
      <circle
        cx={markX}
        cy={markY}
        r="7"
        fill="#ef4444"
        stroke="#ffffff"
        strokeWidth="2"
        style={turn}
        className={MOVING}
      />
      <circle cx={cx} cy={cy} r="7" fill="#fbbf24" />
      <circle cx={cx} cy={cy} r="18" fill="none" stroke="#fbbf24" strokeDasharray="3 4" />
      <line x1={cx} y1={labelY + 5} x2={cx} y2={cy - 20} stroke="#fbbf24" strokeWidth="1.5" />
      <text x={cx} y={labelY} fill="#fde68a" fontSize="14" textAnchor="middle">
        대칭의 중심
      </text>
    </svg>
  );
}

// The text and the button under a picture, before and after the button is pressed. The two texts lie in the
// same place, and so do the two names of the button. The one that is not shown keeps its room, so the
// picture above does not jump while it folds or turns.
function PictureControls({
  notes,
  names,
  done,
  onPress,
}: {
  notes: { before: string; after: string };
  names: [string, string];
  done: boolean;
  onPress: () => void;
}) {
  const shown = (yes: boolean) => `col-start-1 row-start-1 ${yes ? '' : 'invisible'}`;
  return (
    <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
      <div className="grid text-sm text-slate-600">
        <p className={`self-center ${shown(!done)}`}>{notes.before}</p>
        <p className={`flex items-center gap-2 ${shown(done)}`}>
          <GameIcon name="symSuccess" className="h-10 w-10" />
          {notes.after}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          sound.playSwish();
          onPress();
        }}
        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cyan-700 active:scale-95"
      >
        <GameIcon name="uiUndo" />
        <span className="grid text-center">
          <span className={shown(!done)}>{names[0]}</span>
          <span className={shown(done)}>{names[1]}</span>
        </span>
      </button>
    </div>
  );
}

export const SymmetryLab: React.FC = () => {
  const [mode, setMode] = useState<LabMode>('congruence');
  const [pose, setPose] = useState<ShapePose>('turn');
  const [lineFolded, setLineFolded] = useState(false);
  const [pointTurned, setPointTurned] = useState(false);

  const modeButton = (id: LabMode, title: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setMode(id)}
      aria-pressed={mode === id}
      className={`rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
        mode === id
          ? 'bg-cyan-600 text-white shadow-sm'
          : 'text-slate-600 hover:bg-white hover:text-slate-900'
      }`}
    >
      {title}
    </button>
  );

  return (
    <section className="space-y-5 rounded-2xl border border-cyan-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
            <img
              src={GAME_ASSETS.labSymmetry}
              alt=""
              className="h-9 w-9 object-contain"
              draggable={false}
            />
            합동과 대칭 모양 연구실
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            도형을 옮기고, 뒤집고, 돌려서 어떤 점이 같은지 찾아봐요.
          </p>
        </div>
        <div
          role="group"
          aria-label="개념 선택"
          className="flex flex-wrap gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
        >
          {modeButton('congruence', '합동')}
          {modeButton('line', '선대칭')}
          {modeButton('point', '점대칭')}
        </div>
      </div>

      <LabConcept
        points={SYMMETRY_CONCEPTS[mode].points}
        example={SYMMETRY_CONCEPTS[mode].example}
      />

      {mode === 'congruence' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
            <h4 className="flex items-center gap-2 font-extrabold text-cyan-950">
              <GameIcon name="symEqual" className="h-8 w-8" />
              모양과 크기가 같으면 합동이에요
            </h4>
            <p className="mt-1 text-sm leading-relaxed text-cyan-900">
              놓인 방향이 달라도 옮기거나, 뒤집거나, 돌려서 완전히 포개지면 합동이에요. 아래
              버튼으로 도형 나를 놓는 방법을 바꾸어 보세요. 어떻게 놓아도 도형 가와 모양과 크기가
              같아요.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-slate-700">오른쪽 도형을 어떻게 놓아 볼까요?</p>
              <div role="group" aria-label="도형 놓는 방법" className="flex flex-wrap gap-2">
                {(
                  [
                    ['move', '옮기기'],
                    ['flip', '뒤집기'],
                    ['turn', '180° 돌리기'],
                  ] as [ShapePose, string][]
                ).map(([nextPose, label]) => (
                  <button
                    key={nextPose}
                    type="button"
                    onClick={() => setPose(nextPose)}
                    aria-pressed={pose === nextPose}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      pose === nextPose
                        ? 'border-cyan-300 bg-cyan-100 text-cyan-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl bg-slate-900 p-3 sm:p-5">
              <svg
                viewBox="0 68 360 154"
                role="img"
                aria-label="방향은 달라도 같은 모양과 크기인 두 도형"
                className="mx-auto block w-full max-w-md tablet:max-w-xl"
              >
                <path d="M 177 76 V 118 M 177 148 V 214" stroke="#64748b" strokeDasharray="5 7" />
                <text x="88" y="212" fill="#e2e8f0" fontSize="16" textAnchor="middle">
                  도형 가
                </text>
                <text x="272" y="212" fill="#e2e8f0" fontSize="16" textAnchor="middle">
                  도형 나
                </text>
                <g transform="translate(88 133)">
                  <polygon
                    points={CONGRUENT_POINTS}
                    fill="#06b6d4"
                    fillOpacity="0.8"
                    stroke="#a5f3fc"
                    strokeWidth="3"
                  />
                </g>
                <g
                  transform={`translate(272 133) ${
                    pose === 'flip' ? 'scale(-1 1)' : pose === 'turn' ? 'rotate(180)' : ''
                  }`}
                >
                  <polygon
                    points={CONGRUENT_POINTS}
                    fill="#fb7185"
                    fillOpacity="0.8"
                    stroke="#ffe4e6"
                    strokeWidth="3"
                  />
                </g>
                <text
                  x="177"
                  y="139"
                  fill="#fbbf24"
                  fontSize="16"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  합동
                </text>
              </svg>
            </div>
            <p className="text-center text-sm font-semibold text-slate-600">
              놓인 방향이 바뀌어도 변의 길이와 각의 크기는 그대로예요.
            </p>
          </div>
        </div>
      )}

      {mode === 'line' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
            <h4 className="flex items-center gap-2 font-extrabold text-cyan-950">
              <GameIcon name="symFlip" className="h-8 w-8" />
              선대칭은 선을 따라 접으면 포개져요
            </h4>
            <p className="mt-1 text-sm leading-relaxed text-cyan-900">
              {SYMMETRY_NOTES.line.intro}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl bg-slate-900 p-3 sm:p-5">
            <LineSymmetryPicture folded={lineFolded} />
          </div>

          <PictureControls
            notes={SYMMETRY_NOTES.line}
            names={['축을 따라 접어 보기', '다시 펼치기']}
            done={lineFolded}
            onPress={() => setLineFolded((folded) => !folded)}
          />
        </div>
      )}

      {mode === 'point' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
            <h4 className="flex items-center gap-2 font-extrabold text-cyan-950">
              <GameIcon name="symTurn" className="h-8 w-8" />
              점대칭은 한 점을 중심으로 180° 돌려요
            </h4>
            <p className="mt-1 text-sm leading-relaxed text-cyan-900">
              {SYMMETRY_NOTES.point.intro}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl bg-slate-900 p-3 sm:p-5">
            <PointSymmetryPicture turned={pointTurned} />
          </div>

          <PictureControls
            notes={SYMMETRY_NOTES.point}
            names={['180° 돌려 보기', '처음으로 되돌리기']}
            done={pointTurned}
            onPress={() => setPointTurned((turned) => !turned)}
          />
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 선대칭 도형은 대칭축을 따라 접어서, 점대칭 도형은 대칭의
          중심으로 180° 돌려서 확인해요. 점대칭 도형이 모두 선대칭 도형인 것은 아니에요. 점대칭 탭의
          평행사변형은 180° 돌리면 완전히 겹치지만, 어떻게 접어도 완전히 겹치지 않아요.
        </p>
      </div>
    </section>
  );
};
