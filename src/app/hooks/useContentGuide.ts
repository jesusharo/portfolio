import { useEffect, useState } from 'react';

export const PROJECT_TILE = 184;
export const PROJECT_GAP = 12;
const PHONE = 768;
const DESKTOP = 948;

export interface ContentGuide {
  /** Distance from the window's left edge to the line where the content starts. */
  left: number;
  /** Width of the home column that starts on that line. */
  width: number;
  isPhone: boolean;
}

/** The home column fits two project cards on phones, three on tablets, then the editor's column count. */
function measure(columns: number): ContentGuide {
  const viewport = window.innerWidth;
  const gutter = viewport < PHONE ? 20 : 88;
  const target = viewport < PHONE
    ? 440
    : (viewport < DESKTOP ? 3 : Math.max(columns, 4)) * (PROJECT_TILE + PROJECT_GAP) - PROJECT_GAP;
  const width = Math.min(target, viewport - gutter * 2);
  return { left: Math.round((viewport - width) / 2), width, isPhone: viewport < PHONE };
}

/** The left line shared by the home, the project pages and the center of the background lights. */
export function useContentGuide(columns: number): ContentGuide {
  const [guide, setGuide] = useState(() => measure(columns));

  useEffect(() => {
    const update = () => setGuide(current => {
      const next = measure(columns);
      return next.left === current.left && next.width === current.width && next.isPhone === current.isPhone ? current : next;
    });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [columns]);

  return guide;
}
