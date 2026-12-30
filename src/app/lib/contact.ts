import type { Language } from '../context/LanguageContext';

export const CONTACT_EMAIL = 'jharolozano@gmail.com';

/** Opens the visitor's own email app with the message ready: the site has no email service. */
export function contactFormMailto(language: Language, { name, message }: { name: string; message: string }) {
  const subject = language === 'es' ? `Mensaje de ${name} desde tu portafolio` : `Message from ${name} via your portfolio`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${message}\n\n${name}`)}`;
}

export function contactMailto(language: Language) {
  const subject = language === 'es' ? 'Hola desde tu portafolio' : 'Hello from your portfolio';
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
