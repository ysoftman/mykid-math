import type React from 'react';
import { Fragment, useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import { GameIcon } from '../GameIcon';
import { FigureDiagram } from '../Quiz/FigureDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

type Point = [number, number];

const STEP = 5;
const RIGHT = 90;
const KINDS = ['예각', '직각', '둔각'] as const;
// A word joiner (U+2060) keeps the ending on the line of its number
const KIND_NOTES = {
  예각: '0°\u2060보다 크고 직각보다 작은 각',
  직각: '크기가 90°\u2060인 각',
  둔각: '직각보다 크고 180°\u2060보다 작은 각',
};

// The view of the corner drawing, and where its shape and the gathered corners stand in it
const VIEW = { width: 300, height: 380 };
const BASE_Y = 224;
const GATHER: Point = [150, 314];
const PIECE = 28;
// Light enough for the dark lines between two pieces to show on both sides
const PIECE_FILLS = ['#a5f3fc', '#fde68a', '#fecdd3', '#d9f99d'];
const LINE = '#164e63';
const NAMES = 'ㄱㄴㄷㄹ';

const TRIANGLE_BASE = 140;
const TRIANGLE_MIN = 30;
// Leaves at least 40° for ㄱ, which keeps the triangle inside the view
const TRIANGLE_MAX_SUM = 140;
const QUAD_BASE = 130;
const QUAD_SIDE = 105;

// What the scale that is not read shows. Its number ends in 0 or in 5, so the particle after it changes.
export const otherScaleNote = (opening: number, other: string) =>
  opening === RIGHT
    ? '직각에서는 안쪽 눈금과 바깥쪽 눈금이 모두 90이에요.'
    : `${other} 눈금 ${josa(180 - opening, '은')} 반대쪽 0에서 시작한 눈금이라 읽지 않아요.`;

const polar = (degree: number, length: number): Point => {
  const angle = (degree * Math.PI) / 180;
  return [length * Math.cos(angle), length * Math.sin(angle)];
};

// Corners ㄱ, ㄴ, ㄷ (and ㄹ), y pointing up, with ㄴ at the origin. The angles come first and the corners follow
// from them, so the drawing never disagrees with the whole degrees next to it.
function cornersOf(angles: number[]): Point[] {
  const [a, b, c] = angles;
  if (angles.length === 3) {
    const sin = (degree: number) => polar(degree, 1)[1];
    return [polar(b, (TRIANGLE_BASE * sin(c)) / sin(a)), [0, 0], [TRIANGLE_BASE, 0]];
  }
  const first = polar(b, QUAD_SIDE);
  const [u, v] = [polar(b + 180 + a, 1), polar(180 - c, 1)];
  const top = ((QUAD_BASE - first[0]) * v[1] + first[1] * v[0]) / (u[0] * v[1] - u[1] * v[0]);
  return [first, [0, 0], [QUAD_BASE, 0], [first[0] + u[0] * top, first[1] + u[1] * top]];
}

const Keep: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="whitespace-nowrap">{children}</span>
);

// A calculation that only goes on to a new line in front of a sign
const Terms: React.FC<{ terms: string[] }> = ({ terms }) =>
  terms.map((term, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <Keep>{term}</Keep>
    </Fragment>
  ));

function Slider({
  label,
  value,
  min,
  max,
  onChange,
  oneRow = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  // The name next to the slider on a tablet held sideways, where height is short
  oneRow?: boolean;
}) {
  return (
    <label
      className={`block rounded-xl border border-cyan-100 bg-white p-3 ${
        oneRow ? 'tablet:lg:flex tablet:lg:items-center tablet:lg:gap-4 tablet:lg:py-1' : ''
      }`}
    >
      <span
        className={`flex justify-between text-xs font-bold text-cyan-900 tablet:text-sm ${
          oneRow ? 'tablet:lg:w-28 tablet:lg:shrink-0' : ''
        }`}
      >
        {label}
        <span>{value}°</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={STEP}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full cursor-pointer accent-cyan-700"
      />
    </label>
  );
}

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (option: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={value === option}
          className={`rounded-xl px-3 py-1.5 text-sm font-bold transition-colors ${
            value === option
              ? 'bg-cyan-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-white hover:text-slate-900'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

// A triangle or a quadrilateral whose corners are cut off and put together at one point below it
function CornerPieces({
  angles,
  gathered,
  animated,
}: {
  angles: number[];
  gathered: boolean;
  animated: boolean;
}) {
  const three = angles.length === 3;
  const corners = cornersOf(angles);
  const left = (VIEW.width - corners[2][0]) / 2;
  const at = ([x, y]: Point): Point => [left + x, BASE_Y - y];
  const direction = (from: Point, to: Point) =>
    (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  const [a, b, , d = 0] = angles;
  // Counterclockwise from the right: ㄴ, ㄱ, (ㄹ,) ㄷ. ㄴ and ㄷ keep their direction and only slide down.
  const gatheredAt = [b, 0, three ? a + b : a + b + d, a + b];
  const pieces = corners.map((corner, i) => {
    const size = angles[i];
    const [endX, endY] = polar(size, PIECE);
    return {
      size,
      corner: at(corner),
      home: direction(corner, corners[(i + 1) % corners.length]),
      together: gatheredAt[i],
      path: `M0 0H${PIECE}A${PIECE} ${PIECE} 0 0 0 ${endX} ${-endY}Z`,
    };
  });
  const place = ([x, y]: Point, turn: number) => ({
    transform: `translate(${x}px, ${y}px) rotate(${-turn}deg)`,
  });
  const text = { fill: '#0f172a', fontWeight: 700, textAnchor: 'middle' } as const;

  return (
    <svg
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      role="img"
      aria-label={`각의 크기가 ${angles.map((n, i) => `${NAMES[i]} ${n}°`).join(', ')}인 ${three ? '삼각형' : '사각형'}${
        gathered
          ? three
            ? '의 세 각을 한 점에 모아 직선이 된 그림'
            : '의 네 각을 한 점에 빈틈없이 모은 그림'
          : ''
      }`}
      // A phone shrinks the drawing, so its text is larger there and the numbers below stand further out
      className="mx-auto block w-full max-w-sm overflow-visible [--out:6] md:[--out:0] tablet:[--out:0] tablet:max-lg:max-w-xs"
    >
      <polygon
        points={corners.map((corner) => at(corner).join(',')).join(' ')}
        fill="#ecfeff"
        stroke="#0e7490"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {!three && (
        <line
          x1={at(corners[0])[0]}
          y1={at(corners[0])[1]}
          x2={at(corners[2])[0]}
          y2={at(corners[2])[1]}
          stroke="#0e7490"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
      )}
      {three && (
        <line
          x1="50"
          y1={GATHER[1]}
          x2="250"
          y2={GATHER[1]}
          stroke="#64748b"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      <circle cx={GATHER[0]} cy={GATHER[1]} r="3.5" fill="#64748b" />
      {pieces.map(({ path, corner, home }, i) => (
        <path
          key={`cut-${NAMES[i]}`}
          d={path}
          style={place(corner, home)}
          fill="#ffffff"
          stroke="#0e7490"
          strokeDasharray="3 3"
        />
      ))}
      {pieces.map(({ path, corner, home, together }, i) => (
        <path
          key={NAMES[i]}
          d={path}
          style={gathered ? place(GATHER, together) : place(corner, home)}
          className={
            animated ? 'transition-transform duration-700 motion-reduce:transition-none' : ''
          }
          fill={PIECE_FILLS[i]}
          stroke={LINE}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ))}
      {pieces.map(({ corner: [x, y], home, size }, i) => {
        const [dx, dy] = polar(home + size / 2 + 180, 1);
        return (
          <text
            key={`name-${NAMES[i]}`}
            x={x + dx * 31}
            y={y - dy * 20 + 5}
            className="text-[16px] md:text-[14px] tablet:text-[14px]"
            {...text}
          >
            {NAMES[i]} {size}°
          </text>
        );
      })}
      {gathered &&
        pieces.map(({ together, size }, i) => {
          const middle = together + size / 2;
          const [dx, dy] = polar(middle, PIECE + 17);
          const [outX, outY] = polar(middle, 1);
          return (
            <text
              key={`together-${NAMES[i]}`}
              x={GATHER[0] + dx}
              y={GATHER[1] - dy + 5}
              className="text-[16px] md:text-[13px] tablet:text-[13px]"
              style={{
                transform: `translate(calc(var(--out) * ${outX}px), calc(var(--out) * ${-outY}px))`,
              }}
              {...text}
            >
              {size}°
            </text>
          );
        })}
    </svg>
  );
}

export const AnglesLab: React.FC = () => {
  const [opening, setOpening] = useState(50);
  const [side, setSide] = useState<'오른쪽' | '왼쪽'>('오른쪽');
  const [shape, setShape] = useState<'삼각형' | '사각형'>('삼각형');
  const [triangle, setTriangle] = useState({ b: 50, c: 70 });
  const [quad, setQuad] = useState({ a: 100, b: 80, c: 75 });
  const [gathered, setGathered] = useState(false);
  // Only the button lets the pieces glide; under a slider they must follow the shape at once
  const [animated, setAnimated] = useState(false);

  const kind = KINDS[Math.sign(opening - RIGHT) + 1];
  const onRight = side === '오른쪽';
  const [read, other] = onRight ? ['안쪽', '바깥쪽'] : ['바깥쪽', '안쪽'];

  const three = shape === '삼각형';
  const total = three ? 180 : 360;
  const given = three ? [triangle.b, triangle.c] : [quad.a, quad.b, quad.c];
  const last = given.reduce((left, n) => left - n, total);
  const angles = three ? [last, ...given] : [...given, last];

  // The other angle makes room when the two together leave too little for ㄱ
  const changeTriangle = (key: 'b' | 'c', value: number) => {
    const rest = Math.min(triangle[key === 'b' ? 'c' : 'b'], TRIANGLE_MAX_SUM - value);
    setAnimated(false);
    setTriangle(key === 'b' ? { b: value, c: rest } : { b: rest, c: value });
  };
  const changeQuad = (key: 'a' | 'b' | 'c', value: number) => {
    setAnimated(false);
    setQuad({ ...quad, [key]: value });
  };

  return (
    <section className="space-y-5 rounded-2xl border border-cyan-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicAngles}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          각도 연구실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          각을 벌리며 각도기의 눈금을 읽고, 삼각형과 사각형의 각을 한 점에 모아 봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '각의 크기를 각도라고 해요. 두 변이 많이 벌어질수록 각도가 커요.',
          '0°보다 크고 직각(90°)보다 작으면 예각, 직각보다 크고 180°보다 작으면 둔각이에요.',
          '삼각형의 세 각의 크기의 합은 180°, 사각형의 네 각의 크기의 합은 360°예요.',
        ]}
        example="두 각이 50°, 70°인 삼각형에서 나머지 한 각은 180° - 50° - 70° = 60°예요."
      />

      <LabGuide />

      <div className="space-y-3 rounded-xl border border-cyan-100 bg-cyan-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-extrabold text-cyan-950">변 ㄴㄱ을 움직여 각을 벌려 봐요</h4>
          <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
            변 ㄴㄷ의 자리
            <Choices
              label="변 ㄴㄷ의 자리"
              options={['왼쪽', '오른쪽']}
              value={side}
              onChange={setSide}
            />
          </div>
        </div>

        {/* A tablet held upright has the picture above its controls, one held sideways beside them */}
        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 tablet:grid-cols-1 tablet:lg:grid-cols-2">
          <FigureDiagram
            kind="figure"
            shapes={[
              {
                open: true,
                points: [
                  polar(onRight ? opening : 180 - opening, 1),
                  [0, 0],
                  [onRight ? 1 : -1, 0],
                ],
                names: 'ㄱㄴㄷ',
                protractor: 1,
              },
            ]}
            fit={[
              [-1, -0.3],
              [1, 1.22],
            ]}
          />
          <div className="space-y-3">
            <Slider
              label="각 ㄱㄴㄷ의 크기"
              value={opening}
              min={STEP}
              max={180 - STEP}
              onChange={setOpening}
            />
            <div className="grid grid-cols-3 gap-2">
              {KINDS.map((name) => (
                <div
                  key={name}
                  className={`rounded-lg border-2 p-2 text-center ${
                    name === kind
                      ? 'border-cyan-700 bg-white text-cyan-950'
                      : 'border-transparent bg-white/60 text-slate-500'
                  }`}
                >
                  <div className="text-base font-black">{name}</div>
                  <div className="text-xs leading-snug tablet:text-balance">{KIND_NOTES[name]}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 px-3 py-5 text-center text-white">
          <div className="text-sm text-slate-300">
            변 ㄴㄷ 쪽에서 0부터 시작하는 {read} 눈금을 읽어요
          </div>
          <div className="mt-1 text-xl font-black text-cyan-300 sm:text-2xl">
            각 ㄱㄴㄷ = {opening}° ({kind})
          </div>
          <div className="mt-2 text-sm text-slate-300">{otherScaleNote(opening, other)}</div>
          <div className="mt-3 border-t border-slate-700 pt-3 text-sm font-bold text-cyan-200">
            {kind === '직각' ? (
              '직각과 크기가 같아요.'
            ) : (
              <>
                <Keep>
                  {Math.max(opening, RIGHT)}° - {Math.min(opening, RIGHT)}° ={' '}
                  {Math.abs(opening - RIGHT)}°라서
                </Keep>{' '}
                직각보다{' '}
                <Keep>
                  {Math.abs(opening - RIGHT)}° {kind === '예각' ? '작아요' : '커요'}.
                </Keep>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-cyan-100 bg-cyan-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-extrabold text-cyan-950">각을 잘라 한 점에 모아 봐요</h4>
          <Choices
            label="도형 선택"
            options={['삼각형', '사각형']}
            value={shape}
            onChange={(next) => {
              setAnimated(false);
              setShape(next);
            }}
          />
        </div>

        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 tablet:grid-cols-1 tablet:lg:grid-cols-2">
          <div className="rounded-xl border border-cyan-100 bg-white p-2 tablet:lg:row-span-2">
            <CornerPieces key={shape} angles={angles} gathered={gathered} animated={animated} />
          </div>
          <div className="space-y-3 tablet:lg:self-end">
            <div
              className={`grid gap-3 ${three ? 'tablet:grid-cols-2' : 'tablet:grid-cols-3'} tablet:lg:grid-cols-1`}
            >
              {three ? (
                <>
                  <Slider
                    oneRow
                    label="ㄴ의 각"
                    value={triangle.b}
                    min={TRIANGLE_MIN}
                    max={TRIANGLE_MAX_SUM - TRIANGLE_MIN}
                    onChange={(n) => changeTriangle('b', n)}
                  />
                  <Slider
                    oneRow
                    label="ㄷ의 각"
                    value={triangle.c}
                    min={TRIANGLE_MIN}
                    max={TRIANGLE_MAX_SUM - TRIANGLE_MIN}
                    onChange={(n) => changeTriangle('c', n)}
                  />
                </>
              ) : (
                <>
                  <Slider
                    oneRow
                    label="ㄱ의 각"
                    value={quad.a}
                    min={90}
                    max={105}
                    onChange={(n) => changeQuad('a', n)}
                  />
                  <Slider
                    oneRow
                    label="ㄴ의 각"
                    value={quad.b}
                    min={75}
                    max={100}
                    onChange={(n) => changeQuad('b', n)}
                  />
                  <Slider
                    oneRow
                    label="ㄷ의 각"
                    value={quad.c}
                    min={75}
                    max={100}
                    onChange={(n) => changeQuad('c', n)}
                  />
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setAnimated(true);
                setGathered(!gathered);
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cyan-800 active:scale-95"
            >
              {gathered && <GameIcon name="uiUndo" />}
              {gathered ? '다시 도형에 붙이기' : `${three ? '세' : '네'} 각을 한 점에 모으기`}
            </button>
            <p className="text-sm leading-relaxed text-cyan-950">
              {three
                ? gathered
                  ? '세 각이 직선 위에 꼭 맞게 모였어요. 직선은 180°라서 꼭짓점을 어떻게 옮겨도 세 각의 크기의 합은 '
                  : '두 각의 크기를 바꾸면 꼭짓점 ㄱ이 움직이고, ㄱ의 각도 따라 바뀌어요.'
                : gathered
                  ? '네 각이 한 점에 빈틈없이 모였어요. 한 바퀴는 360°라서 어떤 사각형이든 네 각의 크기의 합은 '
                  : '점선을 따라 자르면 삼각형 2개가 돼요. 그래서 네 각의 크기의 합은 '}
              {(gathered || !three) && (
                <Keep>
                  {!gathered && '180° × 2 = '}
                  {total}°예요.
                </Keep>
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900 px-3 py-5 text-center text-white sm:col-span-2 tablet:col-span-1 tablet:lg:col-start-2 tablet:py-4 tablet:lg:self-start">
            <div className="text-sm text-slate-300">{three ? '세' : '네'} 각의 크기의 합</div>
            <div className="mt-1 text-lg font-black text-cyan-300 sm:text-2xl tablet:lg:text-xl">
              <Terms terms={[...angles.map((n, i) => `${i ? '+ ' : ''}${n}°`), `= ${total}°`]} />
            </div>
            <div className="mt-3 border-t border-slate-700 pt-3 text-sm text-slate-300">
              {three ? '두' : '세'} 각을 알면 나머지 {three ? 'ㄱ' : 'ㄹ'}의 각을 구할 수 있어요
            </div>
            <div className="mt-1 text-base font-bold text-cyan-200">
              <Terms terms={[`${total}°`, ...given.map((n) => `- ${n}°`), `= ${last}°`]} />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <strong>기억해요:</strong> 각의 크기는 변의 길이와 상관없이 두 변이 벌어진 정도예요.
          각도기로 잴 때는 각의 꼭짓점에 각도기의 중심을, 한 변에 밑금을 맞춰요. 그다음 그 변 쪽에서
          0부터 시작하는 눈금을 읽어요.
        </p>
      </div>
    </section>
  );
};
