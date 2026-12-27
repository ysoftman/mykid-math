import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GAME_ASSETS } from '../utils/gameAssets';
import type { RewardResult } from '../utils/storage';
import { QuizRunner } from './Quiz/QuizRunner';
import { RewardModal } from './RewardModal';
import { ScratchPad } from './ScratchPad';
import { ScratchPadToggle } from './ScratchPadToggle';

const noop = () => {};
const render = (isOpen: boolean) =>
  renderToStaticMarkup(createElement(ScratchPadToggle, { isOpen, onToggle: noop }));

test('the pad button says what the next press does', () => {
  const closed = render(false);
  expect(closed).toContain('aria-label="연습장 열기"');
  expect(closed).toContain('aria-expanded="false"');
  expect(closed).toContain(`src="${GAME_ASSETS.uiPencil}"`);

  const open = render(true);
  expect(open).toContain('aria-label="연습장 닫기"');
  expect(open).toContain('aria-expanded="true"');
  expect(open).toContain(`src="${GAME_ASSETS.uiCross}"`);
});

test('the pad button stays in the same place when the pad opens', () => {
  const place = (html: string) =>
    html
      .match(/class="([^"]*)"/)?.[1]
      .split(' ')
      .filter((c) => /^(tablet:)?(fixed|right-|bottom-|left-|top-|h-|w-)/.test(c));

  expect(place(render(false))).toContain('fixed');
  expect(place(render(true))).toEqual(place(render(false)));
});

test('the pad button lies over the pad and under the reward window', () => {
  // The first z-index in the markup, which is the one on the outermost element
  const layer = (html: string) => Number(html.match(/class="[^"]*\bz-(\d+)/)?.[1]);
  const reward: RewardResult = {
    updatedStats: {} as RewardResult['updatedStats'],
    newBadges: ['first_step'],
    leveledUp: false,
    bonusStars: 0,
    missionCompleted: false,
  };
  const pad = layer(
    renderToStaticMarkup(createElement(ScratchPad, { isOpen: true, onClose: noop })),
  );
  const modal = layer(renderToStaticMarkup(createElement(RewardModal, { reward, onClose: noop })));

  expect(layer(render(true))).toBeGreaterThan(pad);
  expect(layer(render(true))).toBeLessThan(modal);
});

test('the quiz card button follows the pad', () => {
  const card = (isScratchPadOpen: boolean) =>
    renderToStaticMarkup(
      createElement(QuizRunner, {
        topicId: 'fractions',
        onStatsUpdated: noop,
        onReward: noop,
        isScratchPadOpen,
        onToggleScratchPad: noop,
      }),
    );

  expect(card(false)).toContain('<span>연습장 열기</span>');
  expect(card(false)).not.toContain('연습장 닫기');
  expect(card(true)).toContain('<span>연습장 닫기</span>');
  expect(card(true)).not.toContain('연습장 열기');
});
