import { expect, mock, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { TopicId } from '../types/math';
import { TOPICS } from '../utils/problemGenerators';
import { exportData, getStats, importData } from '../utils/storage';
import {
  accuracyPercent,
  importFailureMessage,
  needsMorePractice,
  PRACTICE_BELOW_PERCENT,
  PRACTICE_MIN_SOLVED,
  REVOKE_DELAY_MS,
  Roadmap,
  saveTextFile,
} from './Roadmap';

const noop = () => {};
const counts = (solvedCount: number, correctCount: number) => ({ solvedCount, correctCount });

// The roadmap of the grade that holds the first unit given, with every other unit left unsolved
function roadmap(records: Partial<Record<TopicId, [solved: number, correct: number]>>): string {
  const stats = getStats();
  for (const { id } of TOPICS) stats.topicProgress[id] = { ...counts(0, 0), stars: 0 };
  for (const [id, [solved, correct]] of Object.entries(records) as [TopicId, [number, number]][]) {
    stats.topicProgress[id] = { ...counts(solved, correct), stars: correct * 2 };
  }
  return renderToStaticMarkup(
    createElement(Roadmap, {
      stats,
      selectedTopicId: Object.keys(records)[0] as TopicId,
      onSelectTopic: noop,
      onOpenWrongNotes: noop,
      onDataImported: noop,
      onStartQuiz: noop,
    }),
  );
}

// What one unit's card says, as a child reads it plus the words kept for a screen reader
function cardText(html: string, topicId: TopicId): string {
  const title = TOPICS.find((t) => t.id === topicId)?.title;
  const card = html.split('<button').find((part) => part.includes(`${title}</h4>`));
  if (!card) throw new Error(`No card for ${topicId}`);
  return card
    .slice(0, card.indexOf('</button>'))
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]+>/g, '');
}

test('the rate is a whole percent and a unit with nothing solved has none', () => {
  expect(accuracyPercent(counts(0, 0))).toBeNull();
  expect(accuracyPercent(counts(4, 0))).toBe(0);
  expect(accuracyPercent(counts(3, 1))).toBe(33);
  expect(accuracyPercent(counts(3, 2))).toBe(67);
  expect(accuracyPercent(counts(12, 5))).toBe(42);
  expect(accuracyPercent(counts(7, 7))).toBe(100);
});

test('counts that disagree never give a rate outside 0 to 100', () => {
  expect(accuracyPercent(counts(5, 6))).toBe(100);
  expect(accuracyPercent(counts(5, -1))).toBe(0);
});

test('only a unit with enough answers and a low rate needs more practice', () => {
  expect(PRACTICE_MIN_SOLVED).toBe(5);
  expect(PRACTICE_BELOW_PERCENT).toBe(60);

  expect(needsMorePractice(counts(0, 0))).toBe(false);
  // Too few answers to tell, however low the rate
  expect(needsMorePractice(counts(4, 0))).toBe(false);
  expect(needsMorePractice(counts(5, 0))).toBe(true);
  expect(needsMorePractice(counts(5, 2))).toBe(true);
  // 60% is not under 60%
  expect(needsMorePractice(counts(5, 3))).toBe(false);
  expect(needsMorePractice(counts(100, 59))).toBe(true);
  expect(needsMorePractice(counts(100, 60))).toBe(false);
  expect(needsMorePractice(counts(20, 20))).toBe(false);
});

test('the label never disagrees with the percent on the card', () => {
  // 59.6% is shown as 60%
  expect(accuracyPercent(counts(52, 31))).toBe(60);
  expect(needsMorePractice(counts(52, 31))).toBe(false);
  // 59.4% is shown as 59%
  expect(accuracyPercent(counts(32, 19))).toBe(59);
  expect(needsMorePractice(counts(32, 19))).toBe(true);
});

test('each kind of unit card shows its rate and only the weak one is labelled', () => {
  const html = roadmap({
    angles: [3, 1],
    mulDiv: [12, 5],
    triangles: [10, 9],
    relations: [5, 3],
  });

  const unsolved = cardText(html, 'bigNumbers');
  expect(unsolved).toContain('푼 문제: 0개 (정답 0개)');
  expect(unsolved).not.toContain('%');
  expect(unsolved).not.toContain('정답률');
  expect(unsolved).not.toContain('더 연습해요');

  const few = cardText(html, 'angles');
  expect(few).toContain('푼 문제: 3개 (정답 1개 · 정답률 33%)');
  expect(few).not.toContain('더 연습해요');

  const weak = cardText(html, 'mulDiv');
  expect(weak).toContain('푼 문제: 12개 (정답 5개 · 정답률 42%)');
  expect(weak).toContain('더 연습해요');

  const strong = cardText(html, 'triangles');
  expect(strong).toContain('푼 문제: 10개 (정답 9개 · 정답률 90%)');
  expect(strong).not.toContain('더 연습해요');

  const edge = cardText(html, 'relations');
  expect(edge).toContain('푼 문제: 5개 (정답 3개 · 정답률 60%)');
  expect(edge).not.toContain('더 연습해요');

  expect(html.match(/더 연습해요/g)).toHaveLength(1);
});

test('the label takes no room in the card and a card still opens its unit', () => {
  const html = roadmap({ mulDiv: [12, 5] });
  const label = html.match(/<span class="([^"]*)">더 연습해요<\/span>/)?.[1].split(' ');
  expect(label).toContain('absolute');
  // The card the label is placed against
  expect(html).toMatch(/<button type="button" class="relative [^"]*"><span class="absolute/);
  for (const text of ['학습 시작', '단원 3 · 4학년 1학기']) {
    expect(cardText(html, 'mulDiv')).toContain(text);
  }
});

test('an exported file keeps its address until the download has had time to start', async () => {
  const anchor = { href: '', download: '', click: mock(() => {}) };
  const hadDocument = 'document' in globalThis;
  const realDocument = globalThis.document;
  globalThis.document = { createElement: () => anchor } as unknown as Document;
  const revoke = spyOn(URL, 'revokeObjectURL');
  const later: [run: () => void, ms: number][] = [];
  const timeout = spyOn(globalThis, 'setTimeout').mockImplementation(((
    run: () => void,
    ms: number,
  ) => {
    later.push([run, ms]);
    return 0;
  }) as unknown as typeof setTimeout);
  try {
    saveTextFile('mykid-math-2026-12-26.json', '{"stats":1}');

    expect(anchor.download).toBe('mykid-math-2026-12-26.json');
    expect(anchor.href).toStartWith('blob:');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    // Still there after the click, with the text that was handed over
    expect(revoke).not.toHaveBeenCalled();
    const saved = await fetch(anchor.href);
    expect(await saved.text()).toBe('{"stats":1}');
    expect(saved.headers.get('content-type')).toContain('application/json');

    expect(later).toHaveLength(1);
    expect(later[0][1]).toBe(REVOKE_DELAY_MS);
    expect(REVOKE_DELAY_MS).toBeGreaterThanOrEqual(10_000);
    later[0][0]();
    expect(revoke).toHaveBeenCalledWith(anchor.href);
  } finally {
    timeout.mockRestore();
    revoke.mockRestore();
    if (hadDocument) globalThis.document = realDocument;
    else delete (globalThis as { document?: Document }).document;
  }
});

test('a backup that could not be saved is not called a wrong file', () => {
  const hadStorage = 'localStorage' in globalThis;
  const realStorage = globalThis.localStorage;
  const saved = new Map<string, string>();
  let full = false;
  globalThis.localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      saved.set(key, value);
    },
    removeItem: (key: string) => void saved.delete(key),
  } as Storage;
  // What the import button would tell the child, or null when the file was taken
  const said = (json: string): string | null => {
    try {
      importData(json);
    } catch (error) {
      return importFailureMessage(error);
    }
    return null;
  };
  try {
    const backup = exportData();
    expect(said(backup)).toBeNull();
    for (const wrong of ['not json', '{"app":"another"}']) {
      expect(said(wrong)).toBe('올바른 기록 파일이 아니에요.');
    }

    full = true;
    const message = said(backup);
    expect(message).toContain('저장하지 못했어요');
    expect(message).not.toContain('파일');
    // The file is still the thing to look at when it is wrong, full storage or not
    expect(said('not json')).toBe('올바른 기록 파일이 아니에요.');
  } finally {
    if (hadStorage) globalThis.localStorage = realStorage;
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
});
