import type React from 'react';
import { useRef, useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { CHANGES, SMALL_FIGURES } from '../../utils/problemGenerators/moves';
import { GameIcon } from '../GameIcon';
import { AFTER, BEFORE, cornersOf, Dots, MoveGrid, SQUARE } from '../Quiz/GridMoveDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type Point = [number, number];

const DIRECTIONS = {
  위로: [0, -1],
  아래로: [0, 1],
  왼쪽으로: [-1, 0],
  오른쪽으로: [1, 0],
} as const;
type Direction = keyof typeof DIRECTIONS;
const NAMES = Object.keys(DIRECTIONS) as Direction[];
const OPPOSITE: Record<Direction, Direction> = {
  위로: '아래로',
  아래로: '위로',
  왼쪽으로: '오른쪽으로',
  오른쪽으로: '왼쪽으로',
};

const buttonClass = (on: boolean) =>
  `rounded-xl border px-2 py-2 text-xs font-bold transition-colors ${
    on
      ? 'border-fuchsia-600 bg-fuchsia-600 text-white'
      : 'border-slate-300 bg-white text-slate-700 hover:bg-fuchsia-100'
  }`;
const toolClass =
  'rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-fuchsia-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-fuchsia-100 bg-fuchsia-50 p-4">
    <h4 className="font-extrabold text-fuchsia-950">{title}</h4>
    <p className="text-sm text-slate-600">{intro}</p>
    {children}
  </div>
);

const Result: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div aria-live="polite" className="rounded-2xl bg-slate-900 p-4 text-center text-white">
    <div className="text-lg font-black text-fuchsia-300">{title}</div>
    <div className="mt-2 space-y-1 text-sm leading-relaxed text-slate-200">{children}</div>
  </div>
);

// The figure starts in the middle 3 × 3 squares, with one empty square before each place beside it
const SIZE = 11;
const HOME = 4;
const FARTHEST = 4;
const ANGLES = [90, 180, 270, 360];

const KINDS = { slide: '밀기', flip: '뒤집기', turn: '돌리기' };

interface Move {
  kind: keyof typeof KINDS;
  // For sliding and flipping
  direction: Direction;
  squares: number;
  // For turning
  clockwise: boolean;
  angle: number;
}

// CSS for the move, from where it starts to where it ends
function transformOf({ kind, direction, squares, clockwise, angle }: Move) {
  if (kind === 'turn') {
    const center = (SIZE / 2) * SQUARE;
    return {
      origin: `${center}px ${center}px`,
      from: 'rotate(0deg)',
      to: `rotate(${clockwise ? angle : -angle}deg)`,
    };
  }
  const [dx, dy] = DIRECTIONS[direction];
  if (kind === 'slide') {
    const by = squares * SQUARE;
    return {
      origin: '0px 0px',
      from: 'translate(0px, 0px)',
      to: `translate(${dx * by}px, ${dy * by}px)`,
    };
  }
  // Turned over like a page around the middle of the empty square next to it
  const fold = (SIZE / 2 + (dx + dy) * 2) * SQUARE;
  const axis = dx ? 'X' : 'Y';
  return { origin: `${fold}px ${fold}px`, from: `scale${axis}(1)`, to: `scale${axis}(-1)` };
}

// A square view with the figure in the middle
const iconBox = (figure: Point[]) => {
  const [x, y] = [0, 1].map((i) => (Math.max(...figure.map((p) => p[i])) * SQUARE - 80) / 2);
  return `${x} ${y} 80 80`;
};

const clock = (clockwise: boolean) => (clockwise ? '시계 방향으로' : '시계 반대 방향으로');

function FigureMoves() {
  const [index, setIndex] = useState(0);
  const [move, setMove] = useState<Move>({
    kind: 'slide',
    direction: '오른쪽으로',
    squares: FARTHEST,
    clockwise: true,
    angle: 90,
  });
  const moving = useRef<SVGPolygonElement>(null);

  const figure = SMALL_FIGURES[index].map(([x, y]): Point => [x + HOME, y + HOME]);
  const { origin, to } = transformOf(move);

  const stop = () => {
    for (const running of moving.current?.getAnimations() ?? []) running.cancel();
  };
  // Plays the move from the first place, also when the same button is pressed again
  const play = (change: Partial<Move>) => {
    const next = { ...move, ...change };
    setMove(next);
    const el = moving.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stop();
    const css = transformOf(next);
    el.animate(
      [
        { transform: css.from, transformOrigin: css.origin },
        { transform: css.to, transformOrigin: css.origin },
      ],
      { duration: 900, easing: 'ease-in-out' },
    );
  };
  const choice = (label: string, on: boolean, change: Partial<Move>) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      onClick={() => play(change)}
      className={buttonClass(on)}
    >
      {label}
    </button>
  );

  let title: string;
  let notes: string[];
  if (move.kind === 'turn') {
    const { clockwise, angle } = move;
    // A word joiner (U+2060) keeps the ending on the line of its number
    title = `${clock(clockwise)} ${angle}°\u2060만큼 돌리기`;
    notes =
      angle === 360
        ? ['한 바퀴를 돌아서 처음 도형과 똑같아졌어요.']
        : [
            CHANGES[`turn${clockwise ? angle : 360 - angle}` as keyof typeof CHANGES],
            `한 바퀴는 360°\u2060예요. 360° - ${angle}° = ${360 - angle}°\u2060라서 ${clock(!clockwise)} ${360 - angle}°\u2060만큼 돌린 모양과 같아요.`,
          ];
  } else if (move.kind === 'flip') {
    title = `${move.direction} 뒤집기`;
    notes = [
      CHANGES[DIRECTIONS[move.direction][0] ? 'flipX' : 'flipY'],
      `${OPPOSITE[move.direction]} 뒤집어도 모양이 같아요. 놓인 자리만 달라요.`,
    ];
  } else {
    const { squares } = move;
    const across = DIRECTIONS[move.direction][0] !== 0;
    const long = Math.max(...SMALL_FIGURES[index].map((p) => p[across ? 0 : 1]));
    title = `${move.direction} ${squares}칸 밀기`;
    notes = [
      CHANGES.same,
      squares > long
        ? `가장 가까운 곳의 빈칸은 ${squares - long}칸이지만, 같은 변끼리 비교하면 ${squares}칸 이동했어요.`
        : `같은 변끼리 비교하면 ${squares}칸 이동했어요.`,
    ];
  }

  return (
    <Section
      title="1. 도형을 밀고, 뒤집고, 돌려 보세요"
      intro="단추를 누르면 도형이 움직여요. 노란색이 처음 도형이고 점선은 처음 자리예요. 같은 단추를 다시 누르면 다시 볼 수 있어요."
    >
      <div
        role="group"
        aria-label="도형 고르기"
        className="grid max-w-80 grid-cols-6 gap-1.5 tablet:gap-2"
      >
        {SMALL_FIGURES.map((f, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1}번 도형`}
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
            className={`rounded-xl border-2 p-0.5 transition-colors ${
              index === i ? 'border-fuchsia-600 bg-white' : 'border-slate-200 bg-white'
            }`}
          >
            <svg viewBox={iconBox(f)} aria-hidden="true" className="h-8 w-full">
              <polygon points={cornersOf(f)} fill={AFTER} stroke="#475569" strokeWidth="3" />
            </svg>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
        <div className="mx-auto w-full max-w-80 tablet:max-w-96">
          <MoveGrid
            size={[SIZE, SIZE]}
            label={`모눈 위의 처음 도형과 ${title}를 한 도형`}
            over={
              <polygon
                points={cornersOf(figure)}
                fill="none"
                stroke="#92400e"
                strokeWidth="2.5"
                strokeDasharray="5 4"
              />
            }
          >
            <polygon points={cornersOf(figure)} fill={BEFORE} />
            <polygon
              ref={moving}
              points={cornersOf(figure)}
              fill={AFTER}
              style={{ transform: to, transformOrigin: origin }}
            />
          </MoveGrid>
        </div>

        <div className="space-y-3">
          <div role="group" aria-label="이동 방법" className="grid grid-cols-3 gap-2">
            {(Object.keys(KINDS) as Move['kind'][]).map((kind) =>
              choice(KINDS[kind], move.kind === kind, { kind }),
            )}
          </div>
          {move.kind === 'turn' ? (
            <>
              <div role="group" aria-label="돌리는 방향" className="grid grid-cols-2 gap-2">
                {choice('시계 방향', move.clockwise, { clockwise: true })}
                {choice('시계 반대 방향', !move.clockwise, { clockwise: false })}
              </div>
              <div role="group" aria-label="돌리는 각도" className="grid grid-cols-4 gap-2">
                {ANGLES.map((angle) => choice(`${angle}°`, move.angle === angle, { angle }))}
              </div>
            </>
          ) : (
            <div role="group" aria-label="이동하는 방향" className="grid grid-cols-2 gap-2">
              {NAMES.map((direction) =>
                choice(direction, move.direction === direction, { direction }),
              )}
            </div>
          )}
          {move.kind === 'slide' && (
            <label className="block">
              <span className="flex justify-between text-xs font-bold text-slate-600">
                미는 칸 수<span>{move.squares}칸</span>
              </span>
              <input
                type="range"
                min={1}
                max={FARTHEST}
                value={move.squares}
                onChange={(e) => {
                  stop();
                  setMove({ ...move, squares: Number(e.target.value) });
                }}
                className="w-full cursor-pointer accent-fuchsia-600"
              />
            </label>
          )}
        </div>
      </div>

      <Result title={title}>
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </Result>
    </Section>
  );
}

const FIELD: Point = [10, 7];
const START: Point = [3, 4];
const GOALS: Point[] = [
  [7, 2],
  [1, 1],
  [6, 6],
  [8, 5],
  [2, 6],
];

// "오른쪽으로 3칸, 위로 2칸": moves the same way in a row are said together
function sayPath(path: Direction[], unit: string): string {
  const runs: [Direction, number][] = [];
  for (const direction of path) {
    const last = runs.at(-1);
    if (last?.[0] === direction) last[1]++;
    else runs.push([direction, 1]);
  }
  return runs.map(([direction, count]) => `${direction} ${count}${unit}`).join(', ');
}

// Sideways first, then up or down, without any detour
const straightPath = ([x1, y1]: Point, [x2, y2]: Point): Direction[] => [
  ...Array<Direction>(Math.abs(x2 - x1)).fill(x2 > x1 ? '오른쪽으로' : '왼쪽으로'),
  ...Array<Direction>(Math.abs(y2 - y1)).fill(y2 > y1 ? '아래로' : '위로'),
];

function PointMoves() {
  const [goalIndex, setGoalIndex] = useState(0);
  const [path, setPath] = useState<Direction[]>([]);
  const [unit, setUnit] = useState<'칸' | 'cm'>('칸');

  const goal = GOALS[goalIndex];
  const spots = [START];
  for (const direction of path) {
    const [px, py] = spots[spots.length - 1];
    spots.push([px + DIRECTIONS[direction][0], py + DIRECTIONS[direction][1]]);
  }
  const [x, y] = spots[spots.length - 1];
  const arrived = x === goal[0] && y === goal[1];
  const shortest = straightPath(START, goal);

  return (
    <Section
      title="2. 점 ㄱ을 점 ㄴ까지 옮겨 보세요"
      intro="방향 단추를 한 번 누르면 점이 모눈의 선을 따라 한 칸 움직여요. 지나온 길을 말로 어떻게 나타내는지 살펴보세요."
    >
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
        <div className="mx-auto w-full max-w-80 tablet:max-w-96">
          <MoveGrid
            size={FIELD}
            label={`점 ㄱ이 ${path.length}칸 이동한 모눈. 점 ㄴ은 점 ㄱ의 처음 위치에서 ${sayPath(shortest, '칸')} 이동한 곳에 있어요.`}
            over={
              <>
                <polyline
                  points={cornersOf(spots)}
                  fill="none"
                  stroke="#c026d3"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={START[0] * SQUARE}
                  cy={START[1] * SQUARE}
                  r="5"
                  fill="#ffffff"
                  stroke="#a21caf"
                  strokeWidth="2"
                />
                <Dots
                  dots={[
                    { at: goal, name: 'ㄴ' },
                    { at: [x, y], name: 'ㄱ' },
                  ]}
                  size={FIELD}
                  glide
                />
              </>
            }
          />
        </div>

        <div className="space-y-3">
          <div role="group" aria-label="점 ㄱ 옮기기" className="grid grid-cols-3 gap-2">
            {NAMES.map((direction) => {
              const [nx, ny] = [x + DIRECTIONS[direction][0], y + DIRECTIONS[direction][1]];
              const place = {
                위로: 'col-start-2 row-start-1',
                아래로: 'col-start-2 row-start-3',
                왼쪽으로: 'col-start-1 row-start-2',
                오른쪽으로: 'col-start-3 row-start-2',
              }[direction];
              return (
                <button
                  key={direction}
                  type="button"
                  disabled={nx < 0 || ny < 0 || nx > FIELD[0] || ny > FIELD[1]}
                  onClick={() => setPath([...path, direction])}
                  className={`${place} rounded-xl bg-fuchsia-600 px-1 py-2 text-xs font-bold text-white transition-colors hover:bg-fuchsia-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600`}
                >
                  {direction}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={path.length === 0}
              onClick={() => setPath(path.slice(0, -1))}
              className={toolClass}
            >
              한 칸 되돌리기
            </button>
            <button
              type="button"
              disabled={path.length === 0}
              onClick={() => setPath([])}
              className={toolClass}
            >
              처음부터
            </button>
            <button
              type="button"
              onClick={() => {
                setGoalIndex((goalIndex + 1) % GOALS.length);
                setPath([]);
              }}
              className={toolClass}
            >
              다른 목표
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
            모눈 한 칸은 1cm예요
            <div role="group" aria-label="단위 고르기" className="flex gap-2">
              {(['칸', 'cm'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={unit === u}
                  onClick={() => setUnit(u)}
                  className={`min-w-11 ${buttonClass(unit === u)}`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Result title={path.length ? sayPath(path, unit) : '아직 움직이지 않았어요'}>
        {arrived ? (
          <p>
            점 ㄴ에 도착했어요!{' '}
            {shortest.length === path.length
              ? `모두 ${path.length}${unit} 이동한 가장 짧은 길이에요.`
              : `모두 ${path.length}${unit} 이동했어요. ${sayPath(shortest, unit)} 이동하면 더 짧게 갈 수 있어요.`}
          </p>
        ) : (
          <p>
            {path.length
              ? `모두 ${path.length}${unit} 이동했어요. 점 ㄴ까지 더 가 보세요.`
              : '방향 단추를 눌러 점 ㄱ을 점 ㄴ까지 옮겨 보세요.'}
          </p>
        )}
      </Result>
    </Section>
  );
}

export const MovesLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-fuchsia-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicMoves}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        평면도형의 이동 연구실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        도형을 밀고, 뒤집고, 돌리면 무엇이 바뀌는지 살펴보고 점이 이동한 길을 말로 나타내 봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '밀면 모양과 방향은 그대로이고 위치만 바뀌어요.',
        '뒤집으면 왼쪽과 오른쪽이나 위쪽과 아래쪽이 서로 바뀌어요.',
        '돌리면 도형의 위쪽이 돌린 방향을 따라 옮겨 가요.',
      ]}
      example="시계 방향으로 90°만큼 돌리면 도형의 위쪽이 오른쪽으로 가요."
    />

    <LabGuide />
    <FigureMoves />
    <PointMoves />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      {/* The slips of this unit, not the ideas of the card above */}
      <p>
        <strong>기억해요:</strong> 민 칸 수는 두 도형 사이의 빈칸이 아니라 같은 변끼리 비교해서
        세어요. 돌릴 때는 방향을 먼저 확인해요. 시계 반대 방향으로 {'90°\u2060만큼'} 돌리면 도형의
        위쪽이 오른쪽이 아니라 왼쪽으로 가요.
      </p>
    </div>
  </section>
);
