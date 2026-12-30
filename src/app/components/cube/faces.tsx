import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { LauncherProject } from '../LauncherTile';
import FaceIcon from './FaceIcon';
import { faceText, PROJECT_FACES, type FaceId, type ProjectFaceId } from '../../lib/cubeFaces';
import { readableTextColor } from '../../lib/color';
import { CONTACT_EMAIL, contactFormMailto } from '../../lib/contact';
import { localized } from '../../lib/localizedContent';
import type { HomeIntro } from '../../lib/api';
import { useProjectZoom } from '../../context/ProjectZoomContext';
import { useLanguage } from '../../context/LanguageContext';

/** A project shown on a face, with the page it opens. */
export interface CubeProject extends LauncherProject { path: string }

const STICKER = 'rounded-[calc(var(--cell)*0.09)]';
const DARK_STICKER = `${STICKER} bg-[#2b2b2b]`;
const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80';
const BODY_TEXT = 'text-[max(0.8125rem,calc(var(--size)*0.029))] leading-[1.45]';

/** First row of every face: an icon sticker and a wide one with the title. */
function FaceHeader({ face, title, tagline }: { face: FaceId; title: string; tagline: string }) {
  return (
    <>
      <div className={`${DARK_STICKER} flex items-center justify-center text-white/85`}><FaceIcon face={face} /></div>
      <div className={`${DARK_STICKER} flex min-w-0 flex-col justify-center px-[calc(var(--cell)*0.14)]`} style={{ gridColumn: '2 / -1' }}>
        <h2 className="text-[max(1.15rem,calc(var(--size)*0.052))] font-semibold leading-[1.15] text-white">{title}</h2>
        {tagline && <p className="mt-1 text-[max(0.8125rem,calc(var(--size)*0.028))] leading-snug text-white/60">{tagline}</p>}
      </div>
    </>
  );
}

function ProjectSticker({ project, onOpen }: { project: CubeProject; onOpen: (tile: HTMLElement) => void }) {
  const { language, t } = useLanguage();
  const color = project.background_color || '#333333';
  const label = localized(project, 'home_label', language);
  return (
    <button
      type="button"
      onClick={event => onOpen(event.currentTarget)}
      data-project={project.path}
      aria-label={[`${t('open')} ${project.name}`, label].filter(Boolean).join('. ')}
      className={`${STICKER} group flex min-h-0 min-w-0 cursor-[inherit] flex-col items-center justify-center gap-[calc(var(--cell)*0.08)] p-[calc(var(--cell)*0.08)] ${FOCUS}`}
      style={{ backgroundColor: color, color: readableTextColor(color) }}
    >
      <span className="flex h-[42%] w-[62%] items-center justify-center transition-transform duration-300 ease-out group-hover:scale-[1.08] motion-reduce:transition-none">
        {project.logo_grid_image
          ? <img src={project.logo_grid_image} alt="" draggable={false} className="max-h-full max-w-full object-contain" />
          : <span className="text-[calc(var(--cell)*0.3)] font-bold leading-none">{project.name.slice(0, 2)}</span>}
      </span>
      <span className="line-clamp-2 max-w-full text-center text-[max(0.75rem,calc(var(--size)*0.027))] font-semibold leading-[1.2]">{project.name}</span>
    </button>
  );
}

export function ProjectFace({ face, projects }: { face: ProjectFaceId; projects: CubeProject[] }) {
  const navigate = useNavigate();
  const { growFrom } = useProjectZoom();
  const { language } = useLanguage();
  const text = faceText(PROJECT_FACES.find(item => item.id === face)!, language);
  return (
    <>
      <FaceHeader face={face} {...text} />
      {projects.map(project => (
        <ProjectSticker key={project.id} project={project} onOpen={tile => {
          growFrom(tile, project.accent_color || project.background_color || '#1c1c1c');
          navigate(project.path);
        }} />
      ))}
    </>
  );
}

/** Everything below the header row. */
function FaceBody({ children }: { children: ReactNode }) {
  return <div className={`${DARK_STICKER} min-h-0 min-w-0 p-[calc(var(--cell)*0.14)]`} style={{ gridColumn: '1 / -1', gridRow: '2 / -1' }}>{children}</div>;
}

export function AboutFace({ intro }: { intro: HomeIntro }) {
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const es = language === 'es';
  const links = [
    { label: t('resume'), onClick: () => navigate('/about') },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/jharolozano/' },
    { label: 'Behance', href: 'https://www.behance.net/haroknow' },
  ];
  const linkClass = `${STICKER} flex cursor-pointer items-center justify-center bg-[#d25d5f] font-semibold text-white transition-colors hover:bg-[#c25052] ${BODY_TEXT} ${FOCUS}`;
  return (
    <>
      <FaceHeader face="about" title={intro.name || 'Jesús Haro'} tagline={localized(intro, 'role', language)} />
      <div className="flex min-h-0 min-w-0 flex-col gap-[var(--gap)] bg-[#1c1c1c]" style={{ gridColumn: '1 / -1', gridRow: '2 / -1' }}>
        <p className={`${DARK_STICKER} ${BODY_TEXT} min-h-0 flex-1 p-[calc(var(--cell)*0.14)] text-white/75`}>
          {es
            ? 'Diseñador sénior de producto con más de 15 años creando productos B2B de principio a fin: investigación, arquitectura de información, prototipado y entrega a ingeniería.'
            : 'Senior Product Designer with 15+ years shipping B2B products end-to-end: research, information architecture, prototyping, and engineering handoff.'}
        </p>
        {/* A row of stickers on large cubes; shorter on small ones, where the text needs the room. */}
        <div className="grid shrink-0 grid-cols-3 gap-[var(--gap)]" style={{ height: 'clamp(44px, calc(var(--cell) * 1.4 - 75px), var(--cell))' }}>
          {links.map(link => link.href
          ? <a key={link.label} href={link.href} target="_blank" rel="noreferrer" draggable={false} className={linkClass}>{link.label}</a>
          : <button key={link.label} type="button" onClick={link.onClick} className={linkClass}>{link.label}</button>)}
        </div>
      </div>
    </>
  );
}

export function ContactFace() {
  const { language, t } = useLanguage();
  const id = useId();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    window.location.href = contactFormMailto(language, { name: name.trim(), message: message.trim() });
  }

  // 16px keeps iOS from zooming into the page when a field gets the focus.
  const field = 'w-full min-w-0 select-text rounded-[8px] border border-white/15 bg-black/25 px-3 text-[1rem] text-white outline-none placeholder:text-white/45 focus:border-white/50';
  return (
    <>
      <FaceHeader face="contact" title={t('contact')} tagline={t('contactIntro')} />
      <FaceBody>
        <form onSubmit={submit} className="flex h-full flex-col gap-[calc(var(--cell)*0.08)]">
          <label htmlFor={`${id}-name`} className="sr-only">{t('yourName')}</label>
          <input id={`${id}-name`} className={`${field} h-10 shrink-0`} value={name} onChange={e => setName(e.target.value)} placeholder={t('yourName')} autoComplete="name" required pattern=".*\S.*" maxLength={100} />
          <label htmlFor={`${id}-message`} className="sr-only">{t('yourMessage')}</label>
          <textarea id={`${id}-message`} className={`${field} min-h-0 flex-1 resize-none py-2 leading-snug`} value={message} onChange={e => setMessage(e.target.value)} placeholder={t('yourMessage')} required maxLength={1500} />
          <div className="flex shrink-0 items-center gap-3">
            <button type="submit" className={`h-10 shrink-0 cursor-pointer rounded-full bg-[#d25d5f] px-5 text-[0.95rem] font-semibold text-white transition-colors hover:bg-[#c25052] ${FOCUS}`}>{t('send')}</button>
            <p className="min-w-0 select-text text-[0.8125rem] leading-snug text-white/60">
              {t('sendNote')}<br /><span className="break-all">{CONTACT_EMAIL}</span>
            </p>
          </div>
        </form>
      </FaceBody>
    </>
  );
}
