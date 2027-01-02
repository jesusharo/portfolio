import { Fragment, useEffect, useRef } from 'react';
import type { FaceId } from '../../lib/cubeFaces';

interface Props {
  label: string;
  faces: { id: FaceId; title: string }[];
  current: FaceId;
  onSelect: (face: FaceId) => void;
  /** Opens the visitor's email app. It is not a face, so it is never the current one. */
  contact: { title: string; href: string };
}

const TAB = 'h-9 font-medium shrink-0 cursor-pointer whitespace-nowrap text-[0.8125rem] uppercase leading-9 tracking-[0.04em] outline-none transition-colors duration-200 underline-offset-4 focus-visible:underline motion-reduce:transition-none md:h-6 md:leading-6';
const OFF = 'text-[#8f8f8f] hover:text-[#c9c9c9]';

/** The names of the faces above the cube: white for the one in front, gray for the others. The link to write goes before the game. */
export default function FaceTabs({ label, faces, current, onSelect, contact }: Props) {
  const row = useRef<HTMLDivElement>(null);

  // Phones don't fit every name, so there the row scrolls to keep the current one in the middle.
  useEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>('[aria-current]');
    if (!row.current || !tab) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.current.scrollTo({ left: tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
  }, [current, faces.length]);

  return (
    <nav aria-label={label} className="relative z-10 -mx-5 mt-1.5 will-change-transform md:mx-0 md:mt-2.5">
      <div
        ref={row}
        className="relative flex justify-between gap-5 overflow-x-auto px-5 [scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-36px),transparent)] md:w-max md:gap-4 md:min-w-full md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {faces.map(face => (
          <Fragment key={face.id}>
            {face.id === 'game' && <a href={contact.href} className={`${TAB} ${OFF}`}>{contact.title}</a>}
            <button
              type="button"
              aria-current={face.id === current || undefined}
              onClick={() => onSelect(face.id)}
              className={`${TAB} ${face.id === current ? 'text-white' : OFF}`}
            >
              {face.title}
            </button>
          </Fragment>
        ))}
      </div>
    </nav>
  );
}
