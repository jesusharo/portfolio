import { sanitizePlainText } from './sanitize.mjs';

export const DEFAULT_HOME_INTRO = {
  visible: true,
  name: 'Jesús Haro',
  title: 'Workbook',
  title_es: 'Workbook',
  role: 'Senior Product Designer',
  role_es: 'Diseñador sénior de producto',
  tagline: 'Complex systems. Meaningful experiences. Working products.',
  tagline_es: 'Sistemas complejos. Experiencias con sentido. Productos que funcionan.',
};

/** Fill in missing fields with the defaults; an empty string is kept and hides that line. */
export function normalizeHomeIntro(value) {
  const intro = { ...DEFAULT_HOME_INTRO };
  if (!value || typeof value !== 'object') return intro;
  if (typeof value.visible === 'boolean') intro.visible = value.visible;
  for (const field of ['name', 'title', 'title_es', 'role', 'role_es', 'tagline', 'tagline_es']) {
    if (typeof value[field] === 'string') intro[field] = sanitizePlainText(value[field]).slice(0, 200);
  }
  return intro;
}
