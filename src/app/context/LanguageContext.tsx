import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Language = 'en' | 'es';

const dictionary: Record<string, { en: string; es: string }> = {
  agent: { en: 'Agent', es: 'Agente' },
  about: { en: 'About me and resume', es: 'Sobre mí y CV' },
  contact: { en: 'Contact', es: 'Contacto' },
  caseStudies: { en: 'Case Studies', es: 'Casos de estudio' },
  selectedProjects: { en: 'Selected Projects', es: 'Proyectos seleccionados' },
  home: { en: 'Home', es: 'Inicio' },
  open: { en: 'Open', es: 'Abrir' },
  previousCase: { en: 'Previous', es: 'Anterior' },
  nextCase: { en: 'Next', es: 'Siguiente' },
  previousCaseStudy: { en: 'Previous case study', es: 'Caso de estudio anterior' },
  nextCaseStudy: { en: 'Next case study', es: 'Siguiente caso de estudio' },
  nextPrevious: { en: 'Press next/previous keys to change between projects.', es: 'Presiona las teclas anterior/siguiente para cambiar de proyecto.' },
  swipe: { en: 'Swipe left/right to change project.', es: 'Desliza a la izquierda/derecha para cambiar de proyecto.' },
  versionSwitch: { en: 'Cube version', es: 'Versión cubo' },
  versionList: { en: 'Version A: list', es: 'Versión A: lista' },
  versionCube: { en: 'Version B: cube', es: 'Versión B: cubo' },
  cube: { en: 'Project cube. Use the arrow keys to turn it.', es: 'Cubo de proyectos. Usa las flechas del teclado para girarlo.' },
  cubeFaces: { en: 'Faces of the cube', es: 'Caras del cubo' },
  aboutFace: { en: 'About me', es: 'Sobre mí' },
  turnTo: { en: 'Turn to', es: 'Girar a' },
  game: { en: 'Game', es: 'Juego' },
  gameHelp: { en: 'Drag a piece to turn its section. Drag the background to turn the whole cube.', es: 'Arrastra una pieza para girar su sección. Arrastra el fondo para girar el cubo completo.' },
  gameHelpTouch: { en: 'Drag a piece to turn its section. Use two fingers, or drag the background, to turn the whole cube.', es: 'Arrastra una pieza para girar su sección. Usa dos dedos, o arrastra el fondo, para girar el cubo completo.' },
  gameCube: { en: 'Color cube. The arrow keys turn the whole cube, and the letters U, D, L, R, F and B turn a section.', es: 'Cubo de colores. Las flechas giran el cubo completo, y las letras U, D, L, R, F y B giran una sección.' },
  gameShuffle: { en: 'Shuffle', es: 'Revolver' },
  gameAgain: { en: 'Play again', es: 'Jugar de nuevo' },
  gameReset: { en: 'Reset', es: 'Reiniciar' },
  gameSolved: { en: 'Solved!', es: '¡Lo armaste!' },
  gameTurn: { en: 'turn', es: 'giro' },
  gameTurns: { en: 'turns', es: 'giros' },
  resume: { en: 'Resume', es: 'CV' },
  contactIntro: { en: 'Have a project in mind?', es: '¿Tienes un proyecto en mente?' },
  yourName: { en: 'Your name', es: 'Tu nombre' },
  yourMessage: { en: 'Your message', es: 'Tu mensaje' },
  send: { en: 'Send', es: 'Enviar' },
  sendNote: { en: 'Opens your email app', es: 'Abre tu app de correo' },
  unsaved: { en: 'Unsaved changes', es: 'Cambios sin guardar' },
  saving: { en: 'Saving…', es: 'Guardando…' },
  saved: { en: 'Saved', es: 'Guardado' },
  saveFailed: { en: 'Save failed', es: 'Error al guardar' },
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem('language') === 'es' ? 'es' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try { localStorage.setItem('language', language); } catch { /* storage unavailable */ }
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => ({
    language,
    setLanguage,
    toggleLanguage: () => setLanguage(current => current === 'en' ? 'es' : 'en'),
    t: (key: string) => dictionary[key]?.[language] ?? key,
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}