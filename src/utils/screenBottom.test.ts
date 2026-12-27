import { afterEach, beforeEach, expect, test } from 'bun:test';
import { EDGE_GAP, hiddenBelow, type ScreenBottom, viewportBottom } from './screenBottom';

const MENU_BOTTOM = 73;
const SCREEN_HEIGHT = 820;
// Where the open pad starts on a tablet held sideways
const PAD_TOP = 432;

const page = globalThis as { document?: unknown; window?: unknown };
const real = { document: page.document, window: page.window };
let hasMenu = true;
beforeEach(() => {
  hasMenu = true;
  page.document = {
    querySelector: () =>
      hasMenu ? { getBoundingClientRect: () => ({ bottom: MENU_BOTTOM }) } : null,
  };
  page.window = { innerHeight: SCREEN_HEIGHT };
});
afterEach(() => {
  page.document = real.document;
  page.window = real.window;
});

const box = (top: number, height: number) =>
  ({
    getBoundingClientRect: () => ({ top, bottom: top + height, height, left: 100, right: 1000 }),
  }) as unknown as Element;
const underPad: ScreenBottom = () => PAD_TOP;

test('a box that ends behind the open pad comes up to a gap above it', () => {
  // Opened under a button standing just above the pad, the way the retry boxes of the review note are
  expect(hiddenBelow(box(410, 225), underPad)).toBe(410 + 225 + EDGE_GAP - PAD_TOP);
  // The page going up by that much leaves the box ending exactly a gap above the pad
  const up = hiddenBelow(box(410, 225), underPad);
  expect(hiddenBelow(box(410 - up, 225), underPad)).toBe(0);
});

test('a box that already ends above the pad stays where it is', () => {
  expect(hiddenBelow(box(150, 225), underPad)).toBeLessThanOrEqual(0);
});

test('with nothing over the page the bottom of the screen counts', () => {
  expect(hiddenBelow(box(700, 225), viewportBottom)).toBe(700 + 225 + EDGE_GAP - SCREEN_HEIGHT);
  expect(hiddenBelow(box(500, 225), viewportBottom)).toBeLessThanOrEqual(0);
});

test('the box itself is asked about, as the pad button only covers a corner', () => {
  let asked: DOMRect | undefined;
  const el = box(700, 100);
  hiddenBelow(el, (rect) => {
    asked = rect;
    return SCREEN_HEIGHT;
  });
  expect(asked).toEqual(el.getBoundingClientRect());
});

test('nothing moves for a box that is not showing or a page that is all covered', () => {
  expect(hiddenBelow(null, underPad)).toBe(0);
  expect(hiddenBelow(box(410, 0), underPad)).toBe(0);
  // The pad of a phone takes the whole screen, menu included
  expect(hiddenBelow(box(410, 225), () => 0)).toBe(0);
  hasMenu = false;
  expect(hiddenBelow(box(410, 225), underPad)).toBe(0);
});
