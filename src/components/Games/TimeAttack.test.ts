import { afterAll, beforeAll, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getStats } from '../../utils/storage';
import { AnswerFeedback, saveLeftGame } from './TimeAttack';

const render = (correct: boolean) =>
  renderToStaticMarkup(createElement(AnswerFeedback, { feedback: { correct, answer: '12' } }));

// The message lies over the next problem, where "정답은 12" alone reads as the answer to that one
test('a wrong answer says its answer is that of the problem before', () => {
  expect(render(false)).toContain('아쉬워요! 앞 문제의 정답은 12');
});

test('a right answer shows no answer', () => {
  expect(render(true)).toContain('정답!');
  expect(render(true)).not.toContain('12');
});

test('how the answer went is a message for a screen reader', () => {
  expect(render(true)).toMatch(/<div role="status"[^>]*>.*정답!/);
  expect(render(false)).toMatch(/<div role="status"[^>]*>.*앞 문제의 정답은 12/);
});

const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const store = new Map<string, string>();
beforeAll(() => {
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});
afterAll(() => {
  if (real) Object.defineProperty(globalThis, 'localStorage', real);
  else delete (globalThis as { localStorage?: Storage }).localStorage;
});

// A reload sends the page away, and leaving by the menu takes the game off the screen: one can follow the other
test('a game left in the middle is saved once, however often it is left', () => {
  store.clear();
  const before = getStats();
  const unsaved = { current: 2 };

  expect(saveLeftGame(unsaved)).toBe(true);
  expect(unsaved.current).toBe(0);
  expect(getStats().stars).toBe(before.stars + 2);
  expect(getStats().timeAttackBest).toBe(2);

  expect(saveLeftGame(unsaved)).toBe(false);
  expect(getStats().stars).toBe(before.stars + 2);
});

test('a game with no right answer yet saves nothing on leaving', () => {
  store.clear();
  expect(saveLeftGame({ current: 0 })).toBe(false);
  expect(store.size).toBe(0);
});
