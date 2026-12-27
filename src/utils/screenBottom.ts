// Space left between the menu and a question brought up to it, and between a box brought up from below
// the screen and the bottom of the screen
export const EDGE_GAP = 12;

// The y where a box stops showing. Something lying over the page, such as the open pad, ends the screen early.
export type ScreenBottom = (box: DOMRect) => number;
export const viewportBottom: ScreenBottom = () => window.innerHeight;

export const menuBottom = () => document.querySelector('header')?.getBoundingClientRect().bottom;

// How far the page has to go up for a box to end above the bottom of the screen. Nothing for a box that is
// not showing, or when none of the page shows, as under the pad on a phone.
export const hiddenBelow = (el: Element | null, getScreenBottom: ScreenBottom) => {
  const box = el?.getBoundingClientRect();
  const menu = menuBottom();
  if (!box?.height || menu === undefined) return 0;
  const screenBottom = getScreenBottom(box);
  return screenBottom > menu ? box.bottom + EDGE_GAP - screenBottom : 0;
};
