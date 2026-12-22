import { expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateProblem, TOPICS } from '../../utils/problemGenerators';
import * as storage from '../../utils/storage';
import { importLabs } from '../../utils/testHelpers';

test('a closed card never tells the answer', async () => {
  const { ReviewNote } = await importLabs(() => import('./ReviewNote'));
  const notes = spyOn(storage, 'getWrongNotes').mockReturnValue(
    TOPICS.map((topic) => ({
      id: `wrong_${topic.id}`,
      problem: generateProblem(topic.id, 'medium'),
      userAnswer: '0',
      solvedAt: '2026. 12. 22.',
    })),
  );
  try {
    const noop = () => {};
    const html = renderToStaticMarkup(
      createElement(ReviewNote, { onClose: noop, onRefreshStats: noop, onReward: noop }),
    );
    expect(html.match(/내가 적은 오답: /g)).toHaveLength(TOPICS.length);
    expect(html).not.toContain('정답: ');
  } finally {
    notes.mockRestore();
  }
});
