import { expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { sound } from '../utils/audio';
import { getStats } from '../utils/storage';
import type { Tab } from './Navbar';

// Navbar reads the build time when it loads, and only a build sets it
(globalThis as { __APP_BUILD_TIME__?: string }).__APP_BUILD_TIME__ = '2026-12-26T03:00:00.000Z';
const { Navbar } = await import('./Navbar');

const noop = () => {};
const TABS: Tab[] = ['roadmap', 'lab', 'quiz', 'review', 'games', 'shop'];
const render = (currentTab: Tab, isScratchPadOpen = false) =>
  renderToStaticMarkup(
    createElement(Navbar, {
      currentTab,
      onTabChange: noop,
      stats: getStats(),
      isScratchPadOpen,
      onToggleScratchPad: noop,
      wrongCount: 2,
    }),
  );
// Every button as [its tag, what it says]
const buttons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(
    ([, tag, inside]) => [tag, inside.replace(/<[^>]+>/g, '')] as const,
  );

test('only the tab of the screen on show is marked as the current page', () => {
  const words: Record<Tab, RegExp> = {
    roadmap: /^로드맵$/,
    lab: /실험실$/,
    quiz: /퀴즈$/,
    review: /^오답/,
    games: /^게임$/,
    shop: /^상점$/,
  };
  for (const tab of TABS) {
    const current = buttons(render(tab)).filter(([tag]) => tag.includes('aria-current'));
    // Once in the wide menu and once in the row of six under it
    expect(current).toHaveLength(2);
    for (const [tag, text] of current) {
      expect(tag).toContain('aria-current="page"');
      expect(text).toMatch(words[tab]);
    }
  }
});

test('the sound button keeps one name and tells on from off', () => {
  const soundButton = (html: string) =>
    buttons(html).find(([tag]) => tag.includes('aria-label="효과음"'))?.[0];

  expect(soundButton(render('roadmap'))).toContain('aria-pressed="true"');
  expect(soundButton(render('roadmap'))).toContain('title="효과음 끄기"');

  const off = spyOn(sound, 'isEnabled').mockReturnValue(false);
  try {
    expect(soundButton(render('roadmap'))).toContain('aria-pressed="false"');
    expect(soundButton(render('roadmap'))).toContain('title="효과음 켜기"');
  } finally {
    off.mockRestore();
  }
});

test('the pad button and the tabs keep what they had', () => {
  expect(render('quiz', false)).toContain('aria-label="연습장 열기"');
  expect(render('quiz', false)).toContain('aria-expanded="false"');
  expect(render('quiz', true)).toContain('aria-label="연습장 닫기"');
  expect(render('quiz', true)).toContain('aria-expanded="true"');
  // The brand button also opens the roadmap, but it is not a tab
  expect(buttons(render('roadmap'))[0][0]).not.toContain('aria-current');
  expect(buttons(render('review')).map(([, text]) => text)).toContain('오답(2)');
});
