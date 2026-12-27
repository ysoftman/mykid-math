import type React from 'react';
import { useState } from 'react';
import type { FigureShape } from '../../types/math';
import { sound } from '../../utils/audio';
import { GAME_ASSETS } from '../../utils/gameAssets';
import {
  cellsOf,
  cornersOf,
  diagonalsOf,
  equalAnglesOnly,
  equalSidesOnly,
  outlineOf,
  PIECES,
  type PieceId,
  polygonName,
  regular,
  regularName,
  sameSides,
  toPoint,
  turnsOf,
} from '../../utils/problemGenerators/polygons';
import { GameIcon } from '../GameIcon';
import { FigureDiagram } from '../Quiz/FigureDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type Point = [number, number];

const LETTERS = 'ㄱㄴㄷㄹㅁㅂㅅㅇ';
// Every polygon is drawn into the same square, so only its shape changes. The square leaves just enough
// room for the names around it: in a smaller 팔각형 the marks of the angles would touch.
const FIT: [Point, Point] = [
  [-1.18, -1.18],
  [1.18, 1.18],
];

const add = (values: number[]) => values.reduce((a, b) => a + b, 0);

// Keeps one step of a calculation on one line
const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

const Section: React.FC<{ title: string; intro: string; children: React.ReactNode }> = ({
  title,
  intro,
  children,
}) => (
  <div className="space-y-3 rounded-xl border border-orange-100 bg-orange-50/60 p-3 sm:p-4">
    <h4 className="font-extrabold text-orange-950">{title}</h4>
    <p className="text-sm leading-relaxed text-slate-600">{intro}</p>
    {children}
  </div>
);

// One choice out of a few, as a row of buttons
function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; text: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
      {label}
      <div
        role="group"
        aria-label={label}
        className="flex flex-wrap gap-1 rounded-2xl bg-white p-1 tablet:gap-2"
      >
        {options.map(({ id, text }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={value === id}
            className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors tablet:min-w-11 ${
              value === id
                ? 'bg-orange-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-orange-100 hover:text-slate-900'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const Result: React.FC<{ note: React.ReactNode; children: React.ReactNode }> = ({
  note,
  children,
}) => (
  <div aria-live="polite" className="rounded-2xl bg-slate-900 p-4 text-center">
    <div className="text-lg font-black text-orange-200 sm:text-xl">{children}</div>
    <div className="mt-2 text-sm leading-relaxed text-slate-200 tablet:text-balance">{note}</div>
  </div>
);

// Neither the sides nor the angles are all the same
const uneven = (n: number) =>
  regular(n).map(([x, y]): Point => [1.2 * x + 0.3 * x * y + 0.1 * y, y + 0.2 * x - 0.15 * x * x]);

export function labPolygon(n: number, sides: boolean, angles: boolean): Point[] {
  // A triangle cannot have one without the other
  const both = sides && angles ? true : n === 3 && (sides || angles);
  const points = both
    ? regular(n)
    : sides
      ? equalSidesOnly(n)
      : angles
        ? equalAnglesOnly(n)
        : uneven(n);
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const half = Math.max(right - left, high - low) / 2;
  return points.map(
    ([x, y]): Point => [(x - (left + right) / 2) / half, (y - (low + high) / 2) / half],
  );
}

const Switch: React.FC<{ on: boolean; onChange: () => void; children: React.ReactNode }> = ({
  on,
  onChange,
  children,
}) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={() => onChange()}
    className={`rounded-xl border-2 px-3 py-2 text-sm font-bold transition-colors ${
      on
        ? 'border-orange-700 bg-orange-700 text-white'
        : 'border-orange-200 bg-white text-slate-700 hover:bg-orange-100'
    }`}
  >
    {children}
  </button>
);

function MakePolygon() {
  const [n, setN] = useState(6);
  const [sides, setSides] = useState(false);
  const [angles, setAngles] = useState(false);
  const [drawn, setDrawn] = useState<'none' | 'one' | 'all'>('none');

  const triangle = n === 3 && sides !== angles;
  const isRegular = (sides && angles) || triangle;
  const name = isRegular
    ? regularName(n)
    : n === 4 && sides
      ? '사각형(마름모)'
      : n === 4 && angles
        ? '사각형(직사각형)'
        : polygonName(n);
  const all = diagonalsOf(n);
  // How many new ones each corner adds when they are drawn corner by corner
  const added = Array.from({ length: n }, (_, a) => all.filter((d) => d[0] === a).length).filter(
    Boolean,
  );
  // A triangle has none to draw, whatever is chosen
  const diagonals = drawn === 'all' ? all : drawn === 'one' ? all.filter((d) => d[0] === 0) : [];
  const points = labPolygon(n, sides, angles);
  const shape: FigureShape = {
    points,
    names: LETTERS.slice(0, n),
    equalSides: sides || isRegular ? sameSides(points) : undefined,
    // Diagonals cut the angles into pieces and leave no room for their marks
    angles: (angles || isRegular) && !diagonals.length ? points.map(() => '●') : undefined,
    diagonals,
  };
  const facts = [
    ['변의 수', `${n}개`],
    ['꼭짓점의 수', `${n}개`],
    ['정다각형인가요?', isRegular ? '예' : '아니요'],
    ['한 꼭짓점에서 그을 수 있는 대각선의 수', `${n - 3}개`],
    ['그을 수 있는 모든 대각선의 수', `${all.length}개`],
  ];

  return (
    <Section
      title="1. 변의 수를 바꾸어 다각형을 만들어요"
      intro="변의 수를 바꾸고, 변의 길이와 각의 크기를 모두 같게 만들어 보세요. 도형의 이름과 대각선의 수가 함께 바뀌어요."
    >
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
        <div className="space-y-3">
          <label className="block rounded-xl border border-orange-100 bg-white p-3">
            <span className="flex justify-between text-sm font-bold text-orange-950">
              변의 수<span>{n}개</span>
            </span>
            <input
              type="range"
              min="3"
              max="8"
              value={n}
              onChange={(e) => setN(Number(e.target.value))}
              className="mt-1 w-full cursor-pointer accent-orange-700"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Switch on={sides} onChange={() => setSides(!sides)}>
              변의 길이를 모두 같게
            </Switch>
            <Switch on={angles} onChange={() => setAngles(!angles)}>
              각의 크기를 모두 같게
            </Switch>
          </div>
          <Choice
            label="대각선"
            options={[
              { id: 'none', text: '없음' },
              { id: 'one', text: 'ㄱ에서' },
              { id: 'all', text: '모두' },
            ]}
            value={drawn}
            onChange={setDrawn}
          />
        </div>
        {/* Right under the buttons on a phone, beside the buttons and the table where there is room */}
        <div className="space-y-2 sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <FigureDiagram kind="figure" shapes={[shape]} fit={FIT} />
          <p className="text-center text-xs text-slate-600">
            {[
              shape.equalSides && '같은 표시가 있는 변은 길이가 같아요.',
              shape.angles && '●가 있는 각은 크기가 같아요.',
              (angles || isRegular) && !shape.angles && '대각선을 없애면 각의 표시도 보여요.',
            ]
              .filter(Boolean)
              .join(' ') || '변의 길이와 각의 크기를 같게 만들면 같은 표시가 생겨요.'}
          </p>
        </div>
        <dl className="divide-y divide-orange-100 rounded-xl border border-orange-100 bg-white px-3 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-2 py-2">
              <dt className="text-slate-600">{label}</dt>
              <dd className="whitespace-nowrap font-black text-orange-800">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Result
        note={
          triangle
            ? `삼각형은 ${sides ? '변의 길이' : '각의 크기'}만 모두 같게 해도 ${sides ? '각의 크기' : '변의 길이'}까지 모두 같아져요. 그래서 정다각형이에요.`
            : isRegular
              ? '변의 길이가 모두 같고 각의 크기도 모두 같아서 정다각형이에요.'
              : sides
                ? '변의 길이는 모두 같지만 각의 크기가 달라서 정다각형이 아니에요.'
                : angles
                  ? '각의 크기는 모두 같지만 변의 길이가 달라서 정다각형이 아니에요.'
                  : '변의 길이도 다르고 각의 크기도 달라서 정다각형이 아니에요.'
        }
      >
        변이 {n}개 → {name}
      </Result>
      <p className="text-sm leading-relaxed text-orange-950">
        {n === 3 ? (
          '삼각형은 세 꼭짓점이 모두 서로 이웃해서 대각선을 그을 수 없어요.'
        ) : (
          <>
            한 꼭짓점에서 자기 자신과 이웃한 두 꼭짓점으로는 대각선을 그을 수 없어요. 그래서 한
            꼭짓점에서 그을 수 있는 대각선은{' '}
            <Keep>
              {n} - 3 = {n - 3}개
            </Keep>
            예요. 꼭짓점 ㄱ부터 차례로, 새로 그을 수 있는 대각선만 세어 더하면 모두{' '}
            <Keep>
              {added.join(' + ')} = {all.length}개
            </Keep>
            예요.
          </>
        )}
      </p>
    </Section>
  );
}

const FILLS: Record<PieceId, string> = {
  triangle: '#86efac',
  rhombus: '#93c5fd',
  trapezoid: '#fca5a5',
  hexagon: '#fde047',
};
const IDS = Object.keys(PIECES) as PieceId[];
const GRID = '#475569';
const EDGE = '#1e293b';

const boards = [
  { name: '정육각형', path: '2,0 0,2 -2,2 -2,0 0,-2 2,-2' },
  { name: '정삼각형', path: '0,0 4,0 0,4' },
  { name: '평행사변형', path: '0,0 3,0 3,2 0,2' },
  { name: '별', path: '1,0 1,1 0,1 -1,2 -1,1 -2,1 -1,0 -1,-1 0,-1 1,-2 1,-1 2,-1' },
].map(({ name, path }) => {
  const corners = path.split(' ').map((pair) => pair.split(',').map(Number) as Point);
  const points = corners.map(toPoint);
  const middle = [0, 1].map((axis) => {
    const all = points.map((p) => p[axis]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  });
  return { name, cells: cellsOf(corners), outline: points, middle };
});
// Side of a small triangle in the picture, and the picture that holds every board at that size
const SIDE = 60;
const [WIDE, TALL] = [4 * SIDE + 8, 2 * Math.sqrt(3) * SIDE + 8];

type Placed = { id: PieceId; cells: Point[] };
const isIn = (cells: Point[], [u, v]: Point) => cells.some((c) => c[0] === u && c[1] === v);
const centerOf = (cells: Point[]): Point => {
  const points = cells.map(([u, v]) => toPoint([u / 3, v / 3]));
  return [add(points.map(([x]) => x)) / cells.length, add(points.map(([, y]) => y)) / cells.length];
};

// The spot over the pressed cell where the piece lies nearest to the finger
export function spotFor(turn: Point[], cell: Point, finger: Point, free: Point[]) {
  const far = (cells: Point[]) => {
    const [x, y] = centerOf(cells);
    return Math.hypot(x - finger[0], y - finger[1]);
  };
  return turn
    .map(([u, v]): Point => [cell[0] - u, cell[1] - v])
    .filter(([a, b]) => a % 3 === 0 && b % 3 === 0)
    .map(([a, b]) => turn.map(([u, v]): Point => [u + a, v + b]))
    .filter((cells) => cells.every((c) => isIn(free, c)))
    .toSorted((a, b) => far(a) - far(b))[0];
}

const PieceIcon: React.FC<{ id: PieceId; turn: number }> = ({ id, turn }) => {
  const turns = turnsOf(id);
  const cells = turns[turn % turns.length];
  const [x, y] = centerOf(cells);
  const points = (outlineOf(cells) as Point[]).map(toPoint);
  return (
    <svg viewBox="-24 -24 48 48" className="h-11 w-11" aria-hidden="true">
      <polygon
        points={points.map((p) => `${(p[0] - x) * 22},${(y - p[1]) * 22}`).join(' ')}
        fill={FILLS[id]}
        stroke={EDGE}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
};

function FillShape() {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<PieceId>('hexagon');
  const [turn, setTurn] = useState(0);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [stuck, setStuck] = useState(false);

  const { name, cells, outline, middle } = boards[index];
  const free = cells.filter((cell) => !placed.some((piece) => isIn(piece.cells, cell)));
  const at = (p: Point) => [
    WIDE / 2 + (p[0] - middle[0]) * SIDE,
    TALL / 2 - (p[1] - middle[1]) * SIDE,
  ];
  const path = (points: Point[]) => points.map((p) => at(p).join(',')).join(' ');
  const used = IDS.flatMap((id) => {
    const count = placed.filter((piece) => piece.id === id).length;
    return count ? [{ id, count, size: PIECES[id].cells.length }] : [];
  });
  const covered = cells.length - free.length;
  const turns = turnsOf(picked);
  // Whether a piece that looks the same after a turn, the 정육각형, still fits over some other cell
  const elsewhere = free.some((cell) => spotFor(turns[0], cell, centerOf([cell]), free));

  const press = (cell: Point, finger: Point) => {
    const over = placed.find((piece) => isIn(piece.cells, cell));
    if (over) {
      setPlaced(placed.filter((piece) => piece !== over));
      setStuck(false);
      return;
    }
    // Only one way up fits the pressed cell for the smallest piece, so it turns by itself
    const ways = picked === 'triangle' ? turns : [turns[turn % turns.length]];
    const spot = ways.map((way) => spotFor(way, cell, finger, free)).find(Boolean);
    setStuck(!spot);
    if (spot) setPlaced([...placed, { id: picked, cells: spot }]);
  };

  return (
    <Section
      title="2. 모양 조각으로 모양을 채워요"
      intro="조각을 고르고 모양 위의 빈 곳을 누르면 조각이 놓여요. 놓은 조각을 다시 누르면 빠져요. 서로 겹치지 않게 빈틈없이 채워 보세요."
    >
      <Choice
        label="채울 모양"
        options={boards.map((board, id) => ({ id, text: board.name }))}
        value={index}
        onChange={(id) => {
          setIndex(id);
          setPlaced([]);
          setStuck(false);
        }}
      />
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <div role="group" aria-label="모양 조각" className="grid grid-cols-2 gap-2">
            {IDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={picked === id}
                onClick={() => {
                  setPicked(id);
                  setStuck(false);
                }}
                className={`flex flex-col items-center rounded-xl border-2 bg-white px-2 py-1 text-sm font-bold transition-colors ${
                  picked === id
                    ? 'border-orange-700 text-orange-900'
                    : 'border-orange-100 text-slate-600 hover:border-orange-300'
                }`}
              >
                <PieceIcon id={id} turn={turn} />
                {PIECES[id].name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setTurn((turn + 1) % 6);
                setStuck(false);
              }}
              className="flex-1 rounded-xl bg-orange-700 px-3 py-2 text-sm font-bold text-white hover:bg-orange-800"
            >
              조각 돌리기
            </button>
            <button
              type="button"
              disabled={placed.length === 0}
              onClick={() => {
                sound.playSwish();
                setPlaced([]);
                setStuck(false);
              }}
              className="flex-1 rounded-xl bg-slate-200 px-3 py-2 text-sm font-bold text-slate-800 hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              모두 빼기
            </button>
          </div>
        </div>
        <div
          className="relative mx-auto w-full max-w-sm"
          style={{ aspectRatio: `${WIDE} / ${TALL}` }}
        >
          <svg
            viewBox={`0 0 ${WIDE} ${TALL}`}
            className="block h-full w-full"
            role="img"
            aria-label={`${name} 모양 ${cells.length}칸 가운데 ${covered}칸을 채운 그림`}
          >
            {cells.map((cell) => {
              const piece = placed.find((p) => isIn(p.cells, cell));
              return (
                <polygon
                  key={String(cell)}
                  points={path(cornersOf(cell).map(toPoint))}
                  fill={piece ? FILLS[piece.id] : '#ffffff'}
                  stroke={GRID}
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
              );
            })}
            {[outline, ...placed.map((p) => (outlineOf(p.cells) as Point[]).map(toPoint))].map(
              (points) => (
                <polygon
                  key={path(points)}
                  points={path(points)}
                  fill="none"
                  stroke={EDGE}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              ),
            )}
          </svg>
          {cells.map((cell, i) => {
            const corners = cornersOf(cell).map((p) => at(toPoint(p)));
            const [left, top] = [0, 1].map((axis) => Math.min(...corners.map((p) => p[axis])));
            const high = (SIDE * Math.sqrt(3)) / 2;
            const over = placed.find((piece) => isIn(piece.cells, cell));
            return (
              <button
                key={String(cell)}
                type="button"
                aria-label={over ? `${PIECES[over.id].name} 조각 빼기` : `${i + 1}번째 칸에 놓기`}
                onClick={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  // A key press has no place, so it counts as the middle of the cell
                  const finger: Point =
                    e.detail && box.width
                      ? [
                          (left + ((e.clientX - box.left) / box.width) * SIDE - WIDE / 2) / SIDE +
                            middle[0],
                          (TALL / 2 - top - ((e.clientY - box.top) / box.height) * high) / SIDE +
                            middle[1],
                        ]
                      : centerOf([cell]);
                  press(cell, finger);
                }}
                className="absolute cursor-pointer hover:bg-slate-900/10 focus-visible:bg-slate-900/30"
                style={{
                  left: `${(left / WIDE) * 100}%`,
                  top: `${(top / TALL) * 100}%`,
                  width: `${(SIDE / WIDE) * 100}%`,
                  height: `${(high / TALL) * 100}%`,
                  minHeight: 0,
                  clipPath: `polygon(${corners
                    .map(([x, y]) => `${((x - left) / SIDE) * 100}% ${((y - top) / high) * 100}%`)
                    .join(', ')})`,
                }}
              />
            );
          })}
        </div>
      </div>
      <Result
        note={
          stuck
            ? turns.length > 1
              ? `여기에는 ${PIECES[picked].name} 조각을 이 방향으로 놓을 수 없어요. 조각을 돌리거나 다른 조각을 골라 보세요.`
              : `여기에는 ${PIECES[picked].name} 조각을 놓을 수 없어요. ${elsewhere ? '다른 칸을 누르거나 ' : ''}다른 조각을 골라 보세요.`
            : placed.length === 0
              ? `${name} 모양은 작은 정삼각형 ${cells.length}칸으로 나누어져 있어요.`
              : free.length
                ? `전체 ${cells.length}칸 가운데 ${free.length}칸이 비어 있어요.`
                : `빈틈없이 채웠어요! 조각을 ${placed.length}개 썼어요. 조각의 수를 바꾸어 다른 방법으로도 채워 보세요.`
        }
      >
        {used.length ? (
          <>
            {used.map(({ id, count, size }) => (
              <div key={id}>
                {PIECES[id].name} {count}개:{' '}
                <Keep>
                  {size} × {count} = {size * count}칸
                </Keep>
              </div>
            ))}
            {used.length > 1 && (
              <div>
                {used.map(({ count, size }) => size * count).join(' + ')} = {covered}칸
              </div>
            )}
          </>
        ) : (
          '조각을 골라 모양 위에 놓아 보세요'
        )}
      </Result>
      <p className="text-sm leading-relaxed text-orange-950">
        작은 정삼각형 1칸으로 세면 마름모 조각은 2칸, 사다리꼴 조각은 3칸, 정육각형 조각은
        6칸이에요. 그래서 정육각형 조각 1개의 자리에는 마름모 조각 3개나 사다리꼴 조각 2개를 놓을 수
        있어요.
      </p>
    </Section>
  );
}

export const PolygonsLab: React.FC = () => (
  <section className="space-y-5 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm sm:p-6">
    <div className="border-b border-slate-100 pb-4">
      <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
        <img
          src={GAME_ASSETS.topicPolygons}
          alt=""
          className="h-9 w-9 object-contain"
          draggable={false}
        />
        다각형 실험실
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        다각형을 만들어 이름과 대각선을 알아보고, 모양 조각으로 여러 가지 모양을 채워 봐요.
      </p>
    </div>

    <LabConcept
      points={[
        '다각형은 선분으로만 둘러싸인 도형이에요. 변의 수에 따라 이름을 붙여요.',
        '정다각형은 변의 길이가 모두 같고 각의 크기도 모두 같은 다각형이에요.',
        '대각선은 서로 이웃하지 않는 두 꼭짓점을 이은 선분이에요.',
      ]}
      example="변이 6개인 다각형은 육각형이에요. 변의 길이와 각의 크기가 모두 같으면 정육각형이에요."
    />

    <LabGuide />

    {/* The card above says what a polygon is; this one says what is not */}
    <div className="flex items-start gap-3 rounded-xl border border-orange-100 bg-orange-50 p-4">
      <GameIcon name="uiBulb" className="h-10 w-10 shrink-0" />
      <p className="text-sm leading-relaxed text-orange-950">
        <strong>다각형이 아닌 도형</strong>도 있어요. 원처럼 굽은 선이 있는 도형은 다각형이
        아니에요. 선분이 끊어져 열린 곳이 있는 도형도 다각형이 아니에요. 삼각형과 사각형은
        선분으로만 둘러싸여 있어서 다각형이에요.
      </p>
    </div>

    <MakePolygon />
    <FillShape />

    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
      <p>
        <strong>기억해요:</strong> 다각형의 이름은 변의 수로 정해져요. 정다각형인지 알아볼 때는 변의
        길이와 각의 크기를 모두 확인해요. 직사각형은 두 대각선의 길이가 같고, 마름모는 두 대각선이
        서로 수직으로 만나요.
      </p>
    </div>
  </section>
);
