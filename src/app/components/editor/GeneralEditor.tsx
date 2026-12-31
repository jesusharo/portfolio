import { useEffect, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { getSiteSettings, updateSiteSettings, uploadImage, type HomeIntro } from '../../lib/api';
import { applyFavicon } from '../../lib/favicon';
import { Switch } from '../ui/switch';
import { useNetworkState } from '../../context/NetworkStateContext';

export default function GeneralEditor() {
  const { bumpDataVersion } = useNetworkState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [faviconUrl, setFaviconUrl] = useState('');
  const [caseStudiesVisible, setCaseStudiesVisible] = useState(true);
  const [agentVisible, setAgentVisible] = useState(true);
  const [projectsGridColumns, setProjectsGridColumns] = useState(4);
  const [caseStudiesGridColumns, setCaseStudiesGridColumns] = useState(4);
  const [homeIntro, setHomeIntro] = useState<HomeIntro | null>(null);
  const [introLanguage, setIntroLanguage] = useState<'en' | 'es'>('en');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getSiteSettings()
      .then(settings => {
        setFaviconUrl(settings.favicon_url || '');
        setCaseStudiesVisible(settings.case_studies_visible !== false);
        setAgentVisible(settings.agent_visible !== false);
        setProjectsGridColumns(settings.projects_grid_columns ?? 4);
        setCaseStudiesGridColumns(settings.case_studies_grid_columns ?? 4);
        setHomeIntro(settings.home_intro);
      })
      .catch(() => setError('Could not load site settings.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleFile(file: File | null | undefined) {
    if (!file || !file.type.startsWith('image/')) {
      setError('Choose a supported image file.');
      return;
    }

    setUploading(true);
    setError('');
    setSaved(false);
    try {
      const result = await uploadImage(file);
      setFaviconUrl(result.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function updateIntro(patch: Partial<HomeIntro>) {
    setHomeIntro(current => current && { ...current, ...patch });
    setSaved(false);
  }

  async function save() {
    // Never save over the live settings with values that failed to load.
    if (!homeIntro) return;
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const result = await updateSiteSettings({
        favicon_url: faviconUrl,
        case_studies_visible: caseStudiesVisible,
        agent_visible: agentVisible,
        projects_grid_columns: projectsGridColumns,
        case_studies_grid_columns: caseStudiesGridColumns,
        home_intro: homeIntro,
      });
      setFaviconUrl(result.favicon_url);
      setCaseStudiesVisible(result.case_studies_visible);
      setAgentVisible(result.agent_visible);
      setProjectsGridColumns(result.projects_grid_columns);
      setCaseStudiesGridColumns(result.case_studies_grid_columns);
      setHomeIntro(result.home_intro);
      applyFavicon(result.favicon_url);
      bumpDataVersion();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save favicon.');
    } finally {
      setSaving(false);
    }
  }

  const languageSwitch = (
    <div className="mt-4 flex w-fit rounded-[7px] border border-white/10 bg-white/[0.03] p-0.5">
      {(['en', 'es'] as const).map(lang => (
        <button
          key={lang}
          type="button"
          aria-pressed={introLanguage === lang}
          onClick={() => setIntroLanguage(lang)}
          className={`rounded-[5px] px-2 py-1 text-[0.7rem] ${introLanguage === lang ? 'bg-white/15 text-white' : 'text-white/45 hover:text-white'}`}
        >
          {lang === 'en' ? 'English' : 'Español'}
        </button>
      ))}
    </div>
  );
  const inputClass = 'mt-1 w-full rounded-[10px] border border-white/10 bg-white/5 px-3 py-2 text-[0.85rem] text-white/85 outline-none focus:border-white/30';

  if (loading) return (
    <div className="flex items-center justify-center h-full text-white/30 text-[0.85rem] font-['Source_Sans_3',sans-serif]">
      Loading…
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4">
        <p className="text-white/40 text-[0.8rem] font-['Source_Sans_3',sans-serif] mb-5">
          General site settings that apply across your portfolio.
        </p>

        <section className="rounded-[12px] border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 text-white/75 text-[0.9rem] font-semibold font-['Source_Sans_3',sans-serif]">
            <ImageIcon size={16} strokeWidth={1.5} />
            Site favicon
          </div>
          <p className="mt-1.5 text-white/35 text-[0.75rem] leading-relaxed font-['Source_Sans_3',sans-serif]">
            This icon appears in the browser tab and bookmarks.
          </p>

          <div className="mt-5 flex items-center gap-4">
            <div className="size-16 shrink-0 rounded-[12px] border border-white/10 bg-white/[0.06] flex items-center justify-center overflow-hidden">
              <img
                src={faviconUrl || '/favicon.png'}
                alt="Favicon preview"
                className="size-10 object-contain"
              />
            </div>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-2 rounded-[8px] border border-white/15 px-3 py-2 text-[0.8rem] text-white/65 hover:border-white/30 hover:text-white transition-colors disabled:opacity-50 font-['Source_Sans_3',sans-serif]"
              >
                {uploading
                  ? <Loader2 size={14} className="animate-spin" />
                  : <Upload size={14} strokeWidth={1.5} />
                }
                {uploading ? 'Uploading…' : 'Choose image'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
                className="hidden"
                onChange={event => handleFile(event.target.files?.[0])}
              />
              <p className="mt-2 text-white/25 text-[0.7rem] font-['Source_Sans_3',sans-serif]">
                PNG, JPG, GIF, WebP or AVIF · max 8 MB
              </p>
            </div>
          </div>

          {faviconUrl && (
            <button
              type="button"
              onClick={() => { setFaviconUrl(''); setSaved(false); setError(''); }}
              className="mt-4 flex items-center gap-1.5 text-[0.75rem] text-white/35 hover:text-red-300 transition-colors font-['Source_Sans_3',sans-serif]"
            >
              <Trash2 size={13} strokeWidth={1.5} />
              Restore default favicon
            </button>
          )}
        </section>

        {homeIntro && (
          <section className="mt-4 rounded-[12px] border border-white/10 bg-white/[0.02] p-4">
            <label className="flex items-center justify-between gap-4 text-white/75 text-[0.9rem] font-semibold">
              <span>Home presentation</span>
              <Switch
                checked={homeIntro.visible}
                onCheckedChange={visible => updateIntro({ visible })}
                aria-label="Show the home presentation"
                className="data-[state=checked]:bg-[#d25d5f] data-[state=unchecked]:bg-white/15"
              />
            </label>
            {languageSwitch}
            {([
              ['name', 'Name'],
              [introLanguage === 'es' ? 'role_es' : 'role', 'Role'],
              [introLanguage === 'es' ? 'tagline_es' : 'tagline', 'Tagline'],
              [introLanguage === 'es' ? 'title_es' : 'title', 'Title'],
            ] as const).map(([field, label]) => (
              <label key={label} className="mt-3 block text-[0.75rem] font-normal text-white/50">
                {label}
                <input
                  value={homeIntro[field]}
                  maxLength={200}
                  onChange={event => updateIntro({ [field]: event.target.value })}
                  className={inputClass}
                />
              </label>
            ))}
          </section>
        )}

        {homeIntro && (
          <section className="mt-4 rounded-[12px] border border-white/10 bg-white/[0.02] p-4">
            <div className="text-white/75 text-[0.9rem] font-semibold">About face of the cube</div>
            <p className="mt-1.5 text-white/35 text-[0.75rem] leading-relaxed">
              The text and the resume square, in version B of the home.
            </p>
            {languageSwitch}
            <label className="mt-3 block text-[0.75rem] font-normal text-white/50">
              About text
              <textarea
                rows={5}
                value={homeIntro[introLanguage === 'es' ? 'about_text_es' : 'about_text'] ?? ''}
                maxLength={400}
                onChange={event => updateIntro({ [introLanguage === 'es' ? 'about_text_es' : 'about_text']: event.target.value })}
                className={`${inputClass} resize-none leading-snug`}
              />
            </label>
            <label className="mt-3 block text-[0.75rem] font-normal text-white/50">
              Resume square: text
              <input
                value={homeIntro[introLanguage === 'es' ? 'resume_label_es' : 'resume_label'] ?? ''}
                maxLength={40}
                onChange={event => updateIntro({ [introLanguage === 'es' ? 'resume_label_es' : 'resume_label']: event.target.value })}
                className={inputClass}
              />
            </label>
            <div className="mt-3 text-[0.75rem] font-normal text-white/50">
              Resume square: background
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Choose the background of the resume square"
                  value={/^#[0-9a-f]{6}$/i.test(homeIntro.resume_color) ? homeIntro.resume_color : '#f1ece2'}
                  onChange={event => updateIntro({ resume_color: event.target.value })}
                  className="h-9 w-9 shrink-0 cursor-pointer rounded-[8px] border border-white/10 bg-transparent p-0.5"
                />
                <input
                  aria-label="Background of the resume square, as a hex color"
                  value={homeIntro.resume_color ?? ''}
                  maxLength={7}
                  onChange={event => updateIntro({ resume_color: event.target.value })}
                  className={`${inputClass} !mt-0 min-w-0 flex-1`}
                />
              </div>
              <p className="mt-1.5 text-[0.7rem] text-white/35">The text turns dark or white by itself, so that it can always be read.</p>
            </div>
          </section>
        )}

        <section className="mt-4 rounded-[12px] border border-white/10 bg-white/[0.02] p-4">
          <div className="text-white/75 text-[0.9rem] font-semibold font-['Source_Sans_3',sans-serif]">
            Public sections
          </div>
          <p className="mt-1.5 text-white/35 text-[0.75rem] leading-relaxed font-['Source_Sans_3',sans-serif]">
            Choose what visitors can see. Hidden case studies leave the home and cannot be opened by link.
          </p>

          <div className="mt-4 flex flex-col gap-3">
            <label className="flex items-center justify-between gap-4 text-[0.82rem] text-white/60 font-['Source_Sans_3',sans-serif]">
              <span>Case Studies</span>
              <Switch
                checked={caseStudiesVisible}
                onCheckedChange={checked => { setCaseStudiesVisible(checked); setSaved(false); }}
                aria-label="Show Case Studies on the home page"
                className="data-[state=checked]:bg-[#d25d5f] data-[state=unchecked]:bg-white/15"
              />
            </label>
            <label className="flex items-center justify-between gap-4 text-[0.82rem] text-white/60 font-['Source_Sans_3',sans-serif]">
              <span>Agent IA</span>
              <Switch
                checked={agentVisible}
                onCheckedChange={checked => { setAgentVisible(checked); setSaved(false); }}
                aria-label="Show AI Agent page"
                className="data-[state=checked]:bg-[#d25d5f] data-[state=unchecked]:bg-white/15"
              />
            </label>
          </div>
        </section>

        {error && (
          <p className="mt-3 text-[0.75rem] text-red-300 font-['Source_Sans_3',sans-serif]">
            {error}
          </p>
        )}
      </div>

      <div className="p-4 border-t border-white/10 shrink-0">
        <button
          onClick={save}
          disabled={saving || uploading || !homeIntro}
          className="w-full py-3 rounded-[32px] bg-[#d25d5f] text-white text-[0.9rem] font-semibold font-['Source_Sans_3',sans-serif] hover:bg-[#c25052] transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving…' : saved ? <><Check size={15} className="inline mr-1" /> Saved</> : 'Save changes'}
        </button>
      </div>
    </div>
  );
}