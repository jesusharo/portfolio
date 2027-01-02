import { CircleUserRound, FlaskConical, Gamepad2, Palette } from 'lucide-react';
import type { FaceId } from '../../lib/cubeFaces';

function FourCircles({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
      {[6.75, 17.25].flatMap(cx => [6.75, 17.25].map(cy => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.75" />))}
    </svg>
  );
}

/** Stacked layers: the icon Haro chose for case studies. */
function Layers({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 10.5C3 6.9 7 4.5 12 4.5s9 2.4 9 6Z" />
      <path d="M3 14h18M3 17h18M5 20h14" />
    </svg>
  );
}

export default function FaceIcon({ face }: { face: FaceId }) {
  const props = { strokeWidth: 1.5, className: 'size-[calc(var(--cell)*0.3)]', 'aria-hidden': true } as const;
  switch (face) {
    case 'case_studies': return <Layers className={props.className} />;
    case 'products': return <FourCircles className={props.className} />;
    case 'visual_work': return <Palette {...props} />;
    case 'lab': return <FlaskConical {...props} />;
    case 'about': return <CircleUserRound {...props} />;
    case 'game': return <Gamepad2 {...props} />;
  }
}
