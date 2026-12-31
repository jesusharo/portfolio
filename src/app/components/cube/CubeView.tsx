import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'motion/react';
import { useLocation, useNavigate } from 'react-router';
import PageTransition from '../PageTransition';
import { AboutFace, ContactFace, ProjectFace, type CubeProject } from './faces';
import FaceTabs, { type TabId } from './FaceTabs';
import GameCube from '../game/GameCube';
import { faceShape } from './faceShape';
import TurnArrow from './TurnArrow';
import { useCubeTurn } from './useCubeTurn';
import { SLOTS, useSections } from './useSections';
import { useWheelTurn } from './useWheelTurn';
import { useCubeSize } from './useCubeSize';
import { getProjects } from '../../lib/api';
import { localized } from '../../lib/localizedContent';
import { faceText, PROJECT_FACES, slotsFor, type CubePosition, type FaceId, type ProjectFaceId, type Slot, type Turn } from '../../lib/cubeFaces';
import type { LauncherProject } from '../LauncherTile';
import { useLanguage } from '../../context/LanguageContext';
import { useNetworkState } from '../../context/NetworkStateContext';
import { useProjectZoom } from '../../context/ProjectZoomContext';
import { useSiteVisibility } from '../../hooks/useSiteVisibility';

const FACES: FaceId[] = [...PROJECT_FACES.map(face => face.id), 'about', 'contact'];

/** Space between the front face and each of the four arrows. */
const ARROW_GAP = 16;

const KEYS: Record<string, Turn> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

/** Time (ms) in which a face loses its content, and in which one cube takes the place of the other. */
const BLANK_MS = 280;
const SWAP_MS = 160;

/** The cube keeps its position while the visitor opens a project and comes back. */
let lastPosition: CubePosition = { side: 0, pole: null };

export default function CubeView() {
  const { language, t } = useLanguage();
  const { dataVersion, cubeFront, setCubeFront, cubeRequest, requestCubeFace } = useNetworkState();
  const { home_intro: intro, case_studies_visible, loading } = useSiteVisibility();
  const { closing, shrinkTo } = useProjectZoom();
  const { size, phone } = useCubeSize();
  const reduceMotion = useReducedMotion() ?? false;
  const [items, setItems] = useState<{ projects: LauncherProject[]; cases: LauncherProject[]; loaded: boolean }>({ projects: [], cases: [], loaded: false });
  const mainRef = useRef<HTMLElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const load = (type: string) => getProjects(type).then(data => (Array.isArray(data) ? data : [])).catch(() => []);
    Promise.all([load('ui_project'), load('case_study')]).then(([projects, cases]) => {
      if (!cancelled) setItems({ projects, cases, loaded: true });
    });
    return () => { cancelled = true; };
  }, [dataVersion]);

  const byFace = useMemo(() => {
    const faces: Record<ProjectFaceId, CubeProject[]> = { case_studies: [], products: [], visual_work: [], lab: [] };
    if (case_studies_visible) faces.case_studies = items.cases.map(item => ({ ...item, path: `/cases/${item.id}` }));
    // A project with the same name as a visible case study gives way to it.
    const caseNames = new Set(faces.case_studies.map(item => item.name.trim().toLowerCase()));
    for (const item of items.projects) {
      const face = faces[item.cube_face as ProjectFaceId] ? item.cube_face as ProjectFaceId : 'products';
      if (face === 'case_studies' && caseNames.has(item.name.trim().toLowerCase())) continue;
      faces[face].push({ ...item, path: `/projects/${item.id}` });
    }
    return faces;
  }, [items, case_studies_visible]);

  // Every face has the same grid, like the real thing. It grows when a face runs out of stickers.
  const most = Math.max(...Object.values(byFace).map(list => list.length));
  let columns = 3;
  while (columns * (columns - 1) < most) columns += 1;
  const gap = Math.round(size * 0.016);
  const cell = (size - gap * (columns + 1)) / columns;

  const [body, shade] = useMemo(
    () => ['#1c1c1c', '#000'].map(fill => faceShape({ size, cell, gap, columns, fill })),
    [size, cell, gap, columns],
  );
  const { follow, land, setLead, aligned, idle } = useSections({
    faces: FACES, cube: cubeRef, stage: stageRef, size, cell, gap, count: columns, rigid: reduceMotion,
  });
  const onSettle = useCallback((position: CubePosition) => { lastPosition = position; }, []);
  const onRest = useCallback((position: CubePosition) => setCubeFront(slotsFor(position).front), [setCubeFront]);
  const { position, turn: turnCube, goTo, jumpTo, handlers } = useCubeTurn({ initial: lastPosition, size, onFrame: follow, onSettle, onRest, onLand: land, aligned });

  // The game: the front face loses its content and becomes the color cube, which does the reverse when it ends.
  const playing = useLocation().pathname === '/game';
  const navigate = useNavigate();
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const [blank, setBlank] = useState(playing);
  // Whether the color cube exists, and whether it has taken the place of this one.
  const [gameOn, setGameOn] = useState(false);
  const [covered, setCovered] = useState(false);
  /** Face to show after the game. */
  const nextFace = useRef<FaceId | null>(null);

  const showFaces = useCallback(() => {
    const face = nextFace.current;
    nextFace.current = null;
    if (face === 'about' || face === 'contact') jumpTo({ side: lastPosition.side, pole: face });
    else if (face) jumpTo({ side: PROJECT_FACES.findIndex(item => item.id === face), pole: null });
    setBlank(false);
  }, [jumpTo]);

  useEffect(() => {
    // Once the color cube exists, `leaving` turns it one way or the other.
    if (gameOn) return;
    if (!playing) return showFaces();
    setBlank(true);
    let timer = 0;
    const start = () => {
      // A turn that was under way ends first.
      if (!idle()) timer = window.setTimeout(start, 30);
      else timer = window.setTimeout(() => { setGameOn(true); setCovered(true); }, reduceMotion ? 0 : BLANK_MS);
    };
    start();
    return () => window.clearTimeout(timer);
  }, [playing, gameOn, idle, reduceMotion, showFaces]);

  const swap = useRef(0);
  useEffect(() => () => window.clearTimeout(swap.current), []);
  const onLeft = useCallback(() => {
    setCovered(false);
    swap.current = window.setTimeout(() => {
      if (playingRef.current) setCovered(true);
      else setGameOn(false);
    }, SWAP_MS);
  }, []);

  function openTab(tab: TabId) {
    if (tab === 'game') {
      if (!playing) navigate('/game');
    } else if (playing || gameOn) {
      nextFace.current = tab;
      setCubeFront(tab);
      if (playing) navigate('/');
    } else {
      requestCubeFace(tab);
    }
  }

  // During the game, and while it comes and goes, this cube stays still.
  const still = useRef(false);
  still.current = playing || gameOn;
  const turn = useCallback((slot: Turn) => {
    if (still.current) return;
    setLead({ x: 0, y: 0 });
    turnCube(slot);
  }, [setLead, turnCube]);

  // The menu asks for a face; the menu marks it right away, while the cube turns.
  useEffect(() => {
    if (!cubeRequest) return;
    requestCubeFace(null);
    setCubeFront(cubeRequest);
    setLead({ x: 0, y: 0 });
    goTo(cubeRequest);
  }, [cubeRequest, goTo, requestCubeFace, setCubeFront, setLead]);

  useWheelTurn(mainRef, turn);

  const slots = slotsFor(position);
  const slotOf = Object.fromEntries(Object.entries(slots).map(([slot, face]) => [face, slot])) as Record<FaceId, Slot>;

  // Coming back from a project, the screen shrinks into its square, on whichever face it is:
  // the visitor may have moved on to another project before closing.
  useEffect(() => {
    if (!closing || !items.loaded || loading) return;
    const side = PROJECT_FACES.findIndex(face => byFace[face.id].some(project => project.path === closing));
    if (side >= 0 && (position.side !== side || position.pole)) return jumpTo({ side, pole: null });
    const tiles = Array.from(cubeRef.current?.querySelectorAll<HTMLElement>('[data-project]') ?? []);
    shrinkTo(tiles.find(tile => tile.dataset.project === closing) ?? null);
  }, [closing, items, loading, byFace, position, jumpTo, shrinkTo]);

  // The arrow keys turn the cube from anywhere on the page, except while someone types.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const slot = KEYS[event.key];
      if (!slot || event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const focused = event.target instanceof HTMLElement ? event.target : null;
      if (focused?.isContentEditable || focused?.closest('select')) return;
      const inCube = cubeRef.current?.contains(focused) ?? false;
      const field = focused?.closest<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
      // An empty contact field has no text to move through, so it does not hold the cube.
      if (field && (!inCube || field.value)) return;
      if (still.current) return;
      event.preventDefault();
      // The face that had the focus turns away, so the cube takes it.
      if (inCube) cubeRef.current?.parentElement?.focus({ preventScroll: true });
      turn(slot);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turn]);

  const titleOf = (face: FaceId) => face === 'about' || face === 'contact'
    ? t(face)
    : faceText(PROJECT_FACES.find(item => item.id === face)!, language).title;
  const arrow = (slot: Turn, className?: string, style?: CSSProperties) => (
    <TurnArrow key={slot} slot={slot} label={`${t('turnTo')} ${titleOf(slots[slot])}`} onTurn={turn} className={className} style={style} />
  );
  const arrows = playing || gameOn ? 'invisible' : '';
  const role = localized(intro, 'role', language);

  return (
    <PageTransition>
      <main ref={mainRef} className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden pb-[124px] pt-4 md:pb-6 md:pt-6">
        <div style={{ width: size }}>
          <header className="relative z-10 will-change-transform min-h-[48px] whitespace-nowrap">
            {!loading && intro.visible && (
              <>
                <h1 className="text-[1rem] font-normal leading-snug text-white">{intro.name}</h1>
                <p className="text-[1.25rem] font-normal leading-snug text-[#d25d5f] md:text-[1.35rem]">{role}</p>
              </>
            )}
          </header>
          <FaceTabs
            label={t('cubeFaces')}
            faces={[...FACES.map(face => ({ id: face, title: face === 'about' ? t('aboutFace') : titleOf(face) })), { id: 'game' as const, title: t('game') }]}
            current={playing ? 'game' : cubeFront}
            onSelect={openTab}
          />
          {!phone && <div className={`relative z-10 flex justify-center pt-2 will-change-transform ${arrows}`}>{arrow('up')}</div>}
          <div className="relative" style={{ marginTop: phone ? 8 : ARROW_GAP }}>
            {/* Seen straight on: at rest only the front face shows, and the others appear while it turns. */}
            <div
              role="group"
              aria-roledescription="cube"
              aria-label={t('cube')}
              tabIndex={gameOn ? -1 : 0}
              aria-hidden={gameOn || undefined}
              {...handlers}
              onPointerDown={event => {
                // The section under the pointer leads the drag: its row or its column, depending on the direction.
                const box = event.currentTarget.getBoundingClientRect();
                const at = (offset: number) => Math.floor((offset / size) * columns);
                setLead({ x: at(event.clientY - box.top), y: at(event.clientX - box.left) });
                handlers.onPointerDown(event);
              }}
              className="relative cursor-grab touch-none select-none rounded-[var(--corner)] outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60 active:cursor-grabbing [-webkit-touch-callout:none]"
              style={{
                '--size': `${size}px`, '--cell': `${cell}px`, '--gap': `${gap}px`,
                // Concentric with the corners of the stickers.
                '--corner': 'calc(var(--cell) * 0.09 + var(--gap))',
                width: size, height: size,
                opacity: covered ? 0 : 1, transition: `opacity ${SWAP_MS}ms ${covered ? 60 : 0}ms`, pointerEvents: playing || gameOn ? 'none' : undefined,
                perspective: size * 3.2, perspectiveOrigin: '50% 50%',
                // A filter and not a box shadow, so that it follows the outline of the sections while they turn.
                filter: `drop-shadow(0 ${size * 0.012}px ${size * 0.012}px rgb(0 0 0 / 0.35)) drop-shadow(0 ${size * 0.045}px ${size * 0.05}px rgb(0 0 0 / 0.5))`,
              } as CSSProperties}
            >
              <div ref={cubeRef} className="absolute inset-0 [transform-style:preserve-3d]" style={{ transform: `translateZ(${-size / 2}px)` }}>
                {FACES.map(face => {
                  const slot = slotOf[face];
                  const grid: CSSProperties = {
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${columns}, minmax(0, 1fr))`,
                  };
                  return (
                    <section
                      key={face}
                      aria-hidden={slot !== 'front' || undefined}
                      // React 18 has no `inert` prop: an empty string sets the attribute.
                      {...(slot !== 'front' ? { inert: '' } as object : {})}
                      className="absolute inset-0 overflow-hidden rounded-[var(--corner)] bg-[length:100%_100%] [backface-visibility:hidden]"
                      style={{ transform: `${SLOTS[slot].rotate} translateZ(${size / 2}px)`, backgroundImage: body }}
                    >
                      <div aria-hidden="true" className="absolute inset-0 grid gap-[var(--gap)] p-[var(--gap)]" style={grid}>
                        {Array.from({ length: columns * columns }, (_, index) => <span key={index} className="rounded-[calc(var(--cell)*0.09)] bg-[#2b2b2b]" />)}
                      </div>
                      <div className="absolute inset-0 grid gap-[var(--gap)] p-[var(--gap)]" style={{ ...grid, opacity: blank ? 0 : 1, transition: reduceMotion ? undefined : `opacity ${BLANK_MS}ms` }}>
                        {face === 'about' ? <AboutFace intro={intro} />
                          : face === 'contact' ? <ContactFace />
                          : <ProjectFace face={face} projects={byFace[face]} />}
                      </div>
                      {/* Darkens the copies that turn, by how far they look away. */}
                      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[length:100%_100%] opacity-0" style={{ backgroundImage: shade }} />
                    </section>
                  );
                })}
              </div>
              <div ref={stageRef} aria-hidden="true" {...{ inert: '' } as object} className="pointer-events-none invisible absolute inset-0 [transform-style:preserve-3d]" />
            </div>
            {gameOn && (
              <GameCube area={mainRef} homeUnit={(size - gap) / 3} phone={phone} margin={ARROW_GAP} leaving={!playing} onLeft={onLeft} />
            )}
            {/* In their own layer, or the cube covers them while it moves. */}
            {!phone && arrow('left', `absolute top-1/2 z-10 -translate-y-1/2 will-change-transform ${arrows}`, { right: size + ARROW_GAP })}
            {!phone && arrow('right', `absolute top-1/2 z-10 -translate-y-1/2 will-change-transform ${arrows}`, { left: size + ARROW_GAP })}
          </div>
          {/* Phones have no room beside the cube: the four arrows go in a row below. */}
          <div className={`relative z-10 flex justify-center gap-3 will-change-transform ${arrows}`} style={{ marginTop: ARROW_GAP }}>
            {phone ? (['left', 'up', 'down', 'right'] as const).map(slot => arrow(slot)) : arrow('down')}
          </div>
          <p className="sr-only" aria-live="polite">{titleOf(slots.front)}</p>
        </div>
      </main>
    </PageTransition>
  );
}
