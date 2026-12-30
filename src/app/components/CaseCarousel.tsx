import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import LauncherTile, { type LauncherProject } from './LauncherTile';
import SectionTitle from './SectionTitle';
import { localized } from '../lib/localizedContent';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  cases: LauncherProject[];
  onOpen: (id: string) => void;
  /** Cards in view at once. */
  visible: number;
  /** Whether the arrows fit outside the cards, beside the main menu. Otherwise they go next to the dots. */
  sideArrows: boolean;
}

const SETTLE_DELAY = 140;
const ARROW = 'size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/70 outline-none backdrop-blur-sm transition-all hover:bg-black/60 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70';

const wrap = (index: number, total: number) => ((index % total) + total) % total;

/** One endless row of case studies with the same arrows and dots as the project carousels. */
export default function CaseCarousel({ cases, onOpen, visible, sideArrows }: Props) {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion() ?? false;
  const total = cases.length;
  const loops = total > visible;
  const trackRef = useRef<HTMLUListElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Position in the repeated row. It rests in the middle copy, from `total` to `2 * total - 1`.
  const slotRef = useRef(total);
  const [active, setActive] = useState(0);

  const stepWidth = useCallback(() => {
    const [first, second] = Array.from(trackRef.current?.children ?? []) as HTMLElement[];
    return first && second ? second.offsetLeft - first.offsetLeft : 0;
  }, []);

  // Start on the first case, and keep the current one in place when the row changes size.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    slotRef.current = total;
    setActive(0);
    const place = () => { track.scrollLeft = loops ? slotRef.current * stepWidth() : 0; };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(track);
    return () => {
      observer.disconnect();
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, [total, loops, visible, stepWidth]);

  /** Jump to the same card in the middle copy. Both copies look alike, so nothing moves on screen. */
  function settle() {
    const track = trackRef.current;
    const step = stepWidth();
    if (!track || !step || !loops) return;
    const slot = Math.round(track.scrollLeft / step);
    slotRef.current = total + wrap(slot, total);
    if (slot !== slotRef.current) track.scrollLeft = slotRef.current * step;
  }

  function handleScroll() {
    const step = stepWidth();
    if (!trackRef.current || !step || !loops) return;
    setActive(wrap(Math.round(trackRef.current.scrollLeft / step), total));
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(settle, SETTLE_DELAY);
  }

  function goTo(slot: number) {
    const track = trackRef.current;
    const step = stepWidth();
    if (!track || !step) return;
    // Clicks can arrive faster than the row settles: step back one copy before running out of cards.
    const shift = slot < 1 ? total : slot > 2 * total ? -total : 0;
    if (shift) track.scrollLeft += shift * step;
    slotRef.current = slot + shift;
    track.scrollTo({ left: slotRef.current * step, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  const arrow = (direction: -1 | 1, className: string) => {
    const Icon = direction === 1 ? ChevronRight : ChevronLeft;
    return (
      <button
        type="button"
        onClick={() => goTo(slotRef.current + direction)}
        aria-label={t(direction === 1 ? 'nextCaseStudy' : 'previousCaseStudy')}
        className={`${ARROW} ${className}`}
      >
        <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
    );
  };

  const slides = loops ? [...cases, ...cases, ...cases] : cases;

  return (
    <section className="flex w-full flex-col gap-4" aria-label={t('caseStudies')}>
      <SectionTitle>{t('caseStudies')}</SectionTitle>
      <div className="relative">
        {loops && sideArrows && arrow(-1, 'absolute -left-12 top-1/2 z-10 flex -translate-y-1/2')}
        {/* The padding gives the hover effect room; the same negative margin keeps the cards on the guide line. */}
        <ul
          ref={trackRef}
          onScroll={handleScroll}
          className="-my-3 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain py-3 [scrollbar-width:none] md:-mx-3 md:scroll-px-3 md:px-3 [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((project, slot) => {
            const isCopy = loops && Math.floor(slot / total) !== 1;
            return (
              <li
                key={`${project.id}-${slot}`}
                aria-hidden={isCopy || undefined}
                className="shrink-0 snap-start"
                style={{ width: `calc((100% - ${(visible - 1) * 0.75}rem) / ${visible})` }}
              >
                <LauncherTile
                  project={project}
                  index={slot % total}
                  variant="case"
                  label={localized(project, 'home_label', language)}
                  onOpen={() => onOpen(project.id)}
                  tabIndex={isCopy ? -1 : undefined}
                />
              </li>
            );
          })}
        </ul>
        {loops && sideArrows && arrow(1, 'absolute -right-12 top-1/2 z-10 flex -translate-y-1/2')}
      </div>
      {loops && (
        <div className="flex items-center justify-center gap-4">
          {!sideArrows && arrow(-1, 'flex')}
          <div className="flex items-center">
            {cases.map((project, index) => (
              <button
                key={project.id}
                type="button"
                onClick={() => goTo(total + index)}
                aria-label={project.name}
                aria-current={index === active || undefined}
                className="group flex h-6 cursor-pointer items-center px-[3px] outline-none"
              >
                <span
                  className={`h-1.5 rounded-full transition-all group-focus-visible:ring-2 group-focus-visible:ring-white/70 ${
                    index === active ? 'w-5 bg-white' : 'w-1.5 bg-white/35 group-hover:bg-white/60'
                  }`}
                />
              </button>
            ))}
          </div>
          {!sideArrows && arrow(1, 'flex')}
        </div>
      )}
    </section>
  );
}
