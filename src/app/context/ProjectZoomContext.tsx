import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { preloadProjects } from '../lib/api';
import { useNetworkState } from './NetworkStateContext';

const GROW_MS = 620;
const EASING = 'cubic-bezier(0.65, 0, 0.2, 1)';
const COVER_MS = 200;
const REVEAL_MS = 320;
/** Time for the project page to be drawn before it is uncovered. */
const SETTLE_MS = 60;
/** Never leave the screen covered if the page behind does not load. */
const GIVE_UP_MS = 4000;

interface ProjectZoom {
  /** Grows a project's square until it covers the screen, with the cube still behind, and then opens the project. */
  openFrom: (tile: HTMLElement, pageColor: string, path: string) => void;
  /** Covers the project page and then goes to the home, where the screen shrinks into the square. */
  closeTo: (path: string) => void;
  /** The screen is covered, or being uncovered, so the page behind has no need to fade in. */
  covered: boolean;
  /** Path of the project that was just closed, while the screen waits to shrink back into its square. */
  closing: string | null;
  /** Shrinks the screen into the square, or just uncovers the page when there is none. */
  shrinkTo: (tile: HTMLElement | null) => void;
}

const ProjectZoomContext = createContext<ProjectZoom>({ openFrom: () => {}, closeTo: () => {}, covered: false, closing: null, shrinkTo: () => {} });

/** The resume opens from its square like the projects, but its page is always there and has the color of the site. */
const RESUME = '/about';
const SITE_COLOR = '#1c1c1c';
/** Pages that grow out of a square of the cube. */
const fromSquare = (path: string) => path === RESUME || /^\/(projects|cases)\/.+/.test(path);
const isHome = (path: string) => /^\/(projects|cases)?\/?$/.test(path);
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The square as a clip of the full screen, and its content as keyframes: from the square to the whole screen. */
function zoomFrames(tile: HTMLElement, pageColor: string) {
  const rect = tile.getBoundingClientRect();
  const style = getComputedStyle(tile);
  const { innerWidth: width, innerHeight: height } = window;
  const inset = `inset(${rect.top}px ${width - rect.right}px ${height - rect.bottom}px ${rect.left}px round ${style.borderTopLeftRadius})`;
  const x = width / 2 - (rect.left + rect.width / 2);
  const y = height / 2 - (rect.top + rect.height / 2);
  const scale = Math.min(width, height) / rect.width;
  return {
    rect,
    screen: [
      { clipPath: inset, backgroundColor: style.backgroundColor },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', backgroundColor: pageColor },
    ],
    content: [
      { transform: 'none', opacity: 1 },
      { opacity: 0, offset: 0.65 },
      { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: 0 },
    ],
  };
}

/** A copy of the square's logo and name, without its color, placed right over it. */
function copyContent(tile: HTMLElement, rect: DOMRect) {
  const copy = tile.cloneNode(true) as HTMLElement;
  const style = getComputedStyle(tile);
  for (const name of ['--size', '--cell', '--gap']) copy.style.setProperty(name, style.getPropertyValue(name));
  Object.assign(copy.style, {
    position: 'absolute', margin: '0', backgroundColor: 'transparent',
    left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
  });
  copy.tabIndex = -1;
  return copy;
}

export function ProjectZoomProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { homeVersion, pageBackground, cubeRequest } = useNetworkState();
  const overlayRef = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [closing, setClosing] = useState<string | null>(null);
  // The screen is covered and waits for the project page to appear behind.
  const [covered, setCovered] = useState(false);
  const pageColor = useRef(SITE_COLOR);
  // The project page is being covered before leaving it.
  const leaving = useRef(false);

  const reset = useCallback(() => {
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
    timers.current.forEach(clearTimeout);
    timers.current = [];
    leaving.current = false;
    setCovered(false);
    setClosing(null);
  }, []);

  const hide = useCallback(() => {
    reset();
    const overlay = overlayRef.current;
    if (!overlay) return;
    overlay.style.display = 'none';
    overlay.replaceChildren();
  }, [reset]);

  useEffect(() => reset, [reset]);

  const play = useCallback((element: Element, frames: Keyframe[], options: KeyframeAnimationOptions, onEnd?: () => void) => {
    const animation = element.animate(frames, { fill: 'both', ...options });
    animations.current.push(animation);
    if (onEnd) animation.onfinish = onEnd;
  }, []);

  const later = useCallback((action: () => void, delay: number) => { timers.current.push(setTimeout(action, delay)); }, []);

  const uncover = useCallback(() => {
    if (overlayRef.current) play(overlayRef.current, [{ opacity: 1 }, { opacity: 0 }], { duration: REVEAL_MS, easing: 'ease-out' }, hide);
  }, [hide, play]);

  const openFrom = useCallback((tile: HTMLElement, color: string, path: string) => {
    const overlay = overlayRef.current;
    if (!overlay || prefersReducedMotion()) return navigate(path);
    if (path !== RESUME) preloadProjects(path.startsWith('/cases') ? 'case_study' : 'ui_project');
    hide();
    const frames = zoomFrames(tile, color);
    const content = copyContent(tile, frames.rect);
    overlay.replaceChildren(content);
    overlay.style.display = 'block';
    play(overlay, frames.screen, { duration: GROW_MS, easing: EASING }, () => {
      setCovered(true);
      navigate(path);
      later(uncover, GIVE_UP_MS);
    });
    play(content, frames.content, { duration: GROW_MS, easing: EASING });
  }, [hide, later, navigate, play, uncover]);

  const closeTo = useCallback((path: string) => {
    const overlay = overlayRef.current;
    if (!overlay || homeVersion !== 'b' || !isHome(path) || prefersReducedMotion()) return navigate(path);
    if (leaving.current) return;
    hide();
    leaving.current = true;
    preloadProjects('ui_project');
    preloadProjects('case_study');
    overlay.style.display = 'block';
    overlay.style.backgroundColor = pageColor.current;
    play(overlay, [{ opacity: 0 }, { opacity: 1 }], { duration: COVER_MS, easing: 'ease-out' }, () => navigate(path));
  }, [hide, homeVersion, navigate, play]);

  // The project page sets its background once its content is there.
  useEffect(() => {
    const resume = pathname === RESUME;
    if (resume) pageColor.current = SITE_COLOR;
    else if (pageBackground) pageColor.current = pageBackground;
    if (!covered || !(resume || pageBackground)) return;
    const timer = setTimeout(uncover, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [covered, pageBackground, pathname, uncover]);

  // Leaving a project for the cube, whichever way: `closeTo`, or the browser's back button, which gives no time to cover the page first.
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    const from = previousPath.current;
    previousPath.current = pathname;
    if (from === pathname) return;
    if (!fromSquare(from)) {
      // Went somewhere else while a square was growing.
      if (!fromSquare(pathname) && !closing) hide();
      return;
    }
    const overlay = overlayRef.current;
    // A menu button turns the cube at the same time, so there is no still square to shrink into.
    if (!overlay || !isHome(pathname) || homeVersion !== 'b' || cubeRequest || prefersReducedMotion()) {
      if (!fromSquare(pathname)) hide();
      return;
    }
    if (!leaving.current) {
      hide();
      overlay.style.display = 'block';
      overlay.style.backgroundColor = pageColor.current;
    }
    setClosing(from);
    later(uncover, GIVE_UP_MS);
  }, [pathname]);

  const shrinkTo = useCallback((tile: HTMLElement | null) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (!tile) {
      setClosing(null);
      return uncover();
    }
    const frames = zoomFrames(tile, pageColor.current);
    const content = copyContent(tile, frames.rect);
    reset();
    overlay.replaceChildren(content);
    play(overlay, frames.screen, { duration: GROW_MS, easing: EASING, direction: 'reverse' }, hide);
    play(content, frames.content, { duration: GROW_MS, easing: EASING, direction: 'reverse' });
  }, [hide, play, reset, uncover]);

  const value = useMemo(() => ({ openFrom, closeTo, covered, closing, shrinkTo }), [openFrom, closeTo, covered, closing, shrinkTo]);

  return (
    <ProjectZoomContext.Provider value={value}>
      {children}
      <div ref={overlayRef} aria-hidden="true" className="fixed inset-0 z-[60] overflow-hidden" style={{ display: 'none' }} />
    </ProjectZoomContext.Provider>
  );
}

export function useProjectZoom() {
  return useContext(ProjectZoomContext);
}
