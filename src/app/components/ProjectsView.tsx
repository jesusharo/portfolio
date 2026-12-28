import { useState, useEffect, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import PageTransition from './PageTransition';
import LauncherTile, { type LauncherProject } from './LauncherTile';
import { getProjects } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useNetworkState } from '../context/NetworkStateContext';
import { useSiteVisibility } from '../hooks/useSiteVisibility';

const TILE = 96;
const GAP = 24;

export default function ProjectsView() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<LauncherProject[]>([]);
  const { dataVersion } = useNetworkState();
  const { projects_grid_columns } = useSiteVisibility();
  const { t } = useLanguage();

  useEffect(() => {
    let cancelled = false;
    getProjects('ui_project').then(data => {
      if (!cancelled) setProjects(Array.isArray(data) ? data : []);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dataVersion]);

  return (
    <PageTransition>
      <div className="absolute inset-0 overflow-y-auto overscroll-contain">
        <div className="flex min-h-full w-full flex-col items-center justify-center gap-7 px-5 pb-32 pt-16 md:px-28 md:py-12">
          <h1 className="select-none text-[0.8rem] font-semibold uppercase tracking-[0.22em] text-white/60">
            {t('uiProjects')}
          </h1>
          <div
            className="flex w-full max-w-[332px] flex-wrap justify-center gap-x-5 gap-y-6 md:max-w-[var(--grid-width)] md:gap-x-6"
            style={{ '--grid-width': `${projects_grid_columns * (TILE + GAP) - GAP}px` } as CSSProperties}
          >
            {projects.map((project, index) => (
              <div key={project.id} className="w-[calc((100%-2.5rem)/3)] md:w-[96px]">
                <LauncherTile project={project} index={index} onOpen={() => navigate(`/projects/${project.id}`)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
