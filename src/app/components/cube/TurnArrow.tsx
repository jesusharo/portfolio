import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Turn } from '../../lib/cubeFaces';

const ICONS = { left: ChevronLeft, right: ChevronRight, up: ChevronUp, down: ChevronDown };

/** Gray arrow that brings the face on that side of the cube to the front. */
export default function TurnArrow({ slot, label, onTurn, className = '', style }: {
  slot: Turn;
  label: string;
  onTurn: (slot: Turn) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const Icon = ICONS[slot];
  return (
    <button
      type="button"
      onClick={() => onTurn(slot)}
      aria-label={label}
      title={label}
      style={style}
      className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#a3a3a3] outline-none transition-colors hover:bg-[#333333] hover:text-[#d4d4d4] active:bg-[#333333] focus-visible:ring-2 focus-visible:ring-white/70 ${className}`}
    >
      <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
