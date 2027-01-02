import type { Language } from '../context/LanguageContext';

export const CONTACT_EMAIL = 'jharolozano@gmail.com';

/** Opens the visitor's own email app: the site has no email service. */
export function contactMailto(language: Language) {
  const subject = language === 'es' ? 'Hola desde tu portafolio' : 'Hello from your portfolio';
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
