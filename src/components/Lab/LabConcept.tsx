import type React from 'react';
import { useId } from 'react';
import { GameIcon } from '../GameIcon';
import { MathText } from '../MathText';

// The two or three ideas a unit is about, shown above the experiment. Always open, and kept low so
// the picture below stays on screen: the title moves beside the list once the card is wide enough
// for a whole sentence to still fit on one line.
export const LabConcept: React.FC<{ points: string[]; example?: string }> = ({
  points,
  example,
}) => {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="@container rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      {/* Baseline, so the title stays level with a first point made taller by a stacked fraction */}
      <div className="flex flex-col gap-x-4 gap-y-1 @3xl:flex-row @3xl:items-baseline">
        <h4 id={titleId} className="shrink-0 font-extrabold">
          <GameIcon name="uiBulb" className="mr-1.5 h-5 w-5" />
          핵심 개념
        </h4>
        <div className="min-w-0 flex-1 space-y-1">
          {points.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 marker:text-amber-500">
              {points.map((point, i) => (
                <li key={i} className="text-pretty">
                  <MathText text={point} />
                </li>
              ))}
            </ul>
          )}
          {example && (
            <p className="pl-5 text-pretty">
              <span className="mr-2 inline-block rounded-md bg-amber-200 px-1.5 text-xs font-bold">
                예
              </span>
              <MathText text={example} />
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
