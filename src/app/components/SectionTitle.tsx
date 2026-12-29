import type { ReactNode } from 'react';

export default function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="select-none text-[0.8rem] font-semibold uppercase tracking-[0.22em] text-white/60">
      {children}
    </h2>
  );
}
