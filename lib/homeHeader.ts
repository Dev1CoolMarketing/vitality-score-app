import { useSyncExternalStore } from 'react';

/** Top stop of the home dashboard's hero gradient. The nav header adopts it
    while the home feed is scrolled to the top so header + gradient read as one
    continuous surface (i.e. the header looks transparent). */
export const HOME_TOP_WASH = '#2E5530';

let atTop = true;
const listeners = new Set<() => void>();

export function setHomeScrollAtTop(next: boolean) {
  if (next === atTop) return;
  atTop = next;
  listeners.forEach((listener) => listener());
}

export function useHomeScrollAtTop() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => atTop,
    () => atTop,
  );
}
