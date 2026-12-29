import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface CaseLink {
  id: string;
  name: string;
}

interface Props {
  previous: CaseLink | null;
  next: CaseLink | null;
  position: number;
  total: number;
  color: string;
}

const LINK = 'group flex min-w-0 max-w-full items-center gap-3 rounded-[12px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-current';
const ICON = 'flex size-[36px] shrink-0 items-center justify-center rounded-full border border-current/30 transition-colors group-hover:bg-white/15';

/** Previous and next case study, at the end of each case. */
export default function CasePager({ previous, next, position, total, color }: Props) {
  const { t } = useLanguage();
  if (!previous && !next) return null;

  const text = (label: ReactNode, name: string) => (
    <span className="flex min-w-0 flex-col">
      <span className="text-[0.8rem] leading-snug opacity-65">{label}</span>
      <span className="truncate text-[1.05rem] font-semibold leading-snug md:text-[1.25rem]">{name}</span>
    </span>
  );

  return (
    <nav
      aria-label={t('caseStudies')}
      className="grid w-full max-w-[960px] grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-current/30 pt-6"
      style={{ color }}
    >
      <div className="flex min-w-0 justify-start">
        {previous && (
          <Link to={`/cases/${previous.id}`} rel="prev" className={LINK}>
            <span className={ICON}><ArrowLeft size={20} strokeWidth={1.5} /></span>
            {text(t('previousCase'), previous.name)}
          </Link>
        )}
      </div>
      <span className="text-[0.85rem] tabular-nums opacity-65">{position} / {total}</span>
      <div className="flex min-w-0 justify-end">
        {next && (
          <Link to={`/cases/${next.id}`} rel="next" className={`${LINK} text-right`}>
            {text(t('nextCase'), next.name)}
            <span className={ICON}><ArrowRight size={20} strokeWidth={1.5} /></span>
          </Link>
        )}
      </div>
    </nav>
  );
}
