import { useEffect, useRef, type RefObject } from 'react';

/** Distance (px) that counts as a scroll and not as a finger resting on the trackpad. */
const START = 24;
/** Time (ms) in which the rest of the same scroll is ignored, and pause that ends it. */
const LOCK = 650;
const PAUSE = 140;
/** Smallest step (px) of a mouse wheel. Trackpads slide in smaller and smaller steps after the fingers leave. */
const NOTCH = 90;

export type Scroll = 'next' | 'previous' | 'left' | 'right';

/** Whether something under the pointer, like a long message, still has text to scroll that way. */
function scrollsInside(target: EventTarget | null, root: HTMLElement, dx: number, dy: number) {
  for (let node = target as HTMLElement | null; node && node !== root; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (dy && /auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight + 1) return true;
    if (dx && /auto|scroll/.test(overflowX) && node.scrollWidth > node.clientWidth + 1) return true;
  }
  return false;
}

/** One scroll is one step, however long the trackpad keeps sliding. */
export function useWheelTurn(area: RefObject<HTMLElement>, onScroll: (scroll: Scroll) => void) {
  const callback = useRef(onScroll);
  callback.current = onScroll;

  useEffect(() => {
    const root = area.current;
    if (!root) return;
    let [x, y, last, before, weakest, turned, locked] = [0, 0, -Infinity, 0, Infinity, -Infinity, false];
    function onWheel(event: WheelEvent) {
      // With ctrl it is a zoom, and with a button pressed the cube is being dragged.
      if (event.ctrlKey || event.buttons) return;
      const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 400 : 1;
      let [dx, dy] = [event.deltaX * unit, event.deltaY * unit];
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
      if (scrollsInside(event.target, root!, dx, dy)) return;
      event.preventDefault();
      const now = event.timeStamp;
      const strength = Math.abs(dx + dy);
      if (now - last > PAUSE) {
        [x, y] = [0, 0];
        locked = false;
      } else if (locked && now - turned > LOCK) {
        // Another scroll before the last one stopped sliding: it speeds up, or it is a wheel that keeps turning.
        if (strength > weakest * 2 + 6 || (strength >= NOTCH && strength >= before)) locked = false;
      }
      last = now;
      before = strength;
      weakest = Math.min(weakest, strength);
      if (locked || now - turned < LOCK) return;
      x += dx;
      y += dy;
      if (Math.max(Math.abs(x), Math.abs(y)) < START) return;
      const scroll: Scroll = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'next' : 'previous');
      [x, y, weakest, turned, locked] = [0, 0, strength, now, true];
      callback.current(scroll);
    }
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [area]);
}
