import { useEffect, useState } from 'react';

const PHONE = 768;
const MAX_SIZE = 580;
const MIN_SIZE = 240;

function measure() {
  const phone = window.innerWidth < PHONE;
  // Around the cube: the presentation, the names of the faces, the arrows, the main menu and, on phones, the version switch.
  const width = window.innerWidth - (phone ? 40 : 340);
  const height = window.innerHeight - (phone ? 336 : 258);
  const size = Math.round(Math.max(MIN_SIZE, Math.min(MAX_SIZE, width, height)));
  return { size, phone };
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
        return next.size === current.size && next.phone === current.phone ? current : next;
      });
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return dimensions;
}
