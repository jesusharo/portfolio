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
  // The About face of the cube.
  about_text: 'Senior Product Designer with 15+ years shipping B2B products end-to-end: research, information architecture, prototyping, and engineering handoff.',
  about_text_es: 'Diseñador sénior de producto con más de 15 años creando productos B2B de principio a fin: investigación, arquitectura de información, prototipado y entrega a ingeniería.',
  resume_label: 'Resume',
  resume_label_es: 'CV',
  resume_color: '#f1ece2',
};

/** These lines are shown as text, never as HTML, so an ampersand stays as it was typed. */
const plain = text => sanitizePlainText(text).replaceAll('&amp;', '&');

/** Fill in missing fields with the defaults; an empty string is kept and hides that line. */
export function normalizeHomeIntro(value) {
  const intro = { ...DEFAULT_HOME_INTRO };
  if (!value || typeof value !== 'object') return intro;
  if (typeof value.visible === 'boolean') intro.visible = value.visible;
  for (const field of ['name', 'title', 'title_es', 'role', 'role_es', 'tagline', 'tagline_es']) {
    if (typeof value[field] === 'string') intro[field] = plain(value[field]).slice(0, 200);
  }
  for (const [field, limit] of [['about_text', 400], ['about_text_es', 400], ['resume_label', 40], ['resume_label_es', 40]]) {
    if (typeof value[field] === 'string') intro[field] = plain(value[field]).slice(0, limit);
  }
  if (/^#[0-9a-f]{6}$/i.test(value.resume_color)) intro.resume_color = value.resume_color.toLowerCase();
  return intro;
}
