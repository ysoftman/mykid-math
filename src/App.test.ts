import { afterAll, beforeEach, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Navbar reads the build time when it loads, and only a build sets it
(globalThis as { __APP_BUILD_TIME__?: string }).__APP_BUILD_TIME__ = '2026-12-26T03:00:00.000Z';

const store = new Map<string, string>();
const realStorage = (globalThis as { localStorage?: Storage }).localStorage;
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  get length() {
    return store.size;
  },
} as Storage;
beforeEach(() => store.clear());
afterAll(() => {
  if (realStorage) globalThis.localStorage = realStorage;
  else delete (globalThis as { localStorage?: Storage }).localStorage;
});

const { App } = await import('./App');
const { saveLastChoice } = await import('./utils/storage');

// The app as it opens, on the roadmap
const app = () => renderToStaticMarkup(createElement(App));
const pressed = (html: string) =>
  [...html.matchAll(/aria-pressed="true"[^>]*>([^<]*)/g)].map((m) => m[1]);

test('the quiz stays in the page, out of sight, while another tab shows', () => {
  const html = app();
  expect(html.match(/ hidden=""/g)).toHaveLength(1);
  expect(html.match(/정답 확인하기/g)).toHaveLength(1);
  const hidden = html.indexOf('<div hidden="">');
  expect(hidden).toBeGreaterThan(-1);
  expect(html.indexOf('정답 확인하기')).toBeGreaterThan(hidden);
  // First in the page, because the last child but one would get the margin between screens
  expect(html).toMatch(/<main[^>]*><div hidden="">/);
});

test('a first visit opens the default unit at the middle difficulty', () => {
  const marks = pressed(app());
  expect(marks).toContain('5학년');
  expect(marks).toContain('중');
});

test('the next visit opens the unit and the difficulty picked last', () => {
  saveLastChoice({ topicId: 'decimalDiv', difficulty: 'easy' });
  const marks = pressed(app());
  expect(marks).toContain('6학년');
  expect(marks).not.toContain('5학년');
  expect(marks).toContain('하');

  saveLastChoice({ topicId: 'angles', difficulty: 'hard' });
  expect(pressed(app())).toContain('4학년');
  expect(pressed(app())).toContain('상');
});

test('a last choice that cannot be read opens the default', () => {
  for (const raw of ['{"topicId":"removedUnit","difficulty":"impossible"}', '{broken', '7']) {
    store.set('mykid_math_last_choice', raw);
    const marks = pressed(app());
    expect(marks, raw).toContain('5학년');
    expect(marks, raw).toContain('중');
  }
});

test('nothing is kept clear at the bottom of the screen while the pad is closed', () => {
  expect(app()).toContain('style="--pad-inset:0px"');
});
