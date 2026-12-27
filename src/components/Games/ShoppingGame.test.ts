import { afterAll, beforeAll, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CartLine, Discount } from '../../utils/shopping';
import { getStats, SHOPPING_STARS } from '../../utils/storage';
import { CartCard, saveUnsaved } from './ShoppingGame';
import { onPageLeave } from './useSaveOnLeave';

const QUARTER: Discount = { num: 1, den: 4, percent: false };
const line = (discount?: Discount): CartLine => ({
  goods: { id: 'apple', name: '사과', price: 4000 },
  qty: 1,
  discount,
});
const card = (discount?: Discount, hideRate = false) =>
  renderToStaticMarkup(createElement(CartCard, { line: line(discount), hideRate }));
// The class of the element whose text starts with the given words
const classOf = (html: string, text: string) =>
  html.match(new RegExp(`class="([^"]*)">${text}`))?.[1];

test('a price to take a discount from is as easy to read as any other price', () => {
  const html = card(QUARTER);
  expect(html).toContain('정가 4,000원');
  expect(html).not.toContain('line-through');
  expect(classOf(html, '정가 4,000원')).toBe(classOf(card(), '4,000원'));
  expect(classOf(html, '정가 4,000원')).toContain('font-bold');
});

test('a price with no discount is not called 정가', () => {
  expect(card()).toContain('4,000원');
  expect(card()).not.toContain('정가');
});

test('a round that asks for the rate tells the price before from the price paid', () => {
  const html = card(QUARTER, true);
  expect(html).toContain('정가 4,000원');
  expect(html).toContain('3,000원에 샀어요');
  expect(classOf(html, '3,000원에 샀어요')).not.toBe(classOf(html, '정가 4,000원'));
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

test('right answers are saved once, by the last answer or by leaving, whichever comes first', () => {
  store.clear();
  const before = getStats().stars;

  // Leaving after three right answers
  const unsaved = { current: 3 };
  saveUnsaved(unsaved);
  expect(getStats().stars).toBe(before + 3 * SHOPPING_STARS);
  expect(unsaved.current).toBe(0);

  // Two more, then the last answer saves, and leaving after it finds nothing left
  unsaved.current += 2;
  saveUnsaved(unsaved);
  expect(getStats().stars).toBe(before + 5 * SHOPPING_STARS);
  saveUnsaved(unsaved);
  expect(getStats().stars).toBe(before + 5 * SHOPPING_STARS);
});

// A reload or a closed tab takes the page away without taking the game off the screen first
test('a game is saved when its page goes away, and once when the screen goes after it', () => {
  store.clear();
  const before = getStats().stars;
  const page = new EventTarget();
  const unsaved = { current: 2 };
  const leave = () => {
    if (unsaved.current > 0) saveUnsaved(unsaved);
  };

  const stop = onPageLeave(leave, page);
  page.dispatchEvent(new Event('pagehide'));
  expect(getStats().stars).toBe(before + 2 * SHOPPING_STARS);

  // What the game does when it goes off the screen: stop listening, then leave
  stop();
  leave();
  expect(getStats().stars).toBe(before + 2 * SHOPPING_STARS);

  // A game that is gone does not answer for the page any more
  unsaved.current = 1;
  page.dispatchEvent(new Event('pagehide'));
  expect(getStats().stars).toBe(before + 2 * SHOPPING_STARS);
});

// The browser can bring a page back as it was left, and the game then goes on
test('a game that goes on after its page was left saves only what came after', () => {
  store.clear();
  const before = getStats().stars;
  const page = new EventTarget();
  const unsaved = { current: 2 };
  onPageLeave(() => {
    if (unsaved.current > 0) saveUnsaved(unsaved);
  }, page);

  page.dispatchEvent(new Event('pagehide'));
  unsaved.current += 3;
  saveUnsaved(unsaved); // the last answer
  expect(getStats().stars).toBe(before + 5 * SHOPPING_STARS);
  page.dispatchEvent(new Event('pagehide')); // a reload on the result
  expect(getStats().stars).toBe(before + 5 * SHOPPING_STARS);
});
