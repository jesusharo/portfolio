import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { slotsFor, type CubePosition, type FaceId, type Slot } from '../../lib/cubeFaces';

type Axis = 'x' | 'y';

/** Where each slot points: its rotation, and its normal as [x, y, z] with y down and z to the viewer. */
export const SLOTS: Record<Slot, { rotate: string; normal: [number, number, number] }> = {
  front: { rotate: 'rotateY(0deg)', normal: [0, 0, 1] },
  right: { rotate: 'rotateY(90deg)', normal: [1, 0, 0] },
  back: { rotate: 'rotateY(180deg)', normal: [0, 0, -1] },
  left: { rotate: 'rotateY(-90deg)', normal: [-1, 0, 0] },
  up: { rotate: 'rotateX(90deg)', normal: [0, -1, 0] },
  down: { rotate: 'rotateX(-90deg)', normal: [0, 1, 0] },
};

/** How closely each section follows the one next to it, and how much it bounces when it arrives. */
const FOLLOW = { frequency: 17, damping: 0.6 };
const BOUNCE = { frequency: 16, damping: 0.34 };
/** The slowest and fastest arrival (degrees per second) that the first section bounces from. */
const IMPACT = [45, 150];
/** Furthest that a section may trail the first one, in degrees. */
const MAX_TRAIL = 75;

interface Section { angle: number; speed: number }
interface Layer { element: HTMLElement; faces: { shade: HTMLElement | null; normal: [number, number, number] }[] }

interface Options {
  faces: FaceId[];
  /** The live faces, in the same order. They hide while copies of them turn in sections. */
  cube: RefObject<HTMLElement | null>;
  stage: RefObject<HTMLElement | null>;
  size: number;
  cell: number;
  gap: number;
  count: number;
  /** Turns as one piece, without trailing or bouncing. */
  rigid: boolean;
}

/**
 * Turns the cube like the real puzzle: rows for a horizontal turn, columns for a vertical one.
 * One section leads and the others follow it, each a little later, only around the axis of the turn.
 */
export function useSections(options: Options) {
  const current = useRef(options);
  current.current = options;
  const motion = useRef({
    axis: 'x' as Axis, angle: 0, position: null as CubePosition | null, travelled: 0, speed: 0, lead: 0, leads: { x: 0, y: 0 },
    bounce: { angle: 0, speed: 0 }, sections: [] as Section[], layers: [] as Layer[], frame: 0, time: 0,
  });

  /** Copies the faces that this turn can show into one layer per section, each cut to its row or column. */
  const build = useCallback(() => {
    const { faces, cube, stage, size, cell, gap, count } = current.current;
    const m = motion.current;
    if (!cube.current || !stage.current || !m.position) return;
    const slots = slotsFor(m.position);
    const shown: Slot[] = m.axis === 'x' ? ['front', 'left', 'right'] : ['front', 'up', 'down'];
    const cut = (index: number) => (index <= 0 ? 0 : index >= count ? size : gap / 2 + index * (cell + gap));
    m.layers = Array.from({ length: count }, (_, index) => {
      const element = document.createElement('div');
      element.className = 'absolute inset-0 [transform-style:preserve-3d]';
      const [from, to] = [cut(index), cut(index + 1)];
      const layer: Layer = { element, faces: [] };
      for (const slot of shown) {
        const live = cube.current!.children[faces.indexOf(slots[slot])] as HTMLElement;
        const copy = live.cloneNode(true) as HTMLElement;
        const fields = live.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
        copy.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea').forEach((field, at) => { field.value = fields[at].value; });
        copy.querySelectorAll('[id], [data-project]').forEach(node => { node.removeAttribute('id'); node.removeAttribute('data-project'); });
        copy.style.transform = 'none';
        // A box that cuts the copy. `clip-path` does it too, but Chrome drops some of the pieces in 3D.
        const piece = document.createElement('div');
        piece.className = 'absolute overflow-hidden [backface-visibility:hidden]';
        const horizontal = m.axis === 'x';
        Object.assign(piece.style, {
          left: horizontal ? '0' : `${from}px`, top: horizontal ? `${from}px` : '0',
          width: `${horizontal ? size : to - from}px`, height: `${horizontal ? to - from : size}px`,
          transform: `${SLOTS[slot].rotate} translateZ(${size / 2}px)`,
        });
        Object.assign(copy.style, { inset: 'auto', width: `${size}px`, height: `${size}px`, left: horizontal ? '0' : `${-from}px`, top: horizontal ? `${-from}px` : '0' });
        layer.faces.push({ shade: copy.lastElementChild as HTMLElement | null, normal: SLOTS[slot].normal });
        piece.append(copy);
        element.append(piece);
      }
      // The inside of the cube, on the side of each outer section that faces the middle.
      const edge = to <= size / 2 ? to : from >= size / 2 ? from : null;
      if (edge !== null) {
        const inside = document.createElement('div');
        inside.className = 'absolute inset-0 rounded-[var(--corner)] bg-[#131313]';
        inside.style.transform = m.axis === 'x' ? `rotateX(90deg) translateZ(${size / 2 - edge}px)` : `rotateY(90deg) translateZ(${edge - size / 2}px)`;
        element.append(inside);
      }
      return layer;
    });
    stage.current.replaceChildren(...m.layers.map(layer => layer.element));
    stage.current.style.visibility = 'visible';
    // Not `visibility`, which would take the focus away from a field.
    cube.current.style.opacity = '0';
  }, []);

  /** Puts the live faces back. */
  const clear = useCallback(() => {
    const { cube, stage } = current.current;
    motion.current.layers = [];
    stage.current?.replaceChildren();
    if (stage.current) stage.current.style.visibility = 'hidden';
    if (cube.current) cube.current.style.opacity = '';
  }, []);

  const paint = useCallback(() => {
    const { stage, size } = current.current;
    const m = motion.current;
    if (!stage.current || !m.layers.length) return;
    let back = 0;
    m.layers.forEach((layer, index) => {
      const angle = m.sections[index]?.angle ?? m.angle;
      const radians = (angle * Math.PI) / 180;
      const [sin, cos] = [Math.sin(radians), Math.cos(radians)];
      // Turning moves an edge towards the viewer: the cube steps back so that it never grows over the page.
      // A bounce is too small a turn for that.
      const ease = Math.max(0, Math.min(1, (Math.abs(angle) - 10) / 25));
      back = Math.max(back, (Math.abs(sin) + cos - 1) * ease * ease * (3 - 2 * ease));
      layer.element.style.transform = m.axis === 'x' ? `rotateY(${angle}deg)` : `rotateX(${-angle}deg)`;
      for (const { shade, normal: [x, y, z] } of layer.faces) {
        const facing = Math.max(0, z * cos - (m.axis === 'x' ? x : y) * sin);
        if (shade) shade.style.opacity = String((1 - facing) * 0.42);
      }
    });
    stage.current.style.transform = `translateZ(${-(size / 2) * (1 + back)}px)`;
  }, []);

  const run = useCallback(() => {
    const m = motion.current;
    if (m.frame) return;
    m.time = performance.now();
    const tick = (now: number) => {
      const real = Math.max(1, now - m.time) / 1000;
      m.time = now;
      const dt = Math.min(real, 0.05);
      m.speed += (m.travelled / real - m.speed) * Math.min(1, dt * 30);
      m.travelled = 0;
      const chase = (section: Section, target: number, { frequency, damping }: typeof FOLLOW, step: number) => {
        section.speed += (frequency * frequency * (target - section.angle) - 2 * damping * frequency * section.speed) * step;
        section.angle += section.speed * step;
      };
      const { sections, lead } = m;
      // Small steps keep the springs stable when frames are slow.
      for (let left = dt; left > 0; left -= 0.004) {
        const step = Math.min(left, 0.004);
        chase(m.bounce, 0, BOUNCE, step);
        sections[lead].angle = m.angle + m.bounce.angle;
        for (let index = lead - 1; index >= 0; index -= 1) chase(sections[index], sections[index + 1].angle, FOLLOW, step);
        for (let index = lead + 1; index < sections.length; index += 1) chase(sections[index], sections[index - 1].angle, FOLLOW, step);
      }
      sections.forEach((section, index) => {
        const trail = section.angle - sections[lead].angle;
        if (index !== lead && Math.abs(trail) > MAX_TRAIL) section.angle = sections[lead].angle + Math.sign(trail) * MAX_TRAIL;
      });
      const still = Math.abs(m.speed) < 1 && Math.abs(m.bounce.speed) < 1
        && sections.every((section, index) => Math.abs(section.angle - m.angle) < 0.06 && (index === lead || Math.abs(section.speed) < 1));
      if (still) {
        m.speed = m.bounce.angle = m.bounce.speed = 0;
        for (const section of sections) Object.assign(section, { angle: m.angle, speed: 0 });
      }
      paint();
      m.frame = still ? 0 : requestAnimationFrame(tick);
      if (still && m.angle === 0) clear();
    };
    m.frame = requestAnimationFrame(tick);
  }, [clear, paint]);

  useEffect(() => () => {
    cancelAnimationFrame(motion.current.frame);
    motion.current.frame = 0;
  }, []);

  /** Follows the turn, whether a finger or a spring moves it. */
  const follow = useCallback((axis: Axis, angle: number, position: CubePosition) => {
    const m = motion.current;
    const { count, rigid } = current.current;
    const turned = position !== m.position;
    const otherAxis = axis !== m.axis;
    const lead = Math.max(0, Math.min(count - 1, m.leads[axis]));
    const moved = otherAxis ? angle : angle - m.angle;
    m.axis = axis;
    m.angle = angle;
    m.position = position;
    if (otherAxis || m.sections.length !== count) {
      m.lead = lead;
      m.bounce.angle = m.bounce.speed = m.speed = 0;
      m.sections = Array.from({ length: count }, () => ({ angle, speed: 0 }));
    } else if (turned) {
      // The faces changed places and the angle starts again: the sections stay where they are seen.
      for (const section of m.sections) section.angle += moved;
    }
    if (lead !== m.lead) {
      // Another section takes the lead from wherever it is.
      m.sections[m.lead].speed = m.speed + m.bounce.speed;
      m.bounce = { angle: m.sections[lead].angle - angle, speed: m.sections[lead].speed - m.speed };
      m.lead = lead;
    }
    if (rigid) {
      for (const section of m.sections) Object.assign(section, { angle, speed: 0 });
      if (angle === 0) return clear();
    } else if (!m.layers.length && angle === 0) return;
    if (!m.layers.length || turned || otherAxis) build();
    if (!turned) m.travelled += moved;
    if (!rigid) {
      m.sections[m.lead].angle = angle + m.bounce.angle;
      run();
    }
    paint();
  }, [build, clear, paint, run]);

  /** Chooses the row (x) or column (y) that leads the next turn: the one that was grabbed, or the first one. */
  const setLead = useCallback((leads: { x: number; y: number }) => { motion.current.leads = leads; }, []);

  /** The final face arrived: what is left of the turn becomes a bounce. */
  const land = useCallback(() => {
    const m = motion.current;
    m.bounce.speed += Math.sign(m.speed) * Math.max(IMPACT[0], Math.min(IMPACT[1], Math.abs(m.speed)));
    run();
  }, [run]);

  /** Whether every section is close enough to its place to turn around the other axis. */
  const aligned = useCallback(() => {
    const m = motion.current;
    return !m.layers.length || m.sections.every(section => Math.abs(section.angle - m.angle) < 1.5 && Math.abs(section.speed) < 40);
  }, []);

  /** Whether the live faces are on screen, without anything turning. */
  const idle = useCallback(() => !motion.current.layers.length, []);

  return { follow, land, setLead, aligned, idle };
}
