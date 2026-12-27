import { expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Problem, TopicId, WrongNoteItem } from '../../types/math';
import { PLAIN_FRACTION_GUIDE } from '../../utils/answer';
import { generateProblemStrict as generateProblem, TOPICS } from '../../utils/problemGenerators';
import * as storage from '../../utils/storage';
import { importLabs } from '../../utils/testHelpers';
import { FractionInput } from '../Quiz/FractionInput';

const noop = () => {};
const load = () => importLabs(() => import('./ReviewNote'));

const note = (topicId: TopicId, n: number, problem: Partial<Problem> = {}): WrongNoteItem => ({
  id: `wrong_${topicId}_${n}`,
  problem: {
    id: `${topicId}_${n}`,
    topicId,
    subtopic: '연습',
    difficulty: 'easy',
    question: '1 + 1은 얼마인가요?',
    hint: '',
    answerType: 'number',
    correctAnswer: 2,
    explanations: [],
    ...problem,
  },
  userAnswer: '0',
  solvedAt: '2026. 12. 22.',
});

// The whole screen as it first appears with these notes saved
async function renderNotes(notes: WrongNoteItem[]): Promise<string> {
  const { ReviewNote } = await load();
  const saved = spyOn(storage, 'getWrongNotes').mockReturnValue(notes);
  try {
    return renderToStaticMarkup(
      createElement(ReviewNote, { onClose: noop, onRefreshStats: noop, onReward: noop }),
    );
  } finally {
    saved.mockRestore();
  }
}

const textOf = (html: string) => html.replace(/<[^>]+>/g, '').trim();
// [label, aria-pressed] of every button that can be pressed in
const toggles = (html: string) =>
  [...html.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>(.*?)<\/button>/g)].map((m) => [
    textOf(m[2]),
    m[1],
  ]);
const buttons = (html: string) =>
  [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => textOf(m[1]));
// Whether the parts come one after another in the markup
function inOrder(html: string, parts: string[]): boolean {
  let from = 0;
  for (const part of parts) {
    const at = html.indexOf(part, from);
    if (at < 0) return false;
    from = at + part.length;
  }
  return true;
}

test('a closed card never tells the answer', async () => {
  const html = await renderNotes(
    TOPICS.map((topic) => ({
      id: `wrong_${topic.id}`,
      problem: generateProblem(topic.id, 'medium'),
      userAnswer: '0',
      solvedAt: '2026. 12. 22.',
    })),
  );
  expect(html.match(/내가 적은 오답: /g)).toHaveLength(TOPICS.length);
  expect(html).not.toContain('정답: ');
});

test('every card names its grade and unit', async () => {
  const html = await renderNotes([note('fractionDiv', 1), note('fractionDiv', 2)]);
  expect(html.match(/6학년 분수의 나눗셈/g)).toHaveLength(2);
  // Notes of a single unit leave nothing to choose from
  expect(html).not.toContain('단원별로 보기');
});

test('units with notes get a button with their count, in the order they are taught', async () => {
  const { countByTopic } = await load();
  const notes = [
    note('fractionDiv', 1),
    note('bigNumbers', 1),
    note('fractionDiv', 2),
    note('fractions', 1),
  ];
  expect(countByTopic(notes)).toEqual([
    { key: 'bigNumbers', title: '큰 수', count: 1 },
    { key: 'fractions', title: '분수의 덧셈·뺄셈·곱셈', count: 1 },
    { key: 'fractionDiv', title: '분수의 나눗셈', count: 2 },
  ]);

  const html = await renderNotes(notes);
  expect(html).toContain('aria-label="단원별로 보기"');
  expect(toggles(html)).toEqual([
    ['전체 4', 'true'],
    ['큰 수 1', 'false'],
    ['분수의 덧셈·뺄셈·곱셈 1', 'false'],
    ['분수의 나눗셈 2', 'false'],
  ]);
  expect(html.match(/내가 적은 오답: /g)).toHaveLength(4);
});

test('choosing a unit shows only its notes, and all of them again once it has none left', async () => {
  const { countByTopic, notesOfTopic, shownTopic, TopicFilter } = await load();
  const notes = [note('fractionDiv', 1), note('bigNumbers', 1), note('fractionDiv', 2)];
  const groups = countByTopic(notes);

  expect(shownTopic('bigNumbers', groups)).toBe('bigNumbers');
  expect(notesOfTopic(notes, 'bigNumbers').map((n) => n.id)).toEqual(['wrong_bigNumbers_1']);
  expect(notesOfTopic(notes, null)).toEqual(notes);
  expect(
    toggles(
      renderToStaticMarkup(
        createElement(TopicFilter, { groups, total: 3, active: 'bigNumbers', onChange: noop }),
      ),
    ),
  ).toEqual([
    ['전체 3', 'false'],
    ['큰 수 1', 'true'],
    ['분수의 나눗셈 2', 'false'],
  ]);

  // The last 큰 수 note is conquered or deleted while only 큰 수 is shown
  const left = notes.filter((n) => n.problem.topicId !== 'bigNumbers');
  const shown = shownTopic('bigNumbers', countByTopic(left));
  expect(shown).toBeNull();
  expect(notesOfTopic(left, shown)).toEqual(left);
});

test('a note saved before units were recorded is still shown and counted', async () => {
  const { countByTopic, notesOfTopic } = await load();
  // Only the fields storage checks on reading
  const old = {
    id: 'wrong_old',
    problem: {
      id: 'old_1',
      subtopic: '예전 문제',
      question: '2 + 3은 얼마인가요?',
      answerType: 'number',
      correctAnswer: 5,
      explanations: [],
    },
    userAnswer: '6',
    solvedAt: '2026. 10. 7.',
  } as unknown as WrongNoteItem;
  const gone = note('removedUnit' as TopicId, 1);
  const notes = [old, note('fractions', 1), gone];

  expect(countByTopic(notes)).toEqual([
    { key: 'fractions', title: '분수의 덧셈·뺄셈·곱셈', count: 1 },
    { key: 'other', title: '기타', count: 2 },
  ]);
  expect(notesOfTopic(notes, 'other')).toEqual([old, gone]);

  const html = await renderNotes(notes);
  expect(html).toContain('2 + 3은 얼마인가요?');
  expect(html.match(/내가 적은 오답: /g)).toHaveLength(3);
  expect(toggles(html)).toEqual([
    ['전체 3', 'true'],
    ['분수의 덧셈·뺄셈·곱셈 1', 'false'],
    ['기타 2', 'false'],
  ]);
});

test('a retry is typed into the answer boxes of the quiz', async () => {
  const { RetryBox } = await load();
  const box = (problem: Problem) =>
    renderToStaticMarkup(createElement(RetryBox, { problem, onSubmit: noop, onCancel: noop }));
  const inputs = (html: string) => html.match(/<input[^>]*>/g) ?? [];
  const fraction: Partial<Problem> = { answerType: 'fraction', correctAnswer: { num: 3, den: 4 } };

  // 분자 and 분모 boxes instead of one box that wants "3/4" typed
  const typed = box(note('fractions', 1, fraction).problem);
  expect(typed).toContain(
    renderToStaticMarkup(
      createElement(FractionInput, {
        numerator: '',
        denominator: '',
        onChangeNumerator: noop,
        onChangeDenominator: noop,
      }),
    ),
  );
  expect(inputs(typed)).toHaveLength(2);
  expect(typed).not.toContain('3/4');
  expect(typed).toContain('기약분수로 적어요');

  // 약분 comes after grade 4
  const grade4 = box(note('fractionAdd', 1, fraction).problem);
  expect(grade4).toContain(PLAIN_FRACTION_GUIDE);
  expect(grade4).not.toMatch(/기약분수|약분/);

  const number = box(note('decimalAdd', 1, { correctAnswer: 0.7 }).problem);
  expect(inputs(number)).toHaveLength(1);
  expect(number).toContain('inputMode="decimal"');
  expect(number).not.toMatch(/기약분수|분모/);

  // A number pad on a tablet, whatever the answer is
  for (const tag of [...inputs(typed), ...inputs(number)]) {
    expect(tag).toMatch(/inputMode="(numeric|decimal)"/);
  }
  expect(buttons(typed)).toEqual(['확인', '취소']);
});

test('a retry is typed right under the problem, over the answer that was wrong', async () => {
  const { NoteProblem, RetryBox } = await load();
  const item = note('solids', 1, {
    question: '직육면체의 모서리는 모두 몇 개인가요?',
    visual: { kind: 'cuboid', size: [2, 3, 4] },
  });
  const retry = createElement(RetryBox, { problem: item.problem, onSubmit: noop, onCancel: noop });
  const problem = ['모서리는 모두 몇 개인가요?', '<svg'];

  // The order of the quiz, so the problem and its boxes fit together above the open pad
  const open = renderToStaticMarkup(createElement(NoteProblem, { item, retry }));
  expect(inOrder(open, [...problem, '내 답안', '확인', '취소', '내가 적은 오답'])).toBe(true);

  // No boxes until 다시 풀기 is pressed, and the card as it always was
  const html = await renderNotes([item]);
  expect(inOrder(html, [...problem, '내가 적은 오답', '해설 다시보기', '다시 풀기'])).toBe(true);
  expect(html).not.toContain('내 답안');
  expect(renderToStaticMarkup(createElement(NoteProblem, { item }))).not.toContain('내 답안');
});

test('opening a retry moves the page no further than it has to', async () => {
  const { retryScroll } = await load();
  // (how far the boxes reach below the screen, how far the question stands under the menu)
  // Both in sight: nothing moves
  expect(retryScroll(-50, 100)).toBe(0);
  // The boxes are behind the pad: up by that much, even where it takes the question behind the menu
  expect(retryScroll(30, 200)).toBe(30);
  expect(retryScroll(30, 10)).toBe(30);
  // The question is behind the menu, with room under the boxes: back down to its first line
  expect(retryScroll(-200, -80)).toBe(-80);
  // A picture too tall for both: down only as far as leaves the boxes in sight
  expect(retryScroll(-50, -300)).toBe(-50);
  // Nothing of the page shows, as under the pad on a phone
  expect(retryScroll(0, -300)).toBe(0);
});

test('what is said about an answer goes beside the buttons of a wide card, under the boxes of a narrow one', async () => {
  const { RetryBox } = await load();
  const problem = note('fractions', 1, {
    answerType: 'fraction',
    correctAnswer: { num: 3, den: 4 },
  }).problem;
  const box = (feedback?: string) =>
    renderToStaticMarkup(
      createElement(RetryBox, { problem, feedback, onSubmit: noop, onCancel: noop }),
    );
  const said = '아직 정답이 아니에요.';

  // Written twice. Only the stylesheet knows how wide the card is, and it shows one of the two
  const html = box(said);
  const [beside, under] = [
    ...html.matchAll(/<div class="([^"]*)">아직 정답이 아니에요\.<\/div>/g),
  ].map((m) => m[1].split(' '));
  expect(html.split(said)).toHaveLength(3);
  expect(inOrder(html, ['취소', beside.join(' '), '기약분수로 적어요', under.join(' ')])).toBe(
    true,
  );

  const step = beside.find((name) => name.endsWith(':flex'))?.split(':')[0];
  expect(step).toMatch(/^@/);
  expect(beside).toContain('hidden');
  expect(under).toContain(`${step}:hidden`);
  expect(under).not.toContain('hidden');
  // No height of its own beside the buttons, so a second line of it pushes nothing around
  expect(beside).toContain('h-0');

  // Nothing said yet: no room kept for it either
  expect(box()).not.toContain(`${step}:`);
});

test('deleting a note asks first', async () => {
  const { DeleteControl } = await load();
  const control = (isConfirming: boolean) =>
    renderToStaticMarkup(
      createElement(DeleteControl, { isConfirming, onAsk: noop, onDelete: noop, onCancel: noop }),
    );

  expect(buttons(control(false))).toEqual(['삭제']);
  expect(control(false)).not.toContain('정말 지울까요?');

  expect(control(true)).toContain('정말 지울까요?');
  // 그만두기 takes the place of 삭제 at the end, so a second tap there deletes nothing
  expect(buttons(control(true))).toEqual(['지우기', '그만두기']);

  // No card asks until its delete button is pressed
  const html = await renderNotes([note('fractions', 1), note('angles', 1)]);
  expect(buttons(html).filter((b) => b === '삭제')).toHaveLength(2);
  expect(html).not.toContain('지우기');
});

test('a second tap right after the delete button is not an answer', async () => {
  const { isSamePress } = await load();
  const askedAt = 1000;
  // The second half of a double tap lands where the question has just appeared
  expect(isSamePress({ timeStamp: 1150, detail: 1 }, askedAt)).toBe(true);
  expect(isSamePress({ timeStamp: 1150, detail: 2 }, askedAt)).toBe(true);
  // Read, then pressed
  expect(isSamePress({ timeStamp: 2000, detail: 1 }, askedAt)).toBe(false);
  // Enter or Space on the focused button is never a slip of the finger
  expect(isSamePress({ timeStamp: 1150, detail: 0 }, askedAt)).toBe(false);
});

// Runs with a storage of its own, then puts back whatever another test file left in place
function withStorage<T>(run: () => T): T {
  const had = 'localStorage' in globalThis;
  const before = globalThis.localStorage;
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
  try {
    return run();
  } finally {
    if (had) globalThis.localStorage = before;
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
}

test('the screen tells how many notes are kept', async () => {
  const kept = withStorage(() => {
    for (let i = 0; i < 60; i++) storage.addWrongNote(note('fractions', i));
    return storage.getWrongNotes();
  });

  expect(kept.length).toBeLessThan(60);
  expect(await renderNotes(kept)).toContain(`오답 노트는 최근 ${kept.length}개까지 보관해요.`);
});

test('a note already conquered in another tab gives no second star', async () => {
  const { conquerNote } = await load();
  withStorage(() => {
    storage.addWrongNote(note('fractions', 1));
    storage.addWrongNote(note('angles', 1));
    const before = storage.getStats();

    const reward = conquerNote('fractions_1');
    expect(reward?.updatedStats.stars).toBe(before.stars + 1);
    expect(storage.getWrongNotes().map((n) => n.problem.id)).toEqual(['angles_1']);

    // The other tab still lists the note, and the answer typed there is right as well
    expect(conquerNote('fractions_1')).toBeNull();
    const after = storage.getStats();
    expect(after.stars).toBe(before.stars + 1);
    expect(after.wrongConquered).toBe(before.wrongConquered + 1);
    expect(storage.getWrongNotes().map((n) => n.problem.id)).toEqual(['angles_1']);

    // A note that is still saved goes on giving its star
    expect(conquerNote('angles_1')?.updatedStats.stars).toBe(before.stars + 2);
  });
});
