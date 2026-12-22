import type React from 'react';

// "2와 1/3" (mixed number), "1/3", or "(5 - 3) / 15" and "(2 × 3) / (3 × 4)" (expressions).
// A whole part never follows a digit or a point, so "0.53과 11/20" is a decimal and a fraction.
const FRACTION =
  /(?<![\d.])(\d+)[와과] (\d+)\/(\d+)|(\d+|□)\/(\d+|□)|\((\d+ [-+×] \d+)\) ?\/ ?(?:\((\d+ [-+×] \d+)\)|(\d+))/g;

// Chromium breaks a line between one of these and the Hangul after it, which would leave "90°입니다" as
// "90°" and "입니다". A word joiner (U+2060) has no width and forbids that break.
const SYMBOL_BEFORE_HANGUL = /[°℃%□?△▲○㉠-㉣×…)](?=[가-힣])/g;
const keepTogether = (line: string) => line.replace(SYMBOL_BEFORE_HANGUL, '$&\u2060');

export const Fraction: React.FC<{ num: React.ReactNode; den: React.ReactNode }> = ({
  num,
  den,
}) => (
  <>
    <span className="sr-only">
      {den}분의 {num}
    </span>
    <span
      aria-hidden
      className="inline-flex flex-col items-center align-middle mx-0.5 text-[0.85em] leading-tight"
    >
      <span className="px-0.5">{num}</span>
      <span className="px-0.5 border-t-[1.5px] border-current w-full text-center">{den}</span>
    </span>
  </>
);

// Renders plain text with every "a/b" drawn as a stacked fraction and every "\n" as a line break
export const MathText: React.FC<{ text: string }> = ({ text }) => {
  const parts: React.ReactNode[] = [];
  const plain = (from: number, to?: number) =>
    text
      .slice(from, to)
      .split('\n')
      .forEach((line, i) => {
        if (i > 0) parts.push(<br key={`br${from}-${i}`} />);
        parts.push(keepTogether(line));
      });
  let last = 0;
  const found = [...text.matchAll(FRACTION)];
  found.forEach((m, i) => {
    // A line can break on either side of a stacked fraction even without a space, which would leave
    // "1과 4/5" as "1" and "4/5" on two lines, so the fraction stays with everything touching it
    const end = m.index + m[0].length;
    const lead = text.slice(last, m.index).match(/\S*$/)?.[0] ?? '';
    const tail = text.slice(end, found[i + 1]?.index).match(/^\S*/)?.[0] ?? '';
    plain(last, m.index - lead.length);
    parts.push(
      <span key={m.index} className="whitespace-nowrap">
        {lead}
        {m[1]}
        {m[1] ? (
          <Fraction num={m[2]} den={m[3]} />
        ) : m[4] ? (
          <Fraction num={m[4]} den={m[5]} />
        ) : (
          <Fraction num={m[6]} den={m[7] ?? m[8]} />
        )}
        {tail}
      </span>,
    );
    last = end + tail.length;
  });
  plain(last);
  return <>{parts}</>;
};
