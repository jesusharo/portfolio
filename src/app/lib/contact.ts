import type { Language } from '../context/LanguageContext';

export const CONTACT_EMAIL = 'jharolozano@gmail.com';
export const LINKEDIN_URL = 'https://www.linkedin.com/in/jharolozano/';

export function contactMailto(language: Language) {
  const subject = language === 'es' ? 'Hola desde tu portafolio' : 'Hello from your portfolio';
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
