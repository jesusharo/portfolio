import type { Language } from '../context/LanguageContext';

export type ProjectFaceId = 'case_studies' | 'products' | 'visual_work' | 'lab';
export type FaceId = ProjectFaceId | 'about' | 'contact';

interface FaceText { title: string; title_es: string; tagline: string; tagline_es: string }

/** The four sides, in the order they appear when the cube turns to the left. */
export const PROJECT_FACES: ({ id: ProjectFaceId } & FaceText)[] = [
  { id: 'case_studies', title: 'Case Studies', title_es: 'Casos de estudio', tagline: 'How I solve problems.', tagline_es: 'Cómo resuelvo problemas.' },
  { id: 'products', title: 'Products', title_es: 'Productos', tagline: "Digital products I've helped build.", tagline_es: 'Productos digitales que he ayudado a construir.' },
  { id: 'visual_work', title: 'Visual Work', title_es: 'Trabajo visual', tagline: 'Branding, interfaces and visual storytelling.', tagline_es: 'Branding, interfaces y narrativa visual.' },
  { id: 'lab', title: 'Lab', title_es: 'Lab', tagline: 'Ideas, experiments and personal projects.', tagline_es: 'Ideas, experimentos y proyectos personales.' },
];

export function faceText(face: FaceText, language: Language) {
  return language === 'es'
    ? { title: face.title_es, tagline: face.tagline_es }
    : { title: face.title, tagline: face.tagline };
}

const SIDES = PROJECT_FACES.map(face => face.id);

export type Turn = 'left' | 'right' | 'up' | 'down';
export type Slot = 'front' | 'back' | Turn;

/** `side` is the project face in front, or the one About or Contact was reached from. */
export interface CubePosition { side: number; pole: 'about' | 'contact' | null }

const sideAt = (index: number) => SIDES[((index % 4) + 4) % 4];

/**
 * Which face sits in each slot around the front one. About is always above the project
 * faces and Contact below; past either of them the cube carries on to the opposite side.
 */
export function slotsFor({ side, pole }: CubePosition): Record<Slot, FaceId> {
  const sides = { left: sideAt(side - 1), right: sideAt(side + 1) };
  const near = sideAt(side);
  const far = sideAt(side + 2);
  if (pole === 'about') return { ...sides, front: 'about', back: 'contact', down: near, up: far };
  if (pole === 'contact') return { ...sides, front: 'contact', back: 'about', up: near, down: far };
  return { ...sides, front: near, back: far, up: 'about', down: 'contact' };
}

/** Next quarter turn on the way to a face, or null when it is already in front. */
export function turnTowards(position: CubePosition, target: FaceId): Turn | null {
  const slots = slotsFor(position);
  const slot = (Object.keys(slots) as Slot[]).find(key => slots[key] === target)!;
  if (slot === 'front') return null;
  if (slot !== 'back') return slot;
  // The opposite face is two turns away: About is reached going up and Contact going down.
  if (target === 'about') return 'up';
  return target === 'contact' ? 'down' : 'right';
}

/** Position after bringing the face in the given slot to the front. */
export function turnTo(position: CubePosition, slot: Turn): CubePosition {
  const face = slotsFor(position)[slot];
  if (face === 'about' || face === 'contact') return { side: position.side, pole: face };
  return { side: SIDES.indexOf(face), pole: null };
}
