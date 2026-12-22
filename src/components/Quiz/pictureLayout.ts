import type { Problem } from '../../types/math';

// Two columns on a tablet held sideways, where a picture above the answer would push it off the screen
// or under the keyboard. Put the class on the parent of the question, the picture and the answer (its last child).
const COLUMNS = 'tablet:lg:grid tablet:lg:items-start tablet:lg:gap-x-6';
const ANSWER_BESIDE_PICTURE = `${COLUMNS} tablet:lg:grid-cols-[minmax(0,1fr)_19rem] tablet:lg:[&>h3]:col-span-full`;
const QUESTION_BESIDE_PICTURE = `${COLUMNS} tablet:lg:grid-cols-[minmax(0,1fr)_26rem] tablet:lg:grid-rows-[auto_1fr] tablet:lg:[&>h3]:col-start-1 tablet:lg:[&>h3+*]:col-start-2 tablet:lg:[&>h3+*]:row-span-2 tablet:lg:[&>h3~div:last-child]:col-start-1`;

export const pictureLayout = ({ question, visual }: Problem) => {
  if (!visual) return { columns: '', isAnswerNarrow: false };
  // A tall picture, or choices that take four lines, leaves no room for the picture below the question
  const isQuestionBeside =
    visual.kind === 'axis-graph' || visual.kind === 'band-graphs' || question.includes('\n①');
  return {
    columns: isQuestionBeside ? QUESTION_BESIDE_PICTURE : ANSWER_BESIDE_PICTURE,
    isAnswerNarrow: !isQuestionBeside,
  };
};
