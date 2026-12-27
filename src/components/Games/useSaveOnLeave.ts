import { useEffect, useEffectEvent } from 'react';

interface PageEvents {
  addEventListener(type: 'pagehide', listener: () => void): void;
  removeEventListener(type: 'pagehide', listener: () => void): void;
}

// Calls `leave` when the page goes away: reloaded, closed, or left for another one. Returns how to stop.
// Safari and Chrome both send `pagehide` for all of these, also for a page they keep to bring back later.
export function onPageLeave(leave: () => void, page: PageEvents = window): () => void {
  page.addEventListener('pagehide', leave);
  return () => page.removeEventListener('pagehide', leave);
}

// Runs `save` when a game is left in the middle: by the menu, which takes it off the screen, or with its
// page. One game can be left more than once (the page goes, then the screen with it, or the browser brings
// the page back as it was), so `save` has to leave nothing behind for the next call to save again.
export function useSaveOnLeave(save: () => void) {
  const leave = useEffectEvent(save);
  useEffect(() => {
    const stop = onPageLeave(() => leave());
    return () => {
      stop();
      leave();
    };
  }, []);
}
