import { useEffect, useState } from 'react';
import { GripVertical, Star, Eye, EyeOff, ChevronRight, Plus, Loader2, LayoutGrid } from 'lucide-react';
import {
  createProject,
  getSiteSettings,
  reorderProjects,
  updateProject,
  updateSiteSettings,
} from '../../lib/api';
import type { SiteSettings } from '../../lib/api';
import { useNetworkState } from '../../context/NetworkStateContext';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, verticalListSortingStrategy, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Project {
  id: string;
  name: string;
  hidden: boolean;
  featured?: boolean;
  background_color: string;
  [key: string]: unknown;
}

interface Props {
  projects: Project[];
  type: 'ui_project' | 'case_study';
  onSelect: (p: Project) => void;
  onListChange: (list: Project[]) => void;
}

function SortableItem({ project, onSelect, onToggleHide, onToggleFeatured }: {
  project: Project;
  onSelect: () => void;
  onToggleHide: () => void;
  onToggleFeatured?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: project.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 py-2.5 px-3 rounded-[12px] bg-white/[0.03] border border-white/[0.06] hover:border-white/15 group transition-colors"
    >
      <button {...attributes} {...listeners} className="text-white/20 hover:text-white/50 cursor-grab active:cursor-grabbing shrink-0">
        <GripVertical size={14} />
      </button>

      {/* Color swatch */}
      <div
        className="size-[28px] rounded-[6px] shrink-0"
        style={{ backgroundColor: project.background_color || '#333' }}
      />

      <span className={`flex-1 text-[0.85rem] font-['Source_Sans_3',sans-serif] truncate ${project.hidden ? 'text-white/30 line-through' : 'text-white/80'}`}>
        {project.name}
      </span>

      {onToggleFeatured && (
        <button
          onClick={onToggleFeatured}
          aria-pressed={Boolean(project.featured)}
          aria-label={`Show ${project.name} on the home page`}
          title={project.featured ? 'Shown on the home page' : 'Show on the home page'}
          className={`shrink-0 transition-colors ${project.featured ? 'text-[#e8b45a]' : 'text-white/20 hover:text-white/60'}`}
        >
          <Star size={14} fill={project.featured ? 'currentColor' : 'none'} />
        </button>
      )}

      <button onClick={onToggleHide} className="text-white/20 hover:text-white/60 transition-colors shrink-0">
        {project.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>

      <button onClick={onSelect} className="text-white/20 hover:text-white/60 transition-colors shrink-0">
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export default function ProjectList({ projects, type, onSelect, onListChange }: Props) {
  const { bumpDataVersion } = useNetworkState();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState('');
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [savingColumns, setSavingColumns] = useState(false);
  const [columnsError, setColumnsError] = useState('');

  const columnsKey = type === 'ui_project'
    ? 'projects_grid_columns'
    : 'case_studies_grid_columns';
  const gridColumns = siteSettings?.[columnsKey] ?? 4;

  useEffect(() => {
    let active = true;
    getSiteSettings()
      .then(settings => {
        if (active) setSiteSettings(settings);
      })
      .catch(() => {
        if (active) setColumnsError('Could not load the grid setting.');
      });
    return () => { active = false; };
  }, [type]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (over && active.id !== over.id) {
      const ids = projects.map(p => p.id);
      const from = ids.indexOf(active.id as string);
      const to = ids.indexOf(over.id as string);
      const reordered = arrayMove(projects, from, to);
      onListChange(reordered);
      await reorderProjects(reordered.map(p => p.id));
    }
  }

  async function handleToggleHide(project: Project) {
    const updated = { ...project, hidden: !project.hidden };
    onListChange(projects.map(p => p.id === project.id ? updated : p));
    await updateProject(project.id, { hidden: !project.hidden });
    bumpDataVersion();
  }

  async function handleToggleFeatured(project: Project) {
    onListChange(projects.map(p => p.id === project.id ? { ...p, featured: !project.featured } : p));
    await updateProject(project.id, { featured: !project.featured });
    bumpDataVersion();
  }

  async function handleColumnsChange(columns: number) {
    if (!siteSettings || columns === gridColumns) return;
    const previous = siteSettings;
    const next = { ...siteSettings, [columnsKey]: columns };
    setSiteSettings(next);
    setSavingColumns(true);
    setColumnsError('');
    try {
      const saved = await updateSiteSettings(next);
      setSiteSettings(saved);
      bumpDataVersion();
    } catch {
      setSiteSettings(previous);
      setColumnsError('Could not save the grid setting.');
    } finally {
      setSavingColumns(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreateError('');
    try {
      const p = await createProject(type, newName.trim());
      setAdding(false);
      setNewName('');
      onListChange([...projects, p]);
      onSelect(p);
    } catch {
      setCreateError('No se pudo crear el proyecto. Intenta de nuevo.');
    }
  }

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="mb-2 flex items-center justify-between gap-3 rounded-[12px] border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
        <div className="flex items-center gap-2 text-[0.8rem] text-white/55 font-['Source_Sans_3',sans-serif]">
          <LayoutGrid size={15} strokeWidth={1.5} />
          <span>Desktop grid</span>
        </div>
        <div className="flex items-center gap-2">
          {savingColumns && <Loader2 size={13} className="animate-spin text-white/35" />}
          <select
            value={gridColumns}
            onChange={event => handleColumnsChange(Number(event.target.value))}
            disabled={!siteSettings || savingColumns}
            className="rounded-[8px] border border-white/15 bg-[#202020] px-2.5 py-1.5 text-[0.78rem] text-white/75 outline-none focus:border-white/35 disabled:opacity-50"
            aria-label={`${type === 'ui_project' ? 'UI Projects' : 'Case Studies'} desktop columns`}
          >
            {[2, 3, 4, 5].map(columns => (
              <option key={columns} value={columns}>{columns} columns</option>
            ))}
          </select>
        </div>
      </div>
      {columnsError && (
        <p className="-mt-1 mb-1 text-[0.72rem] text-red-300 font-['Source_Sans_3',sans-serif]">
          {columnsError}
        </p>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={projects.map(p => p.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-1.5 flex-1 overflow-y-auto pr-1">
            {projects.map(p => (
              <SortableItem
                key={p.id}
                project={p}
                onSelect={() => onSelect(p)}
                onToggleHide={() => handleToggleHide(p)}
                onToggleFeatured={type === 'ui_project' ? () => handleToggleFeatured(p) : undefined}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Add new */}
      {adding ? (
        <div className="flex flex-col gap-1.5 mt-2">
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              autoFocus
              value={newName}
              onChange={e => { setNewName(e.target.value); setCreateError(''); }}
              placeholder="Project name"
              className="flex-1 bg-white/5 border border-white/15 rounded-[10px] px-3 py-2 text-white text-[0.85rem] outline-none focus:border-white/30 placeholder:text-white/25 font-['Source_Sans_3',sans-serif]"
            />
            <button type="submit" className="px-4 py-2 rounded-[10px] bg-[#d25d5f] text-white text-[0.8rem] font-['Source_Sans_3',sans-serif] hover:bg-[#c25052] transition-colors">Add</button>
            <button type="button" onClick={() => { setAdding(false); setNewName(''); setCreateError(''); }} className="px-3 py-2 rounded-[10px] border border-white/10 text-white/40 text-[0.8rem] hover:text-white transition-colors">✕</button>
          </form>
          {createError && (
            <p className="text-[#d25d5f] text-[0.75rem] font-['Source_Sans_3',sans-serif]">{createError}</p>
          )}
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-2 text-white/40 hover:text-white text-[0.82rem] font-['Source_Sans_3',sans-serif] transition-colors mt-2 border border-dashed border-white/10 rounded-[12px] px-4 py-3 hover:border-white/25 justify-center"
        >
          <Plus size={14} /> New project
        </button>
      )}
    </div>
  );
}
