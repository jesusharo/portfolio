import { useEffect, useLayoutEffect, useState, useRef, type CSSProperties, type ReactNode } from 'react';
import { useParams, useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, Plus, AlignLeft, Image as ImageIcon, X, LayoutGrid, GalleryHorizontal, SeparatorHorizontal, GripVertical, Globe, ListChecks, ChartNoAxesColumn, Lightbulb } from 'lucide-react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor,
  useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSiteVisibility } from '../hooks/useSiteVisibility';
import { useContentGuide } from '../hooks/useContentGuide';
import { useNetworkState } from '../context/NetworkStateContext';
import { useProjectZoom } from '../context/ProjectZoomContext';
import { getProjects, getEditorProjects, getReviewProject, updateProject } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import CasePager from './CasePager';
import RichTextEditor from './editor/RichTextEditor';
import ImageDropZone from './editor/ImageDropZone';
import ImageGridBlock, {
  type GridColumnCount,
  type GridImageItem,
  type GridRow,
} from './editor/ImageGridBlock';
import CarouselBlock, { type CarouselImageItem, type CarouselVisibleCount } from './editor/CarouselBlock';
import ImageLightbox from './ImageLightbox';
import HeroParallax from './HeroParallax';
import ProgressiveImage from './ProgressiveImage';
import WebsitePreview from './WebsitePreview';
import {
  CalloutBlock, CalloutBlockEditor, ItemsBlock, ItemsBlockEditor, createItem, type BlockItem,
} from './blocks/CaseBlocks';

type Mode = 'projects' | 'cases';
type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

interface ContentBlock {
  id: string;
  type: 'richtext' | 'image' | 'imagegrid' | 'carousel' | 'sitepreview' | 'divider' | 'facts' | 'metrics' | 'callout';
  // richtext
  html?: string;
  html_es?: string;
  // image (single)
  url?: string;
  caption?: string;
  caption_es?: string;
  // imagegrid & carousel
  images?: GridImageItem[];
  columns?: GridColumnCount;
  rows?: GridRow[];
  visible_count?: CarouselVisibleCount;
  // facts & metrics
  items?: BlockItem[];
  // callout
  text?: string;
  text_es?: string;
}

interface Project {
  id: string;
  name: string;
  subtitle?: string;
  subtitle_es?: string;
  background_color: string;
  accent_color: string;
  text_color?: string;
  description: string;
  description_es?: string;
  description_alignment?: 'left' | 'center' | 'right' | 'justify';
  hero_image: string;
  hero_foreground_image?: string;
  content_blocks: ContentBlock[] | string;
}

function parseBlocks(raw: ContentBlock[] | string | undefined): ContentBlock[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try { return JSON.parse(raw as string); } catch { return []; }
}

// ─── Add-block button ────────────────────────────────────────────────────────

type BlockType = ContentBlock['type'];

const BLOCK_OPTIONS: { type: BlockType; label: string; Icon: React.ElementType }[] = [
  { type: 'richtext',   label: 'Text',       Icon: AlignLeft },
  { type: 'image',      label: 'Image',      Icon: ImageIcon },
  { type: 'imagegrid',  label: 'Grid',       Icon: LayoutGrid },
  { type: 'carousel',   label: 'Carousel',   Icon: GalleryHorizontal },
  { type: 'sitepreview', label: 'Website preview', Icon: Globe },
  { type: 'divider',    label: 'Divider',    Icon: SeparatorHorizontal },
  { type: 'facts',      label: 'Project facts', Icon: ListChecks },
  { type: 'metrics',    label: 'Results',    Icon: ChartNoAxesColumn },
  { type: 'callout',    label: 'Key idea',   Icon: Lightbulb },
];

// Everything starts on the same left line as the home (--guide), where the background lights are centered.
// Text, dividers and media share one column width.
const PAGE_GUTTER = 'pl-[var(--guide)] pr-5 md:pr-12';
const CONTENT_WIDTH = 'w-full max-w-[960px]';

function newBlockId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/** Starting outline for an empty case study. Empty facts and results stay hidden. */
function caseStudyOutline(): ContentBlock[] {
  const section = (title: string, title_es: string): ContentBlock => ({
    id: newBlockId(), type: 'richtext', html: `<h2>${title}</h2><p></p>`, html_es: `<h2>${title_es}</h2><p></p>`,
  });
  return [
    { id: newBlockId(), type: 'facts', items: [
      createItem('Role', 'Rol'), createItem('Company', 'Empresa'), createItem('Period', 'Periodo'), createItem('Scope', 'Alcance'),
    ] },
    section('The problem', 'El problema'),
    { id: newBlockId(), type: 'callout', text: '', text_es: '' },
    section('The solution', 'La solución'),
    { id: newBlockId(), type: 'image' },
    section('Results', 'Resultados'),
    { id: newBlockId(), type: 'metrics', items: [createItem(), createItem()] },
  ];
}

function AddBlockButton({ onAdd }: { onAdd: (type: BlockType) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative flex items-center justify-center py-3 group/add">
      {/* Divider line */}
      <div className="absolute inset-x-0 top-1/2 h-px bg-white/0 group-hover/add:bg-white/12 transition-colors pointer-events-none" />
      {/* + pill */}
      <button
        onClick={() => setMenuOpen(o => !o)}
        className="relative z-10 flex items-center justify-center size-7 rounded-full border border-white/0 group-hover/add:border-white/25 bg-transparent group-hover/add:bg-[rgba(28,28,28,0.85)] text-white/0 group-hover/add:text-white/50 hover:!border-white/50 hover:!text-white hover:!bg-[rgba(28,28,28,0.98)] transition-all duration-150 backdrop-blur-sm"
      >
        <Plus size={14} strokeWidth={2} />
      </button>

      {/* Dropdown — 2×2 grid of block types */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute top-full left-1/2 -translate-x-1/2 mt-1 z-30 grid grid-cols-2 gap-1 bg-[rgba(14,14,14,0.98)] border border-white/15 rounded-xl p-1.5 shadow-2xl"
            >
              {BLOCK_OPTIONS.map(({ type, label, Icon }, i) => (
                <button
                  key={type}
                  onClick={() => { onAdd(type); setMenuOpen(false); }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-[8px] hover:bg-white/10 text-white/60 hover:text-white text-[0.8rem] transition-colors whitespace-nowrap ${
                    i === BLOCK_OPTIONS.length - 1 && BLOCK_OPTIONS.length % 2 !== 0
                      ? 'col-span-2 justify-center'
                      : ''
                  }`}
                  style={{ fontFamily: "'Source Sans 3', sans-serif" }}
                >
                  <Icon size={13} strokeWidth={1.5} /> {label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function SortableContentSection({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.55 : 1,
      }}
      className={`relative group/block mb-1 ${className} ${isDragging ? 'z-20' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label="Reorder section"
        title="Drag to reorder section"
        className="absolute -left-7 top-2 z-20 flex size-6 touch-none cursor-grab items-center justify-center rounded-[6px] text-white/35 opacity-60 transition-colors hover:bg-white/10 hover:text-white/80 focus-visible:bg-white/10 focus-visible:text-white active:cursor-grabbing md:opacity-0 md:group-hover/block:opacity-100"
      >
        <GripVertical size={15} strokeWidth={1.7} />
      </button>
      {children}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ProjectDetail({ mode, reviewMode = false }: { mode: Mode; reviewMode?: boolean }) {
  const { id, token } = useParams<{ id: string; token: string }>();
  const navigate = useNavigate();
  const { closeTo } = useProjectZoom();
  const {
    setNetworkState,
    setPageBackground,
    setDetailTextColor,
    editorMode,
    editorAuthed,
    bumpDataVersion,
    dataVersion,
    saveRequestVersion,
  } = useNetworkState();
  const [items, setItems] = useState<Project[]>([]);
  const [originalItems, setOriginalItems] = useState<Project[]>([]);
  const [loadedItemsSource, setLoadedItemsSource] = useState<'public' | 'editor' | 'review' | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const { language, t } = useLanguage();
  const { projects_grid_columns } = useSiteVisibility();
  const guide = useContentGuide(projects_grid_columns);

  const apiType = mode === 'projects' ? 'ui_project' : 'case_study';
  const detailPath = mode === 'projects' ? '/projects' : '/cases';
  const listPath = '/';
  const canEdit = editorMode && !reviewMode;

  // Authenticated editors can resolve hidden project details even before the
  // inline edit UI has finished activating. Public visitors still use the
  // filtered public collection.
  // Guard against non-array responses (e.g. 401 error JSON) to prevent render crashes.
  useEffect(() => {
    let cancelled = false;
    const source = reviewMode ? 'review' : editorAuthed ? 'editor' : 'public';
    setLoadedItemsSource(null);

    const request = reviewMode
      ? getReviewProject(token || '').then(project => project ? [project] : [])
      : editorAuthed
        ? getEditorProjects(apiType)
        : getProjects(apiType);
    request
      .then(data => {
        if (cancelled) return;
        const next = Array.isArray(data) ? data as Project[] : [];
        setOriginalItems(next);
        setItems(next);
        setLoadedItemsSource(source);
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
        setLoadedItemsSource(source);
      });

    return () => {
      cancelled = true;
    };
  }, [apiType, editorAuthed, dataVersion, reviewMode, token]);

  const localized = (english?: string, spanish?: string) =>
    language === 'es' ? (spanish?.trim() ? spanish : english || '') : (english?.trim() ? english : spanish || '');

  const currentIndex = reviewMode ? (items.length ? 0 : -1) : items.findIndex(p => p.id === id);
  const item = items[currentIndex] ?? null;
  const prevItem = currentIndex > 0 ? items[currentIndex - 1] : null;
  const nextItem = currentIndex < items.length - 1 ? items[currentIndex + 1] : null;

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    const touch = event.changedTouches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 55 || Math.abs(deltaX) <= Math.abs(deltaY)) return;

    if (deltaX < 0 && nextItem) {
      navigate(`${detailPath}/${nextItem.id}`);
    } else if (deltaX > 0 && prevItem) {
      navigate(`${detailPath}/${prevItem.id}`);
    }
  }

  // ── Inline content editing state ──────────────────────────────────────────
  const [contentBlocks, setContentBlocks] = useState<ContentBlock[]>([]);
  const [blockLanguages, setBlockLanguages] = useState<Record<string, 'en' | 'es'>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blockSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // Keep a ref to contentBlocks so the flush-save effect always has the latest value
  const contentBlocksRef = useRef<ContentBlock[]>([]);
  const initializedItemIdRef = useRef<string | null>(null);
  useEffect(() => { contentBlocksRef.current = contentBlocks; }, [contentBlocks]);
  // Track previous saveRequestVersion so we only act on new increments
  const prevSaveReqRef = useRef(saveRequestVersion);

  // Editors keep unsaved blocks across refetches. Read-only visitors must
  // refresh blocks when the selected language replaces the project payload.
  useEffect(() => {
    if (!item) return;
    const itemChanged = initializedItemIdRef.current !== item.id;
    if (editorAuthed && !itemChanged) return;
    initializedItemIdRef.current = item.id;
    setContentBlocks(parseBlocks(item.content_blocks));
    setSaveStatus('idle');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, [item?.id, item?.content_blocks, language, editorAuthed]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, []);

  // Flush pending save immediately when "Save changes" is clicked in Root
  useEffect(() => {
    if (saveRequestVersion === prevSaveReqRef.current) return;
    prevSaveReqRef.current = saveRequestVersion;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    // Always flush so changes made right before "Save changes" are not lost
    doSave(contentBlocksRef.current);
  }, [saveRequestVersion]);

  function scheduleAutoSave(blocks: ContentBlock[]) {
    setSaveStatus('unsaved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => doSave(blocks), 1500);
  }

  async function doSave(blocks: ContentBlock[]) {
    if (!item || reviewMode) return;
    setSaveStatus('saving');
    try {
      await updateProject(item.id, { content_blocks: blocks });
      setSaveStatus('saved');
      bumpDataVersion();
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch {
      setSaveStatus('error');
    }
  }

  function insertBlock(type: BlockType, atIndex: number) {
    const blockId = newBlockId();
    let newBlock: ContentBlock = { id: blockId, type };
    if (type === 'imagegrid') {
      newBlock = {
        ...newBlock,
        images: [],
        columns: 2,
        rows: [{ id: `${blockId}-row-1`, columns: 2, images: [] }],
      };
    }
    if (type === 'carousel')  newBlock = { ...newBlock, images: [], visible_count: 3 };
    if (type === 'facts' || type === 'metrics') newBlock = { ...newBlock, items: [createItem()] };
    const next = [
      ...contentBlocks.slice(0, atIndex),
      newBlock,
      ...contentBlocks.slice(atIndex),
    ];
    setContentBlocks(next);
    scheduleAutoSave(next);
  }

  function addCaseStudyOutline() {
    const next = caseStudyOutline();
    setContentBlocks(next);
    scheduleAutoSave(next);
  }

  function removeBlock(blockId: string) {
    const next = contentBlocks.filter(b => b.id !== blockId);
    setContentBlocks(next);
    scheduleAutoSave(next);
  }

  function updateBlock(blockId: string, data: Partial<ContentBlock>) {
    const next = contentBlocks.map(b => b.id === blockId ? { ...b, ...data } : b);
    setContentBlocks(next);
    scheduleAutoSave(next);
  }

  function localizeBlock(block: ContentBlock): ContentBlock {
    const localizedBlock = { ...block, html: localized(block.html, block.html_es), caption: localized(block.caption, block.caption_es) };
    if (block.type === 'callout') localizedBlock.text = localized(block.text, block.text_es);
    if (localizedBlock.items) localizedBlock.items = localizedBlock.items.map(item => ({
      ...item,
      label: localized(item.label, item.label_es),
      value: localized(item.value, item.value_es),
    }));
    if (localizedBlock.images) localizedBlock.images = localizedBlock.images.map(image => ({
      ...image,
      caption: localized(image.caption, (image as GridImageItem & { caption_es?: string }).caption_es),
    }));
    if (localizedBlock.rows) localizedBlock.rows = localizedBlock.rows.map(row => ({
      ...row,
      images: row.images.map(image => ({
        ...image,
        caption: localized(image.caption, (image as GridImageItem & { caption_es?: string }).caption_es),
      })),
    }));
    return localizedBlock;
  }

  function handleBlockDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const from = contentBlocks.findIndex(block => block.id === active.id);
    const to = contentBlocks.findIndex(block => block.id === over.id);
    if (from < 0 || to < 0) return;

    const next = arrayMove(contentBlocks, from, to);
    setContentBlocks(next);
    scheduleAutoSave(next);
  }

  // ── Background / keyboard shortcuts ──────────────────────────────────────
  useLayoutEffect(() => {
    setNetworkState('conversation');
    if (item) {
      setPageBackground(item.accent_color || item.background_color);
      setDetailTextColor(/^#[0-9a-f]{6}$/i.test(item.text_color || '') ? item.text_color! : '#ffffff');
    }
    return () => {
      setNetworkState('idle');
      setDetailTextColor(null);
    };
  }, [item?.accent_color, item?.background_color, item?.text_color]);

  useEffect(() => {
    const expectedSource = reviewMode ? 'review' : editorAuthed ? 'editor' : 'public';
    if (loadedItemsSource === expectedSource && !item) {
      navigate(reviewMode ? '/' : listPath, { replace: true });
    }
  }, [editorAuthed, item, loadedItemsSource, listPath, navigate, reviewMode]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Image previews own the arrow keys; do not navigate between projects
      // while a grid, carousel, or standalone image is open.
      if (document.querySelector('[data-image-lightbox="true"]')) return;

      // Don't hijack keyboard shortcuts when focus is inside an editable element
      // (inputs, textareas, Tiptap contenteditable, etc.)
      const el = document.activeElement as HTMLElement | null;
      if (!el) return;
      const tag = el.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || el.contentEditable === 'true') return;

      if (reviewMode) return;
      if (e.key === 'Escape') closeTo(listPath);
      if (e.key === 'ArrowLeft' && prevItem) navigate(`${detailPath}/${prevItem.id}`);
      if (e.key === 'ArrowRight' && nextItem) navigate(`${detailPath}/${nextItem.id}`);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [prevItem, nextItem, navigate, closeTo, listPath, detailPath, reviewMode]);

  // Show the project name in the sticky bar only after the page title leaves the screen.
  const titleRef = useRef<HTMLDivElement>(null);
  const [titleVisible, setTitleVisible] = useState(true);
  useEffect(() => {
    if (!titleRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setTitleVisible(entry.isIntersecting),
      { rootMargin: '-60px 0px 0px 0px' },
    );
    observer.observe(titleRef.current);
    return () => observer.disconnect();
  }, [item?.id]);

  if (!item) return null;

  const description = localized(item.description, (item as Project & { description_es?: string }).description_es);
  const paragraphs = description.split('\n\n').filter(Boolean);
  const accentColor = item.accent_color || item.background_color || '#1c1c1c';
  const textColor = /^#[0-9a-f]{6}$/i.test(item.text_color || '') ? item.text_color! : '#ffffff';
  // Text follows the left guide line, so older centered or right-aligned descriptions read as left.
  const descriptionAlignment = item.description_alignment === 'justify' ? 'justify' : 'left';
  const subtitle = localized(item.subtitle, item.subtitle_es).trim();
  const projectBodyStyle = {
    fontFamily: "'Source Sans 3', sans-serif",
    fontSize: '1.0625rem',
    fontWeight: 400,
    lineHeight: 1.6,
    '--project-text-color': textColor,
  } as CSSProperties;

  return (
    <div
      className="guide-aligned absolute inset-0 overflow-y-auto"
      style={{ '--guide': `${guide.left}px` } as CSSProperties}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >

        {/* ── Sticky header ─────────────────────────────────────────────── */}
        <motion.div
          className={`sticky top-0 relative flex min-h-[76px] items-center gap-3 py-5 ${PAGE_GUTTER}`}
          style={{ zIndex: 20 }}
        >
          <motion.div
            className="pointer-events-none absolute inset-0"
            initial={false}
            animate={{
              background: `linear-gradient(to bottom, ${accentColor} 0%, transparent 100%)`,
            }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            style={{
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
            }}
          />
          <motion.div
            className="pointer-events-none absolute inset-0"
            initial={false}
            animate={{ backgroundColor: accentColor }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            style={{ opacity: 0.5 }}
          />
          <motion.button
            whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
            onClick={() => prevItem ? navigate(`${detailPath}/${prevItem.id}`) : navigate(listPath)}
            className={`relative z-10 size-[36px] items-center justify-center rounded-full border border-white/30 text-white/70 hover:text-white hover:bg-[rgba(255,255,255,0.15)] transition-colors ${reviewMode ? 'hidden' : 'hidden md:flex'}`}
          >
            <ArrowLeft size={20} strokeWidth={1.5} style={{ color: textColor }} />
          </motion.button>

          <div className="relative z-10 min-w-0 max-w-[min(55vw,520px)] md:order-last md:pl-2">
            {/* The page title below is the real heading; this copy appears once it scrolls away. */}
            <p
              aria-hidden="true"
              className={`truncate text-[1.05rem] font-semibold transition-opacity duration-300 ${titleVisible ? 'opacity-0' : 'opacity-100'}`}
              style={{ color: textColor }}
            >
              {item.name}
            </p>
          </div>

          <motion.button
            whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}
            onClick={() => nextItem ? navigate(`${detailPath}/${nextItem.id}`) : navigate(listPath)}
            className={`relative z-10 size-[36px] items-center justify-center rounded-full border border-white/30 text-white/70 hover:text-white hover:bg-[rgba(255,255,255,0.15)] transition-colors ${reviewMode ? 'hidden' : 'hidden md:flex'}`}
          >
            <ArrowRight size={20} strokeWidth={1.5} style={{ color: textColor }} />
          </motion.button>
        </motion.div>

        {/* ── Title ─────────────────────────────────────────────────────── */}
        <header className={`pt-4 md:pt-6 ${PAGE_GUTTER}`} style={{ color: textColor }}>
          <div ref={titleRef} className={CONTENT_WIDTH}>
            <h1 className="text-balance text-[2.3rem] font-bold leading-[1.1] tracking-[-0.015em] md:text-[3rem]">{item.name}</h1>
            {subtitle && (
              <p className="mt-2 text-balance text-[1.1rem] leading-snug opacity-75 md:text-[1.25rem]">{subtitle}</p>
            )}
          </div>
        </header>

        {/* ── Hero image ────────────────────────────────────────────────── */}
        {(item.hero_image || mode === 'projects') && (
        <div className={`pb-6 pt-10 ${PAGE_GUTTER}`}>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            className={`relative ${CONTENT_WIDTH}`}
          >
            {item.hero_image ? (
              <HeroParallax
                background={item.hero_image}
                foreground={item.hero_foreground_image}
                alt={item.name}
              />
            ) : (
              <div
                className="w-full rounded-[12px] overflow-hidden"
                style={{ aspectRatio: '16/10', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                <div className="flex items-center gap-[6px] px-4 py-3 border-b border-white/10">
                  <div className="size-[10px] rounded-full bg-white/20" />
                  <div className="size-[10px] rounded-full bg-white/20" />
                  <div className="size-[10px] rounded-full bg-white/20" />
                  <div className="flex-1 mx-4 h-[20px] rounded-full bg-white/10" />
                </div>
                <div className="flex items-center justify-center h-[calc(100%-41px)]">
                  <span className="text-[4rem] font-bold select-none opacity-30 text-white"
                    style={{ fontFamily: "'Source Sans 3', sans-serif" }}>
                    {item.name[0]}
                  </span>
                </div>
              </div>
            )}
          </motion.div>
        </div>
        )}

        {/* ── Description ───────────────────────────────────────────────── */}
        {paragraphs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className={`py-6 ${PAGE_GUTTER}`}
            style={{ textAlign: descriptionAlignment }}
          >
            {paragraphs.map((p, i) => (
              <p key={i} className={`mb-4 text-[1.15rem] leading-[1.55] opacity-85 last:mb-0 md:text-[1.25rem] ${CONTENT_WIDTH}`}
                style={{ color: textColor }}>
                {p}
              </p>
            ))}
          </motion.div>
        )}

        {/* ── Content blocks ────────────────────────────────────────────── */}
        <div className={`pb-20 pt-4 ${PAGE_GUTTER}`}>
          {canEdit ? (
            /* ── Edit mode ── */
            <>
              <AddBlockButton onAdd={type => insertBlock(type, 0)} />

              {contentBlocks.length === 0 && (
                <p className="text-center text-white/20 text-[0.82rem] py-6 select-none"
                  style={{ fontFamily: "'Source Sans 3', sans-serif" }}>
                  Hover the line above and click + to add content
                </p>
              )}
              {contentBlocks.length === 0 && mode === 'cases' && (
                <button
                  type="button"
                  onClick={addCaseStudyOutline}
                  className="mx-auto flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-[0.85rem] text-white/75 transition-colors hover:border-white/45 hover:text-white"
                >
                  <ListChecks size={14} strokeWidth={1.5} /> Start with the case study outline
                </button>
              )}

              <DndContext
                sensors={blockSensors}
                collisionDetection={closestCenter}
                onDragEnd={handleBlockDragEnd}
              >
                <SortableContext
                  items={contentBlocks.map(block => block.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {contentBlocks.map((block, idx) => (
                    <SortableContentSection key={block.id} id={block.id} className={CONTENT_WIDTH}>

                      {/* Delete button */}
                      <button
                        onClick={() => removeBlock(block.id)}
                        className="absolute top-2 right-2 z-10 size-[22px] flex items-center justify-center rounded-full bg-[rgba(10,10,10,0.7)] border border-white/10 text-white/30 hover:text-[#d25d5f] hover:border-[#d25d5f]/40 hover:bg-[rgba(10,10,10,0.9)] transition-all opacity-0 group-hover/block:opacity-100"
                      >
                        <X size={11} strokeWidth={2} />
                      </button>

                      {/* Block content */}
                      <div className="mb-1">
                        {block.type !== 'divider' && block.type !== 'sitepreview' && (
                          <div className="mb-2 flex justify-end">
                            <div className="flex rounded-[7px] border border-white/10 bg-white/[0.03] p-0.5">
                              {(['en', 'es'] as const).map(lang => (
                                <button key={lang} type="button"
                                  onClick={() => setBlockLanguages(current => ({ ...current, [block.id]: lang }))}
                                  className={`rounded-[5px] px-2 py-1 text-[0.65rem] ${(blockLanguages[block.id] || 'en') === lang ? 'bg-white/15 text-white' : 'text-white/35 hover:text-white'}`}>
                                  {lang === 'en' ? 'English' : 'Español'}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {block.type === 'richtext' && (
                          <RichTextEditor
                            key={`${block.id}-${blockLanguages[block.id] || 'en'}`}
                            content={((blockLanguages[block.id] || 'en') === 'es' ? block.html_es : block.html) || ''}
                            onChange={html => updateBlock(block.id, (blockLanguages[block.id] || 'en') === 'es' ? { html_es: html } : { html })}
                            placeholder="Write something…"
                            leftAligned
                          />
                        )}
                        {(block.type === 'facts' || block.type === 'metrics') && (
                          <ItemsBlockEditor
                            variant={block.type}
                            items={block.items || []}
                            lang={blockLanguages[block.id] || 'en'}
                            onChange={items => updateBlock(block.id, { items })}
                          />
                        )}
                        {block.type === 'callout' && (
                          <CalloutBlockEditor
                            value={((blockLanguages[block.id] || 'en') === 'es' ? block.text_es : block.text) || ''}
                            placeholder={(blockLanguages[block.id] || 'en') === 'es' ? block.text : undefined}
                            onChange={text => updateBlock(block.id, (blockLanguages[block.id] || 'en') === 'es' ? { text_es: text } : { text })}
                          />
                        )}
                        {block.type === 'image' && (
                          <ImageDropZone
                            value={block.url || ''}
                            onChange={url => updateBlock(block.id, { url })}
                            caption={(blockLanguages[block.id] || 'en') === 'es' ? block.caption_es || '' : block.caption || ''}
                            onCaptionChange={caption => updateBlock(block.id, (blockLanguages[block.id] || 'en') === 'es' ? { caption_es: caption } : { caption })}
                          />
                        )}
                        {block.type === 'imagegrid' && (
                          <ImageGridBlock
                            images={(block.images || []).map(image => (blockLanguages[block.id] || 'en') === 'es'
                              ? { ...image, caption: image.caption_es || '' }
                              : image)}
                            columns={block.columns ?? 2}
                            rows={block.rows?.map(row => (blockLanguages[block.id] || 'en') === 'es'
                              ? { ...row, images: row.images.map(image => ({ ...image, caption: image.caption_es || '' })) }
                              : row)}
                            editorMode
                            onChange={(images, columns, rows) => updateBlock(block.id, {
                              images: images.map(image => (blockLanguages[block.id] || 'en') === 'es'
                                ? { ...((block.images || []).find(source => source.id === image.id)), ...image, caption: ((block.images || []).find(source => source.id === image.id)?.caption || ''), caption_es: image.caption }
                                : image),
                              columns,
                              rows: rows.map(row => ({
                                ...row,
                                images: row.images.map(image => (blockLanguages[block.id] || 'en') === 'es'
                                  ? { ...((block.rows || []).flatMap(sourceRow => sourceRow.images).find(source => source.id === image.id)), ...image, caption: ((block.rows || []).flatMap(sourceRow => sourceRow.images).find(source => source.id === image.id)?.caption || ''), caption_es: image.caption }
                                  : image),
                              })),
                            })}
                          />
                        )}
                        {block.type === 'carousel' && (
                          <CarouselBlock
                            images={(block.images || []).map(image => (blockLanguages[block.id] || 'en') === 'es'
                              ? { ...image, caption: image.caption_es || '' }
                              : image) as CarouselImageItem[]}
                            visibleCount={block.visible_count ?? 3}
                            editorMode
                            onChange={images => updateBlock(block.id, { images: images.map(image => (blockLanguages[block.id] || 'en') === 'es'
                              ? { ...((block.images || []).find(source => source.id === image.id)), ...image, caption: ((block.images || []).find(source => source.id === image.id)?.caption || ''), caption_es: image.caption }
                              : image) })}
                            onVisibleCountChange={visible_count => updateBlock(block.id, { visible_count })}
                          />
                        )}
                        {block.type === 'sitepreview' && (
                          <WebsitePreview
                            url={block.url || ''}
                            editorMode
                            language={language}
                            onUrlChange={url => updateBlock(block.id, { url })}
                          />
                        )}
                        {block.type === 'divider' && (
                          <div className="py-5 flex items-center px-2">
                            <div className="flex-1 h-px rounded-full opacity-30" style={{ backgroundColor: textColor }} />
                          </div>
                        )}
                      </div>

                      {/* Add-block button after this block */}
                      <AddBlockButton onAdd={type => insertBlock(type, idx + 1)} />
                    </SortableContentSection>
                  ))}
                </SortableContext>
              </DndContext>
            </>
          ) : (
            /* ── Read-only mode ── */
            <>
              {contentBlocks.map(rawBlock => {
                const block = localizeBlock(rawBlock);
                return (
                <div key={block.id} className={`mb-10 ${CONTENT_WIDTH}`}>
                  {(block.type === 'facts' || block.type === 'metrics') && (
                    <ItemsBlock variant={block.type} items={block.items || []} color={textColor} />
                  )}
                  {block.type === 'callout' && (
                    <CalloutBlock text={block.text || ''} color={textColor} />
                  )}
                  {block.type === 'richtext' && block.html && (
                    <div
                      className="project-rich-text project-body-copy prose prose-invert max-w-none"
                      style={projectBodyStyle}
                      dangerouslySetInnerHTML={{ __html: block.html }}
                    />
                  )}
                  {block.type === 'image' && block.url && (
                    <figure>
                      <ProgressiveImage
                        src={block.url}
                        alt={block.caption || ''}
                        className="cursor-zoom-in rounded-[12px] object-contain"
                        onClick={() => setLightboxImage({ src: block.url!, alt: block.caption || '' })}
                      />
                      {block.caption && (
                        <figcaption
                          className="text-[0.8rem] mt-2 text-center opacity-55"
                          style={{ fontFamily: "'Source Sans 3', sans-serif", color: textColor }}
                        >
                          {block.caption}
                        </figcaption>
                      )}
                    </figure>
                  )}
                  {block.type === 'imagegrid' && (block.images?.length ?? 0) > 0 && (
                    <ImageGridBlock
                      images={block.images || []}
                      columns={block.columns ?? 2}
                      rows={block.rows}
                    />
                  )}
                  {block.type === 'carousel' && (block.images?.length ?? 0) > 0 && (
                    <CarouselBlock
                      images={(block.images || []) as CarouselImageItem[]}
                      visibleCount={block.visible_count ?? 3}
                    />
                  )}
                  {block.type === 'sitepreview' && (
                    <WebsitePreview url={block.url || ''} language={language} />
                  )}
                  {block.type === 'divider' && (
                    <hr className="border-0 border-t my-2 opacity-30" style={{ borderColor: textColor }} />
                  )}
                </div>
                );
              })}
            </>
          )}
        </div>

        {/* ── Case pager, or navigation instructions on projects ─────────── */}
        {mode === 'cases' && !reviewMode ? (
          <div className={`pb-32 md:pb-16 ${PAGE_GUTTER}`}>
            <CasePager
              previous={prevItem}
              next={nextItem}
              position={currentIndex + 1}
              total={items.length}
              color={textColor}
            />
          </div>
        ) : (
          <div
            className={`pb-32 pt-2 text-[0.7rem] uppercase tracking-[0.16em] opacity-45 md:pb-12 ${PAGE_GUTTER}`}
            style={{ fontFamily: "'Source Sans 3', sans-serif", color: textColor }}
          >
             <p className="hidden md:block">{t('nextPrevious')}</p>
             <p className="md:hidden">{t('swipe')}</p>
          </div>
        )}

        {/* ── Auto-save status toast ─────────────────────────────────────── */}
        <AnimatePresence>
          {canEdit && saveStatus !== 'idle' && (
            <motion.div
              key="save-status"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.2 }}
              className="fixed bottom-7 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[rgba(8,8,8,0.88)] backdrop-blur-sm border border-white/10 text-[0.75rem] pointer-events-none"
              style={{ fontFamily: "'Source Sans 3', sans-serif" }}
            >
               {saveStatus === 'unsaved' && <span className="text-white/40">● {t('unsaved')}</span>}
               {saveStatus === 'saving'  && <span className="text-white/50">↑ {t('saving')}</span>}
               {saveStatus === 'saved'   && <span className="text-white/60">✓ {t('saved')}</span>}
               {saveStatus === 'error'   && <span className="text-[#d25d5f]">⚠ {t('saveFailed')}</span>}
            </motion.div>
          )}
        </AnimatePresence>

        {lightboxImage && (
          <ImageLightbox
            src={lightboxImage.src}
            alt={lightboxImage.alt}
            onClose={() => setLightboxImage(null)}
          />
        )}

    </div>
  );
}
