import { motion } from 'motion/react';
import { useDesktopHover } from '../hooks/useDesktopHover';
import { useLanguage } from '../context/LanguageContext';
import { withAlpha } from '../lib/color';

export interface LauncherProject {
  id: string;
  name: string;
  background_color: string;
  logo_grid_image: string;
  featured?: boolean;
  home_label?: string;
  home_label_es?: string;
}

interface Props {
  project: LauncherProject;
  index: number;
  onOpen: () => void;
  /** Case studies use a larger, wider tile with a context line. */
  variant?: 'case' | 'project';
  label?: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export default function LauncherTile({ project, index, onOpen, variant = 'project', label }: Props) {
  const desktopHover = useDesktopHover();
  const { t } = useLanguage();
  const isCase = variant === 'case';
  const color = project.background_color || '#333333';
  const radius = isCase ? 'rounded-[26px]' : 'rounded-[20px]';

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      aria-label={[`${t('open')} ${project.name}`, label].filter(Boolean).join('. ')}
      className="group flex w-full cursor-pointer flex-col items-center rounded-[26px] text-center outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      whileHover="hover"
      whileTap="tap"
      transition={{ duration: 0.35, delay: index * 0.05 }}
    >
      <motion.span
        className={`relative flex w-full items-center justify-center overflow-hidden border border-white/10 shadow-[0_0_0_rgba(0,0,0,0)] transition-shadow duration-500 group-hover:shadow-[0_10px_34px_rgba(0,0,0,0.35)] group-focus-visible:ring-2 group-focus-visible:ring-white/70 ${radius} ${isCase ? 'aspect-[5/4]' : 'aspect-square'}`}
        style={{ backgroundColor: withAlpha(color, 0.97) }}
        variants={{
          hover: desktopHover ? { scale: isCase ? 1.06 : 1.1 } : {},
          tap: { scale: 0.96 },
        }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        {project.logo_grid_image ? (
          <img src={project.logo_grid_image} alt="" className="max-h-[60%] max-w-[60%] object-contain" />
        ) : (
          <span className={`font-bold text-white/80 ${isCase ? 'text-[3rem]' : 'text-[2rem]'}`}>
            {project.name[0]}
          </span>
        )}
      </motion.span>
      <span
        className={isCase
          ? 'mt-3 text-[1.15rem] font-semibold leading-tight text-white'
          : 'mt-2 w-full text-[0.8rem] font-normal leading-tight text-white/65 transition-colors group-hover:text-white'}
      >
        {project.name}
      </span>
      {isCase && label && (
        <span className="mt-1 text-[0.85rem] font-normal leading-tight text-white/60">{label}</span>
      )}
    </motion.button>
  );
}
