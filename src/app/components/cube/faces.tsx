import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FileText } from 'lucide-react';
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
  const { openFrom } = useProjectZoom();
  const { language } = useLanguage();
  const text = faceText(PROJECT_FACES.find(item => item.id === face)!, language);
  return (
    <>
      <FaceHeader face={face} {...text} />
      {projects.map(project => (
        <ProjectSticker key={project.id} project={project} onOpen={tile => openFrom(tile, project.accent_color || project.background_color || '#1c1c1c', project.path)} />
      ))}
    </>
  );
}

/** Everything below the header row. */
function FaceBody({ children }: { children: ReactNode }) {
  return <div className={`${DARK_STICKER} min-h-0 min-w-0 p-[calc(var(--cell)*0.14)]`} style={{ gridColumn: '1 / -1', gridRow: '2 / -1' }}>{children}</div>;
}

/** Logos of the networks, drawn in the color of the text. */
const LOGOS = {
  linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z',
  behance: 'M16.969 16.927a2.561 2.561 0 0 0 1.901.677 2.501 2.501 0 0 0 1.531-.475c.362-.235.636-.584.779-.99h2.585a5.091 5.091 0 0 1-1.9 2.896 5.292 5.292 0 0 1-3.091.88 5.839 5.839 0 0 1-2.284-.433 4.871 4.871 0 0 1-1.723-1.211 5.657 5.657 0 0 1-1.08-1.874 7.057 7.057 0 0 1-.383-2.393c-.005-.8.129-1.595.396-2.349a5.313 5.313 0 0 1 5.088-3.604 4.87 4.87 0 0 1 2.376.563c.661.362 1.231.87 1.668 1.485a6.2 6.2 0 0 1 .943 2.133c.194.821.263 1.666.205 2.508h-7.699c-.063.79.184 1.574.688 2.187ZM6.947 4.084a8.065 8.065 0 0 1 1.928.198 4.29 4.29 0 0 1 1.49.638c.418.303.748.711.958 1.182.241.579.357 1.203.341 1.83a3.506 3.506 0 0 1-.506 1.961 3.726 3.726 0 0 1-1.503 1.287 3.588 3.588 0 0 1 2.027 1.437c.464.747.697 1.615.67 2.494a4.593 4.593 0 0 1-.423 2.032 3.945 3.945 0 0 1-1.163 1.413 5.114 5.114 0 0 1-1.683.807 7.135 7.135 0 0 1-1.928.259H0V4.084h6.947Zm-.235 12.9c.308.004.616-.029.916-.099a2.18 2.18 0 0 0 .766-.332c.228-.158.411-.371.534-.619.142-.317.208-.663.191-1.009a2.08 2.08 0 0 0-.642-1.715 2.618 2.618 0 0 0-1.696-.505h-3.54v4.279h3.471Zm13.635-5.967a2.13 2.13 0 0 0-1.654-.619 2.336 2.336 0 0 0-1.163.259 2.474 2.474 0 0 0-.738.62 2.359 2.359 0 0 0-.396.792c-.074.239-.12.485-.137.734h4.769a3.239 3.239 0 0 0-.679-1.785l-.002-.001Zm-13.813-.648a2.254 2.254 0 0 0 1.423-.433c.399-.355.607-.88.56-1.413a1.916 1.916 0 0 0-.178-.891 1.298 1.298 0 0 0-.495-.533 1.851 1.851 0 0 0-.711-.274 3.966 3.966 0 0 0-.835-.073H3.241v3.631h3.293v-.014ZM21.62 5.122h-5.976v1.527h5.976V5.122Z',
};

const Logo = ({ name }: { name: keyof typeof LOGOS }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={LOGOS[name]} /></svg>
);

export function AboutFace({ intro }: { intro: HomeIntro }) {
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const links = [
    { label: localized(intro, 'resume_label', language) || t('resume'), color: intro.resume_color, icon: <FileText strokeWidth={1.5} aria-hidden="true" />, onClick: () => navigate('/about') },
    { label: 'LinkedIn', color: '#0a66c2', icon: <Logo name="linkedin" />, href: 'https://www.linkedin.com/in/jharolozano/' },
    { label: 'Behance', color: '#1769ff', icon: <Logo name="behance" />, href: 'https://www.behance.net/haroknow' },
  ];
  const linkClass = `${STICKER} group min-w-0 cursor-pointer font-semibold [container-type:size] ${BODY_TEXT} ${FOCUS}`;
  return (
    <>
      <FaceHeader face="about" title={intro.name || 'Jesús Haro'} tagline={localized(intro, 'role', language)} />
      <div className="flex min-h-0 min-w-0 flex-col gap-[var(--gap)] bg-[#1c1c1c]" style={{ gridColumn: '1 / -1', gridRow: '2 / -1' }}>
        <p className={`${DARK_STICKER} ${BODY_TEXT} min-h-0 flex-1 overflow-hidden p-[calc(var(--cell)*0.14)] text-white/75`}>
          {localized(intro, 'about_text', language)}
        </p>
        {/* A row of stickers on large cubes; shorter on small ones, where the text needs the room. */}
        <div className="grid shrink-0 grid-cols-3 gap-[var(--gap)]" style={{ height: 'clamp(44px, calc(var(--cell) * 1.4 - 75px), var(--cell))' }}>
          {links.map(({ label, color, icon, href, onClick }) => {
            const style = { backgroundColor: color, color: readableTextColor(color) };
            // The logo goes over the name, or beside it when the sticker is short.
            const content = (
              <span className="flex h-full w-full items-center justify-center gap-1.5 px-1 [@container(min-height:84px)]:flex-col [@container(min-height:84px)]:gap-[calc(var(--cell)*0.08)]">
                <span className="shrink-0 transition-transform duration-300 ease-out group-hover:scale-[1.08] motion-reduce:transition-none [&_svg]:size-4 [@container(min-height:84px)]:[&_svg]:size-[calc(var(--cell)*0.28)]">{icon}</span>
                <span className="min-w-0 max-w-full truncate leading-[1.2]">{label}</span>
              </span>
            );
            return href
              ? <a key={label} href={href} target="_blank" rel="noreferrer" draggable={false} className={linkClass} style={style}>{content}</a>
              : <button key="resume" type="button" onClick={onClick} className={linkClass} style={style}>{content}</button>;
          })}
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
