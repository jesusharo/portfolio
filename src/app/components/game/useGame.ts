import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from 'motion/react';
import { drawCube, hitAt, project, type Hit, type View } from './drawCube';
import { apply, isSolved, loadGame, multiply, newGame, rotation, saveGame, shuffleMoves, turnPieces, type Game, type Matrix, type Move, type Vec } from '../../lib/rubik';

const QUARTER = Math.PI / 2;
const DRAG_START = 6;
/** Speed (radians per ms) that finishes a turn that was let go early. */
const FLICK = 0.003;
const SHUFFLE_MS = 105;
const INTRO_MS = 1100;
const WIN_MS = 1500;
/** Three faces to the viewer. */
const START: Matrix = multiply(rotation(0, 0.5), rotation(1, -0.66));

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Rotation of the whole cube by an angle around the horizontal and another around the vertical of the screen. */
const tilt = ([x, y]: [number, number]): Matrix => multiply(rotation(1, y), rotation(0, x));

type Drag =
  | { kind: 'press'; pointer: number; x: number; y: number; hit: Hit | null }
  | { kind: 'whole'; pointer: number; x: number; y: number }
  | { kind: 'section'; pointer: number; x: number; y: number; direction: [number, number]; perPixel: number; sign: number; last: number; time: number; speed: number };

interface Options {
  area: RefObject<HTMLElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** Box in which the cube fits. */
  box: RefObject<HTMLElement | null>;
  /** Side of the project cube, from which this one grows. */
  homeSize: number;
}

/** The color cube: its state, its movement and everything that turns it. */
export function useGame({ area, canvas, box, homeSize }: Options) {
  const reduceMotion = useReducedMotion() ?? false;
  const reduced = useRef(reduceMotion);
  reduced.current = reduceMotion;
  const [game, setGame] = useState<Game>(loadGame);
  const [shuffling, setShuffling] = useState(false);
  const state = useRef({
    game, view: START, unit: 0, homeUnit: homeSize / 3, x: 0, y: 0, hits: [] as Hit[],
    turning: null as null | { axis: Move['axis']; layer: Move['layer']; angle: number; speed: number; held: boolean },
    // Rotation of the whole cube that the keys still have to finish.
    spin: null as null | { axis: number; left: number },
    queue: [] as Move[], step: 0, // It waits a moment, until the page has faded in.
    intro: reduceMotion ? 1 : -0.35, win: 1, frame: 0, time: 0, drag: null as Drag | null,
  });

  const update = useCallback((next: Game) => {
    state.current.game = next;
    setGame(next);
    saveGame(next);
  }, []);

  const wake = useCallback(() => {
    const s = state.current;
    if (s.frame) return;
    s.time = performance.now();
    const paint = (now: number) => {
      const elapsed = Math.min(50, now - s.time);
      s.time = now;
      let moving = false;
      if (s.intro < 1) {
        s.intro = Math.min(1, s.intro + elapsed / INTRO_MS);
        moving = true;
      }
      if (s.win < 1) {
        s.win = Math.min(1, s.win + elapsed / WIN_MS);
        moving = true;
      }
      if (s.spin) {
        const part = Math.abs(s.spin.left) < 0.002 ? s.spin.left : s.spin.left * Math.min(1, elapsed / 70);
        s.view = multiply(rotation(s.spin.axis, part), s.view);
        s.spin.left -= part;
        if (!s.spin.left) s.spin = null;
        moving = true;
      }
      if (s.queue.length) {
        // The shuffle: one quick turn after another.
        const move = s.queue[0];
        s.step += elapsed / SHUFFLE_MS;
        if (s.step >= 1) {
          s.step = 0;
          s.queue.shift();
          s.turning = null;
          s.game = { ...s.game, pieces: turnPieces(s.game.pieces, move) };
          if (!s.queue.length) {
            update({ ...s.game });
            setShuffling(false);
          }
        } else {
          s.turning = { ...move, angle: ease(s.step) * move.quarters * QUARTER, speed: 0, held: true };
        }
        moving = true;
      } else if (s.turning && !s.turning.held) {
        // The section settles in its place with a small bounce.
        for (let left = elapsed / 1000; left > 0; left -= 0.004) {
          const dt = Math.min(0.004, left);
          s.turning.speed += (-420 * s.turning.angle - 24 * s.turning.speed) * dt;
          s.turning.angle += s.turning.speed * dt;
        }
        if (Math.abs(s.turning.angle) < 0.002 && Math.abs(s.turning.speed) < 0.02) s.turning = null;
        moving = true;
      }
      draw();
      s.frame = moving ? requestAnimationFrame(paint) : 0;
    };
    const draw = () => {
      const element = canvas.current;
      const context = element?.getContext('2d');
      if (!element || !context) return;
      const ratio = element.width / Math.max(1, element.clientWidth);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, element.clientWidth, element.clientHeight);
      const intro = ease(Math.max(0, s.intro));
      const winning = Math.sin(Math.PI * s.win);
      const view: View = { matrix: s.view, x: s.x, y: s.y - winning * s.unit * 0.35, unit: s.homeUnit + (s.unit - s.homeUnit) * intro };
      if (s.intro < 1) {
        // From the front of the project cube to the three faces.
        view.matrix = multiply(multiply(rotation(0, 0.5 * intro), rotation(1, -0.66 * intro)), multiply(transpose(START), s.view));
      }
      if (s.win < 1) view.matrix = multiply(s.view, rotation(1, ease(s.win) * Math.PI * 2));
      // The shadow on the floor, as wide as the cube looks from the front. The cube floats over it.
      const reach = Math.max(...[-1.5, 1.5].flatMap(cx => [-1.5, 1.5].flatMap(cy => [-1.5, 1.5].map(cz => project(view, [cx, cy, cz])[0] - view.x))));
      const floor = s.y + view.unit * (1.8 + 0.85 * intro);
      const lift = s.win < 1 ? winning : 0;
      for (const [width, height, strength] of [[1.25, 0.46, 0.55], [0.8, 0.2, 0.6]]) {
        const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1);
        const dark = strength * (1 - lift * 0.35);
        shadow.addColorStop(0, `rgba(0,0,0,${dark})`);
        shadow.addColorStop(0.45, `rgba(0,0,0,${dark * 0.62})`);
        shadow.addColorStop(0.75, `rgba(0,0,0,${dark * 0.2})`);
        shadow.addColorStop(1, 'rgba(0,0,0,0)');
        context.save();
        context.translate(view.x, floor);
        context.scale(reach * width * (1 - lift * 0.12), view.unit * height);
        context.fillStyle = shadow;
        context.fillRect(-1, -1, 2, 2);
        context.restore();
      }
      s.hits = drawCube(context, s.game.pieces, view, s.turning, intro, s.win < 1 ? winning : 0);
    };
    s.frame = requestAnimationFrame(paint);
  }, [canvas, update]);

  /** Makes a turn. `angle` is what the section still has to move to reach its new place. */
  const commit = useCallback((move: Move, angle: number, speed = 0) => {
    const s = state.current;
    s.turning = reduced.current ? null : { axis: move.axis, layer: move.layer, angle, speed, held: false };
    if (move.quarters % 4) {
      const pieces = turnPieces(s.game.pieces, move);
      const playing = s.game.status === 'playing';
      const solved = playing && isSolved(pieces);
      // Turning a cube that is already solved starts over from there.
      update({
        ...s.game, pieces, turns: playing ? s.game.turns + 1 : 0,
        status: solved ? 'solved' : playing ? 'playing' : 'ready',
      });
      if (solved && !reduced.current) s.win = 0;
    }
    wake();
  }, [update, wake]);

  const shuffle = useCallback(() => {
    const s = state.current;
    if (s.queue.length) return;
    s.drag = null;
    s.turning = null;
    s.win = 1;
    let moves = shuffleMoves();
    while (isSolved(moves.reduce(turnPieces, s.game.pieces))) moves = shuffleMoves();
    const fresh: Game = { ...s.game, status: 'playing', turns: 0, time: 0 };
    if (reduced.current) {
      update({ ...fresh, pieces: moves.reduce(turnPieces, s.game.pieces) });
    } else {
      s.game = fresh;
      setGame(fresh);
      s.queue = moves;
      s.step = 0;
      setShuffling(true);
    }
    wake();
  }, [update, wake]);

  /** Back to the solved cube, without playing. */
  const reset = useCallback(() => {
    const s = state.current;
    if (s.queue.length) return;
    s.drag = null;
    s.turning = null;
    s.win = 1;
    update(newGame());
    wake();
  }, [update, wake]);

  // The clock starts with the first turn, and stops while the page is hidden.
  const running = game.status === 'playing' && game.turns > 0;
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const count = () => {
      const now = performance.now();
      const { game: played } = state.current;
      if (document.visibilityState === 'visible' && played.status === 'playing') update({ ...played, time: played.time + Math.min(1500, now - last) });
      last = now;
    };
    const timer = window.setInterval(count, 1000);
    return () => window.clearInterval(timer);
  }, [running, update]);

  // Size and place of the cube.
  useEffect(() => {
    const root = area.current;
    const element = canvas.current;
    const frame = box.current;
    if (!root || !element || !frame) return;
    const measure = () => {
      const s = state.current;
      const outer = root.getBoundingClientRect();
      const inner = frame.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      element.width = Math.round(outer.width * ratio);
      element.height = Math.round(outer.height * ratio);
      s.x = inner.left - outer.left + inner.width / 2;
      // Turned any way, a cube reaches up to 1.73 times its half side. Below it goes the shadow.
      s.unit = Math.min(inner.width / 4.75, inner.height / 5.5, 128);
      s.y = inner.top - outer.top + inner.height / 2 - s.unit * 0.3;
      wake();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(frame);
    measure();
    return () => {
      observer.disconnect();
      const s = state.current;
      cancelAnimationFrame(s.frame);
      s.frame = 0;
      // Leaving in the middle of a shuffle keeps the cube that it was going to give.
      if (s.queue.length) saveGame({ ...s.game, pieces: s.queue.reduce(turnPieces, s.game.pieces) });
    };
  }, [area, box, canvas, wake]);

  // Pointer: a piece turns its section, anywhere else turns the whole cube.
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const point = (event: PointerEvent): [number, number] => {
      const rect = element.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top];
    };

    /** The section and the way it turns, from the piece and the first movement. */
    function startSection(pointer: number, hit: Hit, x: number, y: number, dx: number, dy: number): Drag {
      const s = state.current;
      const view: View = { matrix: s.view, unit: s.unit, x: s.x, y: s.y };
      const spot: Vec = hit.at.map((value, i) => value + hit.normal[i] * 0.5) as Vec;
      const [ox, oy] = project(view, spot);
      let best: { score: number; along: Vec; direction: [number, number]; length: number } | null = null;
      for (let axis = 0; axis < 3; axis += 1) {
        if (hit.normal[axis]) continue;
        const along: Vec = [0, 0, 0];
        along[axis] = 1;
        const [px, py] = project(view, spot.map((value, i) => value + along[i] * 0.5) as Vec);
        const length = Math.hypot(px - ox, py - oy) || 1;
        const direction: [number, number] = [(px - ox) / length, (py - oy) / length];
        const score = Math.abs(dx * direction[0] + dy * direction[1]);
        if (!best || score > best.score) best = { score, along, direction, length };
      }
      const { along, direction, length } = best!;
      // Turning around `normal x along` moves the piece that way.
      const [n, t] = [hit.normal, along];
      const around = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
      const axis = around.findIndex(value => value !== 0) as Move['axis'];
      // A turn that was still settling is already done: only its last bit is skipped.
      s.turning = { axis, layer: hit.at[axis] as Move['layer'], angle: 0, speed: 0, held: true };
      return { kind: 'section', pointer, x, y, direction, perPixel: 1 / (length * 2 * 1.5), sign: around[axis], last: 0, time: performance.now(), speed: 0 };
    }

    function release() {
      const s = state.current;
      const drag = s.drag;
      s.drag = null;
      element!.style.cursor = '';
      if (drag?.kind !== 'section' || !s.turning) return;
      const { axis, layer, angle } = s.turning;
      const speed = performance.now() - drag.time > 80 ? 0 : drag.speed;
      let quarters = Math.round(angle / QUARTER);
      if (Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(angle - quarters * QUARTER)) quarters += Math.sign(speed);
      commit({ axis, layer, quarters }, angle - quarters * QUARTER, speed * 400);
    }

    const down = (event: PointerEvent) => {
      const s = state.current;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (s.drag && s.drag.pointer !== event.pointerId) return;
      if (s.drag) release();
      const [x, y] = point(event);
      const free = !s.queue.length && s.intro >= 1 && s.win >= 1;
      s.drag = { kind: 'press', pointer: event.pointerId, x, y, hit: free ? hitAt(s.hits, x, y) : null };
      s.spin = null;
      try { element.setPointerCapture(event.pointerId); } catch { /* The pointer is already gone. */ }
      element.style.cursor = 'grabbing';
    };
    const move = (event: PointerEvent) => {
      const s = state.current;
      const [x, y] = point(event);
      if (!s.drag) {
        if (event.pointerType === 'mouse') element.style.cursor = 'grab';
        return;
      }
      if (s.drag.pointer !== event.pointerId) return;
      // The button was released where the page could not hear it.
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) return release();
      if (s.drag.kind === 'press') {
        const [dx, dy] = [x - s.drag.x, y - s.drag.y];
        if (Math.hypot(dx, dy) < DRAG_START) return;
        s.drag = s.drag.hit
          ? startSection(event.pointerId, s.drag.hit, x, y, dx, dy)
          : { kind: 'whole', pointer: event.pointerId, x, y };
        return;
      }
      if (s.drag.kind === 'whole') {
        const per = 1 / Math.max(60, s.unit * 1.6);
        s.view = multiply(tilt([(y - s.drag.y) * per, (x - s.drag.x) * per]), s.view);
        s.drag.x = x;
        s.drag.y = y;
      } else if (s.turning) {
        const angle = ((x - s.drag.x) * s.drag.direction[0] + (y - s.drag.y) * s.drag.direction[1]) * s.drag.perPixel * s.drag.sign;
        const now = performance.now();
        s.drag.speed = s.drag.speed * 0.4 + ((angle - s.drag.last) / Math.max(1, now - s.drag.time)) * 0.6;
        s.drag.last = angle;
        s.drag.time = now;
        s.turning.angle = angle;
      }
      wake();
    };
    const up = (event: PointerEvent) => { if (state.current.drag?.pointer === event.pointerId) release(); };
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.buttons) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 33 : 1;
      const s = state.current;
      s.view = multiply(tilt([event.deltaY * unit * -0.004, event.deltaX * unit * -0.004]), s.view);
      wake();
    };
    const letGo = () => release();
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('lostpointercapture', up);
    element.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('blur', letGo);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('lostpointercapture', up);
      element.removeEventListener('wheel', wheel);
      window.removeEventListener('blur', letGo);
    };
  }, [canvas, commit, wake]);

  // Keys: the arrows bring the face on that side to the front, as in the project cube, and the usual letters (U D L R F B) a section, with shift for the other way.
  useEffect(() => {
    const ARROWS: Record<string, [number, number]> = { ArrowLeft: [1, 1], ArrowRight: [1, -1], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    function onKeyDown(event: KeyboardEvent) {
      const s = state.current;
      const focused = event.target instanceof HTMLElement ? event.target : null;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || focused?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (s.drag || s.intro < 1 || s.win < 1) return;
      const arrow = ARROWS[event.key];
      if (arrow) {
        event.preventDefault();
        if (s.spin && s.spin.axis !== arrow[0]) s.view = multiply(rotation(s.spin.axis, s.spin.left), s.view);
        const left = (s.spin?.axis === arrow[0] ? s.spin.left : 0) + arrow[1] * QUARTER;
        if (reduced.current) s.view = multiply(rotation(arrow[0], left), s.view);
        else s.spin = { axis: arrow[0], left };
        return wake();
      }
      const letter = event.key.toUpperCase();
      if (!'UDLRFB'.includes(letter) || letter.length !== 1 || event.repeat || s.queue.length) return;
      // Which axis of the cube points up, to the viewer and to the right, the way it is seen now.
      const seen = ([0, 1, 2] as const).map(axis => apply(s.view, [0, 1, 2].map(i => (i === axis ? 1 : 0)) as Vec));
      const nearest = (part: number, taken: number[]) => ([0, 1, 2] as const).filter(axis => !taken.includes(axis))
        .reduce((best, axis) => (Math.abs(seen[axis][part]) > Math.abs(seen[best][part]) ? axis : best));
      const up = nearest(1, []);
      const front = nearest(2, [up]);
      const right = ([0, 1, 2] as const).find(axis => axis !== up && axis !== front)!;
      const [axis, part, way] = ({ U: [up, 1, 1], D: [up, 1, -1], F: [front, 2, 1], B: [front, 2, -1], R: [right, 0, 1], L: [right, 0, -1] } as const)[letter as 'U'];
      const layer = (Math.sign(seen[axis][part]) * way) as Move['layer'];
      const quarters = -layer * (event.shiftKey ? -1 : 1);
      commit({ axis, layer, quarters }, -quarters * QUARTER);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commit, wake]);

  return { game, shuffling, shuffle, reset };
}

const transpose = (m: Matrix): Matrix => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
