import { motion } from 'motion/react';
import { useDesktopHover } from '../hooks/useDesktopHover';
import { useLanguage } from '../context/LanguageContext';
import { readableTextColor, withAlpha } from '../lib/color';

export interface LauncherProject {
  id: string;
  name: string;
  background_color: string;
  logo_grid_image: string;
  home_label?: string;
  home_label_es?: string;
}

interface Props {
  project: LauncherProject;
  index: number;
  onOpen: () => void;
  /** Case studies use a larger tile with the name and context below; projects carry the name inside. */
  variant?: 'case' | 'project';
  label?: string;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export default function LauncherTile({ project, index, onOpen, variant = 'project', label }: Props) {
  const desktopHover = useDesktopHover();
  const { t } = useLanguage();
  const isCase = variant === 'case';
  const color = project.background_color || '#333333';
  const textColor = readableTextColor(color);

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
        className={`relative flex w-full items-center overflow-hidden border border-white/10 shadow-[0_0_0_rgba(0,0,0,0)] transition-shadow duration-500 group-hover:shadow-[0_10px_34px_rgba(0,0,0,0.35)] group-focus-visible:ring-2 group-focus-visible:ring-white/70 ${isCase ? 'aspect-[5/4] justify-center rounded-[26px]' : 'h-[64px] gap-1.5 rounded-[16px] px-2 min-[360px]:gap-2.5 min-[360px]:px-3 md:gap-3 md:px-3.5'}`}
        style={{ backgroundColor: withAlpha(color, 0.97) }}
        variants={{
          hover: desktopHover ? { scale: isCase ? 1.06 : 1.04 } : {},
          tap: { scale: 0.96 },
        }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <span className={`flex shrink-0 items-center justify-center ${isCase ? 'size-full' : 'size-7 min-[360px]:size-9 md:size-10'}`}>
          {project.logo_grid_image ? (
            <img
              src={project.logo_grid_image}
              alt=""
              className={`object-contain ${isCase ? 'max-h-[60%] max-w-[60%]' : 'max-h-full max-w-full'}`}
            />
          ) : (
            <span className={`font-bold opacity-80 ${isCase ? 'text-[3rem]' : 'text-[1.6rem]'}`} style={{ color: textColor }}>
              {project.name[0]}
            </span>
          )}
        </span>
        {!isCase && (
          <span
            className="line-clamp-2 min-w-0 flex-1 text-left text-[0.78rem] font-semibold leading-[1.3] min-[360px]:text-[0.85rem] md:text-[0.95rem]"
            style={{ color: textColor }}
          >
            {project.name}
          </span>
        )}
      </motion.span>
      {isCase && (
        <span className="mt-3 text-[1.15rem] font-semibold leading-tight text-white">{project.name}</span>
      )}
      {isCase && label && (
        <span className="mt-1 text-[0.85rem] font-normal leading-tight text-white/60">{label}</span>
      )}
    </motion.button>
  );
}
