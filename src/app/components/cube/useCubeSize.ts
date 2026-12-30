import { useEffect, useState } from 'react';

const PHONE = 768;
const MAX_SIZE = 580;
const MIN_SIZE = 260;
/** Visible edge of the upper and right faces, as a part of the front one. See the perspective in CubeView. */
const DEPTH = 0.12;

function measure() {
  const phone = window.innerWidth < PHONE;
  // Around the cube: the presentation, the hint and, on phones, the version switch and the menu.
  const width = window.innerWidth - (phone ? 40 : 240);
  const height = window.innerHeight - (phone ? 290 : 150);
  const size = Math.round(Math.max(MIN_SIZE, Math.min(MAX_SIZE, width / (1 + DEPTH), height / (1 + DEPTH))));
  return { size, depth: Math.round(size * DEPTH) };
}

export function useCubeSize() {
  const [dimensions, setDimensions] = useState(measure);

  useEffect(() => {
    let width = window.innerWidth;
    const update = () => {
      // The phone keyboard only changes the height: the cube must not shrink while someone types.
      const typing = document.activeElement?.matches('input, textarea') && window.innerWidth === width;
      if (typing) return;
      width = window.innerWidth;
      setDimensions(current => {
        const next = measure();
        return next.size === current.size ? current : next;
      });
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return dimensions;
}
