import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { getImageDimensions } from '../lib/imageDimensions';

interface Props {
  background: string;
  foreground?: string;
  alt: string;
}

type OrientationEventConstructor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

type MotionEventConstructor = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

/** Visible part of an image, as fractions of its size. */
interface Bounds { left: number; top: number; right: number; bottom: number }

const FULL: Bounds = { left: 0, top: 0, right: 1, bottom: 1 };
const SAMPLE_WIDTH = 240;
const MAX_FIT_SCALE = 1.25;

/** Project covers are exported with transparent margins; find where the artwork really starts and ends. */
function visibleBounds(image: HTMLImageElement): Bounds {
  try {
    const width = SAMPLE_WIDTH;
    const height = Math.max(1, Math.round((width * image.naturalHeight) / image.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return FULL;
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    let left = width, top = height, right = 0, bottom = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // Ignore soft shadows around the artwork.
        if (data[(y * width + x) * 4 + 3] < 128) continue;
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
    if (right <= left) return FULL;
    return { left: left / width, top: top / height, right: right / width, bottom: bottom / height };
  } catch {
    // Images from another origin cannot be read; show them as exported.
    return FULL;
  }
}

/** Scale and shift that make the artwork span the full column width. */
function fitTransform(bounds: Bounds) {
  const scale = Math.min(MAX_FIT_SCALE, 1 / (bounds.right - bounds.left));
  return {
    scale,
    x: (0.5 - (bounds.left + bounds.right) / 2) * scale * 100,
    y: (0.5 - (bounds.top + bounds.bottom) / 2) * scale * 100,
  };
}

const MAX_SHIFT = 14;
const GYRO_RANGE = 35;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export default function HeroParallax({ background, foreground, alt }: Props) {
  const reduceMotion = useReducedMotion() ?? false;
  const containerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const backgroundDimensions = getImageDimensions(background);
  const [backgroundLoaded, setBackgroundLoaded] = useState(false);
  const [naturalDimensions, setNaturalDimensions] = useState<{ width: number; height: number } | null>(null);
  const [backgroundBounds, setBackgroundBounds] = useState<Bounds | null>(null);
  const [foregroundBounds, setForegroundBounds] = useState<Bounds | null>(null);
  const ready = backgroundLoaded && (!foreground || foregroundBounds !== null);
  const fit = fitTransform(foreground && foregroundBounds && backgroundBounds
    ? {
      left: Math.min(backgroundBounds.left, foregroundBounds.left),
      top: Math.min(backgroundBounds.top, foregroundBounds.top),
      right: Math.max(backgroundBounds.right, foregroundBounds.right),
      bottom: Math.max(backgroundBounds.bottom, foregroundBounds.bottom),
    }
    : backgroundBounds ?? FULL);
  const placed = (factor: number) =>
    `translate3d(calc(${fit.x}% + ${offset.x * factor}px), calc(${fit.y}% + ${offset.y * factor}px), 0) scale(${fit.scale})`;
  const resolvedDimensions = backgroundDimensions || naturalDimensions;
  const hasParallax = Boolean(background && foreground) && !reduceMotion;

  useEffect(() => {
    setBackgroundLoaded(false);
    setNaturalDimensions(null);
    setBackgroundBounds(null);
  }, [background]);

  useEffect(() => { setForegroundBounds(null); }, [foreground]);

  useEffect(() => {
    if (
      !hasParallax ||
      typeof window === 'undefined' ||
      (!('DeviceOrientationEvent' in window) && !('DeviceMotionEvent' in window))
    ) return;

    let enabled = false;
    let enabling = false;
    const OrientationEvent = window.DeviceOrientationEvent as OrientationEventConstructor | undefined;
    const MotionEvent = window.DeviceMotionEvent as MotionEventConstructor | undefined;
    const baseline = { beta: null as number | null, gamma: null as number | null };

    const scheduleUpdate = (x: number, y: number) => {
      targetRef.current = { x, y };
      if (frameRef.current !== null) return;
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = null;
        setOffset(targetRef.current);
      });
    };

    const handleTilt = (beta: number, gamma: number) => {
      if (baseline.beta === null || baseline.gamma === null) {
        baseline.beta = beta;
        baseline.gamma = gamma;
      }
      const x = clamp((gamma - baseline.gamma) / GYRO_RANGE, -1, 1) * MAX_SHIFT;
      const y = clamp((beta - baseline.beta) / GYRO_RANGE, -1, 1) * MAX_SHIFT;
      scheduleUpdate(x, y);
    };

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      handleTilt(event.beta, event.gamma);
    };

    // A number of mobile browsers expose gravity through devicemotion but
    // do not emit usable deviceorientation events. Convert the gravity vector
    // into the same beta/gamma values used by the orientation handler.
    const handleMotion = (event: DeviceMotionEvent) => {
      const acceleration = event.accelerationIncludingGravity;
      if (
        !acceleration ||
        acceleration.x === null ||
        acceleration.y === null ||
        acceleration.z === null
      ) return;

      const gamma = Math.atan2(
        acceleration.x,
        Math.sqrt(acceleration.y ** 2 + acceleration.z ** 2),
      ) * (180 / Math.PI);
      const beta = Math.atan2(acceleration.y, acceleration.z) * (180 / Math.PI);
      handleTilt(beta, gamma);
    };

    const enableOrientation = async () => {
      if (enabled || enabling) return;
      enabling = true;
      const requestPermission =
        typeof OrientationEvent?.requestPermission === 'function'
          ? OrientationEvent.requestPermission.bind(OrientationEvent)
          : typeof MotionEvent?.requestPermission === 'function'
            ? MotionEvent.requestPermission.bind(MotionEvent)
            : null;

      if (requestPermission) {
        try {
          if (await requestPermission() !== 'granted') {
            enabling = false;
            return;
          }
        } catch {
          enabling = false;
          return;
        }
      }
      enabled = true;
      enabling = false;
      window.removeEventListener('touchstart', enableOrientation);
      window.removeEventListener('pointerdown', enableOrientation);
      if ('DeviceOrientationEvent' in window) {
        window.addEventListener('deviceorientation', handleOrientation, { passive: true });
        // Some Android browsers expose the higher-fidelity absolute stream
        // instead of (or in addition to) the standard orientation event.
        window.addEventListener(
          'deviceorientationabsolute',
          handleOrientation,
          { passive: true } as AddEventListenerOptions,
        );
      }
      if ('DeviceMotionEvent' in window) {
        window.addEventListener('devicemotion', handleMotion, { passive: true });
      }
    };

    // iOS only allows requestPermission() from a user gesture. Try on mount
    // for browsers that allow it, then keep retrying from real gestures if
    // the browser rejected the non-gesture request.
    const needsGesture =
      typeof OrientationEvent?.requestPermission === 'function' ||
      typeof MotionEvent?.requestPermission === 'function';
    if (needsGesture) {
      void enableOrientation();
      window.addEventListener('touchstart', enableOrientation, { passive: true });
      window.addEventListener('pointerdown', enableOrientation, { passive: true });
    } else {
      void enableOrientation();
    }

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('deviceorientationabsolute', handleOrientation);
      window.removeEventListener('devicemotion', handleMotion);
      window.removeEventListener('touchstart', enableOrientation);
      window.removeEventListener('pointerdown', enableOrientation);
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    };
  }, [hasParallax]);

  useEffect(() => {
    if (!hasParallax || typeof window === 'undefined') return;

    const handleGlobalPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const x = (event.clientX / window.innerWidth - 0.5) * MAX_SHIFT * 2;
      const y = (event.clientY / window.innerHeight - 0.5) * MAX_SHIFT * 2;
      targetRef.current = {
        x: clamp(x, -MAX_SHIFT, MAX_SHIFT),
        y: clamp(y, -MAX_SHIFT, MAX_SHIFT),
      };
      if (frameRef.current !== null) return;
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = null;
        setOffset(targetRef.current);
      });
    };

    const resetPointer = () => {
      targetRef.current = { x: 0, y: 0 };
      setOffset({ x: 0, y: 0 });
    };

    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: true });
    window.addEventListener('blur', resetPointer);
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('blur', resetPointer);
    };
  }, [hasParallax]);

  return (
    <div
      ref={containerRef}
      className="relative w-full rounded-[12px]"
      style={{
        aspectRatio: resolvedDimensions
          ? `${resolvedDimensions.width} / ${resolvedDimensions.height}`
          : '16 / 10',
      }}
    >
      {!ready && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse rounded-[12px] bg-gradient-to-br from-white/[0.025] via-white/[0.075] to-white/[0.025]"
        />
      )}
      {hasParallax && (
        <img
          src={background}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full invisible pointer-events-none select-none"
        />
      )}
      <img
        src={background}
        alt={alt}
        onLoad={event => {
          if (!backgroundDimensions) {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              setNaturalDimensions({ width: naturalWidth, height: naturalHeight });
            }
          }
          setBackgroundBounds(visibleBounds(event.currentTarget));
          setBackgroundLoaded(true);
        }}
        className={`block w-full h-full object-contain transition-opacity duration-300 ${hasParallax ? 'absolute inset-0' : ''}`}
        style={{
          opacity: ready ? 1 : 0,
          transform: placed(0.45),
          transition: ready ? 'transform 180ms ease-out, opacity 300ms ease' : 'none',
        }}
      />
      {foreground && (
        <img
          src={foreground}
          alt=""
          aria-hidden="true"
          onLoad={event => setForegroundBounds(visibleBounds(event.currentTarget))}
          onError={() => setForegroundBounds(FULL)}
          className="absolute inset-0 block w-full h-full object-contain pointer-events-none"
          style={{
            opacity: ready ? 1 : 0,
            transform: placed(1),
            transition: ready ? 'transform 180ms ease-out, opacity 300ms ease' : 'none',
          }}
        />
      )}
    </div>
  );
}
