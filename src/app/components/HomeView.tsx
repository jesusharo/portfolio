import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import PageTransition from './PageTransition';
import LauncherTile, { type LauncherProject } from './LauncherTile';
import { getProjects } from '../lib/api';
import { localized } from '../lib/localizedContent';
import { useLanguage } from '../context/LanguageContext';
import { useNetworkState } from '../context/NetworkStateContext';
import { useSiteVisibility } from '../hooks/useSiteVisibility';

const PROJECT_TILE = 184;
const PROJECT_GAP = 12;

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="select-none text-[0.8rem] font-semibold uppercase tracking-[0.22em] text-white/60">
      {children}
    </h2>
  );
}

export default function HomeView() {
  const navigate = useNavigate();
  const { dataVersion } = useNetworkState();
  const { language, t } = useLanguage();
  const { home_intro: intro, case_studies_visible, projects_grid_columns, loading } = useSiteVisibility();
  const [projects, setProjects] = useState<LauncherProject[]>([]);
  const [cases, setCases] = useState<LauncherProject[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = (type: string, apply: (items: LauncherProject[]) => void) =>
      getProjects(type)
        .then(data => { if (!cancelled) apply(Array.isArray(data) ? data : []); })
        .catch(() => {});
    load('ui_project', setProjects);
    load('case_study', setCases);
    return () => { cancelled = true; };
  }, [dataVersion]);

  // Keep the current page on screen while settings refresh after an edit.
  const [ready, setReady] = useState(false);
  useEffect(() => { if (!loading) setReady(true); }, [loading]);
  if (!ready) return null;

  const showCases = case_studies_visible && cases.length > 0;
  const title = localized(intro, 'title', language);
  const role = localized(intro, 'role', language);
  const tagline = localized(intro, 'tagline', language);

  return (
    <PageTransition>
      <div className="absolute inset-0 overflow-y-auto overscroll-contain">
        <main className="flex min-h-full w-full justify-center px-5 pb-32 pt-16 md:px-[88px] md:py-6">
          {/* One column, centered on the page: everything inside shares its left edge.
              It fits two project cards on phones, three on tablets, then the editor's column count. */}
          <div
            className="flex w-full max-w-[440px] flex-col justify-center gap-10 md:max-w-[576px] md:gap-9 min-[59.25rem]:max-w-[var(--home-width)]"
            style={{ '--home-width': `${Math.max(projects_grid_columns, 4) * (PROJECT_TILE + PROJECT_GAP) - PROJECT_GAP}px` } as CSSProperties}
          >
          {intro.visible && (intro.name || title || role || tagline) && (
            <motion.header
              className="flex flex-col items-start text-left"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            >
              {intro.name && (
                <h1 className="text-[1rem] font-normal leading-snug text-white md:text-[1.05rem]">{intro.name}</h1>
              )}
              {role && (
                <p className="text-balance text-[1.25rem] font-normal leading-snug text-[#d25d5f] md:text-[1.45rem]">{role}</p>
              )}
              {tagline && (
                <p className="mt-1 max-w-[34rem] text-balance text-[1rem] leading-normal text-white/50 md:text-[1.05rem]">{tagline}</p>
              )}
              {title && (
                <h2 className="mt-8 text-balance text-[2.1rem] font-bold leading-[1.1] tracking-[-0.015em] text-white first:mt-0 md:text-[2.75rem]">{title}</h2>
              )}
            </motion.header>
          )}

          {showCases && (
            <section className="flex w-full flex-col gap-4" aria-label={t('caseStudies')}>
              <SectionTitle>{t('caseStudies')}</SectionTitle>
              {/* Two per row; exactly three share one row so none is left alone. */}
              <div className="flex w-full flex-wrap gap-3">
                {cases.map((project, index) => (
                  <div key={project.id} className={`w-full ${cases.length === 3 ? 'md:w-[calc((100%-1.5rem)/3)]' : 'md:w-[calc((100%-0.75rem)/2)]'}`}>
                    <LauncherTile
                      project={project}
                      index={index}
                      variant="case"
                      label={localized(project, 'home_label', language)}
                      onOpen={() => navigate(`/cases/${project.id}`)}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {projects.length > 0 && (
            <section className="flex w-full flex-col gap-4" aria-label={t('selectedProjects')}>
              <SectionTitle>{t('selectedProjects')}</SectionTitle>
              <div
                className="flex w-full flex-wrap gap-3 md:max-w-[var(--projects-width)]"
                style={{ '--projects-width': `${projects_grid_columns * (PROJECT_TILE + PROJECT_GAP) - PROJECT_GAP}px` } as CSSProperties}
              >
                {projects.map((project, index) => (
                  <div key={project.id} className="w-[calc((100%-0.75rem)/2)] md:w-[184px]">
                    <LauncherTile project={project} index={index} onOpen={() => navigate(`/projects/${project.id}`)} />
                  </div>
                ))}
              </div>
            </section>
          )}
          </div>
        </main>
      </div>
    </PageTransition>
  );
}
