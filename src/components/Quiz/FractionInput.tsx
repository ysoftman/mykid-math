import type React from 'react';
import { cleanAnswerInput } from '../../utils/answer';

interface FractionInputProps {
  numerator: string;
  denominator: string;
  onChangeNumerator: (val: string) => void;
  onChangeDenominator: (val: string) => void;
  disabled?: boolean;
  // What the two boxes are for, read out before "분자" and "분모"
  label?: string;
}

export const FractionInput: React.FC<FractionInputProps> = ({
  numerator,
  denominator,
  onChangeNumerator,
  onChangeDenominator,
  disabled = false,
  label,
}) => {
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      className="inline-flex flex-col items-center justify-center p-2 bg-slate-50 border border-slate-300 rounded-xl"
    >
      <input
        type="text"
        inputMode="numeric"
        value={numerator}
        placeholder="분자"
        aria-label="분자"
        disabled={disabled}
        onChange={(e) => onChangeNumerator(cleanAnswerInput(e.target.value))}
        className="w-20 text-center text-lg font-bold py-1 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
      />
      <div className="w-16 h-0.5 bg-slate-400 my-1 rounded-full" />
      <input
        type="text"
        inputMode="numeric"
        value={denominator}
        placeholder="분모"
        aria-label="분모"
        disabled={disabled}
        onChange={(e) => onChangeDenominator(cleanAnswerInput(e.target.value))}
        className="w-20 text-center text-lg font-bold py-1 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
      />
    </div>
  );
};
