import { motion } from 'motion/react';
import { useDesktopHover } from '../hooks/useDesktopHover';
import { useLanguage } from '../context/LanguageContext';
import { readableTextColor, withAlpha } from '../lib/color';

export interface LauncherProject {
  id: string;
  name: string;
  background_color: string;
  accent_color?: string;
  logo_grid_image: string;
  home_label?: string;
  home_label_es?: string;
  cube_face?: string;
}

interface Props {
  project: LauncherProject;
  index: number;
  onOpen: () => void;
  tabIndex?: number;
  /** Case studies use a larger card with a context line under the name. */
  variant?: 'case' | 'project';
  label?: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export default function LauncherTile({ project, index, onOpen, variant = 'project', label, tabIndex }: Props) {
  const desktopHover = useDesktopHover();
  const { t } = useLanguage();
  const isCase = variant === 'case';
  const color = project.background_color || '#333333';
  const textColor = readableTextColor(color);

  const logo = project.logo_grid_image ? (
    <img src={project.logo_grid_image} alt="" className="max-h-full max-w-full object-contain" />
  ) : (
    <span className={`font-bold leading-none opacity-80 ${isCase ? 'text-[3rem]' : 'text-[1.6rem]'}`}>{project.name[0]}</span>
  );

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      tabIndex={tabIndex}
      aria-label={[`${t('open')} ${project.name}`, label].filter(Boolean).join('. ')}
      className={`relative flex w-full cursor-pointer overflow-hidden border border-white/10 text-left shadow-[0_0_0_rgba(0,0,0,0)] outline-none transition-shadow duration-500 hover:shadow-[0_10px_34px_rgba(0,0,0,0.35)] focus-visible:ring-2 focus-visible:ring-white/70 ${
        isCase
          ? 'h-[148px] flex-col items-start justify-between rounded-[22px] p-5 md:h-[176px] md:p-6'
          : 'h-[64px] items-center gap-1.5 rounded-[16px] px-2 min-[360px]:gap-2.5 min-[360px]:px-3 md:gap-3 md:px-3.5'
      }`}
      style={{ backgroundColor: withAlpha(color, 0.97), color: textColor }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      whileHover={desktopHover ? { scale: isCase ? 1.025 : 1.04 } : undefined}
      whileTap={{ scale: 0.97 }}
      transition={{
        opacity: { duration: 0.35, delay: index * 0.05 },
        scale: { duration: 0.5, ease: EASE },
      }}
    >
      {isCase ? (
        <>
          <span className="flex size-14 shrink-0 items-center justify-start md:size-16">{logo}</span>
          <span className="flex w-full min-w-0 flex-col">
            <span className="truncate text-[1.4rem] font-semibold leading-tight md:text-[1.6rem]">{project.name}</span>
            {label && <span className="mt-0.5 truncate text-[0.95rem] font-normal leading-snug opacity-80 md:text-[1rem]">{label}</span>}
          </span>
        </>
      ) : (
        <>
          <span className="flex size-7 shrink-0 items-center justify-center min-[360px]:size-9 md:size-10">{logo}</span>
          <span className="line-clamp-2 min-w-0 flex-1 text-[0.78rem] font-semibold leading-[1.3] min-[360px]:text-[0.85rem] md:text-[0.95rem]">
            {project.name}
          </span>
        </>
      )}
    </motion.button>
  );
}
