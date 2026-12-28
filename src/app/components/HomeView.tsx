import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import PageTransition from './PageTransition';
import LauncherTile, { type LauncherProject } from './LauncherTile';
import { getProjects } from '../lib/api';
import { contactMailto, LINKEDIN_URL } from '../lib/contact';
import { localized } from '../lib/localizedContent';
import { useLanguage } from '../context/LanguageContext';
import { useNetworkState } from '../context/NetworkStateContext';
import { useSiteVisibility } from '../hooks/useSiteVisibility';

const CASE_TILE = 150;
const CASE_GAP = 32;

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="select-none text-center text-[0.8rem] font-semibold uppercase tracking-[0.22em] text-white/60">
      {children}
    </h2>
  );
}

export default function HomeView() {
  const navigate = useNavigate();
  const { dataVersion } = useNetworkState();
  const { language, t } = useLanguage();
  const { home_intro: intro, case_studies_visible, case_studies_grid_columns, loading } = useSiteVisibility();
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

  const starred = projects.filter(project => project.featured);
  const selected = starred.length ? starred : projects;
  const showCases = case_studies_visible && cases.length > 0;
  const role = localized(intro, 'role', language);
  const tagline = localized(intro, 'tagline', language);
  const open = (path: string) => navigate(path, { state: { from: '/' } });
  const footerLink = 'rounded-sm py-2 text-white/65 underline-offset-4 transition-colors hover:text-white hover:underline';

  return (
    <PageTransition>
      <div className="absolute inset-0 overflow-y-auto overscroll-contain">
        <main className="mx-auto flex min-h-full w-full max-w-[900px] flex-col items-center justify-center gap-10 px-5 pb-32 pt-16 md:gap-12 md:px-[88px] md:py-12">
          {intro.visible && (intro.name || role || tagline) && (
            <motion.header
              className="flex flex-col items-center text-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            >
              <h1 className="flex flex-col">
                {intro.name && (
                  <span className="text-[1.25rem] font-normal leading-snug text-white/65 md:text-[1.45rem]">{intro.name}</span>
                )}
                {role && (
                  <span className="text-balance text-[2.1rem] font-bold leading-[1.1] tracking-[-0.015em] text-white md:text-[2.75rem]">{role}</span>
                )}
              </h1>
              {tagline && (
                <p className="mt-3 max-w-[34rem] text-balance text-[1rem] leading-normal text-white/65 md:text-[1.05rem]">{tagline}</p>
              )}
            </motion.header>
          )}

          {showCases && (
            <section className="flex w-full flex-col items-center gap-5" aria-label={t('caseStudies')}>
              <SectionTitle>{t('caseStudies')}</SectionTitle>
              <div
                className="flex w-full max-w-[332px] flex-wrap justify-center gap-x-5 gap-y-7 md:max-w-[var(--cases-width)] md:gap-x-8"
                style={{ '--cases-width': `${case_studies_grid_columns * (CASE_TILE + CASE_GAP) - CASE_GAP}px` } as CSSProperties}
              >
                {cases.map((project, index) => (
                  <div key={project.id} className="w-[calc((100%-1.25rem)/2)] md:w-[150px]">
                    <LauncherTile
                      project={project}
                      index={index}
                      variant="case"
                      label={localized(project, 'home_label', language)}
                      onOpen={() => open(`/cases/${project.id}`)}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {selected.length > 0 && (
            <section className="flex w-full flex-col items-center gap-5" aria-label={t('selectedProjects')}>
              <SectionTitle>{t('selectedProjects')}</SectionTitle>
              <div className="flex w-full max-w-[332px] flex-wrap justify-center gap-x-4 gap-y-5 md:max-w-[680px] md:gap-x-4">
                {selected.map((project, index) => (
                  <div key={project.id} className="w-[calc((100%-3rem)/4)] md:w-[78px]">
                    <LauncherTile project={project} index={index} onOpen={() => open(`/projects/${project.id}`)} />
                  </div>
                ))}
              </div>
              <Link to="/projects" className={footerLink}>{t('viewAllProjects')}</Link>
            </section>
          )}

          <nav aria-label={t('profileLinks')} className="flex items-center gap-3 text-[1rem]">
            <Link to="/about" className={footerLink}>{t('resume')}</Link>
            <span aria-hidden="true" className="text-white/35">·</span>
            <a href={LINKEDIN_URL} target="_blank" rel="noreferrer" className={footerLink}>LinkedIn</a>
            <span aria-hidden="true" className="text-white/35">·</span>
            <a href={contactMailto(language)} className={footerLink}>{t('contact')}</a>
          </nav>
        </main>
      </div>
    </PageTransition>
  );
}
