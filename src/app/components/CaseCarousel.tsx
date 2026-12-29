import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import LauncherTile, { type LauncherProject } from './LauncherTile';
import SectionTitle from './SectionTitle';
import { localized } from '../lib/localizedContent';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  cases: LauncherProject[];
  onOpen: (id: string) => void;
}

/** One row of case studies: two cards in view, one on phones. The arrows move one case at a time. */
export default function CaseCarousel({ cases, onOpen }: Props) {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion() ?? false;
  const trackRef = useRef<HTMLUListElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const updateArrows = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanGoBack(track.scrollLeft > 2);
    setCanGoForward(track.scrollLeft < track.scrollWidth - track.clientWidth - 2);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateArrows();
    const observer = new ResizeObserver(updateArrows);
    observer.observe(track);
    return () => observer.disconnect();
  }, [cases.length, updateArrows]);

  function move(direction: -1 | 1) {
    const track = trackRef.current;
    const [first, second] = Array.from(track?.children ?? []) as HTMLElement[];
    if (!track || !first || !second) return;
    const step = second.offsetLeft - first.offsetLeft;
    // Going back from a last card that stops short of a full step lands on the card before it.
    const position = track.scrollLeft / step;
    const target = direction === 1 ? Math.floor(position + 0.05) + 1 : Math.ceil(position - 0.05) - 1;
    track.scrollTo({ left: target * step, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  const arrow = (direction: -1 | 1, enabled: boolean, label: string) => {
    const Icon = direction === 1 ? ChevronRight : ChevronLeft;
    return (
      <button
        type="button"
        onClick={() => move(direction)}
        aria-label={label}
        aria-disabled={!enabled}
        className={`flex size-9 items-center justify-center rounded-full border border-white/20 text-white outline-none transition focus-visible:ring-2 focus-visible:ring-white/70 ${
          enabled ? 'cursor-pointer bg-white/10 hover:bg-white/20' : 'cursor-default opacity-30'
        }`}
      >
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    );
  };

  return (
    <section className="flex w-full flex-col gap-4" aria-label={t('caseStudies')}>
      <div className="relative z-10 flex min-h-5 items-center justify-between">
        <SectionTitle>{t('caseStudies')}</SectionTitle>
        {(canGoBack || canGoForward) && (
          <div className="-my-2 flex gap-2">
            {arrow(-1, canGoBack, t('previousCaseStudy'))}
            {arrow(1, canGoForward, t('nextCaseStudy'))}
          </div>
        )}
      </div>
      {/* The padding gives the hover effect room and, on phones, reaches the screen edges; the negative margin keeps the cards on the guide line. */}
      <ul
        ref={trackRef}
        onScroll={updateArrows}
        className="-mx-5 -my-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 py-3 md:-mx-3 md:scroll-px-3 md:px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {cases.map((project, index) => (
          <li
            key={project.id}
            className={`shrink-0 snap-start md:w-[calc((100%-0.75rem)/2)] ${cases.length > 1 ? 'w-[86%]' : 'w-full'}`}
          >
            <LauncherTile
              project={project}
              index={index}
              variant="case"
              label={localized(project, 'home_label', language)}
              onOpen={() => onOpen(project.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
