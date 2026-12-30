import { useCallback, useEffect, useRef, type RefObject } from 'react';

type Axis = 'x' | 'y';

/** Part of the cube's size that the waves can reach outside of it. */
export const LIQUID_MARGIN = 0.2;
/** Turning speed (degrees per second) that gives the full effect. */
const FULL_SPEED = 260;

interface Spring { value: number; speed: number }

function step(spring: Spring, target: number, frequency: number, damping: number, dt: number) {
  spring.speed += (frequency * frequency * (target - spring.value) - 2 * damping * frequency * spring.speed) * dt;
  spring.value += spring.speed * dt;
}
const still = (spring: Spring, tolerance: number) => Math.abs(spring.value) < tolerance && Math.abs(spring.speed) < tolerance * 12;

/** Shape of the cube in one frame: its stretch along the turn, its bounce in size, and its tilt past the final face. */
export interface LiquidShape { axis: Axis; stretch: number; pop: number; tiltX: number; tiltY: number }

/**
 * Smooth waves as colors: red moves a pixel sideways and green up or down, with the middle value
 * leaving it in place. It repeats without a seam, so that it can flow.
 */
export function createWaves(): string {
  const side = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d');
  if (!context) return '';
  const image = context.createImageData(side, side);
  const wave = (turns: number, phase = 0) => Math.sin(2 * Math.PI * turns + phase);
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const [u, v] = [(2 * x) / side, (2 * y) / side];
      const at = (y * side + x) * 4;
      image.data[at] = 127.5 + 127 * (0.65 * wave(2 * v + u) + 0.35 * wave(2 * u - v, 1));
      image.data[at + 1] = 127.5 + 127 * (0.65 * wave(2 * u - v, 2) + 0.35 * wave(3 * v + u));
      image.data[at + 2] = 128;
      image.data[at + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

interface Options {
  size: number;
  /** Element that gets the SVG filter, only while it moves: at rest the text stays sharp. */
  surface: RefObject<HTMLElement>;
  waves: RefObject<SVGFEImageElement>;
  displacement: RefObject<SVGFEDisplacementMapElement>;
  filter: string;
  onShape: (shape: LiquidShape) => void;
}

/** Makes the cube behave like liquid: it stretches and ripples with the speed of the turn, and bounces when it lands. */
export function useLiquid({ size, surface, waves, displacement, filter, onShape }: Options) {
  const options = useRef({ size, filter, onShape });
  options.current = { size, filter, onShape };
  const motion = useRef({
    axis: 'x' as Axis, angle: 0, travelled: 0, speed: 0, flow: 0, frame: 0, time: 0,
    wave: { value: 0, speed: 0 }, pop: { value: 0, speed: 0 }, tiltX: { value: 0, speed: 0 }, tiltY: { value: 0, speed: 0 },
    // Frames drawn with the waves and the time they took: a device that can't keep up goes without them.
    frames: 0, elapsed: 0, tooSlow: false,
  });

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
      const target = Math.min(1, Math.abs(m.speed) / FULL_SPEED);
      // Small steps keep the springs stable when frames are slow.
      for (let left = dt; left > 0; left -= 0.004) {
        const part = Math.min(left, 0.004);
        step(m.wave, target, 15, 0.3, part);
        step(m.pop, 0, 17, 0.26, part);
        step(m.tiltX, 0, 16, 0.26, part);
        step(m.tiltY, 0, 16, 0.26, part);
      }
      m.flow = (m.flow + dt * 0.45) % 1;
      const resting = target < 0.01 && still(m.wave, 0.01) && still(m.pop, 0.0008) && still(m.tiltX, 0.05) && still(m.tiltY, 0.05);
      if (resting) for (const spring of [m.wave, m.pop, m.tiltX, m.tiltY]) spring.value = spring.speed = 0;

      const { size: side, filter: url, onShape: shape } = options.current;
      const element = surface.current;
      if (element) {
        const filtered = element.style.filter !== '';
        if (filtered && !m.tooSlow) {
          m.frames += 1;
          m.elapsed += Math.min(real, 0.1);
          if (m.frames === 12) {
            m.tooSlow = m.elapsed / m.frames > 0.036;
            m.frames = m.elapsed = 0;
          }
        }
        const visible = !resting && !m.tooSlow;
        if (visible) {
          displacement.current?.setAttribute('scale', String(m.wave.value * side * 0.085));
          const period = side * (1 + 2 * LIQUID_MARGIN);
          const offset = String(-side * LIQUID_MARGIN - m.flow * period);
          waves.current?.setAttribute(m.axis, offset);
          waves.current?.setAttribute(m.axis === 'x' ? 'y' : 'x', String(-side * LIQUID_MARGIN));
        }
        if (visible !== filtered) element.style.filter = visible ? url : '';
      }
      shape({ axis: m.axis, stretch: m.wave.value, pop: m.pop.value, tiltX: m.tiltX.value, tiltY: m.tiltY.value });
      m.frame = resting ? 0 : requestAnimationFrame(tick);
    };
    m.frame = requestAnimationFrame(tick);
  }, [surface, waves, displacement]);

  useEffect(() => () => {
    cancelAnimationFrame(motion.current.frame);
    motion.current.frame = 0;
  }, []);

  /** Follows the turn, whether a finger or a spring moves it. */
  const follow = useCallback((axis: Axis, angle: number) => {
    const m = motion.current;
    const moved = axis === m.axis ? angle - m.angle : 0;
    m.axis = axis;
    m.angle = angle;
    // A jump back to zero is the faces changing places, not a movement.
    if (moved === 0 || Math.abs(moved) > 60) return;
    m.travelled += moved;
    run();
  }, [run]);

  /** The final face arrived: what is left of the turn becomes a bounce. */
  const land = useCallback((axis: Axis) => {
    const m = motion.current;
    const force = Math.max(50, Math.min(170, Math.abs(m.speed)));
    m[axis === 'x' ? 'tiltX' : 'tiltY'].speed += Math.sign(m.speed) * force;
    m.pop.speed += 0.35 + force * 0.004;
    run();
  }, [run]);

  return { follow, land };
}
