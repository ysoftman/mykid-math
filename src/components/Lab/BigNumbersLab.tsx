import type React from 'react';
import { useState } from 'react';
import { GAME_ASSETS } from '../../utils/gameAssets';
import { josa } from '../../utils/mathHelpers';
import {
  digitGroups,
  GROUP_UNITS,
  PLACES,
  readNumber,
  writeNumber,
} from '../../utils/problemGenerators/bigNumbers';
import { GameIcon } from '../GameIcon';
import { PlaceValueDiagram } from '../Quiz/PlaceValueDiagram';
import { LabConcept } from './LabConcept';
import { LabGuide } from './LabGuide';

const LENGTHS = [
  { length: 5, name: '다섯 자리' },
  { length: 8, name: '여덟 자리' },
  { length: 12, name: '열두 자리' },
  { length: 16, name: '열여섯 자리' },
];
// Digits from the ones up. A shorter number uses the lower places.
const FIRST_DIGITS = [...'4105608227435204'].reverse().map(Number);

const START = 2_314_523_000;
const STEP_PLACES = [4, 5, 6, 7, 8, 9];
const MAX_TIMES = 9;

// Text colors of 일, 만, 억, 조 on the dark panel, matching the table above it
const GROUP_TEXT = ['text-slate-100', 'text-amber-300', 'text-sky-300', 'text-violet-300'];
// "3억" is colored as 억; a part without a unit is the group of the ones
const groupColor = (part: string) => GROUP_TEXT[Math.max(0, GROUP_UNITS.indexOf(part.slice(-1)))];

const Choices: React.FC<{
  label: string;
  columns: string;
  options: { value: number; name: string }[];
  chosen: number;
  onChoose: (value: number) => void;
}> = ({ label, columns, options, chosen, onChoose }) => (
  <div
    role="group"
    aria-label={label}
    className={`grid gap-1 rounded-2xl bg-slate-100 p-1 tablet:gap-2 ${columns}`}
  >
    {options.map(({ value, name }) => (
      <button
        key={value}
        type="button"
        aria-pressed={chosen === value}
        onClick={() => onChoose(value)}
        className={`whitespace-nowrap rounded-xl px-1 py-2 text-sm font-bold transition-colors ${
          chosen === value
            ? 'bg-yellow-700 text-white shadow-sm'
            : 'text-slate-600 hover:bg-white hover:text-slate-900'
        }`}
      >
        {name}
      </button>
    ))}
  </div>
);

const Slider: React.FC<{
  label: string;
  value: number;
  shown: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
}> = ({ label, value, shown, min, max, onChange }) => (
  <label className="block rounded-xl border border-yellow-200 bg-yellow-50/60 p-3">
    <span className="flex justify-between text-sm font-bold text-yellow-900">
      {label}
      <span>{shown}</span>
    </span>
    <input
      // The browser raises a 0 by itself when min goes up to 1, and React, not knowing, would then ignore a
      // drag back to 0. A new min starts a new input.
      key={min}
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="mt-1 w-full cursor-pointer accent-yellow-700"
    />
  </label>
);

// What counting on does to the digits: `times` steps of 1 in the place counted by
export const CountOnNote: React.FC<{ stepPlace: number; times: number }> = ({
  stepPlace,
  times,
}) => {
  const name = PLACES[stepPlace];
  const from = Math.floor(START / 10 ** stepPlace) % 10;
  // 23억 has no 백억 yet: counting on by 10억 past 90억 opens that place instead of raising its digit
  const opens = stepPlace + 1 >= String(START).length;
  return (
    <p className="mt-2 text-sm text-slate-200">
      {from + times < 10
        ? `${name}의 자리 숫자만 ${from}에서 ${josa(from + times, '으로')} 바뀌고, 나머지 숫자는 그대로예요.`
        : `${name}의 자리 숫자가 9에서 0으로 넘어갈 때 ${PLACES[stepPlace + 1]}의 자리${
            opens ? '가 새로 생겼어요' : ' 숫자가 1 커졌어요'
          }.`}
    </p>
  );
};

export const BigNumbersLab: React.FC = () => {
  const [length, setLength] = useState(5);
  const [digits, setDigits] = useState(FIRST_DIGITS);
  const [place, setPlace] = useState(3);
  const [stepPlace, setStepPlace] = useState(5);
  const [times, setTimes] = useState(3);

  const n = digits.slice(0, length).reverse().join('');
  const digit = digits[place];
  const setDigit = (at: number, value: number) =>
    setDigits((all) => all.map((d, i) => (i === at ? value : d)));
  // Five digits are added up as 30000 + 5000, longer numbers as 3000만 + 500만
  const valueAt = (p: number) =>
    length === 5 ? String(digits[p] * 10 ** p) : writeNumber(digits[p] * 10 ** p);
  const filled = digits.flatMap((d, p) => (p < length && d > 0 ? [p] : [])).reverse();

  const step = 10 ** stepPlace;
  const rows = Array.from({ length: times + 1 }, (_, i) => String(START + step * i));

  return (
    <section className="space-y-5 rounded-2xl border border-yellow-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="flex items-center gap-2 text-xl font-bold text-slate-800">
          <img
            src={GAME_ASSETS.topicBigNumbers}
            alt=""
            className="h-9 w-9 object-contain"
            draggable={false}
          />
          큰 수 연구실
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          자리마다 숫자를 바꿔 큰 수를 만들고 읽어 봐요. 뛰어 셀 때 어느 자리 숫자가 바뀌는지도
          살펴봐요.
        </p>
      </div>

      <LabConcept
        points={[
          '같은 숫자라도 어느 자리에 있는지에 따라 나타내는 값이 달라요.',
          '한 자리 왼쪽으로 갈 때마다 나타내는 값이 10배가 돼요.',
          '일, 십, 백, 천이 네 자리마다 되풀이되고, 그 뒤에 만, 억, 조가 붙어요.',
        ]}
        example="35204에서 5는 천의 자리 숫자라서 5000을 나타내요."
      />

      <LabGuide />

      {/* On a tablet held sideways the slider goes up beside the choices, which leaves the table its full width */}
      <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-2 tablet:lg:gap-x-4 tablet:lg:gap-y-3 tablet:lg:space-y-0">
        <h4 className="font-extrabold text-slate-800 tablet:lg:col-span-2">
          1. 자리마다 숫자를 바꿔 큰 수 만들기
        </h4>
        <div className="space-y-3">
          <Choices
            label="몇 자리 수인지 선택"
            columns="grid-cols-2 sm:grid-cols-4"
            options={LENGTHS.map((l) => ({ value: l.length, name: l.name }))}
            chosen={length}
            onChoose={(value) => {
              setLength(value);
              setPlace(Math.min(place, value - 1));
              // A number does not start with 0
              if (digits[value - 1] === 0) setDigit(value - 1, 1);
            }}
          />
          <p className="text-sm text-slate-600">바꿀 자리를 표에서 누른 다음 숫자를 바꿔 보세요.</p>
        </div>
        <div className="tablet:lg:order-1 tablet:lg:col-span-2">
          <PlaceValueDiagram kind="place-value" digits={n} selected={place} onSelect={setPlace} />
        </div>
        <Slider
          label={`${PLACES[place]}의 자리 숫자`}
          value={digit}
          shown={String(digit)}
          min={place === length - 1 ? 1 : 0}
          max={9}
          onChange={(value) => setDigit(place, value)}
        />

        <div className="space-y-3 rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5 tablet:lg:order-2 tablet:lg:col-span-2">
          <div>
            <div className="text-xs text-slate-300">네 자리씩 끊어 쓰기</div>
            <div className="mt-1 text-xl font-black sm:text-2xl">
              {writeNumber(n)
                .split('\u00a0')
                .map((part) => (
                  <span key={part} className={`${groupColor(part)} mx-1 inline-block`}>
                    {part}
                  </span>
                ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-300">읽기</div>
            <div className="mt-1 text-lg font-black sm:text-xl">
              {readNumber(n)
                .split(' ')
                .map((part) => (
                  <span key={part} className={`${groupColor(part)} mx-1 inline-block`}>
                    {part}
                  </span>
                ))}
            </div>
          </div>
          <div className="border-t border-slate-700 pt-3">
            <div className="text-xs text-slate-300">각 자리 숫자가 나타내는 값의 합</div>
            <div className="mt-1 text-sm font-bold leading-relaxed text-slate-200 sm:text-base">
              {filled.map((p, i) => (
                <span key={p}>
                  {i > 0 && ' + '}
                  <span
                    className={`whitespace-nowrap ${
                      p === place ? 'rounded bg-yellow-300 px-1 text-slate-900' : ''
                    }`}
                  >
                    {valueAt(p)}
                  </span>
                </span>
              ))}
            </div>
          </div>
          <p className="text-sm text-yellow-200">
            {digit > 0
              ? `${PLACES[place]}의 자리 숫자 ${josa(digit, '은')} ${josa(valueAt(place), '을')} 나타내요.`
              : `${PLACES[place]}의 자리 숫자가 0이면 그 자리는 읽지 않아요. 수로 쓸 때는 0을 꼭 써야 해요.`}
          </p>
        </div>
      </div>

      {/* On a tablet held sideways the numbers counted stand to the right of the controls and the sum */}
      <div className="space-y-3 tablet:lg:grid tablet:lg:grid-cols-[minmax(0,1fr)_auto] tablet:lg:grid-rows-[auto_auto_1fr] tablet:lg:items-start tablet:lg:gap-x-4 tablet:lg:gap-y-3 tablet:lg:space-y-0">
        <h4 className="font-extrabold text-slate-800 tablet:lg:col-span-2">2. 큰 수 뛰어 세기</h4>
        <div className="space-y-3">
          <Choices
            label="얼마씩 뛰어 셀지 선택"
            columns="grid-cols-3 sm:grid-cols-6 tablet:lg:grid-cols-3"
            options={STEP_PLACES.map((p) => ({ value: p, name: `${writeNumber(10 ** p)}씩` }))}
            chosen={stepPlace}
            onChoose={setStepPlace}
          />
          <Slider
            label="뛰어 센 횟수"
            value={times}
            shown={`${times}번`}
            min={1}
            max={MAX_TIMES}
            onChange={setTimes}
          />
        </div>

        <ol
          aria-label={`${writeNumber(START)}에서 ${writeNumber(step)}씩 뛰어 센 수`}
          className="mx-auto w-fit max-w-full space-y-1 rounded-xl border border-slate-200 bg-white p-2 sm:p-3 tablet:lg:row-span-2"
        >
          {rows.map((row, i) => (
            <li key={row} className="flex items-center gap-2 sm:gap-4">
              <span className="w-8 shrink-0 text-xs font-bold text-slate-600">
                {i === 0 ? '처음' : `${i}번`}
              </span>
              <span className="sr-only">{writeNumber(row)}</span>
              <span
                aria-hidden
                className="flex flex-1 justify-end gap-2 text-base font-black tabular-nums text-slate-700 sm:text-lg"
              >
                {digitGroups(row).map((group, g, groups) => (
                  <span key={groups.length - g} className="flex">
                    {[...group].map((d, k) => {
                      const at = (groups.length - 1 - g) * 4 + group.length - 1 - k;
                      const before = rows[i - 1]?.at(-1 - at);
                      return (
                        <span
                          key={at}
                          className={`w-4 rounded text-center sm:w-5 ${
                            i > 0 && before !== d ? 'bg-yellow-300 text-slate-900' : ''
                          }`}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </span>
                ))}
              </span>
              <span
                aria-hidden
                className="hidden w-44 text-right text-sm font-bold text-slate-600 sm:block"
              >
                {writeNumber(row)}
              </span>
            </li>
          ))}
        </ol>

        <div className="rounded-2xl bg-slate-900 p-4 text-center text-white sm:p-5">
          <div className="text-xs text-slate-300">
            {writeNumber(step)}씩 {times}번 뛰어 세면 {writeNumber(step * times)} 커져요
          </div>
          <div className="mt-1 text-lg font-black text-yellow-300 sm:text-2xl">
            {writeNumber(START)} + {writeNumber(step * times)}
            <span className="inline-block">&nbsp;= {writeNumber(START + step * times)}</span>
          </div>
          <CountOnNote stepPlace={stepPlace} times={times} />
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <GameIcon name="uiBulb" className="mt-0.5 h-5 w-5 shrink-0" />
        {/* The slip of leaving out a 0 that is not read, then how to compare. The four-digit groups are in the card above. */}
        <p>
          <strong>기억해요:</strong> 삼만 오천사는 3504가 아니라 35004예요. 읽지 않는 자리에도 0을
          꼭 써요. 두 수의 크기는 자리 수부터 비교해요. 자리 수가 같으면 가장 높은 자리 숫자부터
          차례로 비교해요.
        </p>
      </div>
    </section>
  );
};
