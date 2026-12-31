import { useEffect, useState } from 'react';
import { getSiteSettings, type HomeIntro } from '../lib/api';
import { useNetworkState } from '../context/NetworkStateContext';

export interface SiteVisibility {
  case_studies_visible: boolean;
  agent_visible: boolean;
  projects_grid_columns: number;
  case_studies_grid_columns: number;
  home_intro: HomeIntro;
}

const DEFAULT_VISIBILITY: SiteVisibility = {
  case_studies_visible: true,
  agent_visible: true,
  projects_grid_columns: 4,
  case_studies_grid_columns: 4,
  // Only used if settings cannot be loaded; the server owns the real defaults.
  home_intro: { visible: true, name: 'Jesús Haro', title: 'Workbook', title_es: '', role: 'Senior Product Designer', role_es: '', tagline: '', tagline_es: '', about_text: '', about_text_es: '', resume_label: '', resume_label_es: '', resume_color: '#f1ece2' },
};

export function useSiteVisibility() {
  const { dataVersion } = useNetworkState();
  const [visibility, setVisibility] = useState<SiteVisibility>(DEFAULT_VISIBILITY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    getSiteSettings()
      .then(settings => {
        if (!active) return;
        setVisibility({
          case_studies_visible: settings.case_studies_visible !== false,
          agent_visible: settings.agent_visible !== false,
          projects_grid_columns: settings.projects_grid_columns ?? 4,
          case_studies_grid_columns: settings.case_studies_grid_columns ?? 4,
          home_intro: settings.home_intro ?? DEFAULT_VISIBILITY.home_intro,
        });
      })
      .catch(() => {
        if (active) setVisibility(DEFAULT_VISIBILITY);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [dataVersion]);

  return { ...visibility, loading };
}