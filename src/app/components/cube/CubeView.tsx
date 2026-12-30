import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import PageTransition from '../PageTransition';
import { AboutFace, ContactFace, ProjectFace, type CubeProject } from './faces';
import TurnArrow from './TurnArrow';
import { useCubeTurn } from './useCubeTurn';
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

/** Where each slot points: its rotation, and its normal as [x, y, z] with y down and z to the viewer. */
const SLOTS: Record<Slot, { rotate: string; normal: [number, number, number] }> = {
  front: { rotate: 'rotateY(0deg)', normal: [0, 0, 1] },
  right: { rotate: 'rotateY(90deg)', normal: [1, 0, 0] },
  back: { rotate: 'rotateY(180deg)', normal: [0, 0, -1] },
  left: { rotate: 'rotateY(-90deg)', normal: [-1, 0, 0] },
  up: { rotate: 'rotateX(90deg)', normal: [0, -1, 0] },
  down: { rotate: 'rotateX(-90deg)', normal: [0, 1, 0] },
};

/** Space between the front face and each of the four arrows. */
const ARROW_GAP = 16;

const KEYS: Record<string, Turn> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

/** The cube keeps its position while the visitor opens a project and comes back. */
let lastPosition: CubePosition = { side: 0, pole: null };


export default function CubeView() {
  const { language, t } = useLanguage();
  const { dataVersion, setCubeFront, cubeRequest, requestCubeFace } = useNetworkState();
  const { home_intro: intro, case_studies_visible, loading } = useSiteVisibility();
  const { closing, shrinkTo } = useProjectZoom();
  const { size, phone } = useCubeSize();
  const [items, setItems] = useState<{ projects: LauncherProject[]; cases: LauncherProject[]; loaded: boolean }>({ projects: [], cases: [], loaded: false });
  const cubeRef = useRef<HTMLDivElement>(null);
  const shadeRefs = useRef<Partial<Record<FaceId, HTMLDivElement | null>>>({});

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

  const onFrame = useCallback((axis: 'x' | 'y', angle: number, position: CubePosition) => {
    const radians = (angle * Math.PI) / 180;
    const [sin, cos] = [Math.sin(radians), Math.cos(radians)];
    if (cubeRef.current) {
      // Turning moves an edge towards the viewer: the cube steps back so that it never grows over the page.
      const back = (size / 2) * (Math.abs(sin) + cos);
      cubeRef.current.style.transform = `translateZ(${-back}px) ${axis === 'x' ? `rotateY(${angle}deg)` : `rotateX(${-angle}deg)`}`;
    }
    const slots = slotsFor(position);
    for (const slot of Object.keys(slots) as Slot[]) {
      const face = slots[slot];
      const [x, y, z] = SLOTS[slot].normal;
      const facing = Math.max(0, axis === 'x' ? z * cos - x * sin : z * cos - y * sin);
      const shade = shadeRefs.current[face];
      if (shade) shade.style.opacity = String((1 - facing) * 0.42);
    }
  }, [size]);

  const onSettle = useCallback((position: CubePosition) => { lastPosition = position; }, []);
  const onRest = useCallback((position: CubePosition) => setCubeFront(slotsFor(position).front), [setCubeFront]);
  const { position, turn, goTo, jumpTo, handlers } = useCubeTurn({ initial: lastPosition, size, onFrame, onSettle, onRest });

  // The menu asks for a face; the menu marks it right away, while the cube turns.
  useEffect(() => {
    if (!cubeRequest) return;
    requestCubeFace(null);
    setCubeFront(cubeRequest);
    goTo(cubeRequest);
  }, [cubeRequest, goTo, requestCubeFace, setCubeFront]);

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
  const role = localized(intro, 'role', language);

  return (
    <PageTransition>
      <main className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden pb-[156px] pt-4 md:pb-6 md:pt-6">
        <div style={{ width: size }}>
          <header className="min-h-[48px] whitespace-nowrap">
            {!loading && intro.visible && (
              <>
                <h1 className="text-[1rem] font-normal leading-snug text-white">{intro.name}</h1>
                <p className="text-[1.25rem] font-normal leading-snug text-[#d25d5f] md:text-[1.35rem]">{role}</p>
              </>
            )}
          </header>
          {!phone && <div className="flex justify-center pt-2">{arrow('up')}</div>}
          <div className="relative" style={{ marginTop: phone ? 14 : ARROW_GAP }}>
            {/* Seen straight on: at rest only the front face shows, and the others appear while it turns. */}
            <div
              role="group"
              aria-roledescription="cube"
              aria-label={t('cube')}
              tabIndex={0}
              {...handlers}
              className="relative cursor-grab touch-none select-none rounded-[var(--corner)] outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60 active:cursor-grabbing [-webkit-touch-callout:none]"
              style={{
                '--size': `${size}px`, '--cell': `${cell}px`, '--gap': `${gap}px`,
                // Concentric with the corners of the stickers.
                '--corner': 'calc(var(--cell) * 0.09 + var(--gap))',
                width: size, height: size,
                perspective: size * 3.2, perspectiveOrigin: '50% 50%',
              } as CSSProperties}
            >
              <div ref={cubeRef} className="absolute inset-0 will-change-transform [transform-style:preserve-3d]">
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
                      className="absolute inset-0 overflow-hidden rounded-[var(--corner)] bg-[#0b0b0b] [backface-visibility:hidden]"
                      style={{ transform: `${SLOTS[slot].rotate} translateZ(${size / 2}px)` }}
                    >
                      <div aria-hidden="true" className="absolute inset-0 grid gap-[var(--gap)] p-[var(--gap)]" style={grid}>
                        {Array.from({ length: columns * columns }, (_, index) => <span key={index} className="rounded-[calc(var(--cell)*0.09)] bg-[#2b2b2b]" />)}
                      </div>
                      <div className="absolute inset-0 grid gap-[var(--gap)] p-[var(--gap)]" style={grid}>
                        {face === 'about' ? <AboutFace intro={intro} />
                          : face === 'contact' ? <ContactFace />
                          : <ProjectFace face={face} projects={byFace[face]} />}
                      </div>
                      <div ref={node => { shadeRefs.current[face] = node; }} aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black opacity-0" />
                    </section>
                  );
                })}
              </div>
            </div>
            {!phone && arrow('left', 'absolute top-1/2 -translate-y-1/2', { right: size + ARROW_GAP })}
            {!phone && arrow('right', 'absolute top-1/2 -translate-y-1/2', { left: size + ARROW_GAP })}
          </div>
          {/* Phones have no room beside the cube: the four arrows go in a row below. */}
          <div className="flex justify-center gap-3" style={{ marginTop: ARROW_GAP }}>
            {phone ? (['left', 'up', 'down', 'right'] as const).map(slot => arrow(slot)) : arrow('down')}
          </div>
          <p className="sr-only" aria-live="polite">{titleOf(slots.front)}</p>
        </div>
      </main>
    </PageTransition>
  );
}
