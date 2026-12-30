import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { animate, useReducedMotion, type AnimationPlaybackControls } from 'motion/react';
import { turnTo, turnTowards, type CubePosition, type FaceId, type Turn } from '../../lib/cubeFaces';

type Axis = 'x' | 'y';

/** Pixels before a press becomes a drag; below it, a press is still a click. */
const DRAG_START = 7;
/** Part of a quarter turn that is enough to complete it, and speed (px/ms) that completes a shorter one. */
const TURN_AT = 0.33;
const FLICK_SPEED = 0.35;
/** A pointer that stays still this long (ms) while dragging lets the cube go to a face. */
const HOLD = 900;

interface Drag { pointer: number; mouse: boolean; x: number; y: number; from: number; axis: Axis | null; moved: boolean; last: number; time: number; speed: number }

/** Dragging right or down is positive: it brings the left or the upper face to the front. */
const slotFor = (axis: Axis, angle: number): Turn =>
  axis === 'x' ? (angle > 0 ? 'left' : 'right') : (angle > 0 ? 'up' : 'down');

const axisOf = (slot: Turn): Axis => (slot === 'left' || slot === 'right' ? 'x' : 'y');

interface Options {
  initial: CubePosition;
  size: number;
  /** Draws one frame. The angle goes from -90 to 90 around a single axis. */
  onFrame: (axis: Axis, angle: number, position: CubePosition) => void;
  onSettle: (position: CubePosition) => void;
  /** The cube stopped, whether or not another face came to the front. */
  onRest: (position: CubePosition) => void;
  /** The last turn reached its end while moving. */
  onLand: () => void;
  /** Whether the cube can start turning around the other axis. */
  aligned: () => boolean;
}

/** One quarter turn at a time, horizontal or vertical, that always ends with a face in front. */
export function useCubeTurn({ initial, size, onFrame, onSettle, onRest, onLand, aligned }: Options) {
  const reduceMotion = useReducedMotion() ?? false;
  const [position, setPosition] = useState(initial);
  const state = useRef({ axis: 'x' as Axis, angle: 0, position });
  const running = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  /** Face to reach, in one or two turns. Grabbing the cube cancels it. */
  const target = useRef<FaceId | null>(null);
  /** Turn asked for while another one was running. */
  const queued = useRef<Turn | null>(null);

  const draw = useCallback((axis: Axis, angle: number) => {
    state.current.axis = axis;
    state.current.angle = angle;
    onFrame(axis, angle, state.current.position);
  }, [onFrame]);

  // The faces were just reassigned around the new front one: start again from zero before painting.
  useLayoutEffect(() => {
    state.current.position = position;
    draw(state.current.axis, 0);
  }, [position, draw]);

  const waiting = useRef(0);
  useEffect(() => () => {
    running.current?.stop();
    cancelAnimationFrame(waiting.current);
  }, []);

  const finish = useCallback((end: -90 | 0 | 90) => {
    const { axis, angle } = state.current;
    const next = end ? turnTo(state.current.position, slotFor(axis, end)) : state.current.position;
    const done = () => {
      running.current?.stop();
      running.current = null;
      // Only the last face bounces, not the ones on the way to it.
      const continues = queued.current !== null || (target.current !== null && turnTowards(next, target.current) !== null);
      if (!reduceMotion && !continues) onLand();
      if (!end) {
        draw(axis, 0);
        return advance.current();
      }
      setPosition(next);
      onSettle(next);
    };
    running.current?.stop();
    if (reduceMotion || angle === end) return done();
    // The spring would go past the end: the turn stops there, and the bounce takes over from it.
    let arrived = false;
    const arrive = () => {
      if (arrived) return;
      arrived = true;
      draw(axis, end);
      done();
    };
    running.current = animate(angle, end, {
      type: 'spring', stiffness: 50, damping: 8.5, restDelta: 0.05, restSpeed: 1,
      onUpdate: value => {
        if (arrived) return;
        if (angle < end ? value >= end : value <= end) arrive();
        else draw(axis, value);
      },
      onComplete: arrive,
    });
  }, [draw, onLand, onSettle, reduceMotion]);

  const start = useCallback((slot: Turn) => {
    draw(axisOf(slot), 0);
    finish(slot === 'left' || slot === 'up' ? 90 : -90);
  }, [draw, finish]);

  // Runs each time the cube stops: turns again if the requested face is not in front yet.
  const advance = useRef(() => {});
  advance.current = () => {
    cancelAnimationFrame(waiting.current);
    if (drag.current) return;
    const slot = target.current && turnTowards(state.current.position, target.current);
    if (!slot) target.current = null;
    const next = slot || queued.current;
    if (next) {
      // Rows and columns can't turn at once: the last ones reach their place first.
      if (axisOf(next) !== state.current.axis && !aligned()) {
        waiting.current = requestAnimationFrame(() => advance.current());
        return;
      }
      if (!slot) queued.current = null;
      return start(next);
    }
    onRest(state.current.position);
  };

  // After a turn, once the faces are in their new places.
  useEffect(() => { advance.current(); }, [position]);

  const turn = useCallback((slot: Turn) => {
    if (drag.current) return;
    target.current = null;
    queued.current = slot;
    if (!running.current) advance.current();
  }, []);

  const goTo = useCallback((face: FaceId) => {
    target.current = face;
    queued.current = null;
    if (!running.current && !drag.current) advance.current();
  }, []);

  /** Puts a face in front without turning, for when nobody can see the cube. */
  const jumpTo = useCallback((next: CubePosition) => {
    running.current?.stop();
    running.current = null;
    target.current = null;
    queued.current = null;
    setPosition(next);
    onSettle(next);
  }, [onSettle]);

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // A second finger does not take the cube, but a new press of the same pointer means that the last one ended.
    if (drag.current && drag.current.pointer !== event.pointerId) return;
    suppressClick.current = false;
    // A field with text being edited keeps the pointer for selecting it.
    const field = (event.target as HTMLElement).closest<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    if (field && field === document.activeElement && field.value) return;
    // Grabbing a cube that is still moving holds it where it is.
    const moving = running.current !== null;
    running.current?.stop();
    running.current = null;
    target.current = null;
    queued.current = null;
    const { axis, angle } = state.current;
    drag.current = {
      pointer: event.pointerId, mouse: event.pointerType === 'mouse', x: event.clientX, y: event.clientY, from: angle,
      axis: moving ? axis : null, moved: moving,
      last: axis === 'x' ? event.clientX : event.clientY, time: event.timeStamp, speed: 0,
    };
    if (moving) event.currentTarget.setPointerCapture(event.pointerId);
    watchHold();
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    watchHold();
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.axis) {
      if (Math.hypot(dx, dy) < DRAG_START) return;
      // The first movement decides the axis, and the drag stays on it.
      current.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      current.moved = true;
      current.x = event.clientX;
      current.y = event.clientY;
      current.last = current.axis === 'x' ? event.clientX : event.clientY;
      current.time = event.timeStamp;
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const along = current.axis === 'x' ? event.clientX : event.clientY;
    const elapsed = event.timeStamp - current.time;
    if (elapsed > 0) {
      current.speed = current.speed * 0.4 + ((along - current.last) / elapsed) * 0.6;
      current.last = along;
      current.time = event.timeStamp;
    }
    const distance = current.axis === 'x' ? event.clientX - current.x : event.clientY - current.y;
    draw(current.axis, Math.max(-90, Math.min(90, current.from + (distance / size) * 90)));
  }

  // Leaving a frame while dragging can go completely unnoticed: no event arrives, not even when the button
  // is released. The pointer only seems to stop, so a stop that lasts is an end too.
  const held = useRef(0);
  useEffect(() => () => window.clearTimeout(held.current), []);
  function watchHold() {
    window.clearTimeout(held.current);
    held.current = window.setTimeout(() => {
      if (drag.current?.moved) {
        suppressClick.current = true;
        releaseRef.current(performance.now(), false);
      }
    }, HOLD);
  }

  /** Ends the drag and lets the cube go to a face. `flick` is false when nobody let go on purpose. */
  function release(time: number, flick: boolean) {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    window.clearTimeout(held.current);
    if (!current.moved) return advance.current();
    const { angle } = state.current;
    const direction = Math.sign(angle);
    // A pause before letting go is not a flick.
    const speed = !flick || time - current.time > 80 ? 0 : current.speed * direction;
    const completes = direction !== 0 && speed > -FLICK_SPEED && (speed > FLICK_SPEED || Math.abs(angle) > 90 * TURN_AT);
    finish(completes ? (direction * 90) as 90 | -90 : 0);
  }
  const releaseRef = useRef(release);
  releaseRef.current = release;

  function onPointerEnd(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    // A finger is first captured by what it touched: that one losing it to the cube is not an end.
    if (event.type === 'lostpointercapture' && event.target !== event.currentTarget) return;
    if (current.moved) suppressClick.current = true;
    release(event.timeStamp, event.type === 'pointerup');
  }

  // The end of a press can happen where the page never hears about it: outside of the window or of the
  // frame that holds the page, or in a menu of the browser. Any sign of that lets the cube go, so that
  // it never stays between two faces.
  useEffect(() => {
    const letGo = (event: Event) => releaseRef.current(event.timeStamp, false);
    const onMouse = (event: MouseEvent) => {
      if (drag.current?.mouse && !(event.buttons & 1)) letGo(event);
    };
    const root = document.documentElement;
    window.addEventListener('mousemove', onMouse, true);
    window.addEventListener('mouseover', onMouse, true);
    root.addEventListener('mouseleave', letGo);
    window.addEventListener('contextmenu', letGo, true);
    window.addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', letGo);
    return () => {
      window.removeEventListener('mousemove', onMouse, true);
      window.removeEventListener('mouseover', onMouse, true);
      root.removeEventListener('mouseleave', letGo);
      window.removeEventListener('contextmenu', letGo, true);
      window.removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', letGo);
    };
  }, []);

  /** Letting go over a project after dragging must not open it. */
  function onClickCapture(event: { preventDefault(): void; stopPropagation(): void; detail: number }) {
    if (!suppressClick.current || event.detail === 0) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    position,
    turn,
    goTo,
    jumpTo,
    handlers: {
      onPointerDown, onPointerMove,
      onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onLostPointerCapture: onPointerEnd,
      // Dragging a selected text or an image would take the pointer away from the cube.
      onDragStart: (event: { preventDefault(): void }) => event.preventDefault(),
      onClickCapture,
    },
  };
}
